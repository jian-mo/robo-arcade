import { clamp, HZ, type Frame, type Vec } from '../core/protocol'

/** Presentation only. Never pass these interpolated poses back to physics,
 * persistence, scoring or contact estimation. */
export function blend(a: Frame, b: Frame, tick: number): Frame {
  if (tick <= a.tick) return a
  if (tick >= b.tick) return b
  const t = (tick - a.tick) / (b.tick - a.tick)
  const bodies = new Float32Array(a.bodies.length)
  for (let i = 0; i < bodies.length; i += 7) {
    let dot = 0
    for (let j = i + 3; j < i + 7; j++) dot += a.bodies[j] * b.bodies[j]
    for (let j = i; j < i + 7; j++) {
      const value = j >= i + 3 && dot < 0 ? -b.bodies[j] : b.bodies[j]
      bodies[j] = a.bodies[j] * (1 - t) + value * t
    }
  }
  // Quaternion sign is resolved above. The renderer normalizes each result.
  const tool = a.tool.map((v, i) => v + (b.tool[i] - v) * t) as Vec
  function interpolate(a: Pick<Frame, 'cargo'>, b: Pick<Frame, 'cargo'>) {
    let cargo = b.cargo
    if (a.cargo && b.cargo) {
      cargo = new Float32Array(a.cargo.length)
      for (let base = 0; base < cargo.length; base += 7) {
        let dot = 0
        for (let j = base + 3; j < base + 7; j++) dot += a.cargo[j] * b.cargo[j]
        for (let j = base; j < base + 7; j++) {
          const bVal = dot < 0 && j >= base + 3 ? -b.cargo[j] : b.cargo[j]
          cargo[j] = a.cargo[j] * (1 - t) + bVal * t
        }
      }
    }
    return cargo
  }
  const cargo = interpolate(a, b)
  const rig =
    a.rig && b.rig
      ? { ...b.rig, poses: interpolate({ cargo: a.rig.poses }, { cargo: b.rig.poses })! }
      : b.rig
  const squeeze =
    a.squeeze && b.squeeze ? a.squeeze.map((v, i) => v + (b.squeeze![i] - v) * t) : b.squeeze
  const launch = a.launch && b.launch ? { ...a.launch } : undefined
  if (launch && a.launch && b.launch)
    for (const key of ['power', 'stroke', 's', 'marble', 'tip', 'train'] as const)
      launch[key] = a.launch[key] + (b.launch[key] - a.launch[key]) * t
  return {
    ...b,
    bodies,
    tool,
    tick,
    cargo,
    rig,
    squeeze,
    launch,
    mechanism: a.mechanism + (b.mechanism - a.mechanism) * t,
  }
}
export class Timeline {
  private frames: Frame[] = []
  private received = 0
  private playhead = 0
  reset() {
    this.frames = []
    this.playhead = 0
  }
  push(f: Frame, now: number) {
    const prev = this.frames.at(-1)
    if (prev && (f.phase !== 'playing' || prev.tick > f.tick || f.tick - prev.tick > 60)) this.reset()
    if (this.frames.at(-1)?.tick === f.tick) this.frames.pop()
    this.frames.push(f)
    if (this.frames.length > 6) this.frames.shift()
    this.received = now
  }
  sample(now: number, live: Frame) {
    if (this.frames.length < 2 || live.phase !== 'playing') return live
    const tick = clamp(live.tick + ((now - this.received - 18) * HZ) / 1000, this.playhead, live.tick)
    this.playhead = tick
    const i = this.frames.findIndex((f) => f.tick >= tick)
    return i > 0 ? blend(this.frames[i - 1], this.frames[i], tick) : this.frames[0]
  }
}
