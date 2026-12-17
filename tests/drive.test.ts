import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { verify } from '../src/physics/verify.ts'
import { validated } from '../src/core/commands.ts'
import { type Drive } from '../src/core/protocol.ts'
import { blend } from '../src/ui/timeline.ts'

const mj = await load()
const drive: Drive = { op: 'drive', mode: 'tool', axes: [1, 0, 0, 0], step: 20 }
function advance(s: Simulation, n: number) {
  for (let i = 0; i < n; i++) s.advance()
}
function fixture(run: (s: Simulation) => void) {
  const s = new Simulation(mj, 1)
  try {
    run(s)
    s.end()
    assert.deepEqual(verify(mj, JSON.stringify(s.evidence(0))), s.evidence(0))
  } finally {
    s.dispose()
  }
}
test('key taps hit precise steps even if press and release share a tick', () => {
  fixture((s) => {
    for (const step of [5, 20, 50]) {
      const x = s.frame().tool[0]
      s.command({ ...drive, step })
      s.command({ op: 'release' })
      advance(s, 75)
      assert.ok(!s.busy)
      assert.ok(Math.abs(s.frame().tool[0] - x - step) < 0.35)
    }
    s.command({ ...drive, axes: [0, 0, 0, 1] })
    advance(s, 6)
    s.command({ op: 'release' })
    advance(s, 65)
    assert.ok(Math.abs(s.frame().yaw - 10) < 0.1)
  })
})
test('continuous travel has no intermittent stops or baked-in settling waits', () => {
  fixture((s) => {
    const x = s.frame().tool[0]
    s.command(drive)
    let prev = x
    for (let i = 0; i < 120; i++) {
      s.advance()
      const now = s.frame().tool[0]
      assert.ok(s.driving)
      if (i > 20) assert.ok(now - prev > 1 && now - prev < 1.6, '10ms delta ' + (now - prev))
      prev = now
    }
    assert.ok(prev - x > 130)
    s.command({ op: 'release' })
    assert.ok(!s.busy)
    advance(s, 50)
    assert.ok(Math.abs(s.frame().tool[0] - prev) < 4, 'release drift ' + (s.frame().tool[0] - prev))
    assert.equal(s.evidence(0).commands.length, 2)
  })
})
test('chords, immediate braking, continuous joint movement and limits', () => {
  fixture((s) => {
    s.command(drive)
    advance(s, 30)
    const start = s.frame().tool
    s.command({ ...drive, axes: [1, 0, -1, 0] })
    advance(s, 50)
    s.command({ op: 'stop' })
    advance(s, 50)
    assert.ok(s.frame().tool[0] - start[0] > 35)
    assert.ok(s.frame().tool[2] - start[2] < -35)
    assert.ok(!s.busy)
    const angle = s.frame().joints[6]
    s.command({ op: 'drive', mode: 'joints', axes: [0, 0, 0, 0, 0, 0, 1], step: 10 })
    advance(s, 60)
    assert.ok(s.frame().joints[6] - angle > 15)
    advance(s, 800)
    assert.ok(!s.busy && s.frame().joints[6] < 166.1)
    assert.throws(() => s.command({ op: 'release' }))
  })
})
test('switching from tilted joints to directional control preserves wrist attitude', () => {
  fixture((s) => {
    s.command({ op: 'joint', joint: 5, degrees: 12 })
    advance(s, 80)
    const before = s.frame()
    s.command(drive)
    s.command({ op: 'release' })
    advance(s, 65)
    const after = s.frame()
    assert.ok(Math.abs(after.tool[0] - before.tool[0] - 20) < 0.45)
    const hand = 8 * 7 + 3
    const alignment = before.bodies
      .slice(hand, hand + 4)
      .reduce((sum, v, i) => sum + v * after.bodies[hand + i], 0)
    assert.ok(Math.abs(alignment) > 0.99999)
  })
})
test('bad direction and speed values are rejected', () => {
  for (const c of [
    { mode: 'cartesian' },
    { axes: [1, 2, 3, 4] },
    { axes: [] },
    { axes: [0, 0, 0, 0] },
    { step: NaN },
    { mode: 'joints' },
    { step: 10 },
  ])
    assert.throws(() => validated({ ...drive, ...c }))
})
test('visual interpolation never mutates a simulator snapshot and handles quaternion sign', () => {
  fixture((s) => {
    s.command(drive)
    const a = s.frame(),
      copy = a.bodies.slice()
    advance(s, 2)
    const b = s.frame()
    for (let i = 3; i < 7; i++) b.bodies[i] = -a.bodies[i]
    const m = blend(a, b, 5)
    assert.deepEqual(a.bodies, copy)
    assert.deepEqual(m.bodies.slice(3, 7), a.bodies.slice(3, 7))
  })
})

test('pitch, roll and six-axis poses keep the calibrated tool point and replay', () => {
  fixture((s) => {
    const start = s.frame().tool
    for (const axis of [4, 5]) {
      const axes = [0, 0, 0, 0, 0, 0]
      axes[axis] = 1
      s.command({ ...drive, axes })
      s.command({ op: 'release' })
      advance(s, 80)
      const f = s.frame()
      assert.ok(Math.abs((axis === 4 ? f.pitch : f.roll) - 5) < 0.2, JSON.stringify([f.pitch, f.roll]))
      assert.ok(Math.hypot(...start.map((p, i) => p - f.tool[i])) < 0.5)
    }
    s.command({ op: 'move', xyz: [-65, 20, 175], yaw: 10, tilt: [-10, 12] })
    advance(s, 160)
    const f = s.frame()
    assert.ok(
      Math.abs(f.pitch + 10) < 0.15 && Math.abs(f.roll - 12) < 0.15 && Math.abs(f.yaw - 10) < 0.15,
    )
  })
})
test('jaw jog taps are incremental and a hold can stop at a partial opening', () => {
  fixture((s) => {
    const close: Drive = { ...drive, axes: [0, 0, 0, 0], jaw: -1 }
    s.command(close)
    s.command({ op: 'release' })
    advance(s, 45)
    assert.ok(Math.abs(s.frame().grip - 75) < 0.25)
    s.command(close)
    advance(s, 43)
    s.command({ op: 'release' })
    advance(s, 60)
    const gap = s.frame().grip
    assert.ok(gap > 36 && gap < 50, String(gap))
    s.command({ ...close, jaw: 1 })
    s.command({ op: 'release' })
    advance(s, 55)
    assert.ok(Math.abs(s.frame().grip - gap - 5) < 0.3)
  })
  assert.throws(() => validated({ ...drive, jaw: 2 }))
  assert.throws(() => validated({ op: 'move', xyz: [0, 0, 140], yaw: 0, tilt: [100, 1] }))
})

test('gears increase translation and rotation speeds without changing the wrist tap angle', () => {
  let previous = [0, 0]
  for (const step of [5, 20, 50]) {
    fixture((s) => {
      const wrist = { ...drive, step, axes: [0, 0, 0, 0, 1, 0] }
      s.command(wrist)
      s.command({ op: 'release' })
      advance(s, 60)
      assert.ok(Math.abs(s.frame().pitch - 5) < 0.2)
      const x = s.frame().tool[0]
      s.command({ ...wrist, axes: [1, 0, 0, 0, 1, 0] })
      advance(s, 28)
      const delta = [s.frame().tool[0] - x, s.frame().pitch - 5]
      assert.ok(
        delta.every((v, i) => v > previous[i] + 1),
        JSON.stringify([previous, delta]),
      )
      previous = delta
      s.command({ op: 'release' })
      advance(s, 40)
    })
  }
})
