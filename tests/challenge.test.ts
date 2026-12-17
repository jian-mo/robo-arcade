import test from 'node:test'
import assert from 'node:assert/strict'
import { challengeURL, initialLayout, dailyLayout } from '../src/core/challenge.ts'
test('layout links strip everything but an explicit valid seed', () => {
  for (const raw of [
    '-12',
    '0',
    '1e4',
    '01',
    '9999999',
    'no',
    '123&layout=889',
    '%20%20',
    '4.1',
    '123%00',
  ]) {
    assert.equal(initialLayout(new URL('https://arcade.test/?layout=' + raw)), 1)
  }
  const at = new URL('https://arcade.test/game/?layout=45&token=something#state')
  assert.equal(initialLayout(at), 45)
  assert.equal(challengeURL(at, 501), 'https://arcade.test/game/?layout=501')
  assert.equal(
    challengeURL(new URL('file:///local/game.html'), 777),
    'https://robo-grab.vercel.app/?layout=777',
  )
  assert.throws(() => challengeURL(at, 0))
})
test('daily UTC seed stays fixed until midnight and does not override explicit layouts', () => {
  const t = Date.UTC(2026, 11, 16)
  assert.equal(dailyLayout(t), dailyLayout(t + 86400000 - 1))
  assert.notEqual(dailyLayout(t), dailyLayout(t + 86400000))
  assert.equal(initialLayout(new URL('https://arcade.test/?daily=1&layout=903')), 903)
})
