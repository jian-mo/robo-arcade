import { arena, type ChuteState } from '../core/protocol.ts'

/** An optical gate below the rim. The arm's command and historical lift
 * height are deliberately irrelevant once the whole toy has gone through. */
export function chuteState(
  x: number,
  y: number,
  torsoZ: number,
  headZ: number,
  armTouching: boolean,
): ChuteState {
  const boundary = Math.max(Math.abs(x - arena.center), Math.abs(y - arena.goal))
  if (boundary >= arena.half + 0.026 || torsoZ > arena.table + 0.041) return 'outside'
  if (armTouching) return 'held'
  if (boundary >= arena.half || torsoZ >= arena.table - 0.04 || headZ >= arena.table) return 'edge'
  return 'settling'
}
