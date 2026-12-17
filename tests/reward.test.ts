import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { RATE, rewardEvents, mixBlock, soundFor } from '../src/core/sound.ts'

test('a stable win earns a single prize after the first drop', () => {
  const frames = [
    { tick: 0, phase: 'ready', released: false },
    { tick: 150, phase: 'playing', released: true },
    { tick: 155, phase: 'playing', released: false },
    { tick: 165, phase: 'playing', released: true },
    { tick: 415, phase: 'won', released: true },
  ] as const
  assert.deepEqual(rewardEvents([...frames]), [
    { at: 0.3, cue: 'arrival' },
    { at: 0.83, cue: 'prize' },
  ])
  assert.deepEqual(rewardEvents([{ tick: 150, phase: 'ended', released: false }]), [])
  assert.deepEqual(rewardEvents([{ tick: 150, phase: 'timeout', released: true }]), [
    { at: 0.3, cue: 'arrival' },
  ])
})

test('movie audio stays bounded and independent of encoder block size', () => {
  const events = rewardEvents([
    { tick: 5, phase: 'playing', released: true },
    { tick: 255, phase: 'won', released: true },
  ])
  const combined = new Float32Array(4 * RATE)
  mixBlock(combined, 0, events)
  assert.equal(
    combined.slice(0, 480).some((v) => v !== 0),
    false,
  )
  for (const fps of [25, 50]) {
    const separated = new Float32Array(combined.length)
    const count = (RATE / fps) * 10
    for (let i = 0; i < separated.length; i += count)
      mixBlock(separated.subarray(i, i + count), i, events)
    assert.deepEqual(separated, combined)
  }
  for (const samples of [combined, soundFor('arrival'), soundFor('prize'), soundFor('preview')]) {
    const peak = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0)
    assert(peak > 0.025 && peak < 0.125, 'check peak amplitude ' + peak)
    assert(Math.abs(samples[0]) < 0.001)
    assert(Math.abs(samples.at(-1)!) < 0.001)
  }
  mixBlock(combined, 0, [])
  assert.equal(
    combined.every((n) => n === 0),
    true,
  )
})
