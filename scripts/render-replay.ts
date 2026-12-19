// Offline only. Run a verified replay through the real scene graph, then
// serialize the geometry once, plus changed transforms at camera cadence.
import { effects } from './studio-audio.ts'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'
import load from '@mujoco/mujoco'
import { reviewReplay } from '../src/physics/verify.ts'
import { direct } from '../src/core/cinematography.ts'
import { HZ } from '../src/core/protocol.ts'

const file = process.argv[2]
if (!file) throw Error('Pass a replay JSON file')
const { frames } = reviewReplay(await load(), readFileSync(file, 'utf8'))
mkdirSync('.cache', { recursive: true })
const dir = mkdtempSync(resolve('.cache/studio-'))
const fps = 25
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
try {
  await server.listen()
  const browser = await chromium.launch({
    channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    p.on('pageerror', (e) => console.error(e.message))
    await p.route('**/studio.html*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<canvas id="stage"></canvas><div hidden></div>',
      }),
    )
    await p.goto(server.resolvedUrls!.local[0] + 'studio.html?renderer=webgl&clean=0')
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 150))
    })
    const result = p.waitForEvent('download', { timeout: 240000 })
    void result.catch(() => {})
    await p.evaluate(
      async (data) => {
        const src = '/scripts/studio-scene.ts'
        const { capture } = await import(src)
        await capture(data)
      },
      frames.map((f) => ({
        ...f,
        bodies: Array.from(f.bodies),
        cargo: f.cargo && Array.from(f.cargo),
        squeeze: f.squeeze && Array.from(f.squeeze),
      })),
    )
    const glb = await result
    await glb.saveAs(resolve(dir, 'shop.glb'))
    writeFileSync(
      resolve(dir, 'shots.json'),
      JSON.stringify({ fps, shots: frames.map((f) => ({ ...direct(f), time: f.tick / HZ })) }),
    )
    writeFileSync(resolve(dir, 'effects.wav'), effects(frames))
    console.log(dir)
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
