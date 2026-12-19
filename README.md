# Robo Arcade

**Who gets the sleigh keys?** Santa’s retiring and plans to hire Robo-Santa. Mochi the reindeer has convinced him to hold one last contest. Humans and AI face the same ten challenges with the same robot arm. Anyone can play with a keyboard, a mouse or a phone. The robot, contacts, scoring and instant replay run in the browser.

**Christmas workshop** · [Research and replay guide](RESEARCH.md) · [Public arcade](https://robo-grab.vercel.app/)

[Start the campaign](https://robo-grab.vercel.app/?stage=launch&layout=1) or choose **Scenes → Archive** for the previous ten scenes and the earlier version of level nine. The [archive index](ARCHIVE.md) lists permanent level IDs and source snapshots. The old `?layout=1` link still opens classic Robo Grab.

![Santa’s workshop, from the Christmas launch to Santa’s Last Christmas](src/assets/levels.webp)

## Practice and film

Open **My runs**, watch a replay, scrub to an interesting moment and choose **Practice from here**. **Retry** repeats the same handover. **Back to replay** restores the original run. Practice stays unranked.

**Save video** uses your camera. **Cinematic film** follows the action in widescreen. The [local experiment guide](LAB.md) covers matched-layout experiments, the headless API and an optional Blender Cycles workflow.

## Your first minute

**The Last Bench of 2026** follows Santa’s last shift at the toy shop. Watch the workshop fill in as you clear each scene. Press Enter at the score to continue.

Start with **The Great Christmas Launch**. Hold **F** to press the red star, release it in the green band and hold **R** to lift the fingers clear. A short launch rolls back and a hard launch lands in the snow. Both let you try again. A clean launch rings the bells and brings Biscuit home on the train. The first motion starts both the clock and the recording. Try the next scene or choose any game from the map.

For a separate practice challenge, select **Scenes → The Toyshop Chime Console**. Its scores stay separate from the ten campaign scenes.

Choose a scene on the map or open `?stage=ID&layout=1` with the ID below.

| Scene | Goal | ID |
| --- | --- | --- |
| 1. The Great Christmas Launch | Catch Biscuit’s sleigh under the golden arch. | `launch` |
| 2. Mallow’s Rescue | Bring the white bunny to the red cushion. | `hook` |
| 3. Where’s Mochi? | Deliver the reindeer to the gold tray. | `baskets` |
| 4. Penguin Curling | Slide the penguin onto the bullseye. | `curling` |
| 5. Snowball Slingshot | Collapse the fort with the snowball. | `slingshot` |
| 6. Snowball’s Seesaw | Balance the bear with the gifts. | `balance` |
| 7. The Broken Bridge | Send the sleigh across the gap. | `bridge` |
| 8. Midnight Express | Send both toys through the station arch. | `midnight` |
| 9. The Antique Music Box | Wind the tilted key 45° and lift away. | `musicbox` |
| 10. Santa’s Last Christmas | Balance the tree and wind the star 45°. | `finale` |

- **Tool** — WASD moves across the table. R and F raise and lower. Arrow keys turn and pitch the wrist. Q/E also turn, I/K pitch and J/L roll. O opens the fingers and P closes them by 5 mm per tap. Hold for continuous motion. At the score, press Enter to continue or R to retry. Tap **Shift** to cycle slow, normal and fast while moving. Tool steps are 5, 20 and 50 mm. Joint steps are 1°, 3° and 10°. Shift-drag still pans the free camera. Escape stops motion.
- **View** — drag to orbit in Free. Shift-drag to pan, scroll to zoom or pinch on a phone. Switch to Top for alignment or Wrist to check clearance. Click a surface to measure the visible point.
- **Joints** — Q W E R T Y U decrease joints 1–7. A S D F G H J increase them.
- **Program** — write up to 32 lines using `MOVE`, `GRIP`, `JOINT` and `WAIT`. Open **How to play** for units, bounds, examples and instructions for computer-use agents.
- **Replay** — choose **My runs** to watch, change camera, download a JSON recording or save a video where supported. The last 20 takes stay on this device when browser storage is available.

Choose **Human** or **Robot** to set your suggested scoring category. Robot is for an AI operating the same controls. The lower-right wrist camera can be moved or hidden with **Inset**. Music starts off. Open **Jukebox** and pick *After the Last Customer Leaves* or *December Window Seat*. Only the selected recording loads during online play. The standalone HTML includes both recordings. Pause music to keep just game sounds in play, replays and new video exports. The sound button mutes both music and effects. Choose **Scenes → Clean view** to take away the shop backdrop and felt patterns. Compare `?stage=baskets&layout=1&clean=0` and `?stage=baskets&layout=1&clean=1` for the same layout.

## A fair challenge

Tap the team score display to watch another run or try the same layout. The workshop bot is a fixed, published program for layout 1. The built-in reference makes no claim to be Skydive or any other AI. A winning run can stay private. Select **Post score** to share a nickname, pilot category, score and replay.

Each public score must survive a fresh MuJoCo simulation. Human, AI and Open are self-declared. The referee can validate motions and outcomes. It cannot prove who drove the robot or which information they used. Read the [rules and limitations](ARENA.md) before comparing players or agents.

The team display totals the best 20 retained scores per side, per scene, across the current layout. Open runs appear on individual boards only. The leader of each scene gets a name tag on the gold gift in the shop. Achievements for time, first attempts, short solutions and all ten clears live in this browser.

## Design the next game

Use the **Scenes** menu in the game to suggest a challenge, browse proposals or visit this repository. Changes go through a playtest and code review before they reach the shared game.

[Pitch a scene](https://github.com/jian-mo/robo-arcade/issues/new?template=scene.yml) · [Vote with 👍](https://github.com/jian-mo/robo-arcade/issues?q=is%3Aissue%20is%3Aopen%20label%3Ascene%20sort%3Areactions-%2B1-desc) · [Share a playtest](https://github.com/jian-mo/robo-arcade/issues/new?template=playtest.yml) · [Report a physics problem](https://github.com/jian-mo/robo-arcade/issues/new?template=physics.yml)

A sketch, a goal and one funny way it could go wrong are enough. The [contributor guide](CONTRIBUTING.md) covers playtesting, scene design, review and release.

## Run your own arcade

Use Node 22.12 or newer and npm. Assets, physics and fonts are bundled locally. No account, cloud GPU or secret is required to play.

```sh
git clone https://github.com/jian-mo/robo-arcade.git
cd robo-arcade
npm ci --ignore-scripts
npm run dev
```

Open the loopback URL printed by Vite. The local development board uses memory and clears when the process ends.

| Command | Result |
| --- | --- |
| `npm run build:static` | Practice version for any static HTTPS host, with the public board disabled. Upload the contents of `dist/`. |
| `npm run offline` | A single file, `.cache/Robo-Grab.html`, that opens without a server. |
| `npm run build` | Type checks, notices and a web client for a same-origin leaderboard. |
| `npm run preview` | Preview the most recent build on loopback. |
| `npm run check-run -- examples/Delivery.json` | Resimulate a saved run and verify the outcome. |
| `npm run judge -- 1,4217 examples/Delivery.json` | Evaluate a fixed schedule, counting the missing layout as zero. |
| `npm run stress` | Exercise the classic grasp on 100 known layouts. |
| `npm run workshop -- 1` | Check all ten reference solutions. More layouts test fixed-command sensitivity. |
| `npm run verify` | Formatting, unit tests, builds, size budgets and browser tests. |

Install Chromium with `npx playwright install chromium` before browser tests. Set `SYSTEM_CHROME=1` for installed Chrome and `REQUIRE_WEBGPU=1` to require hardware WebGPU in the graphics test. Force WebGL 2 with `?renderer=webgl`. Touch layouts also work in portrait. A landscape screen gives the arm more room.

Serve WebAssembly as `application/wasm` and keep relative paths intact. Static hosting supports subdirectories. See [architecture](ARCHITECTURE.md), [validation](VALIDATION.md), [art and asset sources](ART.md) and [security](SECURITY.md).

## License

Original project code is licensed under [Apache-2.0](LICENSE). Third-party models, fonts, icons and libraries retain their own licenses. Keep the [notices](public/NOTICES.txt) with the game. See [NOTICE](NOTICE) for attribution and modifications.
