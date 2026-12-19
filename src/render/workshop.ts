import type { ToyMaker } from './reindeer'
import { departureAt } from '../core/delivery'
import { missionArt } from './missions'
import { props } from '../physics/missions'
import * as T from 'three'
import { keySize, turnGoal } from '../physics/clockwork'
import { world, DEG, arena, type Frame, type Vec } from '../core/protocol'
import { isMechanism, type Stage } from '../core/stages'
import {
  basket,
  bell,
  chimney,
  fence,
  gifts,
  obstacles,
  sleigh,
  wagon,
  type Piece,
} from '../physics/workshop'
import { add, box, disposeTree, oval, ring, solid, standard, texture, tube } from './geometry'
import { gold, lacquer, mergeDecor, plane } from './holiday'
const { table, center, goal } = arena
type Update = (frame: Frame, seconds?: number) => void
function paint() {
  return {
    red: lacquer('#b61832'),
    brass: gold(),
    white: standard('#fff6dd', 0.8),
    pine: lacquer('#126050'),
    blue: lacquer('#20395e'),
    creme: solid('#ffe799'),
    mint: solid('#8effdc'),
    dark: standard('#421c1c', 0.42, 0.25),
  }
}
type Paint = ReturnType<typeof paint>
function cylinder(g: T.Group, p: Vec, r: number, h: number, m: T.Material) {
  const mesh = add(g, new T.CylinderGeometry(r, r, h, 48), m, p)
  mesh.rotation.x = Math.PI / 2
  return mesh
}
function piece(g: T.Group, b: Piece, material: T.Material, r = 0.002) {
  return box(g, b.p, b.h.map((n) => n * 2) as Vec, material, r)
}
function stripe(color: string, other: string, repeat: number) {
  const material = standard(color, 0.38, 0.15)
  material.color.set('#fff')
  const tex = texture(512, 128, (c) => {
    c.fillStyle = other
    c.fillRect(0, 0, 512, 128)
    for (let i = -1; i < 5; i++) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(i * 128, 0)
      c.lineTo(i * 128 + 66, 0)
      c.lineTo(i * 128 + 2, 128)
      c.lineTo(i * 128 - 64, 128)
      c.fill()
      c.fillStyle = '#ffdf98'
      c.beginPath()
      c.moveTo(i * 128 + 72, 0)
      c.lineTo(i * 128 + 78, 0)
      c.lineTo(i * 128 + 14, 128)
      c.lineTo(i * 128 + 8, 128)
      c.fill()
    }
  })
  tex.wrapS = T.RepeatWrapping
  tex.repeat.x = repeat
  material.map = tex
  return material
}
function firstBell(g: T.Group, m: Paint): Update {
  const { x, y, z, radius } = bell
  cylinder(g, [x, y, table + 0.014], 0.075, 0.028, m.pine)
  cylinder(g, [x, y, table + 0.032], 0.073, 0.006, m.brass)
  for (const h of [0.005, 0.026]) ring(g, [x, y, table + h], 0.074, 0.002, m.brass)
  cylinder(g, [x, y, table + 0.038], 0.054, 0.012, m.dark)
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    oval(
      g,
      [x + 0.07 * Math.cos(a), y + 0.07 * Math.sin(a), table + 0.035],
      [0.0028, 0.0028, 0.0018],
      m.creme,
      12,
    )
  }
  const cap = new T.Group()
  const centerMat = lacquer('#cd1637')
  cylinder(cap, [0, 0, 0], radius, 0.02, centerMat)
  ring(cap, [0, 0, 0.008], radius - 0.002, 0.003, centerMat)
  ring(cap, [0, 0, 0.01], radius - 0.008, 0.0015, m.brass)
  const face = texture(512, 512, (c) => {
    c.fillStyle = '#fff1bc'
    c.font = '1000 100px Nunito'
    c.textAlign = 'center'
    c.fillText('RING', 256, 287)
    for (const dy of [-106, 106]) c.fillRect(150, 256 + dy, 212, 6)
  })
  const stamp = add(
    cap,
    new T.PlaneGeometry(0.103, 0.103),
    new T.MeshBasicMaterial({ map: face, transparent: true, depthWrite: false }),
    [0, 0, 0.0103],
  )
  stamp.rotation.z = Math.PI / 2
  mergeDecor(g)
  g.add(cap)
  return (f) => {
    cap.position.set(x, y, z + f.mechanism)
    centerMat.color.set(f.chute !== 'outside' ? '#009c72' : '#cd1637')
  }
}
function stripedFence(g: T.Group, m: Paint) {
  const { x, y, width, height } = fence
  const enamel = stripe('#c41832', '#fff3cd', 3)
  piece(g, obstacles('crossing')[0], enamel, 0.004)
  for (const z of [table + 0.004, table + height - 0.004])
    box(g, [x, y, z], [width, 0.022, 0.007], m.brass, 0.002)
  for (let i = 0; i <= 5; i++) {
    const pos = x - width / 2 + 0.013 + ((width - 0.026) * i) / 5
    box(g, [pos, y, table + height / 2], [0.013, 0.023, height + 0.001], m.pine, 0.002)
    box(g, [pos, y, table + height], [0.015, 0.024, 0.003], m.brass, 0.001)
    for (const dir of [-1, 1]) {
      for (let j = 1; j <= 3; j++)
        oval(g, [pos, y + dir * 0.0116, table + (j * height) / 4], [0.0023, 0.001, 0.0023], m.creme, 10)
    }
  }
  mergeDecor(g)
}
function plaque(g: T.Group, p: Vec, label: string, dim: number, color: string) {
  const tex = texture(768, 160, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 768, 160)
    c.strokeStyle = '#ffc97e'
    c.fillStyle = '#ffdf99'
    c.lineWidth = 8
    c.strokeRect(6, 6, 756, 148)
    c.textAlign = 'center'
    c.font = '1000 91px Nunito'
    c.fillText(label, 384, 113, 687)
  })
  plane(g, p, dim, (dim * 160) / 768, new T.MeshBasicMaterial({ map: tex }))
}
function express(g: T.Group, m: Paint): Update {
  const { x, y, z, halfX, halfY, base, rail } = wagon
  for (let i = 0; i < 13; i++)
    box(g, [x, y + (i - 6) * 0.031, table + 0.002], [0.165, 0.011, 0.004], m.dark, 0.001)
  for (const sign of [-1, 1]) {
    box(g, [x + sign * 0.06, y, table + 0.005], [0.007, 0.404, 0.006], m.brass, 0.001)
    box(g, [x + sign * 0.06, y, table + 0.008], [0.003, 0.404, 0.001], m.creme)
  }
  const car = new T.Group()
  for (const b of basket(wagon, true)) piece(car, b, b.name === 'floor' ? m.pine : m.red, 0.0015)
  const top = rail + base
  for (const sign of [-1, 1]) {
    for (const [h, mat] of [
      [0.01, m.brass],
      [top - 0.004, m.brass],
      [top, m.mint],
    ] as const) {
      box(car, [sign * (halfX - 0.0038), 0, h], [0.009, halfY * 2, 0.003], mat, 0.001)
      box(car, [0, sign * (halfY - 0.0038), h], [halfX * 2 - 0.014, 0.009, 0.003], mat, 0.001)
    }
    for (const dy of [-0.055, 0.055]) {
      for (const [r, dx, mat] of [
        [0.018, 0, m.dark],
        [0.014, 0.004, m.brass],
        [0.011, 0.005, m.red],
        [0.004, 0.006, m.brass],
      ] as const) {
        const wheel = add(car, new T.CylinderGeometry(r, r, 0.005, 24), mat, [
          sign * (halfX + dx),
          dy,
          0.002,
        ])
        wheel.rotation.z = Math.PI / 2
      }
    }
    for (let i = 0; i < 5; i++) {
      box(car, [sign * halfX, (i - 2) * 0.038, 0.038], [0.003, 0.006, 0.05], m.brass, 0.001)
      box(car, [sign * halfX, (i - 2) * 0.038, 0.038], [0.004, 0.003, 0.045], m.pine, 0.001)
    }
    for (const dx of [-0.048, 0.048])
      oval(car, [dx, sign * halfY, 0.04], [0.006, 0.002, 0.006], m.creme, 12)
  }
  plaque(car, [halfX + 0.003, 0, 0.041], 'EXPRESS', 0.112, '#122340')
  mergeDecor(car)
  mergeDecor(g)
  g.add(car)
  return (f, seconds = 0) => {
    const p = departureAt(f.stage, seconds, f.mechanism)
    car.position.set(p.x, p.y, z)
    car.rotation.z = p.turn
  }
}
function gift(i: number, m: Paint) {
  const g = new T.Group()
  const [x, y, z] = gifts[i].half
  const paper = texture(256, 256, (c) => {
    c.fillStyle = i === 0 ? '#bb1430' : '#175fa0'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = i === 0 ? '#ffc46499' : '#cff6ff99'
    c.lineWidth = 2
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 5; k++) {
        c.save()
        c.translate(k * 52 + (j % 2 ? 0 : 26), j * 52 + 26)
        c.beginPath()
        for (let s = 0; s < 6; s++) {
          c.rotate(Math.PI / 3)
          c.moveTo(0, 0)
          c.lineTo(0, 12)
          c.moveTo(-4, 8)
          c.lineTo(0, 5)
          c.lineTo(4, 8)
        }
        c.stroke()
        c.restore()
      }
  })
  const wrapping = new T.MeshStandardMaterial({
    map: paper,
    roughness: 0.57,
    bumpMap: paper,
    bumpScale: 0.00009,
  })
  const ribbon = i === 0 ? m.brass : m.white
  box(g, [0, 0, 0], [2 * x, 2 * y, 2 * z], wrapping, 0.002)
  box(g, [0, 0, z - 0.006], [2 * x + 0.001, 2 * y + 0.001, 0.011], wrapping, 0.001)
  box(g, [0, 0, 0], [0.008, 2 * y + 0.0015, 2 * z + 0.0006], ribbon, 0.0007)
  box(g, [0, 0, 0], [2 * x + 0.0015, 0.008, 2 * z + 0.0008], ribbon, 0.0007)
  for (const sign of [-1, 1]) {
    tube(
      g,
      [
        [0, 0, z + 0.002],
        [0, 0.01 * sign, z + 0.01],
        [0, 0.016 * sign, z + 0.006],
        [0, 0.01 * sign, z + 0.002],
        [0, 0, z + 0.002],
      ],
      0.0018,
      ribbon,
    )
    box(g, [sign * 0.009, sign * 0.006, z + 0.0008], [0.021, 0.005, 0.0006], ribbon).rotation.z = 0.59
  }
  oval(g, [0, 0, z + 0.004], [0.005, 0.005, 0.004], ribbon, 12)
  mergeDecor(g)
  return g
}
// The base is level, the enamel dial is tilted, and only the key follows
// the measured spring angle. The six lamps remember the latched release.
function clockwork(parent: T.Group, m: Paint): Update {
  const pedestal = new T.Group(),
    face = new T.Group(),
    handle = new T.Group()
  parent.add(pedestal)
  cylinder(pedestal, [0, 0, 0.011], 0.106, 0.022, m.red)
  for (const z of [0.005, 0.02]) ring(pedestal, [0, 0, z], 0.105, 0.002, m.brass)
  cylinder(pedestal, [0, 0, 0.031], 0.025, 0.024, m.pine)
  ring(pedestal, [0, 0, 0.025], 0.026, 0.003, m.brass)
  mergeDecor(pedestal)
  pedestal.add(face)
  cylinder(face, [0, 0, -0.054], 0.094, 0.024, m.blue)
  for (const z of [-0.064, -0.043]) ring(face, [0, 0, z], 0.093, 0.0028, m.brass)
  cylinder(face, [0, 0, -0.032], 0.017, 0.02, m.brass)
  ring(face, [0, 0, -0.041], 0.055, 0.001, m.brass)
  for (let j = 0; j < 60; j++) {
    const a = (j * Math.PI) / 30
    const tick = box(
      face,
      [Math.cos(a) * 0.082, Math.sin(a) * 0.082, -0.041],
      [j % 5 === 0 ? 0.014 : 0.006, j % 5 === 0 ? 0.0035 : 0.0014, 0.001],
      j % 5 === 0 ? m.creme : m.brass,
    )
    tick.rotation.z = a
  }
  const lights = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 30
    const pt: Vec = [Math.cos(a) * 0.066, Math.sin(a) * 0.066, -0.041]
    ring(face, pt, 0.0033, 0.0007, m.brass)
    const lamp = solid('#883b27')
    oval(face, pt, [0.003, 0.003, 0.002], lamp, 12)
    return lamp
  })
  for (const a of [Math.PI / 6, (Math.PI * 7) / 6]) {
    const goal = box(
      face,
      [Math.cos(a) * 0.081, Math.sin(a) * 0.081, -0.039],
      [0.017, 0.006, 0.002],
      m.mint,
    )
    goal.rotation.z = a
  }
  const lit = solid('#ffbe50')
  ring(face, [0, 0, -0.041], 0.09, 0.0014, lit)
  mergeDecor(face)
  // A double-bow wind-up key with enamel recesses and knurled grip.
  box(handle, [0, 0, 0], keySize, m.brass, 0.006)
  cylinder(handle, [0, 0, -0.021], 0.011, 0.009, m.brass)
  for (const side of [-1, 1]) {
    for (const sign of [-1, 1]) {
      const p: Vec = [side * 0.025, sign * 0.013, 0]
      oval(handle, p, [0.009, 0.0005, 0.01], m.dark, 18)
      ring(handle, p, 0.0105, 0.0016, m.brass).rotation.x = Math.PI / 2
    }
    box(handle, [side * 0.024, 0, 0.019], [0.025, 0.01, 0.001], m.red, 0.00045)
    oval(handle, [side * 0.024, 0, 0.0196], [0.0025, 0.0025, 0.001], m.creme, 12)
  }
  for (let i = -3; i <= 3; i++) {
    box(handle, [i * 0.0028, 0, 0.019], [0.001, 0.017, 0.001], m.dark)
  }
  mergeDecor(handle)
  face.add(handle)
  return (f) => {
    const k = f.winding
    if (!k) return
    pedestal.position.set(...world([k.x, k.y, 0]))
    face.position.z = k.z / 1000
    face.rotation.set(k.roll * DEG, k.pitch * DEG, k.yaw * DEG, 'ZYX')
    handle.rotation.z = f.mechanism
    lit.color.set(f.packed >= turnGoal ? '#80ffcf' : k.gripped ? '#fff6c7' : '#ffbe50')
    lights.forEach((l, i) => l.color.set(f.packed >= (i + 1) * 5 ? '#8fffe1' : '#883b27'))
  }
}
function santa(g: T.Group, m: Paint): Update {
  const { x, y, z, halfX, halfY, rail, base } = sleigh
  for (const b of obstacles('sleigh')) piece(g, b, b.name === 'floor' ? m.pine : m.red)
  for (const sign of [-1, 1]) {
    const dx = sign * (halfX - 0.021)
    tube(
      g,
      [
        [x + dx, y - 0.113, z - 0.009],
        [x + dx, y, z - 0.009],
        [x + dx, y + 0.105, z - 0.009],
        [x + dx, y + 0.13, z + 0.004],
        [x + dx, y + 0.129, z + 0.018],
        [x + dx, y + 0.117, z + 0.015],
      ],
      0.004,
      m.brass,
    )
    for (const sy of [-0.063, 0.063]) box(g, [x + dx, y + sy, z], [0.008, 0.019, 0.019], m.brass, 0.002)
    for (const h of [z + 0.008, z + rail + base - 0.003]) {
      box(g, [x + sign * (halfX - 0.004), y, h], [0.011, halfY * 2, 0.005], m.brass, 0.001)
      box(g, [x, y + sign * (halfY - 0.004), h], [halfX * 2, 0.011, 0.005], m.brass, 0.001)
    }
    for (let i = -4; i <= 4; i++)
      oval(g, [x + sign * halfX, y + i * 0.02, z + 0.018], [0.0017, 0.002, 0.002], m.creme, 10)
    for (const sy of [-0.086, 0.086])
      oval(g, [x + sign * halfX, y + sy, z + 0.043], [0.0035, 0.006, 0.006], m.brass, 14)
    tube(
      g,
      [
        [x + sign * halfX, y - 0.096, z + 0.056],
        [x + sign * (halfX + 0.002), y - 0.078, z + 0.022],
        [x + sign * halfX, y, z + 0.029],
        [x + sign * (halfX + 0.002), y + 0.078, z + 0.022],
        [x + sign * halfX, y + 0.096, z + 0.056],
      ],
      0.0024,
      m.pine,
    )
  }
  plaque(g, [x + halfX + 0.004, y, z + 0.043], 'SANTA  ★  27', 0.129, '#143931')
  mergeDecor(g)
  const boxes = [gift(0, m), gift(1, m)]
  g.add(...boxes)
  return (f) => {
    const q = f.cargo
    if (f.stage === 'wind') {
      boxes.forEach((o, i) => o.position.set(x + (i ? -0.05 : 0.05), y, z + base + gifts[i].half[2]))
      return
    }
    if (!q) return
    boxes.forEach((o, i) => {
      const j = 7 * i
      o.position.fromArray(q, j)
      o.quaternion.set(q[j + 4], q[j + 5], q[j + 6], q[j + 3]).normalize()
    })
  }
}
export function workshop(g: T.Group, stage: Stage, make: ToyMaker): Update {
  disposeTree(g)
  g.clear()
  if (!isMechanism(stage) && stage !== 'launch' && stage !== 'grab' && stage !== 'chimes') {
    const m = paint()
    if (props(stage)) {
      const art = new T.Group()
      const update = missionArt(art, stage, make)
      const bellUpdate = stage === 'star' ? firstBell(g, m) : undefined
      g.add(art)
      return (f, seconds) => {
        update(f, seconds)
        bellUpdate?.(f)
      }
    }
    if (stage === 'sleigh' || stage === 'wind') {
      const wind = stage === 'wind' ? clockwork(g, m) : undefined
      const cradle = new T.Group(),
        carrier = new T.Group()
      const place = santa(cradle, m)
      cradle.position.set(-sleigh.x, -sleigh.y, 0)
      carrier.add(cradle)
      g.add(carrier)
      return (f, seconds = 0) => {
        wind?.(f)
        place(f)
        const p = departureAt(f.stage, seconds)
        carrier.position.set(p.x, p.y, p.lift)
        carrier.rotation.z = p.turn
      }
    }
    if (stage === 'express') return express(g, m)
    if (stage === 'bell') return firstBell(g, m)
    if (stage === 'chimney') chimneyStack(g, m)
    else stripedFence(g, m)
  }
  return () => {}
}
function chimneyStack(g: T.Group, m: Paint) {
  const { height, outer, inner } = chimney
  const brick = [standard('#9d2b28'), standard('#7c1e20'), standard('#b64533'), standard('#95342c')]
  const mortar = standard('#dda988')
  for (const b of obstacles('chimney')) {
    piece(g, b, mortar)
    box(g, [b.p[0], b.p[1], table + height - 0.007], [b.h[0] * 2, b.h[1] * 2, 0.014], m.white, 0.002)
  }
  for (let s = 0; s < 4; s++) {
    const facade = new T.Group()
    g.add(facade)
    facade.position.set(center, goal, table)
    facade.rotation.z = (s * Math.PI) / 2
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < (j % 2 ? 5 : 4); i++) {
        const edge = j % 2 && (i === 0 || i === 4)
        const span = outer / 2
        const start = i * span - (j % 2 ? 0.5 : 0) * span
        const y = -outer + Math.max(0, start) + (edge ? 0.25 : 0.5) * span
        box(
          facade,
          [outer, y, 0.009 + j * 0.017],
          [0.003, span * (edge ? 0.5 : 1) - 0.002, 0.0154],
          brick[(s + j * 3 + i) % 4],
          0.0009,
        )
      }
    box(facade, [outer + 0.001, 0, height - 0.016], [0.004, outer * 2, 0.004], m.brass, 0.001)
    box(facade, [inner + 0.002, 0, height + 0.0002], [0.003, inner * 2, 0.0008], m.mint)
    for (let j = 0; j < 9; j++)
      oval(
        facade,
        [outer - 0.002, (j - 4) * 0.02, height - 0.009],
        [0.004, 0.012, 0.005 + ((j * 7) % 5) * 0.0017],
        m.white,
        12,
      )
  }
  mergeDecor(g)
}
