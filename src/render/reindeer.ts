import * as T from 'three'
import { oval, ring, standard, tube } from './geometry'
import { fleece } from './fleece'
import type { Part, Vec } from '../core/protocol'

/** The knit wraps around the neck. Each chevron follows the scarf UVs. */
function scarf(parent: T.Group, honey: T.Material, dark: T.Material, knit?: T.Texture) {
  const red = new T.MeshPhysicalMaterial({
    color: '#ab0720',
    roughness: 0.94,
    sheen: 0.45,
    sheenColor: '#ff5352',
    map: knit ?? null,
    bumpMap: knit ?? null,
    bumpScale: 0.96,
  })
  const neck = new T.Group()
  parent.add(neck)
  neck.position.set(0, 0, 16.1)
  neck.rotation.set(0.04, 0.024, 0)
  ring(neck, [0, 0, 0], 23.8, 4.15, red).scale.z = 1.39
  // Twisted yarn laid in opposing courses around the collar.
  for (let j = -1; j <= 1; j++) {
    const stitches: Vec[] = []
    for (let i = 0; i < 288; i++) {
      const a = (2 * Math.PI * i) / 288,
        b = a * 36 + j * 0.45
      const r = 27.45 + 0.43 * Math.sin(b) - 0.61 * j * j
      stitches.push([r * Math.cos(a), r * Math.sin(a), j * 2.69 + Math.cos(b) * 0.72])
    }
    tube(neck, stitches, 1.53, red, true)
  }
  oval(neck, [19, 20, -3], [5.3, 6, 11], red).rotation.x = 0.59
  // Rolled seam, wire loop and slotted brass jingle bell.
  const bell = new T.Group()
  neck.add(bell)
  bell.position.set(23.5, 22.6, -3.85)
  bell.scale.setScalar(0.65)
  bell.rotation.z = 0.62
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
// Rounded, stuffed velvet tines. The same squash transform as the head
// keeps the seams seated when the gripper compresses the cheeks.
function antlers(head: T.Group) {
  const velvet = standard('#965332', 0.95, 0)
  for (const s of [-1, 1]) {
    const tip: Vec = [-2, s * 17, 41],
      fork: Vec = [-1, s * 25, 35]
    tube(head, [[-3, s * 12, 21], [-3, s * 15, 30], tip], 4.44, velvet)
    tube(head, [[-2, s * 15, 30], [-2, s * 21, 32], fork], 3.8, velvet)
    oval(head, tip, [4.44, 4.44, 4.44], velvet, 24)
    oval(head, fork, [3.8, 3.8, 3.8], velvet, 24)
  }
}
export function buildReindeer(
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
  head.position.z = -0.0014
  head.rotation.set(0.025, -0.105, 0)
  const dark = standard('#311625', 0.8),
    shine = new T.MeshBasicMaterial({ color: '#fffdf5' }),
    honey = standard('#ffc252', 0.185, 0.93)
  const eyes = new T.MeshPhysicalMaterial({
    color: '#3e2119',
    roughness: 0.32,
    clearcoat: 0.5,
    envMapIntensity: 0.35,
  })
  coat(body, 'belly', [-2, 0, -2], [28, 30, 26])
  coat(body, 'chest', [15, 0, -4], [12, 19.4, 22])
  coat(head, 'head', [0, 0, 0], [31, 35.6, 26.6])
  for (const s of [-1, 1]) {
    const ear = make(s === 1 ? groups.earL : groups.earR)
    coat(ear, 'floppy', [8, s * 8, 3], [8.4, 9.65, 14.2], [-0.98 * s, 0.14, 0])
    coat(body, 'paw', [18, s * 16, -18], [14, 10.4, 10.6], [0.14 * s, 0.14, 0])
    coat(body, 'paw', [-13, s * 17, -17], [14.2, 11.5, 11])
    coat(body, 'arm', [21, s * 18.7, 2], [8.7, 8.85, 10.1], [-0.35 * s, 0.21, 0])
    coat(body, 'hoof', [29, s * 16, -18], [4.4, 6.94, 7.48], [0, -0.18, 0])
    oval(head, [28.1, s * 14.25, -4.4], [2.44, 2.66, 2.87], eyes)
    oval(head, [30.19, s * 14.25 - 0.74, -3.5], [0.3, 0.44, 0.44], shine, 14)
    tube(
      head,
      [
        [35.84, 0, -8],
        [35.5, s * 1.5, -8.83],
        [34.68, s * 3.46, -8.91],
        [34.36, s * 5, -7.4],
      ],
      0.41,
      dark,
    )
  }
  const nose = oval(head, [36.58, 0, -4.28], [1.7, 3.02, 1.86], standard('#673621', 0.59, 0), 32)
  const p = nose.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 + 0.36 * p.getZ(i)))
  nose.geometry.computeVertexNormals()
  tube(
    head,
    [
      [37.36, 0, -5],
      [36.64, 0, -6.55],
      [35.84, 0, -8],
    ],
    0.39,
    dark,
  )
  coat(make(groups.tail), 'tail', [-9, 0, -7], [10.8, 11, 11])
  antlers(head)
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
