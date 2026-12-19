import type { MainModule, MjData, MjModel, DoubleBuffer } from '@mujoco/mujoco'
import { world, HZ, type Vec, type MaterialSound } from '../core/protocol.ts'

export const bench = { back: 0.14, front: 0.74, side: 0.47 }
export const basket: Vec = [0.32, 0.35, 0.1]
export const labels = ['low', 'mid', 'high'] as const
export function keys(seed: number) {
  let state = seed
  function vary(center: number, min: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const start = Math.max(min, center - 20)
    return seed === 1 ? center : start + ((state >>> 8) % (center + 21 - start))
  }
  let previousX = -400,
    previousZ = 18
  return labels.map((name, i) => {
    // Keep 128 mm square bases apart and leave room for the full spring travel.
    const x = vary(-165 + i * 160, previousX + 132),
      y = vary(-60 + i * 60, -100)
    const z = vary(35 + 30 * i, previousZ + 8)
    previousX = x
    previousZ = z
    const center = world([x, y, z])
    return { x, y, z, name, center }
  })
}

const latchSpring = 0.028
const latchAngle = 0.68
export function chimeXML(seed: number) {
  // Captive brass flags turn under torsion behind the bezel. These cannot
  // be struck directly by reaching around the top plate.
  const layout = keys(seed)
  const flags = layout
    .map(
      ({ center: [x, y, z], name }) => `
    <body name="${name}_latch" pos="${x} ${y} ${z - 0.124}">
      <joint type="hinge" axis="0 0 1" stiffness="${latchSpring}" damping=".0011" range="0 .71" limited="true"/>
      <geom type="box" pos=".057 0 .001" size=".0035 .009 .00125" mass=".004" contype="0" conaffinity="0"/>
    </body>`,
    )
    .join('')
  const lamps = [-1, 1]
    .map(
      (s) => `<geom type="cylinder" pos=".105 ${s * 0.357} .142" size=".052 .012"/>
      <geom type="cylinder" pos=".105 ${s * 0.357} .222" size=".01 .073"/>
      <geom type="box" pos=".105 ${s * 0.357} .322" size=".045 .075 .029"/>`,
    )
    .join('')
  return (
    lamps +
    `<geom type="ellipsoid" pos="${basket[0]} ${basket[1]} .13" size=".073 .085 .031"/>
    <geom type="ellipsoid" pos=".33 .35 .174" size=".05 .063 .046"/>` +
    layout
      .map(({ center: [x, y, z], name }) => {
        const h = z - 0.124
        return `<geom type="box" pos="${x} ${y} ${0.1 + h / 2}" size=".064 .064 ${h / 2}"/>
       <body name="${name}" gravcomp="1" pos="${x} ${y} ${z}">
        <joint type="slide" axis="0 0 -1" range="0 .014" limited="true" stiffness="171" damping="1.8" solreflimit=".004 1"/>
        <geom name="${name}_face" type="cylinder" size=".043 .002" pos="0 0 -.002" mass=".010" solref=".006 1"/>
        <geom type="cylinder" size=".046 .003" pos="0 0 -.005" mass=".008" solref=".006 1"/>
       </body>`
      })
      .join('') +
    flags
  )
}

// A latch only advances on a loaded downstroke followed by a free return.
// Sample at the solver rate so even a sub-control-tick spike invalidates a strike.
export class Chimes {
  private faces: number[]
  private down = [false, false, false]
  private bad = [false, false, false]
  private load = [0, 0, 0]
  private clang = [false, false, false]
  private previous = [0, 0, 0]
  impulse = 0
  private clear = 0
  lit = 0
  constructor(
    readonly seed: number,
    model: MjModel,
  ) {
    this.faces = labels.map((name) => {
      const g = model.geom(name + '_face')
      try {
        return g.id
      } finally {
        g.delete()
      }
    })
  }
  get count() {
    return this.down.reduce((n, _, i) => n + ((this.lit >> i) & 1), 0)
  }
  get loaded() {
    return this.down.some(Boolean)
  }
  get retry() {
    return this.bad.some(Boolean)
  }
  get won() {
    return this.clear >= HZ * 0.3
  }
  sample(
    mj: MainModule,
    m: MjModel,
    d: MjData,
    buffer: DoubleBuffer,
    note: (kind: MaterialSound) => void,
  ) {
    this.load.fill(0)
    const ids = m.geom_bodyid,
      pos = d.site_xpos
    const lateral = Math.hypot(pos[0] - this.previous[0], pos[1] - this.previous[1])
    const drop = this.previous[2] - pos[2]
    for (let i = 0; i < 3; i++) this.previous[i] = pos[i]
    let total = 0
    let left = 0,
      right = 0
    const contacts = d.contact
    try {
      for (let j = 0; j < d.ncon; j++) {
        const c = contacts.get(j)!
        try {
          const [a, b] = c.geom as Int32Array
          const bodyA = ids[a],
            bodyB = ids[b]
          const armA = bodyA > 0 && bodyA < 12,
            armB = bodyB > 0 && bodyB < 12
          if (armA === armB) continue
          mj.mj_contactForce(m, d, j, buffer)
          const force = Math.abs(buffer.GetView()[0])
          total += force
          const arm = armA ? bodyA : bodyB
          if (arm === 10) left += force
          if (arm === 11) right += force
          const geom = armA ? b : a,
            i = ids[geom] - 12
          if (i < 0) continue
          if (
            force >= 0.03 &&
            (geom !== this.faces[i] ||
              Math.abs(c.frame[2]) < 0.94 ||
              (lateral > 0.000045 && lateral > Math.abs(drop)))
          )
            this.bad[i] = true
          this.load[i] += force
        } finally {
          c.delete()
        }
      }
    } finally {
      contacts.delete()
    }
    this.impulse += Math.max(0, Math.max(left, right) - 5) / HZ
    let returned = true
    for (let i = 0; i < 3; i++) {
      const stroke = d.qpos[9 + i],
        force = this.load[i]
      if (force >= 5 && !this.clang[i]) {
        note('clang')
        this.bad[i] = this.clang[i] = true
      }
      if (force >= 0.03 && stroke >= 0.011) this.down[i] = true
      if (force >= 0.03 || stroke > 0.0014) {
        returned = false
        continue
      }
      if (this.down[i] && !this.bad[i]) {
        // Shift the spring's equilibrium to its other detent on release.
        d.qfrc_applied[12 + i] = latchSpring * latchAngle
        this.lit |= 1 << i
        note(labels[i])
      }
      this.down[i] = this.bad[i] = this.clang[i] = false
    }
    this.clear = this.lit === 7 && returned && total < 0.03 ? this.clear + 1 : 0
  }
  snapshot(d: MjData) {
    return {
      seed: this.seed,
      latch: Array.from(d.qpos.slice(12, 15) as Float64Array),
      stroke: Array.from(d.qpos.slice(9, 12) as Float64Array),
      lit: this.lit,
      loaded: this.loaded,
      retry: this.retry,
    }
  }
}
