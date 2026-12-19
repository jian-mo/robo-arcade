import { test, expect } from '@playwright/test'
import { parseRecord } from '../src/core/evidence.ts'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
test('held keys and buttons move smoothly, brake and retain a compact replay', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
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
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
  const status = page.locator('#status')
  await expect(status).toHaveText('Ready')
  await expect(page.locator('#loading')).toBeHidden()
  // Begin the stall after the canvas and keyboard focus have settled.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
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

test('keyboard wrist axes and grip taps preserve tool position', async ({ page }) => {
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#loading')).toBeHidden()
  for (const [key, id, angle] of [
    ['i', 'pitch', '5°'],
    ['l', 'roll', '5°'],
    ['k', 'pitch', '0°'],
    ['j', 'roll', '0°'],
  ]) {
    await page.keyboard.press(key)
    await expect(page.locator('#' + id)).toHaveText(angle)
    await expect(page.locator('#status')).toHaveText('Live')
  }
  await expect(page.locator('#tx')).toHaveText('-65')
  await page.keyboard.press('p')
  await expect(page.locator('#gap')).toHaveText('75.0')
  await page.keyboard.down('p')
  await page.waitForTimeout(410)
  await page.keyboard.up('p')
  await expect(page.locator('#status')).toHaveText('Live')
  const gap = Number(await page.locator('#gap').innerText())
  expect(gap).toBeLessThan(70)
  expect(gap).toBeGreaterThan(1)
  await page.keyboard.press('o')
  await expect.poll(async () => Number(await page.locator('#gap').innerText())).toBeGreaterThan(gap + 2)
})

test('Shift changes gear mid-drive, preserves separate joint settings and records speed changes', async ({
  page,
}, info) => {
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
  const status = page.locator('#status')
  await expect(status).toHaveText('Ready')
  const selected = async (key: string, step: number) =>
    expect(page.locator(`[data-${key}="${step}"]`)).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Shift')
  await selected('step', 50)
  await page.keyboard.press('Shift')
  await selected('step', 5)
  await expect(status).toHaveText('Ready')
  await page.keyboard.down('d')
  await expect(status).toHaveText('Moving')
  await page.keyboard.press('Shift')
  await selected('step', 20)
  await expect(page.locator('[data-jog=d]')).toHaveClass(/held/)
  await expect.poll(async () => Number(await page.locator('#tx').textContent())).toBeGreaterThan(-35)
  await page.keyboard.up('d')
  await expect(status).toHaveText('Live')
  await page.locator('[data-mode=joints]').click()
  await page.keyboard.press('Shift')
  await selected('deg', 10)
  await page.locator('[data-mode=tool]').click()
  await selected('step', 20)
  await page.locator('#end').click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download run' }).click()
  const path = info.outputPath('gears.json')
  await (await pending).saveAs(path)
  const record = parseRecord(readFileSync(path, 'utf8'))
  expect(
    record.commands.flatMap(({ command }) => (command.op === 'drive' ? [command.step] : [])),
  ).toEqual([5, 20])
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/verify.ts', path])
})

test('arrow keys tilt and turn without moving the tool, arm contact changes the record once', async ({
  page,
}) => {
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  for (const [key, id, value] of [
    ['ArrowUp', 'pitch', '5°'],
    ['ArrowDown', 'pitch', '0°'],
    ['ArrowLeft', 'yaw', '10°'],
    ['ArrowRight', 'yaw', '0°'],
  ]) {
    await page.keyboard.press(key)
    await expect(page.locator('#' + id)).toHaveText(value)
    await expect(page.locator('#status')).toHaveText('Live')
  }
  await expect(page.locator('#tx')).toHaveText('-65')
  const button = page.locator('#jukebox')
  const initial = await button.getAttribute('title')
  await page.locator('[data-mode=program]').click()
  await page
    .locator('#script')
    .fill('MOVE -300 86 170\nMOVE -515 86 160\nMOVE -515 86 30\nWAIT 800\nMOVE -515 86 160')
  await page.locator('#runCode').click()
  await expect(button).not.toHaveAttribute('title', initial!, { timeout: 20000 })
  const changed = await button.getAttribute('title')
  await expect(page.locator('#status')).toHaveText('Live')
  await expect(button).toHaveAttribute('title', changed!)
})
