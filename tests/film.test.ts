import assert from 'node:assert/strict'
import { test } from 'node:test'
import { direct } from '../src/core/cinematography.ts'
import { profile } from '../src/core/film.ts'
import { effects } from '../scripts/studio-audio.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { reviewReplay } from '../src/physics/verify.ts'
import { FIRST_LAUNCH } from '../src/core/protocol.ts'
import load from '@mujoco/mujoco'
test('the film director follows replay time, including earlier launch recordings', async () => {
  const mj = await load()
  const e = { ...houseRun('launch'), schema: FIRST_LAUNCH }
  const { frames } = reviewReplay(mj, JSON.stringify(e))
  const shots = frames.map(direct)
  assert.deepEqual(shots, [...frames].reverse().map(direct).reverse())
  assert.ok(shots.every((s) => s.width > 0 && [...s.eye, ...s.subject].every(Number.isFinite)))
  const wav = effects(frames)
  assert.equal(wav.readUInt32LE(24), 48000)
  assert.equal(wav.readUInt32LE(40), wav.length - 44)
  assert.ok(wav.subarray(44).some((v) => v !== 0))
  assert.equal(profile(7, true, true).height, 1080)
  assert.equal(profile(7, false, true).height, 720)
  assert.equal(profile(7, true).height, 1000)
})
