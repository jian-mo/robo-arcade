import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Simulation } from '../src/physics/simulation.ts'
import { experiment, type Condition } from '../src/physics/experiments.ts'
import { village } from '../src/physics/village.ts'
test('paired worlds separate layout, dynamics and disturbance', async () => {
  const kit = (c: Condition) => village('curling', 1, experiment(1, 415, c))
  const standard = kit('standard')
  assert.deepEqual(
    standard.parts.map((p) => p.at),
    kit('hidden').parts.map((p) => p.at),
  )
  assert.notEqual(standard.xml(), kit('hidden').xml())
  assert.deepEqual(
    standard.parts.map((p) => p.shapes),
    kit('novel').parts.map((p) => p.shapes),
  )
  const mj = await load()
  const run = (c: Condition) => {
    const sim = new Simulation(mj, 1, undefined, 'hook', experiment(1, 415, c))
    try {
      sim.command({ op: 'wait', ms: 1800 })
      const arr = []
      while (sim.busy) {
        sim.advance()
        arr.push(sim.frame().tool)
      }
      return arr
    } finally {
      sim.dispose()
    }
  }
  const a = run('standard'),
    b = run('disturbed')
  assert.deepEqual(b, run('disturbed'))
  assert.deepEqual(a.slice(0, 39), b.slice(0, 39))
  assert.notDeepEqual(a, b)
  assert.notDeepEqual(a, run('transfer'))
})
