# Robo Arcade experiments

> See the [Christmas workshop guide](RESEARCH.md) for the current campaign, matched trials and numeric leaderboard. Older scene examples below remain available for replay compatibility.

Run from the repository root with Node 22.12 or later after `npm ci`. No cloud account, GPU or hardware is required for simulation. The API runs trusted code on your machine. Use the browser’s limited motion language for untrusted input.

## Measure adaptation

```sh
npm run lab -- 100
```

This runs two launch policies on 100 identical layouts each, starting at tick zero. Every result is verified in a new MuJoCo instance. The fixed policy moves down to 68 mm and raises the hand. The other reads the numeric gauge limits and aims near the center of the green band. Layout 1 uses nominal physics. Layouts 2 and up vary the mechanism deterministically.

The numeric test measures control with a known gauge. It does not evaluate image understanding, robot hardware, unseen tasks or an independent Skydive agent. Public seeds are reproducible and can be memorized. For research, freeze the policies before drawing an independent evaluation schedule. Report full attempts, including misses. The CLI writes individual results and aggregate counts as JSON when run with `npm run --silent lab -- 100`.

## Write a local policy

Save this example as `experiment.ts` in the repository root and run `npx tsx experiment.ts`.

```ts
import { createLab } from './src/lab.ts'

const lab = await createLab()
const result = await lab.run('launch', 1, trial => {
  const gauge = trial.read().gauge!
  const z = Math.round(110 - 500 * (gauge.band[0] + gauge.band[1]))
  trial.act('MOVE -65 20 ' + z + '\nMOVE -65 20 163\nWAIT 4600')
})
console.log(result.status, result.score)

const retry = lab.practice(JSON.stringify(result.evidence))
const attempt = await retry(340, trial => {
  trial.act('MOVE -65 20 175\nWAIT 4900')
})
console.log(attempt.status)
```

- `lab.run(stage, seed, policy)` starts a fresh scored world and returns the verified command record. No data is posted.
- `lab.compare(stage, seeds, policies)` runs named callbacks on each layout. The callback owns its state. Reinitialize it between trials when evaluating a frozen policy. Invalid commands throw and stop the study.
- `trial.read()` returns detached sensor readings, including tool position and jaw gap in mm, force in N and spring travel in metres. Object transforms and hidden mass parameters stay outside the API.
- `trial.act(commandOrProgram)` completes each requested motion. `trial.step(ticks, command?)` advances by an integer multiple of five ticks, including during a held drive. The simulator runs at 500 Hz. A 100-tick step corresponds to 200 ms. The controller clock stops between calls.
- `lab.practice(rawReplay)` verifies a run once and returns a retry function. Each retry reconstructs the prefix. At tick 340 the new driver takes over at 0.68 seconds, before applying any recorded input at that tick. The returned metrics omit submission evidence. Late cuts cost more because the prefix is simulated again.

## Export a path-traced film

The in-game **Cinematic film** button uses the browser renderer. For a separate offline pass, use Playwright Chromium, Blender 5.2 and FFmpeg. On Windows set `$env:SYSTEM_CHROME='1'` in PowerShell to use installed Chrome. Replace `RUN.json` with a downloaded recording and `FOLDER` with the new export directory printed by the first command.

```sh
npm run studio -- RUN.json
blender -b --factory-startup --python-exit-code 1 --python scripts/cycles.py -- FOLDER --gpu --width 1280 --samples 8
npm run finish-film -- FOLDER
```

Add `--frame 64` to the Blender command to preview just frame 64 of a sufficiently long clip. Omit `--gpu` for CPU rendering. Each export contains an animated GLB, camera shots and 48 kHz game effects. The last command encodes the PNG sequence and the sound into `replay.mp4` and refuses to overwrite an existing movie.

Use short clips first. Full frame sequences and mesh animation can use substantial disk space and memory. Offline shots share the game’s transforms and camera direction. Cycles uses its own lighting and lens. Material animations, dynamic text and the GPU-only fur shader do not transfer fully through glTF. The browser film is the reference for changing signs and lights. The original JSON is the scoring record.
