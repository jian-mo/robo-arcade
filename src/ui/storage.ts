import { parseRecord } from '../core/evidence'
import type { Evidence } from '../core/protocol'

type Saved = { at: number; run: Evidence }
const key = 'mochi.practice.v1'
let memory: Saved[] = []
function read() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]')
    if (!Array.isArray(data)) return []
    return data.slice(0, 20).flatMap((it) => {
      try {
        if (!Number.isSafeInteger(it.at) || Math.abs(it.at) > 8e15) return []
        return [{ at: it.at, run: parseRecord(JSON.stringify(it.run)) }]
      } catch {
        return []
      }
    })
  } catch {
    return []
  }
}
export function recent(): Saved[] {
  const merged = [...memory, ...read()]
  return merged.sort((a, b) => b.at - a.at).slice(0, 20)
}
export function save(run: Evidence) {
  const entry = { at: Date.now(), run }
  try {
    localStorage.setItem(key, JSON.stringify([entry, ...recent()].slice(0, 20)))
    memory = []
    return true
  } catch {
    memory = [entry, ...memory].slice(0, 20)
    return false
  }
}
