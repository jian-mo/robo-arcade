import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { campaign } from '../server/totals.ts'
import { board } from '../server/board.ts'
import { memoryStores } from './support/store.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { crowned, tree, trackY, berths, trainCount, downPins } from '../src/physics/missions.ts'
import { mixMusic } from '../src/core/music.ts'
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
test('replay music loops at the track boundary, respects volume and fades under the prize cue', () => {
  const music = new Float32Array([0.1, 0.2, 0.3])
  const rendered = new Float32Array(5)
  mixMusic(rendered, 3000, music, 24000, 0.5)
  assert.deepEqual(rendered, new Float32Array([0.05, 0.1, 0.15, 0.05, 0.1]))
  const cue = new Float32Array([0.25, 0.25, 0.25])
  mixMusic(cue, 3000, music, 3001)
  assert.ok(cue[0] > 0.25 && cue[0] < 0.251)
  assert.equal(cue[1], 0.25)
  assert.equal(cue[2], 0.25)
})
test('team display uses retained records across scenes and excludes Open and withdrawn entries', async () => {
  const stores = memoryStores(),
    totals = campaign(stores),
    key = 'b'.repeat(64)
  const ref = (id: 'launch' | 'hook' | 'baskets') => board(stores(id), async () => mj, id)
  const h = await ref('launch').submit(1, {
    run: houseRun('launch'),
    pilot: 'Human',
    nickname: 'Snow',
    key,
  })
  const a = await ref('hook').submit(1, { run: houseRun('hook'), pilot: 'AI', nickname: 'Winter', key })
  await ref('baskets').submit(1, { run: houseRun('baskets'), pilot: 'Open', nickname: 'Studio', key })
  const s = await totals.get(1)
  assert.equal(s.Human, h.entry.score)
  assert.equal(s.AI, a.entry.score)
  assert.equal(s.champions.launch?.nickname, 'Snow')
  assert.equal(s.champions.baskets, undefined)
  assert.equal((await totals.get(2)).Human, 0)
  await ref('launch').remove(1, { id: h.entry.id, key })
  totals.clear(1)
  assert.equal((await totals.get(1)).Human, 0)
  assert.equal((await totals.get(1)).champions.launch, undefined)
})
