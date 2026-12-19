import { aligned } from './clockwork.ts'
import { Kit, ball, block, disk, hinge, slide, origin, X, Y, Z, type Shape, type Rig } from './kit.ts'
import { clamp, DEG, cabinet } from '../core/protocol.ts'
function ratchet(r: Rig, id: string) {
  const angle = r.q(id)
  const tooth = Math.min(3, Math.floor((angle + 0.00001) / (15 * DEG)))
  if (r.memory.bite) r.memory.tooth = Math.max(r.memory.tooth || 0, tooth)
  const stop = (r.memory.tooth || 0) * 15 * DEG
  r.push(id, Math.max(0, stop - angle) * 0.64)
}
export function musicbox(k: Kit) {
  const x = -126 + k.layout(1, 19),
    y = 30 + k.layout(2, 18)
  const yaw = -40 + k.layout(3, 12),
    pitch = 15 + k.layout(4, 5),
    roll = -25 + k.layout(5, 6)
  k.add(
    'plinth',
    [x, y, 16],
    [
      disk('walnut', origin, 106, 32),
      disk('brass', [0, 0, 18], 98, 6),
      disk('pine', [0, 0, 38], 30, 40),
    ],
    { art: 'plinth' },
  )
  const rim: Shape[] = [disk('maple', [0, 0, -52], 91, 17), disk('brass', [0, 0, -32], 15, 20)]
  for (let i = 0; i < 28; i++) {
    const a = (Math.PI * i) / 14
    rim.push(block('brass', [80 * Math.cos(a), 80 * Math.sin(a), -25], [10, 19, 42], 6, [0, 0, a / DEG]))
  }
  k.add('axis', [x, y, 130], [], { rot: [0, 0, yaw - 90] })
  k.add('incline', origin, [], { parent: 'axis', rot: [0, pitch, 0] })
  k.add('dial', origin, rim, { parent: 'incline', rot: [roll, 0, 0], art: 'bezel' })
  k.add('key', origin, [block('brass', origin, [78, 26, 38], 95)], {
    parent: 'dial',
    motion: hinge(Z, 0, 55, 0.009 + k.physics(3, 0.004), 0.004, 0.00012),
    balanced: true,
    art: 'key',
  })
  k.add(
    'carousel',
    [165, 25, 18],
    [
      disk('walnut', origin, 118, 36),
      disk('brass', [0, 0, 21], 109, 8),
      { ...disk('glass', [0, 0, 93], 100, 112), hidden: true },
    ],
    { art: 'plinth' },
  )
  k.add('village', [165, 25, 48], [disk('snow', origin, 91, 5, 42)], {
    motion: hinge(Z, 0, 1080, 0, 0.002),
    art: 'village',
  })
  k.focus = 'key'
  k.drive = (r) => {
    ratchet(r, 'key')
    if (r.memory.wound) r.push('village', 0.003)
  }
  k.read = (r) => {
    const angle = r.q('key') / DEG
    const pinch = r.pinch('key')
    r.memory.bite = Number(pinch)
    const m = r.ids.key * 9
    const match = aligned(r.d.site_xmat, r.d.xmat.subarray(m, m + 9), !!r.memory.held)
    if (pinch && match && angle < 8) r.memory.held = 1
    if (!match || r.d.qpos[7] + r.d.qpos[8] > 0.05) r.memory.held = 0
    if (pinch && r.memory.held && angle >= 45) r.memory.wound = 1
    const goal = !!r.memory.wound && r.d.qpos[7] + r.d.qpos[8] > 0.055 && cabinet(r.d.site_xpos)[2] > 171
    return {
      goal,
      fraction: r.memory.wound ? 0.9 : r.memory.held ? 0.25 + Math.min(1, angle / 45) * 0.5 : 0,
      caption: r.memory.wound ? 'Open and lift clear' : r.memory.held ? 'Turn the key · Q' : '',
    }
  }
}
export function finale(k: Kit) {
  const x = 82 + k.layout(2, 14),
    y = 86 + k.layout(1, 16)
  k.add('foot', [x, y, 16], [disk('walnut', origin, 82, 32), disk('brass', [0, 0, 18], 77, 5)], {
    art: 'plinth',
  })
  k.add(
    'cradle',
    [x, y, 69],
    [
      block('pine', origin, [344, 46, 13], 96),
      disk('walnut', [0, 0, 50], 20, 98, 40),
      disk('brass', [-146, 0, 10], 35, 7, 83),
      disk('brass', [146, 0, 10], 35, 7, 18),
      block('walnut', [0, -64, -3], [24, 127, 8], 6),
    ],
    { motion: hinge(Y, -13, 13, 0.36, 0.07, 0.002), art: 'branches' },
  )
  k.add(
    'boughs',
    origin,
    [
      ...[0, 1, 2].map((i) => ({
        ...disk('pine', [0, 0, 23 + 27 * i], 83 - 18 * i, 22, 9),
        hidden: true,
      })),
      block('brass', [-61, -61, 23], [32, 4, 4], 0.6, [0, 0, 45]),
      ball('brass', [-72, -72, 23], 5, 0.6),
    ],
    { motion: hinge(Z, -2, 110, 0, 0.003, 0.00016), parent: 'cradle', art: 'evergreen' },
  )
  k.add('chime', [0, -111, 22], [disk('brass', origin, 14, 24, 15), ball('cherry', [0, 0, 16], 5, 1)], {
    parent: 'cradle',
    motion: slide(X, -1, 30, 13, 0.33),
    art: 'bell',
  })
  const slot = [disk('brass', origin, 39, 10, 25)]
  for (const s of [-1, 1]) {
    slot.push(
      block('brass', [s * 23, 0, 19], [21, 53, 28], 8),
      block('brass', [0, s * 25, 19], [25, 10, 28], 5),
    )
  }
  k.add('socket', [0, 0, 104], slot, {
    parent: 'cradle',
    motion: hinge(Z, 0, 55, 0.008, 0.005, 0.00024),
    art: 'socket',
  })
  const heavy = k.physics(3) > 0 ? 1 : 0
  for (const i of [0, 1])
    k.add(
      'bauble' + i,
      [i ? 109 : 240, -112, 24],
      [block('cherry', origin, [38, 40, 46], i === heavy ? 65 : 20)],
      { motion: 'free', art: 'bauble' },
    )
  k.add(
    'rail',
    [-179, 14, 8],
    [
      block('walnut', origin, [212, 110, 16]),
      ...[-1, 1].map((s) => block('brass', [0, s * 32, 11], [200, 5, 6])),
    ],
  )
  k.add(
    'coach',
    [-179, 14, 27],
    [
      block('pine', origin, [110, 97, 8], 125),
      ...[-1, 1].map((s) => block('velvet', [s * 27, 0, 20], [30, 60, 32])),
    ],
    { motion: slide(X, -46, 46, 0, 1, 0.02), art: 'coach' },
  )
  k.add(
    'starKey',
    [-179, 14, 85],
    [block('brass', origin, [31, 52, 34], 28), block('maple', [0, 0, -34], [16, 31, 34], 18)],
    { motion: 'free', art: 'starKey' },
  )
  k.add(
    'meter',
    [307, 168, 68],
    [
      block('walnut', [0, 0, -59], [110, 45, 18]),
      block('brass', [0, 0, -40], [12, 16, 50]),
      { ...disk('brass', origin, 50, 12, 12, [60, 0, 0]), hidden: true },
    ],
    { art: 'dial' },
  )
  k.focus = 'socket'
  k.drive = (r, t) => {
    const target = 0.041 * Math.sin(Math.max(0, t - 2) * (0.67 + k.physics(4, 0.08)))
    r.push('coach', clamp(80 * (target - r.q('coach')) - 6 * r.speed('coach'), -1.5, 1.5))
    ratchet(r, 'socket')
    r.push(
      'boughs',
      r.memory.release
        ? clamp(0.068 * (1.53 - r.q('boughs')) - 0.006 * r.speed('boughs'), 0, 0.025)
        : -0.01 * r.q('boughs'),
    )
  }
  k.read = (r) => {
    r.memory.bite = Number(r.pinch('starKey'))
    const tilt = r.q('cradle') / DEG
    const [u, v, z] = r.pos('starKey')
    const [a, b, c] = r.pos('socket')
    const loaded = [0, 1].some(
      (i) => r.pos('bauble' + i)[0] > x + 95 && r.contact('bauble' + i, 'cradle'),
    )
    const level = loaded && Math.abs(tilt) < 3.5
    const seated =
      Math.hypot(u - a, v - b) < 10 && z - c > 48 && z - c < 64 && r.contact('starKey', 'socket')
    if (seated && level && r.pinch('starKey') && r.q('socket') >= 45 * DEG) r.memory.lit = 1
    const lit = !!r.memory.lit && level && seated && r.q('socket') > 40 * DEG
    const clear = r.d.qpos[7] + r.d.qpos[8] > 0.055 && cabinet(r.d.site_xpos)[2] > z + 35
    if (lit && clear) r.memory.release = 1
    if (r.memory.release && r.contact('chime', 'boughs') && r.q('chime') > 0.001) r.memory.rang = 1
    return {
      goal: lit && clear && !!r.memory.rang,
      needle: tilt / 13,
      fraction: lit ? 0.95 : seated && level ? 0.72 : level ? 0.43 : loaded ? 0.16 : 0,
      caption:
        lit && clear
          ? 'The midnight chime'
          : lit
            ? 'Open and lift clear'
            : level
              ? seated
                ? 'Wind the star · Q'
                : 'Fit the star in the socket'
              : loaded
                ? 'Check the balance'
                : '',
    }
  }
}
