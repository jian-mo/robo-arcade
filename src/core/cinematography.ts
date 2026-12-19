import { HZ, world, clamp, type Vec, type Frame } from './protocol.ts'
import { track } from '../physics/launch.ts'

export type Shot = { eye: Vec; subject: Vec; width: number }
const camera = (eye: Vec, subject: Vec, width: number): Shot => ({ eye, subject, width })
// A cut on a physical event is stable when seeking or encoding at another rate.
export function direct(f: Frame): Shot {
  const time = f.tick / HZ,
    drift = Math.sin(time * 0.65),
    v = f.launch
  if (v) {
    const [x, y, z] = track(v.s)
    if (v.mode === 'chiming')
      return camera(
        [0.94, -0.21 - 0.1 * v.marble, 0.357],
        [0.591, -0.361, 0.212 - 0.03 * v.marble],
        0.425,
      )
    if (v.mode === 'arriving' || v.mode === 'home') {
      const focus = x + v.train
      return camera(
        [0.886, 0.354 - 0.07 * v.train, 0.31],
        [focus + 0.019, y, z + 0.042],
        0.49 - 0.27 * v.train,
      )
    }
    if (v.mode === 'snow') return camera([0.735, 0.298, 0.414], [0.307, 0.378, 0.2], 0.45)
    if (v.mode === 'running' || v.mode === 'short' || v.mode === 'returning')
      return camera([0.925, 0.006, 0.52], [0.318, y * 0.32, 0.185], 0.84)
    return camera([1.06, -0.214 + 0.026 * drift, 0.51], [0.426, -0.14, 0.192], 0.89 - 0.055 * drift)
  }
  if (f.rig) {
    const [x, y, z] = world(f.tool)
    return camera(
      [1.13, 0.14 * drift, 0.55],
      [0.446 + 0.2 * (x - 0.44), 0.38 * y, 0.17 + 0.22 * (z - 0.17)],
      0.89,
    )
  }
  if (f.stage === 'bowling')
    return camera([0.975, -0.49 + 0.05 * drift, 0.55], [0.47, 0.04, 0.164], 0.883)
  if (f.stage === 'chimes') return camera([1.23, 0.2 * drift, 0.6], [0.44, 0, 0.178], 1.16)
  const [x, y, z] = world(f.tool)
  if (f.stage === 'train' || f.stage === 'star' || f.stage === 'wind')
    return camera([1.14, 0.1 * drift, 0.55], [0.445, 0.32 * y, 0.218], 0.816)
  const body = f.bodies
  const carried = clamp((body[79] - 0.13) * 9, 0, 1)
  const target: Vec = [
    clamp(x * 0.5 + body[77] * 0.5, 0.275, 0.667),
    clamp(y * 0.54 + body[78] * 0.46, -0.365, 0.365),
    clamp((z + body[79]) * 0.5, 0.145, 0.34),
  ]
  return camera(
    [target[0] + 0.52, target[1] + 0.06 * drift, target[2] + 0.218],
    target,
    (f.stage === 'search' ? 0.66 : 0.53) - 0.1 * carried,
  )
}
