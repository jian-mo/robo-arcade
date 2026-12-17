// Repeatable local rendering benchmark. Measures rAF pacing and idle graphics work,
// independently of the score or 500 Hz physics step. Phone viewports use the host GPU.
import { chromium, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'
const file = process.argv[2] || '.cache/Robo-Grab.html'
const label = process.argv[3] || 'current'
const rounds = Number(process.argv[4] || 1)
const results = []
const browser = await chromium.launch({ channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined })
const program =
  'MOVE -120 0 160\nMOVE -120 0 69\nGRIP 49\nMOVE -120 0 185\nMOVE 200 0 185\nMOVE 200 0 140\nGRIP 80\nWAIT 1200'
try {
  for (let round = 0; round < rounds; round++)
    for (const [width, height, dpr] of [
      [844, 390, 2],
      [390, 844, 2],
      [1366, 816, 1],
      [1920, 1080, 1.5],
    ]) {
      if (process.env.WIDTH && !process.env.WIDTH.split(',').includes(String(width))) continue
      const touch = width < 950
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: dpr,
        hasTouch: touch,
        isMobile: touch,
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.context().setOffline(true)
      await page.addInitScript(() => {
        window.counts = { presents: 0, appFrames: 0, mutations: 0, frames: [], run: false }
        const requests = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (cb) => {
          window.counts.appFrames++
          return requests(cb)
        }
        if (window.GPUCanvasContext) {
          const show = GPUCanvasContext.prototype.getCurrentTexture
          GPUCanvasContext.prototype.getCurrentTexture = function () {
            window.counts.presents++
            return show.call(this)
          }
        }
        const tick = (t) => {
          if (window.counts.run) window.counts.frames.push(t)
          requests(tick)
        }
        requests(tick)
        new MutationObserver((list) => {
          window.counts.mutations += list.length
        }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
        window.addEventListener('DOMContentLoaded', () => {
          const el = document.querySelector('#loading')
          new MutationObserver(() => {
            if (el.hidden && !window.counts.ready) window.counts.ready = performance.now()
          }).observe(el, { attributes: true, attributeFilter: ['hidden'] })
        })
      })
      await page.goto(pathToFileURL(resolve(file)).href)
      await expect(page.locator('#status')).toHaveText('Ready', { timeout: 40000 })
      await expect(page.locator('#loading')).toBeHidden()
      await page.waitForTimeout(600)
      const before = await page.evaluate(() => window.counts)
      await page.waitForTimeout(1000)
      const idle = await page.evaluate(() => window.counts)
      await page.locator('[data-mode=program]').click()
      await page.locator('#script').fill(program)
      await page.evaluate(() => {
        const s = window.counts
        const outcome = document.querySelector('#outcome')
        const tx = document.querySelector('#tx')
        new MutationObserver(() => {
          if (!s.moved) s.moved = performance.now()
        }).observe(tx, { childList: true })
        new MutationObserver(() => {
          if (!outcome.hidden) {
            s.run = false
            s.finish = performance.now()
          }
        }).observe(outcome, { attributes: true, attributeFilter: ['hidden'] })
        document.querySelector('#runCode').addEventListener(
          'click',
          () => {
            s.run = true
            s.start = performance.now()
            s.startM = s.mutations
            s.startP = s.presents
          },
          { once: true },
        )
      })
      await page.locator('#runCode').click()
      await expect(page.locator('#outcome')).toContainText('Mochi delivered!', { timeout: 25000 })
      const stats = await page.evaluate(() => {
        const s = window.counts,
          a = s.frames,
          intervals = a
            .slice(1)
            .map((t, i) => t - a[i])
            .sort((x, y) => x - y)
        const q = (p) => Math.round(intervals[Math.floor((intervals.length - 1) * p)] * 10) / 10
        const scene = document.querySelector('#scene')
        return {
          backend: document.querySelector('#backend').textContent,
          resolution: [scene.width, scene.height],
          ready: Math.round(s.ready),
          firstMove: Math.round(s.moved - s.start),
          run: Math.round(s.finish - s.start),
          fps: +(((a.length - 1) * 1000) / (a.at(-1) - a[0])).toFixed(1),
          p50: q(0.5),
          p95: q(0.95),
          p99: q(0.99),
          over34: intervals.filter((n) => n > 34).length,
          frames: a.length,
          gpuTargets: s.presents - s.startP,
          mutations: s.mutations - s.startM,
          score: document.querySelector('#outcome h3').textContent,
        }
      })
      const result = {
        width,
        round,
        ...stats,
        idleFrames: idle.appFrames - before.appFrames,
        idleTargets: idle.presents - before.presents,
      }
      results.push(result)
      console.log(JSON.stringify(result))
      expect(errors).toEqual([])
      await page.close()
      writeFileSync('.cache/perf-' + label + '.json', JSON.stringify(results, null, 2))
    }
} finally {
  await browser.close()
}
