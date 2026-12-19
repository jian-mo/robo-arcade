import { Vector3, type PerspectiveCamera } from 'three'
import { clamp } from '../core/protocol'

type Point = { x: number; y: number }
type Mode = 'orbit' | 'pan'

/** Orbit in the cabinet's Z-up frame. Camera operations are presentation only.
 * No animation loop, inertia or state writes to the simulation. */
export function freeCamera(canvas: HTMLCanvasElement, update: () => void) {
  const target = new Vector3()
  const lower = new Vector3(0.21, -0.36, 0.075)
  const upper = new Vector3(0.69, 0.36, 0.535)
  let yaw = 0,
    elevation = 0,
    radius = 0
  let active = false,
    selected: Mode = 'orbit',
    drag: Mode = 'orbit'
  let moved = false
  const touches = new Map<number, Point>()
  const controller = new AbortController()
  const opts = { signal: controller.signal }
  function mode(value: Mode) {
    selected = value
    if (active) canvas.dataset.drag = value
  }
  function reset() {
    mode('orbit')
    // Center the whole playfield and front display in the opening view.
    target.set(0.478, 0.009, 0.182)
    yaw = 0.006
    elevation = 0.323
    radius = 1.343
    if (active) update()
  }
  reset()
  function apply(camera: PerspectiveCamera, aspect: number, expanded = false) {
    const angle = expanded ? Math.min(1.53, elevation + 0.122) : elevation
    const horizontal = radius * Math.cos(angle)
    camera.position
      .set(horizontal * Math.cos(yaw), horizontal * Math.sin(yaw), radius * Math.sin(angle))
      .add(target)
    camera.position.z = Math.max(0.16, camera.position.z)
    camera.up.set(0, 0, 1)
    camera.lookAt(target)
    camera.fov =
      (2 * Math.atan((expanded ? 1.018 : 0.88) / (2 * Math.min(1.68, aspect))) * 180) / Math.PI
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  function zoom(scale: number) {
    if (!active) return
    radius = clamp(radius * scale, 0.155, 1.99)
    update()
  }
  function pan(dx: number, dy: number) {
    const units = (0.88 * radius) / Math.max(1, Math.min(canvas.clientWidth, 1.68 * canvas.clientHeight))
    const a = Math.cos(yaw),
      b = Math.sin(yaw),
      tilt = Math.sin(elevation)
    target.x += units * (b * dx - tilt * a * dy)
    target.y -= units * (a * dx + tilt * b * dy)
    target.z += units * Math.cos(elevation) * dy
    target.clamp(lower, upper)
  }
  function disconnect() {
    for (const id of touches.keys()) {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    }
    touches.clear()
    moved = false
    delete canvas.dataset.drag
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!active || touches.size >= 2 || e.button < 0 || e.button > 2) return
      moved = touches.size > 0 || e.button !== 0
      drag = e.button !== 0 || e.shiftKey ? 'pan' : selected
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      canvas.setPointerCapture(e.pointerId)
    },
    opts,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const prev = touches.get(e.pointerId)
      if (!active || !prev) return
      const dx = e.clientX - prev.x,
        dy = e.clientY - prev.y
      if (!moved && Math.hypot(dx, dy) < 4) return
      moved = true
      if (touches.size === 2) {
        const other = Array.from(touches.values()).find((p) => p !== prev)!
        const before = Math.hypot(prev.x - other.x, prev.y - other.y)
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y)
        if (before > 5 && after > 5) zoom(before / after)
        pan(dx / 2, dy / 2)
      } else if (drag === 'pan' || e.shiftKey) pan(dx, dy)
      else {
        const speed = 3 / Math.max(1, canvas.clientHeight)
        yaw = clamp(yaw - dx * speed, -1.32, 1.32)
        elevation = clamp(elevation + dy * speed, 0.105, 1.55)
      }
      prev.x = e.clientX
      prev.y = e.clientY
      update()
    },
    opts,
  )
  const release = (e: PointerEvent) => {
    touches.delete(e.pointerId)
  }
  canvas.addEventListener('pointerup', release, opts)
  canvas.addEventListener('pointercancel', release, opts)
  canvas.addEventListener('lostpointercapture', release, opts)
  window.addEventListener(
    'blur',
    () => {
      if (active) {
        disconnect()
        mode(selected)
      }
    },
    opts,
  )
  canvas.addEventListener(
    'click',
    (e) => {
      if (active && moved) e.stopImmediatePropagation()
    },
    { ...opts, capture: true },
  )
  canvas.addEventListener(
    'contextmenu',
    (e) => {
      if (active) e.preventDefault()
    },
    opts,
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active) return
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1)
      zoom(Math.exp(clamp(pixels * 0.0018, -0.38, 0.38)))
    },
    { ...opts, passive: false },
  )
  return {
    apply,
    zoom,
    mode,
    reset,
    enable(value: boolean) {
      if (active === value) return
      active = value
      if (active) mode(selected)
      else disconnect()
    },
    dispose() {
      disconnect()
      controller.abort()
    },
  }
}
