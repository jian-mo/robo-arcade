import { fixtureView, keepsakes } from './fixtures'
import { village } from '../physics/village'
import { isMechanism } from '../core/stages'
import { chimeShop } from './chimes'
import { stuffedFriend, type ToyMaker } from './reindeer'
import type { fabrics } from './textiles'
import * as T from 'three'
import { arena, type Vec } from '../core/protocol'
import { blocks } from '../physics/scene'
import { solidDeck } from '../physics/workshop'
import type { Frame } from '../core/protocol'
import { quiet, chimesCleared } from '../core/presentation'
import { prizeParcel } from './souvenirs'
import { workshop } from './workshop'
import { add, box, oval, solid, standard, texture, tube } from './geometry'
import { Christmas, tabletopRadio, gold, lacquer, mergeDecor } from './holiday'
import { installMarquee } from './marquee'
import { streets } from './railway'
import { toyCounter } from './bench'
import { playFelt } from './deck'
import radioURL from '../assets/jukebox.webp'
import manhattanURL from '../assets/manhattan.webp'

const { center, goal, table, half, side, front, back } = arena
export async function buildCabinet(scene: T.Scene, full: boolean, cloth: ReturnType<typeof fabrics>) {
  const g = new T.Group()
  scene.add(g)
  const loader = new T.TextureLoader()
  const [env, jacket] = await Promise.all([loader.loadAsync(manhattanURL), loader.loadAsync(radioURL)])
  jacket.colorSpace = T.SRGBColorSpace
  jacket.anisotropy = 4
  env.colorSpace = T.SRGBColorSpace
  env.anisotropy = 4
  const floorMat = playFelt()
  const chrome = gold(),
    pearl = lacquer('#245444'),
    red = lacquer('#ac1020'),
    pine = lacquer('#074038')
  const mint = lacquer('#008479'),
    recess = standard('#102630', 0.48, 0.14)
  const cool = solid('#9cffe5'),
    warm = solid('#ffda8a')
  const trim = new T.Group()
  g.add(trim)
  const glass = new T.MeshPhysicalMaterial({
    color: '#cee7ff',
    transparent: true,
    opacity: 0.013,
    depthWrite: false,
    roughness: 0.11,
    metalness: 0.15,
    side: T.DoubleSide,
  })
  const classic = new T.Group()
  g.add(classic)
  const playMeshes: T.Object3D[] = []
  const rimGroup = new T.Group()
  g.add(rimGroup)
  let cover: T.Mesh | undefined
  for (const b of [
    ...blocks,
    { name: 'cover', center: [center, goal, table], half: [half, half, 0.001] },
  ]) {
    const size = b.half.map((v) => v * 2) as Vec
    const p = b.center as Vec
    if (['playfield', 'north', 'south', 'rim', 'cover'].includes(b.name)) {
      const geo = new T.PlaneGeometry(size[1], size[0])
      const uvs = geo.getAttribute('uv')
      for (let i = 0; i < 4; i++) {
        const y = p[1] + (uvs.getX(i) - 0.5) * size[1]
        const x = p[0] - (uvs.getY(i) - 0.5) * size[0]
        uvs.setXY(i, (y + side) / (side * 2), (front - x) / (front - back))
      }
      const top = add(classic, geo, floorMat, [p[0], p[1], table + 0.0001])
      top.rotation.z = Math.PI / 2
      top.castShadow = false
      top.receiveShadow = true
      if (b.name === 'cover') {
        cover = top
        top.visible = false
      } else {
        playMeshes.push(top)
        box(classic, p, size, recess).castShadow = false
      }
    } else if (['left', 'right', 'glass'].includes(b.name)) {
      const panel = box(classic, p, size, glass)
      panel.castShadow = panel.receiveShadow = false
    } else if (b.name !== 'ledge') box(classic, p, size, b.name === 'catch' ? mint : pearl, 0.004)
  }
  const rim = (r: number, z: number) => {
    const points: Vec[] = []
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      for (let i = 0; i <= 10; i++) {
        const u = a + (i * Math.PI) / 20
        points.push([
          center + (r - 0.009) * Math.sign(Math.cos(a + 0.78)) + 0.009 * Math.cos(u),
          goal + (r - 0.009) * Math.sign(Math.sin(a + 0.78)) + 0.009 * Math.sin(u),
          z,
        ])
      }
    }
    return points
  }
  // Trim sits level with the deck and leaves the entire physical opening clear.
  tube(rimGroup, rim(half + 0.006, 0.094), 0.009, chrome, true)
  tube(rimGroup, rim(half + 0.003, 0.0945), 0.007, mint, true)
  tube(rimGroup, rim(half + 0.001, 0.1005), 0.002, cool, true)
  tube(rimGroup, rim(half - 0.003, 0.071), 0.00145, cool, true)
  tube(rimGroup, rim(half - 0.003, 0.021), 0.00175, mint, true)
  for (const sign of [-1, 1]) {
    box(trim, [0.318, sign * 0.41, 0.072], [0.86, 0.042, 0.068], pine, 0.014)
    box(trim, [0.318, sign * 0.405, 0.107], [0.86, 0.026, 0.01], chrome, 0.004)
    box(trim, [0.318, sign * 0.393, 0.11], [0.86, 0.004, 0.005], warm)
    box(trim, [0.403, sign * 0.419, 0.126], [0.68, 0.033, 0.026], red, 0.007)
    box(trim, [0.403, sign * 0.419, 0.14], [0.675, 0.009, 0.003], chrome, 0.001)
    for (let i = 0; i < 9; i++) {
      oval(trim, [0.094 + i * 0.076, sign * 0.403, 0.126], [0.004, 0.002, 0.004], warm, 10)
    }
  }
  box(trim, [0.735, 0, 0.048], [0.034, 0.851, 0.108], red, 0.008)
  box(trim, [0.756, 0, 0.053], [0.014, 0.794, 0.068], pine, 0.006)
  const marquee = installMarquee(g)
  for (const s of [-1, 1]) oval(trim, [0.7635, s * 0.376, 0.053], [0.003, 0.006, 0.006], chrome, 14)
  for (const sign of [-1, 1])
    box(trim, [0.761, 0, 0.053 + sign * 0.034], [0.01, 0.805, 0.006], chrome, 0.003)
  box(trim, [0.727, 0, 0.102], [0.017, 0.821, 0.005], chrome, 0.002)
  box(trim, [0.732, 0, 0.106], [0.005, 0.808, 0.004], warm)
  const gate = new T.Group()
  g.add(gate)
  for (const [from, to, part] of [
    [-0.397, 0.064, trim],
    [0.064, 0.32, gate],
    [0.32, 0.397, trim],
  ] as const) {
    const y = (from + to) / 2,
      w = to - from
    box(part, [0.149, y, 0.105], [0.031, w, 0.064], pine, 0.003)
    box(part, [0.164, y, 0.14], [0.012, w, 0.007], chrome, 0.002)
    box(part, [0.166, y, 0.133], [0.007, w, 0.0035], warm)
    box(part, [0.165, y, 0.102], [0.009, w, 0.003], chrome)
    for (let k = -4; k <= 4; k++)
      if (k * 0.092 > from && k * 0.092 < to)
        oval(part, [0.166, k * 0.092, 0.119], [0.0025, 0.0037, 0.0037], chrome, 12)
  }
  mergeDecor(gate)
  const shop = new T.Group()
  Christmas(shop, env)
  const departure = streets(shop, gate, chrome, pine, red)
  const display = new T.Group()
  g.add(display)
  const respond = toyCounter(display, chrome, red, pine)
  playMeshes.push(display)
  const radio = tabletopRadio(g, jacket)
  const { velboa, knit } = await cloth
  const villageSet = new T.Group()
  g.add(villageSet)
  playMeshes.push(villageSet)
  const fixtures = fixtureView(villageSet, velboa, knit, (f) => {
    if (!isMechanism(f.stage)) throw Error('Unknown fixture')
    return village(f.stage, f.rig!.seed)
  })
  const collect = keepsakes(shop, velboa, knit)
  const parcel = prizeParcel(shop, velboa, knit)
  g.add(shop)
  const chimes = new T.Group()
  g.add(chimes)
  playMeshes.push(chimes)
  let consoleState: ReturnType<typeof chimeShop> | undefined
  let seenStage: Frame['stage'] | undefined
  let wasQuiet = quiet
  mergeDecor(trim)
  const fill = new T.PointLight('#62fff1', 0.014, 0.29, 2)
  fill.position.set(center, goal, 0.065)
  g.add(fill)
  const big = new T.HemisphereLight('#daeaff', '#d87b59', 0.42)
  big.position.set(0, 0, 1)
  scene.add(big)
  const key = new T.DirectionalLight('#ffedda', 2.06)
  key.position.set(1.02, -0.69, 1.24)
  key.target.position.set(0.45, 0, 0.1)
  Object.assign(key.shadow.camera, {
    left: -0.58,
    right: 0.58,
    top: 0.68,
    bottom: -0.58,
    near: 0.18,
    far: 2.75,
  })
  key.shadow.mapSize.set(full ? 2048 : 1024, full ? 2048 : 1024)
  key.shadow.normalBias = 0.00019
  key.shadow.bias = -0.000065
  key.shadow.radius = full ? 8 : 4
  key.castShadow = true
  scene.add(key, key.target)
  const edge = new T.DirectionalLight('#b2deff', 1.17)
  edge.position.set(-0.72, 0.6, 0.44)
  scene.add(edge)
  const bounce = new T.PointLight('#ffd8aa', 0.037, 0.73, 2)
  bounce.position.set(0.46, -0.23, 0.46)
  scene.add(bounce)
  const shadowMap = texture(128, 128, (c) => {
    const s = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    s.addColorStop(0, '#1a0e13f0')
    s.addColorStop(0.55, '#270f177f')
    s.addColorStop(1, '#77392300')
    c.fillStyle = s
    c.fillRect(0, 0, 128, 128)
  })
  const shadow = add(
    g,
    new T.PlaneGeometry(0.105, 0.092),
    new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
    [0, 0, 0.1005],
  )
  // Scalloped bounce from the shop sconces, contained outside the deck.
  for (const s of [-1, 1]) {
    const spill = new T.PointLight('#ffac51', 0.08, 0.54, 2)
    spill.position.set(-0.23, 0.534 * s, 0.249)
    shop.add(spill)
  }
  const props = new T.Group()
  g.add(props)
  playMeshes.push(props)
  let stage: Frame['stage'] = 'grab'
  // Scene-owned texture handles use the decoded images already loaded for Mochi.
  const make: ToyMaker = (id) =>
    stuffedFriend(id, (full ? 0.32 : 0.18) * (id === 'bunny' ? 1.25 : 1), velboa.clone(), knit.clone())
  let pose = workshop(props, stage, make)
  const update = (frame: Frame, align: number, seconds = 0) => {
    fixtures(frame)
    collect(frame)
    departure(frame, seconds)
    shop.visible = !quiet
    respond(frame)
    if (!consoleState && seenStage !== frame.stage) {
      seenStage = frame.stage
      if (frame.rig || frame.launch || frame.chimes || chimesCleared())
        consoleState = chimeShop(chimes, velboa)
    }
    consoleState?.(frame)
    if (stage !== frame.stage || wasQuiet !== quiet) {
      const changed = stage !== frame.stage
      wasQuiet = quiet
      stage = frame.stage
      const playing = isMechanism(stage) || stage === 'launch' || stage === 'chimes'
      classic.visible = trim.visible = display.visible = gate.visible = !playing
      edge.color.set(playing ? '#ffdcb4' : '#b2deff')
      key.color.set(playing ? '#ffdcb4' : '#ffedda')
      big.color.set(playing ? '#ffe6c8' : '#daeaff')
      const flat = solidDeck(stage)
      rimGroup.visible = !flat && stage !== 'chimney'
      fill.visible = !flat
      if (cover && cover.visible !== flat) {
        cover.visible = flat
        if (flat) playMeshes.push(cover)
        else playMeshes.splice(playMeshes.indexOf(cover), 1)
      }
      if (!playing) {
        const material = playFelt(stage)
        floorMat.map?.dispose()
        floorMat.map = material.map
        floorMat.needsUpdate = true
        material.dispose()
      }
      if (changed) pose = workshop(props, stage, make)
    }
    parcel(frame)
    pose(frame, seconds)
    marquee(frame, align)
  }
  return { playMeshes, radio, shadow, key, marquee: update }
}
