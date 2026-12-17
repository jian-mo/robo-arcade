import * as T from 'three'
import { random, texture, add } from './geometry'
import type { Vec } from '../core/protocol'

// A cut through wavy growth rings. Broad bands, pores and end fibres share
// a direction so the glancing specular highlights follow the figure.
let figure: T.Texture | undefined
export function walnut() {
  const rand = random(2452)
  const map =
    figure?.clone() ??
    texture(512, 512, (c) => {
      const im = c.createImageData(512, 512)
      for (let y = 0; y < 512; y++) {
        const v = y / 512
        for (let x = 0; x < 512; x++) {
          const u = x / 512
          const knot = Math.hypot((u - 0.65) * 0.29, (v - 0.48) * 1.3)
          const ring =
            v * 21 +
            Math.sin(5 * u + v * 13) * 0.3 +
            Math.sin(3 * u - v * 5) * 0.75 -
            1.5 * Math.exp(-knot * 13)
          const line = Math.sin(ring * 6.28)
          const pore = rand()
          const light =
            1 +
            0.1 * line +
            0.07 * Math.sin(37 * ring + 0.8 * Math.sin(u * 24)) +
            0.12 * Math.sin(4 * ring) -
            0.12 * Math.pow(0.5 + 0.5 * line, 8) +
            0.19 * (pore - 0.52) -
            0.22 * Number(pore < 0.035)
          const i = (x + y * 512) * 4
          im.data[i] = 103 * light
          im.data[i + 1] = 53 * light ** 1.45
          im.data[i + 2] = 32 * light ** 1.65
          im.data[i + 3] = 255
        }
      }
      c.putImageData(im, 0, 0)
    })
  figure ??= map
  map.wrapS = map.wrapT = T.RepeatWrapping
  return new T.MeshPhysicalMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.00038,
    roughness: 0.44,
    clearcoat: 0.16,
    clearcoatRoughness: 0.29,
  })
}

export function grain() {
  if (!figure) walnut().dispose()
  return figure!.image as HTMLCanvasElement
}

// Small static props beyond the shadow frustum need a contact penumbra.
// Project onto the shelf alone. Keep it out of the picking hierarchy.
export function shelfShade(parent: T.Group, p: Vec, w: number, d: number, angle: number) {
  const map = texture(128, 128, (c) => {
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#130704f7')
    gradient.addColorStop(0.59, '#1a0705c5')
    gradient.addColorStop(0.79, '#27130b55')
    gradient.addColorStop(1, '#26130b00')
    c.fillStyle = gradient
    c.fillRect(0, 0, 128, 128)
  })
  const m = add(
    parent,
    new T.PlaneGeometry(d * 1.52, w * 1.55),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    p,
  )
  m.rotation.z = angle
  m.raycast = () => {}
}

// Satin ribbon with a real fold and a woven metallic selvedge.
export function bow(group: T.Group, ribbon: T.Material, gold: T.Material, z: number, w: number) {
  for (const s of [-1, 1]) {
    const loop = new T.CubicBezierCurve3(
      new T.Vector3(0, 0, z),
      new T.Vector3(-0.016, s * w * 0.44, z + w * 0.49),
      new T.Vector3(0.026, s * w * 0.58, z + w * 0.014),
      new T.Vector3(0.003, 0, z - 0.001),
    )
    const strip = new T.PlaneGeometry(1, 1, 2, 28)
    const a = strip.attributes.position
    const edges: T.Vector3[][] = [[], []]
    for (let j = 0; j <= 28; j++) {
      const t = j / 28,
        center = loop.getPoint(t)
      for (let k = -1; k <= 1; k++) {
        const p = center.clone()
        p.x += k * w * (0.055 + 0.05 * Math.sin(t * Math.PI))
        p.z += k * 0.006 * Math.sin(7 * t) + 0.0016 * (1 - k * k)
        a.setXYZ(j * 3 + k + 1, p.x, p.y, p.z)
        if (k) edges[(k + 1) / 2].push(p)
      }
    }
    strip.computeVertexNormals()
    ribbon.side = T.DoubleSide
    add(group, strip, ribbon, [0, 0, 0])
    for (const edge of edges)
      add(group, new T.TubeGeometry(new T.CatmullRomCurve3(edge), 24, 0.00078, 5), gold, [0, 0, 0])
  }
}

export function wrapping() {
  const rand = random(4613)
  const map = texture(256, 256, (c) => {
    const shade = c.createLinearGradient(0, 0, 90, 256)
    shade.addColorStop(0, '#ad631c')
    shade.addColorStop(0.12, '#efbd69')
    shade.addColorStop(0.68, '#d39642')
    shade.addColorStop(1, '#874119')
    c.fillStyle = shade
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 10000; i++) {
      c.fillStyle = rand() > 0.5 ? '#ffefae35' : '#80270f27'
      c.fillRect(rand() * 256, rand() * 256, 1, 1)
    }
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        c.save()
        c.translate(8 + i * 32 + (j % 2) * 16, 16 + j * 32)
        c.fillStyle = '#fff9bdc5'
        for (let r = 0; r < 4; r++) {
          c.rotate(Math.PI / 2)
          c.beginPath()
          c.moveTo(-1.7, 0)
          c.lineTo(0, -6)
          c.lineTo(1.7, 0)
          c.fill()
        }
        c.restore()
      }
  })
  return new T.MeshPhysicalMaterial({
    map,
    roughness: 0.43,
    metalness: 0.38,
    bumpMap: map,
    bumpScale: 0.0001,
  })
}
