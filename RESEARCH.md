# Robo Arcade • The Christmas workshop

Santa has one last shift. Can you rescue the toys, get the train through the station and ring the midnight bell with the same seven-joint arm?

## Play and reproduce

Open the standalone HTML in a current desktop browser. It includes the music and physics engine, and saves runs locally where storage is available. Public score posting requires a hosted referee. For development, use Node 22.12 or newer from the project root.

```sh
npm ci
npm run dev
```

Open the printed address with `?stage=launch&layout=1`. Choose a pilot, press F to compress the launcher and R to lift in the green band. The first motion starts recording. **Scenes** goes directly to any challenge. Use **My runs** to replay or practice a difficult moment. A public human or robot label is self-declared. It says nothing about the provenance of the controller.

```sh
npm run workshop -- 1
npm test
npm run build
npm run offline
npm run budget
npm run test:e2e
```

The offline artifact is `.cache/Robo-Grab.html`. Install Playwright Chromium for browser tests, or set `SYSTEM_CHROME=1` with local Chrome. The ten layout-1 recordings live in `examples/workshop.json`. The workshop check verifies solvability of these fixtures. Repeating fixed motions on unfamiliar layouts can and should fail.

## What each scene tests

| Scene | First thing to try | Why the result matters |
| --- | --- | --- |
| The Great Christmas Launch | Read the green band and release the spring | The sleigh has to stop in the catch, with enough energy to reach it. |
| Mallow’s Rescue | Pull the crook to bring the bunny out from under glass | The roof blocks a direct lift. The bunny must rest on the cushion. |
| Where’s Mochi? | Raise the covers and look through the slats | Identify the reindeer among other toys and deliver it to the gold tray. |
| Penguin Curling | Try the practice stone, then sweep the penguin across the ice | The glass keeps the gripper out of the scoring zone. |
| Snowball Slingshot | Aim at a supporting leg, tension the spring and let go | The ball has to bring the fort down. |
| Snowball’s Seesaw | Weigh similar-looking parcels using the arm load | Adjust leverage until the loaded beam settles. |
| The Broken Bridge | Seat one loose timber on both banks, then release the sleigh | An unsupported sleigh falls through the gap. |
| Midnight Express | Lead each open car just before releasing a toy | Both passengers must travel through the arch on the shuttling train. |
| The Antique Music Box | Match the tilt, pinch the key, turn it 45° and open | A wrist rotation in empty space cannot wind the spindle. |
| Santa’s Last Christmas | Balance the tree, take the moving star, seat and wind it, then lift away | The rotating branch must physically strike the bell after release. |

The current campaign uses `arcade/2.3.0` for Launch and `arcade/3.0.0` for the nine new mechanisms. Earlier scene IDs remain available for archived runs. Cleared scenes add workshop decorations. Clean view reduces visual distractions without changing the trial physics.

## How the bench works

- `src/physics/kit.ts` converts millimetres, grams and degrees into MuJoCo model units. Its 12 finishes cover wood, glass, metal, snow, ice, textiles and rubber. Contact and friction coefficients are simulation choices awaiting measurement.
- `village.ts`, `crossing.ts` and `clockshop.ts` build the mechanisms. The 500 Hz worker advances contacts, motors and task conditions. The renderer in `src/render/fixtures.ts` follows the body poses and instrument readings. New plush toys use compound shapes and compliant contacts. Individual fibres and stuffing are visual approximations. The rail and winding mechanisms use guided joints and motor forces.
- Motion logs record commands with simulation ticks. The verifier creates a fresh simulation with matching rules and world parameters. Compare deterministic outcomes on the same build. Do not assume arbitrary future engine versions or CPUs will be bit-identical.

## Run a matched experiment

Use trusted, self-contained JavaScript agents only. A Node worker has access to the host. An empty environment and a decision timeout do **not** sandbox an untrusted submission. Keep the private folder, schedule, source copies and raw traces outside public hosting.

```sh
node_modules/.bin/tsx scripts/sample-agents.ts
npm run research -- 2 .cache/fixed.mjs .cache/dial.mjs
npm run research -- 50 .cache/fixed.mjs .cache/dial.mjs
```

The first research command runs a pilot. The second schedules 50 pairs × 5 conditions × 10 scenes, or 2,500 trials per policy. Each invocation generates a fresh secret unless the organizer supplies the same private `ARENA_PRIVATE_KEY` of at least 32 characters. Use the same key, pair count and build for matched comparisons. Save the printed schedule commitment and policy hashes before judging results. These hashes identify inputs and do not authenticate people. The runner saves `report.json` and a portable `standings.html` in a fresh `.cache/private-*` directory.

| Condition | What changes within a pair |
| --- | --- |
| standard | Generated reference layout and physics, excluding fixture 1 |
| novel | Alternate layout with the original dynamics |
| hidden | Original layout with a new physical parameter draw |
| disturbed | Original world with an 80 ms horizontal wrist pulse of up to 11 N starting 0.40–1.04 seconds after motion begins |
| transfer | Alternate layout and physics, 83% servo gain and extra joint damping on the same simulated Panda |

The variants use the same task families. A short episode can end before the wrist pulse. Use paired retention to see which standard wins survive a change. Total win rate alone can hide swaps between successes and failures. No hardware, camera perception or unseen robot embodiment is tested by this numeric suite.

## Agent contract

See `src/agent.ts`, `src/lab.ts` and `src/core/protocol.ts`. A policy exports a default function from a self-contained .mjs file. Each trial starts a new worker. The inputs include objective, stage, task messages, simulated tick, tool pose, joints, gripper, contact count, force, fingertip pads, torque and available dial readings. There are no image frames, object poses, condition labels or seeds in the observation. Keep screen-operated agents on the separate browser track.

```js
// A small interface check. Send one jaw motion, wait until 200 ms, then end.
export default function decide(frame) {
  if (frame.tick === 0) return { command: { op: 'grip', mm: 55 }, ticks: 100 }
  return null
}
```

Return `{command}` for a complete motion, `{command, ticks: 100}` for a 5 Hz decision interval, or `{ticks: 100}` to advance after starting. Continuous drive requires ticks. Use multiples of 5 from 5 through 90,000. Return null to end. Each decision has a five-second wall-clock limit. Each episode allows 180 simulated seconds and 500 commands. Wall time is recorded separately.

Set `OBSERVATIONS` to `sensors` (default), `no-touch`, `no-dial` or `memoryless`. The first restriction removes force, contact, torque, pads and the rescue load needle. The second removes gauge and needle fields. The last starts a fresh worker for each decision and clears the message field. Remaining task text and physical state can still provide indirect clues.

The board orders policies by mean success across scenes, then best partial progress averaged over trials, then mean points. Progress uses task-specific heuristics. Failed, invalid and empty runs remain in the denominator. Every nonempty, nonfault trace is re-simulated with the paired world. A replay count measures consistency, not success. Use the JSON for per-condition retention and per-scene success.

## Local validation • December 18, 2026

- All ten fixture runs won in the browser and were replayed. The scripts use the same motion vocabulary as players.
- On a private pilot with two pairs per scene, the fixed script and the gauge-adjusted script each won 37/100. All 200 traces replayed, with zero invalid trials. Each got 10/10 on Launch and 0/10 on the music box and finale. The scripts differ only on Launch. No effect can be inferred from this small, tied pilot.
- A separate, repeatable Launch check across 60 public layouts gave 45/60 for the fixed press and 60/60 for the gauge-based press. Run `node_modules/.bin/tsx scripts/lab.ts 60`. This tests reading the numeric band, without a vision model.
- The larger 2,500-trial schedule is implemented. These results cover the pilot and Launch check only. They establish no claim of general intelligence, human parity, physical realism on hardware or performance by Skydive.
