import * as T from 'three'
import { DEG, type Frame, type Vec } from '../core/protocol'
import type { Finish, Kit, Part, Shape } from '../physics/kit'
import { tube, add, box, oval, ring, solid, standard, disposeTree } from './geometry'
import { gold, lacquer, mergeDecor } from './holiday'
import { walnut } from './finishes'
import { stuffedFriend } from './reindeer'
import { quiet, stampKey } from '../core/presentation'

const mm = (v: Vec) => v.map((n) => n * 0.001) as Vec
const zero: Vec = [0, 0, 0]
function paints(fabric: T.Texture) {
  const cloth = (color: string) =>
    new T.MeshPhysicalMaterial({
      color,
      roughness: 0.93,
      sheen: 0.55,
      sheenColor: '#fce5cb',
      map: fabric,
      bumpMap: fabric,
      bumpScale: 0.00036,
    })
  const maple = walnut()
  maple.color.setRGB(2.5, 3.7, 4.1)
  return {
    walnut: walnut(),
    maple,
    brass: gold(),
    pine: lacquer('#155443'),
    cherry: lacquer('#b21f33'),
    snow: standard('#fff5dd', 0.83),
    velvet: cloth('#b82637'),
    fleece: cloth('#fff4df'),
    ice: new T.MeshPhysicalMaterial({ color: '#9bbbc6', roughness: 0.36, clearcoat: 0.54 }),
    steel: standard('#536979', 0.26, 0.66),
    rubber: standard('#182528', 0.75),
    glass: new T.MeshPhysicalMaterial({
      color: '#c3e6ef',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      roughness: 0.12,
      metalness: 0.18,
      side: T.DoubleSide,
    }),
  } satisfies Record<Finish, T.Material>
}
type Paint = ReturnType<typeof paints>
function form(g: T.Group, s: Shape, m: Paint) {
  const p = mm(s.at),
    d = mm(s.size),
    mat = m[s.finish]
  const o =
    s.kind === 'box'
      ? box(g, p, d, mat, Math.min(0.004, Math.min(...d) * 0.19))
      : s.kind === 'cylinder'
        ? add(g, new T.CylinderGeometry(d[0] / 2, d[0] / 2, d[2], 48).rotateX(Math.PI / 2), mat, p)
        : oval(g, p, d.map((x) => x / 2) as Vec, mat)
  if (s.rot) o.rotation.set(s.rot[0] * DEG, s.rot[1] * DEG, s.rot[2] * DEG)
  if (s.finish === 'glass') {
    o.castShadow = o.receiveShadow = false
    const edges = new T.LineSegments(
      new T.EdgesGeometry(o.geometry, 12),
      new T.LineBasicMaterial({ color: '#fff1c6', transparent: true, opacity: 0.52 }),
    )
    o.add(edges)
  }
}
function penguin(g: T.Group, m: Paint) {
  const ink = m.fleece.clone()
  ink.color.set('#202f42')
  const orange = lacquer('#ee9035'),
    eyes = standard('#17111b', 0.12)
  oval(g, [0, 0, 0.02], [0.029, 0.023, 0.03], ink)
  oval(g, [0, -0.013, 0.019], [0.022, 0.013, 0.025], m.fleece)
  oval(g, [0, 0, 0.052], [0.032, 0.027, 0.027], ink)
  for (const s of [-1, 1]) {
    oval(g, [s * 0.01, -0.015, 0.048], [0.016, 0.013, 0.018], m.fleece)
    oval(g, [s * 0.012, -0.028, 0.05], [0.003, 0.002, 0.0035], eyes)
    oval(g, [s * 0.012 - 0.0008, -0.0297, 0.051], [0.0007, 0.0006, 0.0007], m.snow)
    oval(g, [s * 0.029, -0.002, 0.021], [0.007, 0.01, 0.019], ink).rotation.y = -s * 0.42
    oval(g, [s * 0.014, -0.012, -0.002], [0.012, 0.017, 0.006], orange)
  }
  oval(g, [0, -0.028, 0.044], [0.0065, 0.008, 0.0034], orange)
  ring(g, [0, 0, 0.031], 0.026, 0.005, m.velvet).scale.y = 0.9
  oval(g, [0.012, -0.025, 0.019], [0.006, 0.004, 0.015], m.velvet).rotation.y = -0.3
  oval(g, [0, 0, 0.075], [0.024, 0.021, 0.012], m.velvet)
  ring(g, [0, 0, 0.073], 0.023, 0.003, m.fleece)
  oval(g, [0.009, 0, 0.088], [0.007, 0.007, 0.007], m.fleece)
}
function friend(g: T.Group, id: string, m: Paint, knit: T.Texture) {
  if (id === 'penguin') {
    penguin(g, m)
    return
  }
  const toy = stuffedFriend(
    id as Parameters<typeof stuffedFriend>[0],
    0.38,
    m.fleece.map!.clone(),
    knit.clone(),
  )
  toy.rotation.z = -Math.PI / 2
  g.add(toy)
}
function dial(g: T.Group, m: Paint) {
  const plate = new T.Group()
  plate.rotation.x = 1.04
  g.add(plate)
  form(plate, { kind: 'cylinder', finish: 'brass', grams: 1, size: [100, 100, 12], at: zero }, m)
  form(plate, { kind: 'cylinder', finish: 'snow', grams: 1, size: [91, 91, 2], at: [0, 0, 6] }, m)
  ring(plate, [0, 0, 0.007], 0.046, 0.001, m.brass)
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.128
    box(
      plate,
      [0.037 * Math.sin(a), 0.037 * Math.cos(a), 0.0075],
      [0.0015, i % 5 ? 0.004 : 0.01, 0.001],
      Math.abs(i) < 3 ? m.pine : m.walnut,
    ).rotation.z = -a
  }
  const needle = new T.Group()
  mergeDecor(plate)
  plate.add(needle)
  box(needle, [0, 0.017, 0.009], [0.003, 0.046, 0.002], m.cherry, 0.001)
  oval(needle, [0, 0, 0.011], [0.005, 0.005, 0.003], m.brass)
  return needle
}
export function fixtureView(
  parent: T.Group,
  fabric: T.Texture,
  knit: T.Texture,
  design: (frame: Frame) => Kit,
) {
  let last = '',
    parts: T.Group[] = [],
    hand: T.Group | undefined
  return (f: Frame) => {
    const state = f.rig
    parent.visible = !!state
    if (!state) return
    const key = f.stage + state.seed
    if (key !== last) {
      disposeTree(parent)
      parent.clear()
      hand = undefined
      const m = paints(fabric.clone())
      parts = design(f).parts.map((p) => {
        const g = new T.Group()
        g.name = p.id
        parent.add(g)
        for (const shape of p.shapes) if (!shape.hidden) form(g, shape, m)
        if (p.art === 'dial') hand = dial(g, m)
        else {
          if (p.art && ['bear', 'reindeer', 'bunny', 'penguin', 'kitten'].includes(p.art))
            friend(g, p.art, m, knit)
          decorate(g, p, m)
          mergeDecor(g)
        }
        return g
      })
      last = key
    }
    parts.forEach((g, i) => {
      const a = state.poses,
        j = i * 7
      g.position.fromArray(a, j)
      g.quaternion.set(a[j + 4], a[j + 5], a[j + 6], a[j + 3]).normalize()
    })
    if (hand) hand.rotation.z = -1.28 * Math.max(-1, Math.min(1, state.needle ?? 0))
  }
}
function decorate(g: T.Group, p: Part, m: Paint) {
  // Decorative inlays have no colliders. The work surfaces above use actual solver extents.
  const trim = (x: number, y: number, z: number, w: number, h: number, c = m.brass) =>
    box(g, [x, y, z], [w, 0.002, h], c, 0.0008)
  const turn = (x: number, y: number, z: number, r: number, c: T.Material) => {
    const o = ring(g, [x, y, z], r, 0.0018, c)
    o.rotation.x = Math.PI / 2
  }
  const lights = solid('#ffdb80')
  if (p.art === 'basket') {
    for (const x of [-0.052, 0.052]) {
      trim(x, -0.062, -0.055, 0.006, 0.113)
      for (const z of [-0.105, -0.025]) oval(g, [x, -0.064, z], [0.0025, 0.0015, 0.0025], m.brass)
    }
    for (let j = -3; j <= 3; j++)
      box(g, [0.016 * j, 0, 0.004], [0.014, 0.119, 0.001], j % 2 ? m.maple : m.walnut)
    turn(0, -0.018, 0.026, 0.014, m.walnut)
  }
  if (p.art === 'tray') {
    box(g, [0, 0, 0.008], [0.151, 0.152, 0.002], m.cherry, 0.001)
    ring(g, [0, 0, 0.01], 0.063, 0.0015, m.brass)
  }
  if (p.art === 'window') {
    for (const s of [-1, 1]) {
      box(g, [0, s * 0.253, 0.138], [0.017, 0.012, 0.276], m.walnut, 0.003)
      box(g, [0, s * 0.054, 0.051], [0.014, 0.004, 0.102], m.brass)
    }
    box(g, [0, 0, 0.277], [0.012, 0.519, 0.007], m.brass)
  }
  if (p.art === 'ram') {
    for (const h of [0.029, 0.067]) box(g, [0, 0, h], [0.026, 0.039, 0.003], m.brass, 0.001)
  }
  if (p.art === 'post') {
    const w = p.shapes[0].size[0] * 0.001,
      h = p.shapes[0].size[1] * 0.0005
    for (const z of [-0.039, 0.039]) box(g, [0, 0, z], [w + 0.001, h * 2 + 0.001, 0.009], m.pine)
  }
  if (p.art === 'fort') {
    trim(0, -0.064, 0, 0.162, 0.003)
    for (const y of [-0.043, 0, 0.043]) {
      oval(g, [0, y, 0.056], [0.016, 0.016, 0.016], m.snow)
      for (const s of [-1, 1]) oval(g, [s * 0.006, y - 0.014, 0.059], [0.002, 0.002, 0.002], m.rubber)
      oval(g, [0, y - 0.016, 0.054], [0.002, 0.006, 0.002], m.maple)
      ring(g, [0, y, 0.045], 0.014, 0.003, m.cherry)
      oval(g, [0, y, 0.07], [0.016, 0.016, 0.008], m.pine)
      oval(g, [0, y, 0.08], [0.005, 0.005, 0.005], m.snow)
    }
  }
  if (p.art === 'snowfield') {
    for (const s of [-1, 1]) box(g, [0, 0.114 * s, 0], [0.745, 0.004, 0.011], m.brass)
  }
  if (p.art === 'banks') {
    box(g, [0, 0, 0.001], [0.169, 0.14, 0.002], m.ice)
    for (const s of [-1, 1]) {
      trim(s * 0.225, -0.064, 0.049, 0.276, 0.004)
      for (let j = 0; j < 6; j++)
        box(g, [s * (0.11 + 0.044 * j), -0.064, 0.023], [0.032, 0.003, 0.038], m.maple, 0.002)
    }
  }
  if (p.art === 'gate') {
    box(g, [0, 0, 0.035], [0.027, 0.089, 0.002], m.brass, 0.001)
    ring(g, [0, 0, 0.036], 0.01, 0.001, m.cherry)
  }
  if (p.art === 'deck') {
    for (let j = -3; j <= 3; j++) box(g, [0.032 * j, 0, 0.0081], [0.001, 0.057, 0.0005], m.walnut)
    for (const s of [-1, 1])
      for (const b of [-1, 1]) oval(g, [0.1 * s, b * 0.021, 0.008], [0.003, 0.003, 0.001], m.brass, 12)
  }
  if (p.art === 'sleigh') {
    for (const s of [-1, 1])
      tube(
        g,
        [
          [-0.033, s * 0.024, -0.009],
          [0.032, s * 0.024, -0.009],
          [0.043, s * 0.024, 0.005],
        ],
        0.002,
        m.brass,
      )
    box(g, [0, 0, 0.024], [0.01, 0.041, 0.023], m.brass)
  }
  if (p.art === 'train' || p.art === 'coach') {
    for (const x of p.art === 'train' ? [-0.068, 0.068] : [0]) {
      const y = p.art === 'train' ? -0.056 : -0.048
      trim(x, y, 0.029, 0.119, 0.003)
      for (const s of [-1, 1]) {
        oval(g, [x + 0.035 * s, y, -0.002], [0.012, 0.005, 0.012], m.walnut)
        turn(x + 0.035 * s, y - 0.005, -0.002, 0.009, m.brass)
      }
    }
  }
  if (p.art === 'station') {
    for (const s of [-1, 1]) box(g, [0, s * 0.044, 0.004], [0.84, 0.005, 0.005], m.brass)
    for (let i = -12; i <= 12; i++) box(g, [i * 0.033, 0, 0.001], [0.011, 0.11, 0.002], m.walnut)
    trim(-0.273, -0.08, 0.135, 0.26, 0.006)
    for (let i = 0; i < 12; i++)
      oval(g, [-0.392 + i * 0.021, -0.081, 0.15], [0.003, 0.003, 0.003], lights)
    for (const s of [-1, 1]) {
      box(g, [0.202, 0.074 * s, 0.084], [0.015, 0.015, 0.15], m.cherry)
      oval(g, [0.202, 0.074 * s, 0.178], [0.011, 0.011, 0.012], m.brass)
    }
    for (let i = 0; i < 7; i++) oval(g, [0.217, (i - 3) * 0.022, 0.166], [0.004, 0.004, 0.004], lights)
  }
  if (p.art === 'plinth') {
    const r = 0.0005 * p.shapes[0].size[0]
    for (const z of [-0.012, 0.012]) ring(g, [0, 0, z], r, 0.002, m.brass)
    for (let i = 0; i < 22; i++)
      oval(g, [r * Math.cos(i * 0.29), r * Math.sin(i * 0.29), 0], [0.002, 0.002, 0.002], m.brass)
    if (p.id === 'carousel') {
      oval(g, [0, 0, 0.039], [0.099, 0.099, 0.135], m.glass).castShadow = false
      oval(g, [0, 0, 0.175], [0.011, 0.011, 0.014], m.brass)
    }
  }
  if (p.art === 'bezel') {
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      box(
        g,
        [0.081 * Math.cos(a), 0.081 * Math.sin(a), -0.003],
        [0.008, 0.003, 0.002],
        i % 3 ? m.walnut : m.cherry,
      ).rotation.z = a
    }
    ring(g, [0, 0, -0.004], 0.075, 0.002, m.brass)
  }
  if (p.art === 'key') {
    for (const s of [-1, 1]) ring(g, [s * 0.023, 0, 0.019], 0.008, 0.002, m.cherry)
    box(g, [0, 0, 0.019], [0.023, 0.003, 0.001], m.pine)
  }
  if (p.art === 'village') {
    for (let j = 0; j < 6; j++) {
      const mount = new T.Group()
      g.add(mount)
      mount.rotation.z = (j * Math.PI) / 3
      box(mount, [0, -0.056, 0.023], [0.039, 0.037, 0.04], j % 2 ? m.pine : m.cherry, 0.002)
      for (const s of [-1, 1]) {
        box(mount, [s * 0.01, -0.076, 0.027], [0.009, 0.001, 0.014], lights)
        box(mount, [s * 0.012, -0.056, 0.051], [0.032, 0.046, 0.005], m.snow, 0.001).rotation.y =
          s * 0.61
      }
    }
    for (let i = 0; i < 3; i++)
      add(g, new T.ConeGeometry(0.039 - i * 0.008, 0.062, 32).rotateX(Math.PI / 2), m.pine, [
        0,
        0,
        0.037 + i * 0.026,
      ])
  }
  if (p.art === 'bauble') {
    for (const z of [-0.018, 0.018]) box(g, [0, 0, z], [0.039, 0.041, 0.003], m.brass, 0.001)
    turn(0, -0.02, 0, 0.01, m.brass)
    oval(g, [0, 0, 0.024], [0.007, 0.007, 0.004], m.brass)
  }
  if (p.art === 'evergreen') {
    for (let j = 0; j < 3; j++) {
      const r = 0.086 - j * 0.018,
        z = 0.012 + 0.027 * j
      add(g, new T.ConeGeometry(r, 0.057, 44).rotateX(Math.PI / 2), m.pine, [0, 0, z + 0.028])
      for (let i = 0; i < 19; i++) {
        const a = (i * 2 * Math.PI) / 19 + j
        const pos: Vec = [r * 0.91 * Math.cos(a), r * 0.91 * Math.sin(a), z + 0.005]
        oval(g, pos, [0.004, 0.004, 0.004], i % 3 === 0 ? m.cherry : i % 2 ? m.brass : lights, 12)
      }
      ring(g, [0, 0, z + 0.001], r * 0.99, 0.0014, m.brass)
    }
  }
  if (p.art === 'bell') {
    ring(g, [0, 0, -0.012], 0.014, 0.002, m.cherry)
    ring(g, [0, 0, -0.008], 0.014, 0.001, m.walnut)
  }
  if (p.art === 'branches') {
    for (const s of [-1, 1]) ring(g, [0.146 * s, 0, 0.013], 0.032, 0.0016, m.cherry)
  }
  if (p.art === 'socket') ring(g, [0, 0, 0.031], 0.037, 0.0017, m.cherry)
  if (p.art === 'starKey') {
    const star = new T.Shape()
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * i) / 5,
        r = i % 2 ? 0.011 : 0.024
      star[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a))
    }
    star.closePath()
    add(
      g,
      new T.ExtrudeGeometry(star, {
        depth: 0.005,
        bevelSegments: 3,
        bevelThickness: 0.0015,
        bevelSize: 0.0015,
      }).rotateX(Math.PI / 2),
      m.brass,
      [0, 0, 0.034],
    )
    oval(g, [0, -0.006, 0.034], [0.006, 0.004, 0.006], m.cherry)
  }
  if (p.art === 'seesaw') {
    const mount = new T.Group()
    g.add(mount)
    mount.position.set(-0.144, 0, 0.048)
    friend(mount, 'bear', m, m.fleece.map!)
    for (let i = 0; i < 17; i++)
      box(g, [0.025 + i * 0.01, -0.048, 0.0072], [0.001, i % 5 ? 0.008 : 0.016, 0.0006], m.brass)
    box(g, [0, -0.056, 0], [0.413, 0.002, 0.005], m.cherry)
  }
  if (p.art === 'target') {
    for (const [i, c] of [m.cherry, m.snow, m.pine, m.snow, m.cherry].entries())
      add(g, new T.CircleGeometry(0.068 - i * 0.014, 64), c, [0, 0, 0.0003 * i + 0.00025])
  }
  if (p.art === 'pond') {
    for (const s of [-1, 1]) box(g, [0, s * 0.152, 0.007], [0.703, 0.004, 0.002], m.snow)
    for (let i = 0; i < 22; i++)
      box(g, [-0.336 + i * 0.032, -0.05, 0.0072], [0.017, 0.002, 0.0004], m.snow)
  }
  if (p.art === 'canopy') {
    const [w, d] = mm(p.shapes[0].size),
      h = p.shapes[0].at[2] * 0.001
    for (const s of [-1, 1]) {
      box(g, [s * (w / 2 - 0.003), 0, h + 0.003], [0.005, d, 0.004], m.brass)
      box(g, [0, s * (d / 2 - 0.003), h + 0.003], [w, 0.005, 0.004], m.brass)
      for (const b of [-1, 1]) {
        oval(g, [s * (w / 2 - 0.005), b * (d / 2 - 0.005), h + 0.01], [0.006, 0.006, 0.007], m.brass)
        for (let i = 0; i < 4; i++)
          box(
            g,
            [s * (w / 2 - 0.021), b * (d / 2 - 0.021), h + 0.0034],
            [0.022, 0.001, 0.0006],
            m.snow,
          ).rotation.z = (i * Math.PI) / 4
      }
    }
  }
  if (p.art === 'cane') {
    for (let i = 0; i < 10; i++)
      box(g, [-0.009, 0.024 + i * 0.018, -0.02], [0.0134, 0.007, 0.0144], m.snow, 0.001).rotation.z =
        0.27
    for (const z of [-0.021, 0.021]) box(g, [0, 0, z], [0.032, 0.038, 0.004], m.brass, 0.001)
  }
  if (p.art === 'cushion') {
    for (const s of [-1, 1]) {
      box(g, [s * 0.076, 0, 0.007], [0.002, 0.135, 0.002], m.brass, 0.001)
      box(g, [0, s * 0.067, 0.007], [0.153, 0.002, 0.002], m.brass, 0.001)
      for (const b of [-1, 1]) oval(g, [s * 0.066, b * 0.058, 0.007], [0.003, 0.003, 0.001], m.brass)
    }
  }
  if (p.art === 'parcel') {
    for (const i of [0, 1])
      box(g, zero, i ? [0.045, 0.007, 0.045] : [0.007, 0.045, 0.045], m.brass, 0.001)
    for (const s of [-1, 1]) ring(g, [s * 0.006, 0, 0.024], 0.006, 0.0014, m.brass).scale.y = 0.55
  }
}
export function keepsakes(parent: T.Group, fabric: T.Texture, knit: T.Texture) {
  const row = new T.Group()
  parent.add(row)
  const m = paints(fabric.clone()),
    glow = solid('#ffdc86')
  const ids = [
    'hook',
    'baskets',
    'curling',
    'slingshot',
    'balance',
    'bridge',
    'midnight',
    'musicbox',
    'finale',
  ]
  let previous = '',
    train: T.Group | undefined,
    tree: T.Group | undefined
  const made = new Set<string>()
  return (f: Frame) => {
    row.visible = !quiet
    if (!row.visible) return
    if (previous !== f.stage + f.phase || f.phase === 'won') {
      previous = f.stage + f.phase
      let stamps: Record<string, number> = {}
      try {
        stamps = JSON.parse(localStorage.getItem(stampKey) || '{}') || {}
      } catch {}
      ids.forEach((id, i) => {
        if (made.has(id) || !(stamps[id] > 0)) return
        made.add(id)
        const g = new T.Group()
        row.add(g)
        g.position.set(-0.11, i < 4 ? -0.57 + 0.105 * i : 0.195 + (i - 4) * 0.098, 0.17)
        box(g, zero, [0.14, 0.104, 0.021], m.walnut, 0.003)
        box(g, [0.07, 0, 0], [0.003, 0.103, 0.004], m.brass)
        const mount = new T.Group()
        g.add(mount)
        mount.rotation.z = Math.PI / 2
        if (i <= 2 || i === 4) {
          mount.position.z = i === 2 ? 0.022 : 0.038
          friend(mount, ['bunny', 'reindeer', 'penguin', '', 'bear'][i], m, knit)
        } else if (i === 5 || i === 6) {
          box(g, [0.068, 0, 0.013], [0.015, 0.1, 0.004], m.brass)
          train = mount
          box(mount, [0, 0, 0.032], [0.079, 0.041, 0.033], m.cherry, 0.004)
          for (const s of [-1, 1]) oval(mount, [s * 0.023, -0.022, 0.02], [0.012, 0.005, 0.012], m.brass)
        } else if (i === 8) {
          tree = mount
          for (let j = 0; j < 3; j++)
            add(mount, new T.ConeGeometry(0.048 - 0.009 * j, 0.085, 24).rotateX(Math.PI / 2), m.pine, [
              0,
              0,
              0.053 + j * 0.036,
            ])
          for (let k = 0; k < 35; k++)
            oval(
              mount,
              [(0.044 - k * 0.001) * Math.sin(k), (0.044 - k * 0.001) * Math.cos(k), 0.02 + k * 0.004],
              [0.002, 0.002, 0.002],
              glow,
              10,
            )
        } else {
          box(mount, [0, 0, 0.045], [0.075, 0.056, 0.07], m.cherry, 0.002)
          for (const s of [-1, 1]) {
            box(mount, [s * 0.019, -0.029, 0.053], [0.015, 0.003, 0.025], glow)
            box(mount, [s * 0.022, 0, 0.092], [0.061, 0.073, 0.012], m.snow, 0.002).rotation.y = s * 0.6
          }
        }
        mergeDecor(mount)
      })
    }
    if (tree) tree.rotation.z = f.tick * 0.001
    if (train) train.position.y = 0.048 * Math.sin(f.tick * 0.003)
  }
}
