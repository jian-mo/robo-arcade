import { DEG, world, type Vec } from '../core/protocol.ts'

// The key turns around the tilted dial normal. Both MuJoCo and Three use
// Rz(yaw) Ry(pitch) Rx(roll), with local Z pointing out of the dial.
export function keyPose(seed: number) {
  const n = seed === 1 ? 0 : Math.sin(seed * 8.397)
  return {
    x: -155 + Math.round(n * 5) * 5,
    y: 25 + Math.round(n * 3) * 5,
    z: 115,
    yaw: -40 + Math.round(n) * 10,
    pitch: n > 0.45 ? 20 : 15,
    roll: Math.abs(n) > 0.45 ? -20 : -25,
  }
}
export const turnGoal = 30
export const keySize: Vec = [0.082, 0.026, 0.038]
export function clockXML(seed: number) {
  const { x, y, z, pitch, roll, yaw } = keyPose(seed)
  const p = world([x, y, z])

  const center = p.join(' ')
  // World geoms do not change the established body ordering. The spindle
  // is balanced, so gravity alone cannot wind the mechanism.
  return `<geom type="cylinder" name="clockBase" pos="${p[0]} ${p[1]} .111" size=".106 .011"/>
 <geom type="cylinder" name="clockPost" pos="${p[0]} ${p[1]} .131" size=".025 .012"/>
 <frame pos="${center}" euler="0 0 ${yaw * DEG}"><frame euler="0 ${pitch * DEG} 0"><frame euler="${roll * DEG} 0 0">
 <geom type="cylinder" name="dial" pos="0 0 -.054" size=".094 .012"/>
 <geom type="cylinder" name="hub" pos="0 0 -.032" size=".017 .01"/>
 <body name="winder" gravcomp="1">
 <joint name="springKey" type="hinge" axis="0 0 1" limited="true" range="0 ${38 * DEG}" stiffness=".018" damping=".004" armature=".00012" solreflimit=".004 1"/>
 <geom type="box" name="brassKey" size="${keySize.map((n) => n / 2).join(' ')}" mass=".095" friction="1.1 .003 .0003" condim="4" solref=".006 1"/>
 </body></frame></frame></frame>`
}

// Acquire the clutch only near the rest position. Measure the actual
// hand and spindle, never the input command or a requested target.
export function aligned(hand: ArrayLike<number>, key: ArrayLike<number>, engaged: boolean) {
  const dot = (i: number) => hand[i] * key[i] + hand[i + 3] * key[i + 3] + hand[i + 6] * key[i + 6]
  return (
    -dot(2) > Math.cos((engaged ? 21 : 10) * DEG) &&
    Math.abs(dot(0)) > Math.cos((engaged ? 22 : 12) * DEG)
  )
}
