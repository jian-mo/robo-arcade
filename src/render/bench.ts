import * as T from 'three'
import { add, box, ring, standard } from './geometry'
import { mergeDecor } from './holiday'

// All of the tools sit outside the collision walls.
export function benchTools(shop: T.Group, wood: T.Material, brass: T.Material) {
  const tools = new T.Group()
  shop.add(tools)
  const cream = standard('#f4d69b'),
    iron = standard('#514542', 0.52, 0.58)
  const threads = ['#b51826', '#f5e9cf', '#266245'].map((s) => standard(s, 0.92))
  function drum(x: number, y: number, z: number, r: number, h: number, m: T.Material) {
    const mesh = add(tools, new T.CylinderGeometry(r, r, h, 32), m, [x, y, z])
    mesh.rotation.x = Math.PI / 2
    return mesh
  }
  for (const s of [-1, 1]) {
    box(tools, [0.435, 0.488 * s, 0.08], [0.462, 0.09, 0.058], wood, 0.006)
    for (const x of [0.202, 0.66]) box(tools, [x, s * 0.488, 0.069], [0.014, 0.096, 0.104], wood, 0.003)
  }
  for (let i = 0; i < 3; i++) {
    const x = 0.422 + 0.075 * i,
      y = 0.489,
      h = [0.056, 0.076, 0.048][i]
    drum(x, y, 0.109 + h / 2, 0.029, h, threads[i])
    for (const z of [0.115, 0.109 + h]) drum(x, y, z, 0.034, 0.008, cream)
    drum(x, y, 0.113 + h, 0.009, 0.003, iron)
    for (let j = 0; j < 10; j++) {
      const loop = ring(tools, [x, y, 0.122 + ((h - 0.019) * j) / 10], 0.0288, 0.0016, threads[i])
      loop.rotation.y = Math.cos(j * 7) * 0.063
    }
  }
  // A tin of sharpened pencils, a small joiner's mallet and a bench peg.
  drum(0.499, -0.491, 0.15, 0.035, 0.082, threads[2])
  for (const z of [0.115, 0.187]) ring(tools, [0.499, -0.491, z], 0.035, 0.0033, brass)
  drum(0.499, -0.491, 0.191, 0.032, 0.002, iron)
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4,
      r = j === 0 ? 0 : 0.025,
      h = 0.041 + 0.019 * Math.sin(j * 4)
    const v = new T.Vector3(0.17 * Math.cos(a), 0.24 * Math.sin(a), 1).normalize()
    const p = new T.Vector3(0.499 + r * Math.cos(a), -0.491 + r * Math.sin(a), 0.19)
    const ink = [threads[0], brass, threads[2], cream][j % 4]
    for (const [len, offset, r0, r1, m] of [
      [h, h * 0.5, 0.006, 0.006, ink],
      [0.017, h + 0.008, 0.0015, 0.006, cream],
      [0.005, h + 0.019, 0, 0.002, iron],
    ] as const) {
      const tip = add(
        tools,
        new T.CylinderGeometry(r0, r1, len, 6),
        m,
        p.clone().addScaledVector(v, offset).toArray(),
      )
      tip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v)
    }
  }
  box(tools, [0.267, -0.491, 0.132], [0.065, 0.084, 0.046], cream, 0.007)
  box(tools, [0.364, -0.491, 0.129], [0.151, 0.019, 0.019], wood, 0.006)
  for (let i = 0; i < 2; i++) {
    drum(0.318 + i * 0.044, 0.484, 0.123, 0.013, 0.031, wood)
  }
  mergeDecor(tools)
}
