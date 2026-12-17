import { clamp } from './protocol.ts'
import type { Stage } from './stages.ts'
export const chuteStage = (s: Stage) =>
  s === 'grab' || s === 'crossing' || s === 'search' || s === 'chimney'

// A post-score close-up of the return mechanism. Dimensions in metres.
// Resolve acceleration on the lined slide, then tangent launch and free fall.
export const slide = { start: 0.54, end: 0.89, height: -0.401, slope: 0.4 }
const gravity = 9.81
const a = (gravity * (slide.slope - 0.19)) / (1 + slide.slope ** 2)
const exit = Math.sqrt((2 * (slide.end - slide.start)) / a)
const vx = a * exit
const zLip = slide.height - slide.slope * (slide.end - slide.start)
const fall = 0.148
export const sackY = slide.end + vx * fall
const slow = 1.68
export const landing = (exit + fall) * slow
export const slideDuration = landing + 0.62
export function deliveryAt(seconds: number) {
  const t = clamp(seconds / slow, 0, exit + fall)
  const u = Math.max(0, t - exit)
  const y = slide.start + 0.5 * a * Math.min(exit, t) ** 2 + vx * u
  const z =
    u === 0
      ? slide.height - slide.slope * (y - slide.start)
      : zLip - vx * slide.slope * u - 0.5 * gravity * u * u
  const since = Math.max(0, seconds - landing)
  const bounce = Math.exp(-8 * since) * Math.sin(21 * since)
  return { y, z: z - 0.019 * bounce, tilt: 0.31 - 0.46 * t + 0.12 * bounce, bounce }
}

export const railStage = (s: Stage) => s === 'train' || s === 'express' || s === 'wind' || s === 'sleigh'
export const departureDuration = 3.7
const ease = (n: number) => {
  const u = clamp(n, 0, 1)
  return u * u * (3 - 2 * u)
}
// The scored pose is the first frame. Once the crossing opens, the vehicle
// accelerates down the model street, keeping cargo fixed in its local frame.
export function departureAt(stage: Stage, seconds: number, offset = 0) {
  const active = railStage(stage)
  const t = active ? clamp(seconds, 0, departureDuration) : 0
  const sleigh = stage === 'wind' || stage === 'sleigh'
  const turn = stage === 'train' ? 0 : (ease((t - 0.37) / 0.65) * Math.PI) / 2
  const u = Math.max(0, t - (stage === 'train' ? 0.48 : 0.98))
  const ramp = Math.min(u, 0.88)
  const travel = Math.min(1.27, 0.56 * ((ramp * ramp) / 1.76 + u - ramp))
  const x = 0.47 - travel
  const y = stage === 'express' ? 0.184 + offset * (1 - ease(t / 0.42)) : stage === 'train' ? 0.186 : 0.2
  const lift = sleigh ? ease(u / 1.05) * (0.088 + 0.009 * Math.sin(5 * u)) : 0
  return { x, y, lift, turn, travel, gate: ease(t / 0.43) }
}
