// Each channel is a pure function. Reordering calls or changing camera rate
// cannot alter a score. Layout 1 is the nominal calibration fixture.
export function jitter(seed: number, channel: number) {
  if (seed === 1) return 0
  let x = seed ^ Math.imul(channel, 0x9e3779b9)
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1
}
