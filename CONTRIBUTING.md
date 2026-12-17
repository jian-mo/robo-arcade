# Make a game for Robo Arcade

## I have an idea

1. [Check the scene board](https://github.com/jian-mo/robo-arcade/issues?q=is%3Aissue%20is%3Aopen%20label%3Ascene%20sort%3Areactions-%2B1-desc). Give a thumbs up to challenges you would play.
2. [Pitch a new scene](https://github.com/jian-mo/robo-arcade/issues/new?template=scene.yml). What is on the table? What does the player do? How can a referee tell they succeeded? A drawing is welcome.
3. Suggest a clever shortcut. A physical shortcut can be fun. A score awarded to a toy still stuck in the gripper is a bug.

Reactions help the maintainer choose what to prototype. A proposal needs a readable goal, a feasible motion, an interesting failure and an objective finish. A popular issue alone cannot change the live game.

## I can playtest

Try a scene without hints, then give it a second try on a different layout. Compare Front and Top, switch to a small screen or use the keyboard alone. [Tell us where you got stuck](https://github.com/jian-mo/robo-arcade/issues/new?template=playtest.yml). For a [physics issue](https://github.com/jian-mo/robo-arcade/issues/new?template=physics.yml), include the scene, layout, expected result and a public replay link or a small reproduction.

Leave out personal details. Read the JSON before sharing a recording. Never paste environment variables, browser storage, keys, raw traffic captures or a desktop recording with other windows. Use [private reporting](SECURITY.md) for security issues.

## I want to contribute code

Fork the repository, create a branch and run the [local setup](README.md#run-your-own-arcade). A pull request should explain one change in player terms and link the proposal. Keep the same actuators, observation tools and scoring inputs for every player. Give the player enough information to recover from a mistake. Avoid controls that move a target into place, teleport an object or silently finish a task.

| Work | Start here |
| --- | --- |
| Scene name, objective, prompt and order | `src/core/stages.ts`, `src/ui/scenes.ts`, `src/ui/guide.ts` |
| Collision geometry and moving fixtures | `src/physics/scene.ts`, `src/physics/workshop.ts` |
| Goal sensing and replay rules | `src/physics/simulation.ts`, `src/physics/verify.ts`, `src/core/evidence.ts` |
| Cabinet art and stage props | `src/render/deck.ts`, `src/render/workshop.ts`, `src/core/sign.ts` |
| Replayable reference trajectory | `examples/workshop.json`, `tests/stages.test.ts` |
| Public ranking and server verification | `server/`, `tests/leaderboard.test.ts` |

Document your assets and permissions. Original code contributions use the project's Apache-2.0 license. Keep credentials and personal files out of your branch.

### Review checklist

- Include a reproducible win, a near miss and a no-input or empty-wait case. The reference bot is a regression fixture with known geometry.
- Preserve old replays when changing physics or add a separate scene and rules version. Verify the final frame after a release with the arm clear.
- Test a keyboard or touch path as well as a short program. For visual changes, share a cropped game screenshot with the arm, target and instructions visible.
- Run `npm run verify`, `npm run stress` and any new targeted tests. Regenerate preview art with `npm run offline` followed by `npm run scene-previews` if the scene appearance changes. Build again to include it.

### From branch to game

GitHub Actions runs the simulator tests on pull requests with read-only repository access. After checks pass, the **practice-game** artifact contains a static build and an offline HTML file. Only open builds whose changes you trust. For external contributions a maintainer may need to start the checks. Production storage is separate from contributor builds.

The maintainer reviews gameplay, physics, assets and compatibility before merging to `main`. Vercel builds the published game from that branch. Report regressions with the layout and a replay so a fix can include a test.
