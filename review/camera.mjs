import { chromium } from '../node_modules/check-browser/node_modules/playwright-core/index.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  page.setDefaultTimeout(9000)
  await page.goto('http://127.0.0.1:5193/?mode=3d')
  await page.locator('.lv-seal').first().click()
  const canvas = page.locator('canvas')
  await canvas.waitFor()
  const capture = async () => {
    await page.waitForTimeout(600)
    return sharp(await canvas.screenshot())
      .resize(240, 108)
      .greyscale()
      .raw()
      .toBuffer()
  }
  await page.waitForTimeout(1000)
  let previous = await capture()
  const original = previous
  const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length
  async function check(name) {
    const current = await capture()
    const delta = diff(current, previous)
    console.log(name, delta.toFixed(2))
    assert(delta > 3, name)
    previous = current
  }
  for (const name of ['왼쪽 회전', '오른쪽 회전', '확대', '축소']) {
    await page.getByLabel(name, { exact: true }).click()
    await check(name)
  }
  const r = await canvas.boundingBox()
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
  await page.mouse.down()
  await page.mouse.move(r.x + r.width * 0.77, r.y + r.height / 2, { steps: 5 })
  await page.mouse.up()
  await check('drag')
  await page.mouse.wheel(0, -130)
  await check('wheel')
  await page.getByText('원위치', { exact: true }).click()
  await check('reset')
  assert(diff(previous, original) < 2)
} finally {
  await browser.close()
}
