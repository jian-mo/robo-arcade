import type { MainModule, MjModel, MjData, DoubleBuffer } from '@mujoco/mujoco'
import { clamp, DEG, ranges, world, type Vec } from '../core/protocol.ts'

// Yaw is around world Z. Pitch and roll follow the yawed wrist axes.
// The downward neutral pose is Rx(pi), so a positive pitch swings the
// fingertip toward the rear and a positive roll swings it to the right.
export function tiltOf(r: ArrayLike<number>): [number, number] {
  return [Math.atan2(-r[6], Math.hypot(r[0], r[3])) / DEG, Math.atan2(-r[7], -r[8]) / DEG]
}
export function tilted(pitch: number, roll: number) {
  const c = Math.cos(DEG * pitch),
    s = Math.sin(DEG * pitch)
  const u = Math.cos(DEG * roll),
    v = Math.sin(DEG * roll)
  return new Float64Array([c, -s * v, -s * u, 0, -u, v, -s, -c * v, -c * u])
}

/** Damped least-squares, solved in task space. All kinematic trials run on
 * scratch data. The live arm only ever receives bounded actuator targets. */
export class InverseKinematics {
  private data: MjData
  private translation: DoubleBuffer
  private rotation: DoubleBuffer
  private matrix = new Float64Array(42)
  private jac = new Float64Array(42)
  private residual = new Float64Array(6)
  constructor(
    private mj: MainModule,
    private model: MjModel,
  ) {
    this.data = new mj.MjData(model)
    this.translation = new mj.DoubleBuffer(model.nv * 3)
    this.rotation = new mj.DoubleBuffer(model.nv * 3)
  }
  dispose() {
    this.translation.delete()
    this.rotation.delete()
    this.data.delete()
  }

  reference(ctrl: Float64Array) {
    this.data.qpos.set(ctrl.subarray(0, 7))
    this.mj.mj_fwdPosition(this.model, this.data)
    const m = this.data.site_xmat
    return {
      p: this.data.site_xpos.slice(0, 3),
      yaw: Math.atan2(m[3], m[0]) / DEG,
      rotation: m.slice(0, 9) as Float64Array,
    }
  }
  solve(start: Float64Array, xyz: Vec, yaw: number, attitude?: Float64Array): Float64Array | null {
    const { data, mj, model, translation, rotation, matrix: A, jac: J, residual: e } = this
    const target = world(xyz),
      c = Math.cos(yaw * DEG),
      s = Math.sin(yaw * DEG)
    // A jog can start from an arbitrarily tilted hand after joint control.
    // Turn that attitude about world Z without introducing a leveling jump.
    const goal = attitude?.slice()
    if (goal && attitude) {
      for (let i = 0; i < 3; i++) {
        goal[i] = c * attitude[i] - s * attitude[i + 3]
        goal[i + 3] = s * attitude[i] + c * attitude[i + 3]
      }
    }
    const q: Float64Array = data.qpos
    q.set(start.subarray(0, 7))
    for (let iter = 0; iter < 48; iter++) {
      mj.mj_fwdPosition(model, data)
      const p = data.site_xpos,
        R = data.site_xmat
      for (let k = 0; k < 3; k++) e[k] = target[k] - p[k]
      // vee((R_goal R^T - R R_goal^T)/2). Absolute MOVE uses Rz(yaw)Rx(pi).
      let trace: number
      if (goal) {
        const m = (i: number, j: number) =>
          goal[i] * R[j] + goal[i + 1] * R[j + 1] + goal[i + 2] * R[j + 2]
        e[3] = 0.5 * (m(6, 3) - m(3, 6))
        e[4] = 0.5 * (m(0, 6) - m(6, 0))
        e[5] = 0.5 * (m(3, 0) - m(0, 3))
        trace = m(0, 0) + m(3, 3) + m(6, 6)
      } else {
        e[3] = (s * R[6] - c * R[7] + R[5]) * -0.5
        e[4] = (c * R[6] + s * R[7] + R[2]) * 0.5
        e[5] = (s * R[0] - c * R[1] - c * R[3] - s * R[4]) * 0.5
        trace = c * R[0] + s * R[1] + s * R[3] - c * R[4] - R[8]
      }
      if (Math.hypot(e[0], e[1], e[2]) < 0.00009 && trace > 2.999999) return q.slice(0, 7)
      mj.mj_jacSite(model, data, translation, rotation, 0)
      const t = translation.GetView(),
        r = rotation.GetView()
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 7; j++) {
          J[i * 7 + j] = t[i * model.nv + j]
          J[(i + 3) * 7 + j] = r[i * model.nv + j]
        }
      // Symmetric positive definite system (JJ^T + lambda^2 I) x = e
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          let sum = i === j ? 0.0004 : 0
          for (let k = 0; k < 7; k++) sum += J[i * 7 + k] * J[j * 7 + k]
          A[i * 7 + j] = sum
        }
        A[i * 7 + 6] = e[i]
      }
      for (let i = 0; i < 6; i++) {
        const d = A[7 * i + i]
        for (let j = i; j <= 6; j++) A[i * 7 + j] /= d
        for (let k = 0; k < 6; k++)
          if (k !== i) {
            const f = A[k * 7 + i]
            for (let j = i; j <= 6; j++) A[k * 7 + j] -= f * A[i * 7 + j]
          }
      }
      for (let k = 0; k < 7; k++) {
        let delta = 0
        for (let i = 0; i < 6; i++) delta += J[7 * i + k] * A[7 * i + 6]
        q[k] = clamp(q[k] + clamp(delta, -0.18, 0.18), ranges[k][0] + 0.01, ranges[k][1] - 0.01)
      }
    }
    return null
  }
}
