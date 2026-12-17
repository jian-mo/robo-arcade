import { hidingPlace } from './missions.ts'
import panda from '../assets/panda.json'
import { arena, validSeed } from '../core/protocol.ts'
import type { Stage } from '../core/stages.ts'
import { fixtureXML, solidDeck } from './workshop.ts'

const { center, goal, half, side, front, back, table } = arena
export type Block = { name: string; center: number[]; half: number[] }
function slab(
  name: string,
  x1: number,
  x2: number,
  y1: number,
  y2: number,
  z1: number,
  z2: number,
): Block {
  return {
    name,
    center: [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2],
    half: [(x2 - x1) / 2, (y2 - y1) / 2, (z2 - z1) / 2],
  }
}
// One source of truth for the visible cabinet and the collision surfaces.
export const blocks = [
  slab('playfield', back, front, -side, goal - half, -0.06, table),
  slab('rim', back, front, goal + half, side, -0.06, table),
  slab('north', back, center - half, goal - half, goal + half, -0.06, table),
  slab('south', center + half, front, goal - half, goal + half, -0.06, table),
  slab('catch', center - half, center + half, goal - half, goal + half, -0.07, -0.045),
  slab('left', back, front, -side - 0.012, -side, table, 0.58),
  slab('right', back, front, side, side + 0.012, table, 0.58),
  slab('glass', front, front + 0.008, -side, side, table, 0.58),
  slab('ledge', back - 0.01, back, -side, side, table, 0.14),
  slab('base', -0.11, back, -side, side, -0.06, 0),
]

export function spawn(seed: number) {
  if (!validSeed(seed)) throw Error('Invalid layout number')
  if (seed === 1) return { x: 0.47, y: -0.12, angle: 0 }
  let state = seed
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  return { x: 0.37 + 0.175 * rand(), y: -0.218 + 0.221 * rand(), angle: (rand() - 0.5) * 1.28 }
}

// Mochi is a reduced-order soft toy. A free torso, sprung head and compliant
// cheek pads carry loads. Ears and tail respond to gravity and contact.
// The toy collision mask ignores only other parts of this same toy.
function plush(seed: number, stage: Stage) {
  const pose = spawn(seed)
  if (stage === 'bell') Object.assign(pose, { x: 0.45, y: 0.164, angle: -0.22 })
  if (stage === 'search') Object.assign(pose, hidingPlace(seed))
  if (stage === 'sleigh' || stage === 'star' || stage === 'train' || stage === 'bowling')
    Object.assign(pose, { x: 0.284, y: -0.257, angle: 0.22 })
  if (stage === 'express') pose.y = Math.min(-0.106, pose.y)
  const { x, y, angle } = pose
  return `<body name="mochi" pos="${x} ${y} ${table + 0.031}" euler="0 0 ${angle}" childclass="plush">
 <freejoint/>
 <geom type="ellipsoid" size=".027 .025 .028" mass=".027" pos="-.002 0 .001"/>
 ${[1, -1]
   .map(
     (s) => `
 <geom pos=".018 ${s * 0.014} -.018" size=".015 .012 .011" type="ellipsoid" mass=".004"/>
 <geom pos="-.015 ${s * 0.017} -.018" size=".014 .012 .011" type="ellipsoid" mass=".0035"/>
 <geom pos=".014 ${s * 0.021} .004" size=".009 .01 .016" type="ellipsoid" mass=".0025"/>`,
   )
   .join('')}
 <body name="head" pos="0 0 .041">
 <joint type="hinge" axis="0 1 0" range="-.42 .42" stiffness=".065" damping=".002" armature=".000002"/>
 <joint type="hinge" axis="1 0 0" range="-.35 .35" stiffness=".05" damping=".0017" armature=".000002"/>
 <geom type="ellipsoid" size=".031 .022 .029" mass=".018"/>
 <geom type="ellipsoid" pos=".026 0 -.006" size=".014 .016 .011" mass=".002"/>
 ${[1, -1]
   .map(
     (s) => `
 <body name="cheek${s > 0 ? 'L' : 'R'}" pos="0 ${s * 0.022} 0">
  <joint type="slide" axis="0 ${-s} 0" range="0 .009" stiffness="730" damping="2.3" armature=".001"/>
  <geom type="ellipsoid" size=".024 .012 .022" mass=".004" condim="4"/>
 </body>`,
   )
   .join('')}
 ${[1, -1]
   .map(
     (s) => `
 <body name="ear${s > 0 ? 'L' : 'R'}" pos="-.015 ${s * 0.023} .014">
  <joint type="hinge" axis="${s} 0 0" range="-.55 1.18" stiffness=".0036" damping=".00015" armature=".000001"/>
  <geom type="capsule" fromto="0 0 0 -.006 ${s * 0.01} -.031" size=".008" mass=".003"/>
 </body>`,
   )
   .join('')}
 </body>
 <body name="tail" pos="-.023 0 0">
  <joint type="hinge" axis="0 1 0" range="-.8 .65" stiffness=".005" damping=".00019" armature=".000001"/>
  <geom type="capsule" fromto="0 0 0 -.012 0 .018" size=".009" mass=".002"/>
 </body>
 </body>`
}
export function deckBlocks(stage: Stage) {
  return solidDeck(stage)
    ? [slab('playfield', back, front, -side, side, -0.06, table), ...blocks.slice(5)]
    : blocks
}
export const sceneXML = (seed: number, stage: Stage = 'grab') =>
  panda.xml
    .replace(
      '<default>',
      `<default><default class="plush"><geom contype="2" conaffinity="1" solref=".008 1" solimp=".72 .94 .005" friction=".88 .003 .0002" condim="4" priority="1"/></default>`,
    )
    .replace(
      '</worldbody>',
      `${deckBlocks(stage)
        .map(
          (b) =>
            `<geom type="box" name="${b.name}" pos="${b.center.join(' ')}" size="${b.half.join(' ')}" friction=".86 .002 .0002"/>`,
        )
        .join('')}${plush(seed, stage)}${fixtureXML(stage, seed)}</worldbody>`,
    )
