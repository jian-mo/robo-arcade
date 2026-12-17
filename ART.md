# Art and sound

Robo Grab takes place on Christmas Eve 2026. The SANTA 2027 decal identifies the prototype for the following year. The store, scene props and Mochi are original designs.

- The 3D shop, trimmed woodwork, fir branches, shelf train, warm lights, marked felt and prize opening are built in `src/render/holiday.ts`, `shop-window.ts`, `cabinet.ts` and `deck.ts`.
- `src/render/reindeer.ts`, `fleece.ts` and `textiles.ts` build Mochi's shape, eyes, scarf and fleece. Parts follow separate physics bodies. A portable visual pose can be exported with `npm run toy`.
- `src/assets/velboa.webp` is a generated ivory fleece texture. `src/assets/manhattan.webp` is a generated, deliberately defocused winter streetscape behind the window. Both came from image generation. Neither is a calibrated material scan or documentary photograph.
- `src/assets/levels.webp` and `public/robo-grab-2027.jpg` come from the rendered game. Use `npm run scene-previews` and `npm run card` after making an offline build. Rebuild the web app to ship changed images.
- Mochi is a baby reindeer with a cream face, chestnut hooves and a knitted scarf. Four-view concepts informed the proportions. The articulated plush and the other toys use original procedural 3D meshes. The level picker shows actual gameplay. Clean view removes decorative scenery and the fine surface pattern without changing a task.
- The shelf jukebox is an original Blender model. Rebuild the orthographic Cycles texture with `blender -b --factory-startup -P scripts/jukebox.py` and `ffmpeg -i .cache/jukebox.png -vf scale=448:560:flags=lanczos -c:v libwebp -quality 89 src/assets/jukebox.webp`. Append `-- beauty` to the Blender command to save an editable scene and product view instead. Blender is optional for building and playing the game.
- The two recordings and album covers (*After the Last Customer Leaves* and *December Window Seat*) were supplied by the project owner, generated with Gemini and are separate from the code license. Both stereo AAC streams are copied directly from the supplied videos.
- `src/core/sound.ts` and `src/ui/celebration.ts` generate the delivery chimes, ticket and fireworks. These effects need no microphone or audio download.
- `src/assets/panda.bin` and `panda.json` use the [Menagerie Panda](https://github.com/google-deepmind/mujoco_menagerie/tree/c78175e250ba36b0c131b8886bdce64eb77bb22a/franka_emika_panda). `scripts/pack-arm.py` compacts its meshes. The required model files ship with the repository. Repacking requires Python, NumPy, SciPy and the pinned upstream folder.

See [NOTICE](NOTICE) and [third-party notices](public/NOTICES.txt) for credits and licenses. Preserve these notices when sharing a build.
