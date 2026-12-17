import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { parseProgram } from '../src/core/commands.ts'
import { verify } from '../src/physics/verify.ts'
import { parseRecord } from '../src/core/evidence.ts'
import { cabinet, world, MAX_TICKS } from '../src/core/protocol.ts'
const mj = await load()

function take(gap: number) {
  const sim = new Simulation(mj, 1)
  try {
    const forces: number[] = []
    const frames = []
    for (const cmd of parseProgram(
      'MOVE -120 0 160\nMOVE -120 0 68\nGRIP ' +
        gap +
        '\nMOVE -120 0 185\nMOVE 200 0 185\nMOVE 200 0 140\nGRIP 80\nWAIT 1200',
    )) {
      if (sim.done) break
      sim.command(cmd)
      do {
        sim.advance()
      } while (sim.busy)
      const f = sim.frame()
      forces.push(Math.min(...f.force))
      frames.push(f)
    }
    sim.end()
    return { frames, forces, evidence: sim.evidence(0) }
  } finally {
    sim.dispose()
  }
}
test('bounded literal motion language', () => {
  assert.equal(parseProgram('move 1 -20 35 # safe\n GRIP 62.5\nJoint 2 -5\nWAIT 30').length, 4)
  for (const text of [
    '',
    '__proto__',
    'GRIP NaN',
    'MOVE 0 0 0',
    'MOVE 0 0 65 180',
    'JOINT 2.1 5',
    'JOINT 9 1',
    'GRIP 100',
    'PICK Mochi',
    'WAIT 1e9',
    'GRIP 80\n'.repeat(33),
  ])
    assert.throws(() => parseProgram(text))
})
test('table frame round trip', () =>
  assert.deepEqual(cabinet(world([-100, 0, 55])).map(Math.round), [-100, 0, 55]))
test('same path succeeds with physical compression and fails with loose grip', () => {
  const a = take(28),
    b = take(62)
  assert.equal(a.evidence.status, 'won')
  assert.ok(a.frames[2].grip > 40 && a.frames[2].grip < 64)
  assert.ok(a.forces[3] > 1 && a.frames[3].lifted)
  const lift = a.frames[3]
  assert.ok(lift.contacts >= 2)
  for (const side of [0, 1]) {
    const mapped = lift.pads.slice(side * 16, side * 16 + 16).reduce((a, b) => a + b, 0)
    assert.ok(mapped > 1 && mapped <= lift.force[side] + 0.0001)
  }
  assert.equal(lift.torques.length, 7)
  assert.ok(a.frames.at(-1)?.released)
  assert.equal(b.evidence.status, 'ended')
  assert.ok(!b.frames[3].lifted && b.forces[3] < 0.01)
  assert.equal(b.evidence.score, 0)
})
test('fresh WASM world reproduces outcome and rejects altered evidence', () => {
  const rec = take(28).evidence
  assert.deepEqual(verify(mj, JSON.stringify(rec)), rec)
  assert.throws(() => verify(mj, JSON.stringify({ ...rec, score: 0 })))
  assert.throws(() => parseRecord(JSON.stringify({ ...rec, ticks: MAX_TICKS + 5 })))
  assert.throws(() => parseRecord(JSON.stringify({ ...rec, commands: rec.commands.slice(1) })))
})
test('joint actuator actually moves, stop holds and a new seed is isolated', () => {
  const a = new Simulation(mj, 2),
    b = new Simulation(mj, 3)
  try {
    const q = a.frame().joints[6]
    a.command({ op: 'joint', joint: 7, degrees: 5 })
    assert.throws(() => a.command({ op: 'grip', mm: 20 }))
    for (let i = 0; i < 15; i++) a.advance()
    assert.ok(a.frame().joints[6] > q + 1)
    a.command({ op: 'stop' })
    assert.equal(a.busy, false)
    assert.equal(b.ticks, 0)
    assert.notEqual(a.frame().bodies[78], b.frame().bodies[78])
    a.end()
    assert.equal(verify(mj, JSON.stringify(a.evidence(42))).status, 'ended')
  } finally {
    a.dispose()
    b.dispose()
  }
})
