import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { keys } from '../src/physics/chimes.ts'
import { CHIME_RULES, SHOP_RULES, HZ, type Command } from '../src/core/protocol.ts'
import { parseRecord } from '../src/core/evidence.ts'
import { verify } from '../src/physics/verify.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { selectedStage } from '../src/core/stages.ts'

const mj = await load()
function run(
  seed: number,
  check: (
    s: Simulation,
    move: (x: number, y: number, z: number) => void,
    act: (c: Command) => void,
  ) => void,
) {
  const s = new Simulation(mj, seed, undefined, 'chimes')
  s.enableSound()
  function act(c: Command) {
    s.command(c)
    while (s.busy) s.advance()
  }
  try {
    act({ op: 'grip', mm: 8 })
    check(s, (x, y, z) => act({ op: 'move', xyz: [x, y, z], yaw: 0 }), act)
  } finally {
    s.dispose()
  }
}
test('chimes remain playable in practice and cannot be submitted under earlier rules', () => {
  assert.equal(selectedStage(new URL('https://example.com/?stage=chimes')), 'chimes')
  assert.equal(selectedStage(new URL('https://example.com/?layout=1')), 'grab')
  assert.throws(() => parseRecord(JSON.stringify({ ...houseRun('chimes'), schema: SHOP_RULES })))
  assert.throws(() => parseRecord(JSON.stringify({ ...houseRun('bell'), schema: CHIME_RULES })))
  assert.equal(verify(mj, JSON.stringify(houseRun('bell'))).score, 988)
})
test('manual 20 mm taps and held descents can clear the staircase without a program', () => {
  run(1, (s) => {
    function jog(x: number, y: number, z: number, hold = false, close = false) {
      s.command({
        op: 'drive',
        mode: 'tool',
        axes: [x, y, z, 0, 0, 0],
        step: 20,
        ...(close ? { jaw: -1 as const } : {}),
      })
      if (!hold) s.command({ op: 'release' })
      while (s.busy) s.advance()
      for (let j = 0; j < 12; j++) s.advance()
    }
    jog(0, 0, 0, true, true)
    for (const i of [0, 1, 2]) {
      for (let j = 0; j < (i ? 8 : 5); j++) jog(i ? 1 : -1, 0, 0)
      for (let j = 0; j < (i ? 3 : 4); j++) jog(0, i ? 1 : -1, 0)
      jog(0, 0, -1, true)
      assert.equal(s.frame().chimes!.loaded, true)
      for (let j = 0; j < 5 && !s.done; j++) jog(0, 0, 1)
    }
    assert.equal(s.status, 'won')
    assert.equal(verify(mj, JSON.stringify(s.evidence(0))).score, s.frame().score)
  })
})
test('different orders and shifted staircases latch once per key after release and require a clear deck', () => {
  for (const [seed, order] of [
    [1, [2, 0, 1]],
    [22, [1, 2, 0]],
    [64985, [0, 2, 1]],
  ] as const) {
    run(seed, (s, move, act) => {
      const layout = keys(seed)
      let mask = 0
      for (const i of order) {
        const { x, y, z } = layout[i]
        move(x, y, 155)
        move(x, y, z - 4)
        act({ op: 'wait', ms: 600 })
        assert.equal(s.frame().chimes!.lit, mask)
        assert.ok(s.frame().chimes!.loaded)
        assert.ok(s.frame().chimes!.stroke[i] >= 0.011)
        assert.equal(s.status, 'playing')
        s.command({ op: 'move', xyz: [x, y, 155], yaw: 0 })
        while (s.busy && s.frame().chimes!.lit === mask) s.advance()
        mask |= 1 << i
        assert.equal(s.frame().chimes!.lit, mask)
        assert.ok(s.frame().chimes!.stroke[i] <= 0.0014)
        const release = s.ticks
        while (s.busy) s.advance()
        if (mask === 7) {
          assert.equal(s.status, 'won')
          assert.ok(s.ticks - release >= 0.3 * HZ - 5)
          assert.deepEqual(verify(mj, JSON.stringify(s.evidence(0))), s.evidence(0))
        }
      }
    })
  }
})
test('sweeping the rim or slamming the stop cannot light a lamp. A slow jog can recover', () => {
  run(1, (s, move, act) => {
    move(-235, -60, 70)
    move(-235, -60, 30)
    move(-110, -60, 30)
    move(-165, -60, 85)
    assert.equal(s.frame().packed, 0)
    for (const step of [50, 20, 5] as const) {
      act({ op: 'drive', mode: 'tool', axes: [0, 0, -1, 0], step })
      act({ op: 'wait', ms: 450 })
      assert.equal(s.frame().packed, step === 5 ? 1 : 0)
      move(-165, -60, 85)
      assert.equal(s.frame().packed, step === 50 ? 0 : 1)
      const hits = s.soundFrame().sounds!.flatMap((v) => v.hits.map((h) => h.material))
      assert.ok(hits.includes(step === 50 ? 'clang' : 'low'))
      if (step === 50) assert.ok(s.frame().effort > 0)
    }
  })
})
