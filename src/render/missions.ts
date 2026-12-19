import { rabbit } from '../physics/stuffing'
import { walnut } from './finishes'
import type { ToyMaker } from './reindeer'
import { departureAt } from '../core/delivery'
import * as T from 'three'
import type { Frame, Vec } from '../core/protocol'
import type { Stage } from '../core/stages'
import { add, box, oval, ring, solid, standard, texture, tube, random } from './geometry'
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
    wood: walnut(),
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
// Each of the eleven bodies has its own pose. Share the three toys' mesh
// buffers and materials, including the fleece, until this scene is unloaded.
function toyPile(items: T.Group[], make: ToyMaker) {
  const toys = [make('kitten'), make('bunny'), make('bear')]
  items.forEach((slot, i) => {
    const model = toys[i % 3]
    const plush = i < 3 ? model : model.clone()
    plush.traverse((node) => {
      if (node instanceof T.Mesh && node.material.transparent) node.raycast = () => {}
    })
    slot.add(plush)
  })
}
function maple() {
  const roll = random(24)
  const map = texture(512, 512, (c) => {
    for (let j = 0; j < 13; j++) {
      const x = (j * 512) / 13
      c.fillStyle = ['#dab278', '#db9f61', '#edbb7a', '#e8b476'][Math.floor(roll() * 4)]
      c.fillRect(x, 0, 41, 512)
      c.fillStyle = '#80492388'
      c.fillRect(x, 0, 1, 512)
      c.fillRect(x, 50 + 400 * roll(), 39, 1)
      for (let k = 0; k < 100; k++) {
        const a = x + roll() * 39,
          y = roll() * 600 - 100
        c.strokeStyle = k % 3 ? '#66310c23' : '#fff6d43b'
        c.lineWidth = 0.35 + roll()
        c.beginPath()
        c.moveTo(a, y)
        c.bezierCurveTo(a + 4 * roll(), y + 61, a - 5 * roll(), y + 104, a, y + 157)
        c.stroke()
      }
    }
  })
  return new T.MeshPhysicalMaterial({
    map,
    roughness: 0.44,
    clearcoat: 0.26,
    clearcoatRoughness: 0.37,
    bumpMap: map,
    bumpScale: 0.00018,
  })
}
function bowling(g: T.Group, items: T.Group[], m: Paint) {
  box(g, [0.47, 0.014, 0.108], [0.216, 0.14, 0.016], m.wood, 0.003)
  const boards = maple()
  for (const b of lane) {
    const board = new T.Group()
    const [x, y, z] = b.h
    box(board, [0, 0, 0], [2 * x, 2 * y, 2 * z], m.wood, 0.001)
    box(board, [0, 0, z], [0.2145, 2 * y, 0.0006], boards)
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
  const carrot = standard('#f87818')
  for (const p of items.slice(1)) {
    cylinder(p, [0, 0, -0.033], 0.016, 0.022, m.white, 0.009)
    oval(p, [0, 0, -0.012], [0.019, 0.019, 0.024], m.white)
    cylinder(p, [0, 0, 0.013], 0.009, 0.022, m.white)
    oval(p, [0, 0, 0.031], [0.013, 0.013, 0.013], m.white)
    ring(p, [0, 0, 0.014], 0.01, 0.003, m.red)
    for (const d of signs) oval(p, [0.011, d * 0.005, 0.034], [0.002, 0.002, 0.002], m.dark, 10)
    for (const h of [-0.02, -0.01, 0]) oval(p, [0.018, 0, h], [0.002, 0.002, 0.002], m.dark, 10)
    const nose = cylinder(p, [0.0165, 0, 0.029], 0.0006, 0.01, carrot, 0.0027)
    nose.rotation.set(0, 0, -Math.PI / 2)
    tube(
      p,
      [
        [0.009, 0.006, 0.014],
        [0.011, 0.009, 0.009],
        [0.013, 0.012, -0.002],
      ],
      0.003,
      m.red,
    )
    oval(p, [0.013, 0.012, -0.001], [0.0032, 0.0032, 0.001], m.white, 12)
    ring(p, [0, 0, 0.0465], 0.009, 0.0014, m.red)
    ring(p, [0, 0, 0.045], 0.01, 0.00055, m.brass)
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
    // Enamel boiler plate and window trim, all batched with the existing paint.
    for (const [x, r, mat] of [
      [0.042, 0.015, m.brass],
      [0.0427, 0.013, m.dark],
      [0.0434, 0.006, m.brass],
      [0.044, 0.004, m.light],
    ] as const) {
      cylinder(car, [x, 0, 0.005], r, 0.0016, mat).rotation.set(0, 0, -Math.PI / 2)
    }
    for (const d of signs) {
      box(car, [0, d * 0.0231, -0.004], [0.079, 0.0007, 0.0016], m.brass)
      tube(
        car,
        [
          [-0.026, d * 0.027, -0.016],
          [0, d * 0.027, -0.015],
          [0.025, d * 0.027, -0.016],
        ],
        0.0014,
        m.brass,
      )
      for (const dx of [-0.026, 0.025])
        oval(car, [dx, d * 0.028, -0.016], [0.0026, 0.0012, 0.0026], paint, 12)
      for (const dx of [-0.029, -0.009]) {
        box(car, [dx, 0.023 * d, 0.011], [0.014, 0.001, 0.017], m.brass, 0.0004)
        box(car, [dx, 0.024 * d, 0.011], [0.011, 0.001, 0.014], m.light, 0.0004)
      }
      for (const dx of [-0.026, 0.025]) {
        oval(car, [dx, 0.023 * d, -0.016], [0.01, 0.003, 0.01], m.dark, 18)
        oval(car, [dx, 0.026 * d, -0.016], [0.006, 0.001, 0.006], m.brass, 16)
      }
      oval(car, [0.042, d * 0.015, -0.012], [0.002, 0.003, 0.003], m.brass, 16)
    }
    plane(car, [0.0425, 0, -0.012], 0.022, 0.002, m.brass)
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
export function missionArt(g: T.Group, stage: Stage, make: ToyMaker) {
  const items = Array.from({ length: props(stage) }, () => new T.Group())
  const m = finish()
  if (stage === 'bowling') bowling(g, items, m)
  if (stage === 'search') toyPile(items, make)
  if (stage === 'train') railway(g, items, m)
  const lights = stage === 'star' ? north(g, items[0], m) : undefined
  mergeDecor(g)
  for (const item of items) {
    if (stage !== 'search') mergeDecor(item)
    g.add(item)
  }
  return (f: Frame, seconds = 0) => {
    if (!f.cargo) return
    const q = f.cargo
    items.forEach((o, i) => {
      if (stage === 'search' && rabbit(i)) {
        const k = 4 + Math.floor(i / 3) * 2
        const a = T.MathUtils.clamp(f.squeeze?.[k] ?? 0, 0, 0.008),
          b = T.MathUtils.clamp(f.squeeze?.[k + 1] ?? 0, 0, 0.008)
        const p = (a + b) / 0.074
        o.scale.set(1 + 0.22 * p, 1 - p, 1 + 0.16 * p)
        o.children[0].position.set(0, (b - a) * 0.5, 0.004 * p)
      }
      const j = i * 7
      o.position.fromArray(q, j)
      if (stage === 'train') o.position.x -= departureAt(stage, seconds).travel
      o.quaternion.set(q[j + 4], q[j + 5], q[j + 6], q[j + 3]).normalize()
    })
    lights?.(f)
  }
}
