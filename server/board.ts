import { createHash, timingSafeEqual } from 'node:crypto'
import type { MainModule } from '@mujoco/mujoco'
import { parseRecord, REPLAY_BYTES } from '../src/core/evidence.ts'
import type { Stage } from '../src/core/stages.ts'
import { ORIGINAL_RULES, type Evidence } from '../src/core/protocol.ts'
import {
  compareRank,
  nickname,
  perPilot,
  validId,
  validPilot,
  type Entry,
  type Published,
  type Recording,
  type Scores,
} from '../src/core/leaderboard.ts'
import { verify } from '../src/physics/verify.ts'

export class Problem extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}
export type Row = Recording & { ownerHash: string }
export type Snapshot = { rows: Row[]; version?: string }
export interface Store {
  read(seed: number): Promise<Snapshot>
  // false means the snapshot changed. The caller must read again and merge.
  commit(seed: number, previous: string | undefined, rows: Row[]): Promise<boolean>
}
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const fail = (why: string): never => {
  throw new Problem(400, why)
}
const readKey = (v: unknown) => {
  if (typeof v !== 'string' || !/^[a-f0-9]{64}$/.test(v)) return fail('Missing browser key.')
  return digest('robo-grab:owner:' + v)
}
function fromClient(data: unknown) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('Invalid entry.')
  const { nickname: rawName, pilot, run, key } = data as Record<string, unknown>
  const name = nickname(rawName)
  if (!name) return fail('Use a 2–18 character nickname. Official names are reserved.')
  if (!validPilot(pilot)) return fail('Choose Human, AI or Open.')
  const ownerHash = readKey(key)
  let parsed: Evidence
  try {
    const raw = JSON.stringify(run)
    if (!raw || Buffer.byteLength(raw) > REPLAY_BYTES) throw Error()
    parsed = parseRecord(raw)
  } catch {
    return fail('Incompatible recording.')
  }
  if (parsed.status !== 'won' || parsed.schema === ORIGINAL_RULES || !parsed.score || parsed.ticks < 1)
    return fail('Only a delivery under the current rules can be posted.')
  const id = digest(
    JSON.stringify([parsed.schema, parsed.stage ?? 'grab', parsed.seed, parsed.commands, parsed.ticks]),
  ).slice(0, 24)
  return { id, nickname: name, pilot, ownerHash, parsed }
}
function summarizeStage(stage: Stage, seed: number, rows: Row[]): Scores {
  return { stage, seed, entries: rows.map((row) => row.entry) }
}
const ranked = (a: Row, b: Row) => compareRank(a.entry, b.entry) || a.entry.id.localeCompare(b.entry.id)
export function board(store: Store, physics: () => Promise<MainModule>, stage: Stage = 'grab') {
  const summarize = (seed: number, rows: Row[]) => summarizeStage(stage, seed, rows)
  async function get(seed: number, id?: string): Promise<Scores | Recording> {
    if (id !== undefined && !validId(id)) return fail('Invalid replay link.')
    const { rows } = await store.read(seed)
    if (!id) return summarize(seed, rows)
    const match = rows.find((row) => row.entry.id === id)
    if (!match) throw new Problem(404, 'That replay has left the leaderboard.')
    return { entry: match.entry, run: match.run }
  }
  async function submit(seed: number, data: unknown): Promise<Published> {
    const { id, nickname, pilot, ownerHash, parsed } = fromClient(data)
    if (seed !== parsed.seed || stage !== (parsed.stage ?? 'grab'))
      return fail('Layout does not match the replay.')
    let verified: Row | undefined
    for (let attempt = 0; attempt < 5; attempt++) {
      const { rows, version } = await store.read(seed)
      const dupe = rows.find((row) => row.entry.id === id)
      if (dupe) {
        if (dupe.entry.score !== parsed.score)
          throw new Problem(422, 'Score does not match this replay.')
        if (dupe.ownerHash === ownerHash && dupe.entry.pilot === pilot)
          return { ...summarize(seed, rows), entry: dupe.entry }
        throw new Problem(409, 'These exact moves are already on this board. Play a new run to enter.')
      }
      const own = rows.find((row) => row.ownerHash === ownerHash && row.entry.pilot === pilot)
      if (own && compareRank(own.entry, parsed) <= 0)
        throw new Problem(409, 'Your best posted run already ranks as high or higher.')
      const current = rows.filter((row) => row.entry.pilot === pilot && row !== own)
      if (current.length >= perPilot && compareRank(current[perPilot - 1].entry, parsed) <= 0)
        throw new Problem(
          409,
          'This score falls outside the top ' + perPilot + '. Your run stays on this device.',
        )
      if (!verified) {
        const mj = await physics()
        const deadline = performance.now() + 16500
        let run: Evidence
        let stats: Pick<Entry, 'lifted' | 'travel' | 'peak' | 'error'> | undefined
        try {
          run = verify(mj, JSON.stringify(parsed), (f) => {
            if (performance.now() > deadline)
              throw new Problem(503, 'Verification took too long. Please try again.')
            if (f.phase === 'won')
              stats = {
                lifted: f.lifted,
                travel: Math.round(f.travel),
                peak: +Math.max(...f.peak).toFixed(2),
                error: f.meanError === null ? null : +f.meanError.toFixed(2),
              }
          })
        } catch (err) {
          if (err instanceof Problem) throw err
          throw new Problem(422, 'The replay did not reproduce this delivery and score.')
        }
        if (!stats || run.status !== 'won' || run.ticks !== parsed.ticks)
          throw new Problem(422, 'Delivery could not be confirmed.')
        const entry: Entry = {
          stage,
          id,
          nickname,
          pilot,
          seed,
          score: run.score,
          ticks: run.ticks,
          ...stats,
        }
        verified = { entry, ownerHash, run }
      }
      const next = rows.filter((r) => r !== own)
      if (current.length >= perPilot) next.splice(next.indexOf(current.at(-1)!), 1)
      next.push(verified)
      next.sort(ranked)
      if (await store.commit(seed, version, next))
        return { ...summarize(seed, next), entry: verified.entry }
    }
    throw new Problem(503, 'Several players finished together. Try posting again.')
  }
  async function remove(seed: number, data: unknown): Promise<Scores> {
    const { id, key } = (data || {}) as Record<string, unknown>
    if (!validId(id)) return fail('Invalid replay link.')
    const ownerHash = readKey(key)
    for (let attempt = 0; attempt < 5; attempt++) {
      const { rows, version } = await store.read(seed)
      const match = rows.find((row) => row.entry.id === id)
      if (!match) throw new Problem(404, 'That entry is no longer listed.')
      if (!timingSafeEqual(Buffer.from(match.ownerHash), Buffer.from(ownerHash)))
        throw new Problem(403, 'Remove the entry from the browser that posted it.')
      const next = rows.filter((r) => r !== match)
      if (await store.commit(seed, version, next)) return summarize(seed, next)
    }
    throw new Problem(503, 'Board busy. Try again.')
  }
  return { get, submit, remove }
}
