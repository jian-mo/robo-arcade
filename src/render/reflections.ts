import * as T from 'three'
import { box, solid } from './geometry'
import type { Vec } from '../core/protocol'

// The robot and the shop use Z-up. Capture an HDR light stage once, with
// the window on -X and brass shelf strips at each side. Rough surfaces
// integrate the whole room. Curved metal resolves the individual windows.
export function shopReflections() {
  const env = new T.Scene()
  env.background = new T.Color('#514036')
  const card = (p: Vec, size: Vec, color: string, brightness: number) => {
    const m = solid(color)
    m.color.multiplyScalar(brightness)
    box(env, p, size, m)
  }
  card([0, 0, -3], [20, 20, 0.1], '#733c32', 0.75)
  card([0, 0, 7], [20, 20, 0.1], '#fff0d6', 0.64)
  card([4.5, -2, 3], [0.05, 3.2, 4.9], '#fff5ed', 4.7)
  card([4.5, 2.6, 1], [0.05, 0.65, 4.8], '#fff6e6', 6.5)
  card([1, 0.4, 6], [4.1, 3.2, 0.1], '#fff0df', 4.5)
  for (const s of [-1, 1]) {
    card([-4, s * 1.72, 1.62], [0.08, 3.31, 4.64], '#b3dbff', 3.2)
    card([0, s * 4, 1.8], [8, 0.1, 7], '#7d4433', 0.66)
    for (const h of [0.1, 1.55, 3]) card([0, s * 3.95, h], [7.5, 0.08, 0.16], '#ffbf73', 7)
    card([-2, s * 3.8, 1.46], [0.45, 0.06, 3.2], '#ffdb8b', 9)
  }
  return env
}
