import type { MainModule, MjData, MjModel, DoubleBuffer } from '@mujoco/mujoco'
import { jitter } from './variation.ts'
import { HZ, clamp, type MaterialSound, type Vec } from '../core/protocol.ts'

export const pad = [0.45, -0.065, 0.202] as const
export const travel = 0.072
export const gate = 0.548,
  station = 0.598,
  lip = 0.652,
  bank = 0.728
export const trainTravel = 0.247
export const bellStops = [0.27, 0.57, 0.87]
const mass = 0.12,
  slope = 0.045,
  spring = 56,
  bumper = 8.1
function setup(seed: number) {
  const weight = mass * (1 + 0.23 * jitter(seed, 1))
  const rate = spring * (1 + 0.22 * jitter(seed, 2))
  // Three mechanical gear ranges keep a broad green band on every dial.
  const ratio =
    seed === 1
      ? 1
      : (((((0.7 + 0.5 * ((seed - 1) % 3)) * weight) / mass) * spring) / rate) *
        (1 + 0.065 * jitter(seed, 3))
  return {
    weight,
    rate,
    ratio,
    downhill: 9.81 * weight * slope,
    drag: seed === 1 ? 0 : 0.004 + 0.003 * jitter(seed, 4),
  }
}
// The slot guides the runners in a shallow S. The rail coordinate is the
// distance along the incline, with a sideways cam for the bends.
export function track(s: number): Vec {
  const t = clamp(s / gate, 0, 1)
  return [0.296 + 0.026 * Math.sin(2 * Math.PI * t) ** 3, s - 0.34, 0.126 + s * slope]
}
export function gearing(seed: number) {
  return seed === 1 ? 1 : 0.83 + ((Math.imul(seed, 2654435761) >>> 0) % 330) / 1000
}
// Marks on the gauge are computed from gravitational work and the buffer
// spring. The contact simulation decides whether the car is caught.
export function band(seed: number, legacy = false) {
  const { rate, downhill, drag, ratio } = setup(legacy ? 1 : seed)
  const gravity = downhill + drag
  const energy = (s: number) => gravity * s + 0.5 * bumper * Math.max(0, s - gate) ** 2
  return [gate, lip].map((s) => Math.sqrt((2 * energy(s)) / (rate * (legacy ? gearing(seed) : ratio))))
}
export function launchXML(seed = 1, offset = 0) {
  const { weight: runnerMass, rate } = setup(seed)
  const captive = (name: string, axis: string, range: string, weight: number, extra = '') => `
    <body name="${name}" pos=".296 -.34 .126">
      <joint type="${name === 'tip' ? 'hinge' : 'slide'}" axis="${axis}" range="${range}" limited="true" solreflimit=".005 1" ${extra}/>
      <inertial pos="0 0 0" mass="${weight}" diaginertia=".00021 .00021 .00021"/>
    </body>`
  return (
    `<geom type="cylinder" size=".091 .009" pos=".45 ${-0.065 + offset} .109"/>
    <geom type="box" pos=".625 -.065 .124" size=".064 .111 .024"/>
    <geom type="cylinder" pos=".591 -.361 .183" size=".073 .083"/>
    <geom type="box" pos=".231 .0 .126" size=".09 .428 .026"/>
    <geom type="cylinder" pos=".604 .113 .201" size=".058 .101"/>
    <body name="launchKey" gravcomp="1" pos="${[pad[0], pad[1] + offset, pad[2]].join(' ')}">
      <joint type="slide" axis="0 0 -1" range="0 ${travel}" limited="true" stiffness="${rate}" damping="2.65" solreflimit=".004 1"/>
      <geom type="cylinder" size=".073 .006" pos="0 0 -.006" mass=".058" solref=".006 1"/>
    </body>` +
    captive('runner', `0 ${Math.sqrt(1 - slope * slope)} ${slope}`, `0 ${bank}`, runnerMass) +
    captive('tip', '1 0 0', '-1.35 .01', 0.04, 'damping=".004"') +
    captive('marble', '0 1 0', '0 1', 0.014) +
    captive('railcar', '1 0 0', `0 ${trainTravel}`, 0.14)
  )
}
type Mode =
  'ready' | 'charging' | 'running' | 'short' | 'snow' | 'returning' | 'chiming' | 'arriving' | 'home'
export type LaunchState = {
  mode: Mode
  stroke: number
  power: number
  band: number[]
  s: number
  tip: number
  marble: number
  train: number
  attempts: number
  miss: 'short' | 'snow' | null
}
export function cue(v: LaunchState) {
  switch (v.mode) {
    case 'ready':
      return v.miss === 'short'
        ? 'Try again · press deeper'
        : v.miss === 'snow'
          ? 'Try again · press less'
          : 'Lower onto the star'
    case 'charging':
      return v.power < v.band[0]
        ? 'A little deeper'
        : v.power > v.band[1]
          ? 'Too strong · lift to retry'
          : 'Lift now to launch!'
    case 'running':
      return 'Go, Biscuit!'
    case 'short':
      return 'Too short · press deeper'
    case 'snow':
      return 'Snowdrift! Press less'
    case 'returning':
      return 'Sleigh returning'
    case 'chiming':
      return 'Through the arch!'
    case 'arriving':
      return 'Next stop · the workshop'
    case 'home':
      return 'Biscuit is home!'
  }
}

export class Launch {
  private mode: Mode = 'ready'
  private miss: LaunchState['miss'] = null
  private attempts = 0
  private peak = 0
  private notes = 0
  private dwell = 0
  private setup: ReturnType<typeof setup>
  private ratio: number
  private zone: number[]
  private used = false

  constructor(seed: number, legacy = false) {
    this.setup = setup(legacy ? 1 : seed)
    this.ratio = legacy ? gearing(seed) : this.setup.ratio
    this.zone = band(seed, legacy)
  }
  get won() {
    return this.mode === 'home'
  }
  get caught() {
    return this.mode === 'chiming' || this.mode === 'arriving' || this.won
  }
  get held() {
    return this.mode === 'charging'
  }
  snapshot(d: MjData): LaunchState {
    const q = d.qpos
    return {
      mode: this.mode,
      attempts: this.attempts,
      miss: this.miss,
      band: this.zone,
      stroke: clamp(q[9], 0, travel),
      power: this.peak,
      s: q[10],
      tip: q[11],
      marble: q[12],
      train: q[13],
    }
  }
  // Single-axis escapement. Once the launch key is clear, its stored
  // energy drives the sled through a one-way spring, then it coasts.
  drive(d: MjData) {
    const q = d.qpos,
      v = d.qvel,
      f = d.qfrc_applied
    const s = q[10],
      speed = v[10]
    const { downhill: gravity, rate, drag } = this.setup
    let push = gravity - 52 * s - 5 * speed
    if (this.mode === 'running') {
      if (s >= this.peak) this.used = true
      push =
        (this.used ? 0 : rate * this.ratio * Math.max(0, this.peak - s)) -
        bumper * Math.max(0, s - gate) -
        drag * Math.tanh(speed * 100)
    }
    if (this.mode === 'short') push = -0.028 * speed
    if (this.mode === 'snow') push = gravity + 30 * (bank - s) - 3.4 * speed
    if (this.mode === 'returning') push = gravity + 2.2 * (clamp(-6 * s, -0.94, 0) - speed)
    if (this.caught) push = gravity + 50 * (station - s) - 4.8 * speed
    f[10] = push
    f[11] = 0.048 * ((this.mode === 'snow' ? -1.18 : 0) - q[11])
    // A marble runs down a helical groove, slowed by rolling resistance.
    f[12] = this.mode === 'chiming' ? 0.014 * (1.84 - 2.25 * v[12]) : -0.014 * 14 * v[12]
    f[13] =
      this.mode === 'arriving' ? 0.14 * 10 * (clamp((trainTravel - q[13]) * 9, 0, 0.33) - v[13]) : 0
  }
  sample(
    mj: MainModule,
    m: MjModel,
    d: MjData,
    buffer: DoubleBuffer,
    note: (kind: MaterialSound) => void,
  ) {
    const q = d.qpos,
      v = d.qvel,
      s = q[10]
    if (this.mode === 'ready' || this.held) {
      let load = 0
      const contacts = d.contact
      try {
        for (let j = 0; j < d.ncon; j++) {
          const c = contacts.get(j)!
          try {
            const [a, b] = c.geom as Int32Array
            const u = m.geom_bodyid[a],
              w = m.geom_bodyid[b]
            if (
              Math.max(u, w) !== 12 ||
              Math.min(u, w) < 10 ||
              Math.min(u, w) > 11 ||
              Math.abs(c.frame[2]) < 0.92
            )
              continue
            mj.mj_contactForce(m, d, j, buffer)
            load += Math.abs(buffer.GetView()[0])
          } finally {
            c.delete()
          }
        }
      } finally {
        contacts.delete()
      }
      if (load > 0.03 && q[9] > 0.002) {
        this.mode = 'charging'
        this.peak = Math.max(this.peak, Math.min(q[9], travel))
      }
      if (this.held && load < 0.03 && q[9] < 0.0015) {
        if (this.peak < 0.007) {
          this.mode = 'ready'
          this.peak = 0
          return
        }
        this.attempts++
        this.mode = 'running'
        this.used = false
        this.miss = null
        note('wood')
      }
      return
    }
    if (this.mode === 'running') {
      if (s >= lip) {
        this.mode = 'snow'
        this.miss = 'snow'
        this.dwell = 0
        note('plush')
      } else if (v[10] < 0 && s > 0.0004) {
        if (s >= gate) {
          this.mode = 'chiming'
          note('bell')
        } else {
          this.mode = 'short'
          this.miss = 'short'
        }
      }
    } else if (this.mode === 'snow' && ++this.dwell > HZ * 0.72) this.mode = 'returning'
    else if (
      (this.mode === 'short' || this.mode === 'returning') &&
      s < 0.0015 &&
      Math.abs(v[10]) < 0.14
    ) {
      this.mode = 'ready'
      this.peak = 0
      note('pad')
    } else if (this.mode === 'chiming') {
      if (this.notes < 3 && q[12] >= bellStops[this.notes])
        note((['low', 'mid', 'high'] as const)[this.notes++])
      if (q[12] >= 0.999) this.mode = 'arriving'
    } else if (this.mode === 'arriving' && q[13] >= trainTravel - 0.0015) {
      this.mode = 'home'
      note('wood')
    }
  }
}
