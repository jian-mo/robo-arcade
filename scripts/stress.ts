/** Fixture-driven reachability calibration. Uses known layout metadata only
 * in the test harness. No such command or observation exists in the UI. */
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { spawn } from '../src/physics/scene.ts'
import { cabinet, DEG, HZ, type Command } from '../src/core/protocol.ts'

const mj = await load()
const count = Number(process.argv[2] || 100)
const durations: number[] = [],
  failures: { seed: number; reason: string }[] = []
let ticks = 0,
  exposure = 0
const t0 = performance.now()
for (let i = 1; i <= count; i++) {
  const seed = i === 1 ? 1 : 1 + ((i * 7919) % 999998)
  const pose = spawn(seed)
  const [x, y] = cabinet([pose.x, pose.y, 0]).map(Math.round)
  const yaw = Number((pose.angle / DEG).toFixed(1))
  const sim = new Simulation(mj, seed)
  const commands: Command[] = [
    { op: 'move', xyz: [x, y, 160], yaw },
    { op: 'move', xyz: [x, y, 68], yaw },
    { op: 'grip', mm: 28 },
    { op: 'move', xyz: [x, y, 185], yaw },
    { op: 'move', xyz: [200, 0, 185], yaw: 0 },
    { op: 'move', xyz: [200, 0, 140], yaw: 0 },
    { op: 'grip', mm: 80 },
    { op: 'wait', ms: 1200 },
  ]
  const start = performance.now()
  try {
    for (const c of commands) {
      if (sim.done) break
      sim.command(c)
      while (sim.busy) sim.advance()
    }
    if (sim.status !== 'won') failures.push({ seed, reason: sim.status + ':' + sim.frame().lifted })
  } catch (e) {
    failures.push({ seed, reason: String(e) })
  } finally {
    const dt = performance.now() - start
    if (sim.ticks) durations.push((dt * HZ) / sim.ticks)
    ticks += sim.ticks
    exposure += dt
    sim.dispose()
  }
}
durations.sort((a, b) => a - b)
console.log(
  JSON.stringify(
    {
      test: 'known-coordinate regression, not agent performance',
      count,
      delivered: count - failures.length,
      ticks,
      runSeconds: (performance.now() - t0) / 1000,
      physicsHz: Math.round((1000 * ticks) / exposure),
      p95ComputeMsForOneSimSecond: Math.round(durations[Math.floor(durations.length * 0.95)]),
      failures,
    },
    null,
    2,
  ),
)
if (failures.length) process.exitCode = 1
