import test from 'node:test'
import assert from 'node:assert/strict'
import { gameInfo, stages } from '../src/core/stages.ts'
import { signMessage } from '../src/core/sign.ts'
import { readFileSync } from 'node:fs'

test('the cabinet shows the objective, contact, confirmation and actual points', () => {
  for (const stage of stages) {
    for (const phase of ['ready', 'playing'] as const) {
      const message = signMessage({ stage, phase, score: 0, chute: 'outside' })
      assert.equal(message, gameInfo[stage].sign)
      assert.match(
        message,
        /^(TAP|PRESS|DROP|CARRY|ROLL|PARK|SET|LOAD|TILT|BRING|DELIVER|SLIDE|KNOCK|BALANCE|BRIDGE|BOARD|WIND) /,
      )
    }
  }
  const playing = { phase: 'playing', score: 0 } as const
  const key = {
    stage: 'wind',
    ...playing,
    chute: 'outside',
    winding: { x: -155, y: 25, z: 115, yaw: -40, pitch: 15, roll: -25, gripped: false, aligned: false },
  } as const
  assert.match(signMessage(key), /YAW -40°.*PITCH 15°.*ROLL -25°/)
  assert.match(
    signMessage({ ...key, winding: { ...key.winding, gripped: true }, packed: 17 }),
    /17 . 30°/,
  )
  assert.match(signMessage({ ...key, chute: 'held' }), /OPEN AND LIFT/)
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
  assert.ok(ui.includes('Robo Arcade</div>') && ui.includes('Christmas 2026'))
  assert.ok(readFileSync('src/render/arm.ts', 'utf8').includes('SANTA 2027'))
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
