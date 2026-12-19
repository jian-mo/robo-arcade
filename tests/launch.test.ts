import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { CHIME_RULES, LAUNCH_RULES, type Command } from '../src/core/protocol.ts'
import { verify, reviewReplay } from '../src/physics/verify.ts'
import { houseRun } from '../src/core/workshop-bot.ts'
import { parseRecord } from '../src/core/evidence.ts'
import { selectedStage, stages } from '../src/core/stages.ts'
import { band, gate, lip } from '../src/physics/launch.ts'

const mj = await load()
test('Christmas Launch opens the story and has separate replay rules from practice', () => {
  assert.equal(selectedStage(new URL('https://example.test/')), 'launch')
  assert.equal(stages.length, 10)
  assert.equal(houseRun('launch').schema, LAUNCH_RULES)
  assert.throws(() => parseRecord(JSON.stringify({ ...houseRun('launch'), schema: CHIME_RULES })))
  assert.throws(() => parseRecord(JSON.stringify({ ...houseRun('chimes'), schema: LAUNCH_RULES })))
  assert.notDeepEqual(band(1), band(2))
})
test('one round can miss low, tip into the snow, then catch the sleigh and finish the music box', () => {
  const s = new Simulation(mj, 1, undefined, 'launch')
  const act = (c: Command) => {
    s.command(c)
    while (s.busy) s.advance()
  }
  const move = (z: number) => act({ op: 'move', xyz: [-65, 20, z], yaw: 0 })
  try {
    move(92)
    act({ op: 'wait', ms: 1000 })
    assert.equal(s.frame().launch!.mode, 'charging')
    assert.ok(s.frame().launch!.s < 0.001)
    move(160)
    act({ op: 'wait', ms: 1900 })
    assert.equal(s.frame().launch!.miss, 'short')
    assert.equal(s.frame().launch!.mode, 'ready')
    move(48)
    move(160)
    act({ op: 'wait', ms: 2900 })
    assert.equal(s.frame().launch!.miss, 'snow')
    assert.equal(s.frame().launch!.mode, 'ready')
    assert.equal(s.frame().score, 0)
    move(68)
    move(160)
    act({ op: 'wait', ms: 4700 })
    assert.equal(s.status, 'won')
    assert.equal(s.frame().launch!.attempts, 3)
    const raw = JSON.stringify(s.evidence(0))
    assert.deepEqual(verify(mj, raw), s.evidence(0))
    const { frames } = reviewReplay(mj, raw)
    const states = frames.map((f) => f.launch!)
    assert.ok(states.some((f) => f.mode === 'short' && f.s < gate))
    assert.ok(states.some((f) => f.mode === 'snow' && f.s >= lip && f.tip < -0.4))
    assert.ok(states.some((f) => f.mode === 'chiming' && f.s >= gate && f.s < lip))
    assert.ok(states.some((f) => f.mode === 'arriving' && f.marble >= 0.99))
    assert.ok(states.at(-1)!.train > 0.245)
    const hits = frames.flatMap(
      (f) => f.sounds?.flatMap((step) => step.hits.map((h) => h.material)) ?? [],
    )
    assert.deepEqual(
      hits.filter((h) => ['low', 'mid', 'high'].includes(h)),
      ['low', 'mid', 'high'],
    )
  } finally {
    s.dispose()
  }
})
test('a held jog can be released in the green band and raised to win', () => {
  const s = new Simulation(mj, 1, undefined, 'launch')
  try {
    const drive = (z: number) =>
      s.command({ op: 'drive', mode: 'tool', axes: [0, 0, z, 0, 0, 0], step: 20 })
    drive(-1)
    while (s.driving && s.frame().launch!.power < 0.038) s.advance()
    s.command({ op: 'release' })
    for (let i = 0; i < 60; i++) s.advance()
    const v = s.frame().launch!
    assert.ok(v.power > v.band[0] && v.power < v.band[1])
    drive(1)
    for (let i = 0; i < 95; i++) s.advance()
    s.command({ op: 'release' })
    for (let i = 0; i < 510 && !s.done; i++) s.advance()
    assert.equal(s.status, 'won')
    assert.equal(verify(mj, JSON.stringify(s.evidence(0))).score, s.frame().score)
  } finally {
    s.dispose()
  }
})
