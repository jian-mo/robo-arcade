# Christmas scene archive

Open **Scenes → Archive** for the previous ten-scene campaign. The bonus button below the grid opens the original packing challenge. Switch back with **Campaign**. Each collection remembers its own clears on this device. Only the current campaign counts toward the team race. A scene’s individual board and layout 1 bot stay with its ID.

![The previous ten scenes](src/assets/classic.webp)

| Position | Play layout 1 | Permanent scene ID |
| --- | --- | --- |
| 1 | [First Bell](https://robo-grab.vercel.app/?stage=bell&layout=1) | `bell` |
| 2 | [Robo Grab](https://robo-grab.vercel.app/?stage=grab&layout=1) | `grab` |
| 3 | [Candy Crossing](https://robo-grab.vercel.app/?stage=crossing&layout=1) | `crossing` |
| 4 | [Lost in the Pile](https://robo-grab.vercel.app/?stage=search&layout=1) | `search` |
| 5 | [Chimney Drop](https://robo-grab.vercel.app/?stage=chimney&layout=1) | `chimney` |
| 6 | [Snowball Alley](https://robo-grab.vercel.app/?stage=bowling&layout=1) | `bowling` |
| 7 | [The Polar Railway](https://robo-grab.vercel.app/?stage=train&layout=1) | `train` |
| 8 | [Midnight Express](https://robo-grab.vercel.app/?stage=express&layout=1) | `express` |
| 9 | [Clockwork Launch](https://robo-grab.vercel.app/?stage=wind&layout=1) | `wind` |
| 10 | [The North Star](https://robo-grab.vercel.app/?stage=star&layout=1) | `star` |
| Earlier 9 | [Santa’s Sleigh](https://robo-grab.vercel.app/?stage=sleigh&layout=1) | `sleigh` |

[The Toyshop Chime Console](https://robo-grab.vercel.app/?stage=chimes&layout=1) remains available under the current campaign as a practice scene.

## Recover a previous build

- [Classic collection with Clockwork Launch](https://github.com/jian-mo/robo-arcade/tree/76ee0bab9f8028ef403723e1fb10b5ab831140b0) · tag `archive/classic-2026`
- [Earlier collection with Santa’s Sleigh](https://github.com/jian-mo/robo-arcade/tree/95a37aec5d2a3f4d84b553d326ea37d19b25c44b) · tag `archive/sleigh-2026`

The live archive runs on the current engine. For the original assets, controls, contact model and bot recordings, extract a snapshot into a separate directory. For example, from the repository root in PowerShell, choose an unused destination.

```powershell
git fetch origin --tags
git archive --format=zip --output=classic.zip archive/classic-2026
Expand-Archive -LiteralPath classic.zip -DestinationPath ./classic-copy
Set-Location ./classic-copy
npm ci --ignore-scripts
npm run offline
```

Open `.cache/Robo-Grab.html` in a browser. To recover one winning recording, find its scene ID in the snapshot’s `examples/workshop.json`. Player-specific replays and live scores are stored separately from Git.

## When retiring a scene

Tag the last release that had it, retain its scene ID, physics rules, preview and winning replay, and move it to the archive selection in `src/core/stages.ts` and `src/ui/scenes.ts`. A new task needs its own ID. Keep existing links pointed at their original tasks. Before publishing, run the stage tests and the browser archive replay check in `e2e/workshop.spec.ts`.
