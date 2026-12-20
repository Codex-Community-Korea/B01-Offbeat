import { chromium } from '../node_modules/check-browser/node_modules/playwright-core/index.mjs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  page.on('console', (e) => {
    if (['error', 'warning'].includes(e.type())) console.log(e.text().slice(0, 250))
  })
  page.setDefaultTimeout(12000)
  const url = 'http://127.0.0.1:5193/'
  const wait = () => page.waitForTimeout(1450)
  const shot = async (name) => {
    await wait()
    await page.screenshot({ path: 'review/' + name + '.png' })
  }
  await page.goto(url)
  await page.locator('.lv-seal').first().click()
  await page.waitForSelector('.s03-map .village')
  await shot('paper')
  await page.locator('.rum-card').first().click()
  await page.locator('.atlas-mode').click()
  await page.waitForSelector('canvas')
  await shot('switch')
  console.log('selected', await page.locator('.rum-card[aria-pressed=true]').count())
  await page.getByLabel('오른쪽 회전', { exact: true }).click()
  await page.getByLabel('확대', { exact: true }).click()
  await page.setViewportSize({ width: 1120, height: 710 })
  await shot('rotated')
  await page.locator('.atlas-mode').click()
  await page.waitForSelector('.s03-map .village')
  console.log('return', await page.locator('.rum-card[aria-pressed=true]').count())
} finally {
  await browser.close()
}
