import type { Stage } from './stages'
export const story: Record<Stage, string> = {
  bell: 'Ring the bell to open the workshop.',
  grab: 'Send Mochi the reindeer down the sorting chute.',
  crossing: 'Lift him over the jammed candy gate.',
  search: 'Find Mochi, the only toy with antlers.',
  chimney: 'Take a shortcut down the snowy chimney.',
  bowling: 'Bowl over the snowmen blocking the train.',
  train: 'Fit both cars back on the rails.',
  express: 'Get Mochi aboard the moving train.',
  sleigh: 'Pack the last two gifts for takeoff.',
  star: 'Crown the tree. Ring the bell to launch!',
}
export const par: Record<Stage, number> = {
  bell: 4,
  grab: 10,
  crossing: 12,
  search: 14,
  chimney: 13,
  bowling: 9,
  train: 25,
  express: 16,
  sleigh: 25,
  star: 19,
}
export function honor(stage: Stage, score: number, ticks = Infinity) {
  if (ticks <= 500 * par[stage]) return ['⚡', 'Beat the clock · ' + par[stage] + ' s or faster']
  if (stage === 'star') return ['★', 'North Star']
  if (stage === 'bowling') return ['✦', 'Snowball strike']
  if (stage === 'train') return ['⚙', 'Rail engineer']
  if (stage === 'search') return ['♥', 'Mochi finder']
  if (score >= 950) return ['◆', '950 points or more']
  return ['❄', 'Workshop delivery']
}
