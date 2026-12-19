import { jitter } from './variation.ts'
import { stuffing } from './stuffing.ts'
import { launchXML } from './launch.ts'
import { bench, chimeXML } from './chimes.ts'
import { hidingPlace } from './missions.ts'
import panda from '../assets/panda.json'
import { arena, validSeed } from '../core/protocol.ts'
import { village } from './village.ts'
import { isMechanism, type Stage } from '../core/stages.ts'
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
  slab('left', back, front, -0.436, -side, 0, 0.141),
  slab('right', back, front, side, 0.436, 0, 0.141),
  slab('glass', front, front + 0.034, -side, side, 0, 0.11),
  slab('ledge', back - 0.01, back, -side, side, table, 0.14),
  slab('base', -0.11, back, -side, side, -0.06, 0),
]

// Geometry shared between MuJoCo and the two toy-shop displays. All are
// world geoms so the robot, plush and task joint indices stay unchanged.
export const shopKeys = [
  { name: 'recordKey', x: 0.384, y: -0.515 },
  { name: 'whistleKey', x: 0.384, y: 0.515 },
] as const
export const keyHeight = 0.128
export const keyRadius = 0.047
export const shelves = [
  slab('recordShelf', 0.142, 0.46, -0.657, -0.437, -0.091, 0.068),
  slab('trainShelf', 0.142, 0.46, 0.437, 0.691, -0.091, 0.068),
]
const shopFixtures = [
  ...shelves,
  slab('rearTrim', 0.133, 0.164, -0.396, 0.396, 0.06, 0.14),
  slab('recordCase', 0.158, 0.289, -0.64, -0.452, 0.068, 0.296),
  slab('recordKeys', 0.289, 0.331, -0.614, -0.478, 0.155, 0.197),
  slab('trainCase', 0.196, 0.284, 0.445, 0.685, 0.068, 0.167),
  ...[-1, 1].map((s, i) =>
    slab('pillar' + i, 0.056, 0.134, s * 0.427 - 0.036, s * 0.427 + 0.036, 0.024, 0.832),
  ),
]
const buttonsXML = shopKeys
  .map(
    ({ x, y, name }) => `
  <geom type="cylinder" pos="${x} ${y} 0.085" size=".052 .017" />
  <geom name="${name}" type="cylinder" pos="${x} ${y} ${keyHeight - 0.013}" size="${keyRadius} .013" />
`,
  )
  .join('')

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
function plush(seed: number, stage: Stage, soft: boolean) {
  const ballast = 0.016 + 0.009 * jitter(seed, 5)
  const pose = spawn(seed)
  if (stage === 'bell') Object.assign(pose, { x: 0.45, y: 0.164, angle: -0.22 })
  if (stage === 'search') Object.assign(pose, hidingPlace(seed))
  if (stage === 'wind') Object.assign(pose, { x: 0.26, y: -0.307, angle: 0.22 })
  if (stage === 'sleigh' || stage === 'star' || stage === 'train' || stage === 'bowling')
    Object.assign(pose, { x: 0.284, y: -0.257, angle: 0.22 })
  if (stage === 'express') pose.y = Math.min(-0.106, pose.y)
  const { x, y, angle } = pose
  return `<body name="mochi" pos="${x} ${y} ${table + 0.031}" euler="0 0 ${angle}" childclass="plush">
 <freejoint/>
 <geom type="ellipsoid" size="${soft ? '.018 .016 .028' : '.027 .025 .028'}" mass="${soft ? ballast : '.027'}" pos="-.002 0 .001"/>
 ${[1, -1]
   .map(
     (s) => `
 <geom pos=".018 ${s * 0.014} -.018" size=".015 .012 .011" type="ellipsoid" mass=".004"/>
 <geom pos="-.015 ${s * 0.017} -.018" size=".014 .012 .011" type="ellipsoid" mass=".0035"/>
 ${soft ? '' : '<geom pos=".014 ' + s * 0.021 + ' .004" size=".009 .01 .016" type="ellipsoid" mass=".0025"/>'}`,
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
 ${soft ? stuffing() : ''}
 </body>`
}
export function deckBlocks(stage: Stage) {
  if (isMechanism(stage) || stage === 'chimes' || stage === 'launch') {
    const { back: b, front: f, side: s } = bench
    return [
      slab('playfield', b, f, -s, s, -0.06, table),
      slab('left', b, f, -s - 0.025, -s, 0, 0.128),
      slab('right', b, f, s, s + 0.025, 0, 0.128),
      slab('glass', f, f + 0.018, -s, s, 0, 0.105),
      slab('ledge', b - 0.016, b, -s, s, 0, 0.13),
      slab('base', -0.11, b, -s, s, -0.06, 0),
    ]
  }
  return solidDeck(stage)
    ? [slab('playfield', back, front, -side, side, -0.06, table), ...blocks.slice(5)]
    : blocks
}
function cabinetBlocks(stage: Stage, shop: boolean) {
  const deck = deckBlocks(stage)
  if (isMechanism(stage) || stage === 'chimes' || stage === 'launch') return deck
  if (shop) return [...deck, ...shopFixtures]
  // Older input recordings used closed, full-height glass walls.
  return deck.map((b) =>
    b.name === 'left'
      ? slab('left', back, front, -side - 0.012, -side, table, 0.58)
      : b.name === 'right'
        ? slab('right', back, front, side, side + 0.012, table, 0.58)
        : b.name === 'glass'
          ? slab('glass', front, front + 0.008, -side, side, table, 0.58)
          : b,
  )
}
export const sceneXML = (
  seed: number,
  stage: Stage = 'grab',
  shop = true,
  soft = false,
  variableLaunch = false,
  rigXML?: string,
  offset = 0,
) =>
  panda.xml
    .replace(
      '<default>',
      `<default><default class="plush"><geom contype="2" conaffinity="1" solref=".008 1" solimp=".72 .94 .005" friction="${soft ? 0.88 + 0.16 * jitter(seed, 6) : 0.88} .003 .0002" condim="4" priority="1"/></default>`,
    )
    .replace(
      '</worldbody>',
      `${cabinetBlocks(stage, shop)
        .map(
          (b) =>
            `<geom type="box" name="${b.name}" pos="${b.center.join(' ')}" size="${b.half.join(' ')}" friction=".86 .002 .0002"/>`,
        )
        .join(
          '',
        )}${isMechanism(stage) ? (rigXML ?? village(stage, seed).xml()) : stage === 'launch' ? launchXML(variableLaunch ? seed : 1, offset) : stage === 'chimes' ? chimeXML(seed) : (shop ? buttonsXML : '') + plush(seed, stage, soft) + fixtureXML(stage, seed, soft)}</worldbody>`,
    )
