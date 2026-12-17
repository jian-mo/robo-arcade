import type { Store } from './board.ts'
import { stages, type Stage } from '../src/core/stages.ts'
import { Problem } from './board.ts'

// Derive both sides from retained verified entries. There is no client counter
// to increment and deletion or displacement takes effect on the next snapshot.
export function campaign(stores: (stage: Stage) => Store) {
  const read = async (seed: number) => {
    const totals = { Human: 0, AI: 0 }
    const champions: Partial<Record<Stage, { nickname: string; score: number; pilot: string }>> = {}
    await Promise.all(
      stages.map(async (stage) => {
        const { rows } = await stores(stage).read(seed)
        for (const { entry: e } of rows) {
          if (e.pilot === 'Open') continue
          totals[e.pilot] += e.score
          champions[stage] ??= { nickname: e.nickname, score: e.score, pilot: e.pilot }
        }
      }),
    )
    return { seed, ...totals, champions }
  }
  const cache = new Map<number, { until: number; data: ReturnType<typeof read> }>()
  return {
    clear: (seed: number) => cache.delete(seed),
    async get(seed: number) {
      const now = Date.now()
      for (const [key, r] of cache) if (r.until < now) cache.delete(key)
      const found = cache.get(seed)
      if (found) return found.data
      if (cache.size >= 32) throw new Problem(429, 'Scoreboard busy. Try again in a minute.')
      const data = read(seed)
      cache.set(seed, { until: now + 60000, data })
      try {
        return await data
      } catch (e) {
        cache.delete(seed)
        throw e
      }
    },
  }
}
