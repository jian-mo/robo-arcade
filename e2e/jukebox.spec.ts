import { test, expect } from '@playwright/test'
test('jukebox loads recordings on demand and stays outside the camera', async ({ page }, info) => {
  const downloads: string[] = []
  page.on('request', (r) => {
    if (/\.(m4a|mp3)$/.test(r.url())) downloads.push(r.url())
  })
  await page.goto('./')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  const media = page.locator('#recordPlayer')
  const canDecode = await media.evaluate(
    (e: HTMLAudioElement) => !!e.canPlayType('audio/mp4; codecs="mp4a.40.2"'),
  )
  await page.screenshot({ path: info.outputPath('shop.png') })
  const stage = page.locator('#scene')
  const bounds = (await stage.boundingBox())!
  await stage.click({ position: { x: bounds.width * 0.11, y: bounds.height * 0.34 } })
  await expect(page.locator('#discTitle')).toHaveText('After the Last Customer Leaves')
  expect(downloads).toHaveLength(0)
  await page.locator('#discPlay').click()
  if (canDecode)
    await expect.poll(() => media.evaluate((e: HTMLAudioElement) => e.currentTime)).toBeGreaterThan(0.1)
  else await expect(page.locator('#discState')).toContainText('Unavailable')
  expect(downloads.some((s) => /customer.*\.m4a/.test(s))).toBe(true)
  expect(downloads.some((s) => /december.*\.m4a/.test(s))).toBe(false)
  for (const [width, height] of [
    [1366, 816],
    [390, 844],
    [844, 390],
    [320, 680],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(() =>
        page.evaluate(() => {
          const { x, y, right, bottom } = document.querySelector('#modal')!.getBoundingClientRect()
          const stage = document.querySelector('#stage')!.getBoundingClientRect()
          return (
            (x >= stage.right - 1 || y >= stage.bottom - 1) &&
            right <= innerWidth + 1 &&
            bottom <= innerHeight + 1
          )
        }),
      )
      .toBe(true)
    await page.screenshot({ path: info.outputPath('juke-' + width + '.png') })
  }
  if (canDecode) await page.locator('#discPlay').click()
  await expect.poll(() => media.evaluate((e: HTMLAudioElement) => e.paused)).toBe(true)
  await page.locator('[data-record="1"]').click()
  await expect(media).toHaveAttribute('src', /december.*\.m4a/)
  if (canDecode)
    await expect.poll(() => media.evaluate((e: HTMLAudioElement) => e.currentTime)).toBeGreaterThan(0.1)
  else await expect(page.locator('#discState')).toContainText('Unavailable')
  await page.locator('#discVolume').fill('28')
  await page.setViewportSize({ width: 1366, height: 816 })
  await page.locator('#jacket').evaluate((img: HTMLImageElement) => img.decode())
  await page.screenshot({ path: info.outputPath('december.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  await page.locator('#sound').click()
  await expect.poll(() => media.evaluate((e: HTMLAudioElement) => e.paused)).toBe(true)
  await page.reload()
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  await page.locator('#jukebox').click()
  await expect(page.locator('#discTitle')).toHaveText('December Window Seat')
  await expect(page.locator('#discVolume')).toHaveValue('28')
  await expect(page.locator('[data-record]')).toHaveCount(2)
  await expect(page.locator('#jacket')).toHaveAttribute('src', /december.*\.webp/)
  await expect(media).toHaveJSProperty('paused', true)
})
