import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { parseProgram } from '../src/core/commands.ts'
import { HZ } from '../src/core/protocol.ts'
const mj = await load()
const program = `MOVE -120 0 160
MOVE -120 0 ${process.argv[2] ?? 69}
GRIP ${process.argv[3] ?? 49}
MOVE -120 0 185
MOVE 200 0 185
MOVE 200 0 140
GRIP 80
WAIT 1200`
const t = performance.now()
const sim = new Simulation(mj, 1)
const p = performance.now()
for (const cmd of parseProgram(program)) {
  if (sim.done) break
  sim.command(cmd)
  do {
    sim.advance()
    if (!sim.busy || (process.env.VERBOSE && sim.ticks % 100 === 0)) {
      const f = sim.frame()
      console.log(
        (sim.ticks / HZ).toFixed(2),
        f.message,
        f.tool.map(Math.round),
        'gap',
        f.grip.toFixed(2),
        'force',
        f.force.map((n) => +n.toFixed(2)),
        'dog',
        [77, 78, 79, 86].map((i) => Math.round(f.bodies[i] * 1000)),
        f.phase,
      )
    }
  } while (sim.busy)
}
const e = performance.now()
console.log(
  'build ms',
  Math.round(p - t),
  'run ms',
  Math.round(e - p),
  'physics Hz',
  Math.round((sim.ticks * 1000) / (e - p)),
)
sim.dispose()
