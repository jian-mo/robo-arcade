import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Foley, foleyTrack } from '../src/core/foley.ts'
import { landing, deliveryAt, sackY, slideDuration } from '../src/core/delivery.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { Acoustics } from '../src/physics/acoustics.ts'
import { reviewReplay } from '../src/physics/verify.ts'
import { stages } from '../src/core/stages.ts'
import { HZ, STRIDE } from '../src/core/protocol.ts'
const mj = await load()
test('one impact per resting contact and silence after decay', () => {
  const scene = new Acoustics('grab')
  const v = new Float64Array(22)
  for (let t = 15; t < 130; t += 5) {
    scene.contact(0, 12, 2)
    scene.contact(13, 0, 1)
    scene.step(t, v, 0)
  }
  const steps = scene.take()
  assert.deepEqual(
    steps.flatMap((s) => s.hits.map((h) => h.material)),
    ['plush'],
  )
  const synth = new Foley()
  const pcm = synth.render(steps)
  assert.ok(pcm.some((v) => Math.abs(v) > 0.002))
  assert.ok(
    synth
      .render(steps.slice(1))
      .slice(-500)
      .every((v) => v === 0),
  )
})
test('all ten verified recordings produce bounded, reproducible mechanical audio', () => {
  for (const stage of stages) {
    const run = houseRun(stage)
    const { frames } = reviewReplay(mj, JSON.stringify(run))
    const end = frames.at(-1)!
    assert.equal(end.score, run.score)
    const steps = frames.flatMap((f) => f.sounds ?? [])
    assert.equal(steps.length, run.ticks / STRIDE)
    assert.ok(steps.some((s) => s.arm > 0))
    if (stage === 'bowling') assert.ok(steps.some((s) => s.roll > 0.1))
    const hits = steps.flatMap((s) => s.hits)
    if (stage === 'launch')
      assert.deepEqual(
        hits.map((h) => h.material).filter((m) => ['low', 'mid', 'high', 'clang'].includes(m)),
        ['low', 'mid', 'high'],
      )
    if (stage === 'grab') assert.ok(hits.some((h) => h.material === 'plush'))
    const pcm = new Foley().render(steps)
    assert.ok(pcm.every((v) => Math.abs(v) <= 0.231))
    const next = foleyTrack(steps)
    assert.deepEqual(pcm.subarray(0, 9600), next(9600))
    assert.deepEqual(pcm.subarray(9600, 19200), next(9600))
  }
})
test('return slide runs right and lands inside the sack before the score', () => {
  let y = 0
  for (let i = 0; i < slideDuration; i += 1 / HZ) {
    const p = deliveryAt(i)
    assert.ok(p.y >= y)
    y = p.y
  }
  assert.equal(deliveryAt(landing).y, sackY)
  assert.ok(deliveryAt(landing).z < -0.66)
})
