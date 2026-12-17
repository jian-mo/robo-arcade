import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
const path = resolve('.cache/Robo-Grab.html')
test('standalone file operates with network disabled', async ({ page, context }) => {
  test.skip(!existsSync(path), 'Run npm run offline first')
  const urls: string[] = []
  page.on('pageerror', (e) => console.error(e.message.slice(0, 210)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 190))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) urls.push(r.url())
  })
  await context.setOffline(true)
  await page.goto(pathToFileURL(path).href)
  await page.locator('#humanPilot').click()
  await expect(page.locator('#loading')).toBeHidden({ timeout: 25000 })
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 2000 })
  await page.getByRole('button', { name: 'Move left, A' }).click()
  await expect(page.locator('#status')).toHaveText('Live')
  await expect(page.locator('#tx')).toHaveText('-85')
  const deck = page.locator('#recordPlayer')
  expect(await deck.getAttribute('src')).toBeNull()
  await page.locator('#jukebox').click()
  await page.locator('#discPlay').click()
  await page.keyboard.press('Escape')
  if (await deck.evaluate((e: HTMLAudioElement) => !!e.canPlayType('audio/mp4; codecs="mp4a.40.2"')))
    await expect.poll(() => deck.evaluate((e: HTMLAudioElement) => e.currentTime)).toBeGreaterThan(0.05)
  else await expect.poll(() => deck.evaluate((e: HTMLAudioElement) => e.error?.code)).toBe(4)
  await page.locator('#end').click()
  await page.getByRole('button', { name: 'Watch replay' }).click()
  await expect(page.locator('#replay')).toBeVisible()
  expect(urls).toHaveLength(0)
})
