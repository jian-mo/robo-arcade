import * as T from 'three'
import { christmasLaunch } from './launch'
import { basket, keys, labels, bench } from '../physics/chimes'
import type { Frame, Vec } from '../core/protocol'
import { quiet, chimesCleared } from '../core/presentation'
import { add, box, oval, random, ring, standard, texture, tube } from './geometry'
import { glowMap, gold, lacquer, mergeDecor } from './holiday'
import { walnut, bow } from './finishes'
import { playFelt } from './deck'

function disc(g: T.Group, p: Vec, r: number, h: number, m: T.Material, top = r) {
  const a = add(g, new T.CylinderGeometry(top, r, h, 56), m, p)
  a.rotation.x = Math.PI / 2
  return a
}

function biscuit(fabric: T.Texture) {
  const g = new T.Group()
  const nap = (color: string) => {
    const m = standard(color, 0.97, 0)
    m.map = m.bumpMap = fabric
    m.bumpScale = 0.00048
    return m
  }
  const cookie = nap('#ea9953'),
    chocolate = nap('#97502d'),
    icing = nap('#fff2cb')
  const thread = standard('#361e16'),
    berry = nap('#aa1830'),
    pine = nap('#235345')
  const edge = (z: number, r: number, m: T.Material) => {
    const a = ring(g, [0, 0, z], 0.069, r, m)
    a.scale.y = 1.15
  }
  oval(g, [0, 0, 0.026], [0.074, 0.085, 0.03], berry)
  edge(0.043, 0.009, berry)
  edge(0.047, 0.0018, icing)
  oval(g, [0, 0, 0.042], [0.067, 0.077, 0.014], pine)
  for (let i = 0; i < 44; i++) {
    const a = (i * Math.PI) / 22
    oval(g, [0.075 * Math.cos(a), 0.086 * Math.sin(a), 0.033], [0.001, 0.001, 0.0026], icing, 8)
  }
  oval(g, [-0.019, 0.006, 0.067], [0.045, 0.056, 0.035], cookie)
  oval(g, [0.012, 0, 0.087], [0.045, 0.054, 0.042], cookie, 48)
  for (const sign of [-1, 1]) {
    oval(g, [0.002, 0.05 * sign, 0.081], [0.035, 0.019, 0.037], chocolate).rotation.x = -0.42 * sign
    oval(g, [0.051, 0.032 * sign, 0.056], [0.022, 0.016, 0.014], cookie)
    oval(g, [0.067, 0.032 * sign, 0.056], [0.007, 0.012, 0.009], icing)
    tube(
      g,
      [
        [0.052, 0.012 * sign, 0.092],
        [0.053, 0.02 * sign, 0.089],
        [0.049, 0.029 * sign, 0.093],
      ],
      0.00135,
      thread,
    )
    oval(g, [0.048, 0.029 * sign, 0.082], [0.003, 0.007, 0.0038], nap('#de825c'))
  }
  oval(g, [0.052, 0, 0.077], [0.014, 0.021, 0.014], icing)
  oval(g, [0.066, 0, 0.083], [0.005, 0.007, 0.0045], thread)
  tube(
    g,
    [
      [0.066, 0, 0.082],
      [0.066, 0, 0.076],
      [0.065, 0.005, 0.074],
    ],
    0.0007,
    thread,
  )
  const ribbon = new T.Group()
  ribbon.position.set(0.012, -0.032, 0.12)
  g.add(ribbon)
  bow(ribbon, berry, icing, 0, 0.054)
  oval(ribbon, [0, 0, 0.003], [0.008, 0.007, 0.007], berry)
  mergeDecor(g)
  return g
}

function chimeKey(i: number) {
  const g = new T.Group(),
    base = new T.Group(),
    cap = new T.Group()
  const trim = gold(),
    wood = walnut(),
    dark = standard('#43251b', 0.57, 0.29)
  wood.color.setRGB(2.2, 1.8, 1.35)
  const brass = standard('#efbc66', 0.39, 0.73)
  const mark = texture(512, 512, (c) => {
    const rand = random(321)
    c.fillStyle = '#ffe8b6'
    c.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y++) {
      c.fillStyle = 'rgba(105,63,31,' + rand() * 0.14 + ')'
      c.fillRect(0, y, 512, 1)
    }
    c.strokeStyle = c.fillStyle = '#603316'
    for (const r of [214, 220]) {
      c.beginPath()
      c.arc(256, 256, r, 0, 2 * Math.PI)
      c.stroke()
    }
    c.textAlign = 'center'
    c.font = 'bold 112px Georgia'
    c.fillText(['C', 'E', 'G'][i], 256, 256)
    c.font = 'bold 56px DM'
    c.fillText(labels[i].toUpperCase(), 256, 333)
    for (const s of [-1, 1]) {
      c.beginPath()
      c.moveTo(256 + 116 * s, 212)
      c.lineTo(256 + 129 * s, 224)
      c.lineTo(256 + 116 * s, 236)
      c.lineTo(256 + 103 * s, 224)
      c.fill()
    }
  })
  const engraved = standard('#ffdb8c', 0.39, 0.59)
  engraved.map = mark
  box(base, [0, 0, 0.5], [0.128, 0.128, 1], wood, 0.009)
  for (const z of [0.09, 0.89]) box(base, [0, 0, z], [0.129, 0.129, 0.047], trim, 0.004)
  mergeDecor(base)
  g.add(base, cap)
  const socket = new T.Group()
  disc(socket, [0, 0, 0], 0.053, 0.003, dark)
  ring(socket, [0, 0, 0.001], 0.051, 0.002, trim)
  disc(socket, [0, 0, 0.003], 0.026, 0.006, brass)
  for (const x of [-0.05, 0.05])
    for (const y of [-0.05, 0.05]) {
      disc(socket, [x, y, 0.0007], 0.004, 0.0014, trim)
      box(socket, [x, y, 0.0015], [0.001, 0.006, 0.0003], dark).rotation.z = 0.66
    }
  const lens = standard('#752415', 0.25, 0.12)
  const lamp = ring(socket, [0, 0, 0.002], 0.048, 0.0022, lens)
  lamp.castShadow = false
  oval(socket, [0.064, 0, -0.004], [0.004, 0.008, 0.004], lens)
  mergeDecor(socket)
  const latch = new T.Group()
  box(latch, [0.057, 0, 0.001], [0.007, 0.018, 0.0025], trim, 0.001)
  oval(latch, [0.057, 0, 0.003], [0.002, 0.003, 0.001], lens)
  socket.add(latch)
  g.add(socket)
  disc(cap, [0, 0, -0.011], 0.019, 0.02, brass)
  disc(cap, [0, 0, -0.005], 0.046, 0.006, brass)
  disc(cap, [0, 0, -0.002], 0.046, 0.0039, trim, 0.042)
  ring(cap, [0, 0, -0.005], 0.0456, 0.00065, dark)
  const face = add(cap, new T.CircleGeometry(0.042, 64), engraved, [0, 0, 0])
  face.rotation.z = Math.PI / 2
  mergeDecor(cap)
  return {
    g,
    place([x, y, z]: Vec) {
      g.position.set(x, y, 0.1)
      const h = z - 0.124
      base.scale.z = h
      socket.position.z = h
    },
    update(stroke: number, angle: number, on: boolean, pressed: boolean) {
      cap.position.z = socket.position.z + 0.024 - stroke
      latch.rotation.z = angle
      lens.emissive.set(on ? '#ffc24e' : pressed ? '#ff6d30' : '#170a02')
      lens.emissiveIntensity = on ? 2 : 1
    },
  }
}

function festoon(parent: T.Group) {
  const g = new T.Group(),
    red = standard('#ac1925', 0.78),
    metal = gold()
  const pine = ['#154030', '#295638', '#0b3223'].map((c) => standard(c, 0.9))
  const rand = random(513),
    bulb = standard('#bf854f')
  const glows = new T.Group(),
    glow = new T.SpriteMaterial({ map: glowMap(), depthWrite: false, blending: T.AdditiveBlending })
  parent.add(g, glows)
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 84; i++) {
      const u = i / 84,
        y = s * (0.135 + 0.42 * u),
        z = 0.542 - 0.052 * Math.sin(u * Math.PI)
      for (let j = 0; j < 3; j++) {
        const t = oval(
          g,
          [0.096 + rand() * 0.028, y, z + (rand() - 0.5) * 0.054],
          [0.012, 0.03, 0.008],
          pine[(j + i) % 3],
          8,
        )
        t.rotation.x = (rand() - 0.5) * 1.8
      }
      if (i % 6 === 0) {
        oval(g, [0.139, y, z - 0.017], [0.005, 0.005, 0.006], bulb, 10)
        const sprite = new T.Sprite(glow)
        sprite.position.set(0.148, y, z - 0.017)
        sprite.scale.setScalar(0.088)
        glows.add(sprite)
      }
      if (i % 14 === 0)
        oval(g, [0.129, y, z + 0.013], [0.012, 0.012, 0.012], i % 28 === 0 ? red : metal, 14)
    }
    const ribbon = new T.Group()
    ribbon.position.set(0.143, s * 0.367, 0.485)
    g.add(ribbon)
    bow(ribbon, red, metal, 0, 0.12)
    for (const dir of [-1, 1])
      box(ribbon, [0, 0.017 * dir, -0.024], [0.004, 0.017, 0.063], red, 0.002).rotation.x = dir * 0.42
    oval(ribbon, [0, 0, 0], [0.013, 0.015, 0.012], red)
  }
  mergeDecor(g)
  return (on: boolean) => {
    glows.visible = on
    bulb.emissive.set(on ? '#ffd996' : '#261406')
    bulb.emissiveIntensity = on ? 3 : 1
  }
}

function banker(parent: T.Group, s: number) {
  const g = new T.Group(),
    golden = gold(),
    shade = lacquer('#106946'),
    glass = standard('#ffe6c8')
  parent.add(g)
  g.position.set(0.105, s * 0.357, 0.13)
  disc(g, [0, 0, 0.007], 0.052, 0.014, golden, 0.045)
  disc(g, [0, 0, 0.019], 0.039, 0.013, golden, 0.022)
  disc(g, [0, 0, 0.084], 0.009, 0.125, golden)
  for (const z of [0.037, 0.125, 0.14]) disc(g, [0, 0, z], 0.014, 0.008, golden)
  tube(
    g,
    [
      [0, -0.082, 0.195],
      [0, -0.074, 0.15],
      [0, 0, 0.14],
      [0, 0.074, 0.15],
      [0, 0.082, 0.195],
    ],
    0.004,
    golden,
  )
  box(g, [0, 0, 0.194], [0.089, 0.15, 0.054], shade, 0.026)
  box(g, [0, 0, 0.172], [0.09, 0.149, 0.011], golden, 0.005)
  box(g, [0.002, 0, 0.166], [0.086, 0.144, 0.012], glass, 0.006)
  for (const side of [-1, 1]) oval(g, [0, side * 0.08, 0.191], [0.009, 0.007, 0.009], golden)
  for (let i = 0; i < 13; i++)
    oval(g, [0.031, 0.055 * s, 0.16 - i * 0.004], [0.002, 0.002, 0.002], golden, 8)
  oval(g, [0.031, 0.055 * s, 0.107], [0.004, 0.004, 0.006], golden)
  mergeDecor(g)
  const light = new T.PointLight('#ffbe63', 0, 0.59, 2)
  light.position.set(0.077, 0, 0.145)
  g.add(light)
  return (on: boolean) => {
    glass.emissive.set(on ? '#ffcf75' : '#000000')
    glass.emissiveIntensity = on ? 2.3 : 0
    shade.emissive.set(on ? '#338340' : '#000000')
    light.intensity = on ? 0.109 : 0
  }
}

export function chimeShop(parent: T.Group, fabric: T.Texture) {
  const consoleGroup = new T.Group(),
    lights = new T.Group(),
    pup = biscuit(fabric)
  const shelf = new T.Group()
  const finish = walnut()
  box(shelf, [-0.13, -0.335, 0.13], [0.17, 0.206, 0.02], finish, 0.007)
  box(shelf, [-0.049, -0.335, 0.133], [0.008, 0.205, 0.004], gold(), 0.002)
  for (const side of [-1, 1])
    box(shelf, [-0.138, -0.335 + side * 0.074, 0.076], [0.08, 0.023, 0.098], finish, 0.005)
  mergeDecor(shelf)
  parent.add(consoleGroup, lights, pup, shelf)
  const zones = [banker(lights, -1), banker(lights, 1), festoon(lights)]
  const { front, back, side } = bench
  const surround = new T.Group(),
    wood = walnut(),
    trim = gold(),
    red = lacquer('#85192b')
  box(surround, [0.44, 0, 0.019], [front - back, side * 2, 0.16], wood, 0.004)
  box(surround, [0.749, 0, 0.042], [0.024, 0.978, 0.118], wood, 0.006)
  for (const z of [0.015, 0.092]) box(surround, [0.761, 0, z], [0.004, 0.97, 0.004], trim, 0.002)
  box(surround, [0.13, 0, 0.105], [0.019, 0.984, 0.05], wood, 0.005)
  box(surround, [0.132, 0, 0.129], [0.016, 0.976, 0.004], trim, 0.002)
  for (const s of [-1, 1]) {
    box(surround, [0.44, s * 0.482, 0.06], [0.63, 0.025, 0.136], red, 0.006)
    box(surround, [0.44, s * 0.482, 0.128], [0.627, 0.012, 0.003], trim, 0.001)
  }
  mergeDecor(surround)
  consoleGroup.add(surround)
  let clean = quiet
  const deck = add(
    consoleGroup,
    new T.PlaneGeometry(2 * side, front - back),
    playFelt('chimes'),
    [0.44, 0, 0.1],
  )
  deck.rotation.z = Math.PI / 2
  deck.castShadow = false
  const pads = labels.map((_, i) => chimeKey(i))
  consoleGroup.add(...pads.map((p) => p.g))
  const ride = new T.Group()
  consoleGroup.add(ride)
  let play: ReturnType<typeof christmasLaunch> | undefined
  let seed = 0,
    unlocked = false,
    prior = ''
  return (frame: Frame) => {
    const c = frame.chimes
    const state = frame.stage + quiet
    if (state !== prior) {
      prior = state
      unlocked = chimesCleared()
      consoleGroup.visible = !!c || !!frame.launch || !!frame.rig
      lights.visible = !quiet && (consoleGroup.visible || unlocked)
      shelf.visible = (!consoleGroup.visible || !!frame.rig) && unlocked && lights.visible
      pup.visible = !!c || shelf.visible
      ride.visible = !!frame.launch
      for (const p of pads) p.g.visible = !!c
      if (c) pup.position.set(...basket)
      else pup.position.set(-0.13, -0.323, 0.14)
      pup.rotation.z = c ? -0.35 : 0.27
      if (!c) zones.forEach((zone) => zone(unlocked))
      if (clean !== quiet) {
        clean = quiet
        const next = playFelt('chimes')
        deck.material.dispose()
        deck.material.map?.dispose()
        deck.material = next
      }
    }
    if (frame.launch) {
      play ??= christmasLaunch(ride, biscuit(fabric))
      const lit = play(frame.launch)
      zones.forEach((z, i) => z(lit > i))
    }
    if (!c) return
    if (c.seed !== seed) {
      seed = c.seed
      keys(seed).forEach((k, i) => pads[i].place(k.center))
    }
    pads.forEach((p, i) => {
      const lit = (c.lit & (1 << i)) !== 0
      p.update(c.stroke[i], c.latch[i], lit, c.stroke[i] >= 0.011)
      zones[i](lit)
    })
  }
}
