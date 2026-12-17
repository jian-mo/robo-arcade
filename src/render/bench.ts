import * as T from 'three'
import { add, box, ring, oval, standard, texture } from './geometry'
import { mergeDecor } from './holiday'
import { locomotive } from './shop-window'
import { walnut } from './finishes'
import { HZ, type Frame } from '../core/protocol'
import { shopKeys, keyRadius, keyHeight, shelves } from '../physics/scene'

// The two plinths and pressure switches share their dimensions with MuJoCo.
export function toyCounter(parent: T.Group, brass: T.Material, red: T.Material, pine: T.Material) {
  const trim = new T.Group()
  parent.add(trim)
  const wood = walnut()
  const train = locomotive(trim, brass, pine, red)
  train.position.set(0.24, 0.565, 0.069)
  train.scale.setScalar(0.44)
  const lamps: T.MeshStandardMaterial[] = []
  for (const [i, { x, y }] of shopKeys.entries()) {
    const [cx, cy, cz] = shelves[i].center
    const [w, h, d] = shelves[i].half
    box(trim, [cx, cy, cz], [w * 2, h * 2, d * 2], wood, 0.01)
    for (const [z, m] of [
      [0.042, brass],
      [0.051, pine],
      [0.062, brass],
    ] as const)
      box(trim, [cx, cy, z], [w * 2 + 0.004, h * 2 + 0.004, m === pine ? 0.016 : 0.004], m, 0.002)
    function disc(z: number, r: number, height: number, m: T.Material) {
      const v = add(trim, new T.CylinderGeometry(r, r, height, 40), m, [x, y, z])
      v.rotation.x = Math.PI / 2
    }
    disc(0.085, 0.052, 0.034, pine)
    for (const z of [0.073, 0.093, 0.101]) ring(trim, [x, y, z], 0.052, 0.003, brass)
    const button = standard(i ? '#217d89' : '#af1623', 0.29, 0.16)
    button.emissive.set(i ? '#57fffb' : '#ff7929')
    lamps.push(button)
    disc(keyHeight - 0.013, keyRadius, 0.026, button)
    ring(trim, [x, y, keyHeight], keyRadius - 0.004, 0.0018, brass)
    const emblem = texture(128, 128, (c) => {
      c.fillStyle = '#ffecab'
      c.font = 'bold 94px Georgia'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(i ? '★' : '♫', 64, 66)
    })
    const icon = add(
      trim,
      new T.PlaneGeometry(0.074, 0.074),
      new T.MeshBasicMaterial({ map: emblem, alphaTest: 0.4 }),
      [x, y, keyHeight + 0.0005],
    )
    icon.rotation.z = Math.PI / 2
    box(trim, [0.461, cy, -0.009], [0.004, 0.159, 0.048], pine, 0.002)
    for (let j = -2; j <= 2; j++)
      oval(trim, [0.464, cy + j * 0.03, -0.009], [0.002, 0.004, 0.004], brass, 10)
  }
  mergeDecor(trim)
  const steam = Array.from({ length: 7 }, () => {
    const m = new T.MeshBasicMaterial({ color: '#fff5e5', transparent: true, depthWrite: false })
    const puff = oval(parent, [0, 0, 0], [1, 1, 1], m, 12)
    // Decorative steam has no measurable surface, even when visible.
    puff.raycast = () => {}
    return puff
  })
  return (frame: Frame) => {
    const age = (tick?: number) => (tick ? (frame.tick - tick) / HZ : Infinity)
    const t = age(frame.whistleTick)
    lamps[0].emissiveIntensity = 1.6 * Math.exp(-age(frame.recordTick) * 3)
    lamps[1].emissiveIntensity = 1.6 * Math.exp(-t * 3)
    steam.forEach((p, i) => {
      const u = t - i * 0.083
      p.visible = u >= 0 && u < 1
      if (!p.visible) return
      p.position.set(0.24 + 0.012 * Math.sin(5 * u + i), 0.649 - 0.064 * u, 0.176 + 0.164 * u)
      p.scale.setScalar(0.006 + 0.028 * u)
      p.material.opacity = 0.57 * (1 - u) ** 2
    })
  }
}
