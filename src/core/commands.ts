import { workspace, type Command, type Vec } from './protocol.ts'

/** One parser for typed programs, key presses, replay ingestion and the worker.
 * Whitelisted finite literals only. Programs cannot execute arbitrary code. */
function bounded(n: unknown, low: number, high: number, title: string): number {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < low || n > high)
    throw Error(title + ' must be ' + low + ' to ' + high)
  return n
}
export function validated(input: unknown): Command {
  if (!input || typeof input !== 'object') throw Error('Missing motion')
  const v = input as Command
  switch (v.op) {
    case 'stop':
      return { op: 'stop' }
    case 'release':
      return { op: 'release' }
    case 'drive': {
      const tool = v.mode === 'tool'
      if (!tool && v.mode !== 'joints') throw Error('Invalid motion mode')
      if (!(tool ? [5, 20, 50] : [1, 3, 10]).includes(v.step)) throw Error('Invalid motion step')
      if (
        !Array.isArray(v.axes) ||
        (tool ? ![4, 6].includes(v.axes.length) : v.axes.length !== 7) ||
        (v.jaw !== undefined && v.jaw !== 1 && v.jaw !== -1) ||
        (!v.jaw && !v.axes.some((n) => n !== 0)) ||
        !Array.from(v.axes).every((n) => n === -1 || n === 0 || n === 1)
      )
        throw Error('Invalid motion axes')
      return {
        op: 'drive',
        mode: v.mode,
        step: v.step,
        axes: [...v.axes],
        ...(v.jaw ? { jaw: v.jaw } : {}),
      }
    }
    case 'move':
      if (!Array.isArray(v.xyz) || v.xyz.length !== 3) throw Error('Move needs three coordinates')
      if (v.tilt !== undefined && (!Array.isArray(v.tilt) || v.tilt.length !== 2))
        throw Error('Provide pitch and roll together')
      return {
        op: 'move',
        ...(v.tilt
          ? {
              tilt: [bounded(v.tilt[0], -80, 80, 'Pitch'), bounded(v.tilt[1], -80, 80, 'Roll')] as [
                number,
                number,
              ],
            }
          : {}),
        xyz: [0, 1, 2].map((i) => bounded(v.xyz[i], workspace[i][0], workspace[i][1], 'XYZ'[i])) as Vec,
        yaw: bounded(v.yaw, -90, 90, 'Yaw'),
      }
    case 'joint':
      if (!Number.isInteger(v.joint)) throw Error('Use a joint number from 1 to 7')
      return {
        op: 'joint',
        joint: bounded(v.joint, 1, 7, 'Joint'),
        degrees: bounded(v.degrees, -30, 30, 'Joint step'),
      }
    case 'grip':
      return { op: 'grip', mm: bounded(v.mm, 0, 80, 'Opening') }
    case 'wait':
      return { op: 'wait', ms: bounded(v.ms, 10, 5000, 'Wait time') }
    default:
      throw Error('Unknown command')
  }
}
export function parseProgram(text: string): Command[] {
  if (text.length > 2048) throw Error('Keep the program under 2,048 characters')
  const result: Command[] = []
  for (const [i, line] of text.split('\n').entries()) {
    const raw = line.split('#')[0].trim().toLowerCase()
    if (!raw) continue
    const [name, ...args] = raw.split(/\s+/)
    const nums = args.map((n) => (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n) ? Number(n) : NaN))
    let cmd: Command
    try {
      if (name === 'move' && [3, 4, 6].includes(nums.length))
        cmd = {
          op: 'move',
          xyz: nums.slice(0, 3) as Vec,
          yaw: nums[3] ?? 0,
          ...(nums.length === 6 ? { tilt: [nums[4], nums[5]] as [number, number] } : {}),
        }
      else if (name === 'grip' && nums.length === 1) cmd = { op: 'grip', mm: nums[0] }
      else if (name === 'joint' && nums.length === 2)
        cmd = { op: 'joint', joint: nums[0], degrees: nums[1] }
      else if (name === 'wait' && nums.length === 1) cmd = { op: 'wait', ms: nums[0] }
      else throw Error('Use MOVE x y z [yaw [pitch roll]], GRIP mm, JOINT n degrees or WAIT ms')
      if (result.length >= 32) throw Error('At most 32 instructions per program')
      result.push(validated(cmd))
    } catch (error) {
      throw Error('Line ' + (i + 1) + ' · ' + (error as Error).message)
    }
  }
  if (!result.length) throw Error('Enter a motion first')
  return result
}
export function describe(cmd: Command) {
  switch (cmd.op) {
    case 'stop':
      return 'STOP'
    case 'release':
      return 'Release'
    case 'drive':
      return cmd.axes
        .map((n, i) =>
          n
            ? (cmd.mode === 'tool' ? ['X', 'Y', 'Z', 'Yaw', 'Pitch', 'Roll'][i] : 'J' + (i + 1)) +
              (n > 0 ? '+' : '−')
            : '',
        )
        .concat(cmd.jaw === 1 ? 'Open' : cmd.jaw === -1 ? 'Close' : '')
        .filter(Boolean)
        .join('  ')
    case 'move':
      return 'MOVE ' + [...cmd.xyz, cmd.yaw, ...(cmd.tilt ?? [])].map((n) => +n.toFixed(1)).join(' ')
    case 'joint':
      return 'JOINT ' + cmd.joint + ' ' + cmd.degrees
    case 'grip':
      return 'GRIP ' + cmd.mm
    case 'wait':
      return 'WAIT ' + cmd.ms
  }
}
