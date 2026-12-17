/** Regression harness only. Uses the fixture layout and known rail timing.
 * These commands are never available to the input controller. */
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { spawn } from '../src/physics/scene.ts'
import { parcels } from '../src/physics/workshop.ts'
import { DEG, HZ, cabinet, type Command } from '../src/core/protocol.ts'
import { stages, type Stage } from '../src/core/stages.ts'
import { verify } from '../src/physics/verify.ts'
const count = Number(process.argv[2] || 10)
if (!Number.isInteger(count) || count < 1 || count > 250) throw Error('Use 1–250 layouts.')
const mj = await load()
function check(stage: Stage, seed: number) {
  const sim = new Simulation(mj, seed, undefined, stage)
  function act(c: Command) {
    if (sim.done) return
    sim.command(c)
    while (sim.busy) sim.advance()
  }
  const move = (x: number, y: number, z: number, yaw = 0) => act({ op: 'move', xyz: [x, y, z], yaw })
  const grip = (mm: number) => act({ op: 'grip', mm })
  const wait = (ms: number) => act({ op: 'wait', ms })
  const lift = (x: number, y: number, z: number, aperture: number, yaw: number) => {
    move(x, y, 168, yaw)
    move(x, y, z, yaw)
    grip(aperture)
    move(x, y, 200, yaw)
  }
  try {
    if (stage === 'bell') {
      move(-65, 20, 69)
      move(-65, 20, 150)
    } else if (stage === 'sleigh') {
      const boxes = parcels(seed)
      for (const [i, p] of boxes.entries()) {
        const [x, y] = cabinet([p.x, p.y, 0]).map(Math.round)
        lift(x, y, Math.round(p.half[2] * 1000) + 2, i === 0 ? 36 : 39, p.angle / DEG)
        const dest = i === 0 ? -48 : 48
        move(200, dest, 198)
        move(200, dest, 115)
        grip(80)
        move(200, dest, 198)
      }
    } else {
      const pose = spawn(seed)
      if (stage === 'express') pose.y = Math.min(pose.y, -0.106)
      const [x, y] = cabinet([pose.x, pose.y, 0]).map(Math.round)
      lift(x, y, 68, 28, +(pose.angle / DEG).toFixed(1))
      const dest = stage === 'express' ? 76 : 200
      move(dest, 0, 200)
      move(dest, 0, stage === 'express' ? 211 : 159)
      if (stage === 'express') {
        // At this height the feet clear the approaching rail. Lead the
        // left turnaround by the measured jaw-opening and fall time.
        const arrival = sim.ticks / HZ + 0.29
        const delay = (2.85 - (arrival % 3.8) + 3.8) % 3.8
        if (delay > 0.01) wait(Math.round(delay * 1000))
      }
      grip(80)
    }
    wait(1500)
    sim.end()
    const e = sim.evidence(0)
    if (process.env.RECHECK === '1') verify(mj, JSON.stringify(e))
    return e
  } finally {
    sim.dispose()
  }
}
for (const stage of stages) {
  const fail: number[] = []
  let ticks = 0,
    won = 0,
    errors = 0
  const runs = stage === 'bell' ? 1 : count
  for (let n = 0; n < runs; n++) {
    const seed = n === 0 ? 1 : ((n * 7919) % 999998) + 1
    try {
      const e = check(stage, seed)
      ticks += e.ticks
      if (e.status === 'won') won++
      else fail.push(seed)
    } catch (e) {
      console.error(stage, seed, String(e))
      fail.push(seed)
      errors++
    }
  }
  console.log(JSON.stringify({ stage, runs, won, ticks, errors, fail }))
  if (errors || won !== runs) process.exitCode = 1
}
