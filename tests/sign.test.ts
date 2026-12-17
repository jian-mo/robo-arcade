import test from 'node:test'
import assert from 'node:assert/strict'
import { signMessage } from '../src/core/sign.ts'
import { readFileSync } from 'node:fs'

test('the cabinet shows the objective, contact, confirmation and actual points', () => {
  const playing = { phase: 'playing', score: 0 } as const
  assert.equal(signMessage({ ...playing, chute: 'outside' }), 'DROP THE REINDEER IN THE CHUTE')
  assert.match(signMessage({ ...playing, chute: 'edge' }), /RIM/)
  assert.match(signMessage({ ...playing, chute: 'held' }), /LIFT CLEAR/)
  assert.equal(signMessage({ ...playing, chute: 'settling' }), 'CHECKING DROP')
  assert.equal(
    signMessage({ phase: 'won', score: 966, chute: 'delivered' }),
    'MOCHI DELIVERED  ·  966 PTS',
  )
  assert.match(signMessage({ phase: 'timeout', score: 0, chute: 'edge' }), /TIME/)
})
test('the site and game names are distinct and no earlier location appears in public lettering', () => {
  const ui = readFileSync('index.html', 'utf8')
  assert.ok(ui.includes('Robo Arcade</div>') && ui.includes('Christmas 2027'))
  assert.ok(readFileSync('src/render/holiday.ts', 'utf8').includes("fillText('Robo Grab'"))
  for (const source of [
    'index.html',
    'src/render/cabinet.ts',
    'src/render/holiday.ts',
    'scripts/social-card.ts',
    'src/ui/export.ts',
  ]) {
    assert.doesNotMatch(readFileSync(source, 'utf8'), /fifth avenue|new york|2005|mochi grab/i)
  }
})
