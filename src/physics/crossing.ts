import { plush, Kit, Z, X, block, disk, ball, slide, hinge, origin, type Shape } from './kit.ts'
import { clamp } from '../core/protocol.ts'

export function baskets(k: Kit) {
  const center = -85 + k.layout(2, 15),
    y = 42 + k.layout(3, 20)
  const target = k.layout(1) < -0.33 ? 0 : k.layout(1) > 0.33 ? 2 : 1
  for (let i = 0; i < 3; i++) {
    const x = center + (i - 1) * 155
    const id = i === target ? 'mochi' : 'decoy' + i
    plush(k, id, [x, y, 28], i === target ? 'reindeer' : i === 2 ? 'kitten' : 'bear')
    const cover = [
      block('walnut', origin, [121, 124, 8], 23),
      block('brass', [0, 0, 21], [23, 34, 35], 14),
    ]
    for (const s of [-1, 1]) {
      cover.push(block('maple', [56 * s, 0, -55], [7, 116, 116], 10))
      for (const h of [-25, -57, -89, -107]) cover.push(block('walnut', [0, 58 * s, h], [108, 6, 17], 3))
    }
    k.add('cover' + i, [x, y, 114], cover, { motion: 'free', art: 'basket' })
  }
  k.focus = 'cover1'
  k.add('tray', [220, 0, 8], [block('brass', origin, [168, 171, 16])], { art: 'tray' })
  k.read = (r) => {
    const here = r.contact('mochi', 'tray') && r.pos('mochi')[2] < 78
    const wrong = [0, 1, 2].some((i) => i !== target && r.contact('decoy' + i, 'tray'))
    const open =
      Math.abs(r.pos('cover' + target)[0] - r.pos('mochi')[0]) > 62 || r.pos('cover' + target)[2] > 182
    return {
      goal: here && !wrong,
      fraction: here && !wrong ? 0.95 : r.pos('mochi')[2] > 55 ? 0.55 : open ? 0.24 : 0,
      caption: wrong ? 'Only the reindeer belongs here' : here ? 'Lift clear' : '',
    }
  }
}
export function slingshot(k: Kit) {
  const y = k.layout(2, 18),
    offset = k.layout(1, 19)
  k.add('snowfield', [0, y, 6], [{ ...block('snow', origin, [750, 230, 12]), mu: 0.26 }], {
    art: 'snowfield',
  })
  k.add(
    'launcher',
    [-205, y, 23],
    [block('pine', origin, [304, 82, 14], 160), disk('brass', [0, 0, -8], 40, 6, 10)],
    { motion: hinge(Z, -8, 8, 0, 0.12, 0.003) },
  )
  k.add(
    'ram',
    origin,
    [
      block('cherry', [0, 0, 46], [24, 37, 59], 45),
      block('maple', [51, 0, 19], [100, 16, 14], 12),
      block('rubber', [99, 0, 33], [10, 52, 40], 9),
    ],
    { parent: 'launcher', motion: slide(X, -100, 19, 56 + k.physics(2, 6), 0.3, 0.002), art: 'ram' },
  )
  k.add('shot', [-68, y, 60], [{ ...ball('snow', origin, 29, 52), mu: 0.15 }], {
    motion: 'free',
    art: 'shot',
  })
  k.add(
    'window',
    [90, y, 0],
    [
      block('glass', [0, 0, 189], [10, 517, 173]),
      ...[-1, 1].map((s) => block('glass', [0, s * 155, 53], [10, 204, 105])),
      block('brass', [0, 0, 104], [14, 109, 6]),
    ],
    { art: 'window' },
  )
  const fort = 221
  for (const [id, x, b, w] of [
    ['post', -48, 0, 21],
    ['pillar', 48, 0, 35],
  ] as const)
    k.add(
      id,
      [fort + x, y + offset + b, 61],
      [block('maple', origin, [w, id === 'post' ? 42 : 106, 97], id === 'post' ? 12 : 64)],
      { motion: 'free', art: 'post' },
    )
  k.add(
    'roof',
    [fort, y + offset, 121],
    [
      block('cherry', origin, [164, 128, 22], 58),
      ...[-1, 0, 1].map((s) => ball('snow', [0, s * 43, 29], 21, 9)),
    ],
    { motion: 'free', art: 'fort' },
  )
  k.focus = 'ram'
  k.read = (r) => {
    const z = r.pos('roof')[2]
    if (r.contact('shot', 'post') || r.contact('shot', 'pillar') || r.contact('shot', 'roof'))
      r.memory.hit = 1
    const hit = !!r.memory.hit
    return {
      goal: hit && z < 85,
      fraction: hit
        ? z < 85
          ? 0.95
          : 0.6
        : r.pos('shot')[0] > 5
          ? 0.35
          : r.q('ram') < -0.026
            ? 0.15
            : 0,
      caption: hit && z < 85 ? 'Fort down' : r.q('ram') < -0.04 ? 'Release the spring' : '',
    }
  }
}
export function bridge(k: Kit) {
  const y = 65 + k.layout(1, 21)
  const deck: Shape[] = []
  for (const s of [-1, 1]) {
    if (s === 1)
      deck.push(
        block('walnut', [224, 0, 30], [278, 126, 60]),
        block('maple', [232, 0, 68], [236, 126, 16]),
      )
    else
      deck.push(
        block('walnut', [-278, 0, 30], [170, 126, 60]),
        block('walnut', [-119, 0, 30], [68, 126, 60]),
        block('maple', [-272, 0, 68], [156, 126, 16]),
        block('maple', [-133, 0, 68], [38, 126, 16]),
      )
    for (const side of [-1, 1]) deck.push(block('pine', [s * 236, side * 58, 84], [232, 10, 20]))
  }
  deck.push(block('cherry', [314, 0, 98], [16, 108, 44]))
  k.add('banks', [0, y, 0], deck, { art: 'banks' })
  k.add('deck', [0, -124, 9], [block('maple', origin, [226, 58, 16], 98)], {
    motion: 'free',
    rot: [0, 0, k.layout(2, 14)],
    art: 'deck',
  })
  k.add(
    'gate',
    [-173, y, 99],
    [block('brass', [0, 0, -5], [14, 94, 32], 35), block('cherry', [0, 0, 22.9], [38, 94, 24], 36)],
    { balanced: true, motion: slide(Z, -58, 0, 17, 1.4), art: 'gate' },
  )
  // Guide in the lateral direction only. The sleigh must carry its full weight
  // on the span. The drive cannot correct height, roll, pitch or heading.
  k.add(
    'sledge',
    [-253, y, 90],
    [
      block('pine', [0, 0, 3], [74, 47, 20], 134 + k.physics(2, 20)),
      ...[-1, 1].flatMap((s) =>
        [-1, 1].map((b) => ({ ...ball('steel', [s * 30, b * 17, -6], 7, 5), mu: 0.07 })),
      ),
      block('velvet', [0, 0, 24], [50, 40, 22], 26),
    ],
    { motion: 'free', art: 'sleigh' },
  )
  k.drive = (r) => {
    const [x, b] = r.pos('sledge'),
      v = r.links.sledge[1]
    if (r.q('gate') < -0.05) r.memory.open = 1
    r.push('gate', r.memory.open ? -1.45 : 0)
    r.d.qfrc_applied[v] = clamp(0.1 * (b - y) - 4 * r.d.qvel[v], -1, 1)
    r.d.qfrc_applied[v + 1] =
      r.memory.open && x < 240 ? clamp(12 * (0.13 - r.d.qvel[v + 1]), 0, 0.64) : 0
  }
  k.read = (r) => {
    const [a, b, c] = r.pos('sledge')
    const across = a > 165 && Math.abs(b - y) < 49 && c > 82 && c < 102 && r.contact('sledge', 'banks')
    const seated = r.contact('deck', 'banks') && Math.abs(r.pos('deck')[0]) < 24
    if (r.contact('sledge', 'deck') && seated) r.memory.crossed = 1
    return {
      goal: across && !!r.memory.crossed,
      fraction: across && r.memory.crossed ? 0.92 : r.memory.crossed ? 0.7 : seated ? 0.4 : 0,
      caption:
        c < 60
          ? 'Sleigh fell · try a new run'
          : across
            ? 'Across the bridge'
            : r.memory.open
              ? 'Load test'
              : seated
                ? 'Press the brass gate'
                : '',
    }
  }
  k.focus = 'deck'
}
export function midnight(k: Kit) {
  const y = 92 + k.layout(1, 12)
  plush(k, 'mochi', [-139, -106, 28], 'reindeer')
  plush(k, 'mallow', [95, -106, 28], 'bunny')
  const tunnel = [
    block('walnut', [-273, 0, 170], [262, 157, 20]),
    block('snow', [-273, 0, 185], [266, 160, 12]),
  ]
  for (const s of [-1, 1]) {
    tunnel.push(
      block('walnut', [-273, s * 73, 80], [261, 10, 160]),
      block('brass', [202, 73 * s, 80], [14, 14, 160]),
    )
  }
  tunnel.push(block('pine', [202, 0, 166], [28, 162, 21]))
  k.add('station', [0, y, 0], tunnel, { art: 'station' })
  const cars: Shape[] = []
  for (const x of [-68, 68]) {
    cars.push(block('cherry', [x, 0, 0], [131, 113, 12], 97))
    for (const s of [-1, 1])
      cars.push(
        block('pine', [x + s * 62, 0, 25], [7, 109, 40], 12),
        block('cherry', [x, s * 53, 25], [119, 6, 40], 10),
      )
  }
  k.add('cars', [0, y, 14], cars, { motion: slide(X, -267, 270, 0, 0.3, 0.02), art: 'train' })
  const w = 0.34 + k.physics(8, 0.054),
    phase = k.layout(2, Math.PI)
  k.drive = (r, t) => {
    const a = t * w + phase
    r.push(
      'cars',
      clamp(
        65 * (0.26 * Math.sin(a) - r.q('cars')) + 7 * (0.26 * w * Math.cos(a) - r.speed('cars')),
        -2.2,
        2.2,
      ),
    )
  }
  k.read = (r) => {
    const x = r.q('cars') * 1000
    const seat = (id: string) => {
      const [a, b, c] = r.pos(id)
      return r.contact(id, 'cars') &&
        Math.abs(b - y) < 46 &&
        Math.abs(Math.abs(a - x) - 68) < 48 &&
        c > 31 &&
        c < 64
        ? Math.sign(a - x)
        : 0
    }
    const a = seat('mochi'),
      b = seat('mallow')
    const together = a * b < 0
    return {
      goal: together && x > 205,
      hold: 0.6,
      fraction: together ? 0.75 : a || b ? 0.37 : 0,
      caption: together ? 'Both aboard · ride to the arch' : a || b ? 'One passenger aboard' : '',
    }
  }
}
