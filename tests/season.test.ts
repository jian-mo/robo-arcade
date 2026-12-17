import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import load from '@mujoco/mujoco'
import { campaign } from '../server/totals.ts'
import { board } from '../server/board.ts'
import { memoryStores } from './support/store.ts'
import { stages } from '../src/core/stages.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { crowned, tree, trackY, berths, trainCount, downPins } from '../src/physics/missions.ts'
import { mixMusic, tune } from '../src/core/music.ts'
import { Simulation } from '../src/physics/simulation.ts'
const mj = await load()

test('pins must tip, carriages must line up, and the star must sit upright on the pin', () => {
  const q = new Float64Array(51)
  assert.equal(downPins(q), 0)
  for (const at of [30, 37, 44]) q.set([0.707, 0.707, 0, 0], at + 3)
  assert.equal(downPins(q), 3)
  q.fill(0)
  for (const [i, x] of berths.entries()) q.set([x, trackY, 0.136, 1, 0, 0, 0], 23 + 7 * i)
  assert.equal(trainCount(q), 2)
  q.set([0, 0, 0, 1], 26)
  assert.equal(trainCount(q), 1)
  q[30] += 0.02
  assert.equal(trainCount(q), 0)
  q.set([tree[0], tree[1], tree[2] + 0.017, 1, 0, 0, 0], 23)
  assert.equal(crowned(q), true)
  q.set([0.707, 0, 0.707, 0], 26)
  assert.equal(crowned(q), false)
  q.set([1, 0, 0, 0], 26)
  q[23] += 0.012
  assert.equal(crowned(q), false)
})
test('opening bell commands alone cannot clear The North Star', () => {
  const sim = new Simulation(mj, 1, undefined, 'star')
  try {
    for (const step of houseRun('bell').commands) {
      sim.command(step.command)
      while (sim.busy) sim.advance()
    }
    assert.equal(sim.status, 'playing')
    assert.equal(sim.frame().packed, 0)
  } finally {
    sim.dispose()
  }
})
test('ten distinct finite arrangements leave headroom and fade at the recording boundary', () => {
  const hashes = new Set()
  for (const stage of stages) {
    const song = tune(stage)
    assert.ok(song.length >= 35 * 48000)
    hashes.add(createHash('sha256').update(song).digest('hex'))
    let peak = 0
    for (const n of song) peak = Math.max(peak, Math.abs(n))
    assert.ok(peak > 0.01 && peak < 0.14)
    const mono = new Float32Array(48000)
    mixMusic(mono, song.length - 24000, song, song.length + 23000)
    assert.equal(mono.at(-1), 0)
    assert.ok(mono.some((x) => Math.abs(x) > 0.001))
  }
  assert.equal(hashes.size, 10)
})
test('team display uses retained records across scenes and excludes Open and withdrawn entries', async () => {
  const stores = memoryStores(),
    totals = campaign(stores),
    key = 'b'.repeat(64)
  const ref = (id: 'bell' | 'grab' | 'search') => board(stores(id), async () => mj, id)
  const h = await ref('bell').submit(1, { run: houseRun('bell'), pilot: 'Human', nickname: 'Snow', key })
  const a = await ref('grab').submit(1, { run: houseRun('grab'), pilot: 'AI', nickname: 'Winter', key })
  await ref('search').submit(1, { run: houseRun('search'), pilot: 'Open', nickname: 'Studio', key })
  const s = await totals.get(1)
  assert.equal(s.Human, h.entry.score)
  assert.equal(s.AI, a.entry.score)
  assert.equal(s.champions.bell?.nickname, 'Snow')
  assert.equal(s.champions.search, undefined)
  assert.equal((await totals.get(2)).Human, 0)
  await ref('bell').remove(1, { id: h.entry.id, key })
  totals.clear(1)
  assert.equal((await totals.get(1)).Human, 0)
  assert.equal((await totals.get(1)).champions.bell, undefined)
})
