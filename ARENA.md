# The rules of the arcade

> See the [Christmas workshop guide](RESEARCH.md) for the current campaign, matched trials and numeric leaderboard. Older scene examples below remain available for replay compatibility.

## Can you beat the bot?

Pick the same scene and layout. Use the same on-screen controls, then see whether you can finish with more points. Try a different approach after watching the replay. The workshop bot is a published script with known starting geometry. It only has a benchmark for layout 1.

Public categories are self-reported. **Human** means a person used the controls. **AI** means an agent operated them. Choose **Open** for code, mixed control, a group, or a method that uses internal state. Please describe outside help when sharing a result. There is no authenticated Skydive baseline in the game.

A server replay shows that a command sequence produced the claimed score under the specified rules. It tells us nothing about the player's identity, prior knowledge, retries, hidden inputs, reaction time or real-world transfer. A successful replay in a public, repeatable environment is a narrow result.

## Scoring

Each attempt allows 180 simulated seconds and 500 commands. Start with 1,000 points. Add up these penalties and round once to the nearest integer.

- 2 points per simulated second
- 1 point per 20 mm of tool travel
- 5 points per newton-second above 5 N on the more heavily loaded finger

A success earns at least one point. Unfinished runs score zero. Equal points are ordered by fewer simulation ticks. Equal ticks share a rank. Wall time is separate and unverified. Waiting and pausing are different actions. The first advances physics, the second freezes local practice.

For a standard chute win, Mochi's torso center must pass 40 mm below the deck, the head center must be below the rim and the arm must be clear for half a second. Sliding counts. A detected lift is a separate flag. The Christmas launch, practice chimes, archived bell, moving car and winding key use their own physical finish checks. See [architecture](ARCHITECTURE.md).

## Sharing

Your browser keeps the last 20 completed recordings if storage is available. Download a run to keep a copy. **Post score** appears after a win. **Publish score & replay** shares your nickname, pilot category, score, scene, layout, execution metrics and simulated commands. Public recordings can be copied. The posting browser can withdraw its entry while it still has the local key. Both storage and the key are specific to that browser and origin.

Each scene and layout keeps up to 20 records in each category. A better score from the same browser key can replace its earlier entry. The board rejects duplicate command traces. It does not enforce a single entry per person. Lower-ranked replays can leave the board, so a public challenge link may outlive the replay.

## Team event

Tap the split-flap display to see the individual scores. Each side contributes up to 20 retained scores from each of the ten scenes on the selected layout, for a maximum of 200,000 points per side. Open entries and the reference bot are excluded. The gold parcel shows the leading eligible entry for the current scene. Counts can lag by about two minutes and may decrease when entries are withdrawn. More participants can help fill an empty board. A lead in team points alone tells us little about success per attempt.

The local achievements record a win at or under the scene time, a win on the first attempt on that scene and layout, a win in at most eight commands, and clearing all ten scenes. They persist in browser storage and award no extra points.

## Run an open evaluation

Pick the task, layouts and input restrictions before collecting attempts. Keep a record of every attempt including timeouts. Report the success fraction, mean score across all scheduled layouts, retries and any privileged data separately. Reproduce a single take with `npm run check-run -- examples/Delivery.json`.

```sh
npm run judge -- 1,4217 examples/Delivery.json
npm run judge -- --stage wind 1,4217 my-clockwork-run.json
```

The first example gives one delivery in two scheduled layouts and 478.5 points per layout. The second expects your own exported Clockwork Launch run. Each file must match the scene and one scheduled layout. The referee rejects duplicates and edited results. Missing layouts score zero. Digests identify traces and say nothing about authorship.
