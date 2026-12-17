import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import load from '@mujoco/mujoco'
import { board, type Row, type Store, Problem } from '../server/board.ts'
import { api, rateGate } from '../server/http.ts'
import { nickname, challengeRival, rankOf, verdict } from '../src/core/leaderboard.ts'
import { memoryStores } from './support/store.ts'

const run = JSON.parse(readFileSync('examples/Delivery.json', 'utf8'))
const data = { nickname: 'Test Pilot', key: '3'.repeat(64), pilot: 'Open', run }
const runtime = load()
test('score and command receipts come from fresh simulation. Private fields never appear', async () => {
  const db = memoryStores()('grab')
  const arena = board(db, () => runtime)
  const result = await arena.submit(1, {
    ...data,
    run: {
      ...run,
      elapsedMs: 999999,
      private: 'secret',
      commands: run.commands.map((c: object) => ({ ...c, prompt: 'message' })),
    },
  })
  assert.equal(result.entries[0].score, 957)
  assert.equal(result.entry.lifted, true)
  assert.ok(result.entry.travel > 0)
  const recording = await arena.get(1, result.entry.id)
  assert.ok('run' in recording)
  assert.deepEqual(recording.run, { ...run, elapsedMs: 0 })
  assert.doesNotMatch(
    JSON.stringify([result, recording]),
    /secret|prompt|ownerHash|33333333333333333333333/,
  )
  assert.deepEqual(await arena.submit(1, data), result)
  await assert.rejects(arena.submit(1, { ...data, nickname: 'Other', key: '7'.repeat(64) }), {
    status: 409,
  })
  await assert.rejects(arena.remove(1, { id: result.entry.id, key: '8'.repeat(64) }), { status: 403 })
  const removed = await arena.remove(1, { id: result.entry.id, key: data.key })
  assert.deepEqual(removed.entries, [])
  await assert.rejects(arena.get(1, result.entry.id), { status: 404 })
  assert.equal(rankOf([result.entry, { ...result.entry, score: 990 }], result.entry), 2)
  assert.equal(
    challengeRival(new URL('https://test.invalid/?old=1'), result.entry),
    'https://test.invalid/?layout=1&rival=' + result.entry.id,
  )
  assert.match(verdict(run, result.entry), /tie/)
  assert.equal(verdict({ ...run, seed: 4 }, result.entry), '')
})
test('reject wrong stage, edited score, wrong layout, non-delivery, malformed and truncated submissions', async () => {
  const db = memoryStores()
  const arena = board(db('grab'), () => runtime)
  const scene = board(db('sleigh'), () => runtime, 'sleigh')
  await assert.rejects(scene.submit(1, data), { status: 400 })
  await assert.rejects(arena.submit(2, data), { status: 400 })
  for (const changed of [
    { status: 'ended' },
    { ticks: 0 },
    { ticks: 100 },
    { score: 1000 },
    { commands: [run.commands[0]] },
    { commands: [] },
    { schema: 'arcade/1.0.0' },
    { stage: 'bell' },
  ]) {
    await assert.rejects(
      arena.submit(1, { ...data, run: { ...run, ...changed } }),
      (e) => e instanceof Problem && [400, 422].includes(e.status),
    )
  }
  assert.deepEqual(await arena.get(1), { stage: 'grab', seed: 1, entries: [] })
})
test('stale ETag rechecks and merges changes without rerunning physics', async () => {
  const db = memoryStores()('grab')
  let attempts = 0,
    simulations = 0
  const conflict: Store = {
    read: db.read,
    async commit(seed, version, rows) {
      if (!attempts++) {
        const other = structuredClone(rows[0])
        other.entry = { ...other.entry, id: 'a'.repeat(24), nickname: 'Parallel', score: 900 }
        other.ownerHash = 'b'.repeat(64)
        assert.ok(await db.commit(seed, version, [other]))
        return false
      }
      return db.commit(seed, version, rows)
    },
  }
  const arena = board(conflict, () => {
    simulations++
    return runtime
  })
  const result = await arena.submit(1, data)
  assert.equal(result.entries.length, 2)
  assert.equal(attempts, 2)
  assert.equal(simulations, 1)
  const snapshot = await db.read(1)
  const rows: Row[] = snapshot.rows
  assert.equal(rows[0].entry.score, 957)
  assert.equal(rows[1].entry.nickname, 'Parallel')
})
test('names are short plain text. Labels and roles are self-reported', () => {
  for (const n of ['AB', 'Jay-09', 'Répéter', '小机器人']) assert.equal(nickname(n), n)
  assert.equal(nickname(' Alice  3 '), 'Alice 3')
  for (const n of [
    ' ',
    'a',
    '<script>',
    'evil.url',
    'a\nhi',
    '＠yyy',
    'ＳkyDive',
    'S K Y N E T',
    'OpenAI',
    'Robo Arcade',
    'a'.repeat(19),
    '#abc',
  ])
    assert.equal(nickname(n), null)
})
test('write guard is bounded per actor and across the instance, with separate reads', () => {
  const gate = rateGate()
  for (let i = 0; i < 6; i++) assert.equal(gate('a', 'POST', 0), true)
  assert.equal(gate('a', 'POST', 0), false)
  assert.equal(gate('a', 'GET', 0), true)
  for (let i = 0; i < 24; i++) assert.equal(gate('ip' + i, 'POST', 0), true)
  assert.equal(gate('extra', 'POST', 0), false)
  assert.equal(gate('a', 'POST', 61000), true)
})
test('loopback HTTP boundary enforces origin, method, parameter and input limits before verification', async () => {
  const http = createServer(api(memoryStores())).listen(0, '127.0.0.1')
  await once(http, 'listening')
  try {
    const address = http.address()
    assert.ok(address && typeof address === 'object')
    const origin = 'http://127.0.0.1:' + address.port
    const url = origin + '/api/leaderboard?layout=1&stage=grab'
    const headers = { 'Content-Type': 'application/json', Origin: origin }
    const post = (body: string, h: Record<string, string> = headers) =>
      fetch(url, { method: 'POST', headers: h, body })
    assert.equal((await fetch(url + '&layout=5')).status, 400)
    assert.equal((await fetch(url + '&id=123')).status, 400)
    assert.equal((await fetch(url, { method: 'PUT' })).status, 405)
    assert.equal((await post('{}', { 'Content-Type': 'application/json' })).status, 403)
    assert.equal((await post('{}', { ...headers, Origin: 'https://elsewhere.invalid' })).status, 403)
    assert.equal((await post('[]', { Origin: origin })).status, 415)
    assert.equal((await post('{')).status, 400)
    assert.equal((await post('a'.repeat(135000))).status, 413)
    const result = await post(JSON.stringify(data))
    assert.equal(result.status, 200)
    const body = await result.json()
    const check = await fetch(url + '&id=' + body.entry.id)
    assert.equal(check.headers.get('Cache-Control'), 'private, no-store')
    assert.equal((await check.json()).run.score, 957)
    const remove = await fetch(url, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ key: data.key, id: body.entry.id }),
    })
    assert.deepEqual((await remove.json()).entries, [])
  } finally {
    http.close()
    http.closeAllConnections()
  }
})
