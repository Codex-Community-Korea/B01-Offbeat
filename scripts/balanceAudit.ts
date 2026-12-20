import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertInvariants } from '../src/game/invariants';
import { previewTurn } from '../src/game';
import { recipes, v13, type BalanceConfig, type EndingId, type RecipeId, type ResidentId, type UpgradeId } from '../src/shared';
import { fees_relaxed } from '../src/shared/presets/candidates';
import { productUtility, policies } from './balanceStrategies';
import { playSimulation, simulationRuns, type SimulationPolicy } from './simGame';

const counts = <T extends string>() => ({} as Partial<Record<T,number>>);
function bump<T extends string>(table: Partial<Record<T,number>>,id: T) { table[id]=(table[id]??0)+1; }
function summarize(policy: SimulationPolicy, config: BalanceConfig, runs: number) {
  const endings: Record<EndingId,number> = {success:0,bankruptcy:0,collapse:0};
  const daily = Array.from({length:config.totalDays},()=>({
    entered:0, gold:0, risk:0, bankruptcy:0, collapse:0, success:0,
  }));
  const selectedRecipes = counts<RecipeId>();
  const residents = counts<ResidentId>();
  const buys = counts<UpgradeId>();
  const dealt = counts<RecipeId>();
  const utility = {echoIncome:0,tongueIncome:0,oblivionRisk:0,echoSpent:0,tongueSpent:0,oblivionSpent:0,echoUsedTurns:0};
  const endingsBySeed: EndingId[] = [];
  const examples: Partial<Record<EndingId, object>> = {};
  const dayTwoHands = [{runs:0,success:0},{runs:0,success:0}];
  const outcomesByRecipe = Object.fromEntries([...Object.keys(recipes),'generic'].map(id=>[id,{runs:0,success:0}]));
  let previewMismatch = 0;
  for(let seed=0;seed<runs;seed++){
    const actions: object[] = [];
    let multipleOptions: boolean | undefined;
    const runRecipes = new Set<RecipeId>();
    const state=playSimulation(seed,config,policy,turn=>{
      const { selected, settled, afterPayment, afterShop, purchases } = turn;
      const result=settled.history.at(-1)!;
      const row=daily[result.day-1];
      row.entered++; row.gold+=result.goldAfterIncome; row.risk+=result.riskAfter;
      if(afterPayment.ending) row[afterPayment.ending]++;
      bump(selectedRecipes,result.recipeId);
      runRecipes.add(result.recipeId);
      bump(residents,result.residentId);
      const offered = Object.entries(recipes).filter(([,recipe])=>recipe.cards.every(card=>selected.hand.includes(card)));
      for(const [id] of offered) bump(dealt,id as RecipeId);
      if(result.day===2) multipleOptions = offered.length>1;
      const preview=previewTurn(selected,config)!;
      const day=preview.dayTotal;
      const expected='a' in day ? (result.residentOutcome==='child_gold' ? day.a : day.b) : day;
      if(expected.income!==result.totalIncome || expected.riskAfter!==result.riskAfter || preview.recipeId!==result.recipeId) previewMismatch++;
      const marginal=productUtility(turn,config);
      utility.echoIncome+=marginal.echoIncome; utility.tongueIncome+=marginal.tongueIncome; utility.oblivionRisk+=marginal.oblivionRisk;
      utility.echoUsedTurns+=Number(selected.echoPending);
      for(const purchase of purchases){
        bump(buys,purchase.id);
        utility[purchase.id==='echo'?'echoSpent': purchase.id==='golden_tongue'?'tongueSpent':'oblivionSpent']+=config.upgrades[purchase.id].price;
      }
      actions.push({day:result.day, hand:selected.hand,cards:result.cards,resident:result.residentId,recipe:result.recipeId,
        purchases,kept:afterPayment.storedCard,fee:result.fee,income:result.totalIncome,risk:result.riskAfter,
        afterPaymentGold:afterPayment.gold,end:afterPayment.ending, predicted:expected, skipShop:afterShop.phase==='payment'});
    });
    assertInvariants(state,config);
    const ending=state.ending!;
    endings[ending]++; endingsBySeed.push(ending);
    for(const id of runRecipes){ outcomesByRecipe[id].runs++; outcomesByRecipe[id].success+=Number(ending==='success'); }
    if(multipleOptions!==undefined){
      const group=dayTwoHands[Number(multipleOptions)]; group.runs++; group.success+=Number(ending==='success');
    }
    examples[ending] ??= {seed,actions};
  }
  return {endings,daily,selectedRecipes,residents,buys,dealt,outcomesByRecipe,dayTwoHands,utility,examples,endingsBySeed,previewMismatch};
}
export function runBalanceAudit(runs=simulationRuns) {
  const baseline=Object.fromEntries(Object.entries(policies).map(([name,policy])=>[name,summarize(policy,v13,runs)]));
  const alternate=Object.fromEntries(['regular','skilled'].map(name=>[name,summarize(policies[name],fees_relaxed,runs)]));
  return {runs,seedRange:[0,runs-1], baseline, alternate};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: scripts/balanceAudit.ts <output.json>');
  const result = runBalanceAudit();
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(Object.fromEntries(Object.entries(result.baseline).map(([name, report]) => [name, report.endings])));
}
