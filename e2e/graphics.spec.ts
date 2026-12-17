import { test, expect } from '@playwright/test'
for (const renderer of ['auto', 'webgl']) {
  test('graphics path ' + renderer + ' paints a moving scene without errors', async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 600)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 600))
      if (m.type() === 'warning' && process.env.GRAPHICS_LOG) console.log(m.text().slice(0, 240))
    })
    await page.goto('./?renderer=' + renderer)
    await page.locator('#humanPilot').click()
    await expect(page.locator('#status')).toHaveText('Ready', { timeout: 35000 })
    const backend = await page.locator('#backend').textContent()
    console.log('Renderer', backend)
    if (renderer === 'webgl') expect(backend).toBe('WebGL 2')
    else if (process.env.REQUIRE_WEBGPU) expect(backend).toBe('WebGPU')
    await page.waitForTimeout(350)
    await page.screenshot({ path: info.outputPath('arena.png') })
    for (const name of ['portrait', 'wide', 'front']) {
      await page.locator('[data-cam=' + name + ']').click()
      await page.waitForTimeout(320)
      await page.locator('#stage').screenshot({ path: info.outputPath(name + '.png') })
    }
    await page.locator('[data-step="5"]').click()
    await page.keyboard.down('d')
    await expect(page.locator('#status')).toHaveText('Moving')
    const timing = await page.evaluate(async () => {
      const delta: number[] = []
      const start = performance.now()
      let now = start
      while (now - start < 1650) {
        const t = await new Promise<number>((r) => requestAnimationFrame(r))
        if (t > now) delta.push(t - now)
        now = t
      }
      const values = delta.slice(1).sort((a, b) => a - b)
      return {
        frames: delta.length,
        p50: values[Math.floor(values.length / 2)],
        p95: values[Math.floor(values.length * 0.95)],
        peak: values.at(-1),
      }
    })
    console.log('Frame times in ms', timing)
    await page.keyboard.up('d')
    await expect(page.locator('#status')).toHaveText('Live')
    expect(Number(await page.locator('#tx').textContent())).toBeGreaterThan(-46)
    await expect(page.locator('#mini')).toBeVisible()
    await page.locator('#guides').click()
    await page.waitForTimeout(350)
    await page.screenshot({ path: info.outputPath('aim.png') })
    expect(errors).toEqual([])
  })
}
