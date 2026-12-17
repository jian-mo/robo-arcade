import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { HZ, SHOP_RULES, RULES, STRIDE, type Vec } from '../src/core/protocol.ts'
import { verify } from '../src/physics/verify.ts'
import { departureAt, departureDuration } from '../src/core/delivery.ts'
const mj = await load()
function move(s: Simulation, xyz: Vec) {
  s.command({ op: 'move', xyz, yaw: 0 })
  while (s.busy && !s.done) s.advance()
}
test('only contact operates either shop key, one press until lifted, captured in replay', () => {
  for (const sign of [-1, 1]) {
    const s = new Simulation(mj, 1)
    try {
      const key = sign < 0 ? 'recordTick' : 'whistleTick'
      const other = sign < 0 ? 'whistleTick' : 'recordTick'
      move(s, [300 * sign, 86, 170])
      const x = 515 * sign
      move(s, [x, 86, 160])
      move(s, [x, 86, 53])
      assert.equal(s.frame()[key], 0)
      move(s, [x, 86, 30])
      const first = s.frame()[key]!
      assert.ok(first > 0)
      assert.ok(s.frame().contacts > 0)
      for (let n = 0; n < HZ; n += STRIDE) s.advance()
      assert.equal(s.frame()[key], first)
      move(s, [x, 86, 119])
      s.command({ op: 'drive', mode: 'tool', axes: [0, 0, -1, 0], step: 20 })
      for (let n = 0; n < 2 * HZ && s.driving; n += STRIDE) s.advance()
      assert.ok(s.frame()[key]! > first)
      assert.equal(s.driving, false)
      assert.equal(s.frame()[other], 0)
      s.end()
      const run = s.evidence(0)
      assert.equal(run.schema, SHOP_RULES)
      assert.equal(run.score, 0)
      let last = 0
      verify(mj, JSON.stringify(run), (f) => {
        last = f[key]!
      })
      assert.equal(last, s.frame()[key])
    } finally {
      s.dispose()
    }
  }
})
test('legacy recordings keep the old travel limit', () => {
  const s = new Simulation(mj, 1, RULES)
  try {
    s.command({ op: 'drive', mode: 'tool', axes: [1, 0, 0, 0], step: 50 })
    for (let i = 0; i < 300; i++) s.advance()
    assert.match(s.frame().message, /at limit/)
    assert.ok(s.frame().tool[0] <= 320 && s.frame().tool[0] > 270)
    s.end()
    assert.deepEqual(s.evidence(0), verify(mj, JSON.stringify(s.evidence(0))))
  } finally {
    s.dispose()
  }
})
test('departures start in the recorded pose, clear the gate and finish inside the tunnel', () => {
  for (const stage of ['train', 'express', 'sleigh'] as const) {
    const start = departureAt(stage, 0, 0.08)
    assert.equal(start.x, 0.47)
    assert.equal(start.turn, 0)
    if (stage === 'express') assert.equal(start.y, 0.184 + 0.08)
    let prior = start
    for (let i = 1; i <= 370; i++) {
      const p = departureAt(stage, i / 100, 0.08)
      assert.ok(p.x <= prior.x && p.x >= prior.x - 0.006)
      if (p.x < 0.31) assert.equal(p.gate, 1)
      prior = p
    }
    assert.ok(departureAt(stage, departureDuration).x < -0.65)
  }
})
