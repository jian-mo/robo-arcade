import type { Stage } from '../core/stages'
import { challengeURL, gameHome } from '../core/challenge'
import {
  validId,
  nickname,
  type Entry,
  type Pilot,
  type Published,
  type Recording,
  type Scores,
} from '../core/leaderboard'
import { parseRecord } from '../core/evidence'
import { type Evidence } from '../core/protocol'
export const online =
  /^https?:$/.test(location.protocol) &&
  import.meta.env.MODE !== 'static' &&
  !import.meta.env.ARCADE_PREVIEW
const memory = new Map<string, string>()
const prefix = 'robo.board.v1.'
function recall(name: string) {
  try {
    return localStorage.getItem(prefix + name) ?? memory.get(name) ?? ''
  } catch {
    return memory.get(name) ?? ''
  }
}
function remember(name: string, value: string) {
  memory.set(name, value)
  try {
    localStorage.setItem(prefix + name, value)
    return true
  } catch {
    return false
  }
}
const slot = (stage: Stage, seed: number, pilot: Pilot) => [stage, seed, pilot].join('.')
export const mine = (e: Entry) => recall('id.' + slot(e.stage, e.seed, e.pilot)) === e.id
export const lastNickname = () => nickname(recall('name')) ?? ''
// This choice belongs to the current player on a shared cabinet.
let pilotChoice: Pilot = 'Open'
export const choosePilot = (pilot: Pilot) => {
  pilotChoice = pilot
}
export const lastPilot = () => pilotChoice
export function publicGame(stage: Stage, layout: number) {
  return challengeURL(new URL(gameHome), layout, stage)
}

async function request<T>(stage: Stage, seed: number, method = 'GET', data?: unknown, id?: string) {
  if (!online) throw Error('Open the online game to see public scores.')
  const url = new URL('./api/leaderboard', location.href)
  url.searchParams.set('stage', stage)
  url.searchParams.set('layout', String(seed))
  if (id) url.searchParams.set('id', id)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 29000)
  try {
    const r = await fetch(url, {
      method,
      mode: 'same-origin',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
      ...(data ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}),
    })
    if (!r.headers.get('content-type')?.includes('application/json'))
      throw Error('Public scores are unavailable on this host.')
    const result = await r.json()
    if (!r.ok)
      throw Error(typeof result.error === 'string' ? result.error : 'Unable to reach the leaderboard.')
    return result as T
  } catch (e) {
    if (e instanceof TypeError || controller.signal.aborted)
      throw Error('Could not reach the leaderboard. Try again shortly.')
    throw e
  } finally {
    clearTimeout(timeout)
  }
}
export function getBoard(stage: Stage, seed: number) {
  return request<Scores>(stage, seed)
}
export async function getReplay(stage: Stage, seed: number, id: string) {
  if (!validId(id)) throw Error('Invalid replay link.')
  const { entry, run } = await request<Recording>(stage, seed, 'GET', undefined, id)
  const parsed = parseRecord(JSON.stringify(run))
  if (
    entry.id !== id ||
    entry.seed !== seed ||
    entry.stage !== stage ||
    parsed.seed !== seed ||
    (parsed.stage ?? 'grab') !== stage ||
    parsed.score !== entry.score ||
    parsed.ticks !== entry.ticks ||
    parsed.status !== 'won'
  )
    throw Error('Recording does not match this challenge.')
  return { entry, run: parsed }
}
export async function postScore(run: Evidence, name: string, pilot: Pilot) {
  const stage = run.stage ?? 'grab'
  const slotId = slot(stage, run.seed, pilot)
  const keyName = 'key.' + slotId
  const key =
    recall(keyName) ||
    Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(
      '',
    )
  if (!remember(keyName, key))
    throw Error('Allow local storage first so you can remove a posted run later.')
  const result = await request<Published>(stage, run.seed, 'POST', {
    nickname: name,
    pilot,
    run: { ...run, elapsedMs: 0 },
    key,
  })
  remember('name', result.entry.nickname)
  choosePilot(pilot)
  remember('id.' + slotId, result.entry.id)
  window.dispatchEvent(new Event('new-standings'))
  return result
}
export async function removeScore(entry: Entry) {
  const slotId = slot(entry.stage, entry.seed, entry.pilot)
  const result = await request<Scores>(entry.stage, entry.seed, 'DELETE', {
    key: recall('key.' + slotId),
    id: entry.id,
  })
  remember('id.' + slotId, '')
  window.dispatchEvent(new Event('new-standings'))
  return result
}
