import { type Evidence, validSeed } from './protocol.ts'
import { challengeURL } from './challenge.ts'
import type { Stage } from './stages.ts'

export const pilots = ['Human', 'AI', 'Open'] as const
export type Pilot = (typeof pilots)[number]
export const perPilot = 20
export type Entry = {
  stage: Stage
  id: string
  nickname: string
  pilot: Pilot
  seed: number
  score: number
  ticks: number
  lifted: boolean
  travel: number
  peak: number
  error: number | null
}
export type Scores = { stage: Stage; seed: number; entries: Entry[] }
export type Published = Scores & { entry: Entry }
export type Recording = { entry: Entry; run: Evidence }
export const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{24}$/.test(value)
export const validPilot = (value: unknown): value is Pilot => pilots.some((p) => p === value)

export function nickname(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > 80) return null
  const name = raw.normalize('NFKC').trim().replace(/ +/g, ' ')
  if (
    !/^[\p{L}\p{N}][\p{L}\p{N}_ -]{1,17}$/u.test(name) ||
    /\p{Default_Ignorable_Code_Point}/u.test(name)
  )
    return null
  const flat = name.toLowerCase().replace(/[-_ ]/g, '')
  if (/skydive|skynet|openai|roboarcade|robograb|admin|moderator|official/.test(flat)) return null
  return name
}

export function compareRank(a: Pick<Entry, 'score' | 'ticks'>, b: Pick<Entry, 'score' | 'ticks'>) {
  return b.score - a.score || a.ticks - b.ticks
}
export function rankOf(entries: Entry[], entry: Entry) {
  return 1 + entries.filter((e) => e.pilot === entry.pilot && compareRank(e, entry) < 0).length
}
export function challengeRival(url: URL, entry: Entry) {
  if (!validSeed(entry.seed) || !validId(entry.id)) throw Error('Invalid challenge')
  const link = new URL(challengeURL(url, entry.seed, entry.stage))
  link.searchParams.set('rival', entry.id)
  return link.href
}
export function verdict(
  run: Evidence,
  rival: Pick<Entry, 'stage' | 'seed' | 'score' | 'ticks' | 'nickname'>,
) {
  if (run.seed !== rival.seed || (run.stage ?? 'grab') !== rival.stage) return ''
  if (run.status !== 'won') return 'Try again to beat ' + rival.nickname + '.'
  const diff = run.score - rival.score
  if (diff !== 0)
    return diff > 0
      ? 'You beat ' + rival.nickname + ' by ' + diff + (diff === 1 ? ' point!' : ' points!')
      : rival.nickname + ' won by ' + -diff + (diff === -1 ? ' point.' : ' points.')
  if (run.ticks === rival.ticks) return 'A perfect tie with ' + rival.nickname + '!'
  return run.ticks < rival.ticks
    ? 'Tied on points. You were faster!'
    : 'Tied on points. ' + rival.nickname + ' was faster.'
}
