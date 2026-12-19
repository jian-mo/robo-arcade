/** Bench authoring coordinates are millimetres, grams and degrees. Convert once
 * at the MJCF boundary. Frame poses are world metres + wxyz, including children. */
import type { MjModel, MjData } from '@mujoco/mujoco'
import { DEG, world, cabinet, type MaterialSound, type Vec } from '../core/protocol.ts'
import { jitter } from './variation.ts'

export const surfaces = {
  walnut: [0.56, 0.004, 0.0002],
  maple: [0.48, 0.003, 0.00015],
  brass: [0.39, 0.002, 0.0001],
  pine: [0.64, 0.003, 0.0002],
  cherry: [0.58, 0.003, 0.0002],
  glass: [0.32, 0.002, 0.0001],
  snow: [0.53, 0.003, 0.0002],
  velvet: [0.93, 0.005, 0.0003],
  fleece: [1.06, 0.005, 0.0004],
  ice: [0.045, 0.001, 0.00005],
  steel: [0.24, 0.002, 0.00015],
  rubber: [1.25, 0.006, 0.0004],
} as const
export type Finish = keyof typeof surfaces
export type Shape = {
  kind: 'box' | 'cylinder' | 'sphere' | 'ellipsoid'
  at: Vec
  size: Vec
  finish: Finish
  grams: number
  rot?: Vec
  mu?: number
  hidden?: boolean
}
export const block = (finish: Finish, at: Vec, size: Vec, grams = 10, rot?: Vec): Shape => ({
  kind: 'box',
  at,
  size,
  finish,
  grams,
  rot,
})
export const disk = (finish: Finish, at: Vec, r: number, h: number, grams = 10, rot?: Vec): Shape => ({
  ...block(finish, at, [2 * r, 2 * r, h], grams, rot),
  kind: 'cylinder',
})
export const ball = (finish: Finish, at: Vec, r: number, grams = 10): Shape => ({
  ...disk(finish, at, r, 2 * r, grams),
  kind: 'sphere',
})
export const egg = (finish: Finish, at: Vec, size: Vec, grams = 10): Shape => ({
  ...block(finish, at, size, grams),
  kind: 'ellipsoid',
})
export const origin: Vec = [0, 0, 0]
export const X: Vec = [1, 0, 0],
  Y: Vec = [0, 1, 0],
  Z: Vec = [0, 0, 1]
export type Joint = {
  type: 'slide' | 'hinge'
  axis: Vec
  min: number
  max: number
  k: number
  c: number
  inertia: number
}
export const slide = (axis: Vec, min: number, max: number, k = 0, c = 0.15, inertia = 0.002): Joint => ({
  type: 'slide',
  axis,
  min,
  max,
  k,
  c,
  inertia,
})
export const hinge = (
  axis: Vec,
  min: number,
  max: number,
  k = 0,
  c = 0.005,
  inertia = 0.00002,
): Joint => ({ ...slide(axis, min, max, k, c, inertia), type: 'hinge' })
export type Part = {
  id: string
  at: Vec
  shapes: Shape[]
  motion?: 'free' | Joint
  rot?: Vec
  parent?: string
  art?: string
  balanced?: boolean
}
export type WorldOptions = {
  layout?: number
  physics?: number
  transfer?: boolean
  kick?: { tick: number; axis: number; force: number }
}
export type State = { fraction: number; goal: boolean; caption: string; needle?: number; hold?: number }
export class Kit {
  parts: Part[] = []
  focus = ''
  read: (s: Rig) => State = () => ({ fraction: 0, goal: false, caption: '' })
  drive?: (s: Rig, t: number) => void
  constructor(
    readonly seed: number,
    readonly options: WorldOptions = {},
  ) {}
  layout(channel: number, mm = 1) {
    return jitter(this.options.layout ?? this.seed, channel) * mm
  }
  physics(channel: number, scale = 1) {
    return jitter(this.options.physics ?? this.seed, channel) * scale
  }
  add(id: string, at: Vec, shapes: Shape[], opts: Omit<Part, 'id' | 'at' | 'shapes'> = {}) {
    if (
      !/^[A-Za-z]\w*$/.test(id) ||
      this.parts.some((p) => p.id === id) ||
      (opts.parent && !this.parts.some((p) => p.id === opts.parent))
    )
      throw Error('Invalid fixture ' + id)
    const part = { id, at, shapes, ...opts }
    this.parts.push(part)
    if (!this.focus && part.motion) this.focus = id
    return part
  }
  xml() {
    const mm = (v: number[]) => v.map((n) => n * 0.001).join(' ')
    const angle = (r: Vec = origin) => r.map((n) => n * DEG).join(' ')
    const write = (p: Part): string => {
      const j = p.motion
      const scale = j && j !== 'free' && j.type === 'hinge' ? DEG : 0.001
      const joint = !j
        ? ''
        : j === 'free'
          ? '<freejoint/>'
          : `<joint name="${p.id}" type="${j.type}" axis="${j.axis.join(' ')}" range="${j.min * scale} ${j.max * scale}" stiffness="${j.k}" damping="${j.c}" armature="${j.inertia}" solreflimit=".005 1"/>`
      const shapes = p.shapes
        .map((g, i) => {
          if (g.size.some((n) => !Number.isFinite(n) || n <= 0) || g.grams <= 0)
            throw Error('Invalid dimensions ' + p.id)
          const [x, y, z] = g.size.map((n) => n / 2)
          const dims = g.kind === 'cylinder' ? [x, z] : g.kind === 'sphere' ? [x] : [x, y, z]
          const [mu, t, r] = surfaces[g.finish]
          const soft = g.finish === 'velvet' || g.finish === 'fleece'
          return `<geom name="${p.id}_${i}" type="${g.kind}" pos="${mm(g.at)}" euler="${angle(g.rot)}" size="${mm(dims)}" mass="${g.grams / 1000}" friction="${g.mu ?? mu} ${t} ${r}" priority="${g.mu !== undefined ? 3 : soft ? 2 : 0}" condim="4" solref="${soft ? '.009' : '.005'} 1" solimp="${soft ? '.65 .94 .006' : '.9 .98 .001'}"/>`
        })
        .join('')
      return `<body name="${p.id}" pos="${mm(p.at)}" euler="${angle(p.rot)}" gravcomp="${p.balanced ? 1 : 0}">${joint}${shapes}${this.parts
        .filter((c) => c.parent === p.id)
        .map(write)
        .join('')}</body>`
    }
    return `<frame pos="${world(origin).join(' ')}" euler="0 0 ${Math.PI / 2}">${this.parts
      .filter((p) => !p.parent)
      .map(write)
      .join('')}</frame>`
  }
}
export function plush(k: Kit, id: string, at: Vec, art: string) {
  const pieces = [
    block('fleece', [0, 0, -18], [45, 42, 18], 33 + k.physics(4, 9)),
    egg('fleece', origin, [49, 49, 50], 18),
    block('fleece', [0, 0, 35], [53, 40, 33], 15),
    egg('fleece', [0, 0, 39], [59, 52, 48], 9),
  ]
  k.add(
    id,
    at,
    pieces.map((g) => ({ ...g, hidden: true })),
    { motion: 'free', art },
  )
}
export class Rig {
  ids: Record<string, number> = {}
  links: Record<string, [number, number]> = {}
  materials = new Map<number, MaterialSound>()
  pairs = new Set<number>()
  memory: Record<string, number> = {}
  result: State = { goal: false, caption: '', fraction: 0 }
  best = 0
  constructor(
    readonly kit: Kit,
    m: MjModel,
    readonly d: MjData,
  ) {
    for (const p of kit.parts) {
      const b = m.body(p.id)
      this.ids[p.id] = b.id
      const material = p.shapes[0]?.finish
      this.materials.set(
        b.id,
        material === 'brass' || material === 'steel'
          ? 'metal'
          : material === 'glass' || material === 'ice'
            ? 'glass'
            : material === 'fleece' || material === 'velvet' || p.art === 'shot'
              ? 'plush'
              : p.art === 'parcel'
                ? 'parcel'
                : 'wood',
      )
      if (p.motion) {
        const i = m.body_jntadr[b.id]
        this.links[p.id] = [m.jnt_qposadr[i], m.jnt_dofadr[i]]
      }
      b.delete()
    }
  }
  pos(id: string) {
    const i = 3 * this.ids[id]
    return cabinet(this.d.xpos.subarray(i, i + 3))
  }
  q(id: string) {
    return this.d.qpos[this.links[id][0]]
  }
  speed(id: string) {
    return this.d.qvel[this.links[id][1]]
  }
  push(id: string, n: number) {
    this.d.qfrc_applied[this.links[id][1]] = Math.round(n * 1e10) / 1e10
  }
  touch(a: number, b: number) {
    this.pairs.add(a * 1024 + b)
    this.pairs.add(b * 1024 + a)
  }
  contact(a: string, b: string | number) {
    return this.pairs.has(this.ids[a] * 1024 + (typeof b === 'number' ? b : this.ids[b]))
  }
  pinch(a: string) {
    return this.contact(a, 10) && this.contact(a, 11)
  }
  step(tick: number) {
    this.kit.drive?.(this, tick / 500)
  }
  sample() {
    this.result = this.kit.read(this)
    this.best = Math.max(this.best, this.result.fraction)
    this.pairs.clear()
  }
  snapshot() {
    const poses: Float32Array = new Float32Array(this.kit.parts.length * 7)
    this.kit.parts.forEach(({ id }, i) => {
      const b = this.ids[id]
      poses.set(this.d.xpos.subarray(3 * b, 3 * b + 3), i * 7)
      poses.set(this.d.xquat.subarray(4 * b, 4 * b + 4), i * 7 + 3)
    })
    const { caption, needle, fraction } = this.result
    return {
      poses,
      seed: this.kit.seed,
      focus: this.kit.parts.findIndex((p) => p.id === this.kit.focus),
      caption,
      needle,
      fraction,
      best: this.best,
    }
  }
}
