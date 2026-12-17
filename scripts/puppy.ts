/** Standalone art handoff. Build the isolated browser harness and verify a
 * textured GLB round trip in the same browser that exports the file. */
import { chromium } from '@playwright/test'
import { build } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import type { exportToy } from './studio.ts'

const sim = new Simulation(await load(), 1)
const poses = Array.from(sim.frame().bodies)
sim.dispose()
mkdirSync('.cache', { recursive: true })
const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    target: 'es2022',
    lib: { entry: resolve('scripts/studio.ts'), formats: ['iife'], name: 'MochiStudio' },
  },
})
const result = Array.isArray(bundle) ? bundle[0] : bundle
if (!('output' in result)) throw Error('No art bundle')
const script = result.output.find((n) => n.type === 'chunk')
if (!script || script.type !== 'chunk') throw Error('Missing art entry point')
const file = resolve('.cache/studio.html')
writeFileSync(
  file,
  '<!doctype html><meta charset=utf-8><body><script>' +
    script.code.replaceAll(/<\/script/gi, '<\\/script') +
    '</script></body>',
)
const browser = await chromium.launch({
  headless: true,
  channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined,
})
try {
  const page = await browser.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 480))
  })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(file).href)
  const download = page.waitForEvent('download', { timeout: 60000 })
  void download.catch(() => {})
  const report = await page.evaluate(
    (p) =>
      (window as typeof window & { MochiStudio: { exportToy: typeof exportToy } }).MochiStudio.exportToy(
        p,
      ),
    poses,
  )
  if (process.env.REQUIRE_WEBGPU && !report.gpu) throw Error('WebGPU required for this test')
  await (await download).saveAs('.cache/Mochi.glb')
  writeFileSync('.cache/asset-check.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
} finally {
  await browser.close()
}
