import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AsyncLocalStorage } from 'node:async_hooks';
import { handleAiRequest, type AiRoute } from '../server/ai/routes';
import { getRumorFallback } from '../src/ai/fallback';
import { buildChronicleRequest } from '../src/game/chronicleContext';
import { buildEndingSummary, confirmTurn, createGame, reduce } from '../src/game';
import { cards, recipes, residents, v13, type EndingId, type ResidentId, type RecipeId } from '../src/shared';
import type { RumorTextRequest, TodayResult } from '../src/shared/ai';

type AuditCase = { label: string; route: AiRoute; body: object; local?: object };
const all: AuditCase[] = [];
const recipeIds = Object.keys(recipes) as (keyof typeof recipes)[];
const combinations: RecipeId[] = [...recipeIds, 'generic'];
const residentIds = Object.keys(residents) as ResidentId[];
const effects: Record<RecipeId, string> = {
  golden_tree: '나무에서 거둔 황금을 팔았다.', gold_eater: '괴물이 황금을 먹고 보석을 만들었다.',
  infinite_crystal: '수정으로 보석 판매 수익이 늘었다.', sacred_well: '우물이 마을의 의심을 덜었다.',
  cursed_market: '시장에서 바로 수익이 생겼다.', tree_of_time: '시간의 나무로 생산 수익이 늘었다.',
  generic: '오늘 퍼뜨린 소문에서 바로 수익이 생겼다.',
};

function rumor(label: string, residentId: ResidentId, recipeId: RecipeId, todayResult: TodayResult, risk: number) {
  const [place, entity, property] = recipeId === 'generic' ? ['forest', 'water', 'heal'] as const : recipes[recipeId].cards;
  return rumorWithCards(label, {place,entity,property}, residentId, recipeId, todayResult, risk);
}
function rumorWithCards(label: string, cards: RumorTextRequest['cards'], residentId: ResidentId, recipeId: RecipeId, todayResult: TodayResult, risk: number) {
  const runId = 'quality-' + all.length;
  const body: RumorTextRequest = {
    runId, day: 3, requestId: runId + '-d3', cards,
    recipeId, residentId, risk, todayResult, activeRecipeIds: [], effectSummary: effects[recipeId],
  };
  all.push({ label, route: 'rumor-text', body, local: getRumorFallback(body) });
}

for (const resident of residentIds) for (const income of ['low','normal','high'] as const)
  for (const riskChange of ['up','same','down'] as const)
    rumor(resident + '/' + income + '/' + riskChange, resident, combinations[all.length % combinations.length],
      {income, riskChange}, riskChange === 'up' ? 75 : riskChange === 'same' ? 69 : 62);

for (const risk of [69,70,100]) rumor('risk/' + risk, 'merchant', 'golden_tree', {income:'normal',riskChange:'up'},risk);

for (const id of recipeIds) {
  const [place, entity] = recipes[id].cards;
  const runId = 'quality-' + id;
  all.push({label:'clue/' + id,route:'clue-text',body:{runId,day:1,requestId:runId+'-d1-clue',place,entity}});
}

const reference = [
  ['golden_tree','merchant'],['gold_eater','priest'],['infinite_crystal','merchant'],
  ['golden_tree','merchant'],['sacred_well','priest'],['tree_of_time','merchant'],['infinite_crystal','priest'],
] as const;
for (const ending of ['success','bankruptcy','collapse'] as const satisfies readonly EndingId[]) {
  let state = createGame(42,v13,'quality-' + ending);
  if (ending === 'collapse') state = {...state,risk:90};
  for(let i=0;i<v13.totalDays && !state.ending;i++){
    const [id,residentId] = ending === 'success' ? reference[i] : ['golden_tree','merchant'] as const;
    const [place,entity,property] = ending === 'bankruptcy' ? ['forest','water','heal'] as const : recipes[id].cards;
    const selection = {place,entity,property};
    const chosen = Object.values(selection);
    const hand = chosen.flatMap(card=>[card, Object.entries(cards).find(([other,value])=>other!==card && other!==state.bannedPlaceToday && value.category===cards[card].category)![0] as keyof typeof cards]);
    state = confirmTurn({...state,phase:'select',hand,selection,residentId},v13);
    for(const event of [{type:'RESOLVE_DONE'},{type:'SKIP_SHOP'},{type:'GO_PAY'},{type:'PAY'}] as const) {
      if(state.ending) break;
      if(event.type==='GO_PAY' && state.phase!=='keep') continue;
      state = reduce(state,event,v13).state;
    }
  }
  const summary=buildEndingSummary(state,[]);
  const request=summary && buildChronicleRequest(state,summary);
  if(!request || state.ending!==ending) throw new Error('Chronicle fixture failed: '+ending);
  all.push({label:'chronicle/'+ending,route:'chronicle-text',body:request});
}

export async function auditAi(apiKey: string | undefined) {
  if (!apiKey) return { status: 'no_key', cases: all.length, results: [] };
  type Issue = {reason?:string;status?:number};
  const auditContext = new AsyncLocalStorage<Issue>();
  const warn = console.warn;
  const info = console.info;
  console.warn = (message, detail) => {
    const entry = auditContext.getStore();
    if (message === 'AI text fallback' && entry) Object.assign(entry, {reason:detail.reason,status:detail.status});
    else warn(message, detail);
  };
  console.info = (message, detail) => { if (message !== 'AI chronicle outcome') info(message, detail); };
  async function run(entry: AuditCase) {
    const issue: Issue = {};
    return auditContext.run(issue, async () => {
      const started=performance.now();
      const response=await handleAiRequest(new Request('http://localhost/api/'+entry.route,{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(entry.body),
      }),entry.route,apiKey);
      const body = await response.json();
      return {label:entry.label,route:entry.route,input:entry.body,local:entry.local,
        elapsedMs: Math.round(performance.now()-started),status:response.status,source:body.source,
        reason:issue.reason,upstreamStatus:issue.status,output:body};
    });
  }
  try {
    const results = [await run(all[0])];
    if (results[0].upstreamStatus === 401 || results[0].upstreamStatus === 403) {
      return {status:'auth_failed',cases:all.length,results};
    }
    for(let index=1;index<all.length;index+=4) results.push(...await Promise.all(all.slice(index,index+4).map(run)));
    return {status:'complete',cases:all.length,results};
  } finally { console.warn=warn; console.info=info; }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: scripts/aiQualityAudit.ts <output.json>');
  const result = await auditAi(process.env.OPENAI_API_KEY);
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log({ status: result.status, cases: result.cases, measured: result.results.length });
}
