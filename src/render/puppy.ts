import * as T from 'three'
import { add, oval, ring, standard, tube } from './geometry'
import { fleece } from './fleece'
import type { Part, Vec } from '../core/protocol'

/** The knit wraps around the neck. Each chevron follows the scarf UVs. */
function scarf(parent: T.Group, honey: T.Material, dark: T.Material, knit?: T.Texture) {
  const red = new T.MeshPhysicalMaterial({
    color: '#ce1231',
    roughness: 0.94,
    sheen: 0.45,
    sheenColor: '#ff5352',
    map: knit ?? null,
    bumpMap: knit ?? null,
    bumpScale: 0.96,
  })
  const cream = standard('#fff3cf', 0.94),
    pine = standard('#006450', 0.91)
  const neck = new T.Group()
  parent.add(neck)
  neck.position.set(0, 0, 15.1)
  neck.rotation.set(0.055, 0.038, 0)
  const band = ring(neck, [0, 0, 0], 24.1, 4.2, red)
  band.scale.z = 1.37
  for (const s of [-1, 1]) {
    ring(neck, [0, 0, 3.85 * s], 26.75, 0.72, cream)
    ring(neck, [0, 0, 2.78 * s], 27.68, 0.42, pine)
  }
  for (let i = 0; i < 26; i++) {
    const a = (i * Math.PI) / 13
    const p: Vec = [28.24 * Math.cos(a), 28.24 * Math.sin(a), 0]
    const dot = oval(neck, p, [0.25, 0.83, 1.04], cream, 10)
    dot.rotation.set(0.19, 0, a, 'ZXY')
  }
  const flap = new T.Group()
  neck.add(flap)
  flap.position.set(22.5, 17.5, 0)
  flap.rotation.set(0.29, -0.32, 0.68)
  oval(flap, [0.2, 0, -10], [3.55, 6.5, 14], red)
  for (let i = 0; i < 2; i++)
    tube(
      flap,
      [
        [2.5, -5, -14 - i * 3],
        [3.68, 0, -14 - i * 3],
        [2.5, 5, -14 - i * 3],
      ],
      0.72,
      cream,
    )
  for (let i = -2; i < 3; i++) oval(flap, [0, i * 2.2, -23 + Math.abs(i)], [1.14, 1.11, 2.9], cream, 12)
  // Rolled seam, wire loop and slotted brass jingle bell.
  const bell = new T.Group()
  neck.add(bell)
  bell.position.set(29, 1, -5.6)
  bell.rotation.x = -0.33
  ring(bell, [0, 0, 5.7], 1.7, 0.58, honey).rotation.x = Math.PI / 2
  oval(bell, [0, 0, 0], [5.5, 5.6, 5.6], honey)
  ring(bell, [0, 0, 0.12], 5.54, 0.31, honey)
  for (const s of [-1, 1]) oval(bell, [4.9, s * 2.12, -1.68], [0.36, 0.76, 0.78], dark, 16)
  tube(
    bell,
    [
      [5, -2, -1.68],
      [5.28, 0, -1.66],
      [5, 2, -1.68],
    ],
    0.22,
    dark,
  )
}
function holly(head: T.Group) {
  const g = new T.Group()
  g.position.set(6, 24, 21)
  g.rotation.set(0.4, -0.58, 0.75)
  head.add(g)
  const green = standard('#126245', 0.58),
    light = standard('#16835e', 0.59)
  const vein = standard('#83bc78', 0.82),
    red = standard('#cb1433', 0.27, 0.07)
  for (const sign of [-1, 1]) {
    const leaf = new T.Group()
    leaf.rotation.x = sign < 0 ? 1.0 : -1.46
    leaf.rotation.y = -0.09
    g.add(leaf)
    const points: number[] = [],
      idx: number[] = []
    const edge = [0, 3.7, 3.1, 4.8, 3.2, 3.6, 1.6, 0]
    for (let i = 0; i < 8; i++) {
      const z = i * 2.28,
        x = Math.sin(i * 0.47)
      points.push(x, -edge[i], z, x + 1.2, 0, z, x, edge[i], z)
      if (i < 7)
        for (let k = 0; k < 2; k++) {
          const a = 3 * i + k
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
        }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const material = sign === 1 ? light : green
    material.side = T.DoubleSide
    add(leaf, geo, material, [0, 0, 0])
    tube(
      leaf,
      [
        [1.25, 0, 0.4],
        [2.28, 0, 7],
        [1.67, 0, 12.9],
      ],
      0.2,
      vein,
    )
  }
  for (const [y, z] of [
    [-3.3, 0.13],
    [2.9, 0.24],
    [-0.38, 5.1],
  ])
    oval(g, [3, y, z], [3.34, 3.3, 3.45], red, 22)
}
export function buildPuppy(
  groups: Record<Part, T.Group>,
  quality: number,
  velboa?: T.Texture,
  knit?: T.Texture,
) {
  const make = (g: T.Object3D) => {
    const local = new T.Group()
    local.scale.setScalar(0.001)
    g.add(local)
    return local
  }
  const head = make(groups.head),
    body = make(groups.mochi)
  const { coat, finish } = fleece(quality, velboa)
  head.rotation.set(0.1, -0.204, 0)
  const dark = standard('#311625', 0.8),
    shine = new T.MeshBasicMaterial({ color: '#fffdf5' }),
    honey = standard('#ffc252', 0.185, 0.93)
  const cocoa = standard('#612512', 0.8)
  const eyes = new T.MeshPhysicalMaterial({
    color: '#210f1a',
    roughness: 0.19,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.54,
  })
  const iris = standard('#8f4928', 0.33, 0.08)
  const pupil = new T.MeshPhysicalMaterial({
    color: '#160e18',
    roughness: 0.195,
    clearcoat: 0.86,
    envMapIntensity: 0.35,
  })
  const tongue = standard('#ea5268', 0.85),
    pad = standard('#ed8a85', 0.91)
  coat(body, 'belly', [-2, 0, 1], [26, 25, 27])
  coat(body, 'chest', [19, 0, 0], [8.5, 15, 17])
  coat(head, 'head', [0, 0, 0], [31.3, 34.2, 29.62])
  coat(head, 'snout', [28.6, 0, -5.7], [11.3, 14.9, 9.7])
  for (const sign of [-1, 1]) {
    const ear = make(sign === 1 ? groups.earL : groups.earR)
    coat(ear, 'floppy', [5, sign * 10.6, -13], [17.15, 12.7, 24.8], [0.3 * sign, 0.16, 0])
    coat(body, 'paw', [18, sign * 14, -17.5], [15, 12, 11], [0.14 * sign, 0.14, 0])
    coat(body, 'paw', [-15, sign * 17, -17.5], [14.2, 11.5, 11])
    coat(body, 'arm', [15, sign * 21, 2], [10.35, 9.45, 15.6], [-0.12 * sign, -0.29, 0])
    const sole = new T.Group()
    sole.position.set(32, sign * 14, -16.4)
    sole.rotation.set(-sign * 0.1, -0.2, sign * 0.06)
    body.add(sole)
    oval(sole, [0.54, 0, -0.55], [1.47, 4.53, 3.46], pad, 24)
    for (let i = -1; i <= 1; i++)
      oval(sole, [-0.15, 3.82 * i, 5.28 - 0.9 * Math.abs(i)], [1, 1.46, 1.73], pad, 16)
    const socket = new T.Group()
    socket.position.set(27.14, sign * 15.25, 1.23)
    socket.rotation.z = sign * 0.17
    head.add(socket)
    oval(socket, [-0.3, 0, -0.26], [2.67, 6.15, 6.6], cocoa)
    oval(socket, [0.42, 0, 0], [4.27, 5.78, 6.15], eyes, 48)
    oval(socket, [2.28, 0, -0.68], [2.36, 4.54, 4.64], iris, 36)
    oval(socket, [3.12, -0.24 * sign, 0.12], [2.39, 4.87, 5.17], pupil, 40)
    oval(socket, [4.97, -1.54, 2.08], [0.63, 1.39, 1.38], shine, 22)
    oval(socket, [5.37, 1.4, -1.09], [0.33, 0.56, 0.58], shine, 16)
    const brow = oval(head, [24.1, sign * 14.6, 13.36], [1.32, 2.5, 1.17], standard('#d5945b', 0.99))
    brow.rotation.set(-0.22 * sign, -0.46, 0.42 * sign)
    tube(
      head,
      [
        [40.48, 0, -5.53],
        [40.1, sign * 1.8, -7.29],
        [39.7, sign * 4.46, -7.72],
        [39.25, sign * 6.27, -6.1],
      ],
      0.66,
      dark,
    )
  }
  const nose = oval(head, [40.24, 0, -2.84], [2.5, 4.05, 2.84], standard('#3e2021', 0.46), 40)
  const p = nose.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 + 0.32 * p.getZ(i)))
  nose.geometry.computeVertexNormals()
  tube(
    head,
    [
      [40.74, 0, -4.35],
      [40.61, 0, -6.09],
    ],
    0.64,
    dark,
  )
  oval(head, [39.03, 0, -8.38], [1.02, 2.97, 3], tongue, 32)
  tube(
    head,
    [
      [40.02, 0, -7.2],
      [40.2, 0, -8.5],
    ],
    0.2,
    standard('#c23151'),
  )
  coat(make(groups.tail), 'tail', [-8, 0, 10], [10, 10, 15], [0, -0.53, 0])
  holly(head)
  scarf(body, honey, dark, knit)
  finish()
  return () => {
    const width = groups.cheekL.position.distanceTo(groups.cheekR.position)
    const compression = T.MathUtils.clamp((0.044 - width) / 0.018, 0, 1)
    head.scale.set(
      0.001 * (1 + 0.065 * compression),
      0.001 * (1 - 0.27 * compression),
      0.001 * (1 + 0.09 * compression),
    )
  }
}
