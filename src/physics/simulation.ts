import type { MainModule, MjModel, MjData, DoubleBuffer } from '@mujoco/mujoco'
import { softPile } from './stuffing.ts'
import { Launch, travel as strokeLimit } from './launch.ts'
import { Chimes } from './chimes.ts'
import { props, trainCount, downPins, crowned } from './missions.ts'
import { aligned, keyPose, turnGoal } from './clockwork.ts'
import { Acoustics } from './acoustics.ts'
import { sceneXML, shopKeys } from './scene.ts'
import { inWagon, motor, packedCount, taskDims } from './workshop.ts'
import { village } from './village.ts'
import { tuneArm, disturb, launchOffset } from './experiments.ts'
import { Rig, type WorldOptions } from './kit.ts'
import { isMechanism, isStage, type Stage } from '../core/stages.ts'
import { chuteState } from './chute.ts'
import { InverseKinematics, tiltOf, tilted } from './ik.ts'
import { validated, describe } from '../core/commands.ts'
import {
  arena,
  bodies,
  cabinet,
  clamp,
  DEG,
  home,
  HZ,
  initialPose,
  MAX_COMMANDS,
  MAX_TICKS,
  ranges,
  STAGE_RULES,
  SHOP_RULES,
  VILLAGE_RULES,
  SOFT_RULES,
  currentRules,
  hasStuffing,
  CHIME_RULES,
  LAUNCH_RULES,
  FIRST_LAUNCH,
  legacyWorkspace,
  ORIGINAL_RULES,
  STRIDE,
  workspace,
  type Vec,
  type Command,
  type Drive,
  type Status,
  type Entry,
  type Frame,
  type Evidence,
} from '../core/protocol.ts'

type Path = { knots: Float64Array[]; duration: number; hold: number; start: number; goal?: Vec }
type Jog = {
  cmd: Drive
  gap: number
  origin: number[]
  start: number
  held: boolean
  chord: boolean
  compressionTime?: number
  rotation: Float64Array
}
const smooth = (s: number) => s * s * (3 - 2 * s)
const distance = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Boundaries of the simulation kernel are time-stamped motions in and
 * read-only snapshots out. No mesh, browser API or rendering clock required. */
export class Simulation {
  private model: MjModel
  private d: MjData
  private ik: InverseKinematics
  private contact: DoubleBuffer
  private acoustics?: Acoustics
  enableSound() {
    this.acoustics = new Acoustics(this.stage, this.rig?.materials)
  }
  soundFrame(pending = 0): Frame {
    return { ...this.frame(pending), sounds: this.acoustics?.take() }
  }
  private active: Path | null = null
  private jog: Jog | null = null
  private log: Entry[] = []
  private lastTool: Vec = [...home]
  private settled = 0
  private raised = false
  private liftTicks = 0
  private chute: Frame['chute'] = 'outside'
  private released = false
  private effort = 0
  private travel = 0
  private force: [number, number] = [0, 0]
  private pads = new Float32Array(32)
  private peak: [number, number] = [0, 0]
  private contactCount = 0
  private padIds: number[] = []
  private keyIds: number[] = []
  private lastPress = [0, 0]
  private lastTouch = [-HZ, -HZ]
  private target: Vec | null = null
  private endpointError = 0
  private moves = 0
  private tick = 0
  private phase: Status = 'ready'
  private message = 'Ready'
  private disposed = false
  private pressed = 0
  private latched = false
  private packed = 0
  private struck = false
  private seated = 0
  private engaged = false
  private linedUp = false
  private rig?: Rig
  private launch?: Launch
  private chimes?: Chimes
  private rules: Evidence['schema']
  private soft: boolean
  private lastPinch = -HZ
  constructor(
    private mj: MainModule,
    readonly seed: number,
    rules?: Evidence['schema'],
    readonly stage: Stage = 'grab',
    readonly options: WorldOptions = {},
  ) {
    this.rules = rules ?? currentRules(stage)
    rules = this.rules
    this.soft = rules === SOFT_RULES
    if (
      isMechanism(stage) !== (rules === VILLAGE_RULES) ||
      (this.soft && !hasStuffing(stage)) ||
      (stage === 'launch') !== (rules === LAUNCH_RULES || rules === FIRST_LAUNCH) ||
      (stage === 'chimes') !== (rules === CHIME_RULES) ||
      !isStage(stage) ||
      (stage === 'wind' && rules !== SHOP_RULES) ||
      (stage === 'grab' && rules === STAGE_RULES) ||
      (stage !== 'grab' && rules === ORIGINAL_RULES)
    )
      throw Error('Stage and rule version do not match')
    const shop = rules === SHOP_RULES || this.soft
    if (stage === 'launch') this.launch = new Launch(options.physics ?? seed, rules === FIRST_LAUNCH)
    const kit = isMechanism(stage) ? village(stage, seed, options) : undefined
    if (!kit && !shop && !this.launch && stage !== 'chimes' && stage !== 'grab') this.rules = STAGE_RULES
    const m = (this.model = mj.MjModel.from_xml_string(
      sceneXML(
        stage === 'launch' ? (options.physics ?? seed) : seed,
        stage,
        shop,
        this.soft,
        rules === LAUNCH_RULES,
        kit?.xml(),
        launchOffset(options),
      ),
    ))
    tuneArm(m, options)
    this.d = new mj.MjData(m)
    this.ik = new InverseKinematics(mj, m)
    this.contact = new mj.DoubleBuffer(6)
    try {
      const springs = this.soft ? (stage === 'search' ? 12 : 4) : 0
      const [extraBodies, extraQ] = taskDims(stage)
      if (kit) this.rig = new Rig(kit, m, this.d)
      const parts = kit || this.launch || stage === 'chimes' ? bodies.slice(0, 11) : bodies
      if (
        m.nbody !== parts.length + 1 + (kit?.parts.length ?? extraBodies) + springs ||
        m.nu !== 8 ||
        (!kit && m.nq !== (this.launch || stage === 'chimes' ? 9 : 23) + extraQ + springs)
      )
        throw Error('Unexpected mechanism layout')
      const geomId = (name: string) => {
        const g = m.geom(name)
        try {
          return g.id
        } finally {
          g.delete()
        }
      }
      this.padIds = ['left_finger_pad', 'right_finger_pad'].map(geomId)
      if (shop) this.keyIds = shopKeys.map(({ name }) => geomId(name))
      if (stage === 'chimes') this.chimes = new Chimes(seed, m)
      parts.forEach((name, i) => {
        const b = m.body(name)
        try {
          if (b.id !== i + 1) throw Error('Body order differs at ' + name)
        } finally {
          b.delete()
        }
      })
      const pose = this.ik.solve(new Float64Array(initialPose), home, 0)
      if (!pose) throw Error('Could not reach home position')
      this.d.qpos.set(pose)
      this.d.qpos.set([0.04, 0.04], 7)
      this.d.ctrl.set(pose)
      this.d.ctrl[7] = 0.04
      for (let i = 0; i < 175; i++) mj.mj_step(m, this.d)
      this.lastTool = cabinet(this.d.site_xpos)
      this.rig?.sample()
    } catch (error) {
      this.dispose()
      throw error
    }
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.ik.dispose()
    this.contact.delete()
    this.d.delete()
    this.model.delete()
  }
  get ticks() {
    return this.tick
  }
  get status() {
    return this.phase
  }
  get busy() {
    return !!this.active || !!this.jog
  }
  get driving() {
    return this.jog?.held === true
  }
  get jogging() {
    return !!this.jog
  }
  get done() {
    return this.phase !== 'ready' && this.phase !== 'playing'
  }
  private yaw() {
    const R = this.d.site_xmat
    return Math.atan2(R[3], R[0]) / DEG
  }
  private path(cmd: Exclude<Command, Drive | { op: 'release' }>): Path {
    const start = this.tick
    const from: Float64Array = this.d.ctrl.slice()
    const to = from.slice()
    const plan = (steps: number, hold: number): Path => ({
      knots: [from, to],
      duration: steps,
      hold,
      start,
    })
    switch (cmd.op) {
      case 'stop':
        return plan(1, 0)
      case 'joint': {
        const j = cmd.joint - 1
        to[j] = clamp(from[j] + cmd.degrees * DEG, ranges[j][0] + 0.01, ranges[j][1] - 0.01)
        return plan(Math.round(Math.max(50, Math.abs(cmd.degrees) * 9)), 135)
      }
      case 'grip':
        to[7] = cmd.mm / 2000
        return plan(Math.round(55 + Math.abs(from[7] - to[7]) * 3100), 65)
      case 'wait':
        return plan(Math.round((cmd.ms * HZ) / 1000), 0)
      case 'move': {
        const here = cabinet(this.d.site_xpos),
          turn = this.yaw(),
          dist = distance(here, cmd.xyz)
        const [p, r] = tiltOf(this.d.site_xmat)
        const tiltDistance = cmd.tilt ? Math.hypot(cmd.tilt[0] - p, cmd.tilt[1] - r) : 0
        const via = Math.ceil(Math.max(1, dist / 18, Math.abs(turn - cmd.yaw) / 8, tiltDistance / 5))
        const knots = [from]
        let motion = 0
        for (let i = 1; i <= via; i++) {
          const t = i / via
          const xyz = here.map((p, k) => p + (cmd.xyz[k] - p) * t) as Vec
          const prior = knots[i - 1]
          const attitude = cmd.tilt
            ? tilted(p + (cmd.tilt[0] - p) * t, r + (cmd.tilt[1] - r) * t)
            : undefined
          const joints = this.ik.solve(prior, xyz, turn + (cmd.yaw - turn) * t, attitude)
          if (!joints) throw Error('Point outside reach. Try a closer point or a smaller rotation.')
          // Keep sub-nanoradian differences between JS trig implementations out of contact dynamics.
          if (this.rig) for (let j = 0; j < 7; j++) joints[j] = Math.round(joints[j] * 1e9) / 1e9
          const next = from.slice()
          next.set(joints)
          let largest = 0
          for (let j = 0; j < 7; j++) largest = Math.max(largest, Math.abs(next[j] - prior[j]))
          motion += largest
          knots.push(next)
        }
        const duration = Math.ceil(
          HZ *
            Math.max(0.14, dist / 225, motion / 1.0, Math.abs(cmd.yaw - turn) / 70, tiltDistance / 50),
        )
        return { start, duration, knots, hold: 155, goal: cmd.xyz }
      }
    }
  }
  // Drive is a velocity request sampled at the 100 Hz control boundary, never a
  // string of stop-and-go paths. A short tap runs to exactly one increment.
  private startJog(cmd: Drive) {
    const ctrl = this.d.ctrl as Float64Array
    const ref = this.ik.reference(ctrl)
    const origin =
      cmd.mode === 'tool'
        ? [...cabinet(ref.p), ref.yaw, ...(cmd.axes.length === 6 ? tiltOf(ref.rotation) : [])]
        : Array.from(ctrl.slice(0, 7), (v) => v / DEG)
    const chord = this.driving
    this.jog = {
      cmd,
      origin,
      gap: ctrl[7] * 2000,
      start: this.tick,
      held: true,
      chord,
      rotation: ref.rotation,
    }
    this.target = null
    this.message = describe(cmd)
  }
  private brake(coast = 0) {
    this.jog = null
    this.target = null
    for (let j = 0; j < 7; j++) {
      const next = this.d.qpos[j] + coast * this.d.qvel[j]
      this.d.ctrl[j] = clamp(next, ranges[j][0], ranges[j][1])
    }
  }
  private steer() {
    const jog = this.jog
    if (!jog) return
    const { origin, cmd, held, start, chord } = jog
    const { axes, step } = cmd
    const tool = cmd.mode === 'tool'
    const period = tool
      ? step === 5
        ? 0.125
        : step === 20
          ? 0.15
          : 0.22
      : step === 1
        ? 0.125
        : step === 3
          ? 0.15
          : 0.21
    const t = (this.tick - start + STRIDE) / HZ
    const ramp = chord ? 0.02 : 0.06
    const elapsed = t < ramp ? (t * t) / (2 * ramp) : t - ramp * 0.5
    // A held normal-speed descent shifts into fine control under spring load.
    // Discrete taps keep their exact requested distance.
    if (this.launch?.held && tool && axes[2] < 0 && step === 20) jog.compressionTime ??= elapsed
    const jogTime =
      jog.compressionTime === undefined
        ? elapsed
        : jog.compressionTime + (elapsed - jog.compressionTime) * 0.32
    const s = Math.min(jogTime / period, held ? Infinity : 1)
    // Preserve four-axis replay timing. New wrist commands use increasing
    // angular rates with the same tap angle at every translation speed.
    const turn =
      tool && axes.length === 6
        ? Math.min(elapsed / (step === 5 ? 0.3 : step === 20 ? 0.15 : 0.11), held ? Infinity : 1)
        : s
    if (cmd.jaw) {
      // A tap requests 5 mm. A held key accelerates to 90 mm/s.
      const travel = held ? 50 * elapsed + 40 * Math.max(0, elapsed - 0.1) : Math.min(5, 50 * elapsed)
      const opening = clamp(jog.gap + cmd.jaw * travel, 0, 80)
      this.d.ctrl[7] = opening / 2000
      if (!axes.some(Boolean)) {
        if (opening === 0 || opening === 80 || (!held && travel >= 5)) this.jog = null
        return
      }
    }
    const norm = Math.max(1, Math.hypot(...(tool ? axes.slice(0, 3) : axes)))
    let limited = false
    const goal = origin.map((a, i) => {
      const delta = axes[i] * (tool && i >= 3 ? (i === 3 ? 10 : 5) : step / norm)
      const value = a + delta * (tool && i >= 3 ? turn : s)
      const [lo, hi] = tool
        ? i >= 4
          ? [-80, 80]
          : (this.rig || this.launch || this.chimes || this.rules === SHOP_RULES || this.soft
              ? workspace
              : legacyWorkspace)[i]
        : [ranges[i][0] / DEG + 0.6, ranges[i][1] / DEG - 0.6]
      // A joint move may already have placed the wrist beyond a soft Cartesian
      // limit. Allow travel back in bounds without snapping any other axis.
      const constrained = clamp(value, Math.min(a, lo), Math.max(a, hi))
      if (delta !== 0 && constrained !== value) limited = true
      return constrained
    })
    const point = goal.slice(0, 3) as Vec
    const next = tool
      ? axes[4] || axes[5]
        ? this.ik.solve(this.d.ctrl, point, goal[3], tilted(goal[4], goal[5]))
        : this.ik.solve(this.d.ctrl, point, goal[3] - origin[3], jog.rotation)
      : new Float64Array(goal.map((a) => a * DEG))
    // Do not accumulate a large actuator target behind a blocked fingertip
    // or allow a discontinuous IK branch change at the edge of the workspace.
    if (
      !next ||
      next.some((q, j) => Math.abs(q - this.d.ctrl[j]) > 0.036 || Math.abs(q - this.d.qpos[j]) > 0.18) ||
      (tool && distance(point, cabinet(this.d.site_xpos)) > 42)
    ) {
      this.brake()
      this.message = 'Motion blocked · check reach or clearance'
      return
    }
    if (this.rig) for (let j = 0; j < 7; j++) next[j] = Math.round(next[j] * 1e9) / 1e9
    this.d.ctrl.set(next)
    if (tool) this.target = point
    const tapDone =
      (!tool || !axes.slice(0, 3).some(Boolean) || s >= 1) &&
      (tool ? !axes.slice(3).some(Boolean) || turn >= 1 : s >= 1)
    if (limited || (!held && tapDone)) {
      this.jog = null
      if (limited) this.message = 'Motion blocked · at limit'
    }
  }
  command(input: Command) {
    if (this.done) throw Error('Take finished')
    const cmd = validated(input)
    if (this.busy && cmd.op !== 'stop' && (this.active || !(cmd.op === 'drive' || cmd.op === 'release')))
      throw Error('Motion in progress')
    if (this.log.length >= MAX_COMMANDS) {
      this.finish('limit')
      return
    }
    if (cmd.op === 'stop') {
      if (!this.busy) throw Error('No active motion')
      this.active = null
      this.brake()
      this.message = 'Stopped'
    } else if (cmd.op === 'drive') {
      this.startJog(cmd)
    } else if (cmd.op === 'release') {
      if (!this.jog?.held) throw Error('No held input')
      if (!this.jog.chord && this.tick - this.jog.start <= 0.115 * HZ) {
        this.jog.held = false
      } else {
        if (this.jog.cmd.axes.some(Boolean)) this.brake(0.018)
        else this.jog = null
      }
    } else {
      this.active = this.path(cmd)
      this.message = describe(cmd)
    }
    this.log.push({ tick: this.tick, command: cmd })
    if (cmd.op === 'move') this.target = cmd.xyz
    if (cmd.op === 'joint' || cmd.op === 'stop') this.target = null
    this.phase = 'playing'
  }
  private actuate() {
    if (!this.active) return
    const { knots, duration, start, hold, goal } = this.active
    const t = this.tick - start
    if (t < duration) {
      const u = smooth((t + 1) / duration) * (knots.length - 1)
      const lo = Math.min(Math.floor(u), knots.length - 2)
      const a = knots[lo],
        b = knots[lo + 1]
      const ctrl = this.d.ctrl
      for (let j = 0; j < 8; j++) ctrl[j] = a[j] + (b[j] - a[j]) * (u - lo)
    }
    if (t + 1 >= duration + hold) {
      if (goal) {
        const error = distance(cabinet(this.d.site_xpos), goal)
        this.endpointError += error
        this.moves++
        if (error > 8) this.message = 'Motion blocked · check clearance'
      }
      this.active = null
    }
  }
  private measure() {
    const { d, model, mj } = this
    const forces: [number, number] = [0, 0]
    const contacts = d.contact
    const ids = model.geom_bodyid
    this.pads.fill(0)
    this.contactCount = 0
    let gripping = 0,
      keyGrip = 0
    let armTouching = false
    let touchingProp = false,
      pressing = false
    const positions = d.geom_xpos,
      rotations = d.geom_xmat
    try {
      for (let i = 0; i < d.ncon; i++) {
        const item = contacts.get(i)!
        const pair = item.geom as Int32Array
        let a = ids[pair[0]],
          b = ids[pair[1]]
        // Normalize the four extra belly bodies to the original sensor map.
        if (this.soft) {
          if (a > 18) a = a <= 22 ? 12 : a - 4
          if (b > 18) b = b <= 22 ? 12 : b - 4
        }
        // Avoid measuring resting deck contacts in headless score checks.
        if (!this.acoustics && (a === 0 || b === 0) && a !== 10 && b !== 10 && a !== 11 && b !== 11) {
          item.delete()
          continue
        }
        mj.mj_contactForce(model, d, i, this.contact)
        const load = Math.abs(this.contact.GetView()[0])
        if (load > 0.005) this.rig?.touch(a, b)
        this.acoustics?.contact(a, b, load)
        const armOnPlush =
          (a > 0 && a < 12 && b >= 12 && b <= 18) || (b > 0 && b < 12 && a >= 12 && a <= 18)
        const armOnProp = (a > 0 && a < 12 && b > 18) || (b > 0 && b < 12 && a > 18)
        if (this.stage === 'bowling' && (armOnProp || (Math.min(a, b) === 19 && Math.max(a, b) > 19))) {
          if (load > 0.01) {
            if (armOnProp && (Math.max(a, b) > 19 || d.qpos[24] > 0.045))
              this.message = 'Foul · start a new run'
            if (!armOnProp) this.struck = true
          }
        }
        if (a !== 10 && a !== 11 && b !== 10 && b !== 11) {
          if (armOnPlush || armOnProp) {
            if (load > 0.03) {
              if (armOnPlush) armTouching = true
              if (armOnProp) touchingProp = true
            }
          }
          item.delete()
          continue
        }
        // Only a loaded finger contact counts. Require a clean release
        // before rearming, even when the solver alternates contact points.
        if (this.keyIds.length && load > 0.05 && (a === 0 || b === 0)) {
          const key = this.keyIds.indexOf(a === 0 ? pair[0] : pair[1])
          if (key >= 0) {
            if (
              this.tick - this.lastTouch[key] > HZ * 0.16 &&
              (!this.lastPress[key] || this.tick - this.lastPress[key] > HZ * 0.5)
            ) {
              this.lastPress[key] = this.tick
              // A descending drive stops at the switch instead of winding up the servo.
              if (this.jog?.cmd.mode === 'tool' && this.jog.cmd.axes[2] < 0) {
                this.brake()
                this.message = 'Motion blocked · switch pressed'
              } else if (this.active?.goal && this.active.goal[2] < cabinet(d.site_xpos)[2]) {
                const goal = this.active.goal
                this.endpointError += distance(cabinet(d.site_xpos), goal)
                this.moves++
                this.active = null
                this.brake()
              }
            }
            this.lastTouch[key] = this.tick
          }
        }
        if (this.stage === 'wind' && armOnProp && load > 0.12) {
          if (pair.includes(this.padIds[0])) keyGrip |= 1
          if (pair.includes(this.padIds[1])) keyGrip |= 2
        }
        this.contactCount++
        if (armOnPlush && load > 0.03) armTouching = true
        if (armOnProp && load > 0.03) touchingProp = true
        if (armOnProp && load > 0.35 && (this.stage !== 'star' || Math.max(a, b) === 20)) pressing = true
        if (a === 10 || b === 10) forces[0] += load
        if (a === 11 || b === 11) forces[1] += load
        if (
          load > 0.03 &&
          (armOnPlush || (armOnProp && ['sleigh', 'train', 'star'].includes(this.stage)))
        )
          gripping |= a === 10 || b === 10 ? 1 : 2
        // Resolve contact in each physical pad's own frame, then accumulate
        // normal force in 4.5 mm cells. Back-of-finger impacts do not light a pad.
        for (let side = 0; side < 2; side++) {
          const geom = this.padIds[side]
          if (pair[0] !== geom && pair[1] !== geom) continue
          const p = item.pos,
            k = geom * 3,
            m = geom * 9
          const x = p[0] - positions[k],
            y = p[1] - positions[k + 1],
            z = p[2] - positions[k + 2]
          const u = x * rotations[m] + y * rotations[m + 3] + z * rotations[m + 6]
          const v = x * rotations[m + 2] + y * rotations[m + 5] + z * rotations[m + 8]
          const row = clamp(Math.floor(2 - v / 0.0045), 0, 3)
          const col = clamp(Math.floor(2 + u / 0.0045), 0, 3)
          this.pads[16 * side + row * 4 + col] += load
        }
        item.delete()
      }
    } finally {
      contacts.delete()
    }
    this.acoustics?.step(
      this.tick,
      d.qvel,
      this.stage === 'bell' ? d.qpos[23] : this.stage === 'star' ? d.qpos[30] : 0,
    )
    // Stop winding up a held precision jog against the spring. The player
    // must still lift clear. Fast jogs and explicit trajectories keep their momentum.
    if (
      this.chimes?.loaded &&
      this.jog?.cmd.mode === 'tool' &&
      this.jog.cmd.axes[2] < 0 &&
      this.jog.cmd.step !== 50
    ) {
      this.brake(0.005)
    }
    if (
      this.launch &&
      d.qpos[9] >= strokeLimit - 0.002 &&
      this.jog?.cmd.mode === 'tool' &&
      this.jog.cmd.axes[2] < 0
    )
      this.brake()
    this.force = forces
    this.peak = [Math.max(this.peak[0], forces[0]), Math.max(this.peak[1], forces[1])]
    const tool = cabinet(d.site_xpos)
    this.travel += distance(this.lastTool, tool)
    this.lastTool = tool
    if (this.chimes) this.effort = this.chimes.impulse
    else this.effort += (Math.max(0, ...forces.map((v) => v - 5)) * STRIDE) / HZ
    const q = d.qpos
    if (
      !Number.isFinite(tool[0] + q[9] + (q[10] ?? 0) + (q[11] ?? 0)) ||
      d.time < this.tick / HZ - 0.01 ||
      (this.stage !== 'grab' && !q.every(Number.isFinite))
    ) {
      this.finish('fault')
      return
    }
    if (this.rig) {
      const wasRinging = this.rig.memory.rang
      this.rig.sample()
      const teeth = this.rig.memory.tooth || 0
      if (!wasRinging && this.rig.memory.rang) this.acoustics?.note('bell')
      if (teeth > (this.rig.memory.heard || 0)) {
        this.acoustics?.note(teeth === 1 ? 'low' : teeth === 2 ? 'mid' : 'high')
        this.rig.memory.heard = teeth
      }
      const state = this.rig.result
      const touching = armTouching || touchingProp
      this.released = state.goal && !touching
      this.settled = this.released ? this.settled + STRIDE : 0
      this.chute = this.released ? 'settling' : touching ? 'held' : 'outside'
      if (this.settled >= HZ * (state.hold ?? 0.5)) {
        this.chute = 'delivered'
        this.finish('won')
      } else if (this.tick >= MAX_TICKS) this.finish('timeout')
      else if (!this.busy && this.log.length >= MAX_COMMANDS) this.finish('limit')
      return
    }
    if (this.launch) {
      this.released = this.launch.caught
      this.chute = this.launch.held ? 'held' : this.launch.caught ? 'settling' : 'outside'
      if (this.launch.won) {
        this.chute = 'delivered'
        this.finish('won')
      } else if (this.tick >= MAX_TICKS) this.finish('timeout')
      else if (!this.busy && this.log.length >= MAX_COMMANDS) this.finish('limit')
      return
    }
    if (this.chimes) {
      this.packed = this.chimes.count
      this.released = this.packed === 3 && !this.chimes.loaded
      this.chute = this.chimes.loaded ? 'held' : this.released ? 'settling' : 'outside'
      if (this.chimes.won) {
        this.chute = 'delivered'
        this.finish('won')
      } else if (this.tick >= MAX_TICKS) this.finish('timeout')
      else if (!this.busy && this.log.length >= MAX_COMMANDS) this.finish('limit')
      return
    }
    const headZ = d.xpos[13 * 3 + 2]
    this.chute = chuteState(q[9], q[10], q[11], headZ, armTouching)
    if (this.stage === 'bell') {
      this.pressed = pressing && q[23] < -0.003 ? this.pressed + STRIDE : 0
      if (this.pressed >= 0.04 * HZ) this.latched = true
      this.chute = !this.latched ? 'outside' : touchingProp || q[23] < -0.001 ? 'held' : 'settling'
    } else if (this.stage === 'train') {
      this.packed = trainCount(q)
      this.chute = this.packed !== 2 ? 'outside' : touchingProp ? 'held' : 'settling'
    } else if (this.stage === 'bowling') {
      if (this.message.startsWith('Foul')) {
        this.finish('ended')
        return
      }
      this.packed = downPins(q)
      this.chute = this.struck && this.packed === 3 && !touchingProp ? 'settling' : 'outside'
    } else if (this.stage === 'star') {
      this.seated = crowned(q) ? this.seated + STRIDE : 0
      if (!this.seated) this.latched = false
      this.pressed = this.seated >= HZ * 0.25 && pressing && q[30] < -0.003 ? this.pressed + STRIDE : 0
      if (this.pressed >= HZ * 0.04) this.latched = true
      this.packed = this.latched ? 2 : this.seated >= HZ * 0.25 ? 1 : 0
      this.chute = !this.latched ? 'outside' : touchingProp || q[30] < -0.001 ? 'held' : 'settling'
    } else if (this.stage === 'express') {
      this.chute = inWagon(q, armTouching, this.model.nq - 1)
    } else if (this.stage === 'wind') {
      const dial = d.xmat.subarray(19 * 9, 20 * 9)
      this.linedUp = aligned(d.site_xmat, dial, false)
      const angle = q[23] / DEG
      // Contact points can alternate between pads during a twist. Allow a
      // brief gap only while the tool stays on the key. Both must be
      // loaded together to acquire the grip and to trip the latch.
      if (keyGrip === 3) this.lastPinch = this.tick
      if (this.engaged) {
        this.engaged =
          aligned(d.site_xmat, dial, true) &&
          this.tick - this.lastPinch <= HZ * 0.1 &&
          q[7] + q[8] < 0.041
      } else {
        this.pressed = keyGrip === 3 && this.linedUp && Math.abs(angle) < 6 ? this.pressed + STRIDE : 0
        this.engaged = this.pressed >= HZ * 0.05
      }
      if (this.engaged) this.pressed = 0
      if (this.engaged && keyGrip === 3 && angle >= turnGoal) this.latched = true
      const pose = keyPose(this.seed)
      this.packed = this.latched ? turnGoal : Math.max(0, Math.min(turnGoal - 1, Math.floor(angle)))
      this.chute = !this.latched
        ? 'outside'
        : touchingProp || q[7] + q[8] < 0.05 || tool[2] < pose.z + 38
          ? 'held'
          : 'settling'
    } else if (this.stage === 'sleigh') {
      this.packed = packedCount(q)
      this.chute = this.packed !== 2 ? 'outside' : touchingProp ? 'held' : 'settling'
    }
    const original = this.rules === ORIGINAL_RULES
    // A momentary squeeze can bump the torso up before it slips. Only
    // report a carry after both fingers support it continuously for 100 ms.
    const liftedHeight =
      this.stage === 'sleigh' || this.stage === 'train'
        ? Math.max(q[25], q[32])
        : this.stage === 'star'
          ? q[25]
          : q[11]
    this.liftTicks = liftedHeight > arena.table + 0.04 && gripping === 3 ? this.liftTicks + STRIDE : 0
    if (original ? q[11] > arena.table + 0.08 && gripping === 3 : this.liftTicks >= HZ * 0.1)
      this.raised = true
    if (original) {
      // Preserve recorded evidence exactly when authenticating older files.
      const vel = d.qvel
      this.released =
        this.raised &&
        Math.abs(q[9] - arena.center) < arena.half - 0.015 &&
        Math.abs(q[10] - arena.goal) < arena.half - 0.015 &&
        q[11] < 0.01 &&
        headZ < arena.table &&
        Math.max(...forces) < 0.05 &&
        q[7] + q[8] > 0.059
      this.settled =
        this.released && Math.hypot(vel[9], vel[10], vel[11]) < 0.03 ? this.settled + STRIDE : 0
    } else {
      // A continuous half-second below the gate rejects fleeting crossings.
      // Rolling or bouncing on the catch tray must not reset the delivery.
      this.released = this.chute === 'settling'
      this.settled = this.released ? this.settled + STRIDE : 0
    }
    if (this.settled >= HZ * 0.5) {
      this.chute = 'delivered'
      this.finish('won')
    } else if (this.tick >= MAX_TICKS) this.finish('timeout')
    else if (!this.busy && this.log.length >= MAX_COMMANDS) this.finish('limit')
  }
  advance() {
    if (this.phase !== 'playing') return
    this.steer()
    for (let n = 0; n < STRIDE; n++) {
      this.actuate()
      if (this.stage === 'express')
        this.d.qfrc_applied[this.model.nv - 1] = motor(
          this.tick / HZ,
          this.d.qpos[this.model.nq - 1],
          this.d.qvel[this.model.nv - 1],
        )
      if (this.options.kick) disturb(this.d, this.options.kick, this.tick)
      this.rig?.step(this.tick)
      this.launch?.drive(this.d)
      this.mj.mj_step(this.model, this.d)
      this.launch?.sample(this.mj, this.model, this.d, this.contact, (kind) =>
        this.acoustics?.note(kind),
      )
      this.chimes?.sample(this.mj, this.model, this.d, this.contact, (kind) =>
        this.acoustics?.note(kind),
      )
      this.tick++
    }
    this.measure()
  }
  private finish(phase: Status) {
    this.active = null
    this.jog = null
    this.phase = phase
  }
  end() {
    if (!this.done && this.phase === 'playing') this.finish('ended')
  }
  private get score() {
    if ((this.chimes || this.launch) && this.phase === 'won')
      return Math.max(1, Math.round(1000 - (2 * this.tick) / HZ - this.travel / 20 - this.effort * 5))
    return this.phase === 'won'
      ? Math.max(1, 1000 - Math.round((2 * this.tick) / HZ + this.travel / 20 + this.effort * 5))
      : 0
  }
  evidence(elapsedMs: number): Evidence {
    return {
      schema: this.rules,
      ...(this.stage === 'grab' && this.rules !== SHOP_RULES && !this.soft ? {} : { stage: this.stage }),
      seed: this.seed,
      ticks: this.tick,
      commands: this.log.slice(),
      status: this.phase,
      score: this.score,
      elapsedMs: Math.round(elapsedMs),
    }
  }
  frame(pending = 0): Frame {
    const { d } = this
    const xyz = d.xpos,
      quat = d.xquat
    const transforms = new Float32Array(bodies.length * 7)
    for (let i = 0; i < (this.rig || this.launch || this.chimes ? 11 : bodies.length); i++) {
      const j = i + 1
      transforms.set(xyz.subarray(j * 3, j * 3 + 3), i * 7)
      transforms.set(quat.subarray(j * 4, j * 4 + 4), i * 7 + 3)
    }
    const [pitch, roll] = tiltOf(d.site_xmat)
    const torques = new Float32Array(7)
    torques.set(d.actuator_force.subarray(0, 7))
    return {
      tick: this.tick,
      stage: this.stage,
      recordTick: this.lastPress[0],
      whistleTick: this.lastPress[1],
      ...(this.stage === 'wind'
        ? { winding: { ...keyPose(this.seed), gripped: this.engaged, aligned: this.linedUp } }
        : {}),
      ...(this.rig ? { rig: this.rig.snapshot() } : {}),
      ...(this.launch ? { launch: this.launch.snapshot(d) } : {}),
      ...(this.chimes ? { chimes: this.chimes.snapshot(d) } : {}),
      mechanism:
        this.stage === 'wind'
          ? d.qpos[23]
          : this.stage === 'star'
            ? d.qpos[30]
            : this.stage === 'bell' || this.stage === 'express'
              ? d.qpos[this.model.nq - 1]
              : 0,
      packed: this.packed,
      ...(this.soft
        ? this.stage === 'search'
          ? softPile(d.qpos)
          : { squeeze: new Float32Array(d.qpos.subarray(23, 27)) }
        : this.stage === 'sleigh' || props(this.stage)
          ? { cargo: new Float32Array(d.qpos.subarray(23, 23 + 7 * (props(this.stage) || 2))) }
          : {}),
      bodies: transforms,
      tool: cabinet(d.site_xpos),
      yaw: this.yaw(),
      pitch,
      roll,
      joints: Array.from(d.qpos.slice(0, 7) as Float64Array, (v) => v / DEG),
      grip: 1000 * (d.qpos[7] + d.qpos[8]),
      force: [...this.force],
      pads: this.pads.slice(),
      torques,
      peak: [...this.peak],
      target: this.target,
      contacts: this.contactCount,
      meanError: this.moves ? this.endpointError / this.moves : null,
      moves: this.moves,
      phase: this.phase,
      lifted: this.raised,
      chute: this.chute,
      released: this.released,
      score: this.score,
      effort: this.effort,
      travel: this.travel,
      busy: this.busy || pending > 0,
      jogging: this.jogging,
      pending,
      message: this.message,
    }
  }
}
