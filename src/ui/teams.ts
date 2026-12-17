import type { Stage } from '../core/stages'
import { online } from './scores'
import { $ } from './dom'
type Result = {
  seed: number
  Human: number
  AI: number
  champions: Partial<Record<Stage, { nickname: string; score: number; pilot: string }>>
}
let game: Stage = 'grab',
  layout = 0,
  snapshot: Result | undefined,
  sequence = 0
export function champion(stage: Stage) {
  const leader = snapshot?.champions[stage]
  return leader
}
function paint() {
  const button = $('teamScore')
  button.title =
    'Humans vs AI · Top 20 per side in each scene · Layout ' + layout + ' · Self-reported teams'
  button.setAttribute(
    'aria-label',
    snapshot
      ? 'Team points across all scenes, layout ' +
          layout +
          '. Humans ' +
          snapshot.Human +
          ', AI ' +
          snapshot.AI +
          '. Open standings.'
      : 'Team standings unavailable · Open leaderboard',
  )
  for (const side of ['Human', 'AI'] as const) {
    const row = $(side + 'Flaps')
    const n = snapshot ? String(snapshot[side]).padStart(4, '0') : '----'
    if (row.textContent === n) continue
    row.replaceChildren(
      ...Array.from(n, (d) => {
        const digit = document.createElement('b')
        digit.textContent = d
        return digit
      }),
    )
  }
  const sum = snapshot ? snapshot.Human + snapshot.AI : 0
  button.style.setProperty('--share', (sum && snapshot ? (100 * snapshot.Human) / sum : 50) + '%')
  window.dispatchEvent(new Event('standings-render'))
}
async function update() {
  if (!online || !layout || document.hidden) return
  const id = ++sequence
  try {
    const r = await fetch('./api/leaderboard?teams=1&stage=grab&layout=' + layout, {
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    })
    if (!r.ok) throw Error()
    const a: Result = await r.json()
    if (id !== sequence || a.seed !== layout) return
    if (![a.Human, a.AI].every((v) => Number.isInteger(v) && v >= 0 && v <= 200000) || !a.champions)
      throw Error()
    snapshot = a
  } catch {
    if (id === sequence) snapshot = undefined
  }
  if (id === sequence) paint()
}
export function teamDisplay(current: Stage, seed: number) {
  const changed = layout !== seed
  layout = seed
  game = current
  if (!online) {
    $('teamScore').hidden = true
    return
  }
  if (changed) snapshot = undefined
  paint()
  if (changed) void update()
}
export function initTeams() {
  $('teamScore').onclick = () => $('leaderboard').click()
  window.addEventListener('new-standings', () => void update())
  window.setInterval(() => {
    if (online && game && !document.hidden) void update()
  }, 65000)
}
