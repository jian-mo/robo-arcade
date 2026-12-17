/** Each game has the same arm, camera inputs and clock. The scoring mechanism
 * is bound to the stage in the replay and on the server. */
export const stages = ['bell', 'grab', 'crossing', 'chimney', 'express', 'sleigh'] as const
export type Stage = (typeof stages)[number]
export const isStage = (s: unknown): s is Stage => stages.some((id) => s === id)
export const gameInfo = {
  bell: {
    title: 'First Bell',
    level: 'Warm-up',
    icon: 'BellRing',
    color: '#eed399',
    objective: 'Press the bell, then lift clear.',
    sign: 'PRESS THE BELL  ·  LIFT CLEAR',
    tip: 'Start with open jaws. Lower the fingers onto the red button until it lights up, then raise them. The bell must spring back on its own.',
    skill: 'Control height',
    success: 'Bell rung!',
  },
  grab: {
    title: 'Robo Grab',
    level: 'Easy',
    icon: 'Gift',
    color: '#ffd5c8',
    objective: 'Get Mochi into the prize chute.',
    sign: 'DROP MOCHI IN THE CHUTE',
    tip: 'Get Mochi through the opening marked PRIZE DROP. Once his head and body are below the rim, keep the arm clear for half a second. A low carry or a slide counts too.',
    skill: 'Grip and release',
    success: 'Mochi delivered!',
  },
  crossing: {
    title: 'Candy Crossing',
    level: 'Medium',
    icon: 'CandyCane',
    color: '#bde7d5',
    objective: 'Carry Mochi over the fence.',
    sign: 'OVER THE FENCE  ·  INTO THE CHUTE',
    tip: 'Lift Mochi until his feet clear the striped fence. Cross to the right, drop him into the chute and lift the arm clear.',
    skill: 'Clear an obstacle',
    success: 'Fence cleared!',
  },
  chimney: {
    title: 'Chimney Drop',
    level: 'Hard',
    icon: 'House',
    color: '#cadcf1',
    objective: 'Drop Mochi down the chimney.',
    sign: 'AIM FOR THE CHIMNEY',
    tip: 'Carry Mochi above the chimney. Switch to Top to line him up inside the snowy rim. Release him straight down, then lift the arm clear.',
    skill: 'Aim a precise drop',
    success: 'Down the chimney!',
  },
  express: {
    title: 'Midnight Express',
    level: 'Expert',
    icon: 'TrainFront',
    color: '#d9d1f3',
    objective: 'Land Mochi in the moving car.',
    sign: 'CATCH THE MIDNIGHT EXPRESS',
    tip: 'The train starts on your first move. Hold Mochi above the tracks and release just before the open car arrives. He must ride inside without arm contact for half a second.',
    skill: 'Time a moving target',
    success: 'All aboard!',
  },
  sleigh: {
    title: 'Santa’s Sleigh',
    level: 'Finale',
    icon: 'PackageCheck',
    color: '#f2c2ca',
    objective: 'Load both gifts into the sleigh.',
    sign: 'LOAD BOTH GIFTS  ·  0 / 2',
    tip: 'Lift each wrapped present by its sides. Put the first at one end to leave room for the second. Both gifts must rest inside the sleigh together for half a second with the arm clear. Mochi watches this round.',
    skill: 'Pack two deliveries',
    success: 'Christmas saved!',
  },
} as const
export const nextStage = (stage: Stage): Stage | undefined => stages[stages.indexOf(stage) + 1]
export function selectedStage(url: URL) {
  const value = url.searchParams.get('stage')
  return isStage(value) ? value : 'grab'
}
export function setStage(url: URL, stage: Stage) {
  if (stage === 'grab') url.searchParams.delete('stage')
  else url.searchParams.set('stage', stage)
  return url
}
