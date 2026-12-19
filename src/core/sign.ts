import { cue } from '../physics/launch.ts'
import type { Frame } from './protocol.ts'
import { gameInfo } from './stages.ts'

/** Contact and scoring messages replace the objective during a run. */
export function signMessage(
  f: Pick<Frame, 'chute' | 'phase' | 'score'> &
    Partial<Pick<Frame, 'stage' | 'packed' | 'rig' | 'winding' | 'chimes' | 'launch'>>,
): string {
  const info = gameInfo[f.stage ?? 'grab']
  if (f.phase === 'won') return info.success.replace('!', '').toUpperCase() + '  ·  ' + f.score + ' PTS'
  if (f.phase === 'timeout') return 'TIME’S UP  ·  TRY AGAIN'
  if (f.phase === 'limit') return 'MOVE LIMIT REACHED'
  if (f.phase === 'fault') return 'GAME STOPPED'
  if (f.phase === 'ended') return 'RUN SAVED'
  if (f.rig) return f.rig.caption.toUpperCase() || info.sign
  if (f.launch)
    return f.launch.mode === 'ready' && !f.launch.miss ? info.sign : cue(f.launch).toUpperCase()
  if (f.stage === 'wind' && f.winding) {
    const k = f.winding
    if (f.chute === 'settling') return 'LAUNCHING SLEIGH'
    if (f.chute === 'held') return 'WOUND  ·  OPEN AND LIFT'
    if (k.gripped) return 'TURN +YAW  ·  ' + f.packed + ' / 30°'
    return 'YAW ' + k.yaw + '°  PITCH ' + k.pitch + '°  ROLL ' + k.roll + '°'
  }
  if (f.stage === 'chimes') {
    if (f.chimes?.retry) return 'LIFT CLEAR · TRY A SOFTER TAP'
    if (f.chimes?.loaded) return 'LIFT STRAIGHT UP'
    if (f.packed) return f.packed + ' / 3 LIT · ' + (f.packed === 3 ? 'STAY CLEAR' : 'TAP AN UNLIT KEY')
    return info.sign
  }
  if (f.stage === 'bell')
    return f.chute === 'held'
      ? 'BELL LIT  ·  LIFT CLEAR'
      : f.chute === 'settling'
        ? 'DING DING!'
        : info.sign
  if (f.stage === 'star')
    return f.packed === 2
      ? 'LIFT CLEAR  ·  LAUNCH'
      : f.packed === 1
        ? 'STAR LIT  ·  RING THE BELL'
        : info.sign
  if (f.stage === 'bowling')
    return f.packed === 3 ? 'STRIKE!' : f.packed ? 'PINS DOWN  ·  ' + f.packed + ' / 3' : info.sign
  if (f.stage === 'train')
    return f.packed === 2
      ? 'BOTH CARS IN  ·  LIFT CLEAR'
      : f.packed === 1
        ? 'ONE MORE CAR  ·  1 / 2'
        : info.sign
  if (f.stage === 'sleigh')
    return f.packed === 2
      ? 'BOTH GIFTS IN  ·  LIFT CLEAR'
      : f.packed === 1
        ? 'ONE MORE GIFT  ·  1 / 2'
        : info.sign
  if (f.stage === 'express' && f.chute === 'settling') return 'ALL ABOARD!'
  if (f.chute === 'held') return 'RELEASE REINDEER  ·  LIFT CLEAR'
  if (f.chute === 'edge') return 'GUIDE REINDEER OFF THE RIM'
  if (f.chute === 'settling') return 'CHECKING DROP'
  return info.sign
}
