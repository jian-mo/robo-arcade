import test from 'node:test'
import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import { Kit, Rig, block, origin, hinge, Y } from '../src/physics/kit.ts'
test('bench coordinates, pivot dynamics, gravity and independent parameter channels', async () => {
  const mj = await load()
  const kit = new Kit(19)
  kit.add('beam', [55, -35, 80], [block('walnut', [15, 0, 0], [80, 40, 10])], {
    motion: hinge(Y, -15, 15),
  })
  kit.add('parcel', [-60, 10, 80], [block('cherry', origin, [40, 40, 40])], { motion: 'free' })
  const m = mj.MjModel.from_xml_string(
    '<mujoco><compiler angle="radian" autolimits="true"/><worldbody>' +
      kit.xml() +
      '</worldbody></mujoco>',
  )
  const d = new mj.MjData(m)
  try {
    const r = new Rig(kit, m, d)
    mj.mj_forward(m, d)
    assert.deepEqual(r.pos('beam').map(Math.round), [55, -35, 80])
    for (let t = 0; t < 30; t++) mj.mj_step(m, d)
    assert.ok(r.pos('parcel')[2] < 70 && r.q('beam') > 0)
    assert.equal(r.snapshot().poses.length, 14)
    assert.equal(kit.layout(1), new Kit(19, { physics: 7 }).layout(1))
    assert.notEqual(kit.physics(1), new Kit(19, { physics: 7 }).physics(1))
  } finally {
    d.delete()
    m.delete()
  }
})
