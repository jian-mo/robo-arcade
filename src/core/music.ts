/** Render one channel of the selected recording, ducking it at the prize cue. */
export function mixMusic(
  samples: Float32Array,
  start: number,
  song: Float32Array,
  end: number,
  volume = 1,
) {
  for (let j = 0; j < samples.length; j++) {
    const n = start + j
    samples[j] += volume * song[n % song.length] * Math.max(0, Math.min(1, n / 2400, (end - n) / 15000))
  }
}
