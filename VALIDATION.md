# How to check a build

From a clean clone, run `npm ci --ignore-scripts`, `npx playwright install chromium` and `npm run verify`. Run `npm run stress` for the classic pickup and `npm run workshop -- 100` for stage-specific reachability. Set `RECHECK=1` to reconstruct every workshop recording in a fresh solver.

## What the checks cover

- Unit tests exercise input bounds, kinematics, release handling, score computation, compatibility, duplicate rejection, sharing, private owner keys and concurrent submissions.
- Browser tests play through the UI, check touch and keyboard paths, import runs, verify both rendering paths where supported and open the standalone build without a network. Service tests use a temporary memory store on loopback.
- A known-geometry script uses exact initial poses and rail timing to exercise each scene. It sends ordinary motion commands. It has no role in live control. The stage-specific bot recordings are a second replay regression set.
- `npm run budget` checks asset sizes, required licenses, dynamic JavaScript in the worker and accidental local paths. `npm run stage` rejects unexpected release paths.

## Ten-scene campaign

The December 17 campaign check ran `npm run workshop -- 100` with `RECHECK=1`. The fixed bell and 100 seeds per remaining scene produced 901 successful runs, each replayed in a fresh simulation. This checks reachability with known starting positions and timing. The controller does not inspect images. Repeated seeds can share geometry, especially in bowling. We have no measured Skydive results for these levels or the clean view.

## Six-scene baseline

On the initial release the fixture sweep completed one fixed bell and 100 layouts each for Robo Grab, Candy Crossing, Chimney Drop, Midnight Express and Santa's Sleigh. Each of the 501 command traces reproduced under verification. These checks establish that the selected layouts admit the scripted solutions. They do not measure perception or an agent's ability to find a solution.

A local WebGPU check ran a 5.23-second simulated delivery twice at four viewport sizes on a desktop GPU. The eight runs measured 126.8–142.2 animation frames per second. After scheduling changes, counted DOM mutations per frame fell from 3.59 to 2.57 across the eight runs. This small test uses a desktop browser with touch emulation, including for phone viewports. Device performance varies. The measurements exclude startup and do not represent the physics tick rate.

To repeat the frame check, create an offline build and run `npm run perf -- .cache/Robo-Grab.html local 2`. Compare on the same machine with similar background load and report the renderer and internal resolution. Check a real phone separately before claiming mobile frame rates.
