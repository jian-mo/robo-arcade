import type { Stage } from './stages'
export const premise =
  'It’s Christmas Eve, 2026. Santa plans to retire and hire Robo-Santa for 2027. Mochi has persuaded him to stay if the humans win. Ten challenges, one robot arm.'
export const dispatch: Record<Stage, string> = {
  hook: 'Next up on Santa’s packing list is a reindeer with a red scarf.',
  baskets: 'Both tickets are ready. The pond has frozen over.',
  curling: 'A snow fort blocks the way to the railway.',
  slingshot: 'The route is clear. Santa’s parcel scale needs balancing.',
  balance: 'All weighed in. A span of the railway bridge is missing.',
  bridge: 'The whistle sounds. Two passengers are waiting.',
  midnight: 'The train has brought the key to the music box.',
  musicbox: 'The tune is playing. One last tree waits for its star.',
  finale: 'The lights are on. Santa checks the race for the sleigh keys.',
  launch: 'Biscuit arrives. A bunny is stuck behind the display glass!',
  chimes: 'Three notes wake the lights. Biscuit sleeps on in his basket.',
  bell: 'Santa hangs up his hat. Mochi rings for a contest.',
  grab: 'Mochi pops out by the sorting gate. It’s jammed.',
  crossing: 'Over the gate and straight into a pile of plush toys!',
  search: 'Mochi knows a shortcut to the station. Down the chimney!',
  chimney: 'The train is waiting. Three snowmen block the track.',
  bowling: 'The line is clear, but two cars are off the rails.',
  train: 'The whistle blows. Mochi is still on the platform!',
  express: 'The gifts are aboard, but the sleigh’s spring has run down.',
  wind: 'The sleigh is away! One last test under the tree.',
  sleigh: 'Santa takes out the keys. One last test under the tree.',
  star: 'The North Star lights up. Santa checks the standings. “Who’s driving?”',
}
export const story: Record<Stage, string> = {
  hook: 'Biscuit’s sleigh has stopped beside a trapped bunny.',
  baskets: 'Find the only plush with antlers in the packing room.',
  curling: 'Slide Pudding across the frozen pond.',
  slingshot: 'Open the route through the snow fort.',
  balance: 'Weigh the parcels against Snowball the bear.',
  bridge: 'Repair the crossing before the midnight train.',
  midnight: 'Put Mallow and Mochi aboard the express.',
  musicbox: 'Wind up the little village carousel.',
  finale: 'Light the tree for Santa’s last delivery.',
  launch: 'Send Biscuit’s sleigh through the arch to wake the music box.',
  chimes: 'Light the workshop with three gentle taps.',
  bell: 'Ring the bell to open the workshop.',
  grab: 'Send Mochi the reindeer down the sorting chute.',
  crossing: 'Lift him over the jammed candy gate.',
  search: 'Find Mochi, the only toy with antlers.',
  chimney: 'Take a shortcut down the snowy chimney.',
  bowling: 'Bowl over the snowmen blocking the train.',
  train: 'Fit both cars back on the rails.',
  express: 'Get Mochi aboard the moving train.',
  wind: 'Wind the brass key to send the sleigh flying.',
  sleigh: 'Pack the last two gifts for takeoff.',
  star: 'Crown the tree. Ring the bell to launch!',
}
export const par: Record<Stage, number> = {
  hook: 20,
  baskets: 22,
  curling: 12,
  slingshot: 15,
  balance: 26,
  bridge: 27,
  midnight: 35,
  musicbox: 23,
  finale: 42,
  launch: 6,
  chimes: 6,
  bell: 4,
  grab: 10,
  crossing: 12,
  search: 14,
  chimney: 13,
  bowling: 9,
  train: 25,
  express: 16,
  wind: 18,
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
