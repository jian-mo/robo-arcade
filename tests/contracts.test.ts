import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseRecord, REPLAY_BYTES } from '../src/core/evidence.ts'
import { MAX_COMMANDS, STRIDE, RULES } from '../src/core/protocol.ts'
import { Simulation } from '../src/physics/simulation.ts'
import { spawn } from '../src/physics/scene.ts'
import { verify } from '../src/physics/verify.ts'
import { validated } from '../src/core/commands.ts'
import load from '@mujoco/mujoco'
import panda from '../src/assets/panda.json'
const mj = await load()
test('Panda mesh indices and byte offsets are in bounds', () => {
  const buf = readFileSync('src/assets/panda.bin')
  let triangles = 0,
    vertexCount = 0
  for (const [offset, n, indices] of Object.values(panda.meshes)) {
    assert.ok(n > 0 && n < 65536 && indices % 3 === 0)
    const index = offset + n * 10
    assert.ok(index + indices * 2 <= buf.byteLength)
    for (let i = 0; i < indices; i++) assert.ok(buf.readUInt16LE(index + i * 2) < n)
    triangles += indices / 3
    vertexCount += n
  }
  assert.equal(triangles, 134888)
  assert.ok(vertexCount < 100000)
})
test('record ingestion rejects nonphysical schedules and out of range values', () => {
  const base = {
    schema: RULES,
    seed: 1,
    ticks: 20,
    status: 'ended',
    score: 0,
    elapsedMs: 20,
    commands: [{ tick: 0, command: { op: 'wait', ms: 20 } }],
  }
  for (const v of [
    { seed: -1 },
    { seed: 1.1 },
    { ticks: 7 },
    { status: 'won', score: 2000 },
    { score: 0.1 },
    { elapsedMs: -6 },
    { commands: [] },
    { commands: Array(MAX_COMMANDS + 1).fill(base.commands[0]) },
    { schema: 'past' },
  ])
    assert.throws(() => parseRecord(JSON.stringify({ ...base, ...v })))
  assert.throws(() => parseRecord(' '.repeat(REPLAY_BYTES + 1)))
  for (const cmd of [
    { op: 'move', xyz: [0, 0, NaN], yaw: 0 },
    { op: 'grip', mm: Infinity },
    { op: 'joint', joint: 1, degrees: '1' },
    null,
  ])
    assert.throws(() => validated(cmd))
  assert.throws(() =>
    verify(mj, JSON.stringify({ ...base, commands: [...base.commands, ...base.commands] })),
  )
})
test('failed IK does not mutate the live robot or start the clock', () => {
  const sim = new Simulation(mj, 1)
  try {
    const prev = sim.frame()
    assert.throws(() => sim.command({ op: 'move', xyz: [0, 220, 10], yaw: 0 }), /outside reach/)
    assert.equal(sim.status, 'ready')
    assert.deepEqual(prev, sim.frame())
  } finally {
    sim.dispose()
  }
})
test('all joints advance in both directions and respect the command limit', () => {
  const s = new Simulation(mj, 1)
  try {
    for (let j = 1; j <= 7; j++)
      for (const dir of [1, -1]) {
        const before = s.frame().joints[j - 1]
        s.command({ op: 'joint', joint: j, degrees: dir * 2 })
        while (s.busy) s.advance()
        assert.ok(dir * (s.frame().joints[j - 1] - before) > 1.2)
      }
    for (let i = 14; i < MAX_COMMANDS; i++) {
      s.command({ op: 'wait', ms: 10 })
      s.advance()
    }
    assert.equal(s.status, 'limit')
    assert.equal(s.evidence(0).commands.length, MAX_COMMANDS)
    assert.equal(verify(mj, JSON.stringify(s.evidence(0))).status, 'limit')
  } finally {
    s.dispose()
  }
})
test('repeated layout startup is deterministic with a constant step', () => {
  for (const id of [2, 1709, 999999]) {
    const a = new Simulation(mj, id),
      b = new Simulation(mj, id)
    try {
      for (const sim of [a, b]) {
        sim.command({ op: 'wait', ms: 15 })
        sim.advance()
        assert.equal(sim.ticks, STRIDE)
        sim.advance()
        assert.ok(!sim.busy)
      }
      assert.deepEqual(a.frame(), b.frame())
    } finally {
      a.dispose()
      b.dispose()
    }
  }
  assert.throws(() => spawn(0))
})
