import * as T from 'three'
import { add, box, oval, random, solid, standard, tube } from './geometry'
import type { Vec } from '../core/protocol'

/** A static toy train on one shop shelf. All props stay outside the game
 * volume and are batched with the other architectural materials. */
export function locomotive(parent: T.Group, brass: T.Material, pine: T.Material, red: T.Material) {
  const a = new T.Group()
  parent.add(a)
  a.position.set(-0.366, -1.818, 0.226)
  const black = standard('#1a191e', 0.36, 0.44)
  const amber = solid('#ffd295')
  const cylinder = (p: Vec, r: number, len: number, m: T.Material, axis: 'x' | 'y' | 'z') => {
    const shape = add(a, new T.CylinderGeometry(r, r, len, 22), m, p)
    if (axis === 'z') shape.rotation.x = Math.PI / 2
    if (axis === 'x') shape.rotation.z = Math.PI / 2
  }
  const chassis = (y: number, length: number) => {
    box(a, [0, y, 0.056], [0.11, length, 0.03], black, 0.004)
    box(a, [0, y, 0.072], [0.121, length + 0.006, 0.011], red, 0.003)
    box(a, [0, y, 0.079], [0.117, length, 0.003], brass)
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const pos = y + end * (length * 0.5 - 0.055)
        cylinder([0.059 * side, pos, 0.039], 0.038, 0.018, black, 'x')
        cylinder([0.07 * side, pos, 0.039], 0.031, 0.006, brass, 'x')
        cylinder([0.074 * side, pos, 0.039], 0.026, 0.006, red, 'x')
        cylinder([0.078 * side, pos, 0.039], 0.009, 0.01, brass, 'x')
      }
      box(a, [0.082 * side, y, 0.04], [0.007, length - 0.1, 0.009], brass, 0.002)
    }
  }
  chassis(0.115, 0.271)
  cylinder([0, 0.151, 0.139], 0.054, 0.183, pine, 'y')
  for (const y of [0.076, 0.166, 0.226]) cylinder([0, y, 0.139], 0.056, 0.009, brass, 'y')
  cylinder([0, 0.244, 0.139], 0.052, 0.024, black, 'y')
  cylinder([0, 0.261, 0.139], 0.025, 0.009, brass, 'y')
  cylinder([0, 0.267, 0.139], 0.018, 0.006, amber, 'y')
  cylinder([0, 0.192, 0.211], 0.021, 0.063, black, 'z')
  cylinder([0, 0.192, 0.236], 0.031, 0.014, brass, 'z')
  cylinder([0, 0.108, 0.195], 0.019, 0.027, brass, 'z')
  oval(a, [0, 0.108, 0.21], [0.019, 0.015, 0.013], brass, 16)
  box(a, [0, 0.022, 0.152], [0.128, 0.086, 0.158], red, 0.004)
  box(a, [0, 0.022, 0.191], [0.131, 0.062, 0.053], brass, 0.004)
  box(a, [0, 0.022, 0.191], [0.133, 0.052, 0.043], amber, 0.003)
  box(a, [0, 0.022, 0.234], [0.152, 0.119, 0.016], black, 0.006)
  box(a, [0, 0.022, 0.225], [0.147, 0.116, 0.005], brass)
  chassis(-0.149, 0.227)
  box(a, [0, -0.149, 0.135], [0.126, 0.222, 0.107], pine, 0.004)
  box(a, [0, -0.149, 0.106], [0.131, 0.219, 0.005], brass)
  for (let i = 0; i < 4; i++) {
    box(a, [0, -0.232 + i * 0.055, 0.148], [0.13, 0.041, 0.05], brass, 0.003)
    box(a, [0, -0.232 + i * 0.055, 0.148], [0.134, 0.032, 0.041], amber, 0.003)
  }
  box(a, [0, -0.149, 0.195], [0.149, 0.236, 0.018], red, 0.008)
  box(a, [0, -0.149, 0.185], [0.144, 0.234, 0.006], brass)
  return a
}

/** Fir trimmings follow a pair of shallow catenaries above the front camera.
 * Fine flat needles are one static draw call with per-leaf variation. */
export function evergreen(g: T.Group, red: T.Material, brass: T.Material) {
  const rng = random(12052005)
  const tris: number[] = [],
    tints: number[] = []
  const colors = ['#0b2721', '#10352c', '#0b4733', '#2b5842', '#3c6948'].map((s) => new T.Color(s))
  const bulbs = solid('#ffe6ab')
  bulbs.color.multiplyScalar(2.4)
  const cord = standard('#12352b', 0.85)
  const point = (s: number, t: number): Vec => [
    -0.323,
    s * (0.016 + t * 1.182),
    0.864 - 0.224 * (1 - 4 * (t - 0.5) ** 2),
  ]
  for (const s of [-1, 1]) {
    tube(
      g,
      Array.from({ length: 18 }, (_, i) => point(s, i / 17)),
      0.021,
      cord,
    )
    for (let j = 0; j < 275; j++) {
      const t = j / 274
      const [x, y, z] = point(s, t)
      const theta = j * 2.39996,
        dy = (t - 0.5) * 0.78
      const offset = 0.018 + rng() * 0.018
      const cx = x + Math.cos(theta) * offset,
        cz = z + Math.sin(theta) * offset
      const spread = 0.017 + rng() * 0.011
      for (let k = 0; k < 18; k++) {
        const u = k / 18,
          v = (rng() - 0.5) * 0.05
        const rootX = x + (cx - x) * u,
          rootY = y + u * 0.049 * s,
          rootZ = z + (cz - z) * u + dy * u * 0.05
        const endX = rootX + 0.012 * Math.cos(theta) + 0.01 * Math.sin(k),
          endZ = rootZ + 0.016 * Math.sin(theta) + v,
          endY = rootY + s * (spread + rng() * 0.018)
        const color = colors[Math.floor(rng() * colors.length)]
        tris.push(
          rootX - 0.002,
          rootY,
          rootZ - 0.0037,
          rootX + 0.002,
          rootY,
          rootZ + 0.0037,
          endX,
          endY,
          endZ,
        )
        for (let v = 0; v < 3; v++) tints.push(color.r, color.g, color.b)
      }
    }
    for (let j = 0; j < 17; j++) {
      const [x, y, z] = point(s, (j + 0.34) / 17)
      if (j % 2 === 0) {
        const r = 0.014 + rng() * 0.013
        oval(g, [x + 0.038, y, z - 0.038], [r, r, r], j % 4 ? brass : red, 14)
        box(g, [x + 0.038, y, z - 0.038 + r], [0.011, 0.01, 0.011], brass)
      }
      oval(g, [x + 0.049, y, z + 0.015 * (j % 2 ? -1 : 1)], [0.0065, 0.0065, 0.008], bulbs, 8)
    }
  }
  // Two narrow sprays framing the window, outside the arm silhouette.
  for (const s of [-1, 1]) {
    const twig = (t: number): Vec => [
      -0.342 + 0.013 * Math.cos(t * 20),
      s * (0.94 - 0.056 * Math.sin(t * 8)),
      0.085 + t * 0.72,
    ]
    tube(
      g,
      Array.from({ length: 30 }, (_, i) => twig(i / 29)),
      0.013,
      cord,
    )
    for (let i = 0; i < 190; i++) {
      const [x, y, z] = twig(i / 190),
        a = i * 2.4
      const dx = Math.cos(a) * 0.052,
        dy = Math.sin(a) * 0.061
      for (let k = 0; k < 15; k++) {
        const u = k / 15,
          x0 = x + dx * u,
          y0 = y + dy * u,
          z0 = z + 0.037 * u
        tris.push(
          x0 - 0.001,
          y0 - 0.002,
          z0 - 0.003,
          x0 + 0.001,
          y0 + 0.002,
          z0 + 0.003,
          x0 + dx * 0.37 + (rng() - 0.5) * 0.041,
          y0 + dy * 0.46 + (rng() - 0.5) * 0.04,
          z0 + 0.024 * rng(),
        )
        const tint = colors[Math.floor(rng() * colors.length)]
        for (let v = 0; v < 3; v++) tints.push(tint.r, tint.g, tint.b)
      }
    }
    for (let i = 0; i < 18; i++) {
      const [x, y, z] = twig(i / 18)
      const r = 0.015 + rng() * 0.014
      if (i % 2 === 0)
        oval(g, [x + 0.054, y + 0.023 * s * Math.sin(i * 5), z], [r, r, r], i % 4 ? brass : red, 14)
      oval(
        g,
        [x + 0.072, y + 0.047 * s * Math.cos(i * 3.5), z + 0.018],
        [0.006, 0.006, 0.008],
        bulbs,
        10,
      )
    }
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(tris, 3))
  mesh.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  mesh.computeVertexNormals()
  add(
    g,
    mesh,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.86 }),
    [0, 0, 0],
  )
}
