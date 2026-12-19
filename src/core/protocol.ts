/** Versioned wire contract. All player positions are in mm in the cabinet frame.
 * Native physics and renderer poses use metres and MuJoCo's world frame. */
import { isMechanism, type Stage } from './stages.ts'
export const VILLAGE_RULES = 'arcade/3.0.0'
export const SOFT_RULES = 'arcade/2.2.0'
export const hasStuffing = (stage?: Stage) =>
  !!stage && ['grab', 'crossing', 'chimney', 'search', 'express'].includes(stage)
export const currentRules = (stage: Stage) =>
  isMechanism(stage)
    ? VILLAGE_RULES
    : hasStuffing(stage)
      ? SOFT_RULES
      : stage === 'launch'
        ? LAUNCH_RULES
        : stage === 'chimes'
          ? CHIME_RULES
          : SHOP_RULES
export const FIRST_LAUNCH = 'arcade/2.1.0'
export const LAUNCH_RULES = 'arcade/2.3.0'
export const CHIME_RULES = 'arcade/2.0.0'
export const SHOP_RULES = 'arcade/1.3.0'
export const RULES = 'arcade/1.1.0'
export const STAGE_RULES = 'arcade/1.2.0'
export const ORIGINAL_RULES = 'arcade/1.0.0'
export type ChuteState = 'outside' | 'edge' | 'held' | 'settling' | 'delivered'
export const HZ = 500
export const STRIDE = 5
export const MAX_TICKS = 180 * HZ
export const MAX_COMMANDS = 500
export const DEG = Math.PI / 180
export type Vec = [number, number, number]
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
export type Drive = { op: 'drive'; mode: 'tool' | 'joints'; axes: number[]; step: number; jaw?: -1 | 1 }
export type Command =
  | Drive
  | { op: 'release' }
  | { op: 'move'; xyz: Vec; yaw: number; tilt?: [number, number] }
  | { op: 'joint'; joint: number; degrees: number }
  | { op: 'grip'; mm: number }
  | { op: 'wait'; ms: number }
  | { op: 'stop' }
export type Entry = { tick: number; command: Command }
export type Status = 'ready' | 'playing' | 'won' | 'timeout' | 'ended' | 'limit' | 'fault'
export type Evidence = {
  schema:
    | typeof VILLAGE_RULES
    | typeof SOFT_RULES
    | typeof FIRST_LAUNCH
    | typeof LAUNCH_RULES
    | typeof CHIME_RULES
    | typeof SHOP_RULES
    | typeof RULES
    | typeof ORIGINAL_RULES
    | typeof STAGE_RULES
  stage?: Stage
  seed: number
  commands: Entry[]
  ticks: number
  elapsedMs: number
  status: Status
  score: number
}
export type MaterialSound =
  | 'low'
  | 'mid'
  | 'high'
  | 'clang'
  | 'plush'
  | 'parcel'
  | 'wood'
  | 'pin'
  | 'glass'
  | 'metal'
  | 'bell'
  | 'pad'
export type Strike = { material: MaterialSound; strength: number }
export type SoundStep = { tick: number; arm: number; jaw: number; roll: number; hits: Strike[] }
export type Frame = {
  sounds?: SoundStep[]
  /** Most recent physical presses, in simulation ticks. Zero means untouched. */
  recordTick?: number
  whistleTick?: number
  stage: Stage
  winding?: {
    x: number
    y: number
    z: number
    yaw: number
    pitch: number
    roll: number
    gripped: boolean
    aligned: boolean
  }
  rig?: ReturnType<import('../physics/kit.ts').Rig['snapshot']>
  launch?: import('../physics/launch.ts').LaunchState
  chimes?: {
    seed: number
    latch: number[]
    stroke: number[]
    lit: number
    loaded: boolean
    retry: boolean
  }
  mechanism: number
  cargo?: Float32Array
  squeeze?: Float32Array
  packed: number
  tick: number
  bodies: Float32Array
  tool: Vec
  yaw: number
  pitch: number
  roll: number
  joints: number[]
  grip: number
  force: [number, number]
  pads: Float32Array
  torques: Float32Array
  peak: [number, number]
  target: Vec | null
  contacts: number
  meanError: number | null
  moves: number
  phase: Status
  lifted: boolean
  chute: ChuteState
  released: boolean
  score: number
  effort: number
  travel: number
  message: string
  busy: boolean
  jogging: boolean
  pending: number
}
export type Request =
  | { type: 'init'; seed: number; stage?: Stage }
  | { type: 'queue'; commands: Command[] }
  | { type: 'drive'; command: Drive }
  | { type: 'release' | 'pulse' }
  | { type: 'practice'; raw: string; tick: number }
  | { type: 'replay'; raw: string }
  | { type: 'pause' | 'resume' | 'stop' | 'end' }
export type Reply =
  | { type: 'frame'; frame: Frame }
  | { type: 'clip'; frames: Frame[]; recovered?: Evidence }
  | { type: 'record'; evidence: Evidence }
  | { type: 'error'; detail: string; fatal: boolean }
  | { type: 'paused'; value: boolean }
export const bodies = [
  'link0',
  'link1',
  'link2',
  'link3',
  'link4',
  'link5',
  'link6',
  'link7',
  'hand',
  'left_finger',
  'right_finger',
  'mochi',
  'head',
  'cheekL',
  'cheekR',
  'earL',
  'earR',
  'tail',
] as const
export type Part = (typeof bodies)[number]
export const ranges = [
  [-2.8973, 2.8973],
  [-1.7628, 1.7628],
  [-2.8973, 2.8973],
  [-3.0718, -0.0698],
  [-2.8973, 2.8973],
  [-0.0175, 3.7525],
  [-2.8973, 2.8973],
]
export const legacyWorkspace = [
  [-320, 320],
  [-180, 220],
  [10, 330],
  [-90, 90],
]
export const workspace = [
  [-720, 720],
  [-365, 350],
  [10, 490],
  [-90, 90],
]
export const arena = {
  center: 0.47,
  table: 0.1,
  goal: 0.2,
  half: 0.089,
  side: 0.395,
  front: 0.72,
  back: 0.165,
}
export const world = ([x, y, z]: Vec): Vec => [
  arena.center - y * 0.001,
  x * 0.001,
  arena.table + z * 0.001,
]
export const cabinet = (v: ArrayLike<number>): Vec => [
  v[1] * 1000,
  (arena.center - v[0]) * 1000,
  (v[2] - arena.table) * 1000,
]
export const home: Vec = [-65, 20, 175]
export const initialPose = [0, 0, 0, -Math.PI / 2, 0, Math.PI / 2, Math.PI / 4, 0.04, 0.04]
export function validSeed(n: unknown): n is number {
  return Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 999999
}
