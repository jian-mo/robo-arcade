# Architecture

Robo Arcade uses a browser page, a dedicated physics worker and local content. A single TypeScript contract describes commands, observations and outcomes. The optional public leaderboard resimulates completed entries. Control stays on the player’s device.

```text
keyboard / pointer / program
           ↓
 input validation ──→ worker ──→ MuJoCo WASM ──→ scoring
                         ↑             ↓           ↓
      replay JSON ───────┘         snapshots    commands + result
                                       ↓           ↓
                               cameras + HUD   storage / download
                                       ↓
                              optional video encode
```

## Physics and control

- `src/physics/scene.ts` defines the deck, opening, glass, ledge and catch tray in metres. Rendering shares the slab dimensions. Decorative trim, room props, fur tips and ornaments are visual details.
- `src/core/protocol.ts` defines a cabinet coordinate frame in millimetres with positive X toward screen right, positive Y toward the back and Z above the deck. MuJoCo and the Three.js world use Z up. A pose translates between frames at a single boundary.
- `simulation.ts` owns each model and its data. The worker advances fixed 2 ms physics steps in groups of five. The controller samples every 10 ms. Late timers use bounded catch-up. The simulation can run more slowly than wall time under load. Pausing freezes simulation time.
- For a coordinate move, damped least-squares IK tries intermediate poses on scratch data before applying actuator references. A held jog updates velocity at control boundaries. A short directional tap completes a single step. Motion and contact can diverge from the target.
- `ui/hold.ts` combines active pointers and keys. Direction changes, release and stop become recorded commands. A heartbeat every 70 ms keeps a hold alive. A 300 ms timeout in the worker stops a stale jog. Blur, hidden tabs, canceled touches, a modal and text-input focus clear held input.
- The program parser accepts four bounded instructions and never evaluates JavaScript. It caps input at 2,048 characters and 32 commands. The worker validates commands again.
- The plush has a free body, articulated head, ears and tail, sliding spring cheeks and multiple contact shapes. MuJoCo determines contact, friction, loss of grip and release. The gripper has no attachment constraint or automatic target selection.

## Presentation

The view consumes read-only snapshots. `ui/timeline.ts` interpolates positions and quaternion components for display with an 18 ms buffer. The controller, contact measurements, command log and score never consume a rendered pose.

WebGPU runs a secondary, critically damped spring response on the fleece. Loads from the simulated finger pads drive local compression. WebGL 2 can render the same rigid poses and compliant joints without those visual dents. On capable desktop devices the perspective cameras also use depth-based contact shading and a restrained bloom pass. The close-up alone uses depth of field. A wrist inset uses a scissored region at the bottom right. It starts on for desktop and off on compact screens. An explicit choice survives orientation changes.

### Sound and deliveries

The browser samples joint and jaw velocity and normal force by body pair every 10 ms. An optional read-only collector sends the steps with each live or replay frame. A deterministic 48 kHz synthesizer renders the motor, gripper, rolling ball and material impacts for the speakers and video encoder. Server scoring never consumes the audio stream. Music starts off on every visit.

After a chute win, the return slide runs beneath the workbench. The camera stays put and the score appears immediately. This decoration starts after the final MuJoCo tick and never changes the recorded evidence. Small screens use a lower fiber count and skip the expensive post-processing passes.

The front camera keeps a stable projection and a stationary, softly lit window behind the fingers. High-contrast decoration stays outside the play area. The high-roughness felt has no planar reflection. Shadows, the faint grid, the contrasting chute rim, printed label and distance markings provide depth and orientation. Wide shows the train, fir garlands, shop millwork and street. Only the exterior street uses a background picture. The interior is modeled in 3D.

Each finger reports normal force. The sensor panel bins pad contacts into a 4 × 4 grid of newton values. A finger can touch something outside its pad. Torque displays are scaled to actuator limits. The point tool casts a ray from a visible pixel onto the arm, toy and play surfaces. A point can fill a form or add a proposed move. Issuing the command remains the player's decision.

## Win and recording

The simulated chute sensor checks the torso’s horizontal position against the actual opening. Its center must sit more than 40 mm below the deck and the head center must be below the rim. Each 10 ms sample checks for a contact above 0.03 N between any arm part and any plush part. A continuous half second inside, clear of the arm, wins. The jaw opening, earlier lift and motion at the bottom of the tray do not affect eligibility. The player sees guidance for a rim or held toy. The first free arrival starts the landing sound. The final win displays the score without changing cameras. A separate lift indicator records 100 ms of bilateral contact with the torso center more than 40 mm above the deck.

A run file has the rules version `arcade/1.1.0`, layout, tick-stamped executed commands, total ticks, status, score and elapsed milliseconds. `src/physics/verify.ts` parses the bounded file, creates a fresh simulation, replays the commands at their recorded ticks and rejects a mismatched score or outcome. Changing contacts, controller timing or score semantics requires a new compatible replay version. Replays sample physics at 25 Hz plus the final tick and render interpolated poses.

The v1.0.0 reader preserves the old scoring implementation. A previously unsuccessful take that physically crossed the gate can earn a corrected v1.1.0 copy after the complete old run passes verification. It stops at the first new win tick. The old file and existing wins remain intact. Elapsed wall time is retained as untrusted historical metadata.

The free camera bounds the orbit, height and target within the cabinet scene. Dragging suppresses pointer measurement. It keeps a separate pose across preset changes. Export freezes the chosen composition. Daily challenges use the UTC day and a deterministic public layout number. A link can select a seed but cannot trigger a motion or submit a score.

Video exports use the chosen camera. WebCodecs uses explicit frame timestamps, bounded audio blocks and encoder backpressure. A secondary canvas handles the overlay and the MediaRecorder fallback. Live and exported effects share the same deterministic sound synthesis. The final frame holds for the short reward chord without adding simulated time. Switching to another run or scrubbing stops the previous effects.

## Scenes and competition

New runs use `arcade/1.3.0` and always identify the stage. Earlier versions retain the closed glass cabinet and their original tool limits during verification. The shop adds two fingertip pressure switches on the side shelves. Contacts are debounced in simulation time. Replays animate the switches without changing the listener’s record selection. Departures down the miniature street are post-score visuals. They do not alter the physical outcome. The URL, simulation, replay file and score store all carry the scene. Changing the stage on a recording invalidates its result. The fixture dimensions in `src/physics/workshop.ts` are shared with the renderer. A spring button needs sustained finger contact and release. A motor drives the train on a slide joint. Its scoring volume follows the simulated car. Clockwork Launch (`wind`) measures a sprung hinge on an inclined dial. Both pads must load the handle at rest with the wrist aligned for 50 ms. A grip can bridge up to 100 ms of intermittent contact as the key turns. The latch requires both pads loaded at 30° or more. Open the jaws at least 50 mm and clear the handle by 38 mm for half a second. Archived two-package runs retain their separate `sleigh` identifier and cannot earn credit in the new scene. A staged challenge link can start a fresh game. It cannot trigger an action.

The worker runs the same `Simulation` code used by offline judging and the Vercel function. The server validates a bounded command log and verifies the terminal outcome before ranking it. The server derives public metrics, omits wall-clock claims and returns a digest-based challenge identifier. A private, compressed snapshot stores up to 20 runs per pilot category for each scene and layout. Conditional writes retry on a changed version to avoid losing simultaneous entries. Requests are rate limited per instance. There is no authenticated identity or global traffic guarantee.

The four additional scenes use `src/physics/missions.ts`. The search scene adds eleven movable decoys. The bowling rule counts tilted pins and flags a foul if the gripper contacts a pin or pushes the ball beyond the line. The railway checks position, height, tilt and forward orientation for each numbered car. The finale requires the star collar to stay seated for 250 ms before a spring press. A displaced star resets the latch. Lift clear and allow the spring to return for the final check.

The campaign endpoint reads retained scores across all ten stages for one layout, with a 60-second in-memory cache per function instance and invalidation on local changes. It exposes totals and the leading Human or AI name, score and side per scene. Browser storage keeps the cosmetic achievements. Presentation preferences, music, leader tags and achievements have no effect on simulation or verification. The antlers and knit are decorative. The reindeer retains the articulated collision proxies of the original plush to support older replays.

## Packaging

The relative-path static build loads all resources from its origin. The offline entry inlines a worker and assets. The pinned MuJoCo loader has two dynamic JavaScript invokers replaced with static closures during bundling. A checksum guards the exact upstream file. A dependency change calls for reviewing the loader and rerunning the tests. The native WebAssembly binary remains unchanged. `scripts/budget.mjs` checks package sizes, required notices, asset presence and local path leakage. The CI workflow runs the tests and retains release artifacts without publishing them.
