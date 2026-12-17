/** Capture the game's own real-time scene for the link preview.
 * Regenerate after npm run offline with SYSTEM_CHROME=1 or Playwright Chromium. */
import { chromium, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('.cache/Robo-Grab.html')).href)
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 30000 })
  await page.locator('#runs').click()
  await page.locator('#file').setInputFiles(resolve('examples/Delivery.json'))
  await expect(page.locator('#replay')).toBeVisible()
  await page.locator('[data-cam=portrait]').click()
  await page.locator('#scrub').fill('1090')
  await page.addStyleTag({
    content: `
    html, body { width:1200px!important;height:630px!important;min-height:0!important;overflow:hidden!important;background:#072c29!important }
    body>*:not(main),main>*:not(.play),.play>*:not(#stage):not(#lockup),#stage>*:not(#scene){display:none!important}
    main,.play {display:block!important;position:static!important;border:0!important;background:transparent!important;box-shadow:none!important;overflow:visible!important;padding:0!important}
    #stage {position:fixed;left:286px;top:0;width:1058px;height:630px;border-radius:0}
    #lockup {position:fixed;inset:0;z-index:2;color:#fff1ce;display:flex;flex-direction:column; align-items:flex-start;justify-content:center;padding-left:88px;background:linear-gradient(90deg,#062b27 0%, #083e34 24%, #07332deb 33%, #05302bd9 38%, transparent 55%)}
    #lockup b {font:1000 134px/.87 Nunito;letter-spacing:-7px;text-shadow:0 6px 0 #a22131, 0 10px 0 #721825,0 14px 25px #081d1dcc;transform:rotate(-5deg);padding:15px 8px;margin-left:-8px}
    #lockup em {font-style:normal;color:#ffcf74}
    #lockup small {color:#ffdc94;font: 850 18px DM;text-transform:uppercase;letter-spacing:3px;margin-bottom:18px}
    #lockup span {display:block;width:365px;border-top:2px solid #d9ab5e;padding-top:22px;margin-top:43px;font:800 28px DM;letter-spacing:-.5px}
  `,
  })
  await page.locator('.play').evaluate((el) => {
    const title = document.createElement('div')
    title.id = 'lockup'
    title.innerHTML =
      '<small>Robo Arcade &nbsp; ★ &nbsp; 2026</small><b>Robo<br><em>Grab</em></b><span>Can you beat Robo-Santa?</span>'
    el.append(title)
  })
  await page.mouse.move(0, 0)
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  })
  await page.screenshot({ path: 'public/robo-grab-2027.jpg', quality: 91 })
} finally {
  await browser.close()
}
