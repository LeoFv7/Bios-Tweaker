import { _electron } from 'playwright-core'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

if (process.platform !== 'linux') throw Error('This test uses the Linux simulator.')
const base = await mkdtemp(resolve(tmpdir(), 'bios-test-'))
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_OVERRIDE_DIST_PATH
    ? resolve(process.env.ELECTRON_OVERRIDE_DIST_PATH, 'electron')
    : undefined,
  args: [
    '--headless',
    '--ozone-platform=headless',
    '--disable-gpu',
    '--user-data-dir=' + base,
    process.argv[2] || '.',
  ],
  timeout: 20000,
})
try {
  const page = await app.firstWindow({ timeout: 10000 })
  page.setDefaultTimeout(12000)
  await page.locator('.hero').waitFor()
  assert.equal(page.url(), 'app://bios/index.html')
  assert.deepEqual(
    await page.evaluate(() => [window.desktop.windows, typeof window.require, typeof window.process]),
    [false, 'undefined', 'undefined'],
  )
  await page.locator('aside').getByTitle('Benchmark Center').click()
  await page.getByText('Run local probe', { exact: true }).click()
  const result = page.locator('.comparison').filter({ hasText: 'Pattern mismatches' })
  assert.equal(await result.locator('span').first().textContent(), '0')
  console.log(
    'Electron loaded the simulator and completed the local probe with zero pattern mismatches.',
  )
} finally {
  await app.close()
  await rm(base, { recursive: true, force: true })
}
