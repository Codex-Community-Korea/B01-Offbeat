import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
const [reportPath, browserResultPath, chromePath] = process.argv.slice(2)
if (!reportPath || !browserResultPath || !chromePath) throw new Error('Usage: node scripts/balanceBrowserAudit.mjs <balance.json> <browser.json> <chrome executable>')
const project = process.cwd()
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const browserRequire = createRequire(resolve(process.env.RUMOR_PLAYWRIGHT_ROOT ?? project, 'package.json'))
const { chromium } = browserRequire('playwright-core')
import { createServer } from 'vite'
const data = JSON.parse(readFileSync(reportPath,'utf8'))
const server = await createServer({root:project,server:{host:'127.0.0.1',port:4201,strictPort:true}})
let browser
const results=[]
const names={merchant:'상인',priest:'사제',child:'아이',golden_tongue:'황금 혀',echo:'메아리',oblivion:'망각'}
const places={forest:'숲',mine:'광산',well:'우물',market:'시장',tower:'탑'}
const recipes= [
  ['forest','gold','multiply'],['forest','monster','greed'],['mine','gem','duplicate'],
  ['well','water','heal'],['market','gold','curse'],['tower','ancient_tree','curse'],
]
try {
  await server.listen()
  browser=await chromium.launch({executablePath:chromePath, headless:true})
  for(const [strategy,ending] of [['regular','success'],['random','bankruptcy'],['random','collapse']]){
    const {seed,actions}=data.baseline[strategy].examples[ending]
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    page.setDefaultTimeout(3000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const clues = new Map()
    page.on('request', request=>{
      if(request.url().endsWith('/api/clue-text')){
        const clue=request.postDataJSON()
        const list=clues.get(clue.day)??[]
        clues.set(clue.day,[...list,clue])
      }
    })
    await page.addInitScript(value=>{
      const draw=crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues=(array)=>{
        if(array instanceof Uint32Array && array.length===1){array[0]=value;return array}
        return draw(array)
      }
    },seed)
    await page.route('**/api/*', route => route.fulfill({ status: 503 }))
    await page.goto('http://127.0.0.1:4201')
    await page.getByRole('button',{name:'게임 시작',exact:true}).click()
    let hintDays=0,comparisons=0,shops=0,keeps=0,payments=0
    for(const step of actions){
      const hand=page.getByRole('region',{name:'손패'})
      await hand.waitFor()
      const hint=page.getByLabel('오늘의 단서',{exact:true})
      await hint.waitFor()
      const requested=clues.get(step.day)?.[0]
      if(requested){
        assert.ok((await hint.textContent()).includes(places[requested.place]))
        assert.ok(recipes.some(combo=>combo[0]===requested.place && combo[1]===requested.entity && combo.every(card=>step.hand.includes(card))))
        assert.equal(clues.get(step.day).length,1)
        hintDays++
      } else {
        assert.ok((await hint.textContent()).includes('새로운 특수 소문이 없습니다'))
      }
      for(const id of Object.values(step.cards)) await hand.locator('button').filter({has:page.locator('[data-art="card-'+id+'"]')}).click()
      await page.getByRole('region',{name:'소문을 전할 주민'}).getByRole('button',{name:new RegExp('^'+names[step.resident])}).click()
      const preview=page.getByRole('region',{name:'예상 정산'})
      const amount=step.predicted.income.toLocaleString('ko-KR')
      const values=await preview.locator('dd').allTextContents()
      assert.ok(values[0].includes(amount),JSON.stringify({step,values}))
      assert.ok(values[3].includes(step.risk+'%'))
      await page.getByRole('button',{name:'소문 퍼뜨리기'}).click()
      const dialog=page.locator('dialog[open]')
      if(await dialog.count()) await dialog.getByRole('button',{name:/확정|진행|퍼뜨리기/}).last().click()
      await page.locator('.rum-sheet').waitFor()
      assert.ok((await page.locator('.ru-income footer').textContent()).includes(amount))
      assert.ok((await page.locator('.ru-risk').textContent()).includes(step.risk+' %') || (await page.locator('.ru-risk').textContent()).includes(step.risk+'%'))
      comparisons++
      const next=step.end==='collapse' ? '결과 보기' : step.day===7 ? '납부로' : '상점으로'
      await page.getByRole('button',{name:next,exact:true}).click()
      if(step.end==='collapse') break
      if(step.day<7){
        await page.getByRole('heading',{name:'상인의 좌판'}).waitFor()
        shops++
        for(const item of step.purchases){
          if(item.id==='oblivion') await page.locator('#shop-target-select').selectOption(item.targetRumorId)
          await page.getByRole('group',{name:'구매할 아이템'}).getByRole('button',{name:new RegExp('^'+names[item.id])}).click()
        }
        await page.getByRole('button',{name:step.purchases.length?'카드 보관으로':'상점 건너뛰기',exact:true}).click()
        await page.getByRole('heading',{name:'카드 한 장 보관'}).waitFor()
        if(step.kept) await page.locator('.rum-keep button').filter({has:page.locator('[data-art="card-'+step.kept+'"]')}).click()
        await page.getByRole('button',{name:step.kept?'선택한 카드 보관하고 납부하기':'보관 없이 납부하기',exact:true}).click()
        keeps++
      }
      await page.locator('.screen-payment .lv-seal').click()
      payments++
    }
    await page.locator('.screen-ending[data-ending="'+ending+'"]').waitFor()
    assert.deepEqual(errors,[])
    results.push({strategy,ending,seed,comparisons,hintDays,shops,keeps,payments})
    await page.close()
  }
  writeFileSync(browserResultPath,JSON.stringify(results,null,2)+'\n')
  console.log(results)
} finally {
  await browser?.close()
  await server.close()
}
