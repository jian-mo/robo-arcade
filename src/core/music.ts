import { stages, type Stage } from './stages.ts'
import { RATE } from './sound.ts'

// "After Closing" • original sixteen-bar trio. Keep just one full take in memory.
// The instruments are rendered once, then played back like a tiny sampler.
let bank: { stage: Stage; data: Float32Array<ArrayBuffer> } | undefined
const hz = RATE / 2
function dice(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function stringSample(midi: number, bass: boolean) {
  const random = dice(midi)
  const pcm = new Float32Array(hz * 3)
  const fundamental = 440 * 2 ** ((midi - 69) / 12)
  // Each partial rings out independently. A second, slightly sharp string
  // produces the slow beating under a sustained piano chord.
  const strengths = bass
    ? [0.74, 1, 0.34, 0.19, 0.24, 0.11, 0.055, 0.05, 0.028, 0.03]
    : [1, 0.54, 0.31, 0.1, 0.125, 0.073, 0.048, 0.022, 0.017, 0.012]
  strengths.forEach((amp, k) => {
    const h = k + 1
    const w = (2 * Math.PI * fundamental * h * Math.sqrt(1 + (bass ? 0.000034 : 0.00017) * h * h)) / hz
    const fall = Math.exp(-(bass ? 2.5 + k * 0.49 : 1.23 + k * 0.48) / hz)
    const phase = random() * 2 * Math.PI
    for (const detune of bass ? [1] : [1, 1.0017]) {
      // Damped sinusoid by recurrence, with no trig in the audio loop.
      const a = 2 * Math.cos(w * detune) * fall,
        b = fall * fall
      let last = Math.sin(phase) * amp,
        prev = Math.sin(phase - w * detune) * amp
      for (let n = 0; n < pcm.length; n++) {
        const next = a * last - b * prev
        pcm[n] += next
        prev = last
        last = next
      }
    }
  })
  let thump = 0,
    air = 0
  for (let j = 0; j < pcm.length; j++) {
    const noise = random() * 2 - 1
    thump += (noise - thump) * 0.069
    air += (noise - air) * 0.37
    const hit = Math.max(0, 1 - j / 1300)
    pcm[j] =
      (pcm[j] * (bass ? 0.61 : 0.26) + (thump * 1.3 + air * 0.12) * hit * hit) *
      Math.min(1, j / (bass ? 165 : 95), (pcm.length - j) / 1500)
  }
  return pcm
}
function brushes() {
  const random = dice(34)
  const sweep = new Float32Array(hz * 0.66)
  let hi = 0,
    lo = 0
  for (let j = 0; j < sweep.length; j++) {
    const noise = random() * 2 - 1
    hi += (noise - hi) * 0.49
    lo += (noise - lo) * 0.11
    const t = j / sweep.length
    // Circular stroke with a soft accent where the wires change direction.
    sweep[j] =
      (hi - lo) * Math.min(1, t * 110) * (0.83 * Math.exp(-t * 20) + 0.24 * Math.sin(Math.PI * t) ** 2)
  }
  return sweep
}
let kit: ReturnType<typeof instruments> | undefined
function instruments() {
  return {
    keys: [52, 60, 68, 76].map((n) => stringSample(n, false)),
    bass: stringSample(36, true),
    brush: brushes(),
  }
}
// Bass roots and fifths followed by left-hand voicings, in concert C.
const harmony = [
  [36, 31, 52, 57, 62, 67],
  [33, 40, 49, 55, 60, 64],
  [38, 33, 53, 57, 60, 64],
  [31, 38, 53, 57, 59, 64],
  [40, 35, 50, 55, 59, 64],
  [33, 40, 49, 55, 58, 64],
  [38, 33, 53, 57, 60, 64],
  [31, 35, 53, 56, 59, 62],
  [29, 36, 52, 57, 60, 67],
  [29, 36, 51, 56, 60, 62],
  [28, 35, 52, 55, 59, 62],
  [33, 40, 49, 55, 60, 64],
  [38, 33, 53, 57, 60, 64],
  [31, 38, 53, 57, 59, 64],
  [36, 31, 52, 57, 62, 67],
  [31, 38, 53, 56, 59, 62],
]
// Pairs of swung eighth-note slot and pitch. Leave space for the bass.
const head = [
  [1, 67, 2, 69, 3, 71, 4, 74],
  [0, 73, 3, 69, 5, 67],
  [1, 65, 2, 69, 4, 72, 7, 69],
  [0, 71, 5, 67],
  [0, 64, 3, 67, 4, 71, 5, 74],
  [0, 76, 3, 73, 4, 70, 7, 69],
  [0, 65, 2, 64, 3, 62],
  [2, 62, 3, 65, 5, 68, 7, 71],
  [0, 72, 3, 76, 4, 79],
  [1, 77, 2, 75, 4, 72, 5, 68],
  [0, 67, 2, 71, 3, 72, 5, 74],
  [0, 73, 5, 69],
  [1, 65, 2, 69, 3, 72, 4, 76],
  [0, 74, 2, 71, 5, 69, 7, 67],
  [0, 64, 3, 62, 4, 60],
  [5, 62, 7, 65],
]
const answers = [
  [0, 76, 3, 74, 4, 71, 6, 69],
  [1, 67, 3, 64, 4, 61],
  [0, 62, 3, 65, 5, 69],
  [0, 67, 2, 65, 3, 62, 7, 59],
  [1, 64, 2, 67, 4, 71],
  [0, 70, 3, 69, 4, 67, 7, 64],
  [0, 65, 3, 69, 4, 72],
  [1, 71, 2, 68, 4, 65],
  [0, 69, 2, 72, 5, 76],
  [1, 75, 2, 72, 5, 68, 7, 65],
  [0, 64, 3, 67, 5, 71],
  [1, 73, 2, 76, 4, 79, 7, 76],
  [0, 77, 3, 76, 4, 72, 7, 69],
  [0, 71, 3, 69, 4, 67, 7, 65],
  [0, 64, 4, 67, 5, 69],
  [0, 68, 3, 65, 4, 62],
]
export function tune(stage: Stage) {
  if (bank?.stage === stage) return bank.data
  const i = stages.indexOf(stage),
    random = dice(270 + i)
  const beat = 60 / [78, 86, 92, 80, 88, 102, 94, 108, 84, 76][i]
  const key = [0, -2, 3, -3, 1, -1, 2, 0, -4, 1][i]
  const band = (kit ??= instruments())
  const track = new Float32Array(Math.round(beat * 64 * hz))
  function play(sample: Float32Array, when: number, speed: number, level: number, beats: number) {
    let pos = Math.round(when * beat * hz) % track.length
    const len = Math.min(Math.floor((sample.length - 1) / speed), Math.floor(beats * beat * hz))
    for (let j = 0; j < len; j++) {
      const t = j * speed,
        idx = t | 0
      const v = sample[idx] + (sample[idx + 1] - sample[idx]) * (t - idx)
      track[pos] += v * level * Math.min(1, (len - j) / 2300)
      if (++pos === track.length) pos = 0
    }
  }
  function piano(when: number, midi: number, level: number, length: number) {
    const slot = Math.max(0, Math.min(3, Math.round((midi + key - 52) / 8)))
    play(
      band.keys[slot],
      when + 0.018 + random() * 0.023,
      2 ** ((midi + key - 52 - 8 * slot) / 12),
      level * (0.88 + random() * 0.22),
      length,
    )
  }
  const swing = (slot: number) => slot * 0.5 + (slot % 2) * 0.14
  for (let bar = 0; bar < 16; bar++) {
    const at = bar * 4
    const [root, fifth, ...chord] = harmony[bar]
    const next = harmony[(bar + 1) % 16][0]
    const walking = beat < 0.65 || bar % 4 === 3
    const notes = walking
      ? [root, root + (bar % 2 === 0 ? 2 : 4), fifth, next + (next > fifth ? -1 : 1)]
      : [root, fifth]
    notes.forEach((n, k) =>
      play(
        band.bass,
        at + (4 * k) / notes.length + random() * 0.012,
        2 ** ((n + key - 36) / 12),
        k === 0 ? 0.044 : 0.034,
        walking ? 0.94 : 1.68,
      ),
    )
    const comp = (t: number, gain: number, len: number) =>
      chord.forEach((n, j) => piano(at + t + j * 0.012, n, gain, len))
    comp(bar % 4 === 2 ? 0.64 : 0, 0.015, bar % 3 === 1 ? 1.1 : 2.15)
    if (bar % 4 !== 3) comp(bar % 2 === 0 ? 2.64 : 2, 0.01, 1.12)
    const phrase = (((i * 7 + 3) >> Math.floor(bar / 4)) & 1 ? answers : head)[bar]
    for (let k = 0; k < phrase.length; k += 2) {
      const t = swing(phrase[k])
      piano(
        at + t,
        phrase[k + 1],
        phrase[k] % 2 ? 0.034 : 0.042,
        Math.min(2.9, swing(phrase[k + 2] ?? 8) - t + 0.37),
      )
    }
    for (let b = 0; b < 4; b++) {
      play(band.brush, at + b + random() * 0.016, 0.9 + random() * 0.22, b % 2 ? 0.019 : 0.008, 0.96)
      if (b % 2 && (walking || b === 3)) play(band.brush, at + b + 0.64, 1.6, 0.009, 0.32)
    }
  }
  // Short, diffuse room reflections. Fold tails back into the loop.
  const data = new Float32Array(track.length * 2)
  const tap = (n: number, d: number) => track[n < d ? n + track.length - d : n - d]
  for (let n = 0; n < track.length; n++) {
    data[2 * n] =
      1.04 *
      (track[n] +
        0.135 * tap(n, 733) +
        0.105 * tap(n, 1271) +
        0.074 * tap(n, 2347) +
        0.058 * tap(n, 3671) +
        0.04 * tap(n, 4973))
  }
  for (let n = 1; n < data.length; n += 2) data[n] = (data[n - 1] + (data[n + 1] ?? data[0])) * 0.5
  bank = { stage, data }
  return data
}
export function mixMusic(samples: Float32Array, start: number, song: Float32Array, end: number) {
  for (let j = 0; j < samples.length; j++) {
    const n = start + j
    samples[j] += song[n % song.length] * Math.max(0, Math.min(1, n / 2400, (end - n) / 15000))
  }
}
