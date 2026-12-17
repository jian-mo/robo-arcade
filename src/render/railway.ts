import * as T from 'three'
import { box, oval, standard, solid, add } from './geometry'
import { mergeDecor } from './holiday'
import { railStage, departureAt } from '../core/delivery'
import type { Frame } from '../core/protocol'

// A miniature street between the rear lip and the snowy shop window.
// The rail vanishes under an overpass before the scenic backing.
export function streets(
  parent: T.Group,
  gate: T.Group,
  brass: T.Material,
  pine: T.Material,
  red: T.Material,
) {
  const village = new T.Group()
  const track = new T.Group()
  const extension = new T.Group()
  parent.add(village, track, extension)
  const slate = standard('#1c2b3a'),
    brick = standard('#89372b'),
    cream = standard('#e4c393')
  const snow = standard('#ecf4ff', 0.92)
  const light = solid('#ffce76')
  light.color.multiplyScalar(1.7)
  const window = solid('#ffb94e')
  const y = 0.19
  box(village, [-0.377, y, 0.056], [1.02, 0.292, 0.084], slate, 0.006)
  // Tall shop fronts tucked behind the station, with lit, recessed windows.
  for (let i = 0; i < 6; i++) {
    const x = -0.092 - i * 0.121,
      h = [0.114, 0.153, 0.125, 0.187, 0.137, 0.155][i]
    const wall = [brick, pine, cream][i % 3]
    const side = 0.387
    box(village, [x, side, 0.098 + h / 2], [0.116, 0.109, h], wall, 0.002)
    box(village, [x, side, 0.098 + h], [0.122, 0.118, 0.014], slate, 0.002)
    box(village, [x, side, 0.107 + h], [0.124, 0.12, 0.01], snow, 0.004)
    box(village, [x + 0.031, side + 0.016, 0.12 + h], [0.018, 0.02, 0.035], brick, 0.001)
    for (const k of [-1, 0, 1]) {
      const dx = x + k * 0.033
      for (const z of [0.13, 0.165, ...(h > 0.145 ? [0.202] : [])]) {
        box(village, [dx, 0.331, z], [0.023, 0.005, 0.028], slate)
        box(village, [dx, 0.328, z], [0.016, 0.002, 0.021], (i + k) % 3 ? window : cream)
        box(village, [dx, 0.326, z + 0.002], [0.018, 0.002, 0.002], slate)
      }
    }
    for (let j = -3; j <= 3; j++)
      box(village, [x + 0.016 * j, 0.317, 0.15], [0.016, 0.03, 0.006], j % 2 ? red : cream).rotation.x =
        0.24
  }
  for (const x of [-0.044, -0.26, -0.49]) {
    box(village, [x, 0.311, 0.154], [0.005, 0.005, 0.111], slate)
    oval(village, [x, 0.311, 0.211], [0.011, 0.011, 0.016], light, 12)
    box(village, [x, 0.311, 0.226], [0.026, 0.026, 0.005], slate, 0.002)
    box(village, [x, 0.311, 0.23], [0.021, 0.021, 0.004], snow, 0.001)
  }
  // Covered exit and a pair of snow banks.
  for (const sign of [-1, 1]) {
    box(village, [-0.585, y + 0.15 * sign, 0.213], [0.305, 0.037, 0.23], brick, 0.003)
    box(village, [-0.37, y + 0.126 * sign, 0.104], [0.795, 0.018, 0.014], snow, 0.006)
  }
  box(village, [-0.585, y, 0.336], [0.31, 0.352, 0.034], pine, 0.005)
  box(village, [-0.585, y, 0.355], [0.319, 0.36, 0.014], snow, 0.006)
  box(village, [-0.427, y, 0.332], [0.009, 0.337, 0.005], brass)
  for (let i = -5; i <= 5; i++)
    oval(village, [-0.422, y + 0.028 * i, 0.317], [0.004, 0.005, 0.005], light, 10)
  box(village, [-0.545, y, 0.21], [0.014, 0.267, 0.226], standard('#0a1722'))
  mergeDecor(village)
  const rails = (g: T.Group, a: number, b: number) => {
    for (let x = a + 0.012; x < b; x += 0.027) box(g, [x, 0, 0.102], [0.009, 0.161, 0.004], slate)
    for (const s of [-1, 1]) {
      box(g, [(a + b) / 2, s * 0.035, 0.106], [b - a, 0.006, 0.008], brass)
    }
    mergeDecor(g)
  }
  rails(track, -0.86, 0.141)
  rails(extension, 0.141, 0.383)
  // Green signal is driven by the gate, never by input or a timer in the controller.
  const signal = solid('#bc3333')
  const lamp = add(village, new T.SphereGeometry(0.009, 12, 8), signal, [0.074, 0.334, 0.21])
  box(village, [0.074, 0.334, 0.152], [0.008, 0.008, 0.113], slate)
  return (f: Frame, seconds = 0) => {
    const path = departureAt(f.stage, seconds, f.mechanism)
    village.visible = track.visible = railStage(f.stage)
    extension.visible = f.stage === 'train' || (f.stage === 'express' && seconds > 0)
    gate.position.z = -0.061 * path.gate
    signal.color.set(path.gate > 0.9 ? '#7bffac' : '#ff7054')
    lamp.visible = railStage(f.stage)
    for (const group of [track, extension]) {
      group.position.y = f.stage === 'express' ? 0.184 : 0.186
      group.scale.y = f.stage === 'express' ? 0.06 / 0.035 : 1
    }
    extension.scale.x = f.stage === 'train' ? 0.84 : 1
    extension.position.x = 0.141 * (1 - extension.scale.x)
    extension.position.z = f.stage === 'express' ? -0.014 * (1 - path.gate) : 0
  }
}
