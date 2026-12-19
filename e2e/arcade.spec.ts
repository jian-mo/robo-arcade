import { test, expect, type Page } from '@playwright/test'
import { statSync, readFileSync } from 'node:fs'
import { parseRecord } from '../src/core/evidence.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function spyCues(page: Page) {
  await page.evaluate(() => {
    const live = AudioBufferSourceNode.prototype.start
    const plays: number[] = []
    Object.assign(window, { plays })
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof live>) {
      if (this.buffer) plays.push(Math.round(this.buffer.duration * 1000))
      return live.apply(this, args)
    }
  })
  return () => page.evaluate(() => (window as unknown as { plays: number[] }).plays)
}
const program =
  'MOVE -120 0 160\nMOVE -120 0 68\nGRIP 28\nMOVE -120 0 185\nMOVE 200 0 185\nMOVE 200 0 140\nGRIP 80\nWAIT 1200'
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 400))
  })
  await page.goto('./?stage=grab')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(page.locator('#loading')).toBeHidden()
})
test('layouts fit desktop, compact and mobile', async ({ page }, info) => {
  for (const [w, h] of [
    [1366, 816],
    [1280, 720],
    [820, 1024],
    [390, 844],
    [320, 680],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(1)
    await page.screenshot({ path: info.outputPath('screen-' + w + '.png'), fullPage: true })
  }
  await page.setViewportSize({ width: 1400, height: 868 })
  for (const name of ['Reindeer', 'Wide', 'Top', 'Wrist']) {
    await button(page, name).click()
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#stage').screenshot({ path: info.outputPath(name + '.png') })
  }
})
test('joint keyboard, pause, stop, save and restore a local run', async ({ page }) => {
  await button(page, 'Joints').click()
  const angle = page.locator('#joint6')
  const initial = await angle.textContent()
  await page.keyboard.press('j')
  await expect(page.locator('#status')).toHaveText('Live')
  await expect(angle).not.toHaveText(initial!)
  await button(page, 'Pause').click()
  await expect(page.locator('#stageState')).toHaveText('Paused')
  await button(page, 'Resume').click()
  await button(page, 'Program').click()
  const field = page.getByLabel('Motion program')
  await field.fill('PICK puppy')
  await button(page, 'Run').click()
  await expect(page.getByRole('alert')).toContainText('Line 1')
  await field.fill('WAIT 5000\nGRIP 0')
  await button(page, 'Run').click()
  await button(page, 'Stop').click()
  await expect(page.locator('#status')).toHaveText('Live')
  await button(page, 'End & save').click()
  await expect(page.getByText('Run saved')).toBeVisible()
  await expect(page.locator('#celebration')).toBeHidden()
  await page.reload()
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  await button(page, 'My runs').click()
  await button(page, 'Watch').click()
  await expect(page.locator('#replay')).toBeVisible()
  await button(page, 'Back to arena').click()
  await button(page, 'New run').click()
  await page.getByLabel('Layout number').fill('329')
  await button(page, 'Start layout').click()
  await expect(button(page, 'Layout 329')).toBeVisible()
  await expect(page.locator('#status')).toHaveText('Ready')
})
test('challenge links only share the layout and open a fresh run', async ({ page }) => {
  await page.goto('./?layout=4217&score=999&move=200&campaign=secret#ignored')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#layout')).toHaveText('Layout 4217')
  await expect(page.locator('#status')).toHaveText('Ready')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (s: string) => {
          document.body.dataset.clipboard = s
        },
      },
    })
  })
  await page.keyboard.press('w')
  await expect(page.locator('#status')).toHaveText('Live')
  await button(page, 'End & save').click()
  await button(page, 'Copy layout link').click()
  const expected = new URL('./?layout=4217', page.url()).href
  await expect(page.locator('body')).toHaveAttribute('data-clipboard', expected)
  await page.goto(expected)
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(page.locator('#layout')).toHaveText('Layout 4217')
  await button(page, 'New run').click()
  await button(page, 'Today’s layout').click()
  const daily = await page.getByLabel('Layout number').inputValue()
  await button(page, 'Start layout').click()
  await expect(page.locator('#layout')).toHaveText('Layout ' + daily)
  await page.goto('./?daily=1')
  await page.locator('#humanPilot').click()
  await expect(page.locator('#layout')).toHaveText('Layout ' + daily)
  await expect(page.locator('#status')).toHaveText('Ready')
})
test('physical delivery, resimulation, run export and encoded video', async ({ page }, info) => {
  test.setTimeout(240000)
  const cues = await spyCues(page)
  await page.locator('#chuteNotice').evaluate((el) => {
    new MutationObserver(() => {
      if (el.textContent?.includes('confirming') && !el.hasAttribute('hidden'))
        el.dataset.confirmed = 'yes'
    }).observe(el, { childList: true, attributes: true, attributeFilter: ['hidden'] })
  })
  await button(page, 'Program').click()
  await page.getByLabel('Motion program').fill(program)
  await button(page, 'Run').click()
  await expect(page.getByText('Mochi delivered!')).toBeVisible()
  await expect(page.locator('#chuteNotice')).toHaveAttribute('data-confirmed', 'yes')
  await expect(page.locator('#outcome')).toContainText('957 points')
  await expect(page.locator('#outcome')).toContainText('Lift and drop')
  await expect(page.locator('#celebration')).toBeVisible()
  await expect(button(page, 'Mute sound')).toBeVisible()
  await expect(page.locator('#celebration')).toHaveText('957 points')
  await expect(page.locator('#mini')).toBeVisible()
  await page.screenshot({ path: info.outputPath('win.png') })
  const sounds = await cues()
  expect(sounds.filter((ms) => ms === 820 || ms === 1680)).toEqual([820, 1680])
  expect(sounds.some((ms) => ms > 0 && ms < 200)).toBe(true)
  expect(await page.locator('#recordPlayer').getAttribute('src')).toBeNull()
  const json = page.waitForEvent('download')
  await button(page, 'Download run').click()
  const path = info.outputPath('delivery.json')
  await (await json).saveAs(path)
  expect(parseRecord(readFileSync(path, 'utf8')).status).toBe('won')
  await button(page, 'Watch replay').click()
  await expect(page.locator('#replay')).toBeVisible()
  await expect(
    page.getByText('Mean endpoint error', { exact: true }).filter({ visible: true }),
  ).toBeVisible()
  await expect(page.locator('#celebration')).toBeHidden()
  await page.getByRole('button', { name: /^Lift ·/ }).click()
  await expect(page.locator('#clipCommand')).toContainText('MOVE')
  const clip = page.waitForEvent('download', { timeout: 160000 })
  await button(page, 'Save video').click()
  const file = await clip
  const movie = info.outputPath(file.suggestedFilename())
  await file.saveAs(movie)
  expect(statSync(movie).size).toBeGreaterThan(20000)
  await expect(button(page, 'Back to arena')).toBeEnabled()
})
test('recovered delivery replays the original inputs and downloads a corrected file', async ({
  page,
}, info) => {
  const raw = readFileSync('tests/fixtures/low-carry.json', 'utf8')
  await page.evaluate(
    (text) =>
      localStorage.setItem(
        'mochi.practice.v1',
        JSON.stringify([{ at: Date.now(), run: JSON.parse(text) }]),
      ),
    raw,
  )
  await button(page, 'My runs').click()
  await expect(page.locator('.run')).toContainText('0 pts')
  await button(page, 'Watch').click()
  await expect(page.locator('#replayInfo')).toContainText('Recovered delivery · Layout 1 · 966 pts')
  await expect(page.locator('#scrub')).toHaveAttribute('max', '2355')
  await expect(page.locator('#celebration')).toBeVisible()
  const downloading = page.waitForEvent('download')
  await button(page, 'Download corrected run').click()
  const path = info.outputPath('corrected.json')
  await (await downloading).saveAs(path)
  const corrected = parseRecord(readFileSync(path, 'utf8'))
  expect([corrected.score, corrected.status, corrected.schema]).toEqual([966, 'won', 'arcade/1.1.0'])
  await button(page, 'Back to arena').click()
  await button(page, 'My runs').click()
  await expect(page.locator('.run')).toContainText('0 pts')
  await page.locator('#file').setInputFiles(path)
  await expect(page.locator('#replayInfo')).toContainText('966 pts · won')
  await expect(page.locator('#saveRecovered')).toBeHidden()
})
test('free camera can orbit, pan, zoom and return without sending a motion or a false click', async ({
  page,
}, info) => {
  const scene = page.locator('#scene')
  const point = page.locator('#point')
  const start = await point.textContent()
  const rect = (await scene.boundingBox())!
  const x = rect.x + rect.width * 0.46,
    y = rect.y + rect.height * 0.6
  const shot = async (name?: string) => {
    // Avoid measuring hover styles or a pending wheel event as a camera change.
    await page.mouse.move(3, 3)
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
    return page.screenshot({
      clip: { ...rect, y: rect.y + 110, height: rect.height - 154 },
      path: name ? info.outputPath(name + '.png') : undefined,
    })
  }
  await expect(button(page, 'Free')).toHaveAttribute('aria-pressed', 'true')
  // GPU resolve can round a handful of individual channels by one even
  // at identical camera poses. Reject any larger or widespread difference.
  const matches = async (a: Buffer, b: Buffer) => {
    if (a.equals(b)) return true
    return page.evaluate(
      async (images) => {
        const [first, second] = await Promise.all(
          images.map(async (encoded) => {
            const img = new Image()
            img.src = 'data:image/png;base64,' + encoded
            await img.decode()
            const t = document.createElement('canvas')
            t.width = img.width
            t.height = img.height
            const c = t.getContext('2d')!
            c.drawImage(img, 0, 0)
            return c.getImageData(0, 0, t.width, t.height).data
          }),
        )
        if (first.length !== second.length) return false
        let count = 0
        return first.every((v, i) => v === second[i] || (Math.abs(v - second[i]) === 1 && ++count <= 16))
      },
      [a.toString('base64'), b.toString('base64')],
    )
  }
  const defaultView = await shot('default')
  await button(page, 'Front').click()
  const before = await shot()
  await button(page, 'Free').click()
  await expect(page.locator('#freeTools')).toBeVisible()
  const initial = await shot('free')
  expect(await matches(initial, defaultView)).toBe(true)
  expect(initial.equals(before)).toBe(false)
  const drag = async (dx: number, dy: number) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + dy, { steps: 6 })
    await page.mouse.up()
  }
  await drag(-80, 40)
  const rotated = await shot()
  expect(rotated.equals(initial)).toBe(false)
  await page.keyboard.down('Shift')
  await drag(90, 20)
  await page.keyboard.up('Shift')
  await expect(page.locator('[data-step="20"]')).toHaveAttribute('aria-pressed', 'true')
  const shifted = await shot()
  expect(shifted.equals(rotated)).toBe(false)
  await button(page, 'Pan').click()
  await expect(scene).toHaveAttribute('data-drag', 'pan')
  await drag(-65, 0)
  await page.mouse.wheel(0, -160)
  const panned = await shot('panned')
  expect(panned.equals(shifted)).toBe(false)
  await expect(point).toHaveText(start!)
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(page.locator('#clock')).toHaveText('03:00')
  await button(page, 'Front').click()
  await expect(page.locator('#freeTools')).toBeHidden()
  await button(page, 'Free').click()
  expect(await matches(await shot('recalled'), panned)).toBe(true)
  await button(page, 'Reset camera').click()
  expect(await matches(await shot('reset'), initial)).toBe(true)
  await page.mouse.click(x, y)
  await expect(point).not.toHaveText(start!)
  await page.setViewportSize({ width: 320, height: 690 })
  await page.locator('#stage').screenshot({ path: info.outputPath('phone.png') })
  await page.locator('#camToggle').click()
  const free = (await button(page, 'Free').boundingBox())!
  expect(free.x + free.width).toBeLessThanOrEqual(320)
  await button(page, 'Zoom in').click()
  await button(page, 'Zoom out').click()
  await button(page, 'Top').click()
  await expect(scene).not.toHaveAttribute('data-drag', /./)
})
test('a muted win and replay respect reduced motion, seeking and restart', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, 'Mute sound').click()
  await page.reload()
  await page.locator('#humanPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(button(page, 'Enable sound')).toBeVisible()
  const cues = await spyCues(page)
  await button(page, 'Program').click()
  await page.getByLabel('Motion program').fill(program)
  await button(page, 'Run').click()
  const overlay = page.locator('#celebration')
  await expect(overlay).toBeVisible()
  await expect(overlay).toHaveText('957 points')
  await expect(page.locator('#mini')).toBeVisible()
  await page.screenshot({ path: info.outputPath('still.png') })
  expect(await cues()).toEqual([])
  await button(page, 'Watch replay').click()
  await expect(page.locator('#replay')).toBeVisible()
  await expect(overlay).toBeHidden()
  await page.locator('#scrub').press('End')
  await page.getByRole('button', { name: /^In chute ·/ }).click()
  await expect(overlay).toBeHidden()
  await page.locator('#playback').click()
  await expect(overlay).toBeVisible()
  expect(await cues()).toEqual([])
  await button(page, 'Back to arena').click()
  await expect(overlay).toBeHidden()
  await page.keyboard.press('r')
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(overlay).toBeHidden()
  await button(page, 'Enable sound').click()
  expect(await cues()).toEqual([480])
})
test('contact arrays, wrist inset and target guides share the same replay frame', async ({
  page,
}, info) => {
  await expect(page.locator('#inset')).toHaveAttribute('aria-pressed', 'true')
  const stage = (await page.locator('#stage').boundingBox())!
  const mini = (await page.locator('#mini').boundingBox())!
  expect(Math.abs(stage.y + stage.height - mini.y - mini.height)).toBeLessThan(20)
  expect(Math.abs(stage.x + stage.width - mini.x - mini.width)).toBeLessThan(20)
  await page.locator('#inset').click()
  await expect(page.locator('#mini')).toBeHidden()
  await page.locator('#inset').click()
  await page.locator('#guides').click()
  await page.locator('#sensors').click()
  await expect(page.locator('#mini')).toBeVisible()
  await page.locator('#moveInset').click()
  await expect(page.locator('#stage')).toHaveClass(/swap/)
  await expect(page.locator('.cells span')).toHaveCount(32)
  await button(page, 'Program').click()
  await page.getByLabel('Motion program').fill(program.split('\n').slice(0, 4).join('\n'))
  await button(page, 'Run').click()
  await expect(page.locator('#status')).toHaveText('Live')
  await expect(page.locator('.cells .firm').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('lift.png'), fullPage: true })
  await button(page, 'Pause').click()
  await expect(page.locator('#status')).toHaveText('Paused')
  await expect(page.locator('.cells .firm').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('sensors.png'), fullPage: true })
  await button(page, 'End & save').click()
  await button(page, 'Watch replay').click()
  await expect(page.locator('#replay')).toBeVisible()
  await page.locator('#scrub').press('End')
  await expect(page.locator('.cells .firm').first()).toBeVisible()
  await expect(page.locator('#contactCount')).not.toHaveText('0')
})
