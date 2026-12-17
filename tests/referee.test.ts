import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import load from '@mujoco/mujoco'
import { judge } from '../scripts/referee.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
const mj = await load()
const sample = readFileSync('examples/Delivery.json', 'utf8')
test('the open referee binds each submission to its assigned scene', () => {
  const run = JSON.stringify(houseRun('sleigh'))
  const report = judge(mj, [1, 2], [run], 'sleigh')
  assert.equal(report.stage, 'sleigh')
  assert.equal(report.delivered, 1)
  assert.equal(report.totalPoints, houseRun('sleigh').score)
  assert.throws(() => judge(mj, [1], [run], 'express'), /wrong scene/)
  assert.throws(() => judge(mj, [1], [run]), /wrong scene/)
})
const change = (fields: object) => JSON.stringify({ ...JSON.parse(sample), ...fields })
test('fixed schedule counts missing runs and excludes wall time and unrecognized metadata', () => {
  const a = judge(mj, [1, 4217], [sample])
  const b = judge(mj, [1, 4217], [change({ elapsedMs: 1, rank: 1, username: 'pretend' })])
  assert.deepEqual(a, b)
  assert.equal(a.rows[1].status, 'missing')
  assert.equal(a.delivered, 1)
  assert.equal(a.totalPoints, 957)
  assert.equal(a.meanPointsPerLayout, 478.5)
  assert.equal(a.deliveredWithDetectedLift, 1)
  assert.equal(a.rows[0].traceSHA256?.length, 64)
})
test('extra, duplicate, stale, and falsified entries cannot enter an open solutions report', () => {
  assert.throws(() => judge(mj, [1, 1], [sample]), /unique/)
  assert.throws(() => judge(mj, [2], [sample]), /Unscheduled/)
  assert.throws(() => judge(mj, [1, 2], [sample, change({ elapsedMs: 1 })]), /Duplicate/)
  assert.throws(
    () => judge(mj, [1], [readFileSync('tests/fixtures/v1-delivery.json', 'utf8')]),
    /current rules/,
  )
  assert.throws(() => judge(mj, [1], [change({ score: 1000 })]), /match recorded outcome/)
  assert.throws(() => judge(mj, [1], [change({ ticks: 2810 })]), /match recorded outcome/)
  assert.throws(
    () => judge(mj, [1], [change({ commands: [{ tick: 0, command: { op: 'grip', mm: 88 } }] })]),
    /Opening/,
  )
})
