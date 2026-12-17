import { test, expect } from '@playwright/test'

test('opening sign waits for the robot model and clears on the first frame', async ({ page }, info) => {
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/panda-*.bin', async (route) => {
    await wait
    await route.continue()
  })
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' })
    const bar = page.locator('#loadMeter')
    await expect(page.locator('#loadStep')).toHaveText('Loading the robot arm…')
    await expect.poll(() => bar.evaluate((e: HTMLProgressElement) => e.value)).toBeGreaterThan(2)
    await expect(page.locator('[aria-label="Move left, A"]')).toBeDisabled()
    await page.keyboard.press('a')
    await expect(page.locator('#loaderText')).toHaveText(/Santa’s retiring!.*beat the robot arm/)
    for (const [width, height] of [
      [1366, 816],
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(bar).toBeInViewport()
      await page
        .locator('#loading')
        .screenshot({ path: info.outputPath('opening-' + width + '.png'), animations: 'disabled' })
    }
  } finally {
    release()
  }
  await expect(page.locator('#startup')).toBeHidden()
  await page.keyboard.press('d')
  await expect(page.locator('#clock')).toHaveText('03:00')
  await page.getByRole('button', { name: 'Human', exact: true }).click()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#loadMeter')).toHaveJSProperty('position', 1)
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(page.locator('#clock')).toHaveText('03:00')
  await page.setViewportSize({ width: 1366, height: 816 })
  await page.locator('#stages').click()
  await expect(page.locator('.chapter')).toContainText('Robo-Santa')
  await page.screenshot({ path: info.outputPath('story.png'), animations: 'disabled' })
})
