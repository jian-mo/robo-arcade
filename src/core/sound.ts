import { HZ, type Frame } from './protocol.ts'

/** Original mono sounds, shared by the audio device and the movie encoder.
 * Every cue is seekable by sample. No sound assets, mic or wall clock. */
export const RATE = 48000
export type Cue = 'arrival' | 'prize' | 'preview'
export type EventTone = { at: number; cue: Cue }
const wave = (cycles: number) => Math.sin(cycles * 2 * Math.PI)
const bank = new Map<Cue, Float32Array<ArrayBuffer>>()

export function soundFor(cue: Cue) {
  const existing = bank.get(cue)
  if (existing) return existing
  const pcm = new Float32Array(
    Math.ceil((cue === 'prize' ? 2.84 : cue === 'arrival' ? 0.82 : 0.48) * RATE),
  )
  function note(at: number, hz: number, amp: number, decay: number, shine = 0.25) {
    const offset = Math.round(at * RATE)
    const cap = Math.min(pcm.length, offset + Math.ceil(RATE * decay * 9))
    for (let i = offset; i < cap; i++) {
      const t = (i - offset) / RATE,
        p = hz * t
      const main = wave(p) + 0.18 * wave(p * 1.003)
      const bell = wave(p * 2.01) + 0.42 * wave(p * 3.98) + 0.19 * wave(p * 5.17)
      const env = Math.min(1, t / 0.0035, (pcm.length - i) / 480)
      pcm[i] += amp * env * (main * Math.exp(-t / decay) + shine * bell * Math.exp((-t * 2.75) / decay))
    }
  }
  if (cue === 'arrival') {
    // The soft thud of the catch tray followed by a two-note toy piano.
    let state = 19476,
      air = 0
    for (let i = 0; i < 0.215 * RATE; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      air = 0.82 * air + 0.18 * (state / 2147483648 - 1)
      const t = i / RATE
      const sweep = 83 * t + 3.25 * (1 - Math.exp(-t / 0.025))
      pcm[i] += (0.37 * wave(sweep) + 0.56 * air) * Math.exp(-32 * t) * Math.min(1, t / 0.002)
    }
    note(0.048, 523.251, 0.179, 0.083, 0.38)
    note(0.125, 783.991, 0.135, 0.13, 0.32)
  } else if (cue === 'prize') {
    // A rising music-box flourish. The final high bell coincides with
    // the last star lighting up over the ticket.
    for (const [at, hz, gain, decay] of [
      [0, 392, 0.14, 0.17],
      [0.01, 523.251, 0.145, 0.19],
      [0.133, 659.255, 0.16, 0.163],
      [0.258, 783.991, 0.187, 0.205],
      [0.42, 1046.502, 0.15, 0.248],
      [0.55, 987.767, 0.104, 0.178],
      [0.661, 1174.659, 0.095, 0.205],
      [0.84, 523.251, 0.138, 0.32],
      [0.852, 783.991, 0.084, 0.3],
      [0.875, 1318.51, 0.126, 0.362],
      [1.084, 1567.98, 0.052, 0.178],
      [1.22, 2093, 0.033, 0.21],
      [1.576, 1567.98, 0.031, 0.148],
      [1.688, 2093, 0.023, 0.149],
    ])
      note(at, hz, gain, decay, 0.31)
  } else note(0, 783.991, 0.118, 0.078)
  bank.set(cue, pcm)
  return pcm
}

/** Trigger only the first valid release. Oscillating contacts can move the
 * released flag back and forth before a run is actually won. */
export function rewardEvents(frames: Pick<Frame, 'tick' | 'phase' | 'released'>[]) {
  const result: EventTone[] = []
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
