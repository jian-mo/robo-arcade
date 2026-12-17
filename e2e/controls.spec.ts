import { test, expect } from '@playwright/test'
import { parseRecord } from '../src/core/evidence.ts'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
test('held keys and buttons move smoothly, brake and retain a compact replay', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  const status = page.locator('#status')
  await expect(status).toHaveText('Ready')
  const x = async () => Number(await page.locator('#tx').textContent())
  const y = async () => Number(await page.locator('#ty').textContent())
  const settle = async () => {
    await expect(status).toHaveText('Live')
    await page.waitForTimeout(220)
  }
  await page.keyboard.press('a')
  await settle()
  await expect.poll(x).toBe(-85)
  await page.keyboard.down('d')
  await expect(page.locator('[data-jog=d]')).toHaveClass(/held/)
  await expect.poll(x).toBeGreaterThan(-35)
  await expect(page.locator('[data-jog=d]')).toBeEnabled()
  await page.keyboard.down('w')
  await expect.poll(y).toBeGreaterThan(36)
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await settle()
  const release = await x()
  await page.waitForTimeout(250)
  expect(Math.abs(release - (await x()))).toBeLessThan(2)
  const left = page.locator('[data-jog=a]')
  await left.hover()
  await page.mouse.down()
  await page.mouse.move(40, 100)
  await expect.poll(x).toBeLessThan(release - 30)
  await page.mouse.up()
  await settle()
  await page.locator('[data-mode=joints]').click()
  const angle = async () => parseFloat((await page.locator('#joint6').textContent())!)
  const q = await angle()
  await page.keyboard.down('j')
  await expect.poll(angle).toBeGreaterThan(q + 5)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await settle()
  await page.keyboard.up('j')
  await expect(page.locator('.held')).toHaveCount(0)
  const stopped = await angle()
  await page.waitForTimeout(240)
  expect(Math.abs(stopped - (await angle()))).toBeLessThan(0.3)
  await page.locator('#end').click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download run' }).click()
  const path = info.outputPath('driving.json')
  await (await pending).saveAs(path)
  const raw = readFileSync(path, 'utf8')
  const record = parseRecord(raw)
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/verify.ts', path])
  expect(record.commands.length).toBeLessThan(14)
  expect(record.commands.at(-1)?.command.op).toBe('stop')
  expect(errors).toEqual([])
})
test('a stalled input tab cannot keep the arm driving', async ({ page }) => {
  await page.goto('./')
  const status = page.locator('#status')
  await expect(status).toHaveText('Ready')
  await page.keyboard.down('d')
  await expect(status).toHaveText('Moving')
  await page.evaluate(() => {
    // Simulate a long main-thread task. The physics worker must remain
    // responsive and cancel a drive when it stops receiving heartbeats.
    const until = performance.now() + 525
    while (performance.now() < until) {
      /* intentionally block the UI task queue */
    }
  })
  await expect(page.getByRole('alert')).toContainText('Control timed out')
  await expect(status).toHaveText('Live')
  await expect(page.locator('.held')).toHaveCount(0)
  await page.keyboard.up('d')
  const x = Number(await page.locator('#tx').textContent())
  await page.waitForTimeout(200)
  expect(Math.abs(Number(await page.locator('#tx').textContent()) - x)).toBeLessThan(3)
  await page.keyboard.down('a')
  await expect(status).toHaveText('Moving')
  await page.keyboard.press('Escape')
  await page.keyboard.up('a')
  await expect(status).toHaveText('Live')
})
