import runs from '../../examples/workshop.json' with { type: 'json' }
import type { Evidence } from './protocol.ts'
import type { Stage } from './stages.ts'
import type { Entry } from './leaderboard.ts'

// Public benchmark recordings. Never send these commands to the live controller.
export const houseRun = (stage: Stage): Evidence => (runs as Record<string, unknown>)[stage] as Evidence
export type Rival = Pick<Entry, 'id' | 'nickname' | 'seed' | 'stage' | 'score' | 'ticks'>
export function house(stage: Stage): Rival {
  const { seed, score, ticks } = houseRun(stage)
  return { id: 'house', nickname: 'Workshop bot', seed, stage, score, ticks }
}
