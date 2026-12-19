import { HZ, STRIDE, type MaterialSound, type SoundStep } from './protocol.ts'
import { RATE } from './sound.ts'
const tau = Math.PI * 2
const samples = (RATE * STRIDE) / HZ
// Body resonance (Hz), decay (seconds), attack noise bandwidth, noise mix.
const materials: Record<MaterialSound, number[]> = {
  plush: [94, 0.047, 0.115, 0.72],
  parcel: [151, 0.061, 0.45, 0.68],
  wood: [310, 0.051, 0.31, 0.28],
  pin: [518, 0.058, 0.52, 0.19],
  glass: [1183, 0.113, 0.52, 0.115],
  metal: [784, 0.124, 0.25, 0.11],
  pad: [210, 0.024, 0.24, 0.57],
  low: [523.25, 0.39, 0.19, 0.012],
  mid: [659.26, 0.36, 0.19, 0.012],
  high: [783.99, 0.34, 0.19, 0.012],
  clang: [343, 0.13, 0.58, 0.25],
  bell: [1268, 0.36, 0.18, 0.018],
}
function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
}
const cache = new Map<string, Float32Array>()
function impact(kind: MaterialSound, variant: number) {
  const key = kind + variant
  const known = cache.get(key)
  if (known) return known
  const [hz, decay, cutoff, mix] = materials[kind]
  const tuned = kind === 'low' || kind === 'mid' || kind === 'high'
  const bell = tuned || kind === 'bell'
  const soft = kind === 'plush' || kind === 'parcel'
  const random = noise(3291 + variant)
  const pcm = new Float32Array(Math.round(RATE * decay * 6))
  let air = 0,
    low = 0
  const pitch = hz * (bell ? 1 : 1 + 0.028 * (variant - 1))
  for (let i = 0; i < pcm.length; i++) {
    const t = i / RATE,
      u = t / decay
    const p = tau * (pitch * t + (tuned ? 0 : soft ? 1.37 : 0.21) * (1 - Math.exp(-t / 0.014)))
    air += cutoff * (random() - air)
    low += 0.04 * (air - low)
    const body =
      Math.sin(p) +
      0.35 * Math.sin(1.006 * p) +
      Math.exp(-2 * u) * (0.46 * Math.sin(2.39 * p) + 0.27 * Math.sin(3.81 * p))
    const transient = 2.4 * (air - low) * Math.exp(-(soft ? 0.8 : 3) * u)
    const envelope = Math.min(1, t / (soft ? 0.003 : 0.0008), (pcm.length - i) / 180)
    pcm[i] =
      0.068 *
      envelope *
      ((1 - mix) * body * Math.exp(-u) +
        mix * transient +
        (soft ? 0.48 * Math.sin(0.83 * p) * Math.exp(-u) : 0))
  }
  cache.set(key, pcm)
  return pcm
}

// The same sample clock is used for real-time output, replay and video.
// A ten-millisecond block consumes exactly one measured physics interval.
export class Foley {
  private motor = 0
  private fingers = 0
  private wheel = 0
  private phase = 0
  private rotor = 0
  private air = 0
  private gear = 0
  private friction = 0
  private random = noise(557)
  private voices: { pcm: Float32Array; at: number; gain: number }[] = []
  get active() {
    return !!this.voices.length || this.motor + this.fingers + this.wheel > 0.0003
  }
  render(steps: SoundStep[]) {
    const out = new Float32Array(samples * steps.length)
    let start = 0
    for (const step of steps) {
      for (const hit of step.hits) {
        if (this.voices.length >= 12) this.voices.shift()
        this.voices.push({ pcm: impact(hit.material, step.tick % 3), at: 0, gain: hit.strength })
      }
      if (this.active || step.arm || step.jaw || step.roll) {
        for (let k = 0; k < samples; k++) {
          this.motor += 0.0016 * (step.arm - this.motor)
          this.fingers += 0.002 * (step.jaw - this.fingers)
          this.wheel += 0.0012 * (step.roll - this.wheel)
          const air = this.random()
          this.air += 0.18 * (air - this.air)
          this.gear += 0.047 * (this.air - this.gear)
          this.friction += 0.02 * (this.gear - this.friction)
          const hiss = this.air - this.gear
          this.phase += (tau / RATE) * (83 + 319 * this.motor + 2.8 * this.gear)
          this.rotor += (tau / RATE) * (254 + 485 * this.fingers)
          const p = this.phase
          const drive =
            0.011 *
            this.motor ** 0.68 *
            (0.65 * Math.sin(p) +
              0.35 * Math.sin(p * 3.03) +
              0.14 * Math.sin(p * 6) +
              2 * hiss +
              1.8 * this.gear)
          const jaw =
            0.0075 *
            this.fingers ** 0.7 *
            (Math.sin(this.rotor) + 0.28 * Math.sin(2.08 * this.rotor) + 2.6 * hiss)
          const roll = 0.16 * this.wheel * (this.friction + 0.2 * this.gear)
          let v = drive + jaw + roll
          for (const voice of this.voices)
            if (voice.at < voice.pcm.length) v += voice.gain * voice.pcm[voice.at++]
          out[start + k] = 0.23 * Math.tanh(v / 0.23)
        }
        this.voices = this.voices.filter((v) => v.at < v.pcm.length)
      }
      start += samples
    }
    return out
  }
}

// Stream export sound in bounded chunks instead of allocating an entire movie.
export function foleyTrack(steps: SoundStep[]) {
  const synth = new Foley()
  let next = 0
  return (length: number) => {
    const n = length / samples
    const block = steps.slice(next, next + n)
    next += n
    while (block.length < n) block.push({ tick: 0, arm: 0, jaw: 0, roll: 0, hits: [] })
    return synth.render(block)
  }
}
