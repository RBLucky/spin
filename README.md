# SPIN — Big noise. Small change.

A South African car-spinning browser prototype built with TypeScript, Three.js and Vite. Choose an authored E30, E36, BMW 2002 Turbo Special, E34 or Pandem E30, choose The Yard or the MadBull-sponsored Bill$ N Smoke showground and win the crowd through slides, reversible stunts and a friend dance-circle challenge.

See the [AAA quality review and development roadmap](docs/AAA-ROADMAP.md) for the gameplay benchmarks, screenshots, proposed milestones and progress checklist.

## Run locally

Requires Node 22.13+ (Node 24 recommended).

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

Open the Vite URL, normally http://127.0.0.1:5173. `dist/` is a static site; no backend or account is required. Models, textures, Meshopt decoder, sounds and VT323 font are local. [Asset credits](public/assets/ATTRIBUTION.md) distinguish recorded licences from unresolved source terms. [Preparation pipeline](docs/ASSET-PIPELINE.md) documents rebuilding.

## Locations and story direction

Use **WHERE WE SPIN** in the main menu to switch venues before a run:

- **The Yard:** “Big noise. Small change.” The independent neighbourhood venue. Advice comes standard.
- **Bill$ N Smoke:** “Big show. Small print.” MadBull’s flagship showground. Four shared-feed screens display crowd score and multiplier above the hospitality decks and grandstands. Inside the ring, two camera operators and two flag marshals work from protected tyre bays and duck as the car approaches. The angry calf with its golden pacifier and the racing stripes are painted under the rubber layer. The 12,868 m² asphalt footprint retains the centre circle and both cross-arena passages. The minimap includes the staff bays.

Both venues support every car, session, crew routine and COOKED consequence. Switching resets the car and actors, retains paint and uses a separate rubber-mark texture; restarting or returning to the menu keeps the selected location. Bill$ N Smoke is constructed once on first selection and cached. Spectators and security relocate behind its perimeter; the Yard's scanned props and colliders stay with the Yard. Tyre walls stream detailed scans near the camera and use matching low-detail stacks at distance.

**Money is the eventual story's central theme. MadBull** sells baby food but controls attention and opportunity through galaxy-class marketing and whale-sized capital. Open **FOLLOW THE MONEY** in the menu for the dossier. [Story direction](docs/STORY.md) records the premise and proposed future chapters.

**iMali — Karyendasoul & Zakes Bantwini** is the creator's official soundtrack selection. The current build records that choice but contains no song recording or lyrics and does not play the track. Audio integration needs a project-supplied recording and the relevant music permissions.

## Start playing

The landing menu starts closed; **MENU +** opens the session and venue options. **PLAY NOW** or **Enter** starts the selected session. **LEARN TO DRIVE** teaches acceleration, steering, a doughnut and stunt charge in untimed practice. The car and driver unlock Play together; a 45-second timeout exposes a reload action. Scenery and crew stream independently; the crew card offers retry if its model fails.

- **90 Second Run:** scored session, browser-local personal best.
- **Free Spin:** untimed practice; no record writes.
- **Watch a Run:** autonomous demo using the same physics; no record writes.
- **Your Machine:** five selectable cars, loaded on demand and cached. Paint is retained when switching; car, driver and friend reset. A failed load keeps the current car available.
- Four paints, three cameras, steering assist, high/low graphics, sound volume/mute and reduced motion.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Throttle | W / ↑ | RT |
| Brake / reverse | S / ↓ | LT |
| Steer | A D / ← → | Left stick |
| Handbrake / spin | Space | A / cross |
| Climb out / return | E | X / square |
| Select stunt | Q / selector | LB |
| Friend exit / pickup | F | B / circle |
| Camera | C | Y / triangle |
| Pause / resume | Escape; P pauses | Start |
| Restart | R | Pause-menu action |

Touchscreens have hold-to-drive controls, a stunt selector and two action cards. Losing focus pauses and clears driving inputs.

**First doughnut:** hold **W + A + Space**. Ease steering to widen the circle; release the handbrake to regain traction. Brake, then keep braking to reverse.

## Performance

Danger, extremeness, ridiculousness and coolness drive slide and banked-stunt scoring: close-edge lines, speed/rotation/slip, exposed routines and stylish combinations outweigh the small movement base. The HUD displays all four qualities. Rotations award doughnuts. Repetition slows hype growth. Wall impacts break combos. Tyre wear causes a pop: 2,500 finale points in the last 20 seconds, otherwise 500, with reduced power/grip.

### Signature stunts

Tap **Q** to cycle **Sill Salute**, **Roof Brace**, **Crowd Point**, **Door Hang** and **Bonnet Surf**. A brief name toast confirms the selection. **E keeps using that routine until Q changes it**; Q during a stunt selects the next one without altering the current animation. Hold a steady same-direction spin for three seconds, then tap E. Close-edge entries are allowed and earn danger points. Driving controls latch while the driver climbs. Tap again to reverse the route and bank the pending bonus after re-entry.

| Routine | Climb out | Full return | Deadline from exit start |
| --- | --- | --- | --- |
| Sill / roof / point | 0.8s | 0.65s | 7s |
| Door Hang | 3s | 2.6s | 12s |
| Bonnet Surf | 4.4s | 3.8s | 15s |

Any collision while an occupant is climbing, hanging or returning ends the run with **COOKED**. Tyre failure, a broken spin or a missed deadline cancels pending stunt points and returns the driver, followed by a two-second cooldown and fresh charge. Pause freezes the pose; restart retains the selected routine but resets progress. The weighted skeleton uses planted hand targets, one-leg-at-a-time sill crossing, lifted steps around the pillar, a crouch before standing on the bonnet, quintic easing and bend-plane-aligned two-bone IK. Re-entry reverses the same route.

### Three clean / crew showtime

Chain **three clean doughnuts** while the friend rides along. The friend automatically climbs through the passenger window, performs the selected routine for **three seconds**, then climbs back in. Both occupants can perform together, with separate halves of the bonnet. Keep a clear central circle and enough session time for the full route.

A stop, contact, tyre failure or slide gap over 1.75 seconds breaks the chain. Three more fresh circles are required after each reward. An interrupted crew climb reverses without completion cred. Street cred is run-local: +10 per doughnut, +20 per banked driver stunt, +30 per completed crew stunt and +50 per successful dance circle.

### Every 1,000 / friend exclusives

Each newly crossed **1,000-point milestone** queues one performance. Shows cycle through **Roof Recliner → Running Boards → Pirates Lap → Upside-down VIP → Smoke & Mirrors** (8, 9, 11, 10 and 16 seconds). The friend lies on the roof, runs beside the car, runs a full car-local lap with crossed arms, balances upside-down on the roof, then performs the burnout finale. Each completed show adds 15 / 20 / 30 / 40 / 60 run-local street cred.

The three-clean trigger, hold, interruption rules and reward remain intact. An in-progress doughnut chain and earned crew stunt have priority; point shows wait for the passenger, a clear stage and enough session time. Earned thresholds never repeat after a score penalty. Queued shows reset with the run; a busy 90-second session may end with shows still queued. Free Spin allows longer cycles.

**Smoke & Mirrors:** automatic braking → passenger exit → standstill burnout and grille dance → complete smoke concealment → head-down door reveal → forward roll and re-entry. Driving, E/F, restart and menu exit cannot interrupt its full 16 seconds. Pause/focus loss freezes the sequence; resume continues it. From second 12, the car accelerates at 2.5m/s² to a 10m/s (36km/h) handoff after re-entry. The braking and full 20m launch corridor are checked before starting. The locked sequence earns no driving points. Rear wheels, engine/tyre audio, smoke and the camera follow its stages.

The other four shows leave steering available; exposed contact still ends the run. They use the current companion's weighted skin with procedural choreography.

### COOKED

Collision uses each car's measured oriented footprint, with translation/rotation sweeps against the arena boundary and registered solid props. Even gentle grazing contact while someone is on the car causes a pose-preserving release, gravity-driven tumble and grounded, motionless finish. Hitting the friend on foot is fatal in-game. The sequence is non-graphic.

The run stops immediately and loses **all run points and street cred**. A desaturated, darkened scene, angled title animation and fall-following camera present the loss, with **Run It Back** and **Back to Menu** actions. The selected venue remains active for retries. Reduced motion disables the screen animation and camera orbit. A cooked run never writes a personal best; previous completed-run records remain intact.

### Dance circle

1. Stop near the Yard's middle, or in open Bill$ N Smoke space with a clear full orbit away from walls and obstacles, with at least 25% tyres and the driver seated.
2. Press F. The same weighted passenger climbs through the opposite window and walks clear over five seconds; the car is held still.
3. Complete **two clean drifting orbits**, keeping **4–11m** from the dancer, within **40 seconds**.
4. Success banks **2,400 × combo**. Progress measures movement around the friend, not car yaw. Leaving the radius or losing the slide resets lap progress.
5. Contact kills the friend in-game, plays a non-graphic fall and ends the run with COOKED, wiping all run points and street cred.
6. Park **3–6m away**, passenger side toward the friend, and press F for the five-second pickup. Pickup during a dance cancels the attempt.

The HUD shows time, radius, laps and pickup guidance; the minimap marks the friend and results include circle totals. Driver stunts are blocked while the friend is outside.

### Crowd, neighbourhood and sound

240 spectators have independent rhythms, moods and jumping/landing cycles. Eight textured Rocketbox models blend ten GPU poses. Two gate visitors approach/reach toward spinning cars; security warns, intercepts and slaps them back before retreat. These incidents are cosmetic.

Eric is the playable driver: a neutral-pose scanned character with 88 bones, 20,542 triangles and three 2K PBR maps. The rig preserves authored weights and twist helpers, constrains palm/shoe orientation and fits support targets to the selected car. Actual skinned shoe undersides fit the bonnet; Manuel's handstand uses fitted palm undersides and roof normals.

The passenger now uses locally refined Manuel geometry: 94,652 triangles, 69 weighted bones and three 2K PBR maps. The original Manuel supplies the authored dance through a separate donor rig. Once grounded, the friend moves in world space with independent heading, speed-limited pursuit and a distance-driven walking/running gait. Sophia idles near workshop equipment; Nathan walks an oval behind the perimeter with root travel removed and cadence matched to speed. A cabinet, compressor, shop and two apartment variants extend the yard. Remaining stands, railings, lights, minibus/container and distant skyline are procedural.

Idle/mid/high RPM bands share one CC0 BMW 320 recording. RPM/load control smoothed crossfades, pitch and filters; the tyre set separates squeal, scrub and road noise. All five cars share this set. Audio unlocks on Play/Demo; Settings reports loading/failure. Listening quality still needs a live review.

## Presentation and code map

The monochrome/powder-blue pixel-type interface is inspired by [Codrops' EaseReverse Clip Menu](https://tympanus.net/Development/EaseReverseClipMenu/). High graphics supports up to 2× density within an 8.3 MP budget, 4096² shadows and 16× anisotropy. Low uses 1×/2.1 MP, 2048² shadows, fewer smoke particles and cheaper crowd updates.

- `src/physics.ts`, `src/tricks.ts`, `src/routines.ts`, `src/friend-challenge.ts`, `src/crew-reward.ts`: 120 Hz simulation and performance rules.
- `src/crew-special.ts`, `src/crew-special-motion.ts`, `src/show-score.ts`, `src/show.css`: milestone queue, five exclusive choreographies, burnout takeover, show-weighted scoring and feedback.
- `src/collision.ts`, `src/run-failure.ts`, `src/fall-motion.ts`, `src/cooked.css`: swept footprints, terminal run loss, weighted-skin falls and COOKED presentation.
- `src/scene.ts`, `src/vehicle.ts`, `src/arena-assets.ts`: world, cars, cameras and effects.
- `src/venues.ts`, `src/venue-layout.ts`, `src/venue-scene.ts`, `src/venue-tyres.ts`, `src/venues.css`: location definitions, polygon/collider layout, scenery, instanced tyre walls, MadBull signs and venue selection.
- `src/character-rig.ts`, `src/driver.ts`, `src/friend.ts`: weighted character motion and reversible paths.
- `src/performer-contacts.ts`, `src/car-surfaces.ts`: model-specific hand/shoe support and cached triangle queries.
- `src/burnout-cloud.ts`: bounded, depth-aware world-space finale smoke and HDR compositing.
- `src/yard-life.ts`, `src/yard-actor.ts`: authored scenery and local actors.
- `src/crowd-life.ts`, `src/crowd-poses.ts`, `src/crowd.ts`: individual behaviour, morph poses and security.
- `src/audio.ts`, `src/audio-mix.ts`: Web Audio and driving-to-mix mapping.
- `src/main.ts`, `src/style.css`, `src/crew.css`: sessions, controls, interface and HUD.
- `src/lesson.ts`, `src/feedback.ts`, `src/driving-hud.ts`, `src/controls.ts`: onboarding and coaching.
- `scripts/`, `tests/`: asset preparation, validation, offline previews and regression checks.

## Verification and current limits

The performer/handling update passed **150/150 automated checks**, plus TypeScript/production builds. After the final car-specific recliner fit, its new five-car skinned-support regression and the existing all-five-show/all-five-car continuity regression both passed; TypeScript and the production build passed again. The cached surface index also agrees with independent Three.js raycasts and remains valid through whole-car movement and body roll. Contact regressions verify reachable door grips and skinned bonnet soles on both sides of all five cars, and two reachable skinned handstand palms on each passenger-side roof. They also verify preserved limb lengths, finite skinning, twist-helper reset/endpoints, continuous exclusive-motion joints, seated endpoints and pause stability. These checks do not establish continuous full-body/car clearance.

Gameplay regressions cover persistent Q/E selection, milestone high-water/FIFO cycling, the protected three-clean-doughnut reward in both directions, its priority over queued shows, the full 16-second finale lock, smoke timing, the reserved 20m launch corridor, forward handoff, score suspension, exposed collisions and danger scoring. Other coverage includes all five cars, paints/pivots, crowd, dance/transfer/pickup, falls, sessions, demos, lessons, audio data and the enlarged venue's geometry/collider alignment.

`node scripts/validate-assets.mjs` checks hashes and raw plus Meshopt-decoded GLBs: all 25 assets returned zero errors, with 50 source-derived warnings in each pass. `npm run build` checks TypeScript and builds the site; the main chunk has a nonfatal >500 kB warning.

Offline previews in `assets-source/characters/preview/` export actual Three.js-skinned vertices to Blender. They approximate game lighting/materials. The refined E30 door audit samples 1,010 poses: corrected knee timing and ankle lift removed its flagged leg/shoe intersections, but finger/thumb intersections remain (maximum 0.029663m). Its 5,514 paired-surface checks exclude single/absent surfaces, roof, pillars, triangle-edge crossings and continuous collision. Historical E36 audits had **zero paired coverage**. Full-body clearance is not established.

The recliner now fits its actual skinned silhouette to each car's roof, correcting both sinking and floating. The held pose passes five-car support checks and independent contact raycasts; the fit survives car movement and reattachment. Grounded pursuit was measured with a moving/turning car on every model: at most 7.5m/s for the two running shows and 3.6m/s for the finale, excluding attachment blends.

**Current external Chrome review — 3 November 2026:** ordinary scripted keyboard driving and Q selection worked. A scheduler-seeded finale played through progressive smoke concealment, retained scenery, head-down reveal, forward launch reaching **10m/s (36km/h)** and seated completion with 60 cred. Restart, navigation, stunt and contradictory steering inputs did not interrupt it; pause and focus loss froze it correctly. No console warnings/errors or WebGL errors were observed. Offline review also covers held two-person door poses, recliners, runners and inverted reveals across all five cars.

At high graphics and 1200×888 CSS / 2400×1776 canvas pixels, subsequent short **paused-state rendering** samples measured 90 frames each: ordinary scene **8.8ms median / 17.2ms p95**, peak smoke **17.5ms / 25.6ms**. These isolate rendering with frozen simulation, not sustained gameplay performance. The live sample during concurrent offline workloads was much slower (85.5ms median / 100.6ms p95). Detailed coverage and report paths are in `docs/ASSET-PIPELINE.md`.

**Earlier external Chrome review — 3 November 2026:** hardware-accelerated WebGL 2 loaded successfully on the Apple M1 Pro at `http://127.0.0.1:5188/`. The landing menu starts closed. All five cars loaded, retaining the selected venue and paint. Repeated Yard/Bill$ N Smoke switching updated scenery, crowd positions, boundaries and colliders. A full 90-second Bill$ N Smoke demo completed with 15 doughnuts, 3 banked driver stunts and 3 crew stunts, without run failure. Scripted keyboard input moved the car; camera switching and pause worked. An intentionally seeded exposed tyre-wall collision displayed COOKED and wiped 4,200 points and 90 street cred; retry restored the friend and cleared the fall while retaining venue, car and paint.

At high graphics, a short 90-frame sample at 1200×888 CSS pixels measured 18.5 ms median / 29.1 ms p95 frame intervals; this is indicative, not a sustained benchmark. Scanned tyre walls remain substantial geometry: 1,464 instances, approximately 4.2 million triangles before shadow passes. Both graphics settings rendered without context loss. Menu and HUD screenshots were reviewed at 500×844 CSS pixels with no horizontal overflow; native Chrome enforced a 500 px window minimum, so narrower phone layouts and actual touch devices remain unverified. Audio listening quality, physical gamepad input and continuous all-car stunt clearance also remain unverified. Offline E30 previews cover selected bonnet/door, pillar-transfer and grounded-fall poses, not a full clearance audit.

Handling is arcade-like. Open-world exploration, jobs, ownership, upgrades, persistent character vehicles, traffic, replays and multiplayer remain future work; no story setting is selected. Asset terms for the new Renderpeople characters and architectural archives remain unresolved. No manufacturer, venue or artist endorsement is claimed.

## Browser requirements

A current browser with WebGL 2 and hardware acceleration. Disable **High graphics** if rendering is slow.
