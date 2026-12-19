import { par } from '../core/story'
import { stages, type Stage } from '../core/stages'
import type { Evidence } from '../core/protocol'
import { recent } from './storage'
const awards = [
  ['⚡', 'Gold rush', 'Beat the scene time'],
  ['✦', 'First try', 'Clear a layout on your first attempt'],
  ['♦', 'Eight or less', 'Win using at most 8 recorded commands'],
  ['★', 'North Star', 'Clear all ten scenes'],
]
const earned = new Set<number>(),
  tried = new Set<string>(),
  cleared = new Set<Stage>()
let fresh = false
try {
  const data = JSON.parse(
    localStorage.getItem('arcade.medals.workshop') || localStorage.getItem('arcade.medals') || '{}',
  )
  for (const i of data.earned || []) if (awards[i]) earned.add(i)
  for (const id of data.cleared || []) if (stages.includes(id)) cleared.add(id)
  for (const key of data.tried || []) tried.add(key)
  for (const { run } of recent()) {
    const s = run.stage ?? 'grab'
    tried.add(s + '-' + run.seed)
    if (run.status === 'won' && stages.includes(s)) cleared.add(s)
  }
} catch {}
const persist = () => {
  try {
    localStorage.setItem(
      'arcade.medals.workshop',
      JSON.stringify({ earned: [...earned], cleared: [...cleared], tried: [...tried] }),
    )
  } catch {}
}
export function firstMove(stage: Stage, seed: number) {
  const key = stage + '-' + seed
  fresh = !tried.has(key)
  tried.add(key)
  persist()
}
export function collect(e: Evidence) {
  const stage = e.stage ?? 'grab'
  if (stages.includes(stage)) cleared.add(stage)
  const won: string[] = []
  const award = (i: number) => {
    if (earned.has(i)) return
    earned.add(i)
    won.push(awards[i][0] + ' ' + awards[i][1])
  }
  if (e.ticks <= par[stage] * 500) award(0)
  if (fresh) award(1)
  if (e.commands.length <= 8) award(2)
  if (cleared.size === stages.length) award(3)
  persist()
  return won.length ? 'Earned ' + won.join(' · ') : ''
}
export function medals() {
  return (
    '<details class="medals"><summary>Achievements · ' +
    earned.size +
    ' / 4</summary>' +
    awards
      .map(
        ([mark, name, hint], i) =>
          '<p><strong>' + (earned.has(i) ? mark : '○') + ' ' + name + '</strong> · ' + hint + '</p>',
      )
      .join('') +
    '<p>Earned on this device. A first attempt starts with your first move on that scene and layout.</p></details>'
  )
}
