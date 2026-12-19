import { test } from 'node:test'
import assert from 'node:assert/strict'
import load, { type MjModel } from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { sceneXML } from '../src/physics/scene.ts'
import { stages } from '../src/core/stages.ts'
import { hasStuffing, type Command } from '../src/core/protocol.ts'
import { verify } from '../src/physics/verify.ts'
const mj = await load()
test('every cabinet keeps gravity, solid table and no grasp welds', () => {
  for (const stage of stages) {
    const m = mj.MjModel.from_xml_string(sceneXML(1, stage, true, hasStuffing(stage)))
    try {
      const options = m.opt
      assert.ok(options.gravity[2] < -9.8, stage)
      assert.ok(!Array.from(m.eq_type as Int32Array).includes(1), stage)
      const deck = m.geom('playfield')
      try {
        assert.equal(m.geom_bodyid[deck.id], 0)
        assert.ok(m.geom_contype[deck.id] > 0)
        assert.ok(Math.abs(m.geom_pos[3 * deck.id + 2] + m.geom_size[3 * deck.id + 2] - 0.1) < 1e-6)
      } finally {
        deck.delete()
      }
    } finally {
      m.delete()
    }
  }
})
test('free toys drop under gravity and bunny stuffing rebounds without input', () => {
  const m = mj.MjModel.from_xml_string(sceneXML(1, 'search', true, true)),
    d = new mj.MjData(m)
  try {
    // Bunny 1 follows the first seven-coordinate prop. Perturb it in midair.
    d.qpos[36] += 0.19
    d.qpos[41] = 0.007
    const z = d.qpos[36]
    for (let i = 0; i < 55; i++) mj.mj_step(m, d)
    assert.ok(z - d.qpos[36] > 0.05 && z - d.qpos[36] < 0.07)
    assert.ok(Math.abs(d.qpos[41]) < 0.0002)
  } finally {
    d.delete()
    m.delete()
  }
})
test('only a loaded friction grasp lifts Mochi, release drops him and the stuffing recovers', () => {
  for (const mode of ['pinch', 'slick', 'open']) {
    const sim = new Simulation(mj, 1)
    try {
      // Negative control only. This deliberately changes a private test model,
      // never an input to the browser, SDK or replay verifier.
      if (mode === 'slick') {
        const m = (sim as unknown as { model: MjModel }).model
        for (let i = 0; i < m.ngeom; i++)
          if (m.geom_bodyid[i] >= 10) m.geom_friction.fill(0.00001, 3 * i, 3 * i + 3)
      }
      let compression = 0
      function act(c: Command) {
        sim.command(c)
        while (sim.busy) {
          sim.advance()
          compression = Math.max(compression, ...sim.frame().squeeze!)
        }
      }
      const move = (z: number) => act({ op: 'move', xyz: [-120, 0, z], yaw: 0 })
      move(168)
      move(28)
      act({ op: 'grip', mm: mode === 'open' ? 80 : 28 })
      move(200)
      const top = sim.frame()
      assert.equal(top.lifted, mode === 'pinch')
      assert.equal(top.bodies[79] > 0.22, mode === 'pinch')
      if (mode === 'pinch') {
        assert.ok(compression > 0.002)
        act({ op: 'grip', mm: 80 })
        act({ op: 'wait', ms: 800 })
        assert.ok(sim.frame().bodies[79] < 0.15)
        assert.ok(Math.max(...sim.frame().squeeze!) < 0.001)
        sim.end()
        assert.deepEqual(verify(mj, JSON.stringify(sim.evidence(0))), sim.evidence(0))
      }
    } finally {
      sim.dispose()
    }
  }
})
