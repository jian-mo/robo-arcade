# Art and sound

Robo Grab is a fictional Christmas 2027 arcade cabinet. The store, scene props and Mochi are original designs.

- The 3D shop, trimmed woodwork, fir branches, shelf train, warm lights, marked felt and prize opening are built in `src/render/holiday.ts`, `shop-window.ts`, `cabinet.ts` and `deck.ts`.
- `src/render/reindeer.ts`, `fleece.ts` and `textiles.ts` build Mochi's shape, eyes, scarf and fleece. Parts follow separate physics bodies. A portable visual pose can be exported with `npm run toy`.
- `src/assets/velboa.webp` is a generated ivory fleece texture. `src/assets/manhattan.webp` is a generated, deliberately defocused winter streetscape behind the window. Both came from image generation. Neither is a calibrated material scan or documentary photograph.
- `src/assets/levels.webp` and `public/robo-grab-2027.jpg` come from the rendered game. Use `npm run scene-previews` and `npm run card` after making an offline build. Rebuild the web app to ship changed images.
- Mochi is a baby reindeer with a cream face, chestnut hooves and a knitted scarf. Four-view concepts informed the proportions. The articulated plush and the other toys use original procedural 3D meshes. The level picker shows actual gameplay. Clean view removes decorative scenery and the fine surface pattern without changing a task.
- `src/core/music.ts` synthesizes an original score with ten arrangements. “After Closing” uses synthesized piano strings, a plucked upright bass and brushed drums. A dedicated worker renders a single loop when a scene loads. Playback and export share the same PCM samples.
- `src/core/sound.ts` and `src/ui/celebration.ts` generate the delivery chimes, ticket and fireworks. The game needs no microphone or audio download.
- `src/assets/panda.bin` and `panda.json` use the [Menagerie Panda](https://github.com/google-deepmind/mujoco_menagerie/tree/c78175e250ba36b0c131b8886bdce64eb77bb22a/franka_emika_panda). `scripts/pack-arm.py` compacts its meshes. The required model files ship with the repository. Repacking requires Python, NumPy, SciPy and the pinned upstream folder.

See [NOTICE](NOTICE) and [third-party notices](public/NOTICES.txt) for credits and licenses. Preserve these notices when sharing a build.
