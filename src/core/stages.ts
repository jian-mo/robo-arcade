/** Each game has the same arm, camera inputs and clock. The scoring mechanism
 * is bound to the stage in the replay and on the server. */
export const stages = [
  'bell',
  'grab',
  'crossing',
  'search',
  'chimney',
  'bowling',
  'train',
  'express',
  'wind',
  'star',
] as const
// Keep the retired packing scene playable for archived runs only.
export type Stage = (typeof stages)[number] | 'sleigh'
export const isStage = (s: unknown): s is Stage => s === 'sleigh' || stages.some((id) => s === id)
export const gameInfo = {
  bell: {
    title: 'First Bell',
    level: '01 · Warm-up',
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
    level: '02 · Grip',
    icon: 'Gift',
    color: '#ffd5c8',
    objective: 'Drop the reindeer into the chute.',
    sign: 'DROP THE REINDEER IN THE CHUTE',
    tip: 'Guide Mochi, the plush reindeer with antlers and a red scarf, through the opening marked PRIZE DROP. Once his head and body are below the rim, keep the arm clear for half a second. A low carry or a slide counts too.',
    skill: 'Grip and release',
    success: 'Mochi delivered!',
  },
  crossing: {
    title: 'Candy Crossing',
    level: '03 · Carry',
    icon: 'CandyCane',
    color: '#bde7d5',
    objective: 'Carry the reindeer over the fence.',
    sign: 'CARRY REINDEER OVER THE FENCE',
    tip: 'Lift the plush reindeer with antlers and a red scarf until his feet clear the striped fence. Cross to the right, drop him into the chute and lift the arm clear.',
    skill: 'Clear an obstacle',
    success: 'Fence cleared!',
  },
  search: {
    title: 'Lost in the Pile',
    level: '04 · Search',
    icon: 'Snowflake',
    color: '#f6c7bf',
    objective: 'Drop the reindeer into the chute.',
    sign: 'DROP THE REINDEER IN THE CHUTE',
    tip: 'Find Mochi, the plush reindeer with antlers and a red scarf. The bear also wears red. Look for antlers. Use Top to see between the toys. Separate them gently, then carry only Mochi to the chute. Other toys cannot score.',
    skill: 'Spot the reindeer',
    success: 'Found you, Mochi!',
  },
  bowling: {
    title: 'Snowball Alley',
    level: '06 · Aim',
    icon: 'Snowflake',
    color: '#98dafa',
    objective: 'Roll the ball. Topple all 3 pins.',
    sign: 'ROLL THE BALL  ·  KNOCK DOWN 3 PINS',
    tip: 'Close the jaws behind the glass ball. Push along the lane at the height of its center. Stop before the gold line. The ball must hit the pins. Touching the pins with the arm or pushing the ball past the line fouls the run. Try again with New run.',
    skill: 'Bowl a strike',
    success: 'Strike!',
  },
  train: {
    title: 'The Polar Railway',
    level: '07 · Build',
    icon: 'TrainFront',
    color: '#95ebcc',
    objective: 'Seat both cars on their tracks.',
    sign: 'PARK RED IN 1 AND BLUE IN 2',
    tip: 'Grip the flat sides of each car. Rotate the cars until the chimneys point toward the front edge of the table. Fit red into the front berth marked 1 and blue into 2. Both must be straight and resting on the track together.',
    skill: 'Align the train cars',
    success: 'Railway ready!',
  },
  star: {
    title: 'The North Star',
    level: '10 · Finale',
    icon: 'Trophy',
    color: '#ffe3ad',
    objective: 'Crown the tree, then ring the bell.',
    sign: 'SET THE STAR ON THE TREE',
    tip: 'Grasp the gold collar from the sides. Lift above the tree and align the hole with the lit pin using Top. Lower gently, open the jaws and lift away. Once the star lights up, press and release the red bell. Keep the star in place until launch.',
    skill: 'Light the tree and ring the bell',
    success: 'Christmas saved!',
  },
  chimney: {
    title: 'Chimney Drop',
    level: '05 · Aim',
    icon: 'House',
    color: '#cadcf1',
    objective: 'Drop the reindeer down the chimney.',
    sign: 'DROP THE REINDEER IN THE CHIMNEY',
    tip: 'Carry the plush reindeer in the red scarf above the chimney. Switch to Top to line him up inside the snowy rim. Release him straight down, then lift the arm clear.',
    skill: 'Aim a precise drop',
    success: 'Down the chimney!',
  },
  express: {
    title: 'Midnight Express',
    level: '08 · Timing',
    icon: 'TrainFront',
    color: '#d9d1f3',
    objective: 'Land the reindeer in the moving car.',
    sign: 'DROP REINDEER IN THE MOVING CAR',
    tip: 'The train starts on your first move. Hold the plush reindeer in the red scarf above the tracks and release just before the open car arrives. He must ride inside without arm contact for half a second.',
    skill: 'Time a moving target',
    success: 'All aboard!',
  },
  wind: {
    title: 'Clockwork Launch',
    level: '09 · Wrist',
    icon: 'KeyRound',
    color: '#f3d795',
    objective: 'Grip the tilted key and wind it 30°.',
    sign: 'TILT  ·  GRIP THE BRASS KEY',
    tip: 'Use the three angles on the sign to match the key. Straddle the narrow sides with open jaws, lower to the middle of the brass handle and close firmly. Increase yaw until the dial lights up. Open and lift clear.',
    skill: 'Pitch, roll and yaw',
    success: 'Sleigh launched!',
  },
  sleigh: {
    title: 'Santa’s Sleigh',
    level: '09 · Pack',
    icon: 'PackageCheck',
    color: '#f2c2ca',
    objective: 'Load both gifts into the sleigh.',
    sign: 'LOAD BOTH GIFTS INTO THE SLEIGH',
    tip: 'Lift each wrapped present by its sides. Put the first at one end to leave room for the second. Both gifts must rest inside the sleigh together for half a second with the arm clear. Mochi watches this round.',
    skill: 'Pack two deliveries',
    success: 'Sleigh loaded!',
  },
} as const
export const nextStage = (stage: Stage): Stage | undefined =>
  stages[stages.indexOf(stage === 'sleigh' ? 'wind' : stage) + 1]
export function selectedStage(url: URL) {
  const value = url.searchParams.get('stage')
  return value === 'sleigh' ? 'wind' : isStage(value) ? value : 'grab'
}
export function setStage(url: URL, stage: Stage) {
  if (stage === 'grab') url.searchParams.delete('stage')
  else url.searchParams.set('stage', stage)
  return url
}
