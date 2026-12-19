import { test, expect, type Page } from '@playwright/test'
import { stages, archive, gameInfo } from '../src/core/stages.ts'
import { houseRun } from '../src/core/workshop-bot.ts'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto(test.info().title.startsWith('archived') ? './?stage=bell&layout=1' : './')
  await page.locator('#robotPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 35000 })
  await expect(page.locator('#loading')).toBeHidden()
})
test('post-game choice, public board, replay, challenge, persistence and withdrawal', async ({
  page,
  baseURL,
}, info) => {
  test.skip(!baseURL?.startsWith('http://127.0.0.1:'), 'Local in-memory board only')
  let posts = 0
  page.on('request', (r) => {
    if (r.method() === 'POST') posts++
  })
  await page.locator('[data-mode=program]').click()
  await expect(page.locator('#objective')).toHaveText(gameInfo.launch.objective)
  await page.locator('#script').fill('MOVE -65 20 68\nMOVE -65 20 163\nWAIT 4600')
  await page.locator('#runCode').click()
  await expect(page.locator('#outcome')).toContainText('Biscuit is home!')
  await expect(page.locator('#outcome')).toContainText('981 points')
  await page.screenshot({ path: info.outputPath('launch-win.png') })
  await button(page, 'Post score').click()
  await expect(page.locator('input[value="AI"]')).toBeChecked()
  await page.locator('#skip').click()
  expect(posts).toBe(0)
  await page.locator('#runs').click()
  await page.locator('.run').first().getByRole('button', { name: 'Post score' }).click()
  await page.locator('#nickname').fill('Skydive')
  await page.locator('#publish').click()
  await expect(page.locator('#scoreStatus')).toContainText('different nickname')
  expect(posts).toBe(0)
  await page.locator('#nickname').fill('Winter Lab')
  await page.locator('[value=Open]').check()
  await page.screenshot({ path: info.outputPath('submit.png') })
  await page.locator('#publish').click()
  await expect(page.locator('#boardNotice')).toContainText('Posted · #1 in Open')
  expect(posts).toBe(1)
  await expect(page.locator('.boardRow')).toContainText('Winter Lab')
  await expect(page.locator('.boardRow')).toContainText('Yours')
  await page.screenshot({ path: info.outputPath('scores.png') })
  await button(page, 'Watch Winter Lab').click()
  await expect(page.locator('#replayInfo')).toContainText('981 pts')
  await page.locator('#exitReplay').click()
  await page.reload()
  await page.locator('#robotPilot').click()
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 35000 })
  await page.locator('#leaderboard').click()
  await button(page, 'Challenge Winter Lab').click()
  await expect(page.locator('#opponent')).toHaveText('Beat Winter Lab · 981 pts')
  expect(page.url()).toMatch(/rival=[a-f0-9]{24}/)
  const second = await page
    .context()
    .browser()!
    .newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
  try {
    await second.goto(page.url())
    await second.locator('#robotPilot').click()
    await expect(second.locator('#status')).toHaveText('Ready', { timeout: 35000 })
    await expect(second.locator('#opponent')).toContainText('Winter Lab')
    await second.locator('#teamScore').tap()
    await expect(second.locator('.boardRow')).toHaveCount(1)
    await expect(button(second, 'Remove Winter Lab')).toHaveCount(0)
    await second.screenshot({ path: info.outputPath('shared.png') })
  } finally {
    await second.close()
  }
  await page.locator('#leaderboard').click()
  await button(page, 'Remove Winter Lab').click()
  await button(page, 'Remove score & replay').click()
  await expect(page.locator('.noScores')).toBeVisible()
  await expect(page.locator('.boardRow')).toHaveCount(0)
})
test('all ten games load, rebuild their own physical replay and return to the correct scene', async ({
  page,
}, info) => {
  test.setTimeout(320000)
  for (const id of stages) {
    await page.locator('#stages').click()
    if (id === 'launch') await page.screenshot({ path: info.outputPath('pick.png') })
    await page.locator('[data-stage=' + id + ']').click()
    await expect(page.locator('#objective')).toHaveText(gameInfo[id].objective)
    await expect(page.locator('#status')).toHaveText('Ready')
    await page.locator('#leaderboard').click()
    await button(page, 'Watch bot').click()
    await expect(page.locator('#replayInfo')).toContainText(houseRun(id).score + ' pts')
    await page.locator('#scrub').fill(String(houseRun(id).ticks - 10))
    await page.screenshot({ path: info.outputPath('example-' + id + '.png') })
    await page.locator('#exitReplay').click()
    await expect(page.locator('#status')).toHaveText('Ready')
    await expect(page.locator('#objective')).toHaveText(gameInfo[id].objective)
  }
})
test('archive opens all ten classics and the original sleigh with working replays', async ({
  page,
}, info) => {
  test.setTimeout(320000)
  for (const id of archive) {
    await page.locator('#stages').click()
    if (id === 'bell') {
      await page.locator('#archiveTab').click()
      await expect(page.locator('#sceneList button')).toHaveCount(10)
      await page.screenshot({ path: info.outputPath('archive.png') })
    }
    await page.locator('[data-stage=' + id + ']').click()
    await expect(page.locator('#objective')).toHaveText(gameInfo[id].objective)
    await expect(page.locator('#status')).toHaveText('Ready')
    await page.locator('#leaderboard').click()
    await button(page, 'Watch bot').click()
    await expect(page.locator('#replayInfo')).toContainText(houseRun(id).score + ' pts')
    await page.locator('#exitReplay').click()
    await expect(page.locator('#status')).toHaveText('Ready')
  }
  await page.locator('#stages').click()
  await page.locator('#campaignTab').click()
  await page.locator('[data-stage=launch]').click()
  await expect(page.locator('#objective')).toHaveText(gameInfo.launch.objective)
})
test('archived opening bell works using only keyboard jogs', async ({ page }, info) => {
  await page.keyboard.down('f')
  await expect(page.locator('#chuteNotice')).toContainText('raise', { timeout: 8000 })
  await page.keyboard.up('f')
  await page.keyboard.down('r')
  await page.waitForTimeout(450)
  await page.keyboard.up('r')
  await expect(page.locator('#outcome')).toContainText('Bell rung!')
  await expect(button(page, 'Next · Robo Grab')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#status')).toHaveText('Ready')
  await expect(page.locator('#objective')).toHaveText(gameInfo.grab.objective)
  await page.locator('#stages').click()
  await expect(page.locator('#archiveTab')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#stampTotal')).toContainText('1 / 10')
  await page.locator('#campaignTab').click()
  await expect(page.locator('#stampTotal')).toContainText('0 / 10')
  await expect(page.locator('.medals summary')).toContainText(/[1-4] \/ 4/)
  await page.screenshot({ path: info.outputPath('stamp.png') })
  await expect(page.locator('#musicEnabled')).not.toBeChecked()
  await page.locator('#musicEnabled').check()
  await page.locator('#musicEnabled').uncheck()
  await page.locator('#quietView').check()
  await expect(page.locator('#status')).toHaveText('Ready')
  await page.locator('#stages').click()
  await expect(page.locator('#quietView')).toBeChecked()
  await expect(page.locator('#musicEnabled')).not.toBeChecked()
  await expect(page.locator('#sound')).toHaveAccessibleName('Mute sound')
})
