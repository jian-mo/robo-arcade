import { musicbox, finale } from './clockshop.ts'
import { baskets, slingshot, bridge, midnight } from './crossing.ts'
import type { Mechanism } from '../core/stages.ts'
import { plush, Kit, block, disk, egg, hinge, origin, Y, type Shape, type WorldOptions } from './kit.ts'
import { DEG } from '../core/protocol.ts'

function gauge(k: Kit, x = 280, y = 130) {
  k.add(
    'meter',
    [x, y, 64],
    [
      block('walnut', [0, 0, -56], [116, 60, 16]),
      block('brass', [0, 0, -32], [18, 12, 40]),
      { ...disk('brass', origin, 50, 12, 10, [60, 0, 0]), hidden: true },
    ],
    { art: 'dial' },
  )
}
function rescue(k: Kit) {
  const x = -140 + k.layout(1, 32),
    y = 78 + k.layout(2, 24)
  const glass = [block('glass', [0, 0, 122], [210, 166, 6]), block('glass', [0, 81, 60], [210, 5, 120])]
  for (const s of [-1, 1]) {
    glass.push(
      block('glass', [101 * s, 0, 60], [6, 164, 120]),
      block('brass', [101 * s, 0, 125], [9, 166, 6]),
    )
    for (const b of [-1, 1]) glass.push(disk('brass', [s * 101, b * 79, 61], 5, 122))
  }
  k.add('alcove', [x, y, 0], glass, { art: 'canopy' })
  plush(k, 'mallow', [x, y, 28], 'bunny')
  const rod = [
    block('cherry', origin, [31, 37, 56], 45 + k.physics(5, 11)),
    block('maple', [-9, 105, -20], [13, 215, 14], 32),
    block('cherry', [30, 206, -20], [89, 15, 14], 16),
    block('brass', [70, 194, -20], [11, 24, 14], 5),
  ]
  k.add('crook', [x - 53, y - 164, 29], rod, { motion: 'free', art: 'cane' })
  const target = 157 + k.layout(3, 38)
  k.add('pillow', [target, -34, 7], [block('velvet', origin, [162, 147, 14])], { art: 'cushion' })
  gauge(k, 182, 146)
  k.read = (r) => {
    const [a, b, c] = r.pos('mallow')
    const home =
      Math.abs(a - target) < 68 &&
      Math.abs(b + 34) < 62 &&
      c > 26 &&
      c < 66 &&
      r.contact('mallow', 'pillow')
    return {
      goal: home,
      fraction: home ? 0.9 : b < y - 104 ? 0.48 : b < y - 22 ? 0.2 : 0,
      needle: Math.min(1, Math.abs(r.d.actuator_force[7]) / 5 - 1),
      caption: home ? 'Lift clear' : b < y - 104 ? 'Bunny to the red cushion' : '',
    }
  }
}
function rink(k: Kit) {
  const y = k.layout(1, 38),
    target = 140 + k.layout(2, 37)
  const mu = (0.022 + k.physics(1, 0.008)) * (k.options.transfer ? 1.19 : 1)
  const ice = { ...block('ice', origin, [710, 316, 14]), mu }
  k.add('pond', [0, y - 50, 7], [ice], { art: 'pond' })
  k.add('house', [target, y, 14.1], [], { art: 'target' })
  const cover = [block('glass', origin, [328, 187, 6])]
  for (const s of [-1, 1]) {
    cover.push(
      block('glass', [0, 92 * s, -60], [328, 5, 119]),
      block('brass', [0, 92 * s, 3], [329, 6, 5]),
    )
  }
  cover.push(block('glass', [162, 0, -60], [5, 184, 120]))
  k.add('canopy', [176, y, 138], cover, { art: 'canopy' })
  for (const [id, dy] of [
    ['pudding', 0],
    ['stone', -146],
  ] as const) {
    const pieces: Shape[] = [
      { ...disk('steel', origin, 36, 17, 119), mu },
      disk('brass', [0, 0, 8], 34, 4, 9),
    ]
    if (dy === 0) pieces.push({ ...egg('fleece', [0, 0, 46], [63, 49, 86], 15), hidden: true })
    else pieces.push(disk('cherry', [0, 0, 15], 14, 13, 12))
    k.add(id, [-175, y + dy, 23], pieces, { motion: 'free', art: dy ? '' : 'penguin' })
  }
  k.read = (r) => {
    const [x, b, h] = r.pos('pudding'),
      dist = Math.hypot(x - target, b - y)
    const goal =
      dist < 50 &&
      h < 28 &&
      r.contact('pudding', 'pond') &&
      Math.hypot(...r.d.qvel.subarray(r.links.pudding[1], r.links.pudding[1] + 3)) < 0.015
    return {
      goal,
      caption: goal ? 'On the button' : x > 0 ? 'Let the stone settle' : '',
      fraction: Math.max(0, 1 - dist / (target + 175)) * 0.95,
    }
  }
}
function balance(k: Kit) {
  const x = -15 + k.layout(1, 14),
    y = 130 + k.layout(2, 14)
  k.add(
    'pedestal',
    [x, y, 24],
    [block('walnut', origin, [62, 132, 48]), disk('brass', [0, 0, 32], 8, 141, 10, [90, 0, 0])],
  )
  const parts: Shape[] = [
    block('maple', origin, [414, 112, 14], 168),
    block('pine', [-144, 0, 14], [106, 104, 14], 25),
    block('glass', [-144, 0, 123], [106, 104, 5], 10),
  ]
  for (const s of [-1, 1]) {
    parts.push(
      block('glass', [-144 + s * 51, 0, 72], [4, 103, 103], 4),
      block('glass', [-144, s * 50, 72], [98, 4, 103], 4),
    )
  }
  parts.push({ ...egg('fleece', [-144, 0, 64], [62, 59, 79], 57), hidden: true })
  k.add('beam', [x, y, 75], parts, { motion: hinge(Y, -14, 14, 0.23, 0.036, 0.0005), art: 'seesaw' })
  const weights = [45, 100, 165],
    idx = Math.floor((1 + k.physics(7)) * 3) % 3
  const ids = weights.map((_, i) => {
    const name = 'gift' + i
    k.add(
      name,
      [-152 + 141 * i, -115, 23],
      [block('cherry', origin, [44, 44, 44], weights[(i + idx) % 3])],
      { motion: 'free', art: 'parcel' },
    )
    return name
  })
  gauge(k, 299, 124)
  k.read = (r) => {
    const tilted = r.q('beam') / DEG,
      loaded = ids.some((id) => r.contact(id, 'beam'))
    const goal = loaded && Math.abs(tilted) < 2.8 && Math.abs(r.speed('beam')) < 0.06
    return {
      goal,
      hold: 0.8,
      needle: tilted / 14,
      caption: goal ? 'Hold clear' : loaded ? 'Settle the brass needle' : '',
      fraction: loaded
        ? 0.25 + 0.65 * Math.max(0, 1 - Math.abs(tilted) / 14)
        : ids.some((id) => r.pos(id)[2] > 55)
          ? 0.15
          : 0,
    }
  }
}
export function village(stage: Mechanism, seed: number, options: WorldOptions = {}) {
  const k = new Kit(seed, options)
  if (stage === 'hook') rescue(k)
  else if (stage === 'balance') balance(k)
  else if (stage === 'curling') rink(k)
  else if (stage === 'baskets' || stage === 'slingshot' || stage === 'bridge' || stage === 'midnight')
    ({ baskets, slingshot, bridge, midnight })[stage](k)
  else if (stage === 'musicbox') musicbox(k)
  else if (stage === 'finale') finale(k)
  else throw Error('Unknown mechanism')
  return k
}
