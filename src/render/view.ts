import * as T from 'three/webgpu'
import { direct } from '../core/cinematography'
import type { Film } from '../core/film'
import { shopReflections } from './reflections'
import { track } from '../physics/launch'
import { arena, bodies, cabinet, world, type Part, type Frame, type Vec } from '../core/protocol'

import { quiet } from '../core/presentation'
import { buildArm } from './arm'
import { buildReindeer } from './reindeer'
import { fabrics } from './textiles'
import { compliance } from './compression'
import { optics } from './optics'
import { chuteStage, departureAt } from '../core/delivery'
import { returnSlide } from './delivery'
import { freeCamera } from './free-camera'
import { buildCabinet } from './cabinet'
import { solidDeck } from '../physics/workshop'
import { disposeTree, ring, solid } from './geometry'

export type View = 'front' | 'top' | 'wrist' | 'wide' | 'portrait' | 'free'
export async function createView(
  canvas: HTMLCanvasElement,
  redraw: () => void,
  mini: HTMLElement,
  lost: (msg: string) => void,
  ready: (step: 'cloth' | 'arm' | 'cabinet' | 'graphics') => void,
  capture?: (scene: T.Scene) => void,
) {
  const forceWebGL = new URL(location.href).searchParams.get('renderer') === 'webgl'
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    forceWebGL,
  })
  const small = matchMedia('(max-width: 740px), (max-width: 1200px) and (any-pointer: coarse)').matches
  const scene = new T.Scene()
  const groups = {} as Record<Part, T.Group>
  for (const name of bodies) {
    const g = new T.Group()
    g.name = name
    scene.add(g)
    groups[name] = g
  }
  // Overlap device selection with network requests and image decoding.
  const cloth = fabrics()
  const [{ velboa, knit }, badge, { playMeshes, radio, shadow, key, marquee }] = await Promise.all([
    cloth.then((v) => {
      ready('cloth')
      return v
    }),
    buildArm(groups).then((v) => {
      ready('arm')
      return v
    }),
    buildCabinet(scene, !small, cloth).then((v) => {
      ready('cabinet')
      return v
    }),
    renderer.init().then(() => ready('graphics')),
  ])
  const gpu = renderer.coordinateSystem === T.WebGPUCoordinateSystem
  if (!gpu) key.shadow.mapSize.set(1024, 1024)
  renderer.onDeviceLost = () => lost('Graphics device lost. Reload the arena to reconnect.')
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  scene.background = new T.Color('#0c223b')
  const env = shopReflections()
  const pmrem = new T.PMREMGenerator(renderer)
  const target = pmrem.fromScene(env, 0.035)
  scene.environment = target.texture
  scene.environmentIntensity = 0.37
  pmrem.dispose()
  disposeTree(env)
  const camera = new T.PerspectiveCamera(40, 1, 0.006, 5)
  const top = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 5)
  const ray = new T.Raycaster()
  const animateMochi = buildReindeer(groups, small ? 0.53 : 1, velboa, knit)

  const springs = gpu ? compliance(renderer, groups) : null
  const marker = ring(scene, [0, 0, 0], 0.009, 0.0013, solid('#04747a'))
  const markerRim = ring(scene, [0, 0, 0], 0.011, 0.0008, solid('#fffbe8'))
  const guides = new T.Group()
  scene.add(guides)
  guides.visible = false
  const cursor = ring(guides, [0, 0, 0], 0.009, 0.0013, solid('#22f3ea'))
  const plumb = ring(guides, [0, 0, 0], 0.007, 0.0011, solid('#127b75'))
  const destination = ring(guides, [0, 0, 0], 0.014, 0.0015, solid('#ffe050'))
  const trace = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineDashedMaterial({ color: '#176361', dashSize: 0.006, gapSize: 0.004 }),
  )
  trace.frustumCulled = false
  guides.add(trace)
  const arrows = [0, 1].map(() => {
    const arrow = new T.ArrowHelper(new T.Vector3(0, 1, 0), new T.Vector3(), 0.03, 0x13ffe9, 0.01, 0.005)
    guides.add(arrow)
    return arrow
  })
  let inset = !mini.hidden
  const secondary = new T.PerspectiveCamera(57, 1, 0.005, 4)
  marker.visible = markerRim.visible = false
  let active: T.Camera = camera
  let expanded = false
  let view: View = 'front',
    w = 0,
    h = 0,
    aspect = 1
  const plush = new T.Vector3()
  const v = new T.Vector3()
  const aim = new T.Vector3()
  function perspective(pos: Vec, to: Vec, width: number) {
    camera.up.set(0, 0, 1)
    camera.position.set(...pos)
    const dist = camera.position.distanceTo(v.set(...to))
    const height = width / Math.min(1.72, aspect)
    camera.fov = ((2 * Math.atan(height / (2 * dist))) / Math.PI) * 180
    camera.aspect = aspect
    camera.lookAt(v)
    camera.updateProjectionMatrix()
  }
  const free = freeCamera(canvas, () => {
    if (view === 'free') {
      free.apply(camera, aspect, expanded)
      redraw()
    }
  })
  function adjust() {
    if (view === 'top') {
      const half = expanded ? Math.max(0.327, 0.496 / aspect) : Math.max(0.31, 0.416 / aspect)
      top.left = -half * aspect
      top.right = half * aspect
      top.bottom = -half
      top.top = half
      top.position.set(0.445, 0, 1.3)
      top.up.set(-1, 0, 0)
      top.lookAt(0.445, 0, 0)
      top.updateProjectionMatrix()
      active = top
    } else {
      active = camera
      if (view === 'free') free.apply(camera, aspect, expanded)
      if (view === 'wide') perspective([2.055, 0.682, 0.834], [0.31, -0.017, 0.377], 2.295)
      if (view === 'front' && expanded) perspective([1.24, 0, 0.544], [0.45, 0, 0.177], 1.045)
      else if (view === 'front') perspective([1.04, -0.028, 0.425], [0.469, 0.028, 0.2], 0.617)
      if (view === 'wrist') {
        const hand = groups.hand
        camera.position.set(0.082, 0, 0.065).applyQuaternion(hand.quaternion).add(hand.position)
        aim.set(0, 0, 0.15).applyQuaternion(hand.quaternion).add(hand.position)
        camera.up.set(-1, 0, 0).applyQuaternion(hand.quaternion)
        camera.fov = 61
        camera.aspect = aspect
        camera.lookAt(aim)
        camera.updateProjectionMatrix()
      }
      if (view === 'portrait') {
        const pos = groups.mochi.position
        perspective([pos.x + 0.205, pos.y + 0.038, pos.z + 0.1], [pos.x, pos.y, pos.z + 0.031], 0.287)
      }
    }
  }
  const fx = gpu && !small ? optics(renderer, scene, camera) : null
  let exporting: Film | undefined
  function size() {
    if (exporting) {
      w = exporting.width
      h = exporting.height
      aspect = w / h
      renderer.setSize(w, h, false)
      adjust()
      return
    }
    const width = Math.max(1, canvas.clientWidth),
      height = Math.max(1, canvas.clientHeight)
    const scale = Math.min(
      window.devicePixelRatio || 1,
      small ? 1.5 : 1.8,
      Math.sqrt((small ? 720000 : 2250000) / (width * height)),
    )
    const nextW = Math.round(width * scale),
      nextH = Math.round(height * scale)
    if (nextW === w && nextH === h) return
    w = nextW
    h = nextH
    aspect = w / h
    renderer.setSize(w, h, false)
    adjust()
  }
  // Construct the lower shelf once. It shares the room lights and toy meshes.
  const delivery = returnSlide(scene, velboa)
  function draw(f: Frame, finale?: number) {
    if (expanded !== !!(f.rig || f.chimes || f.launch)) {
      expanded = !!(f.rig || f.chimes || f.launch)
      adjust()
    }
    delivery.set.visible = !quiet && chuteStage(f.stage)
    badge.visible = !quiet
    marquee(
      f,
      inset && !exporting && view === 'free'
        ? mini.parentElement?.classList.contains('swap')
          ? 1
          : -1
        : 0,
      quiet ? 0 : finale,
    )
    for (let i = 0; i < bodies.length; i++) {
      const g = groups[bodies[i]],
        j = i * 7,
        q = f.bodies
      if (i >= 11) {
        g.visible = !expanded
        if (expanded) {
          if (f.rig) g.position.fromArray(f.rig.poses, 7 * f.rig.focus)
          else if (f.launch) {
            const [x, y, z] = track(f.launch.s)
            g.position.set(x + f.launch.train, y, z + 0.052)
          } else g.position.set(0.32, 0.35, 0.15)
          continue
        }
      }
      g.position.fromArray(q, j)
      g.quaternion.set(q[j + 4], q[j + 5], q[j + 6], q[j + 3]).normalize()
    }
    if (!quiet && finale !== undefined && f.stage === 'express') {
      const path = departureAt(f.stage, finale, f.mechanism)
      const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), path.turn)
      const start = new T.Vector3(0.47, 0.184 + f.mechanism, 0),
        end = new T.Vector3(path.x, path.y, 0)
      for (const name of bodies.slice(bodies.indexOf('mochi'))) {
        const toy = groups[name]
        toy.position.sub(start).applyQuaternion(turn).add(end)
        toy.quaternion.premultiply(turn)
      }
    }
    if (!expanded) {
      animateMochi(f.squeeze)
      springs?.update(f)
    }
    // Below the deck only. Never cut or move the player's camera.
    if (finale !== undefined && delivery.set.visible && view !== 'portrait')
      delivery.update(finale, groups)
    plush.copy(groups.mochi.position)
    shadow.visible =
      !expanded &&
      plush.z > arena.table &&
      (solidDeck(f.stage) ||
        !(Math.abs(plush.y - arena.goal) < arena.half && Math.abs(plush.x - arena.center) < arena.half))
    shadow.position.set(plush.x, plush.y, arena.table + 0.00045)
    const lift = Math.max(0, plush.z - 0.13)
    shadow.scale.setScalar(1 + Math.min(0.6, lift * 5))
    shadow.material.opacity = T.MathUtils.clamp(0.94 - lift * 7, 0, 0.94)
    if (view === 'wrist' || view === 'portrait') adjust()
    if (guides.visible) {
      cursor.position.set(...world(f.tool))
      cursor.quaternion.copy(groups.hand.quaternion)
      plumb.position.copy(cursor.position)
      plumb.position.z = arena.table + 0.001
      destination.visible = !!f.target
      if (f.target) destination.position.set(...world(f.target))
      const line = trace.geometry.getAttribute('position')
      line.setXYZ(0, cursor.position.x, cursor.position.y, cursor.position.z)
      line.setXYZ(1, plumb.position.x, plumb.position.y, plumb.position.z)
      line.needsUpdate = true
      trace.computeLineDistances()
      arrows.forEach((arrow, i) => {
        const finger = i === 0 ? groups.left_finger : groups.right_finger
        arrow.visible = f.force[i] > 0.05
        if (!arrow.visible) return
        arrow.position.set(0, 0, 0.0445).applyQuaternion(finger.quaternion).add(finger.position)
        arrow.setDirection(v.set(0, -1, 0).applyQuaternion(finger.quaternion))
        arrow.setLength(0.015 + Math.min(10, f.force[i]) * 0.007, 0.008, 0.006)
      })
    }
    if (capture) {
      capture(scene)
      return
    }
    if (exporting?.cinema) {
      const { eye, subject, width } = direct(f)
      perspective(eye, subject, width)
      const show = guides.visible,
        mark = marker.visible
      guides.visible = marker.visible = markerRim.visible = false
      try {
        if (fx) fx.render(true, camera.position.distanceTo(v.set(...subject)))
        else renderer.render(scene, camera)
      } finally {
        guides.visible = show
        marker.visible = markerRim.visible = mark
      }
    } else if (fx && active === camera) fx.render(view === 'portrait')
    else renderer.render(scene, active)
    if (inset && !exporting) {
      const r = mini.getBoundingClientRect(),
        bounds = canvas.getBoundingClientRect()
      // During browser resize or a hidden tab, the backing canvas may
      // still be drawable while the two CSS boxes have no area.
      if (!bounds.width || !bounds.height || !r.width || !r.height) return
      const sx = w / bounds.width,
        sy = h / bounds.height
      const left = Math.round((r.x - bounds.x) * sx),
        topEdge = Math.round((r.top - bounds.top) * sy)
      const width = Math.round(r.width * sx),
        height = Math.round(r.height * sy)
      if (width < 1 || height < 1 || left < 0 || topEdge < 0 || left + width > w || topEdge + height > h)
        return
      secondary.aspect = width / height
      if (view === 'wrist') {
        secondary.position.set(1.035, -0.02, 0.49)
        secondary.up.set(0, 0, 1)
        secondary.lookAt(0.466, 0.021, 0.193)
        secondary.fov = 43
      } else {
        const hand = groups.hand
        secondary.position.set(0.082, 0, 0.065).applyQuaternion(hand.quaternion).add(hand.position)
        aim.set(0, 0, 0.15).applyQuaternion(hand.quaternion).add(hand.position)
        secondary.up.set(-1, 0, 0).applyQuaternion(hand.quaternion)
        secondary.lookAt(aim)
        secondary.fov = 61
      }
      secondary.updateProjectionMatrix()
      renderer.setViewport(left, topEdge, width, height)
      renderer.setScissor(left, topEdge, width, height)
      renderer.setScissorTest(true)
      key.shadow.autoUpdate = false
      renderer.render(scene, secondary)
      key.shadow.autoUpdate = true
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, w, h)
    }
  }
  function measure(x: number, y: number): Vec | null | 'jukebox' {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2((2 * (x - r.left)) / r.width - 1, 1 - (2 * (y - r.top)) / r.height),
      active,
    )
    // A depth pick returns only the surface directly under the pointer.
    const hits = ray.intersectObjects([...playMeshes, ...Object.values(groups)], true)
    const hit = hits.find(({ object }) => {
      for (let p: T.Object3D | null = object; p; p = p.parent) if (!p.visible) return false
      return true
    })
    if (radio.parent?.visible) {
      const pick = ray.intersectObject(radio, true)[0]
      if (pick && (!hit || pick.distance < hit.distance)) return 'jukebox'
    }
    if (!hit) return null
    const point = cabinet(hit.point.toArray()).map(Math.round) as Vec
    marker.position.set(...world(point))
    marker.position.z += 0.001
    markerRim.position.copy(marker.position)
    marker.visible = markerRim.visible = true
    redraw()
    return point
  }
  size()
  const watcher = new ResizeObserver(() => {
    const oldW = w,
      oldH = h
    size()
    if (oldW !== w || oldH !== h) redraw()
  })
  watcher.observe(canvas)
  return {
    backend: gpu ? 'WebGPU' : 'WebGL 2',
    draw,
    free,
    measure,
    exportSize: (value?: Film) => {
      springs?.reset()
      exporting = value
      free.enable(view === 'free' && !exporting)
      size()
      if (!value) adjust()
    },
    inset: (on: boolean) => {
      inset = on
      redraw()
    },
    guides: (on: boolean) => {
      guides.visible = on
      redraw()
    },
    clearMarker: () => {
      marker.visible = markerRim.visible = false
      redraw()
    },
    change: (cam: View) => {
      view = cam
      free.enable(view === 'free' && !exporting)
      adjust()
      redraw()
    },
    dispose: () => {
      watcher.disconnect()
      free.dispose()
      fx?.dispose()
      springs?.dispose()
      key.shadow.dispose()
      disposeTree(scene)
      target.dispose()
      renderer.dispose()
    },
    stats: () => ({
      draws: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
      width: w,
      height: h,
    }),
  }
}
