// SI dimensions shared by the solver, renderer and goal checks.
import { clockXML } from './clockwork.ts'
import { missionXML, props } from './missions.ts'
import { arena, clamp, type ChuteState, type Vec } from '../core/protocol.ts'
import { isMechanism, type Stage } from '../core/stages.ts'
const { center, table, front, back, goal } = arena
export const bell = { x: 0.45, y: -0.065, z: table + 0.065, radius: 0.064, half: 0.011 }
export const fence = { x: (front + back) / 2, y: 0.07, width: front - back, depth: 0.021, height: 0.082 }
export const chimney = { inner: 0.058, outer: 0.095, height: 0.084 }
export const wagon = {
  x: center,
  y: 0.184,
  z: table + 0.017,
  halfX: 0.073,
  halfY: 0.084,
  wall: 0.008,
  base: 0.01,
  rail: 0.057,
}
export const sleigh = {
  x: center,
  y: goal,
  z: table + 0.014,
  halfX: 0.113,
  halfY: 0.1,
  wall: 0.009,
  base: 0.01,
  rail: 0.056,
}
export const gifts = [
  { x: center + 0.08, y: -0.142, half: [0.025, 0.024, 0.028] as Vec, mass: 0.061 },
  { x: center - 0.08, y: -0.132, half: [0.028, 0.027, 0.032] as Vec, mass: 0.094 },
] as const
export function parcels(seed: number) {
  const n = seed === 1 ? 0 : Math.sin(seed * 0.997)
  return gifts.map((p, i) => ({
    ...p,
    x: p.x + 0.018 * n,
    y: p.y + (i === 0 ? 0.04 : -0.035) * n,
    angle: n * (i === 0 ? 0.23 : -0.28),
  }))
}
export const solidDeck = (stage: Stage) =>
  isMechanism(stage) ||
  stage === 'launch' ||
  stage === 'chimes' ||
  stage === 'bell' ||
  stage === 'express' ||
  stage === 'wind' ||
  stage === 'sleigh' ||
  stage === 'bowling' ||
  stage === 'train' ||
  stage === 'star'
export const taskDims = (stage: Stage) =>
  stage === 'launch'
    ? [5, 5]
    : stage === 'chimes'
      ? [6, 6]
      : stage === 'star'
        ? [2, 8]
        : props(stage)
          ? [props(stage), 7 * props(stage)]
          : stage === 'sleigh'
            ? [2, 14]
            : stage === 'bell' || stage === 'express' || stage === 'wind'
              ? [1, 1]
              : [0, 0]
export type Piece = { name: string; p: Vec; h: Vec }
const part = (name: string, p: Vec, h: Vec): Piece => ({ name, p, h })
export function walls(
  x: number,
  y: number,
  z: number,
  hx: number,
  hy: number,
  w: number,
  height: number,
) {
  const parts: Piece[] = []
  for (const side of [-1, 1]) {
    parts.push(
      part(
        'end' + (side > 0 ? 'R' : 'L'),
        [x, y + side * (hy - w / 2), z + height / 2],
        [hx, w / 2, height / 2],
      ),
    )
    parts.push(
      part(
        'rail' + (side > 0 ? 'F' : 'B'),
        [x + side * (hx - w / 2), y, z + height / 2],
        [w / 2, hy - w, height / 2],
      ),
    )
  }
  return parts
}
export function basket(b: typeof wagon, local = false) {
  const [x, y, z] = local ? [0, 0, 0] : [b.x, b.y, b.z]
  return [
    part('floor', [x, y, z + b.base / 2], [b.halfX, b.halfY, b.base / 2]),
    ...walls(x, y, z + b.base, b.halfX, b.halfY, b.wall, b.rail),
  ]
}
export function obstacles(stage: Stage): Piece[] {
  if (stage === 'crossing')
    return [
      part(
        'candy',
        [fence.x, fence.y, table + fence.height / 2],
        [fence.width / 2, fence.depth / 2, fence.height / 2],
      ),
    ]
  if (stage === 'chimney')
    return walls(
      center,
      goal,
      table,
      chimney.outer,
      chimney.outer,
      chimney.outer - chimney.inner,
      chimney.height,
    )
  if (stage === 'sleigh') return basket(sleigh)
  if (stage === 'wind')
    return [
      ...basket(sleigh),
      ...gifts.map((g, i) =>
        part(
          'cargo' + i,
          [sleigh.x + (i ? -0.05 : 0.05), sleigh.y, sleigh.z + sleigh.base + g.half[2]],
          g.half,
        ),
      ),
    ]
  return []
}
const geom = (p: Piece) =>
  '<geom name="shop_' +
  p.name +
  '" type="box" pos="' +
  p.p.join(' ') +
  '" size="' +
  p.h.join(' ') +
  '" friction=".85 .004 .0002"/>'
export function fixtureXML(stage: Stage, seed: number, soft = false): string {
  if (props(stage))
    return missionXML(stage, seed, soft) + (stage === 'star' ? fixtureXML('bell', seed) : '')
  if (stage === 'bell')
    return `<geom name="bellBase" type="cylinder" pos="${bell.x} ${bell.y} ${table + 0.017}" size=".075 .017"/>
    <body name="button" gravcomp="1" pos="${bell.x} ${bell.y} ${bell.z}">
    <joint name="spring" type="slide" axis="0 0 1" limited="true" range="-.014 .0002" stiffness="505" damping="8"/>
    <geom name="bell" type="cylinder" size="${bell.radius} ${bell.half}" mass=".08" solref=".006 1"/></body>`
  if (stage === 'express')
    return `<body name="wagon" pos="${wagon.x} ${wagon.y} ${wagon.z}">
    <joint name="track" type="slide" axis="0 1 0" limited="true" range="-.118 .118" damping="1.2"/>
    <inertial mass=".68" pos="0 0 .025" diaginertia=".0021 .0016 .0033"/>${basket(wagon, true).map(geom).join('')}</body>`
  const pieces = obstacles(stage).map(geom).join('')
  if (stage === 'wind') return pieces + clockXML(seed)
  if (stage !== 'sleigh') return pieces
  return (
    pieces +
    parcels(seed)
      .map(
        ({ x, y, half, mass, angle }, i) =>
          `<body name="present${i}" pos="${x} ${y} ${table + half[2] + 0.001}" euler="0 0 ${angle}"><freejoint/><geom type="box" name="wrapping${i}" size="${half.join(' ')}" mass="${mass}" friction="1.02 .004 .0003" condim="4" solref=".009 1" solimp=".8 .96 .008" priority="1"/></body>`,
      )
      .join('')
  )
}
// The motor follows a spring-damper reference. Impacts can displace or slow the car.
export function motor(time: number, position: number, velocity: number) {
  const w = (2 * Math.PI) / 3.8
  return clamp(
    480 * (0.114 * Math.sin(w * time) - position) + 34 * (0.114 * w * Math.cos(w * time) - velocity),
    -12,
    12,
  )
}
export function inWagon(q: ArrayLike<number>, touching: boolean, car = 23): ChuteState {
  const x = Math.abs(q[9] - wagon.x),
    y = Math.abs(q[10] - wagon.y - q[car])
  const h = q[11] - (wagon.z + wagon.base)
  if (x > wagon.halfX + 0.02 || y > wagon.halfY + 0.02 || h > 0.1) return 'outside'
  if (touching) return 'held'
  if (
    x > wagon.halfX - wagon.wall - 0.01 ||
    y > wagon.halfY - wagon.wall - 0.01 ||
    h < 0.009 ||
    h > 0.051
  )
    return 'edge'
  return 'settling'
}
export function packedCount(q: ArrayLike<number>) {
  let count = 0
  for (const offset of [23, 30]) {
    const x = Math.abs(q[offset] - sleigh.x),
      y = Math.abs(q[offset + 1] - sleigh.y)
    const h = q[offset + 2] - (sleigh.z + sleigh.base)
    if (
      x < sleigh.halfX - sleigh.wall - 0.012 &&
      y < sleigh.halfY - sleigh.wall - 0.012 &&
      h > 0.014 &&
      h < 0.054
    )
      count++
  }
  return count
}
