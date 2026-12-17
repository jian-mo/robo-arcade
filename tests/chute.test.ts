import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { arena, RULES, ORIGINAL_RULES, HZ, STRIDE } from '../src/core/protocol.ts'
import { chuteState } from '../src/physics/chute.ts'
import { parseProgram } from '../src/core/commands.ts'
import { reviewReplay, verify } from '../src/physics/verify.ts'
const mj = await load()
const old = readFileSync('tests/fixtures/low-carry.json', 'utf8')

test('a delivery needs both head and torso below the opening with the arm clear', () => {
  const { center, goal, half, table } = arena
  assert.equal(chuteState(center, goal, 0, 0, false), 'settling')
  assert.equal(chuteState(center, goal, 0, 0, true), 'held')
  assert.equal(chuteState(center, goal, 0, table, false), 'edge')
  assert.equal(chuteState(center, goal, table - 0.02, 0, false), 'edge')
  assert.equal(chuteState(center + half + 0.001, goal, 0, 0, false), 'edge')
  assert.equal(chuteState(center, goal - half - 0.035, 0, 0, false), 'outside')
  assert.equal(chuteState(center, goal, table + 0.1, 0, false), 'outside')
})
function run(program: string) {
  const sim = new Simulation(mj, 1)
  let count = 0
  try {
    for (const cmd of parseProgram(program)) {
      if (sim.done) break
      sim.command(cmd)
      while (sim.busy) {
        sim.advance()
        count = sim.frame().released ? count + STRIDE : 0
        if (count < HZ / 2) assert.notEqual(sim.status, 'won')
      }
    }
    sim.end()
    return { f: sim.frame(), count }
  } finally {
    sim.dispose()
  }
}
const carry = (z: number, gap: number, x = 200) =>
  [
    'MOVE -120 0 160',
    'MOVE -120 0 68',
    'GRIP 28',
    'MOVE -120 0 ' + z,
    'MOVE ' + x + ' 0 ' + z,
    'GRIP ' + gap,
    'WAIT 1800',
  ].join('\n')
test('low carry, partial opening and a slide all complete after half a second', () => {
  for (const p of [
    carry(91, 80),
    carry(185, 58),
    'MOVE -220 0 140\nGRIP 0\nMOVE -220 0 35\nMOVE 210 0 35',
  ]) {
    const { f, count } = run(p)
    assert.equal(f.phase, 'won')
    assert.equal(f.chute, 'delivered')
    assert.equal(count, HZ / 2)
    if (p.includes('GRIP 0')) assert.equal(f.lifted, false)
    if (p.includes('GRIP 58')) assert.ok(f.grip < 59)
  }
})
test('a drop outside the opening still scores zero', () => {
  const { f } = run(carry(160, 80, 16))
  assert.equal(f.score, 0)
  assert.equal(f.phase, 'ended')
  assert.equal(f.chute, 'outside')
})
test('recover a verified historical miss using only its original actions', () => {
  const original = verify(mj, old)
  assert.equal(original.schema, ORIGINAL_RULES)
  assert.equal(original.score, 0)
  const { frames, recovered } = reviewReplay(mj, old)
  assert.ok(recovered)
  assert.equal(recovered.schema, RULES)
  assert.equal(recovered.score, 966)
  assert.equal(recovered.status, 'won')
  assert.equal(recovered.ticks, 2355)
  assert.equal(recovered.elapsedMs, JSON.parse(old).elapsedMs)
  assert.deepEqual(recovered.commands, original.commands.slice(0, recovered.commands.length))
  assert.equal(frames.at(-1)?.tick, recovered.ticks)
  assert.equal(verify(mj, JSON.stringify(recovered)).score, 966)
  assert.throws(() => reviewReplay(mj, JSON.stringify({ ...original, score: 100 })))
})
test('do not extend short runs or change an existing win', () => {
  const short = { ...JSON.parse(old), ticks: 2250 }
  const { frames, recovered } = reviewReplay(mj, JSON.stringify(short))
  assert.equal(frames.at(-1)?.chute, 'settling')
  assert.equal(recovered, undefined)
  const win = reviewReplay(mj, readFileSync('tests/fixtures/v1-delivery.json', 'utf8'))
  assert.equal(win.recovered, undefined)
  assert.equal(win.frames.at(-1)?.score, 957)
  assert.equal(win.frames.at(-1)?.tick, 2855)
})
