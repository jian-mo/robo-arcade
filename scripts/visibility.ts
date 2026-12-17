/** Collect screenshots through the public controls. Reference head coordinates
 * are projected from an independent kernel solely for post-run evaluation. */
import { chromium, expect } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import load from '@mujoco/mujoco'
import { PerspectiveCamera, Vector3 } from 'three'
import { Simulation } from '../src/physics/simulation.ts'
import { bodies } from '../src/core/protocol.ts'
const mj = await load()
const browser = await chromium.launch({
  channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined,
  headless: true,
})
const args = process.argv.slice(2)
const heldOut = !args.includes('--development')
const path = resolve(args.find((a) => a.endsWith('.html')) || '.cache/Robo-Grab.html')
const root =
  '.cache/' + (args.includes('reference') ? 'reference' : 'visibility') + (heldOut ? '-held' : '')
mkdirSync(root, { recursive: true })
const rows = []
const count = heldOut ? 50 : 30
let state = 0x738925
function layout(i: number) {
  if (i === 0) return 1
  if (!heldOut) return 1 + ((i * 7919) % 999998)
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return 300001 + (state % 699999)
}
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 816 }, deviceScaleFactor: 1 })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(path).href)
  await expect(page.locator('#status')).toHaveText('Ready', { timeout: 35000 })
  await page.locator('[data-cam="front"]').click()
  const backend = await page.locator('#backend').innerText()
  if (process.env.REQUIRE_WEBGPU) expect(backend).toBe('WebGPU')
  const stage = page.locator('#scene')
  const dimensions = await stage.boundingBox()
  if (!dimensions) throw Error('Missing playfield')
  const { width, height } = dimensions
  const pos = new Vector3(1.04, -0.028, 0.425)
  const target = new Vector3(0.469, 0.028, 0.2)
  const aspect = width / height
  const fov =
    (2 * Math.atan(0.617 / Math.min(1.72, aspect) / 2 / pos.distanceTo(target)) * 180) / Math.PI
  const cam = new PerspectiveCamera(fov, aspect, 0.006, 5)
  cam.position.copy(pos)
  cam.up.set(0, 0, 1)
  cam.lookAt(target)
  cam.updateMatrixWorld()
  for (let i = 0; i <= count; i++) {
    const seed = layout(i)
    if (i > 0) {
      await page.locator('#layout').click()
      await page.locator('#nextSeed').fill(String(seed))
      await page.getByRole('button', { name: 'Start layout' }).click()
      await expect(page.locator('#layout')).toHaveText('Layout ' + seed)
      await expect(page.locator('#status')).toHaveText('Ready')
      await page.locator('[data-cam="front"]').click()
    }
    const sim = new Simulation(mj, seed)
    const p = new Vector3().fromArray(sim.frame().bodies, bodies.indexOf('head') * 7).project(cam)
    sim.dispose()
    await page.evaluate(
      () => new Promise<void>((res) => requestAnimationFrame(() => requestAnimationFrame(() => res()))),
    )
    const file = seed + '.png'
    await stage.screenshot({ path: root + '/' + file })
    rows.push({ seed, file, x: (width * (1 + p.x)) / 2, y: (height * (1 - p.y)) / 2 })
  }
  writeFileSync(root + '/shots.json', JSON.stringify({ backend, width, height, rows }, null, 2))
  console.log('Captured', rows.length, backend, 'images in', root)
} finally {
  await browser.close()
}
