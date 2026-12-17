import * as T from 'three'
import type { Frame, Vec } from '../core/protocol'
import type { Stage } from '../core/stages'
import { add, box, oval, ring, solid, standard, texture, tube } from './geometry'
import { gold, lacquer, mergeDecor, plane } from './holiday'
import { lane, tree, trackY, berths, props } from '../physics/missions'
const signs = [-1, 1]
function cylinder(g: T.Group, p: Vec, r: number, h: number, m: T.Material, b = r) {
  const shape = add(g, new T.CylinderGeometry(r, b, h, 40), m, p)
  shape.rotation.x = Math.PI / 2
  return shape
}
function finish() {
  return {
    brass: gold(),
    red: lacquer('#b91434'),
    blue: lacquer('#1d63ad'),
    wood: standard('#8d4727'),
    white: standard('#fff8ea'),
    dark: standard('#132234'),
    light: solid('#fff0ad'),
    green: lacquer('#175e53'),
  }
}
type Paint = ReturnType<typeof finish>
function label(g: T.Group, p: Vec, text: string, color: string, w: number) {
  const tex = texture(256, 256, (c) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(128, 128, 125, 0, 7)
    c.fill()
    c.strokeStyle = '#fce09c'
    c.lineWidth = 8
    c.stroke()
    c.fillStyle = '#fff4c6'
    c.font = '1000 170px Nunito'
    c.textAlign = 'center'
    c.fillText(text, 128, 187)
  })
  const o = add(
    g,
    new T.PlaneGeometry(w, w),
    new T.MeshBasicMaterial({ map: tex, transparent: true }),
    p,
  )
  o.rotation.z = Math.PI / 2
}
function friend(g: T.Group, i: number, m: Paint) {
  const cat = i % 3 === 0,
    bun = i % 3 === 1
  const body = standard(
    (cat ? ['#bb7545', '#8f909f'] : bun ? ['#fff9e9', '#ffefd8'] : ['#bd8257', '#cc9a64'])[i % 2],
    0.96,
  )
  const belly = standard('#fff3e0', 0.93)
  const inner = standard('#ef9995', 0.97)
  const scarf = cat ? m.blue : bun ? m.green : m.red
  oval(g, [0, 0, -0.006], [0.025, 0.028, 0.022], body)
  oval(g, [0.015, 0, -0.007], [0.013, 0.019, 0.017], belly)
  oval(g, [0, 0, 0.026], [0.035, 0.037, 0.033], body)
  if (!bun) oval(g, [0.03, 0, 0.019], [0.008, 0.016, 0.01], belly, 18)
  if (bun) {
    oval(g, [0.035, 0, 0.023], [0.002, 0.003, 0.002], inner, 14)
    oval(g, [0.022, 0.019, 0.002], [0.003, 0.003, 0.003], m.brass, 12)
    for (const s of signs) {
      oval(g, [0.032, s * 0.014, -0.018], [0.003, 0.006, 0.006], inner, 14)
      tube(
        g,
        [
          [0.035, 0, 0.022],
          [0.035, s * 0.002, 0.019],
          [0.034, s * 0.005, 0.02],
        ],
        0.00048,
        m.dark,
      )
    }
  } else oval(g, [0.038, 0, 0.022], [0.003, 0.004, 0.003], m.dark, 16)
  if (!bun)
    for (const s of signs)
      tube(
        g,
        [
          [0.038, 0, 0.021],
          [0.038, s * 0.003, 0.017],
          [0.037, s * 0.006, 0.018],
        ],
        0.00065,
        m.dark,
      )

  if (cat)
    for (const s of [-1, 0, 1])
      oval(
        g,
        [0.027, 0.008 * s, 0.045 - Math.abs(s) * 0.001],
        [0.002, 0.002, 0.006],
        m.dark,
        14,
      ).rotation.y = -0.62
  ring(g, [0, 0, 0.004], 0.025, 0.004, scarf)
  for (const d of signs) {
    oval(g, [0.022, d * 0.014, -0.018], [0.012, 0.011, 0.01], body, 14)
    oval(g, [0.009, d * 0.025, -0.004], [0.011, 0.009, 0.013], body, 14)
    const ear: Vec = [0, 0.024 * d, 0.051]
    if (cat) {
      cylinder(g, ear, 0.002, 0.03, body, 0.014).rotation.x = -d * 0.31
      const tri = cylinder(g, [0.006, 0.025 * d, 0.052], 0.001, 0.019, inner, 0.009)
      tri.rotation.x = -d * 0.31
      for (const z of [0.016, 0.021])
        tube(
          g,
          [
            [0.03, d * 0.017, z],
            [0.029, d * 0.024, z + 0.001],
            [0.026, d * 0.031, z + 0.003],
          ],
          0.00065,
          m.dark,
        )
    } else {
      oval(g, ear, [0.011, 0.013, bun ? 0.026 : 0.014], body, 20).rotation.x = -d * 0.28
      oval(
        g,
        [0.007, ear[1] + d * 0.001, 0.054],
        [0.005, 0.008, bun ? 0.019 : 0.008],
        bun ? inner : belly,
        16,
      ).rotation.x = -d * 0.28
    }
    oval(g, [0.028, 0.021 * d, 0.022], [0.002, 0.005, 0.0025], inner, 14).rotation.z = d * 0.58
    oval(g, [0.032, d * 0.014, 0.024], [0.003, 0.003, 0.0033], m.dark, 16)
    oval(g, [0.0347, d * 0.014 - 0.00074, 0.025], [0.00053, 0.00053, 0.00054], m.light, 10)
  }
}
function bowling(g: T.Group, items: T.Group[], m: Paint) {
  box(g, [0.47, 0.014, 0.108], [0.216, 0.14, 0.016], m.wood, 0.003)
  for (const b of lane) {
    const board = new T.Group()
    const [x, y, z] = b.h
    box(board, [0, 0, 0], [2 * x, 2 * y, 2 * z], m.wood, 0.001)
    for (let k = -6; k <= 6; k++) {
      const tone = standard(k % 2 === 0 ? '#da9850' : '#efb46e', 0.32)
      box(board, [k * 0.0165, 0, z], [0.0164, 2 * y, 0.0006], tone)
    }
    for (const d of signs) box(board, [d * 0.107, 0, z], [0.004, 2 * y, 0.001], m.brass)
    mergeDecor(board)
    board.position.set(...b.p)
    board.rotation.x = b.angle
    g.add(board)
  }
  box(g, [0.47, 0.045, 0.1275], [0.216, 0.005, 0.001], m.brass)
  for (const d of signs) {
    for (let k = 0; k < 3; k++)
      box(
        g,
        [0.47 + d * (0.036 + 0.015 * k), -0.024, 0.1315],
        [0.004, 0.019, 0.001],
        m.green,
      ).rotation.z = d * 0.59
    for (let k = 0; k < 9; k++)
      oval(
        g,
        [0.47 + d * 0.1, k * 0.075 - 0.293, 0.1 + (k < 4 ? 0.033 : 0.025)],
        [0.002, 0.002, 0.001],
        m.dark,
        10,
      )
  }
  const ball = items[0]
  const ice = new T.MeshPhysicalMaterial({
    color: '#54c9e9',
    metalness: 0.32,
    roughness: 0.105,
    clearcoat: 1,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  })
  oval(ball, [0, 0, 0], [0.047, 0.047, 0.047], ice, 48)
  oval(ball, [0, 0, 0], [0.038, 0.038, 0.038], lacquer('#21749e'))
  for (let i = 0; i < 4; i++)
    ring(ball, [0, 0, 0], 0.043, 0.0014, i % 2 ? m.light : m.brass).rotation.x = i * 0.77
  for (let k = 0; k < 38; k++) {
    const a = k * 2.4,
      z = (k / 37 - 0.5) * 0.082,
      r = Math.sqrt(0.043 ** 2 - z * z)
    oval(ball, [r * Math.cos(a), r * Math.sin(a), z], [0.0019, 0.0019, 0.0019], m.white, 8)
  }
  for (const p of items.slice(1)) {
    cylinder(p, [0, 0, -0.033], 0.016, 0.022, m.white, 0.009)
    oval(p, [0, 0, -0.012], [0.019, 0.019, 0.024], m.white)
    cylinder(p, [0, 0, 0.013], 0.009, 0.022, m.white)
    oval(p, [0, 0, 0.031], [0.013, 0.013, 0.013], m.white)
    ring(p, [0, 0, 0.014], 0.01, 0.003, m.red)
    for (const d of signs) oval(p, [0.011, d * 0.005, 0.034], [0.002, 0.002, 0.002], m.dark, 10)
    for (const h of [-0.02, -0.01, 0]) oval(p, [0.018, 0, h], [0.002, 0.002, 0.002], m.dark, 10)
    oval(p, [0.014, 0, 0.029], [0.006, 0.002, 0.002], standard('#ff8121'), 10)
    cylinder(p, [0, 0, 0.044], 0.014, 0.002, m.dark)
    cylinder(p, [0, 0, 0.048], 0.009, 0.008, m.dark)
  }
}
function railway(g: T.Group, items: T.Group[], m: Paint) {
  const y = trackY
  box(g, [0.47, y, 0.105], [0.252, 0.11, 0.01], m.wood, 0.003)
  for (let k = -5; k <= 5; k++) box(g, [0.47 + k * 0.022, y, 0.11], [0.009, 0.1, 0.001], m.dark)
  for (const d of signs) {
    box(g, [0.47, y + d * 0.035, 0.116], [0.244, 0.008, 0.012], m.brass, 0.001)
    box(g, [0.47 + d * 0.111, y, 0.116], [0.01, 0.064, 0.012], m.red, 0.001)
  }
  items.forEach((car, i) => {
    const paint = i === 0 ? m.red : m.blue
    const color = i === 0 ? '#9d1027' : '#145582'
    label(g, [berths[i], y, 0.111], String(i + 1), color, 0.047)
    box(car, [0, 0, 0], [0.084, 0.046, 0.048], paint, 0.004)
    box(car, [0, 0, -0.019], [0.084, 0.047, 0.007], m.dark, 0.001)
    box(car, [-0.017, 0, 0.026], [0.044, 0.047, 0.01], m.dark, 0.002)
    label(car, [-0.017, 0, 0.0312], String(i + 1), color, 0.032)
    cylinder(car, [0.027, 0, 0.03], 0.009, 0.013, m.dark, 0.006)
    ring(car, [0.027, 0, 0.036], 0.009, 0.0016, m.brass)
    for (const d of signs) {
      for (const dx of [-0.029, -0.009]) {
        box(car, [dx, 0.023 * d, 0.011], [0.014, 0.001, 0.017], m.brass, 0.0004)
        box(car, [dx, 0.024 * d, 0.011], [0.011, 0.001, 0.014], m.light, 0.0004)
      }
      for (const dx of [-0.026, 0.025]) {
        oval(car, [dx, 0.023 * d, -0.016], [0.01, 0.003, 0.01], m.dark, 18)
        oval(car, [dx, 0.026 * d, -0.016], [0.006, 0.001, 0.006], m.brass, 16)
      }
      oval(car, [0.042, d * 0.012, 0], [0.002, 0.005, 0.005], m.light, 16)
    }
    plane(car, [0.0425, 0, 0.012], 0.022, 0.004, m.brass)
  })
}
function north(g: T.Group, star: T.Group, m: Paint) {
  const [x, y, z] = tree,
    lamps = solid('#795830')
  cylinder(g, [x, y, 0.12], 0.051, 0.04, m.red, 0.042)
  ring(g, [x, y, 0.138], 0.05, 0.003, m.brass)
  for (let i = 0; i < 3; i++) {
    const r = [0.082, 0.063, 0.043][i],
      h = 0.138 + i * 0.033
    cylinder(g, [x, y, h + 0.022], r * 0.56, 0.044, i === 1 ? lacquer('#0f6d54') : m.green, r)
    for (let k = 0; k < 22; k++) {
      const a = (k * 2 * Math.PI) / 22 + i * 0.6
      const p: Vec = [x + r * 0.91 * Math.cos(a), y + r * 0.91 * Math.sin(a), h + 0.006]
      oval(g, p, [r * 0.12, r * 0.12, 0.009], m.green, 12)
      if (k % 2 === 0)
        oval(
          g,
          [x + r * Math.cos(a), y + r * Math.sin(a), h + 0.007],
          [0.005, 0.005, 0.005],
          k % 4 ? lamps : m.red,
          12,
        )
    }
    ring(g, [x, y, h + 0.018], r * 0.84, 0.0016, m.brass)
  }
  cylinder(g, [x, y, z - 0.006], 0.035, 0.012, m.brass)
  cylinder(g, [x, y, z + 0.014], 0.006, 0.028, m.light)
  const starShape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (Math.PI * i) / 5,
      r = i % 2 ? 0.024 : 0.039
    const v = [r * Math.cos(a), r * Math.sin(a)] as [number, number]
    if (!i) starShape.moveTo(...v)
    else starShape.lineTo(...v)
  }
  starShape.closePath()
  const hole = new T.Path()
  hole.absarc(0, 0, 0.015, 0, Math.PI * 2, true)
  starShape.holes.push(hole)
  add(
    star,
    new T.ExtrudeGeometry(starShape, {
      depth: 0.006,
      bevelThickness: 0.001,
      bevelSize: 0.0008,
      bevelSegments: 3,
    }),
    lacquer('#ffc21b'),
    [0, 0, 0.011],
  )
  const tubeShape = new T.Shape()
  tubeShape.absarc(0, 0, 0.029, 0, Math.PI * 2, false)
  tubeShape.holes.push(hole)
  add(
    star,
    new T.ExtrudeGeometry(tubeShape, { depth: 0.028, bevelEnabled: false }),
    m.brass,
    [0, 0, -0.017],
  )
  for (const h of [-0.014, 0.008]) ring(star, [0, 0, h], 0.029, 0.0015, m.red)
  ring(star, [0, 0, 0.018], 0.016, 0.0014, m.light)
  return (frame: Frame) => lamps.color.set(frame.packed > 0 ? '#fff5a1' : '#9e6937')
}
export function missionArt(g: T.Group, stage: Stage) {
  const items = Array.from({ length: props(stage) }, () => new T.Group())
  const m = finish()
  if (stage === 'bowling') bowling(g, items, m)
  if (stage === 'search') items.forEach((o, i) => friend(o, i, m))
  if (stage === 'train') railway(g, items, m)
  const lights = stage === 'star' ? north(g, items[0], m) : undefined
  mergeDecor(g)
  for (const item of items) {
    mergeDecor(item)
    g.add(item)
  }
  return (f: Frame) => {
    if (!f.cargo) return
    const q = f.cargo
    items.forEach((o, i) => {
      const j = i * 7
      o.position.fromArray(q, j)
      o.quaternion.set(q[j + 4], q[j + 5], q[j + 6], q[j + 3]).normalize()
    })
    lights?.(f)
  }
}
