import { validSeed } from './protocol.ts'
import { setStage, type Stage } from './stages.ts'

// URL input can select a reproducible layout. It never contains motion,
// credentials, a replay or a score. Share the resolved seed even on a daily run.
export const gameHome = 'https://robo-grab.vercel.app/'
export function dailyLayout(now = Date.now()) {
  return 1 + ((Math.floor(now / 86400000) * 7919 + 211) % 999999)
}
export function initialLayout(url: URL) {
  const params = url.searchParams
  const value = params.get('layout')
  if (value === null && params.get('daily') === '1') return dailyLayout()
  if (!value || !/^[1-9]\d{0,5}$/.test(value) || params.getAll('layout').length !== 1) return 1
  const seed = Number(value)
  return validSeed(seed) ? seed : 1
}
export function challengeURL(location: URL, seed: number, stage: Stage = 'grab') {
  if (!validSeed(seed)) throw Error('Invalid layout')
  const url = /^https?:$/.test(location.protocol)
    ? new URL(location.origin + location.pathname)
    : new URL(gameHome)
  url.searchParams.set('layout', String(seed))
  setStage(url, stage)
  return url.href
}
