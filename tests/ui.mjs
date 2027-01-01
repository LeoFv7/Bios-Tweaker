import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { sample } from './windows.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
})
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const errors = []
async function open(inventory) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
  page.setDefaultTimeout(4500)
  page.on('pageerror', (error) => errors.push(error.message))
  if (inventory)
    await page.addInitScript((raw) => {
      window.desktop = { windows: true, scan: async () => raw }
    }, inventory)
  await page.goto(url)
  await page.locator('.hero').waitFor()
  return page
}
try {
  const page = await open()
  const navigate = (section) => page.locator('aside').getByTitle(section, { exact: true }).click()
  const click = (text) => page.getByText(text, { exact: true }).first().click()
  await page.evaluate(() => document.fonts.ready)
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT })
  for (const button of await page.locator('aside button').all()) {
    await button.click()
    const title = await button.getAttribute('title')
    assert.ok((await page.locator('h1').innerText()).startsWith(title))
    assert.equal(
      await page.evaluate(
        () => document.querySelector('main').scrollWidth > document.querySelector('main').clientWidth,
      ),
      false,
      title,
    )
  }
  console.log('All 14 sections rendered')
  await navigate('Dashboard')
  await click('CPPC')
  assert.ok(await page.getByText('Simulate change').isDisabled())
  await page.locator('dialog input[type=checkbox]').check()
  await click('Simulate change')
  await click('Simulate reboot & verify')
  await page.reload()
  await navigate('Backup & Recovery')
  await page.getByText(/1 differences/).waitFor()
  await page.locator('main input[type=checkbox]').check()
  await click('Roll back simulation')
  await page.getByText(/0 differences/).waitFor()
  await navigate('Change History')
  await page.getByText('Simulation rolled back').waitFor()
  console.log('Simulated apply, verification, persistence, snapshots, rollback and history passed')
  await navigate('Gaming Profiles')
  await click('Customize profile')
  await page.getByLabel('Profile name').fill('Frame test')
  await click('Clear all')
  await page.getByLabel('CPPC', { exact: true }).check()
  await click('Save profile')
  const download = page.waitForEvent('download')
  await click('Export selected')
  const path = await (await download).path()
  await click('Remove')
  await page.locator('input[type=file]').setInputFiles(path)
  await page.locator('.chosen').getByText('Frame test').waitFor()
  await page.getByLabel('Inventory source').selectOption('intel')
  await navigate('Gaming Profiles')
  await page.locator('input[type=file]').setInputFiles(path)
  await page.getByText(/valid profile exported/).waitFor()
  console.log('Profile save, export, import and mismatch rejection passed')
  await navigate('Hidden Settings')
  await click('Load example')
  await page.getByLabel('Conditional only').check()
  await page.locator('summary').filter({ hasText: 'Conditional' }).click()
  await page.getByText(/Q1 = 0/).waitFor()
  await navigate('Compatibility Database')
  await page.locator('.catalog-search').fill('speed shift')
  assert.equal(await page.locator('button.row').count(), 1)
  await navigate('Benchmark Center')
  for (const ms of [10, 8]) {
    await page
      .locator('input[type=file]')
      .setInputFiles({
        name: 'run.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('MsBetweenPresents\n' + (ms + '\n').repeat(1000)),
      })
    await page
      .locator('.comparison')
      .filter({ hasText: 'Average FPS' })
      .getByText(String(1000 / ms), { exact: true })
      .waitFor()
  }
  console.log('IFR sample, search and benchmark comparison passed')
  const win = await open(sample)
  await win.getByText('Intel Turbo Boost', { exact: true }).click()
  await win.getByLabel('Board manual, revision and menu path').fill('Test Z690 firmware, Tweaker')
  await win.locator('dialog input[type=checkbox]').check()
  await win.getByText('Save observation').click()
  await win.locator('dialog input[type=checkbox]').last().check()
  await win.getByText('Create manual plan').click()
  await win.getByText('Manual checklist', { exact: true }).waitFor()
  assert.ok(await win.getByText('Record verification').isDisabled())
  const portable = await open({ ...sample, enclosure: [9], type: 2 })
  await portable.getByText('Intel Turbo Boost', { exact: true }).click()
  assert.equal(await portable.locator('dialog input').count(), 0)
  console.log('Mocked Windows manual workflow and laptop lockout passed')
  assert.deepEqual(errors, [])
} finally {
  await server.close()
  await browser.close()
}
