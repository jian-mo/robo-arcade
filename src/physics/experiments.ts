import type { MjModel, MjData } from '@mujoco/mujoco'
import type { WorldOptions } from './kit.ts'
import { jitter } from './variation.ts'
export const conditions = ['standard', 'novel', 'hidden', 'disturbed', 'transfer'] as const
export type Condition = (typeof conditions)[number]
export function experiment(base: number, other: number, condition: Condition): WorldOptions {
  const standard = { layout: base, physics: base }
  switch (condition) {
    case 'standard':
      return standard
    case 'novel':
      return { ...standard, layout: other }
    case 'hidden':
      return { ...standard, physics: other }
    case 'disturbed':
      return {
        ...standard,
        kick: {
          tick: 200 + Math.floor((1 + jitter(other, 41)) * 160),
          axis: other % 2,
          force: other % 3 === 0 ? -11 : 11,
        },
      }
    case 'transfer':
      return { layout: other, physics: other, transfer: true }
  }
}
export function launchOffset(options: WorldOptions) {
  return options.layout === undefined ? 0 : 0.039 * jitter(options.layout, 74)
}
export function tuneArm(m: MjModel, options: WorldOptions) {
  if (!options.transfer) return
  for (let j = 0; j < 7; j++) {
    m.dof_damping[j] += j < 4 ? 2 : 0.2
    m.actuator_gainprm[j * 10] *= 0.83
    m.actuator_biasprm[j * 10 + 1] *= 0.83
  }
}
export function disturb(d: MjData, kick: NonNullable<WorldOptions['kick']>, tick: number) {
  const t = tick - kick.tick
  // 80 ms Hann pulse at the wrist. Hand is the ninth validated body.
  if (t >= 0 && t <= 40)
    d.xfrc_applied[9 * 6 + kick.axis] = t === 40 ? 0 : kick.force * Math.sin((Math.PI * t) / 40) ** 2
}
