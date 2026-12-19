import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import {
  stages,
  archive,
  classic,
  playable,
  gameInfo,
  nextStage,
  selectedStage,
} from '../src/core/stages.ts'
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
  assert.equal(new Set(playable).size, 22)
  assert.equal(archive.length, 11)
  for (const list of [classic, stages]) list.forEach((id, i) => assert.equal(nextStage(id), list[i + 1]))
  assert.equal(nextStage('sleigh'), 'star')
  for (const stage of [...stages, ...archive]) {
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
    if (stage === 'launch') {
      assert.equal(last.launch?.mode, 'home')
      assert.equal(last.launch?.attempts, 1)
    }

    if (stage === 'express')
      assert.ok(
        Math.max(...frames.map((f) => f.mechanism)) - Math.min(...frames.map((f) => f.mechanism)) > 0.2,
      )
    if (stage === 'wind') {
      assert.equal(last.packed, 30)
      assert.ok(frames.some((f) => f.winding?.gripped && Math.min(...f.force) > 0.12))
      assert.ok(frames.some((f) => f.mechanism >= Math.PI / 6))
      assert.ok(frames.some((f) => f.chute === 'held'))
      assert.ok(last.grip >= 50 && last.tool[2] >= 153)
    }
  }
})
test('the chime practice recording still trips all three spring latches', () => {
  const { frames } = reviewReplay(mj, JSON.stringify(houseRun('chimes')))
  const last = frames.at(-1)!
  assert.equal(last.chimes?.lit, 7)
  assert.ok(last.chimes?.latch.every((v) => v > 0.6 && v < 0.71))
  assert.ok(last.chimes?.stroke.every((v) => v <= 0.0014))
  for (let k = 0; k < 3; k++) assert.ok(frames.some((f) => f.chimes!.stroke[k] >= 0.011))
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
  const submit = (id: (typeof stages)[number] | 'bell') =>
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
test('clockwork needs all three wrist axes, a loaded pinch, release and clearance', () => {
  const run = houseRun('wind')
  for (const omit of ['pitch', 'roll', 'yaw', 'pinch', 'lift']) {
    const sim = new Simulation(mj, run.seed, run.schema, run.stage)
    try {
      for (const step of run.commands) {
        const cmd = structuredClone(step.command)
        if (cmd.op === 'move') {
          if (omit === 'yaw') cmd.yaw = 0
          if (omit === 'pitch' && cmd.tilt) cmd.tilt[0] = 0
          if (omit === 'roll' && cmd.tilt) cmd.tilt[1] = 0
          if (omit === 'lift' && step.tick > 1600) continue
        }
        if (omit === 'pinch' && cmd.op === 'grip') cmd.mm = 80
        sim.command(cmd)
        while (sim.busy) sim.advance()
      }
      assert.equal(sim.status, 'playing', omit)
      assert.equal(sim.frame().chute, omit === 'lift' ? 'held' : 'outside', omit)
      assert.equal(sim.frame().score, 0)
    } finally {
      sim.dispose()
    }
  }
})
test('clockwork is isolated from legacy sleigh runs and scores', () => {
  const old = houseRun('sleigh')
  assert.equal(selectedStage(new URL('https://example.com/?stage=sleigh')), 'sleigh')
  assert.equal(verify(mj, JSON.stringify(old)).score, old.score)
  assert.throws(() => verify(mj, JSON.stringify({ ...old, stage: 'wind' })))
  assert.throws(() => parseRecord(JSON.stringify({ ...houseRun('wind'), schema: STAGE_RULES })))
})
test('archived sleigh runs still require both parcels', () => {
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
