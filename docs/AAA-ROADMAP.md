# SPIN — AAA quality review and development roadmap

**Reviewed 18 December 2026 · v0.3.0 · working tree based on `ddfd04a`**

> The car is the stage. The crew is the relationship. The crowd is the judge. Money is the conflict.

Build the definitive South African spinning game. Protect the Johannesburg setting, local humour, friendship, financial pressure and MadBull satire as the production grows. A player should recognise The Yard with their eyes closed and know which car they're driving by how it responds.

**Start with [one polished performance at The Yard](#the-next-milestone).** Use the [five-phase checklist](#production-checklist) to plan work. The [review findings](#review-findings) capture the original baseline. Keep those observations dated, tick off work as it ships and record new evidence in the [progress log](#progress-log). Proposed features, weights and targets are open to playtesting.

## The next milestone

Prove the quality of one complete experience before scaling the garage, venue list or campaign. This vertical slice can be launched directly from Showtime. The story can still introduce Si’s ordinary life before spinning begins.

| Part | Target experience |
| --- | --- |
| Arrival | A cinematic introduction to The Yard at golden hour, with a local MC and an audible crowd |
| Vehicle | One exceptionally detailed E30 M3 with distinctive handling, suspension and sound |
| Crew | Si and KB, using the proposed cast from the creative brief, with clear cues and convincing physical contact |
| Performance | A balanced 90-second run where the player decides how to combine driving and crew routines |
| Presentation | Readable smoke, responsive lighting, tyre marks and a minimal performance HUD |
| Ending | A directed highlight replay, an understandable grade and saved performance history |

**First work session:** Reproduce the scoring baseline below. Save a repeatable input sequence for a varied, clean run. Compare it against a held spin, then tune the rewards and bound the crew queue. In parallel, make crew availability predictable at the start of scored sessions.

**Playtest questions**

- Can a new player explain what earned their grade and what they want to try next?
- Can a returning player deliberately beat a held spin with a more varied performance?
- Can they tell when a crew performance is available, who controls the car and when control returns?
- Can they follow the action through smoke without reading several panels?
- Is the unedited replay worth sharing?

## Review findings

### What to preserve

The browser build uses TypeScript, Three.js and Vite. Strengths include the renderer-independent 120 Hz simulation, five vehicles with calibrated geometry, reversible routines, inverse kinematics and performer contact checks. Spectators, pedestrians and surrounding traffic give the world life. Keep keyboard, controller and touch support, reduced motion, the [asset preparation pipeline](ASSET-PIPELINE.md) and the extensive automated tests.

### Subjective assessment

These scores reflect the reviewer's impression of the December build against a premium commercial release. Potential scores express ambition. A later review should use gameplay evidence alongside any updated rating.

| Area | At review / 10 | Potential / 10 |
| --- | ---: | ---: |
| Concept and identity | 9 | 10 |
| Creative and narrative direction | 9 | 10 |
| Engineering foundation | 8 | 9 |
| Stunt system design | 8 | 10 |
| Environment and world building | 6 | 9 |
| Character animation | 6 | 9 |
| Driving physics | 5 | 9 |
| Visual fidelity | 5 | 9 |
| Gameplay depth | 5 | 10 |
| UI and presentation | 5 | 9 |
| Sound design | 3 | 10 |
| Progression and replayability | 2 | 10 |
| Playable story campaign | 1 | 10 |

The narrative rating covers the written direction. Most of the proposed campaign remains to be implemented.

### Scoring and crew rewards

The following 90-second simulations used the E30 model’s measured footprint, default assists, crew available from the start, default routine, fixed 1/120-second steps and venue definitions. They excluded streamed scenery colliders. Scores were rounded down. These are comparison cases, not maximum scores.

| Input | The Yard | Bill$ N Smoke |
| --- | ---: | ---: |
| Continuous right spin, full throttle, handbrake, steer −1 | 132,315 | 132,315 |
| Continuous left spin, full throttle, handbrake, steer +1 | 102,951 | 103,353 |
| Built-in [demo driver](../src/demo.ts) | 99,926 | 98,120 |

The held right spin produced **17 doughnuts, three automatic duo routines, three point-triggered specials and 129 more specials queued**. A special is earned every 1,000 points, while a single performance takes 8–16 seconds before any extra waiting. The repetition penalty slows hype growth, but a repeated circle can still sustain a high multiplier. The demo illustrates choreography and is only one comparison strategy.

The same right spin scored **110,968 without crew**. At review time [the scene](../src/scene.ts) updated crew availability during play and [the results screen](../src/main.ts) stored one shared best under `spin-best-v1`. This makes asset availability a competitive variable.

**Suggested fixes**

- Reward variety directly in score and multiplier rules. Show why a stale sequence pays less and how to refresh it.
- Replace the accumulating queue with a bounded, visible opportunity to call a show. Preserve protection against earning the same threshold twice. Update the [queue tests](../tests/crew-special.test.ts) alongside the design.
- Let players choose when to call the crew. Explain automatic control changes and give the player time to prepare.
- Establish solo or crew rules before the timer starts. Offer retry or an explicit solo session if the crew fails to load. Keep comparable records by venue, mode, crew rules and scoring version.
- Compare left and right runs, tyre outcomes, failure states and time spent under automatic control. Check whether a special is worth the driving time it consumes.

Relevant code lives in [physics](../src/physics.ts), [show scoring](../src/show-score.ts), [tricks](../src/tricks.ts), [crew rewards](../src/crew-reward.ts) and [crew specials](../src/crew-special.ts).

### Visual baseline

These 1280 × 720 captures came from headless Chromium with software rendering while tests were running. The crew was unavailable and some scenery timed out. Use them to assess composition, hierarchy and failure handling. Repeat on target hardware with all assets loaded before judging final fidelity or frame rates.

![December menu with the E30, cooling towers, title and floating detail crops](aaa-review/menu.jpg)

The towers and E30 establish place quickly. Retain the bracketed typography, local humour and editorial identity. Give the car a cleaner silhouette by moving the title and reducing the floating image crops. Show the selected vehicle in a deliberate arrival shot.

![December gameplay showing the full driving interface and crew retry prompt](aaa-review/gameplay.jpg)

The player sees the score, switchback, crew, stunt selector, timer, four show qualities, advice, live inputs, minimap, speed, heat and tyre condition simultaneously. Several messages compete to explain the same action. The crew retry prompt shows why degraded loading needs its own test.

### Technical baseline

- All 200 tests passed. TypeScript checking and the Vite production build passed. Vite warned about the main JavaScript chunk, approximately 927 kB minified and 263 kB gzipped.
- Local assets occupied approximately 69 MB for models and 19 MB for surfaces, including about 34 MB for Yard background vehicles within the model total. Disk footprint and first-load transfer size are separate measurements.
- The working tree included in-progress startup changes in `main.ts`, `scene.ts` and `style.css`. The opening scene waited up to 12 seconds for background loads after core readiness, followed by shader compilation. Some asset requests had 45-second timeouts.
- Hardware GPU performance, mobile play, physical controllers and a complete listening session still need dedicated assessment. The audio review relied on the implementation and asset manifest.

## Production checklist

### Phase 1 — Make driving exceptional

**Success test:** Driving the E30 around an empty arena remains enjoyable after repeated sessions. A clean, varied benchmark can reliably outperform a held input, and players understand why.

- [ ] Add repeatable scoring benchmarks for held spins, switchbacks, a clean mixed routine, the demo and solo play. Record grades, bonuses, crew queue depth and time under automatic control.
- [ ] Rebalance repetition, judging and crew scheduling using the [scoring findings](#scoring-and-crew-rewards).
- [ ] Prioritise the player vehicle, driver and required crew. Stream decorative vehicles, trees and pedestrians in stages. Test late arrivals, failed assets and retry.
- [ ] Define per-car handling profiles. Start with the E30 and a contrasting E34 before tuning the rest of the garage.
- [ ] Model mass, yaw inertia, weight distribution, steering, suspension compression, damping, body pitch and weight transfer.
- [ ] Add torque curves, gearing, differential behaviour, engine response, tyre compounds, heat and wear. Keep the accessible assists.
- [ ] Tune keyboard steering, controller dead zones, vibration and touch response. Check control handoffs during routines.
- [ ] Extend the four-step [first lesson](../src/lesson.ts) with optional lessons on linking, banking a routine, crew cues and recovery.
- [ ] Choose reference devices, measure startup and frame times, and establish the [performance budget](#performance-and-engineering).

#### Proposed garage personalities

At review time the cars had different geometry but shared most acceleration, grip and yaw constants. These are game design intentions, not claims about real vehicle specifications.

| Vehicle | Intended feel |
| --- | --- |
| E30 M3 | Balanced, responsive, rewards precision |
| E36 | Smooth, stable, forgiving transitions |
| BMW 2002 Turbo | Lightweight, lively, demanding |
| E34 | Heavy, powerful, momentum-driven |
| Pandem E30 | Wide, aggressive, high-performance |

Ask playtesters to distinguish two cars by response alone. Tune each for a recognisable strength and trade-off. See [garage](../src/garage.ts), [vehicle presentation](../src/vehicle.ts) and [simulation](../src/physics.ts).

#### Proposed performance judging

| Category | Initial weight | What the judge recognises |
| --- | ---: | --- |
| Vehicle control | 25% | Precision, consistency, recovery |
| Creativity | 25% | Variety, combinations, figure-eights |
| Execution | 20% | Clean transitions and completed routines |
| Showmanship | 20% | Timing, choreography, crowd engagement |
| Finale | 10% | A memorable, intentional ending |

Give each move a recognisable start, completion condition, difficulty and feedback. For example, a clean doughnut could lead to a switchback, figure-eight, precision zone, synchronised crew routine and signature finale. Show the value of each link, the variety multiplier, execution percentage and overall grade in the results. Explain one specific opportunity for the next run.

### Phase 2 — Make the show look and sound exceptional

**Success test:** An unedited gameplay clip communicates the car, location, crowd energy and performance clearly. A player can identify the venue by ear.

#### Vehicle and environment art

- [ ] Establish a golden-hour lighting reference for The Yard. Tune sky exposure, contact shadows, ambient occlusion, reflections, atmospheric perspective and restrained colour grading.
- [ ] Add functional brake lights, headlights, indicators, interior instruments, steering wheel and handbrake motion. Review body pitch and wheel movement against the physics.
- [ ] Improve paint clearcoat, metallic flakes, chrome, glass and engine-bay details. Layer dirt, rubber deposits, cosmetic damage and tyre wear over time.
- [ ] Develop [smoke](../src/burnout-cloud.ts) into a signature effect. Emit independently from each rear tyre, respond to wheel behaviour and temperature, and carry smoke with wind and vehicle turbulence.
- [ ] Test light scattering, headlights through smoke, exposure recovery and crowd response. Keep the vehicle readable on low graphics and reduced motion.
- [ ] Explore dust, cloud shadows and night lighting after the daytime reference is stable.

| Venue | Art direction |
| --- | --- |
| The Yard | Warm, dusty, familiar late afternoon |
| Bill$ N Smoke | Saturated sponsor colours and polished event production |
| Workshop | Fluorescents, practical clutter, oil stains and lived-in surfaces |
| Night event | Floodlights, illuminated smoke and deep shadows |
| National championship | Large staging, screens and dramatic entrances |

#### Sound and music

The [current audio system](../src/audio.ts) blends engine and tyre layers. The [asset credits](../public/assets/ATTRIBUTION.md) document one shared BMW engine recording across the garage.

- [ ] Give each car a distinct idle, acceleration, deceleration, intake, exhaust, ignition and shutdown. Layer gear changes, transmission whine and rev limiter.
- [ ] Add tyre scrub, squeal, suspension movement, rattles and impact sounds. Change the mix by camera position and venue acoustics.
- [ ] Build crowd reactions from separate sections. Start with conversations, then whistles, anticipation, applause, chants and disappointment as the show changes.
- [ ] Develop a local MC, multilingual conversations, venue announcements and distinct community and sponsored sound systems. Avoid repeating the same line every run.
- [ ] Plan original commissions and South African artist collaborations. The proposed *iMali* selection has no recording bundled in the reviewed build. Track permissions before integration.
- [ ] Test speech intelligibility over engines and crowd noise. Provide separate mix controls and subtitles.

#### Cameras, animation and interface

- [ ] Add an arrival camera, clear driving views, crew framing and a post-run replay director. Reserve cutaways and slow motion for moments when steering is no longer required.
- [ ] Record inputs, initial configuration, relevant simulation state and event timing. Check replay consistency across frame rates and after game updates.
- [ ] Polish Si and KB first. Add breathing, blinking, eye direction, expressions, glances, steering hand contact, planted feet, weight shifts and believable transitions. Review clips on every car.
- [ ] Explore motion capture for walking and conversation, clothing motion and a more varied crowd cast.
- [ ] Offer Assisted, Performance and Cinematic HUD presets. Keep detailed live inputs for learning. In Performance, prioritise score, time, combo, speed, tyre state and one contextual prompt.
- [ ] Check legibility at 720p, on touch displays and at living-room viewing distances. Test remapping, text scale, reduced motion and non-colour cues.
- [ ] Refine the menu composition and post-run highlights using the [visual baseline](#visual-baseline).

### Phase 3 — Give players reasons to return

**Success test:** A returning player can choose a meaningful goal, recognise progress and pick up where they left off.

- [ ] Create versioned profiles with settings, checkpoints, garage inventory, configurations, event records, relationships and replay metadata. Test migrations, interrupted writes and unavailable storage.
- [ ] Build an inspectable garage with vehicle history, owner, first event, crew partner, events entered, podiums, routines and tyres replaced. Let players photograph vehicles and open the bonnet.
- [ ] Add mechanical choices for engine, suspension, wheels, tyres, exhaust, differential, transmission and cooling. Explain the handling trade-off for each choice.
- [ ] Add paint finishes, liveries, body kits, wheels, ride height, interior trim, plates, crew branding and sponsor decals.
- [ ] Build rivals with recognisable strengths, weaknesses and relationships. Give a precision specialist, a charismatic performer and a well-funded team distinct behaviour.
- [ ] Add performance grades, unlockable routines, challenges and a championship. Prove new rules on the existing venues before building more locations.

| Mode | Player goal |
| --- | --- |
| Free Spin | Practise without pressure |
| Showtime | Refine the existing timed score attack |
| Precision | Complete marked driving patterns |
| Crew Showcase | Choreograph a performance with a partner |
| Battle | Take turns against a rival |
| Follow the Leader | Match an AI routine |
| Championship | Compete across multiple events |
| Story | Experience Si’s life and the consequences of choices |
| Director Mode | Create, capture and photograph performances |
| Weekly Challenges | Compare runs under shared conditions |

### Phase 4 — Bring the story to life

**Success test:** Players care about Si, KB and the workshop before entering their first spinning event.

Preserve the opening direction in [Creative Direction](CREATIVE-DIRECTION.md). Establish an ordinary life worth losing. Let the workshop sale change the player’s future. Introduce spinning in Part II at the earliest. Consult [Story](STORY.md) and the [vehicle story inventory](VEHICLE-STORY-INVENTORY.md) as the campaign develops.

| Suggested chapter | Focus | Playable material |
| --- | --- | --- |
| I — Small Change | Ordinary life | Jobs, relationships, errands, stability and the workshop sale |
| II — Finding the Circle | Rediscovering purpose | Learning, rehearsals and first events |
| III — Big Noise | Recognition | Rivalries, bookings and travel |
| IV — Small Print | MadBull’s influence | Sponsorship obligations and difficult choices |
| V — What We Built | Ownership and legacy | Championship and relationship consequences |

- [ ] Build a small connected neighbourhood with home, workshop, food stop, petrol station, scrapyard, parts supplier, The Yard and short connecting roads. Start with the workshop, home and food stop.
- [ ] Add walking, interaction, vehicle entry and exit, ordinary driving rules, dialogue cameras, subtitles and campaign checkpoints.
- [ ] Give recurring characters routines and changing conversations. Use the existing [Yard world](../src/yard-world.ts), [local activity](../src/yard-life.ts) and [pedestrians](../src/yard-walkers.ts) as starting points.
- [ ] Make rehearsal, promises, shared recognition and sponsorship decisions affect available routines and future conversations. Explain a partner’s refusal before an event and preserve a valid solo path.
- [ ] Let an empty passenger seat after a disagreement carry emotional weight. Keep driving behaviour predictable.
- [ ] Connect vehicle ownership and workshop finances to people and memories. Test saving and reloading across consequential decisions.

### Phase 5 — Expand the world

**Success test:** Each expansion changes what the player can do or how a familiar relationship develops, and the reference experience still meets its performance targets.

- [ ] Add venues with distinct judging priorities, connected neighbourhoods, day and night events and weather.
- [ ] Expand the campaign and rival arcs using established mission and save systems.
- [ ] Explore shared challenges, leaderboards and multiplayer after establishing comparable rules and reliable replays.
- [ ] Optimise per platform and revisit engine choice using an equivalent playable scene.

## Performance and engineering

### Proposed budgets

| Measure | Initial target |
| --- | --- |
| Standard desktop | Sustained 60 FPS, approximately 16.67 ms per frame |
| High-end desktop | 120 FPS where supported |
| Supported mobile | Stable 30–60 FPS, with an explicit target per device tier |
| First playable session | Under 10 seconds on a documented reference connection |
| During play | No visible stalls during streaming, smoke or crew activation |

- [ ] Record hardware, browser, graphics preset, resolution, network conditions and cold versus warm cache. Measure time to first controllable frame, crew readiness, frame-time percentiles, memory and draw calls.
- [ ] Profile [scene loading and rendering](../src/scene.ts). Check parallel Yard car loads, shader compilation, shadow resolution, the 2048² skid texture uploads and the smoke pass.
- [ ] Evaluate GPU-compressed textures, distance-based vehicle and character detail, adaptive graphics, dynamic resolution and staged loading against those measurements.
- [ ] Automate browser checks for startup, first drive, pause, retry, venue change, asset failure, results and replay. Keep the simulation and geometry tests.
- [ ] Resolve the outstanding character distribution questions in [asset attribution](../public/assets/ATTRIBUTION.md) early. Track provenance and permissions for models, characters, music, textures and branding before investing in final assets.

### Code organisation

Keep the fixed-step simulation independent of rendering. Move responsibilities out of [main.ts](../src/main.ts) and [scene.ts](../src/scene.ts) incrementally as features need clearer boundaries.

| Area | Responsibilities |
| --- | --- |
| Core | Game loop, state, input, assets and saves |
| Vehicles | Handling configuration, physics, suspension and tyres |
| Gameplay | Scoring, challenges, performances and progression |
| Characters and world | Rigs, contact, animation, crowds and venues |
| Campaign | Dialogue, missions, relationships and consequences |
| Presentation | Cinematics, audio, rendering, replay and UI |

### Engine decision

Keep Three.js for the next milestone. It preserves browser delivery, rapid iteration and the existing gameplay investment. If premium PC or console delivery, large explorable environments and cinematic character production become core requirements, build the same short scene in Unreal Engine 5. Compare frame times, content iteration, animation tooling, deployment and migration cost before committing to a rewrite.

### Creative references

Use automotive detail, expressive scoring, environmental storytelling and Johannesburg’s cultural specificity as separate quality benchmarks. The original review cited *Gran Turismo*, *Tony Hawk’s Pro Skater* and *Red Dead Redemption 2* for those first three qualities. SPIN’s own identity comes from its setting, crew and the cost of success.

## Progress log

Add a row after each milestone. Link the build, test output, clip or playtest notes that support the decision.

| Date | Build or milestone | Evidence and decision | Next check |
| --- | --- | --- | --- |
| 2026-12-18 | v0.3.0 review | 200 tests passed, typecheck and build passed, held spin scored 132,315 with 129 shows pending | Reproduce scoring, test crew availability and profile real devices |
