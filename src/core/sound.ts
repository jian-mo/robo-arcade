import { HZ, type Frame } from './protocol.ts'

/** Original mono sounds, shared by the audio device and the movie encoder.
 * Every cue is seekable by sample. No sound assets, mic or wall clock. */
export const RATE = 48000
export type Cue = 'arrival' | 'prize' | 'preview' | 'whistle'
export type EventTone = { at: number; cue: Cue }
const wave = (cycles: number) => Math.sin(cycles * 2 * Math.PI)
const bank = new Map<Cue, Float32Array<ArrayBuffer>>()

export function soundFor(cue: Cue) {
  const existing = bank.get(cue)
  if (existing) return existing
  const pcm = new Float32Array(
    Math.ceil((cue === 'prize' ? 1.68 : cue === 'arrival' ? 0.82 : 0.48) * RATE),
  )
  function note(at: number, hz: number, amp: number, decay: number, shine = 0.25) {
    const offset = Math.round(at * RATE)
    const cap = Math.min(pcm.length, offset + Math.ceil(RATE * decay * 9))
    for (let i = offset; i < cap; i++) {
      const t = (i - offset) / RATE,
        p = hz * t
      const main = wave(p) + 0.18 * wave(p * 1.003)
      const bell = wave(p * 2.01) + 0.42 * wave(p * 3.98) + 0.19 * wave(p * 5.17)
      const env = Math.sin((Math.min(1, t / 0.015, (pcm.length - i) / 4800) * Math.PI) / 2) ** 2
      pcm[i] += amp * env * (main * Math.exp(-t / decay) + shine * bell * Math.exp((-t * 2.75) / decay))
    }
  }
  if (cue === 'whistle') {
    // Two breathy puffs from a miniature steam whistle.
    for (const [start, length] of [
      [0, 0.128],
      [0.18, 0.286],
    ]) {
      for (let i = 0; i < length * RATE; i++) {
        const t = i / RATE
        const env = Math.sin((Math.min(1, t / 0.026, (length - t) / 0.058) * Math.PI) / 2) ** 2
        const p = t - 0.003 * (1 - Math.exp(-t * 45)) + 0.00013 * wave(t * 5)
        pcm[Math.floor(start * RATE) + i] +=
          env *
          (0.039 * wave(523 * p) +
            0.028 * wave(661 * p) +
            0.014 * wave(792 * p) +
            0.008 * wave(1045 * p))
      }
    }
  } else if (cue === 'arrival') {
    // The soft thud of the catch tray followed by a two-note toy piano.
    let state = 19476,
      air = 0
    for (let i = 0; i < 0.215 * RATE; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      air = 0.82 * air + 0.18 * (state / 2147483648 - 1)
      const t = i / RATE
      const sweep = 83 * t + 3.25 * (1 - Math.exp(-t / 0.025))
      pcm[i] += (0.098 * wave(sweep) + 0.072 * air) * Math.exp(-32 * t) * Math.min(1, t / 0.002)
    }
    note(0.048, 329.628, 0.042, 0.086, 0.065)
    note(0.145, 391.995, 0.036, 0.115, 0.06)
  } else if (cue === 'prize') {
    // Felt mallets, a low sustained tonic and a short, rounded resolution.
    // Keep the high partials below the level of the workshop music.
    note(0, 261.626, 0.032, 0.29, 0.065)
    note(0.035, 329.628, 0.044, 0.18, 0.078)
    note(0.216, 391.995, 0.049, 0.193, 0.086)
    note(0.485, 523.251, 0.05, 0.257, 0.072)
    note(0.49, 195.998, 0.023, 0.226, 0.055)
    note(0.52, 329.628, 0.016, 0.235, 0.038)
  } else note(0, 391.995, 0.064, 0.083, 0.075)
  bank.set(cue, pcm)
  return pcm
}

/** Trigger only the first valid release. Oscillating contacts can move the
 * released flag back and forth before a run is actually won. */
export function rewardEvents(frames: Pick<Frame, 'tick' | 'phase' | 'released' | 'whistleTick'>[]) {
  const result: EventTone[] = []
  let whistle = 0
  for (const f of frames)
    if (f.whistleTick && f.whistleTick > whistle) {
      whistle = f.whistleTick
      result.push({ at: whistle / HZ, cue: 'whistle' })
    }
  const drop = frames.find((f) => f.released)
  if (drop) result.push({ at: drop.tick / HZ, cue: 'arrival' })
  const end = frames.at(-1)
  if (end?.phase === 'won') result.push({ at: end.tick / HZ, cue: 'prize' })
  return result
}

export function mixBlock(out: Float32Array, start: number, events: EventTone[]) {
  out.fill(0)
  for (const { at, cue } of events) {
    const first = Math.round(at * RATE) - start
    if (first >= out.length) continue
    const pcm = soundFor(cue)
    for (let i = Math.max(0, first), end = Math.min(out.length, first + pcm.length); i < end; i++)
      out[i] += pcm[i - first]
  }
}
