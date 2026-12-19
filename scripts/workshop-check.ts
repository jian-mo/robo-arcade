/** Regression harness only. Uses the fixture layout and known rail timing.
 * These commands are never available to the input controller. */
import { writeFileSync } from 'node:fs'
import { band } from '../src/physics/launch.ts'
import { keys } from '../src/physics/chimes.ts'
import { cars, ballSpot, starPoint, hidingPlace } from '../src/physics/missions.ts'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { spawn } from '../src/physics/scene.ts'
import { parcels } from '../src/physics/workshop.ts'
import { keyPose } from '../src/physics/clockwork.ts'
import { DEG, HZ, cabinet, type Command } from '../src/core/protocol.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { isMechanism, stages, type Stage } from '../src/core/stages.ts'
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
    if (isMechanism(stage)) {
      for (const { command } of houseRun(stage).commands) act(command)
    } else if (stage === 'launch') {
      const [lo, hi] = band(seed)
      move(-65, 20, seed === 1 ? 68 : Math.round(110 - 500 * (lo + hi)))
      move(-65, 20, 163)
      wait(4600)
    } else if (stage === 'chimes') {
      grip(8)
      for (const { x, y, z } of keys(seed)) {
        move(x, y, z + 45)
        move(x, y, z - 4)
        move(x, y, z + 50)
      }
      wait(400)
    } else if (stage === 'bell') {
      move(-65, 20, 69)
      move(-65, 20, 150)
    } else if (stage === 'bowling') {
      const y = Math.round((0.47 - ballSpot(seed)[0]) * 1000)
      grip(0)
      move(-265, y, 160)
      move(-265, y, 69)
      move(-45, y, 69)
      wait(1800)
    } else if (stage === 'train') {
      for (const [i, p] of cars(seed).entries()) {
        const [x, y] = cabinet([p.x, p.y, 0]).map(Math.round)
        lift(x, y, 26, 32, p.angle / DEG)
        const dest = i === 0 ? -52 : 52
        move(186, dest, 188)
        move(186, dest, 49)
        grip(80)
        move(186, dest, 180)
      }
    } else if (stage === 'star') {
      const [x, y] = cabinet(starPoint(seed)).map(Math.round)
      lift(x, y, 19, 44, 0)
      move(169, 10, 223)
      move(169, 10, 172)
      grip(80)
      move(169, 10, 221)
      move(-65, 20, 175)
      move(-65, 20, 69)
      move(-65, 20, 160)
    } else if (stage === 'wind') {
      const { x, y, z, yaw, pitch, roll } = keyPose(seed)
      const twist = (h: number, offset = 0) =>
        act({ op: 'move', xyz: [x, y, h], yaw: yaw + offset, tilt: offset ? [27, -9] : [pitch, roll] })
      twist(198)
      twist(z)
      grip(5)
      twist(z, 40)
      grip(80)
      twist(200, 40)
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
      const pose = stage === 'search' ? hidingPlace(seed) : spawn(seed)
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
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(stage)) continue
  const fail: number[] = []
  let ticks = 0,
    won = 0,
    errors = 0
  const runs = count
  for (let n = 0; n < runs; n++) {
    const seed = n === 0 ? 1 : ((n * 7919) % 999998) + 1
    try {
      const e = check(stage, seed)
      if (process.env.WRITE && seed === 1 && e.status === 'won')
        writeFileSync('.cache/' + stage + '.json', JSON.stringify(e))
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
  // Fixed traces should fail on some new worlds. Require the reference win.
  if (errors || fail.includes(1) || (!isMechanism(stage) && won !== runs)) process.exitCode = 1
}
