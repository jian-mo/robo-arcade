import * as T from 'three'
import { bellStops, gate, pad, station, track, travel, type LaunchState } from '../physics/launch'
import { clamp, type Vec } from '../core/protocol'
import { add, box, oval, random, ring, standard, texture, tube } from './geometry'
import { gold, lacquer, mergeDecor } from './holiday'
import { walnut } from './finishes'
import { locomotive } from './shop-window'

function lathe(g: T.Group, p: Vec, r: number, h: number, m: T.Material, top = r) {
  const mesh = add(g, new T.CylinderGeometry(top, r, h, 48), m, p)
  mesh.rotation.x = Math.PI / 2
  return mesh
}
function star(g: T.Group, p: Vec, r: number, m: T.Material) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      d = r * (i % 2 ? 0.48 : 1)
    const x = -d * Math.cos(a),
      y = d * Math.sin(a)
    if (i) shape.lineTo(x, y)
    else shape.moveTo(x, y)
  }
  shape.closePath()
  return add(
    g,
    new T.ExtrudeGeometry(shape, {
      depth: 0.001,
      bevelSize: 0.001,
      bevelThickness: 0.0008,
      bevelSegments: 2,
    }),
    m,
    p,
  )
}

function launcher(parent: T.Group) {
  const base = new T.Group(),
    red = lacquer('#c51725'),
    black = standard('#321810'),
    brass = gold()
  base.position.set(pad[0], pad[1], 0.1)
  parent.add(base)
  lathe(base, [0, 0, 0.008], 0.095, 0.016, walnut(), 0.091)
  lathe(base, [0, 0, 0.017], 0.088, 0.008, brass, 0.084)
  lathe(base, [0, 0, 0.021], 0.081, 0.004, black)
  ring(base, [0, 0, 0.021], 0.08, 0.003, brass)
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    oval(base, [0.09 * Math.cos(a), 0.09 * Math.sin(a), 0.016], [0.002, 0.002, 0.002], brass, 10)
  }
  mergeDecor(base)
  const cap = new T.Group()
  base.add(cap)
  lathe(cap, [0, 0, -0.048], 0.045, 0.08, brass)
  lathe(cap, [0, 0, -0.009], 0.073, 0.009, brass)
  lathe(cap, [0, 0, -0.005], 0.072, 0.01, red, 0.068)
  ring(cap, [0, 0, -0.004], 0.068, 0.004, red)
  ring(cap, [0, 0, 0], 0.061, 0.0014, brass)
  star(cap, [0, 0, 0.0001], 0.045, brass)
  mergeDecor(cap)
  const coil = new T.Group()
  base.add(coil)
  tube(
    coil,
    Array.from(
      { length: 121 },
      (_, i) =>
        [0.054 * Math.cos(i * 0.26), 0.054 * Math.sin(i * 0.26), 0.022 + (i * 0.066) / 120] as Vec,
    ),
    0.0027,
    brass,
  )
  const meter = new T.Group()
  meter.position.set(0.166, 0, 0.045)
  meter.rotation.y = 0.77
  base.add(meter)
  box(meter, [0, 0, -0.015], [0.1, 0.224, 0.028], walnut(), 0.009)
  box(meter, [0, 0, 0], [0.092, 0.216, 0.006], brass, 0.003)
  const paint = texture(1024, 400, () => {})
  const panel = add(
    meter,
    new T.PlaneGeometry(0.208, 0.083),
    new T.MeshBasicMaterial({ map: paint, toneMapped: false }),
    [0, 0, 0.0035],
  )
  panel.rotation.z = Math.PI / 2
  const arm = new T.Group()
  meter.add(arm)
  arm.position.set(0.033, 0, 0.005)
  box(arm, [-0.035, 0, 0], [0.07, 0.003, 0.002], black, 0.001)
  box(arm, [-0.059, 0, 0.0015], [0.023, 0.004, 0.002], red, 0.0008)
  lathe(arm, [0, 0, 0], 0.007, 0.005, brass)
  const angle = (stroke: number) => 1.17 - (2.34 * stroke) / travel
  let last = -1
  return (v: LaunchState) => {
    cap.position.z = 0.102 - v.stroke
    coil.scale.z = Math.max(0.05, 1 - v.stroke / 0.067)
    coil.position.z = 0.022 * (1 - coil.scale.z)
    arm.rotation.z = angle(v.power)
    if (last === v.band[0]) return
    last = v.band[0]
    const c = paint.image.getContext('2d') as CanvasRenderingContext2D
    c.fillStyle = '#f7dfac'
    c.fillRect(0, 0, 1024, 400)
    c.save()
    c.translate(512, 362)
    const mark = (n: number) => -Math.PI / 2 - angle(n)
    for (const [a, b, color] of [
      [0, last, '#ad6733'],
      [last, v.band[1], '#087040'],
      [v.band[1], travel, '#bb1827'],
    ] as const) {
      c.lineWidth = 78
      c.strokeStyle = color
      c.beginPath()
      c.arc(0, 0, 279, mark(a), mark(b))
      c.stroke()
    }
    for (let i = 0; i <= 36; i++) {
      c.save()
      c.rotate(-angle((i * travel) / 36))
      c.fillStyle = '#ffefcb'
      c.fillRect(-3, -313, 6, i % 3 ? 18 : 32)
      c.restore()
    }
    c.restore()
    c.fillStyle = '#42271b'
    c.textAlign = 'center'
    c.font = '900 52px DM'
    c.fillText('SOFT', 147, 318)
    c.fillText('HARD', 877, 318)
    c.font = 'bold 42px Georgia'
    c.fillText('POWER', 512, 238)
    paint.needsUpdate = true
  }
}

function musicBox(g: T.Group, brass: T.Material, red: T.Material) {
  const casing = new T.Group()
  g.add(casing)
  casing.position.set(0.591, -0.361, 0.1)
  casing.scale.setScalar(0.82)
  const wood = walnut()
  lathe(casing, [0, 0, 0.01], 0.091, 0.019, wood, 0.086)
  ring(casing, [0, 0, 0.019], 0.085, 0.003, brass)
  lathe(casing, [0, 0, 0.025], 0.08, 0.011, red)
  lathe(casing, [0, 0, 0.128], 0.008, 0.205, brass)
  const groove = (s: number, r = 0.064): Vec => {
    const a = (s - 0.27) * Math.PI * 6.66 + 0.3
    return [Math.cos(a) * r, Math.sin(a) * r, 0.225 - 0.189 * s]
  }
  for (const r of [0.057, 0.071])
    tube(
      casing,
      Array.from({ length: 124 }, (_, i) => groove(i / 123, r)),
      0.0022,
      brass,
    )
  for (const s of [0, 0.25, 0.5, 0.75, 1]) {
    const [x, y, z] = groove(s)
    tube(
      casing,
      [
        [0, 0, z - 0.012],
        [x * 0.5, y * 0.5, z - 0.009],
        [x, y, z - 0.004],
      ],
      0.0016,
      brass,
    )
  }
  const bells = bellStops.map((s) => {
    const [x, y, z] = groove(s)
    const bell = new T.Group()
    casing.add(bell)
    bell.position.set(x, y, z + 0.038)
    tube(
      casing,
      [
        [0, 0, z + 0.039],
        [x * 0.56, y * 0.56, z + 0.048],
        [x, y, z + 0.038],
      ],
      0.002,
      brass,
    )
    oval(bell, [0, 0, -0.01], [0.014, 0.014, 0.012], brass)
    lathe(bell, [0, 0, -0.017], 0.019, 0.012, brass, 0.013)
    ring(bell, [0, 0, -0.023], 0.019, 0.0017, brass)
    oval(bell, [0, 0, -0.024], [0.004, 0.004, 0.005], red)
    mergeDecor(bell)
    return bell
  })
  const ball = oval(casing, [0, 0, 0], [0.014, 0.014, 0.014], lacquer('#d50918'))
  const topper = star(casing, [0, 0, 0.247], 0.025, brass)
  topper.rotation.y = Math.PI / 2
  return (progress: number) => {
    const [x, y, z] = groove(progress)
    ball.position.set(x, y, z + 0.012)
    bells.forEach((b, i) => {
      const t = Math.max(0, progress - bellStops[i])
      b.rotation.x = 0.85 * Math.sin(48 * t) * Math.exp(-14 * t)
    })
  }
}

export function christmasLaunch(parent: T.Group, pup: T.Group) {
  const brass = gold(),
    red = lacquer('#ab1726'),
    pine = lacquer('#074437'),
    wood = walnut()
  const ivory = standard('#fff6e3', 0.95),
    charcoal = standard('#211d1a')
  const glass = standard('#bc7533', 0.3),
    signal = standard('#e19b34', 0.25),
    treeLights = standard('#edb558')
  const rng = random(85)
  const fixed = new T.Group()
  parent.add(fixed)
  const power = launcher(parent)
  const roll = musicBox(parent, brass, red)
  // A continuous raised railway with walnut sleepers and candy-striped ends.
  for (let i = 0; i < 36; i++) {
    const [x, y, z] = track(i * 0.021)
    box(fixed, [x, y, (z + 0.098) / 2], [0.091, 0.014, z - 0.098], wood, 0.002)
    for (const sign of [-1, 1]) oval(fixed, [x + sign * 0.039, y, z], [0.002, 0.002, 0.002], brass, 8)
  }
  for (const dx of [-0.029, 0.029]) {
    const points = Array.from({ length: 91 }, (_, i) => {
      const [x, y, z] = track(i * 0.00825)
      return [x + dx, y, z + 0.002] as Vec
    })
    tube(fixed, points, 0.0041, brass)
  }
  const [gx, gy, gz] = track(gate)
  const arch = new T.Group()
  arch.position.set(gx, gy, gz)
  fixed.add(arch)
  // Station arch faces the front three-quarter view and leaves the runners clear.
  const arc: Vec[] = []
  for (let i = 0; i <= 42; i++) {
    const a = (i * Math.PI) / 42
    arc.push([0.082 * Math.cos(a), -0.052 * Math.cos(a), 0.105 + 0.094 * Math.sin(a)])
  }
  for (const side of [-1, 1]) {
    const x = side * 0.082,
      y = -side * 0.052
    lathe(arch, [x, y, 0.033], 0.011, 0.15, brass)
    for (let i = 0; i < 5; i++) lathe(arch, [x, y, 0.01 + i * 0.021], 0.0116, 0.008, red)
    lathe(arch, [x, y, 0.002], 0.019, 0.024, brass, 0.014)
    oval(arch, [x, y, 0.105], [0.016, 0.016, 0.016], brass)
  }
  tube(arch, arc, 0.012, brass)
  for (let i = 1; i < 42; i += 3) {
    const [x, y, z] = arc[i]
    oval(arch, [x + 0.011, y + 0.005, z], [0.0045, 0.0045, 0.0045], signal, 12)
  }
  const crown = star(arch, [0.014, 0, 0.202], 0.032, signal)
  crown.rotation.y = Math.PI / 2
  for (let i = 0; i < 26; i++) {
    oval(
      fixed,
      [gx + 0.085 * (rng() - 0.5), 0.395 + rng() * 0.044, 0.137 + rng() * 0.042],
      [0.043, 0.03, 0.04],
      ivory,
      16,
    )
  }
  // Snow-covered row houses and cut timber trees behind the rails.
  for (let i = 1; i < 8; i++) {
    const x = 0.188,
      y = -0.364 + i * 0.102,
      h = 0.062 + rng() * 0.059
    box(fixed, [x, y, 0.1 + h / 2], [0.068, 0.082, h], [red, wood, pine][i % 3], 0.003)
    box(fixed, [x, y, 0.106 + h], [0.078, 0.092, 0.014], ivory, 0.005)
    box(fixed, [x, y + 0.026, 0.12 + h], [0.018, 0.014, 0.029], wood, 0.002)
    box(fixed, [x, y + 0.026, 0.136 + h], [0.021, 0.017, 0.006], ivory, 0.002)
    for (let j = -1; j <= 1; j++) {
      box(fixed, [x + 0.0345, y + j * 0.023, 0.108 + h * 0.6], [0.003, 0.014, 0.024], glass)
      box(fixed, [x + 0.0365, y + j * 0.023, 0.108 + h * 0.6], [0.001, 0.015, 0.002], wood)
    }
    box(fixed, [x + 0.034, y, 0.118], [0.004, 0.023, 0.036], charcoal)
  }
  for (let i = 0; i < 27; i++) {
    const y = -0.395 + i * 0.03
    oval(
      fixed,
      [0.258 + 0.013 * rng(), y, 0.107],
      [0.04 + rng() * 0.026, 0.042, 0.018 + rng() * 0.011],
      ivory,
      16,
    )
  }
  const fir = (x: number, y: number, size: number, decorated: boolean) => {
    const t = new T.Group()
    fixed.add(t)
    t.position.set(x, y, 0.1)
    t.scale.setScalar(size)
    lathe(t, [0, 0, 0.023], 0.022, 0.046, wood)
    for (let i = 0; i < 5; i++) {
      const r = 0.081 - i * 0.011,
        z = 0.075 + i * 0.034
      lathe(t, [0, 0, z], r, 0.089, pine, 0.005)
      lathe(t, [0, 0, z + 0.014], r * 0.8, 0.072, ivory, 0.004)
      if (decorated)
        for (let k = 0; k < 10; k++) {
          const a = k * 0.628 + i * 0.32
          oval(
            t,
            [Math.cos(a) * r * 0.89, Math.sin(a) * r * 0.89, z - 0.033],
            [0.006, 0.006, 0.007],
            k % 3 ? treeLights : red,
            10,
          )
        }
    }
    if (decorated) star(t, [0, 0, 0.276], 0.031, treeLights).rotation.y = Math.PI / 2
  }
  fir(0.604, 0.113, 0.76, true)
  fir(0.35, -0.425, 0.39, false)
  fir(0.407, -0.218, 0.39, false)
  fir(0.64, 0.421, 0.36, false)
  fir(0.208, -0.416, 0.45, false)
  fir(0.452, 0.389, 0.36, false)
  for (const [x, y] of [
    [0.604, 0.113],
    [0.403, -0.22],
    [0.206, -0.413],
    [0.64, 0.41],
  ]) {
    for (let i = 0; i < 6; i++)
      oval(
        fixed,
        [x + rng() * 0.07 - 0.035, y + rng() * 0.05 - 0.025, 0.104],
        [0.035, 0.034, 0.008 + 0.009 * rng()],
        ivory,
        16,
      )
  }
  const [, end] = track(station)
  for (let i = 0; i < 18; i++)
    box(fixed, [0.315 + i * 0.022, end, 0.109], [0.014, 0.099, 0.017], wood, 0.002)
  for (const sign of [-1, 1]) box(fixed, [0.498, end + sign * 0.031, 0.12], [0.404, 0.006, 0.006], brass)
  mergeDecor(fixed)
  const train = new T.Group()
  parent.add(train)
  const engine = locomotive(train, brass, pine, red)
  engine.position.set(0.12, 0, 0.123)
  engine.rotation.z = -Math.PI / 2
  engine.scale.setScalar(0.278)
  box(train, [0, 0, 0.145], [0.101, 0.124, 0.013], red, 0.003)
  box(train, [0, 0, 0.151], [0.1, 0.117, 0.004], brass)
  for (const x of [-0.031, 0.031])
    for (const y of [-0.033, 0.033]) {
      const wheel = lathe(train, [x, y, 0.134], 0.013, 0.005, charcoal)
      wheel.rotation.x = Math.PI
    }
  mergeDecor(train)
  const steam = Array.from({ length: 5 }, () => {
    const cloud = new T.MeshBasicMaterial({ color: '#fffaed', transparent: true, depthWrite: false })
    const puff = oval(train, [0, 0, 0], [0.01, 0.01, 0.01], cloud, 12)
    puff.raycast = () => {}
    return { cloud, puff }
  })

  const flakes = new T.InstancedMesh(new T.SphereGeometry(0.004, 8, 6), ivory, 36)
  flakes.raycast = () => {}
  flakes.frustumCulled = false
  parent.add(flakes)
  const flakePose = new T.Matrix4()
  const sled = new T.Group(),
    seat = new T.Group()
  parent.add(sled)
  sled.add(seat, pup)
  pup.scale.setScalar(0.873)
  pup.position.set(0, 0, 0.023)
  pup.rotation.z = 0.19
  box(seat, [0, 0, 0.018], [0.104, 0.139, 0.022], red, 0.01)
  box(seat, [0, 0, 0.03], [0.105, 0.138, 0.004], brass, 0.002)
  for (const side of [-1, 1]) {
    const x = side * 0.038
    tube(
      seat,
      [
        [x, -0.079, 0.019],
        [x, -0.067, 0.006],
        [x, 0.049, 0.006],
        [x, 0.083, 0.013],
        [x, 0.092, 0.037],
        [x, 0.078, 0.043],
        [x, 0.072, 0.034],
      ],
      0.004,
      brass,
    )
    for (const y of [-0.054, 0.052]) lathe(seat, [x, y, 0.013], 0.004, 0.019, brass)
  }
  mergeDecor(seat)
  return (v: LaunchState) => {
    power(v)
    roll(v.marble)
    const [x, y, z] = track(v.s)
    train.position.set(gx + v.train, end, 0)
    steam.forEach(({ cloud, puff }, i) => {
      const age = (v.train - 0.029 * i) / 0.131
      puff.visible = age > 0 && age < 1
      if (!puff.visible) return
      puff.position.set(0.173 - 0.102 * age, 0.009 * Math.sin(6 * age + i), 0.187 + 0.108 * age)
      puff.scale.setScalar(0.006 + 0.018 * age)
      cloud.opacity = 0.52 * (1 - age)
    })
    // The tilt of the sprung seat drives a small spray of snow, including
    // when a replay is scrubbed backwards or paused.
    const burst = clamp(-v.tip / 1.17, 0, 1)
    flakes.visible = v.mode === 'snow' && burst > 0 && burst < 1
    if (flakes.visible) {
      for (let i = 0; i < flakes.count; i++) {
        const a = i * 2.4
        const r = 0.025 + burst * (0.09 + 0.05 * Math.sin(i))
        const h = burst * (1 - burst) * (0.43 + 0.3 * Math.sin(i * 3.7))
        flakePose.makeTranslation(0.3 + Math.cos(a) * r, 0.377 + Math.sin(a) * r * 0.65, 0.167 + h)
        flakes.setMatrixAt(i, flakePose)
      }
      flakes.instanceMatrix.needsUpdate = true
    }
    sled.position.set(x + v.train, y, z + 0.003)
    sled.rotation.x = 0.045 + v.tip
    sled.rotation.z = -Math.atan2(track(v.s + 0.001)[0] - track(v.s - 0.001)[0], 0.002)
    const notes = bellStops.filter((s) => v.marble >= s).length
    signal.emissive.set(v.marble > 0 ? '#ffbe48' : '#573009')
    signal.emissiveIntensity = v.marble > 0 ? 2 : 1
    glass.emissive.set(notes ? '#ffaf48' : '#391903')
    treeLights.emissive.set(notes === 3 ? '#ffcc53' : '#3a1b05')
    treeLights.emissiveIntensity = notes === 3 ? 2.7 : 1
    return notes
  }
}
