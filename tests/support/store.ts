import type { Store, Snapshot } from '../../server/board.ts'
import type { Stage } from '../../src/core/stages.ts'
/** No cloud clients or credentials in local browser or service tests. */
export function memoryStores() {
  const records = new Map<string, Snapshot>()
  return (stage: Stage): Store => ({
    async read(seed) {
      return structuredClone(records.get(stage + '/' + seed) ?? { rows: [] })
    },
    async commit(seed, previous, rows) {
      const id = stage + '/' + seed
      if (records.get(id)?.version !== previous) return false
      records.set(id, { version: String(Number(previous ?? 0) + 1), rows: structuredClone(rows) })
      return true
    },
  })
}
