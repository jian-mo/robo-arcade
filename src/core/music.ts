import { stages, type Stage } from './stages.ts'
import { RATE } from './sound.ts'
// Ten arrangements share a pickup figure, with a different orchestration
// in each chapter. One circular PCM buffer is enough for the longest take.
let bank: { stage: Stage; data: Float32Array<ArrayBuffer> } | undefined
const sine = Float32Array.from({ length: 4096 }, (_, i) => Math.sin((i * Math.PI) / 2048))
export function tune(stage: Stage) {
  if (bank?.stage === stage) return bank.data
  const i = stages.indexOf(stage)
  const beat = 60 / [84, 93, 101, 110, 95, 119, 106, 124, 88, 80][i]
  const key = [60, 62, 60, 65, 62, 60, 65, 62, 60, 60][i]
  const track = new Float32Array(Math.round(beat * 32 * RATE))
  const chords = [
    [0, 4, 7],
    [-3, 0, 4],
    [-5, -1, 2],
    [-7, -3, 0],
    [-8, -5, 0],
    [-3, 0, 4],
    [-5, -1, 2],
    [0, 4, 7],
  ]
  const phrase = [
    [7, 12, 16, 14, 12],
    [4, 7, 12, 16, 19],
    [14, 11, 7, 9, 11],
    [12, 9, 5, 7, 9],
    [16, 12, 7, 12, 16],
    [9, 12, 16, 19, 16],
    [14, 11, 7, 11, 14],
    [12, 7, 4, 7, 12],
  ]
  function note(when: number, pitch: number, gain: number, length: number, timbre: number) {
    const start = Math.round(when * RATE * beat)
    const step = (4096 * 440 * 2 ** ((pitch + key - 69) / 12)) / RATE
    const count = Math.floor(length * beat * RATE)
    let level = 1
    const loss = Math.exp(-(timbre === 3 ? 1.5 : 5.8) / count)
    const onset = timbre === 3 ? 3300 : 220
    for (let j = 0; j < count; j++) {
      const p = j * step
      const fundamental = sine[p & 4095]
      const partial =
        sine[(p * 2.001) & 4095] * 0.21 +
        sine[(p * (timbre === 1 ? 3.98 : 3)) & 4095] * (timbre === 0 ? 0.05 : 0.16) * level
      track[(start + j) % track.length] +=
        gain * level * Math.min(1, j / onset, (count - j) / 1300) * (fundamental + partial)
      level *= loss
    }
  }
  for (let bar = 0; bar < 8; bar++) {
    const at = bar * 4,
      chord = chords[bar]
    const melody = phrase[bar]
    const times = [0, 0.5, 1, 2, 3]
    const swing = i === 5 || i === 7 ? 0.14 : 0
    const shift = bar % 2 === 0 ? i % 3 : 0
    for (let j = 0; j < 5; j++) {
      if ((j === 1 && bar % 2 === 1) || (j === 4 && bar === 7)) continue
      const pitch = melody[(j + shift) % 5]
      const t = at + times[j] + (j === 1 ? swing : 0)
      note(t, pitch, 0.046 - (j % 2) * 0.016, i < 3 ? 1.9 : 1.25, i === 6 || i === 7 ? 2 : 1)
      if (i === 9 || (j === 2 && i === 4)) note(t + 0.018, pitch + 12, 0.012, 1.9, 1)
    }
    note(at, chord[0] - 12, 0.039, 2.4, 0)
    note(at + 2, chord[2] - 12, 0.027, 1.65, 0)
    for (let j = 0; j < 3; j++) {
      if (i < 3 || i > 7) note(at + j * 0.035, chord[j], 0.013, 3.8, 3)
      else for (const b of [1, 3]) note(at + b + 0.01 * j, chord[j], 0.018, 0.75, 2)
    }
    if (i >= 3)
      for (let j = 0; j < 4; j++) note(at + j + 0.52 + swing, chord[(j + i) % 3] + 12, 0.011, 0.52, 1)
  }
  bank = { stage, data: track }
  return track
}
export function mixMusic(samples: Float32Array, start: number, song: Float32Array, end: number) {
  for (let j = 0; j < samples.length; j++) {
    const n = start + j
    samples[j] += song[n % song.length] * Math.max(0, Math.min(1, n / 2400, (end - n) / 15000))
  }
}
