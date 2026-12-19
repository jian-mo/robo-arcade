/** Regenerate the scene picker using this game's own rendered viewpoints.
 * Run after npm run offline. No live web or graphics service is used. */
import { chromium, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { stages } from '../src/core/stages.ts'
const browser = await chromium.launch({ channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 816 }, deviceScaleFactor: 1.5 })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('.cache/Robo-Grab.html')).href)
  await page.locator('#robotPilot').click()
  await expect(page.locator('#loading')).toBeHidden({ timeout: 35000 })
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 35000 })
  await page.addStyleTag({ content: '#stage>*:not(#scene){visibility:hidden!important}' })
  const images: string[] = []
  for (const id of stages) {
    await page.locator('#stages').click()
    await page.locator('[data-stage="' + id + '"]').click()
    await expect(page.locator('#status')).toHaveText('Ready')
    await page.waitForTimeout(450)
    const rect = await page.locator('#scene').boundingBox()
    if (!rect) throw Error('Missing arena')
    const width =
      id === 'launch' ? 810 : ['bridge', 'midnight', 'slingshot', 'curling'].includes(id) ? 710 : 600
    const height = width * 0.5
    const x = rect.x + rect.width * 0.5 - width * 0.5
    const y = rect.y + rect.height * 0.51 - height * 0.5
    images.push((await page.screenshot({ clip: { x, y, width, height } })).toString('base64'))
  }
  const bytes = await page.evaluate(async (frames) => {
    const c = document.createElement('canvas')
    c.width = 5 * 336
    c.height = 2 * 168
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    for (const [i, data] of frames.entries()) {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      ctx.drawImage(image, (i % 5) * 336, Math.floor(i / 5) * 168, 336, 168)
    }
    return c.toDataURL('image/webp', 0.7).split(',')[1]
  }, images)
  writeFileSync('src/assets/levels.webp', Buffer.from(bytes, 'base64'))
} finally {
  await browser.close()
}
