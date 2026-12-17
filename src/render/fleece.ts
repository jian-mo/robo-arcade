import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { add, random } from './geometry'
import type { Vec } from '../core/protocol'

export type Animal = 'reindeer' | 'bunny' | 'kitten' | 'bear'
type Part = 'head' | 'ear' | 'foot' | 'tine' | 'arm' | 'belly' | 'tail'
type Shape = { color: string; nap: number; loft: number }
const styles: Record<Part, Shape> = {
  head: { color: '#fff6df', nap: 4.75, loft: 0.47 },
  ear: { color: '#e7a463', nap: 3.4, loft: 0.52 },
  foot: { color: '#ffe9c2', nap: 2.4, loft: 0.19 },
  tine: { color: '#925331', nap: 1.48, loft: 0.17 },
  arm: { color: '#f8c17e', nap: 3.15, loft: 0.32 },
  belly: { color: '#ecab64', nap: 3.1, loft: 0.38 },
  tail: { color: '#fff4dc', nap: 3.8, loft: 0.42 },
}
const sole = new T.Color('#88451e')
const bib = new T.Color('#fff5d9')
const tau = Math.PI * 2
const sat = (x: number) => Math.max(0, Math.min(x, 1))
const ease = (t: number) => t * t * (3 - 2 * t)
const patch = (x: number, y: number, a: number, b: number) =>
  Math.exp(-((x / a) ** 2 + (y / b) ** 2) * 1.3)
// Shared between the sculpted surface and the mouth embroidery.
export const faceRadii: Vec = [31.8, 37.4, 28]
const facePear = 0.19
const faceDepth = (side: number, z: number) =>
  1.26 * patch(side - 20, z + 8, 12, 8) -
  1.42 * patch(side - 14.05, z + 5, 4.45, 4.45) +
  2.35 * patch(side, z + 7, 14, 12)
export function stitch(y: number, z: number): Vec {
  const [rx, ry, rz] = faceRadii
  const rawY = y / (1 - (facePear * z) / rz)
  return [
    rx * Math.sqrt(1 - (rawY / ry) ** 2 - (z / rz) ** 2) + faceDepth(Math.abs(rawY), z) + 0.39,
    y,
    z,
  ]
}
const lining = new T.Color('#ffe5b9')
const blush = new T.Color('#ff9986'),
  honey = new T.Color('#eca557'),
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
export function fleece(quality: number, velboa?: T.Texture, animal: Animal = 'reindeer') {
  const fawn = animal === 'reindeer',
    bunny = animal === 'bunny',
    cat = animal === 'kitten'
  const fur = new T.Color(bunny ? '#fffefd' : cat ? '#aaaec0' : '#cb8859')
  const pink = new T.Color('#ffaeab')
  const pads = bunny ? pink : cat ? new T.Color('#ea9b94') : new T.Color('#864a34')
  const fiberScale = fawn ? 1 : bunny ? 1.13 : 1.02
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
      let shade = 1.05 + wave * 0.033 + fine * 0.021
      tint.copy(fawn ? base : fur)
      if (part === 'head') {
        pear = facePear
        if (x > 0) {
          const side = Math.abs(Y)
          const eye = patch(side - 14.05, Z + 5, 4.45, 4.45)
          depth += faceDepth(side, Z)
          const face = ((side - 15.8) / 15.8) ** 2 + ((Z + 7.6) / 21) ** 2
          const crown = ease(sat((face - 0.85) * 3.1)) * ease(sat((Z + 9) / 6))
          if (fawn) tint.lerp(honey, Math.max(crown, ease(sat((0.49 - x) * 5))))
          if (cat) {
            tint.lerp(bib, ease(sat((0.98 - (side / 17) ** 2 - ((Z + 13) / 13) ** 2) * 3.4)))
            tint.lerp(
              sepia,
              0.77 * Math.max(patch(side - 10, Z - 16, 3.7, 11), patch(side, Z - 15, 3.8, 13)),
            )
          } else if (animal === 'bear') {
            tint.lerp(bib, ease(sat((1 - (side / 13) ** 2 - ((Z + 8.2) / 9.3) ** 2) * 4)))
          }
          tint.lerp(sepia, 0.48 * eye)
          tint.lerp(blush, 0.83 * patch(side - 20.3, Z + 10.6, 6.3, 4.5))
          delta *= 1 - 0.85 * Math.max(eye, patch(side, Z + 7, 8, 6))
        } else if (fawn) tint.copy(honey)
        if (fawn && z > 0 && x > 0) {
          const spots = Math.max(patch(Math.abs(Y) - 9, Z - 17, 2.6, 2.36), patch(Y, Z - 18, 3, 3.6))
          tint.lerp(base, ease(sat(spots * 2)))
        }
        shade -= 0.13 * sat((-z - 0.52) * 2)
      } else if (part === 'ear') {
        pear = cat ? 0.52 : bunny ? 0.032 : 0.17
        const inner = ease(sat((x - 0.6) * 5))
        depth = -2.7 * inner
        tint
          .lerp(bunny ? bib : lining, ease(sat((x - 0.39) * 7)))
          .lerp(bunny ? pink : blush, inner * 0.85)
      } else if (part === 'belly') {
        pear = 0.19
        if (x > 0) {
          const panel = (Y / 20.5) ** 2 + ((Z + 3) / 24) ** 2
          tint.lerp(bib, ease(sat((1.14 - panel) * 2.96)))
          shade -= 0.21 * patch(Math.abs(Y) - 19, Z - 6, 8, 13)
        }
        if (fawn && x < 0)
          tint.lerp(
            lining,
            ease(
              sat(
                2 *
                  Math.max(
                    patch(Math.abs(Y) - 16, Z - 5, 3, 3),
                    patch(Math.abs(Y) - 8, Z - 10, 2.4, 2.5),
                    patch(Math.abs(Y) - 12, Z + 2, 2.5, 2.5),
                  ),
              ),
            ),
          )
        shade -= 0.34 * sat(z + 0.2)
      } else if (part === 'arm') {
        shade -= 0.31 * sat(z + 0.14)
        if (fawn) tint.lerp(honey, 0.35 * sat(z + 0.4))
      } else if (part === 'foot') {
        // A continuous fuzzy cuff with an inset split hoof. No intersecting sole mesh.
        const cleft = !fawn ? 0 : patch(Y, Z - 6.15, 1.02, 5.2)
        const pad = ease(sat((x - 0.604 - 0.18 * cleft) * 11))
        depth = x > 0 ? -1.65 * cleft : 0
        if (fawn) tint.lerp(honey, ease(sat((0.19 - x) * 3))).lerp(sole, pad)
        else if (x > 0) {
          const toes = Math.max(patch(Math.abs(Y) - 3.95, Z - 3.2, 2, 2.4), patch(Y, Z - 4.5, 2, 2.5))
          tint.lerp(pads, ease(sat((Math.max(patch(Y, Z + 2, 5.15, 4.6), toes) - 0.28) * 3.9)))
        }
        shade -= 0.75 * cleft * pad + 0.18 * sat(-x + 0.25)
      } else if (part === 'tine') {
        // Stuffed tines have rounded tips and a nearly constant girth.
        depth = 0.18 * wave
      }
      shade *= 0.93 + 0.07 * sat(0.7 + 1.5 * z)
      tint.multiplyScalar(shade)
      n.set(x / rx, y / ry, (z + pear * y * y) / rz).normalize()
      // The plush settles onto a broad, flattened base where it meets the deck.
      let baseZ = Z
      if (part === 'tine') baseZ = rz * (1.48 * z - 0.48 * z * z * z)
      if (part === 'belly') {
        baseZ = Math.max(-24.2, Z)
        n.z -= 2.9 * ease(sat((-Z - 19) / 6))
        n.normalize()
      }
      p.set(X * (part === 'belly' ? 1 - 0.15 * z : 1) + depth, Y * (1 - pear * z), baseZ)
        .addScaledVector(n, delta)
        .applyQuaternion(rot)
        .add(origin)
      n.applyQuaternion(rot)
      uv.set(u * tiling + shift + 0.008 * wave, (v * rz * Math.PI) / 70 + 0.5 * shift + 0.007 * fine)
    }
    const seg = !fawn
      ? part === 'head'
        ? 66
        : part === 'ear'
          ? 40
          : 32
      : part === 'head'
        ? 128
        : part === 'ear'
          ? 76
          : Math.max(32, Math.ceil((rx + ry) * 1.85))
    const rows = !fawn
      ? part === 'head'
        ? 48
        : part === 'ear'
          ? 30
          : 24
      : part === 'head'
        ? 76
        : part === 'ear'
          ? 60
          : Math.max(24, Math.ceil(rz * 2.2))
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
        (part === 'head' || part === 'ear' ? 3.6 : 1.65),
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
      const trim =
        part === 'head'
          ? 1 - 0.91 * Math.max(patch(Math.abs(p.y) - 15, p.z + 5, 4.8, 5), patch(p.y, p.z + 8, 11, 6))
          : part === 'foot' && n.x > 0.5
            ? 0.4
            : 1
      const h = fiberScale * length * trim * (0.48 + 0.5 * rand() + 0.22 * curl)
      const width = (0.056 + 0.093 * rand()) / Math.sqrt(quality)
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
        rgba[12 * i + j * 4 + 3] = j === 2 ? 0.06 : 0.74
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
