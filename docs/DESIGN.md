# SPIN — design notebook

## North star

**Make the crowd remember.** An expressive driving game rooted in South African spinning culture, where control, nerve and showmanship matter more than lap times.

Working name: **SPIN**. Working subtitle: **Big noise. Small change.** Neither is a final cleared commercial brand.

The player fantasy is not simply owning a fast car: it is taking a recognisable, lovingly modified everyday machine and making a whole venue react.

## Money, MadBull and venue 02

Money is the main theme of the eventual story. The creator has selected **iMali — Karyendasoul & Zakes Bantwini** as the official soundtrack; the recording is not bundled or played by the current build.

**MadBull** is a baby-food company with galaxy-leading marketing and whale-like financial influence. **Bill$ N Smoke** (“Big show. Small print.”) is the second playable spinning location: a reference-led non-circular showground with four times the former asphalt area, six internal tyre-wall runs, two sponsor islands, red-and-white barriers and fenced spectator banks. Covered stands, low buildings and Highveld grassland surround a giant jar/spoon, sponsor balcony and concessions. Its warm light and lime/plum identity contrast with the independent Yard.

Location selection keeps the accepted driving simulation and all five cars. Venue geometry is cached, each location owns its rubber marks, shared crew/crowd remain intact, and the location's collider list follows selection. The in-game dossier introduces the fiction; contracts, career cash and market-control missions remain proposed. See [STORY.md](STORY.md) for committed creative direction and clearly labelled story pitches.

## Current implementation — living yard update

This section supersedes procedural-asset descriptions in the historical build notes below.

- **Assets:** selectable Martin Trafas E30, Xali E36, CloudHubOmniTeam BMW 2002, Uralvagonzavod E34 and Ddiaz Design Pandem E30. Additional cars load on demand and remain cached; switching retains paint and resets the driver/friend/wheels. Eight textured Microsoft Rocketbox adults supply the crowd and driver; Poly Haven barriers/tyres and PBR surfaces/HDR provide the arena foreground. Renderpeople Manuel supplies the passenger/dancer; Sophia idles and Nathan walks a root-motion-corrected oval. A cabinet, compressor, shop and two apartment variants extend the yard. Renderpeople and architecture source terms remain unresolved.
- **Interface:** monochrome/powder-blue pixel typography, oversized bracketed menu links, reversible CSS clip reveal and scattered car-detail crops, inspired by Codrops' EaseReverse Clip Menu. Compact edge instruments replace the former card-heavy HUD. The VT323 font is bundled locally.
- **Entry:** Play Now and Enter launch the selected mode. Learn to Drive is an untimed four-stage introduction. Play waits for the car and driver with a 45-second timeout; remaining assets stream independently. Selecting another car locks launch controls, reports progress and retains the old car if loading fails.
- **Audio:** three related RPM bands extracted from one CC0 BMW 320 recording, plus an EQ-softened tyre recording with separate squeal/scrub/road voices. Load, RPM and slip control smoothed pitch/filter/gain. All cars share the set. Volume and failure status are in Settings; listening quality remains unverified.
- **Crowd:** 240 independently timed spectators blend ten poses, with individual moods and jumping/landing cycles. Hype, the window stunt and car proximity affect reactions. GPU morph instancing preserves character textures while avoiding 240 live skeleton updates.
- **Gate incidents:** two skinned visitors approach and reach toward nearby spinning cars, are warned and intercepted by security, receive a slap with recoil, then retreat. Individual schedules vary; a nearby spinning car attracts the attempt. Incidents are cosmetic and do not alter collision or scoring.
- **Driver:** original weighted skin, corrected hip hierarchy, bend-plane-aligned two-bone IK and staged brace/tuck/lift/settle paths. Five selectable reversible routines: Sill Salute, Roof Brace, Crowd Point, Door Hang and Bonnet Surf. Door Hang and Bonnet Surf have longer climb/return/deadline timings; Q or gamepad LB selects the routine. Each car has attachment/window markers. These are code-authored poses, not motion capture.
- **Friend challenge:** F or gamepad B/circle starts a five-second passenger exit when stopped near the Yard's centre, or with a full clear orbit around the proposed dancer position in Bill$ N Smoke. The same weighted skin climbs down, walks and dances while the player completes two clean positional orbits at 4–11m within 40 seconds. Success banks 2,400 × combo and 50 run-local street cred; swept footprint contact kills the friend in-game, plays a non-graphic fall and forfeits the run. Park 3–6m away with the passenger side facing the friend for the five-second pickup. Driver stunts are blocked while the friend is outside.
- **Crew reward:** three clean doughnuts automatically trigger a passenger-window stunt matching the selected routine, a three-second hold and reversible re-entry. Fresh circles are needed after each attempt. Interrupted exits return without completion cred. Doughnuts, banked driver stunts, crew stunts and dance circles award 10/20/30/50 run-local street cred.
- **COOKED:** measured per-car oriented footprints sweep both translation and rotation against the boundary and registered props. Any contact while exposed is terminal, including gentle taps and collisions during re-entry. Friend contact on foot is fatal in-game. The same skin detaches into a non-graphic fall; a desaturated scene, angled COOKED title, loss totals and retry/home actions replace results. All run points and street cred are wiped; failed runs cannot write records. Full multi-body ragdoll physics are not implemented.
- **Validation:** automated tests and production TypeScript/build checks cover the current implementation. Checks cover five routines on five cars, friend transfers after changed pickup headings, full dance playback and local-actor loops. Raw and Meshopt-decoded asset validation reports zero errors, with source-derived warnings retained. Historical paired-door audits covered only the original three routines and pre-expansion assets; E36 had zero paired coverage. They do not prove new-route clearance. External Chrome review on 3 November 2026 confirmed WebGL 2 on Apple M1 Pro, all five car loads, venue/paint retention, repeated venue switching, scanned tyre walls and minimap rendering, a full 90-second demo, scripted keyboard movement, camera/pause controls and seeded COOKED/retry restoration. Menu/HUD screenshots were reviewed at 1200×888 and 500×844 CSS pixels. A short high-graphics sample measured 18.5 ms median / 29.1 ms p95 frame intervals; sustained benchmarks, narrower phones, physical touch/gamepad input and audio listening quality remain unverified. See README verification notes.
- **Next direction:** continue refining the downloaded garage and audiovisual presentation. Starting with nothing, borrowed-car/workshop jobs, first ownership, upgrades, persistent character vehicles and roaming traffic are future story/open-world goals; no story setting or progression implementation is committed yet.

## Chosen direction

- **Platform:** browser, with Three.js + TypeScript. Fast handling iteration and easy future link sharing.
- **Art direction:** realistic 3D. Real-world scale, believable body proportions, light, surfaces and smoke. The current procedural assets are an early visual foundation; production realism will require authored car and environment assets.
- **Camera:** stable arena follow for legible doughnuts, with optional chase and overhead. A chase camera spinning at the same rate as the car can obscure the performance or feel disorienting.
- **Handling:** accessible arcade physics initially, with enough throttle/steering interplay to learn. Tune this before choosing a heavier physics library.

A browser prototype does not require a commitment to a browser-only commercial game. Reassess Godot after the core feel, visual budget and delivery targets are clearer. Porting then would still be real implementation work, not an automatic export of this code.

## The smallest meaningful loop

1. Choose a 90-second session or an untimed practice.
2. Roll into a contained arena.
3. Turn, add power and break traction.
4. Hold a doughnut, vary the radius and work near the perimeter.
5. Crowd hype multiplies the score; hitting the wall costs points.
6. Heat and tyre wear build tension. Save enough tyre for a final flourish.
7. See the score, learn something and immediately try again.

The first prototype implements this loop. The first play-test should ask: **Can a new player find a doughnut quickly, and does someone with practice feel more in control?**

## Signature mechanic: the window perch (v0.2)

The first climb-out slice now connects driving, a procedural articulated driver and an unbanked score bonus.

- Q cycles a persistent driver selection, with a brief name toast; E repeatedly uses it. Changing Q mid-animation queues the next routine without changing the active route.
- Three seconds of steady, same-direction spinning charges the stunt. Entry requires usable tyres and enough session time. Close-edge entries are allowed and earn more danger score; actual exposed contact ends the run.
- Tap E, gamepad X / square or the on-screen perch button to climb out through the right-hand-drive window over 0.8 seconds.
- Power and handbrake stay latched; steering gradually opens the circle and an outward drift develops.
- After 0.75 seconds fully perched, a bonus accrues from the four show qualities and current combo.
- Tap again to return. Full re-entry takes 0.65 seconds; only then are the bonus and a crowd boost banked.
- Exposed wall/obstacle contact ends the run with COOKED. Tyre failure, loss of the spin, session expiry or exceeding the routine deadline cancels the pending bonus and returns the driver.
- A two-second cooldown and fresh three-second charge prevent immediate repeated exits.
- Pause freezes the simulation and pose; restart clears the stunt. Demo mode uses the same rules.

The HUD exposes charge, risk, deadline and pending points; results count successful perches and total banked stunt points. Animation is an early procedural rig, ready for visual tuning and eventual replacement with authored character animation. Walking beside the car remains a later slice.

## Point shows and scoring — current slice

Danger, extremeness, ridiculousness and coolness dominate continuous slide and banked driver-stunt score. Proximity is an opportunity; actual exposed collision remains terminal. Q is persistent selection, E is activation/return, and a short toast confirms Q.

Every new 1,000 points queues one friend-exclusive show: Roof Recliner, Running Boards, Pirates Lap, Upside-down VIP, Smoke & Mirrors, then repeat. A score high-water mark prevents repeat thresholds after penalties. Shows share one visible passenger with the untouched three-clean reward and manual dance circle; active doughnut chains and earned crew rewards take priority. Late-session shows remain queued rather than being cut short.

The 16-second finale owns the controls throughout braking, exit, burnout, grille dance, smoke concealment, inverted-door reveal, forward launch and seated re-entry. It reserves a clear 20m corridor before starting, accelerates at 2.5m/s² from second 12 to a 10m/s handoff, freezes under pause/focus loss and blocks in-game cancellation. Driving points are suspended during takeover. Smoke builds from seconds 1.2–8, holds through 9.6 and clears by 11.4. External Chrome playback on 3 November 2026 verified progressive concealment, the head-down reveal, scenery retention, the forward launch to 10m/s, pause/focus-loss stability and blocked restart/stunt/steering interruption. The scheduler was seeded for this focused review; it does not substitute for naturally earning every milestone in one run.

The playable driver is the neutral weighted Eric model with PBR maps and preserved twist helpers. The passenger uses locally refined `performer-manuel` geometry and a separate original-Manuel Dance donor. Grounded movement has independent world position/heading, speed-limited pursuit and a distance-driven gait. Torso rotation is distributed across three spine joints; door hangs have revised hips and inward knee bends. Door/bonnet fitting handles each car and side independently, and refined-skinned handstand palms contact each passenger-side roof. The recliner uses a cached actual-skin roof fit per car, including lowering onto the Pandem roof; held-pose skin clearance and independent contact raycasts pass on all five cars. Finite skinning, joint continuity, seated endpoints and pause stability pass across the five cars; these checks do not establish continuous full-body clearance.

Handling has stronger acceleration, reduced drag and lateral grip, retained slip after throttle lift, responsive unassisted countersteer, lower cameras and a speed-responsive field of view. Real-physics Switchbacks, demos and the protected three-clean reward remain covered by regression checks.

These are prototype choreographies inspired by spinning performance culture, not reproductions of named performers. Future story companions should own distinct repertoires, confidence, proficiency, personalities and signature peak moments. The current companion shares the complete prototype repertoire; character progression is future work.

## Ways to deepen performance

### Trick variety
Clean doughnut → opposite-direction doughnut → figure-eight link → close pass → perch → tyre-pop finale. Detect meaningful transitions, not just high angular velocity.

### Crowd memory
Different performances should build different reactions. The current repetition plateau is basic; eventually the crowd should visibly and audibly reward a fresh move and lose interest in a repeated one.

### Tyres as a performance clock
Heat should be understandable through sound, smoke and feel. The finale bonus is a first hypothesis. Test whether players enjoy planning the pop or prefer a simpler wear system.

### Music and the MC
Amapiano/gqom-inspired pacing could organise the session, but avoid forcing every steering action onto a rhythm grid. Prototype crowd chants and MC callouts first. Commission or license real music and local voice talent before release.

### Progression
A small local event → venue reputation → invitational sets. Spend fictional rand on tyres, cooling, engine response, diff setup and appearance. Prefer upgrades that change expressive possibilities rather than a pure horsepower ladder.

### Clips
A 10–15 second replay of the player's best sequence could be a stronger reward than a long unlock screen. Record simulation states first; video export comes later.

## Cultural direction

Treat spinning as skilled motorsport and performance culture, with its people and community as central as the cars. The fictional yard and boxy sedan are recognisable starting points, not a claim to reproduce a specific venue or vehicle.

Before final art and writing, involve spinners, spectators, photographers and local creators. Validate terminology, event rituals, event structure, car details, sound and which locations/stories feel authentic. Avoid making crime or caricature the organising narrative.

## Build order

### v0.1 — first playable
One car, one venue, scored/practice/demo modes, assisted handling, smoke/skids, three cameras, wear/heat, scoring, browser-local record, keyboard/gamepad/touch input.

### v0.2 — window perch
Charge, climb-out, latched controls, wandering circle, risk/deadline HUD, manual re-entry and banked bonus. Procedural character rig, demo stunts, results totals and simulation regression tests.

### v0.3 — find your flow (current)
Live input visualisation, device-aware Spin Coach, earlier perch return warnings, gamepad menu/pause/resume support and smooth stick dead-zone scaling. A Switchback requires consecutive complete circles in opposite directions within 12 seconds; wall contact, stopping or a slide gap over 1.75 seconds resets eligibility. Each link earns 800 × the current multiplier, adds hype and refreshes crowd interest. Recognition tracks rotations, not a geometric figure-eight path.

### v0.3 graphics refinement
Locally bundled 2K CC0 asphalt/concrete colour, normal and roughness scans; outdoor HDR reflections and an atmospheric sky. The sedan gains bevelled open wheel arches, profiled tyres with tread, alloy spokes, brake discs/calipers, clear-coated paint, transparent glazing, lamp lenses and finer trim. Spectators gain separate arms, legs and shoes. Cloud-shaped smoke, a contact shadow and lighter screen overlays improve depth and clarity.

High graphics uses up to 2× device pixel density within an 8.3-megapixel budget, up to 4096² shadows and 16× anisotropic filtering. Low keeps shadows at up to 2048², caps rendering at 1×/2.1 megapixels and reduces smoke density. Compatible static meshes are merged within body/wheel pivots; gameplay waits for asset loading to settle. GPU performance and final appearance still require a visual browser pass.

### Next tuning slice
Play-test graphics presets, coach and perch warnings, particularly on small screens and physical controllers. Add geometric figure-eight recognition and stronger crowd reaction. Replace the sedan and character with authored assets using the current transform/pose contracts.

### Later — a memorable vertical slice
One detailed environment, recorded engine and crowd audio, a short event introduction, richer tyre failure effects, polished results and replay highlights.

### Beyond
Progression, car builds, multiple venues, challenges, leaderboards and sharing. Multiplayer comes after a compelling solo session, not before.

## Technical boundaries

- Physics owns metres/radians/seconds and runs at a fixed 120 Hz.
- Rendering reads simulation state; camera choices do not change physics.
- Collision sweeps each car's oriented footprint against its venue boundary (circular Yard or convex polygon Bill$ N Smoke) and solid obstacles. Stunt and dance-circle checks include internal tyre walls.
- Simulation tests cover reproducibility and important scoring/clock invariants.
- Regular tyre smoke uses a bounded sprite pool. The finale adds a world-space, depth-terminated smoke volume that expands from the rear axle; linear HDR compositing applies tone mapping/output conversion once. Live shader, concealment and performance review remains outstanding. Skid history is painted into one ground texture.
- Static assets can later be replaced with glTF models and PBR textures.
- No accounts, server persistence or public leaderboard in v0.1.

## Play-test checklist

1. Enter the arena; attempt a doughnut without opening help, then with help.
2. Alternate between steering directions and test easing off handbrake.
3. Hit the wall; recover with brake/reverse.
4. Compare assisted/unassisted handling and all three camera views.
5. Complete a timed run; restart; confirm the personal best persists after reload.
6. Check practice and demo never pollute the timed high score.
7. Pause, switch windows and return; confirm no stuck throttle.
8. Try standard gamepad and touch input on actual devices.
9. Check high/low graphics, smoke and readable HUD on a modest laptop.
10. Charge a perch in both directions; climb out, release driving controls and return. Check the pose reads clearly from all cameras.
11. Compare early returns, longer holds and a missed deadline. Verify only completed re-entry banks stunt points.
12. Pause while outside; resume, restart and return to the menu. Check no stale bonus or pose survives a restart.
13. Watch a full demo and inspect the stunt totals. Test E, gamepad X / square and the on-screen action on actual devices.
14. Ask what felt distinctly like spinning, and whether the perch's reward and risk were understandable.
