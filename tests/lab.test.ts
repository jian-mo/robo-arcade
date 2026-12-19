import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLab } from '../src/lab.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
const lab = await createLab()
test('verified prefix retains launcher energy, cancels future inputs, supports independent retries', async () => {
  const original = houseRun('launch')
  const fork = lab.practice(JSON.stringify(original))
  const short = await fork(150, (t) => {
    assert.equal(t.read().busy, false)
    t.act('MOVE -65 20 175\nWAIT 3500')
  })
  assert.equal(short.status, 'ended')
  const win = await fork(385, (t) => {
    assert.equal(t.read().gauge?.mode, 'charging')
    t.act('MOVE -65 20 175\nWAIT 4900')
  })
  assert.equal(win.status, 'won')
  assert.ok(!('evidence' in win))
  await assert.rejects(fork(original.ticks, () => {}))
  await assert.rejects(fork(12, () => {}))
  assert.throws(() => lab.practice(JSON.stringify({ ...original, score: 1 })))
})
test('numeric gauge policy survives a pair of different spring loads and a rigid script misses', async () => {
  const rows = await lab.compare('launch', [1, 7920], {
    fixed: (t) => {
      t.act('MOVE -65 20 68\nMOVE -65 20 163\nWAIT 4600')
    },
    feedback: (t) => {
      const { band } = t.read().gauge!
      t.act(
        'MOVE -65 20 ' + Math.round(110 - 500 * (band[0] + band[1])) + '\nMOVE -65 20 163\nWAIT 4600',
      )
    },
  })
  assert.deepEqual(
    rows.map((r) => r.status),
    ['won', 'won', 'ended', 'won'],
  )
})
test('agent sees detached measurements and submits regular motion commands only', async () => {
  const r = await lab.run('grab', 1, (t) => {
    const obs = t.read()
    assert.ok(!('bodies' in obs))
    obs.tool[0] = 999
    assert.equal(t.read().tool[0] < 0, true)
    assert.equal(t.step(10, { op: 'wait', ms: 100 }).tick, 10)
  })
  assert.equal(r.evidence.ticks, 10)
})
