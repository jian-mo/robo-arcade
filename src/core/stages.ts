/** Each game has the same arm, camera inputs and clock. The scoring mechanism
 * is bound to the stage in the replay and on the server. */
export const classic = [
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
// Stable IDs keep replay files and scoreboards independent of menu order.
export const mechanisms = [
  'hook',
  'baskets',
  'curling',
  'slingshot',
  'balance',
  'bridge',
  'midnight',
  'musicbox',
  'finale',
] as const
export type Mechanism = (typeof mechanisms)[number]
export const isMechanism = (s: unknown): s is Mechanism => mechanisms.some((x) => x === s)
export const stages: Stage[] = ['launch', ...mechanisms]
export type Stage = Mechanism | (typeof classic)[number] | 'sleigh' | 'launch' | 'chimes'
export const archive: Stage[] = [...classic, 'sleigh']
export const playable: Stage[] = [...stages, ...archive, 'chimes']
export const isStage = (s: unknown): s is Stage => playable.some((id) => s === id)
export const gameInfo = {
  hook: {
    title: 'Mallow’s Rescue',
    level: '02 · Rescue',
    icon: 'CandyCane',
    color: '#ffdb98',
    objective: 'Bring the white bunny to the red cushion.',
    sign: 'BRING THE BUNNY TO THE RED CUSHION',
    tip: 'The alcove opens toward you. Pull the striped crook by its upright handle. Once Mallow is clear, grip the bunny around the head and carry her to the cushion. Open the jaws and lift away.',
    skill: 'Work under glass',
    success: 'Mallow rescued!',
  },
  baskets: {
    title: 'Where’s Mochi?',
    level: '03 · Search',
    icon: 'Gift',
    color: '#ffdb98',
    objective: 'Deliver the reindeer to the gold tray.',
    sign: 'DELIVER REINDEER TO THE GOLD TRAY',
    tip: 'Lift the woven covers by the brass handles and set them aside. Look through the slats for antlers. Leave the other toys out of the tray.',
    skill: 'Search and remember',
    success: 'Mochi found!',
  },
  curling: {
    title: 'Penguin Curling',
    level: '04 · Glide',
    icon: 'Snowflake',
    color: '#ffdb98',
    objective: 'Slide the penguin onto the bullseye.',
    sign: 'SLIDE PUDDING ONTO THE BULLSEYE',
    tip: 'Try the little practice stone on the front lane. Turn the wrist sideways, close the fingers and sweep the penguin’s base toward the rings. Ice changes between layouts. Stop the arm before the glass.',
    skill: 'Read sliding friction',
    success: 'Right on ice!',
  },
  slingshot: {
    title: 'Snowball Slingshot',
    level: '05 · Aim',
    icon: 'Snowflake',
    color: '#ffdb98',
    objective: 'Collapse the fort with the snowball.',
    sign: 'KNOCK THE FORT DOWN',
    tip: 'Turn the launcher slightly to aim through the window. Pull the red grip back against the spring and lift away. A low hit on the narrow leg can bring the whole roof down.',
    skill: 'Aim a spring launcher',
    success: 'Fort down!',
  },
  balance: {
    title: 'Snowball’s Seesaw',
    level: '06 · Balance',
    icon: 'PackageCheck',
    color: '#ffdb98',
    objective: 'Balance the bear with the gifts.',
    sign: 'BALANCE THE SEESAW · LIFT CLEAR',
    tip: 'The presents look alike but weigh different amounts. Lift one, check the arm load, then lower it onto the other end. Move it closer to the pivot if the tip sinks too far. Keep clear until the needle settles.',
    skill: 'Infer weight and torque',
    success: 'In balance!',
  },
  bridge: {
    title: 'The Broken Bridge',
    level: '07 · Build',
    icon: 'TrainFront',
    color: '#ffdb98',
    objective: 'Send the sleigh across the gap.',
    sign: 'BRIDGE THE GAP · RELEASE THE SLEIGH',
    tip: 'Place the timber across both banks. Tap the brass release and lift clear. Gravity will test your bridge. The sleigh must reach the opposite platform.',
    skill: 'Build and load test',
    success: 'Bridge holds!',
  },
  midnight: {
    title: 'Midnight Express',
    level: '08 · Timing',
    icon: 'TrainFront',
    color: '#ffdb98',
    objective: 'Send both toys through the station arch.',
    sign: 'BOARD BOTH TOYS · RIDE TO THE ARCH',
    tip: 'Watch the two cars disappear into the tunnel. Lead each car and release just above its open bed. Ride both toys to the far arch without holding the train.',
    skill: 'Intercept a moving train',
    success: 'All aboard!',
  },
  musicbox: {
    title: 'The Antique Music Box',
    level: '09 · Wrist',
    icon: 'KeyRound',
    color: '#ffdb98',
    objective: 'Wind the tilted key 45° and lift away.',
    sign: 'WIND THE KEY 45° · LIFT AWAY',
    tip: 'Look down the wrist camera to match the marked spindle. Tilt the jaws, grip the blade, turn in the positive yaw direction, then open and withdraw.',
    skill: 'Align a tilted spindle',
    success: 'Music restored!',
  },
  finale: {
    title: 'Santa’s Last Christmas',
    level: '10 · Finale',
    icon: 'Trophy',
    color: '#ffdb98',
    objective: 'Balance the tree and wind the star 45°.',
    sign: 'BALANCE THE TREE · WIND THE STAR',
    tip: 'Weigh the ornaments, place one on the high branch tray and check the needle. Take the star from the railway. Fit the stem into the treetop and turn it 45° in positive yaw. Release and lift away.',
    skill: 'Combine balance, timing and insertion',
    success: 'Christmas saved!',
  },
  launch: {
    title: 'The Great Christmas Launch',
    level: '01 · Launch',
    icon: 'TrainFront',
    color: '#ffd996',
    objective: 'Launch Biscuit through the golden arch.',
    sign: 'PRESS THE STAR · LIFT IN THE GREEN',
    tip: 'Start over the big red star. Lower the fingers to wind the spring, then lift clear when the needle reaches green. Too little power rolls the sleigh back. Too much sends Biscuit into the snow. The sleigh resets for another try.',
    skill: 'Control launch power',
    success: 'Biscuit is home!',
  },
  chimes: {
    title: 'The Toyshop Chime Console',
    level: 'Practice · Touch',
    icon: 'BellRing',
    color: '#ffd996',
    objective: 'Tap all 3 chimes to light the workshop.',
    sign: 'TAP ALL 3 CHIMES · LIGHT THE WORKSHOP',
    tip: 'Close the fingers and aim over a brass key in Top view. Lower gently until the key sinks, then raise straight up. Light all three in any order. If you hear a clang, lift clear and try a softer touch.',
    skill: 'Control height and pressure',
    success: 'Workshop lit!',
  },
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
export const nextStage = (stage: Stage): Stage | undefined => {
  if (stage === 'chimes') return 'hook'
  if (stage === 'sleigh') return 'star'
  if (stages.includes(stage)) return stages[stages.indexOf(stage) + 1]
  return classic[classic.findIndex((x) => x === stage) + 1]
}
export function selectedStage(url: URL) {
  const value = url.searchParams.get('stage')
  // Unqualified links open the story. Existing layout and daily links are Robo Grab challenges.
  if (
    value === null &&
    !url.searchParams.has('layout') &&
    !url.searchParams.has('daily') &&
    !url.searchParams.has('rival')
  )
    return stages[0]
  return isStage(value) ? value : 'grab'
}
export function setStage(url: URL, stage: Stage) {
  if (stage === 'grab' && (url.searchParams.has('layout') || url.searchParams.has('daily')))
    url.searchParams.delete('stage')
  else url.searchParams.set('stage', stage)
  return url
}
