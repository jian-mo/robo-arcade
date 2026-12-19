import type { Stage } from '../core/stages.ts'
import { clamp, type MaterialSound, type SoundStep, type Strike } from '../core/protocol.ts'

// Body order is checked by Simulation. Group the fingers and the articulated
// plush so a changing number of contact points never becomes a drum roll.
const group = (b: number) => (b === 0 ? 0 : b < 12 ? 1 : b <= 18 ? 2 : b - 16)
export function surface(stage: Stage, a: number, b: number): MaterialSound {
  if (a === 2 || b === 2 || (stage === 'search' && b > 2)) return 'plush'
  if (b <= 1) return 'pad'
  switch (stage) {
    case 'bowling':
      return b === 3 ? 'glass' : 'pin'
    case 'wind':
      return 'metal'
    case 'sleigh':
      return 'parcel'
    case 'star':
      return b === 4 ? 'pad' : 'metal'
    case 'train':
    case 'express':
      return 'wood'
    default:
      return 'pad'
  }
}

/** Read-only, 100 Hz. Aggregate normal forces per body pair, trigger on a
 * rising load and suppress ringing until the contacting bodies separate. */
export class Acoustics {
  private pairs = new Map<number, { load: number; last: number; played: number }>()
  private pending: SoundStep[] = []
  private pressed = false
  constructor(
    private stage: Stage,
    private materials?: Map<number, MaterialSound>,
  ) {}
  contact(i: number, j: number, load: number) {
    if (load < 0.005) return
    if ((this.stage === 'chimes' || this.stage === 'launch') && (i >= 12 || j >= 12)) return
    const a = this.materials && i >= 12 ? i : group(i),
      b = this.materials && j >= 12 ? j : group(j)
    if (a === b) return
    const key = Math.min(a, b) * 32 + Math.max(a, b)
    let data = this.pairs.get(key)
    if (!data) {
      data = { load: 0, last: 0, played: -100 }
      this.pairs.set(key, data)
    }
    data.load += load
  }
  private notes: Strike[] = []
  note(material: MaterialSound) {
    this.notes.push({ material, strength: material === 'clang' ? 0.65 : 0.92 })
  }
  step(tick: number, velocity: ArrayLike<number>, button: number) {
    const hits = this.notes.splice(0)
    let rolling = false
    for (const [key, pair] of this.pairs) {
      const a = key >> 5,
        b = key % 32
      if (key === 3 && this.stage === 'bowling' && pair.load > 0.01) rolling = true
      const rise = pair.load - pair.last
      if (
        tick > 10 &&
        rise > 0.16 &&
        tick - pair.played > 42 &&
        (pair.last < 0.12 || rise > Math.max(1.5, pair.last * 1.6))
      ) {
        const material = this.materials?.get(b) ?? surface(this.stage, a, b)
        hits.push({ material, strength: clamp(Math.sqrt(rise / 10), 0.1, 1) })
        pair.played = tick
      }
      pair.last = pair.load
      pair.load = 0
    }
    if (button < -0.003 && !this.pressed) {
      hits.push({ material: 'bell', strength: 1 })
      this.pressed = true
    } else if (button > -0.0008) this.pressed = false
    let effort = 0
    for (let j = 0; j < 7; j++) effort += velocity[j] ** 2
    const arm = clamp((Math.sqrt(effort) - 0.024) / 2.6, 0, 1)
    const jaw = clamp((Math.abs(velocity[7] + velocity[8]) - 0.003) / 0.18, 0, 1)
    // First free body after the arm and reindeer, indexed by its last 24 DoFs.
    const i = velocity.length - 24
    const roll =
      this.stage === 'launch'
        ? clamp(
            Math.abs(velocity[10]) * 0.65 +
              Math.abs(velocity[12]) * 0.32 +
              Math.abs(velocity[13]) * 1.8 -
              0.014,
            0,
            0.8,
          )
        : rolling
          ? clamp((Math.hypot(velocity[i], velocity[i + 1]) - 0.012) / 0.72, 0, 1)
          : 0
    if (hits.length > 2) hits.sort((a, b) => b.strength - a.strength).length = 2
    this.pending.push({ tick, arm, jaw, roll, hits })
  }
  take() {
    const result = this.pending
    this.pending = []
    return result
  }
}
