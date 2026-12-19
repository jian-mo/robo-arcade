import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { schedule, evaluate, input } from '../scripts/arena-research.ts'
import { Simulation } from '../src/physics/simulation.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { verify } from '../src/physics/verify.ts'
import { parseRecord } from '../src/core/evidence.ts'
import { VILLAGE_RULES, SHOP_RULES } from '../src/core/protocol.ts'
const mj = await load()
test('private schedule, frozen trial denominator and observation restrictions', async () => {
  const key = 'a'.repeat(64)
  const suite = schedule(key)
  assert.equal(suite.length, 2500)
  assert.deepEqual(suite, schedule(key))
  assert.notEqual(suite[1].other, schedule('b'.repeat(64))[1].other)
  assert.equal(new Set(suite.slice(0, 5).map((s) => s.base)).size, 1)
  const run = await evaluate(mj, suite[0], 'no-touch', (f) => {
    for (const key of ['seed', 'condition', 'bodies', 'rig', 'force', 'torques', 'pads', 'contacts'])
      assert.equal(key in f, false)
    return { command: { op: 'wait', ms: 1 } }
  })
  assert.equal(run.row.won, false)
  assert.equal(run.row.status, 'invalid')
  const sim = new Simulation(mj, 1, undefined, 'balance')
  try {
    assert.equal('needle' in input(sim.frame(), 'no-dial'), false)
  } finally {
    sim.dispose()
  }
})
test('an unsupported sleigh falls and a weightless balancing attempt cannot pass', () => {
  for (const stage of ['bridge', 'balance'] as const) {
    const sim = new Simulation(mj, 1, undefined, stage)
    try {
      const cmds = houseRun(stage).commands
      for (const { command } of stage === 'bridge' ? cmds.slice(8) : cmds) {
        sim.command(stage === 'balance' && command.op === 'grip' ? { op: 'grip', mm: 80 } : command)
        while (sim.busy) sim.advance()
      }
      assert.equal(sim.status, 'playing')
      if (stage === 'bridge') assert.match(sim.frame().rig!.caption, /fell/)
    } finally {
      sim.dispose()
    }
  }
})
test('finale requires a physical strike after the star winds and releases', () => {
  const e = houseRun('finale')
  assert.equal(e.schema, VILLAGE_RULES)
  assert.throws(() => parseRecord(JSON.stringify({ ...e, schema: SHOP_RULES })))
  let bell = 0
  verify(mj, JSON.stringify(e), (f) => {
    for (const s of f.sounds || []) if (s.hits.some((h) => h.material === 'bell')) bell = s.tick
  })
  assert.ok(bell > e.commands.at(-3)!.tick && bell < e.ticks)
  const sim = new Simulation(mj, 1, undefined, 'finale')
  try {
    for (const { command } of e.commands) {
      if (command.op === 'move' && command.yaw > 0) sim.command({ ...command, yaw: 0 })
      else sim.command(command)
      while (sim.busy) sim.advance()
    }
    assert.equal(sim.status, 'playing')
  } finally {
    sim.dispose()
  }
})
test('empty grip and a vertical wrist cannot wind the compound key', () => {
  for (const mode of ['open', 'flat']) {
    const sim = new Simulation(mj, 1, undefined, 'musicbox')
    try {
      for (const { command } of houseRun('musicbox').commands) {
        sim.command(
          command.op === 'grip' && mode === 'open'
            ? { ...command, mm: 80 }
            : command.op === 'move' && mode === 'flat'
              ? { ...command, tilt: [0, 0] }
              : command,
        )
        while (sim.busy) sim.advance()
      }
      assert.equal(sim.status, 'playing')
    } finally {
      sim.dispose()
    }
  }
})
