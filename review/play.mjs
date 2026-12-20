import { chromium } from '../node_modules/check-browser/node_modules/playwright-core/index.mjs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  p.setDefaultTimeout(15000)
  p.on('pageerror', (e) => console.log('ERROR', e.message))
  p.on('console', (e) => {
    if (['error', 'warning'].includes(e.type())) console.log(e.text().slice(0, 180), e.location().url)
  })
  await p.addInitScript(() => {
    const get = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (a) => (a instanceof Uint32Array && a.length === 1 ? a.fill(1784) : get(a))
  })
  await p.goto('http://127.0.0.1:5193/?mode=3d')
  const click = (selector) => p.locator(selector).first().click()
  const snap = async (name) => {
    await p.waitForSelector('canvas')
    await p.waitForTimeout(1850)
    await p.screenshot({ path: 'review/' + name + '.png' })
  }
  await click('.lv-seal')
  const hands = [
    '숲 황금 증식',
    '숲 괴물 탐욕',
    '광산 보석 복제',
    '숲 황금 증식',
    '우물 물 치유',
    '탑 고목 저주',
    '광산 보석 복제',
  ]
  for (const [i, hand] of hands.entries()) {
    if (i === 0) await snap('initial')
    if (i === 1) await snap('golden')
    if (i === 3) await snap('crystal')
    for (const name of hand.split(' ')) await click('.rum-card[aria-label^="' + name + ' "]')
    await p
      .locator('.rum-resident')
      .nth([1, 4, 6].includes(i) ? 1 : 0)
      .click()
    if (i === 5) await snap('village')
    await click('.s03-confirm')
    if (await p.getByText('그래도 확정하기').isVisible()) await p.getByText('그래도 확정하기').click()
    await p.waitForSelector('.settlement')
    console.log('settlement', i + 1)
    if (i === 5 || i === 6) {
      await click('.map-open')
      await snap(i === 5 ? 'time' : 'full')
      await p.keyboard.press('Escape')
    }
    await click('.settlement > button:not(.map-open)')
    if (i < 6) {
      await click('.shop-continue')
      await click('.rum-keep-screen > button')
    }
    await click('.lv-seal')
  }
  await p.waitForTimeout(800)
  console.log((await p.locator('body').innerText()).slice(0, 270))
  await click('.lv-seal')
  await click('.lv-seal')
  await snap('restart')
} finally {
  await browser.close()
}
