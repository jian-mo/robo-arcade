import { rabbit, stuffing } from './stuffing.ts'
import type { Stage } from '../core/stages.ts'
import type { Vec } from '../core/protocol.ts'

export const props = (s: Stage) =>
  s === 'search' ? 11 : s === 'bowling' ? 4 : s === 'train' ? 2 : s === 'star' ? 1 : 0
const wiggle = (seed: number) => (seed === 1 ? 0 : Math.sin(seed * 17.55))
function pile(seed: number) {
  const at = seed === 1 ? 5 : [1, 2, 5, 6, 9, 10][seed % 6]
  const places = Array.from({ length: 12 }, (_, i) => ({
    x: 0.47 + (Math.floor(i / 4) - 1) * 0.086 + wiggle(seed + i) * 0.004,
    y: -0.275 + (i % 4) * 0.092 + wiggle(seed + i + 3) * 0.005,
    angle: wiggle(seed + i + 6) * 0.4,
  }))
  const [target] = places.splice(at, 1)
  return { target, places }
}
export const hidingPlace = (seed: number) => pile(seed).target
export const cars = (seed: number) =>
  [1, -1].map((sign, i) => ({
    x: 0.47 + sign * 0.083 + wiggle(seed) * 0.016,
    y: -0.158 + sign * 0.045 * wiggle(seed),
    angle: sign * (i ? 0.48 : 0.32) + wiggle(seed) * 0.15,
  }))
export const berths = [0.522, 0.418]
export const trackY = 0.186
export const pinSites: Vec[] = [
  [0.47, 0.19, 0.17],
  [0.448, 0.234, 0.17],
  [0.492, 0.234, 0.17],
]
export const ballSpot = (seed: number): Vec => [
  0.47 + (((seed - 1) % 7) - ((seed - 1) % 7 > 3 ? 7 : 0)) * 0.003,
  -0.119,
  0.18,
]
export const starPoint = (seed: number): Vec => [
  0.53 + wiggle(seed) * 0.024,
  -0.18 + wiggle(seed) * 0.03,
  0.119,
]
export const tree: Vec = [0.46, 0.169, 0.245]
export const lane = [
  { p: [0.47, -0.2, 0.116] as Vec, h: [0.109, 0.144, 0.016] as Vec, angle: 0 },
  { p: [0.47, 0.013, 0.123] as Vec, h: [0.109, 0.07, 0.005] as Vec, angle: -Math.atan(0.008 / 0.138) },
  { p: [0.47, 0.226, 0.112] as Vec, h: [0.109, 0.144, 0.012] as Vec, angle: 0 },
]
const geom = (type: string, p: number[], size: number[], params = '') =>
  '<geom type="' + type + '" pos="' + p.join(' ') + '" size="' + size.join(' ') + '" ' + params + '/>'
const block = (p: number[], h: number[], params = '') => geom('box', p, h, params)
const free = (name: string, p: Vec, shapes: string, angle = 0) =>
  '<body name="' +
  name +
  '" pos="' +
  p.join(' ') +
  '" euler="0 0 ' +
  angle +
  '"><freejoint/>' +
  shapes +
  '</body>'
const wrap = 'friction="1.12 .004 .0002" condim="4" solref=".008 1" priority="1"'
export function missionXML(stage: Stage, seed: number, soft = false) {
  if (stage === 'search')
    return pile(seed)
      .places.map(({ x, y, angle }, i) =>
        free(
          'friend' + i,
          [x, y, 0.128],
          block([0, 0, -0.009], [0.023, 0.024, 0.017], 'mass=".042" solref=".013 1"') +
            (soft && rabbit(i)
              ? geom('ellipsoid', [0, 0, 0.026], [0.036, 0.026, 0.035], 'mass=".019" solref=".014 1"')
              : geom('ellipsoid', [0, 0, 0.026], [0.036, 0.037, 0.035], 'mass=".027" solref=".014 1"')) +
            [-1, 1].map((d) => geom('sphere', [0, d * 0.029, 0.045], [0.012], 'mass=".002"')).join('') +
            (soft && rabbit(i) ? stuffing(true) : ''),
          angle,
        ),
      )
      .join('')
  if (stage === 'train') {
    const bed = block([0.47, trackY, 0.105], [0.126, 0.055, 0.005])
    const guides = [-1, 1]
      .map(
        (s) =>
          block([0.47, trackY + s * 0.035, 0.116], [0.122, 0.004, 0.006]) +
          block([0.47 + s * 0.111, trackY, 0.116], [0.005, 0.032, 0.006]),
      )
      .join('')
    return (
      bed +
      guides +
      cars(seed)
        .map((p, i) =>
          free(
            'car' + i,
            [p.x, p.y, 0.129],
            block([0, 0, 0], [0.042, 0.023, 0.026], 'mass=".078" ' + wrap) +
              geom('cylinder', [0.027, 0, 0.032], [0.009, 0.007], 'mass=".003"') +
              block([-0.018, 0, 0.029], [0.02, 0.021, 0.004], 'mass=".007"'),
            p.angle,
          ),
        )
        .join('')
    )
  }
  if (stage === 'bowling') {
    const ramp = lane
      .map(({ p, h, angle }) => block(p, h, 'euler="' + angle + ' 0 0" friction=".68 .0005 .00001"'))
      .join('')
    const ball = free(
      'ball',
      ballSpot(seed),
      geom(
        'sphere',
        [0, 0, 0],
        [0.047],
        'mass=".145" solref=".005 1" friction=".12 .0001 .00001" priority="3"',
      ),
    )
    return (
      ramp +
      ball +
      pinSites
        .map((p, i) =>
          free(
            'pin' + i,
            p,
            geom('cylinder', [0, 0, -0.03], [0.009, 0.014], 'mass=".011"') +
              geom('sphere', [0, 0, -0.013], [0.019], 'mass=".009"') +
              geom('cylinder', [0, 0, 0.008], [0.009, 0.017], 'mass=".004"') +
              geom('sphere', [0, 0, 0.032], [0.013], 'mass=".006"'),
          ),
        )
        .join('')
    )
  }
  if (stage === 'star') {
    const [x, y, z] = tree
    const base =
      geom('cylinder', [x, y, 0.12], [0.051, 0.02]) +
      [
        [0.158, 0.082, 0.02],
        [0.19, 0.063, 0.017],
        [0.219, 0.043, 0.014],
        [z - 0.006, 0.035, 0.006],
        [z + 0.014, 0.006, 0.014],
      ]
        .map(([h, r, d]) => geom('cylinder', [x, y, h], [r, d]))
        .join('')
    const collar = Array.from({ length: 8 }, (_, i) => {
      const a = (Math.PI * i) / 4
      return block(
        [0.022 * Math.cos(a), 0.022 * Math.sin(a), 0],
        [0.007, 0.011, 0.017],
        wrap + ' mass=".008" euler="0 0 ' + a + '"',
      )
    }).join('')
    return base + free('star', starPoint(seed), collar)
  }
  return ''
}
const upright = (q: ArrayLike<number>, j: number) => 1 - 2 * (q[j + 4] ** 2 + q[j + 5] ** 2)
export function trainCount(q: ArrayLike<number>) {
  return berths.filter((x, i) => {
    const j = 23 + i * 7
    return (
      Math.abs(q[j] - x) < 0.016 &&
      Math.abs(q[j + 1] - trackY) < 0.01 &&
      Math.abs(q[j + 2] - 0.136) < 0.003 &&
      upright(q, j) > 0.98 &&
      1 - 2 * (q[j + 5] ** 2 + q[j + 6] ** 2) > Math.cos(Math.PI / 15)
    )
  }).length
}
export const downPins = (q: ArrayLike<number>) => [30, 37, 44].filter((j) => upright(q, j) < 0.45).length
export function crowned(q: ArrayLike<number>) {
  return (
    Math.hypot(q[23] - tree[0], q[24] - tree[1]) < 0.011 &&
    Math.abs(q[25] - tree[2] - 0.017) < 0.003 &&
    upright(q, 23) > 0.986
  )
}
