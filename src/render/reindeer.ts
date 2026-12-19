import * as T from 'three'
import { mergeDecor } from './holiday'
import { random, oval, ring, standard, tube } from './geometry'
import { fleece, faceRadii, stitch, type Animal } from './fleece'
import type { Part, Vec } from '../core/protocol'

/** The knit wraps around the neck. Each chevron follows the scarf UVs. */
function scarf(
  parent: T.Group,
  honey: T.Material,
  dark: T.Material,
  knit?: T.Texture,
  velvety?: T.Texture,
  animal: Animal = 'reindeer',
) {
  const yarnColor = { reindeer: '#ab0720', bunny: '#11523c', kitten: '#265283', bear: '#992340' }[animal]
  const red = new T.MeshPhysicalMaterial({
    color: yarnColor,
    roughness: 0.94,
    sheen: 0.45,
    sheenColor: new T.Color(yarnColor).lerp(new T.Color('#ffe2b8'), 0.17),
    map: knit ?? null,
    bumpMap: knit ?? null,
    bumpScale: 0.96,
  })
  const neck = new T.Group()
  parent.add(neck)
  neck.position.set(0, 0, 16.1)
  neck.rotation.set(0.04, 0.024, 0)
  const band = ring(neck, [0, 0, 0], 24.5, 5.06, red)
  band.scale.z = 1.03
  // Individual interlocking loops. The yarn dives under the next stitch
  // before turning up and over, with loose edges at the top and bottom.
  const fiber = new T.MeshStandardMaterial({
    color: animal === 'reindeer' ? '#98102a' : yarnColor,
    roughness: 0.98,
    map: velvety ?? null,
    bumpMap: velvety ?? null,
    bumpScale: 1.8,
  })
  // Catch the wool fibres along the silhouette in a single additional draw.
  const rng = random(763)
  const lint: number[] = [],
    colors: number[] = []
  const wool = new T.Color(yarnColor).multiplyScalar(1.21)
  function fuzz(thread: T.Mesh) {
    thread.updateMatrix()
    const p = thread.geometry.getAttribute('position'),
      n = thread.geometry.getAttribute('normal')
    const root = new T.Vector3(),
      normal = new T.Vector3(),
      tangent = new T.Vector3(),
      across = new T.Vector3()
    for (let k = 0; k < p.count; k += animal === 'reindeer' ? 2 : 6) {
      root.fromBufferAttribute(p, k).applyMatrix4(thread.matrix)
      normal.fromBufferAttribute(n, k).transformDirection(thread.matrix)
      tangent.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize()
      across.crossVectors(tangent, normal).normalize().multiplyScalar(0.044)
      tangent.multiplyScalar(0.9).addScaledVector(normal, 0.27 + rng() * 0.42)
      root.addScaledVector(normal, -0.055)
      lint.push(
        root.x - across.x,
        root.y - across.y,
        root.z - across.z,
        root.x + across.x,
        root.y + across.y,
        root.z + across.z,
        root.x + tangent.x,
        root.y + tangent.y,
        root.z + tangent.z,
      )
      const factor = 0.4 + rng() * 0.78
      for (const opacity of [0.66, 0.66, 0.04])
        colors.push(wool.r * factor, wool.g * factor, wool.b * factor, opacity)
    }
  }
  const knitwork = new T.Group()
  neck.add(knitwork)
  for (let j = -1; j <= 1; j++) {
    const path: Vec[] = []
    const count = 37
    for (let i = 0; i < count; i++) {
      for (const [u, v, w] of [
        [0, -0.56, -0.64],
        [0.21, -0.38, 0.28],
        [0.31, 0.17, 1.02],
        [0.245, 0.45, 0.26],
        [0.5, 0.57, -0.68],
        [0.755, 0.45, 0.26],
        [0.69, 0.17, 1.02],
        [0.79, -0.38, 0.28],
      ]) {
        const a = ((i + u + 0.29 * j + 0.14 * v) * Math.PI * 2) / count
        const r = 29 + 0.81 * w - 0.46 * j * j + 0.13 * Math.cos(24 * a + j)
        path.push([
          r * Math.cos(a),
          r * Math.sin(a),
          j * 2.92 + 3.1 * v + 0.29 * Math.cos(2 * a) + 0.086 * Math.sin(13 * a + j),
        ])
      }
    }
    fuzz(tube(knitwork, path, 1.16, fiber, true, animal === 'reindeer' ? 4 : 1))
  }
  const strands = new T.BufferGeometry()
  strands.setAttribute('position', new T.Float32BufferAttribute(lint, 3))
  strands.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const yarn = new T.Mesh(
    strands,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  )
  yarn.raycast = () => {}
  knitwork.add(yarn)
  const fold = new T.Group()
  neck.add(fold)
  fold.position.set(19.8, 21.4, -1)
  fold.rotation.set(0.62, -0.23, 0.72)
  oval(fold, [0, 0, -3.5], [4.8, 6.2, 11.2], red)
  for (let k = -2; k <= 2; k++) {
    const path: Vec[] = []
    for (let i = 0; i < 25; i++) {
      const a = (i * Math.PI) / 12
      path.push([
        4.2 * Math.cos(a) + 0.41 * Math.sin(a * 12),
        k * 2.12 + 0.59 * Math.cos(a * 12),
        -3.5 + 10.9 * Math.sin(a),
      ])
    }
    tube(fold, path, 1.28, fiber, true, animal === 'reindeer' ? 4 : 2)
  }
  // Rolled seam, wire loop and slotted brass jingle bell.
  const bell = new T.Group()
  neck.add(bell)
  bell.position.set(27.3, 26.35, -3.83)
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
type Mounts = Record<'mochi' | 'head' | 'tail' | 'earL' | 'earR', T.Group>
function sewAnimal(
  animal: Animal,
  groups: Mounts,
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
  const { coat, finish } = fleece(quality, velboa, animal)
  head.position.z = -0.0014
  head.rotation.set(0.024, -0.074, 0)
  const dark = standard('#311625', 0.8),
    shine = new T.MeshBasicMaterial({ color: '#fffdf5' }),
    honey = standard('#ffc252', 0.185, 0.93)
  const eyes = new T.MeshPhysicalMaterial({
    color: '#3e2119',
    roughness: 0.32,
    clearcoat: 0.5,
    envMapIntensity: 0.35,
  })
  // One plump seated silhouette. Tuck the shoulders and feet into the chest.
  coat(body, 'belly', [-2, 0, -4.8], [31, 34.6, 30.6])
  coat(head, 'head', [0, 0, 0], faceRadii)
  for (const s of [-1, 1]) {
    const ear = make(s === 1 ? groups.earL : groups.earR)
    if (animal === 'bunny') {
      coat(ear, 'ear', [1, s * 14, 36], [9.5, 11, 24], [-s * 0.19, 0.01, 0])
    } else if (animal === 'kitten') {
      for (const n of [-1, 1])
        tube(head, [stitch(s * 18, -9), stitch(s * 23, -9 + n), stitch(s * 27, -9 + 2 * n)], 0.35, dark)
      coat(ear, 'ear', [0, s * 23, 21], [9.5, 11.25, 16.9], [-s * 0.24, 0.09, 0])
    } else if (animal === 'bear') {
      coat(ear, 'ear', [0, s * 25, 19], [10.6, 12.4, 12.6], [-s * 0.15, 0.06, 0])
    } else {
      coat(ear, 'ear', [9, s * 9, 4], [9, 10.2, 14.9], [-0.98 * s, 0.14, 0])
      coat(head, 'tine', [-2, s * 15.4, 32], [4.45, 4.43, 14.4], [-s * 0.23, 0, 0])
      coat(head, 'tine', [-2, s * 20.6, 32.7], [3.95, 4.02, 9.18], [-s * 0.99, 0, 0])
    }
    coat(body, 'foot', [23.3, s * 18.3, -19.3], [11, 9.25, 10.25], [s * -0.075, -0.18, s * 0.16])
    coat(body, 'arm', [20, s * 20, 2.2], [9.45, 8.4, 14.1], [-s * 0.38, -0.57, s * 0.35])
    oval(head, [28.19, s * 15.1, -5], [2.54, 2.59, 2.89], eyes)
    oval(head, [30.45, s * 15.1 - 0.74, -4.1], [0.27, 0.41, 0.4], shine, 14)
    tube(
      head,
      [stitch(0, -9.55), stitch(s * 1.76, -10.55), stitch(s * 3.8, -10.55), stitch(s * 5.25, -9.12)],
      0.425,
      dark,
    )
  }
  const nose = oval(
    head,
    stitch(0, -6.28),
    [1.1, 3.02, 1.78],
    standard(
      animal === 'bunny'
        ? '#ec8b7b'
        : animal === 'kitten'
          ? '#b86e72'
          : animal === 'bear'
            ? '#461d16'
            : '#714128',
      0.58,
      0,
    ),
    40,
  )
  const p = nose.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 + 0.25 * p.getZ(i)))
  nose.geometry.computeVertexNormals()
  tube(head, [stitch(0, -7), stitch(0, -8), stitch(0, -9.54)], 0.38, dark)
  const tail = make(groups.tail)
  if (animal === 'kitten') {
    coat(tail, 'tail', [-8, 7, -13], [6.7, 17, 6.9], [0.12, 0, 0.16])
    coat(tail, 'tail', [-4, 20, -8], [6.5, 7.3, 10.7], [-0.36, 0.24, 0])
  } else coat(tail, 'tail', [-12, 0, -10], [10.6, 10.4, 10.8])
  scarf(body, honey, dark, knit, velboa, animal)
  finish()
  return { head, body }
}

export function buildReindeer(
  groups: Record<Part, T.Group>,
  quality: number,
  velboa?: T.Texture,
  knit?: T.Texture,
) {
  const { head, body } = sewAnimal('reindeer', groups, quality, velboa, knit)
  return (q?: Float32Array) => {
    // Opposite sides shorten independently. Preserve the foot contact
    // plane while the stuffing bulges away from the loaded faces.
    const [front, back, left, right] = q
      ? Array.from(q.subarray(0, 4), (n) => T.MathUtils.clamp(n, 0, 0.008))
      : [0, 0, 0, 0]
    const sx = (front + back) / 0.062,
      sy = (left + right) / 0.069
    const bulge = (sx + sy) * 0.18
    body.scale.set(0.001 * (1 - sx + 0.17 * sy), 0.001 * (1 - sy + 0.17 * sx), 0.001 * (1 + bulge))
    body.position.set((back - front) / 2, (right - left) / 2, 0.03 * bulge)
    const width = groups.cheekL.position.distanceTo(groups.cheekR.position)
    const compression = T.MathUtils.clamp((0.044 - width) / 0.018, 0, 1)
    head.scale.set(
      0.001 * (1 + 0.065 * compression),
      0.001 * (1 - 0.27 * compression),
      0.001 * (1 + 0.09 * compression),
    )
  }
}
export type Friend = Exclude<Animal, 'reindeer'>
export type ToyMaker = (animal: Friend) => T.Group
/** The other toys follow free bodies. Separate local mounts allow us to
 * use the same patterns as the articulated hero and batch the static seams. */
export function stuffedFriend(animal: Animal, quality: number, velboa: T.Texture, knit: T.Texture) {
  const g = new T.Group()
  g.name = animal
  const head = new T.Group(),
    earL = new T.Group(),
    earR = new T.Group(),
    tail = new T.Group()
  g.add(head, tail)
  head.add(earL, earR)
  head.position.z = 0.039
  tail.position.x = -0.023
  g.scale.setScalar(0.895)
  sewAnimal(animal, { mochi: g, head, earL, earR, tail }, quality, velboa, knit)
  mergeDecor(g)
  return g
}
