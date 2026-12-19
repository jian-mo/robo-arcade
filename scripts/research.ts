import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { basename } from 'node:path'
import { Worker } from 'node:worker_threads'
import load from '@mujoco/mujoco'
import { digest, evaluate, schedule, summary, type Row } from './arena-research.ts'
import { gameInfo } from '../src/core/stages.ts'
import type { Agent, Profile } from '../src/agent.ts'
import { conditions } from '../src/physics/experiments.ts'

const [count, ...paths] = process.argv.slice(2)
const profile = process.env.OBSERVATIONS ?? 'sensors'
if (!paths.length || !['sensors', 'no-touch', 'no-dial', 'memoryless'].includes(profile))
  throw Error('npm run research -- 50 policy.mjs [challenger.mjs]')
const key = process.env.ARENA_PRIVATE_KEY ?? randomBytes(32).toString('hex')
const trials = schedule(key, Number(count))
const commitment = digest(JSON.stringify(trials))
const frozen = paths.map((path) => {
  const source = readFileSync(path)
  return {
    name: basename(path)
      .replace(/[^-A-Za-z0-9_. ]/g, '')
      .slice(0, 44),
    hash: digest(source.toString()),
    code: source.toString('base64'),
  }
})
if (new Set(frozen.map((p) => p.hash)).size !== paths.length) throw Error('Duplicate policy')
mkdirSync('.cache', { recursive: true })
const dir = mkdtempSync('.cache/private-')
writeFileSync(dir + '/schedule.json', JSON.stringify(trials))
const mj = await load()
const board: (ReturnType<typeof summary> & { name: string; hash: string })[] = []
console.log('Schedule commitment', commitment, 'private folder', dir)
for (const { name, hash, code } of frozen) {
  const rows: Row[] = []
  const dest = dir + '/' + hash
  mkdirSync(dest)
  writeFileSync(dest + '/policy.mjs', Buffer.from(code, 'base64'))
  for (const t of trials) {
    const create = () =>
      new Worker(new URL('./agent-host.mjs', import.meta.url), {
        workerData: code,
        env: {},
        execArgv: [],
        resourceLimits: { maxOldGenerationSizeMb: 128 },
      })
    let dead = false
    let worker = create()
    const mark = () => {
      dead = true
    }
    worker.on('error', mark)
    let first = true
    const act: Agent = async (frame) => {
      if (!first && profile === 'memoryless') {
        await worker.terminate()
        worker = create()
        worker.on('error', mark)
      }
      first = false
      return new Promise<Awaited<ReturnType<Agent>>>((resolve, reject) => {
        if (dead) return reject(Error('Agent failed'))
        const timer = setTimeout(() => fail(), 5000)
        function cleanup() {
          clearTimeout(timer)
          worker.off('message', got)
          worker.off('error', fail)
          worker.off('exit', fail)
        }
        function got(v: Awaited<ReturnType<Agent>>) {
          cleanup()
          resolve(v)
        }
        function fail() {
          cleanup()
          reject(Error('No decision'))
        }
        worker.once('error', fail)
        worker.once('exit', fail)
        worker.once('message', got)
        worker.postMessage(frame)
      })
    }
    try {
      const result = await evaluate(mj, t, profile as Profile, act)
      rows.push(result.row)
      writeFileSync(dest + '/' + rows.length + '.json', JSON.stringify(result))
      if (rows.length % 25 === 0) console.log(name, rows.length, '/', trials.length)
    } finally {
      await worker.terminate()
    }
  }
  board.push({ name, hash, ...summary(rows) })
}
board.sort((a, b) => b.success - a.success || b.progress - a.progress || b.points - a.points)
writeFileSync(
  dir + '/report.json',
  JSON.stringify({ protocol: 'village/1', commitment, profile, board }, null, 2),
)
const percent = (v: number) => (100 * v).toFixed(1) + '%'
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Robo Arcade · Research results</title>
<style>body{color:#193a31;background:#fcf5e6;margin:0;font:16px/1.6 system-ui}header{background:#073a30;color:#fff6de;padding:36px 6vw}main{max-width:1200px;margin:auto;padding:2vw 6vw}h1,h2{font-family:Georgia,serif;margin:0;font-weight:500}h1{font-size:clamp(30px,5vw,62px)}h2{color:#7c2427;margin-top:1em}p{max-width:70ch}section{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{padding:12px;text-align:right;border-bottom:1px solid #ad9e80}th:first-child,td:first-child{text-align:left;padding-left:0}small{display:block;overflow-wrap:anywhere}strong{color:#ffda98}td b{color:#872826}meter{accent-color:#175c43;width:70px;margin-right:10px}</style>
<header><strong>ROBO ARCADE &nbsp; / &nbsp; RESEARCH</strong><h1>The Christmas workshop</h1>Numeric control · ${profile} · ${count} pairs per scene · ${trials.length} trials per policy</header>
<main><h2>Policy standings</h2><p>Ranked by success across ten scenes. Ties go to higher partial progress, then average points. Every scheduled trial counts. The pilot tests simulated manipulation with numeric observations only.</p>
<section><table><tr><th>Policy</th><th>Wins</th><th>Success</th><th>Progress</th><th>Points</th><th>Replayed</th><th>Invalid</th></tr>
${board.map((r, i) => `<tr><td>${i + 1} · ${r.name}<small>${r.hash.slice(0, 12)}</small></td><td>${r.wins}</td><td><b>${percent(r.success)}</b></td><td>${percent(r.progress)}</td><td>${r.points.toFixed(2)}</td><td>${r.verified}</td><td>${r.invalid}</td></tr>`).join('')}</table></section>
<h2>Paired conditions</h2><section><table><tr><th>Policy</th>${conditions.map((c) => '<th>' + c + '</th>').join('')}</tr>${board.map((r) => '<tr><td>' + r.name + '</td>' + r.byCondition.map((c) => '<td>' + percent(c.rate) + '</td>').join('') + '</tr>').join('')}</table></section>
<h2>Scene results</h2><section><table><tr><th>Scene</th>${board.map((p) => '<th>' + p.name + '</th>').join('')}</tr>${board[0].perScene.map((s, i) => '<tr><td>' + gameInfo[s.stage].title + '</td>' + board.map((r) => '<td><meter value="' + r.perScene[i].rate + '"></meter>' + percent(r.perScene[i].rate) + '</td>').join('') + '</tr>').join('')}</table></section>
<p>Transfer changes simulated actuator response and layout. Physical hardware, vision and player identity are outside this test.</p><small>Schedule SHA-256 · ${commitment}</small></main></html>`
writeFileSync(dir + '/standings.html', html)
console.log(dir + '/standings.html')
