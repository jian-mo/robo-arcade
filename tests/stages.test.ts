import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { stages, gameInfo, nextStage, selectedStage } from '../src/core/stages.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { challengeURL, initialLayout } from '../src/core/challenge.ts'
import { parseRecord } from '../src/core/evidence.ts'
import { RULES, STAGE_RULES, HZ } from '../src/core/protocol.ts'
import { Simulation } from '../src/physics/simulation.ts'
import { verify, reviewReplay } from '../src/physics/verify.ts'
import { inWagon, packedCount, wagon, sleigh } from '../src/physics/workshop.ts'
import { board } from '../server/board.ts'
import { memoryStores } from './support/store.ts'
const mj = await load()

test('each workshop bot runs under its actual stage rules and meets the physical goal', () => {
  for (const [i, stage] of stages.entries()) {
    assert.equal(nextStage(stage), stages[i + 1])
    assert.ok(gameInfo[stage].title.length > 0)
    const record = houseRun(stage)
    const link = new URL(
      challengeURL(new URL('https://game.example/play/?daily=1#abc'), record.seed, stage),
    )
    assert.equal(selectedStage(link), stage)
    assert.equal(initialLayout(link), record.seed)
    const { frames } = reviewReplay(mj, JSON.stringify(record))
    const last = frames.at(-1)!
    assert.equal(last.stage, stage)
    assert.equal(last.phase, 'won')
    assert.equal(last.score, record.score)
    assert.equal(last.tick, record.ticks)
    assert.equal(last.released, true)
    if (stage === 'bell') {
      assert.ok(frames.some((f) => f.mechanism < -0.003 && f.force[0] + f.force[1] > 0.35))
      assert.ok(last.mechanism > -0.001)
    }
    if (stage === 'express')
      assert.ok(
        Math.max(...frames.map((f) => f.mechanism)) - Math.min(...frames.map((f) => f.mechanism)) > 0.2,
      )
    if (stage === 'sleigh') {
      assert.equal(last.packed, 2)
      assert.ok(frames.some((f) => f.packed === 1))
      assert.ok(frames.filter((f) => f.packed === 2).length >= 12)
    }
  }
})
test('a blank wait never completes a scene, including the spring and moving carriage', () => {
  for (const stage of stages) {
    const simulation = new Simulation(mj, 1, undefined, stage)
    try {
      simulation.command({ op: 'wait', ms: 2400 })
      while (simulation.busy) simulation.advance()
      assert.ok(simulation.ticks >= 2.4 * HZ)
      assert.equal(simulation.frame().score, 0)
      assert.equal(simulation.status, 'playing')
    } finally {
      simulation.dispose()
    }
  }
})
test('recording cannot silently switch to a different task or version', async () => {
  const bell = houseRun('bell')
  assert.throws(() => parseRecord(JSON.stringify({ ...bell, stage: undefined })))
  assert.throws(() => parseRecord(JSON.stringify({ ...bell, schema: RULES })))
  assert.throws(() => parseRecord(JSON.stringify({ ...bell, stage: 'other' })))
  assert.throws(() => parseRecord(JSON.stringify({ ...bell, stage: 'grab', schema: STAGE_RULES })))
  assert.throws(() => verify(mj, JSON.stringify({ ...bell, stage: 'chimney' })))
  const stores = memoryStores()
  const submit = (id: (typeof stages)[number]) =>
    board(stores(id), async () => mj, id).submit(1, {
      run: bell,
      pilot: 'Open',
      nickname: 'Test pilot',
      key: 'a'.repeat(64),
    })
  await assert.rejects(submit('express'), { status: 400 })
  const result = await submit('bell')
  assert.equal(result.entry.stage, 'bell')
  assert.equal(result.entry.score, 988)
  assert.equal((await stores('grab').read(1)).rows.length, 0)
})
test('one gift never wins the finale, and moving a loaded gift outside revokes its count', () => {
  const run = houseRun('sleigh')
  const sim = new Simulation(mj, run.seed, run.schema, run.stage)
  try {
    for (const step of run.commands.slice(0, 8)) {
      sim.command(step.command)
      while (sim.busy) sim.advance()
    }
    sim.command({ op: 'wait', ms: 900 })
    while (sim.busy) sim.advance()
    assert.equal(sim.frame().packed, 1)
    assert.equal(sim.status, 'playing')
  } finally {
    sim.dispose()
  }
  const q = new Float64Array(37)
  q.set([sleigh.x - 0.05, sleigh.y, sleigh.z + sleigh.base + 0.028], 23)
  q.set([sleigh.x + 0.05, sleigh.y, sleigh.z + sleigh.base + 0.032], 30)
  assert.equal(packedCount(q), 2)
  q[30] += 1
  assert.equal(packedCount(q), 1)
  q[25] += 0.2
  assert.equal(packedCount(q), 0)
})
test('a high, held, or left-behind toy cannot count as a loaded train', () => {
  const q = new Float64Array(24)
  q.set([wagon.x, wagon.y, wagon.z + wagon.base + 0.029], 9)
  assert.equal(inWagon(q, false), 'settling')
  assert.equal(inWagon(q, true), 'held')
  q[23] = 0.11
  assert.equal(inWagon(q, false), 'outside')
  q[10] += 0.11
  q[11] += 0.08
  assert.equal(inWagon(q, false), 'outside')
})
