import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { add, random } from './geometry'
import type { Vec } from '../core/protocol'

type Part = 'head' | 'floppy' | 'paw' | 'snout' | 'arm' | 'belly' | 'chest' | 'tail' | 'puff'
type Shape = { color: string; nap: number; loft: number }
const styles: Record<Part, Shape> = {
  head: { color: '#fff9ee', nap: 1.8, loft: 0.47 },
  floppy: { color: '#c36d37', nap: 2.4, loft: 0.83 },
  paw: { color: '#fff9ea', nap: 1.1, loft: 0.25 },
  snout: { color: '#ffffff', nap: 0.88, loft: 0.14 },
  arm: { color: '#ffe5bb', nap: 1.5, loft: 0.32 },
  belly: { color: '#ffdb9d', nap: 1.6, loft: 0.46 },
  chest: { color: '#fffdf7', nap: 1.38, loft: 0.27 },
  tail: { color: '#d48142', nap: 2.2, loft: 0.42 },
  puff: { color: '#fffdf3', nap: 1.1, loft: 0.25 },
}
const tau = Math.PI * 2
const sat = (x: number) => Math.max(0, Math.min(x, 1))
const ease = (t: number) => t * t * (3 - 2 * t)
const patch = (x: number, y: number, a: number, b: number) =>
  Math.exp(-((x / a) ** 2 + (y / b) ** 2) * 1.3)
const blush = new T.Color('#ff9385'),
  honey = new T.Color('#edaf6f'),
  sepia = new T.Color('#6c331b')
function hash(x: number, y: number, z: number) {
  let n = Math.imul(x, 33797) ^ Math.imul(y, 697487) ^ Math.imul(z, 13739)
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b)
  return ((n ^ (n >>> 13)) >>> 0) / 2147483648 - 1
}
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  const u = ease(x - i),
    v = ease(y - j),
    w = ease(z - k)
  let n = 0
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let c = 0; c < 2; c++)
        n += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w)
  return n
}

type Batch = { solid: T.BufferGeometry[]; pile: T.BufferGeometry[] }
/** Local millimetres. A continuous, sculpted surface carries the albedo and
 * micro-normal detail. Fine combed fibres soften its contour at grazing angles.
 * Both layers follow the same parameterization, including cheeks and sockets. */
export function fleece(quality: number, velboa?: T.Texture) {
  const parts = new Map<T.Group, Batch>()
  const rand = random(435809)
  const fabric = new T.MeshPhysicalMaterial({
    vertexColors: true,
    map: velboa ?? null,
    bumpMap: velboa ?? null,
    bumpScale: 0.85,
    roughness: 0.94,
    metalness: 0,
    sheen: 0.48,
    sheenColor: '#ffedcf',
    sheenRoughness: 0.94,
  })
  fabric.name = 'Mochi · brushed velboa'
  const nap = new T.MeshStandardMaterial({
    vertexColors: true,
    map: velboa ?? null,
    roughness: 0.99,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  })
  nap.name = 'Mochi · fine pile'
  function coat(g: T.Group, part: Part, center: Vec, radii: Vec, rotation: Vec = [0, 0, 0]) {
    let batch = parts.get(g)
    if (!batch) {
      batch = { solid: [], pile: [] }
      parts.set(g, batch)
    }
    const { color, loft, nap: length } = styles[part]
    const [rx, ry, rz] = radii
    const rot = new T.Quaternion().setFromEuler(new T.Euler(...rotation))
    const base = new T.Color(color),
      tint = new T.Color()
    const p = new T.Vector3(),
      n = new T.Vector3(),
      origin = new T.Vector3(...center),
      uv = new T.Vector2()
    const circumference = (rx + ry) * Math.PI
    const tiling = Math.max(1, Math.round(circumference / 75))
    const shift = rand() * 0.5
    function surface(u: number, v: number) {
      const phi = tau * (u - 0.5),
        theta = Math.PI * (v - 0.5)
      const x = Math.cos(phi) * Math.cos(theta),
        y = Math.sin(phi) * Math.cos(theta),
        z = Math.sin(theta)
      const X = x * rx,
        Y = y * ry,
        Z = z * rz
      const wave = noise(X * 0.23, Y * 0.23, Z * 0.23),
        fine = noise(X * 0.55 + 57, Y * 0.55, Z * 0.55)
      let delta = loft * (wave + 0.43 * fine + 0.24 * noise(X * 1.05, Y * 1.05, Z * 1.05))
      let pear = 0,
        depth = 0
      let shade = 0.96 + wave * 0.033 + fine * 0.021
      tint.copy(base)
      if (part === 'head') {
        pear = 0.14
        if (x > 0) {
          const side = Math.abs(Y)
          const eye = patch(side - 15, Z - 1, 7.7, 7.7)
          depth += 1.8 * patch(side - 20, Z + 6, 11, 8) - 1.25 * eye
          const fade = ease(sat((Z + side * 0.76 - 22) / 7))
          tint.lerp(honey, fade * 0.64).lerp(sepia, 0.53 * eye)
          tint.lerp(blush, 0.87 * patch(side - 22, Z + 6.4, 6.1, 3.8))
          shade -= 0.16 * patch(Y, Z + 5.7, 18, 10)
          delta *= 1 - 0.7 * eye
        } else tint.lerp(honey, sat((Z + Math.abs(Y) * 0.76 - 22) / 7) * 0.64)
        shade -= 0.13 * sat((-z - 0.52) * 2)
      } else if (part === 'floppy') {
        pear = 0.28
        depth = 0.6 * Math.cos(Z * 0.38 + y * 1.5)
        delta += 0.66 * noise(X * 0.1 + 3, Y * 0.13, Z * 0.15)
        tint.lerp(honey, 0.22 * sat(-z + 0.3))
      } else if (part === 'belly') {
        pear = 0.16
        shade -= 0.34 * sat(z + 0.2)
      } else if (part === 'arm' || part === 'chest') {
        shade -= 0.3 * sat(z + 0.1)
      } else if (part === 'paw') {
        shade -= 0.2 * sat(-x + 0.25)
      } else if (part === 'snout') {
        depth = 0.6 * patch(Math.abs(Y) - 6, Z + 1, 5, 7)
        shade += 0.13
      }
      shade *= 0.87 + 0.13 * sat(0.7 + 1.5 * z)
      tint.multiplyScalar(shade)
      n.set(x / rx, y / ry, (z + pear * y * y) / rz).normalize()
      p.set(X + depth, Y * (1 - pear * z), Z)
        .addScaledVector(n, delta)
        .applyQuaternion(rot)
        .add(origin)
      n.applyQuaternion(rot)
      uv.set(u * tiling + shift + 0.008 * wave, (v * rz * Math.PI) / 70 + 0.5 * shift + 0.007 * fine)
    }
    const seg =
      part === 'head' ? 128 : part === 'floppy' ? 76 : Math.max(32, Math.ceil((rx + ry) * 1.85))
    const rows = part === 'head' ? 76 : part === 'floppy' ? 60 : Math.max(24, Math.ceil(rz * 2.2))
    const count = (seg + 1) * (rows + 1)
    const pos = new Float32Array(count * 3),
      normals = new Float32Array(count * 3),
      col = new Float32Array(count * 3),
      tex = new Float32Array(count * 2)
    const solid = new T.BufferGeometry(),
      indices: number[] = []
    for (let j = 0, k = 0; j <= rows; j++)
      for (let i = 0; i <= seg; i++, k++) {
        surface(i / seg, j / rows)
        p.toArray(pos, k * 3)
        n.toArray(normals, k * 3)
        tint.toArray(col, k * 3)
        uv.toArray(tex, k * 2)
        if (i < seg && j < rows) {
          const l = k + seg + 1
          indices.push(k, k + 1, l, l, k + 1, l + 1)
        }
      }
    solid.setIndex(indices)
    solid.setAttribute('position', new T.BufferAttribute(pos, 3))
    solid.setAttribute('color', new T.BufferAttribute(col, 3))
    solid.setAttribute('uv', new T.BufferAttribute(tex, 2))
    solid.computeVertexNormals()
    const smooth = solid.getAttribute('normal')
    const a = new T.Vector3()
    for (let i = 0; i < count; i++) {
      a.fromBufferAttribute(smooth, i)
        .lerp(n.fromArray(normals, i * 3), 0.7)
        .normalize()
      smooth.setXYZ(i, a.x, a.y, a.z)
    }
    batch.solid.push(solid)
    // A combed tangent with side-to-side curl and a translucent, tapered tip.
    // Only the outward face is drawn, keeping all strand normals consistent.
    const roots = Math.ceil(
      ((4 * Math.PI * (rx * ry + rx * rz + ry * rz)) / 3) *
        quality *
        (part === 'head' || part === 'floppy' ? 2.7 : 1.3),
    )
    const xyz = new Float32Array(roots * 9),
      normal = new Float32Array(roots * 9),
      rgba = new Float32Array(roots * 12),
      uvs = new Float32Array(roots * 6)
    const tangent = new T.Vector3(),
      across = new T.Vector3(),
      tmp = new T.Vector3()
    for (let i = 0; i < roots; i++) {
      surface(rand(), 0.5 + Math.asin(2 * rand() - 1) / Math.PI)
      const curl = noise(p.x * 0.21, p.y * 0.21, p.z * 0.21)
      tangent.set(0.14 + curl * 0.7, n.y * 0.7 + 0.35 * curl, -0.94)
      tangent
        .addScaledVector(n, -n.dot(tangent))
        .normalize()
        .applyAxisAngle(n, 1.65 * (rand() - 0.5))
      across.crossVectors(tangent, n).normalize()
      const h = length * (0.48 + 0.5 * rand() + 0.22 * curl)
      const width = (0.048 + 0.088 * rand()) / Math.sqrt(quality)
      p.addScaledVector(n, -0.09)
      tmp
        .copy(p)
        .addScaledVector(across, -width)
        .toArray(xyz, 9 * i)
      tmp
        .copy(p)
        .addScaledVector(across, width)
        .toArray(xyz, 9 * i + 3)
      tmp
        .copy(p)
        .addScaledVector(n, h * (0.5 + 0.48 * rand()))
        .addScaledVector(tangent, h)
        .toArray(xyz, 9 * i + 6)
      tint.multiplyScalar(1 + rand() * 0.12)
      for (let j = 0; j < 3; j++) {
        n.toArray(normal, 9 * i + j * 3)
        tint.toArray(rgba, 12 * i + j * 4)
        rgba[12 * i + j * 4 + 3] = j === 2 ? 0.02 : 0.63
        uv.toArray(uvs, 6 * i + j * 2)
      }
    }
    const geom = new T.BufferGeometry()
    for (const [name, buf, sz] of [
      ['position', xyz, 3],
      ['normal', normal, 3],
      ['color', rgba, 4],
      ['uv', uvs, 2],
    ] as const)
      geom.setAttribute(name, new T.BufferAttribute(buf, sz))
    batch.pile.push(geom)
  }
  function finish() {
    for (const [g, batch] of parts) {
      for (const layer of ['solid', 'pile'] as const) {
        const geo = mergeGeometries(batch[layer], false)
        const material = layer === 'solid' ? fabric : nap
        const mesh = add(g, geo, material, [0, 0, 0])
        mesh.name = material.name
        if (layer === 'pile') {
          mesh.castShadow = false
          mesh.raycast = () => {}
        }
        for (const piece of batch[layer]) piece.dispose()
      }
    }
    parts.clear()
  }
  return { coat, finish }
}
