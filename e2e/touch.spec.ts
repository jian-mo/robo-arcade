import { test, expect } from '@playwright/test'
test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 } })
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err
  })
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 35000 })
})
test('phone rotations leave all manual controls reachable with the stage in view', async ({
  page,
}, info) => {
  await expect(page.locator('#mini')).toBeHidden()
  await page.locator('#inset').tap()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('#mini')).toBeVisible()
  await page.locator('#inset').tap()
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [375, 667],
    [360, 607],
    [412, 755],
    [844, 390],
    [740, 324],
    [568, 320],
    [640, 280],
    [915, 412],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('#camToggle')).toBeVisible()
    const bad = await page.evaluate(() => {
      const issues = []
      for (const el of document.querySelectorAll<HTMLElement>(
        '[data-jog],#open,#close,#stop,#end,#reset,#pause,#camToggle,#exact summary,[data-mode],[data-step],#runs,#help,#sound,#stages,#teamScore',
      )) {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        if (
          !el.contains(hit) ||
          r.height < 27 ||
          r.width < 26 ||
          r.bottom > innerHeight + 1 ||
          r.top < 0 ||
          r.right > innerWidth + 1
        )
          issues.push([el.id || el.textContent, r.toJSON()])
      }
      if (
        document.documentElement.scrollWidth > innerWidth + 1 ||
        document.documentElement.scrollHeight > innerHeight + 1
      )
        issues.push(['overflow'])
      return issues
    })
    expect(bad, width + 'x' + height).toEqual([])
    if ([390, 320, 844].includes(width))
      await page.screenshot({ path: info.outputPath('phone-' + width + '.png') })
  }
  await page.locator('#camToggle').tap()
  await page.locator('[data-cam=top]').tap()
  await expect(page.locator('#cameraName')).toHaveText('Top')
  await page.locator('#exact summary').tap()
  await expect(page.locator('#pose')).toBeVisible()
  await page.locator('#exact summary').tap()
  await page.locator('[data-mode=joints]').tap()
  await page.getByLabel('Joint 2 increase S', { exact: true }).tap()
  await expect(page.locator('#status')).toHaveText('Live')
  await page.locator('[data-mode=program]').tap()
  await page.locator('#insert').tap()
  await expect(page.locator('#script')).toHaveValue(/MOVE/)
})
test('a touch-only player can lift and deliver with the pad in portrait and landscape', async ({
  page,
}, info) => {
  const tap = async (id: string) => page.locator(id).tap()
  const step = async (n: number) => tap('[data-step="' + n + '"]')
  const move = async (key: string) => {
    await tap('[data-jog=' + key + ']')
    await page.waitForTimeout(330)
    await expect(page.locator('#status')).toHaveText('Live')
  }
  await move('s')
  await step(50)
  await move('a')
  await step(5)
  await move('a')
  await step(50)
  await move('f')
  await move('f')
  await step(5)
  await move('f')
  await move('f')
  await expect(page.locator('#tx')).toHaveText('-120')
  await page.setViewportSize({ width: 844, height: 390 })
  await step(50)
  const adjustGrip = async (sel: string) => {
    for (let i = 0; i < 11; i++) {
      // A completed drop replaces the pad between the last two taps.
      // Only stop early for the real win, never for an unresponsive control.
      try {
        await page.locator(sel).tap({ timeout: 2000 })
      } catch (error) {
        if (sel === '#open' && (await page.locator('#outcome').isVisible())) break
        throw error
      }
      await page.waitForTimeout(210)
      await expect(page.locator('#status')).toHaveText(sel === '#open' ? /^(Live|Finished)$/ : 'Live')
      if (sel === '#open' && (await page.locator('#outcome').isVisible())) break
    }
  }
  await adjustGrip('#close')
  await expect(page.locator('#status')).toHaveText('Live')
  await move('r')
  await move('r')
  await page.screenshot({ path: info.outputPath('touch-lift.png') })
  for (let i = 0; i < 6; i++) await move('d')
  await expect
    .poll(async () => Math.abs(Number(await page.locator('#tx').textContent()) - 180))
    .toBeLessThan(4)
  await adjustGrip('#open')
  await expect(page.locator('#outcome')).toContainText('Mochi delivered!', { timeout: 18000 })
  console.log('Touch-only delivery', await page.locator('#outcome h3').textContent())
  await page.screenshot({ path: info.outputPath('touch-win.png') })
})
