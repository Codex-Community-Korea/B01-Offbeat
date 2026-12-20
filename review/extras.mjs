import { chromium } from '../node_modules/check-browser/node_modules/playwright-core/index.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => console.log('ERROR', e.message))
  const url = 'http://127.0.0.1:5193/?mode=3d'
  const click = (sel) => p.locator(sel).first().click()
  for (const seed of [2, 1784]) {
    await p.addInitScript((seed) => {
      const get = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) => (a instanceof Uint32Array && a.length === 1 ? a.fill(seed) : get(a))
    }, seed)
    await p.goto(url)
    await click('.lv-seal')
    await p.waitForSelector('canvas')
    console.log(await p.locator('.rum-card').allTextContents())
    for (const name of seed === 1784 ? ['시장', '황금', '치유'] : ['시장', '황금', '저주'])
      await click('.rum-card[aria-label^="' + name + ' "]')
    await click('.rum-resident')
    await click('.s03-confirm')
    if (await p.getByText('그래도 확정하기').isVisible()) await p.getByText('그래도 확정하기').click()
    await click('.map-open')
    await p.waitForSelector('canvas')
    await p.waitForTimeout(1800)
    await p.screenshot({ path: 'review/' + (seed === 1784 ? 'generic' : 'curse') + '.png' })
    await p.keyboard.press('Escape')
  }
  await p.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (t, ...a) {
      return t === 'webgl2' ? null : orig.call(this, t, ...a)
    }
  })
  await p.goto(url)
  await click('.lv-seal')
  await p.waitForSelector('.atlas span[role=status]')
  console.log('fallback', await p.locator('.atlas .village').count())
} finally {
  await b.close()
}
