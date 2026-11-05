# Authored asset pipeline

## Delivery

Production assets live in `public/assets/`, are copied by Vite to `dist/assets/`, and use the application's base URL. No model CDN or remote decoder is required. Source files and offline previews live in the ignored `assets-source/` directory; keep the original downloads intact.

- `models/e30.glb`: Martin Trafas' E30, CC BY 4.0; ~5 MB.
- `models/e36.glb`: Xali's Imperfect Black BMW E36; source listing says CC-BY without a version; ~2.52 MB.
- `models/bmw-2002.glb`: CloudHubOmniTeam's BMW test 1972 2002TI Turbo Special, CC BY 4.0.
- `models/e34.glb`, `models/e30-pandem.glb`: Uralvagonzavod's E34 and Ddiaz Design's Pandem E30, CC BY 4.0 recorded in supplied GLBs.
- E30 loads at startup. The other four cars load on selection and are cached in memory; switching preserves paint and resets driver, friend, wheels and skid history. Play is locked during loading; a failed selection retains the current car and can be retried.
- `models/manuel.glb`, `models/sophia.glb`, `models/nathan.glb`: weighted Renderpeople characters with Dance, Idle and Walk clips; source terms remain unrecorded.
- `models/tool-cabinet.glb`, `models/compressor.glb`: authored workshop equipment, recorded CC BY 4.0.
- `models/shop.glb`, `models/apartments-low.glb`, `models/apartments-mid.glb`: downloaded architecture; author and distribution terms remain unrecorded. These and the Renderpeople models are local-prototype assets.
- `models/concrete-barrier.glb`, `models/old-tyre.glb`: Poly Haven scans, CC0.
- `models/people/*.glb`: eight Microsoft Rocketbox characters, MIT; ~4.24 MB combined, ~0.25–0.74 MB each.
- The car and its ~2.13 MB Eric driver gate Play, with a 45-second timeout and visible reload error. Scenery, Manuel and all eight Rocketbox crowd models load independently. Rocketbox `Male_Adult_12` still supplies the gate actors.
- Full credits: `public/assets/ATTRIBUTION.md`. Retain `public/assets/licenses/Microsoft-Rocketbox-MIT.txt` in every distribution.
- Manifest files record byte sizes, triangle counts, source references and SHA-256 checksums.

## Prepare the vehicle and scans

Requires installed Blender and `npm install`. Source locations are listed in `scripts/build-assets.mjs`; download from the credit links and retain the artist's Blender folder structure.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python scripts/prepare-car.py
node scripts/build-assets.mjs
```

The Blender script loads with source scripts disabled. It rebuilds PBR materials, opens both front windows for the driver and passenger, resets source wheel posing and adds game pivots. It never saves over the artist's source. The packaging script generates MikkTSpace tangents, simplifies the repeated barrier, compresses textures to WebP and geometry with Meshopt. E30 geometry is not simplified.

### Prepare the additional garage cars

Preserve the supplied E36 as `assets-source/e36/original.blend` and BMW 2002 as `assets-source/bmw-2002/original.glb`. Their separate preparation script opens both front windows, converts materials, normalizes scale and adds wheel/driver nodes. For the 2002, select all four front `Glass_EEVEE` panes by base object name (`Object_5`, `Object_7`, `Object_9`, `Object_10`); rear glazing stays intact.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python scripts/prepare-garage.py -- e36
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python scripts/prepare-garage.py -- bmw-2002
node scripts/build-assets.mjs e36 bmw-2002
```

Selective builds preserve other manifest entries. The 2002's joined wheel materials export an implicit UV index of -1; packaging resolves this to the existing TEXCOORD_0 before pruning. Both new cars preserve their authored front calipers outside the rolling hierarchy; neither source supplies separate rear calipers. E36 has no modelled underside.

### Expansion cars, crew and scenery

Keep the expansion originals at the paths in `scripts/prepare-expansion-cars.py` and `scripts/prepare-expansion.py`. Run preparations before packaging, using Blender's Python exit code so failed exports fail the command:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/prepare-expansion-cars.py -- e34
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/prepare-expansion-cars.py -- e30-pandem
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/prepare-expansion.py
node scripts/build-expansion.mjs
```

Both expansion scripts support asset IDs for selective work; for example, `node scripts/build-expansion.mjs e34 e30-pandem`. **Serialize packaging:** `build-assets.mjs` and `build-expansion.mjs` update the same model manifest. Selective builds preserve unrelated entries.

E34 uses the closed-body driving assembly; source open-panel assemblies remain source-only. Preparation converts its unlit source materials into scene-lit PBR. Both expansion cars preserve the wheel/driver contract. Architectural materials restore appropriate alpha behaviour rather than treating whole walls as transparent.

The Renderpeople skins retain authored Dance / Idle / Walk clips. Packaging merges Manuel's unique extra end-bone channel **and its sampler** into one valid Dance clip (208 tracks, approximately 44.7 seconds). Sophia's Idle is approximately 20.4 seconds; Nathan's Walk is approximately 2.3 seconds with 2.618 m of source forward travel. `YardActor` removes horizontal root motion at runtime and matches walk cadence to oval speed; it retains authored vertical jumps. `CharacterRig` accounts for the exported bind-parent transforms and joint aliases.

`FriendRig` uses one visible skin for seating, reflected passenger-side stunt routes, transfer, walking and dance. Authored dance joints blend into the game-authored exit route. Solve IK before reflecting the passenger frame; decomposing reflected transforms during IK reverses joint axes. Fall motion detaches the same skin while preserving its world-space pose, then restores the original parent on reset.

### Vehicle node contract

Metres, +Y up, +Z forward, origin at ground. Required nodes:
- `Body`: cosmetic body roll only.
- `Steer_FL`, `Steer_FR`, `Steer_RL`, `Steer_RR`: fixed wheel centres and radius metadata.
- `Roll_*`: wheel geometry below the corresponding steering pivot. Calipers remain on the steering pivot.
- `DriverSocket`: character attachment, parented to Body. Runtime translation: E30 `(0.01, -0.035, -0.06)`, E36 `(0.07, -0.10, 0)`, 2002 `(-0.05, -0.045, 0)`, E34 `(.02, .02, -.055)`, Pandem E30 `(-.015, 0, -.06)`; uniform scale `0.8`.
- `PerchWindow`, `FrontReference`: car-specific fit/orientation markers.
- `BMW_E30_M3_PAINT` or `SPIN_PAINT`: runtime paint material.

Rear axle smoke/skids derive from the wheel pivots. `src/vehicle.ts` owns visual steering/roll and reads simulation state.

## Prepare characters

Source revision: `0943055db6ec570bcef9f2c8b41c9e5467c808f9` of Microsoft-Rocketbox.

```sh
node scripts/fetch-characters.mjs Female_Adult_01 Female_Adult_03 Female_Adult_08 Female_Adult_13 Male_Adult_09 Male_Adult_12 Male_Adult_17 Male_Adult_18
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python scripts/prepare-characters.py
node scripts/build-characters.mjs
```

The fetcher verifies downloaded Git blob hashes and records the source revision. With no model arguments it makes a contact sheet from the source preview images. Preparation preserves the artist's weighted skeleton and geometry, restores texture paths, sets a 1.72 m standing reference height and embeds resized colour/opacity maps. Normal maps are retained as source inputs but not currently used. Hair uses alpha masking in the delivery GLBs.

`src/characters.ts` lists the eight Rocketbox crowd IDs and selects `performer-eric` through `DRIVER_MODEL`. `Male_Adult_12` supplies crowd and gate actors. `CharacterRig` clones skeletons with `SkeletonUtils`, normalizes joint-name lookup and aims joint-to-child vectors without assuming FBX local axes. Driver animation uses game-defined targets; it is not motion capture.

### Principal performer: Eric

The local prototype uses Renderpeople's neutral rigged Eric sample as the playable driver. Keep the recovered source at `assets-source/performers/candidate/rp_eric_rigged_001_zup_a.fbx` with its `tex/` directory. The recovered FBX was checksum-verified; completion of the full downloaded archive has not been established.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/prepare-performer.py -- assets-source/performers/candidate/rp_eric_rigged_001_zup_a.fbx performer-eric
node scripts/build-performer.mjs performer-eric
```

Preparation retains neutral geometry, authored skin weights and 88 bones, including arm/leg twist helpers. It normalizes the standing reference to 1.72m and builds colour, normal and inverted-gloss roughness maps. Delivery contains 20,542 triangles and three 2048px maps, compressed with WebP/Meshopt (~2.13 MB), with no animation clips. Serialize packaging with other model builds because they share the manifest.

Runtime uses eye-line-derived facial aiming, palm roll constraints, upright shoes and upper/lower limb twist distribution. `src/performer-contacts.ts` samples each car independently on both sides. Model-specific skinned shoe and palm undersides are sampled once; fitted contacts are cached by actor, socket and side. `src/car-surfaces.ts` builds an exact upward-triangle X/Z index in the socket frame, shared by both actors. A local Node sample reduced Eric's first E30 fit from 22.6s to 61ms; first fits across the garage measured 3–63ms, and Manuel's fits using the shared index measured 0.7–5.3ms. These are one-off CPU measurements, not browser frame-rate benchmarks. Bonnet feet use the curved bodywork, and the passenger handstand uses roof normals and inboard palm supports. These contact fits do not establish full-body clearance throughout transitions.

The visible passenger is now `performer-manuel`: a locally refined 94,652-triangle skin retaining the original 69-bone hierarchy, UVs, interpolated skin weights and twist helpers. It has three 2K PBR maps and is 3,817,244 bytes. The original `manuel` model supplies the 44.7-second Dance clip through a separate hidden donor rig; matching joint transforms transfer to the refined skin and horizontal root motion is removed. This is same-skeleton transfer, not arbitrary cross-character retargeting.

Rebuild the friend with:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/prepare-friend.py
node scripts/build-performer.mjs performer-manuel
```

`FriendRig` uses the car frame only for attached contacts. Its grounded dance and speed-limited running paths use world-space position and heading. A distance-driven gait, staggered step-down, distributed spine rotation and stable inverted-door return pose avoid towing the friend around with car yaw. Zero-time updates preserve the runner's position, heading and limb pose. `friend-special` previews advance sequentially at 120 Hz to reproduce pursuit and gait history.

Eric's standard Renderpeople terms restrict standalone/easily extractable redistribution; public delivery of a browser-extractable GLB remains unresolved. Manuel's source terms remain unrecorded. See `public/assets/ATTRIBUTION.md` for provenance and checksums.

Crowd skins are baked once into ten poses per model, then drawn with morph-enabled instancing. Each spectator has independent blend weights and timing; movement responds to hype, perching and proximity. Baked positions/normals must use new Float32 buffers: writing metre-space positions into normalized Meshopt Int16 attributes corrupts the mesh. Preserve UVs, materials and skin-transformed normals. There are 240 spectators plus four skinned gate actors. Low graphics disables crowd shadows and updates poses at 20 Hz instead of 30 Hz. CharacterRig reparents the exported thigh joints from Spine to Pelvis in-place so torso lean does not orbit the hip sockets; the bind skin and bone lengths are retained.

## Recorded audio and interface assets

`public/assets/audio/` contains four mono 44.1 kHz PCM WAVs (~622 kB combined) plus source/license/checksum metadata. Rebuild with `node scripts/build-audio.mjs`; FFmpeg and the credited local recordings are required. Idle/mid/high bands derive from ninebilly's CC0 BMW 320 recording; tyre squeal remains audible-edge/qubodup's CC BY 3.0 loop. The build records trim regions, approximate base RPM, EQ, gain and hashes. Runtime processing adds seam crossfades, related RPM bands, smoothed pitch/filter/gain, and separate squeal/scrub/road voices. Numeric checks do not establish listening quality.

`public/assets/fonts/` contains VT323 and its SIL OFL notice. `public/assets/ui/detail-*.webp` contains six greyscale crops of the credited E30 render. Retain the full attribution document with distributions.

## Validate

```sh
node scripts/validate-assets.mjs
npm test
npm run build
```

Validation checks manifest hashes and runs the Khronos validator on raw GLBs and Meshopt-decoded versions. Reports: `assets-source/validation/report.json`. The validator cannot inspect `EXT_meshopt_compression` directly; decoded validation complements the actual Three.js GLTFLoader tests.

Tests decode embedded images with Sharp in Node. They check vehicle pivots, skin weights, height/facing, independent skeletons, crowd bounds, finite positions/normals, driver movement/reset, gameplay, loading timeout and first-drive lesson progression. These do not validate browser image decoding, WebGL shaders, frame rate or physical input.

### Offline art previews

```sh
node --experimental-strip-types scripts/export-character-preview.mjs cast
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python scripts/render-character-preview.py -- cast
```

Replace `cast` with a driver view name and optionally pass pose (0–1), routine (0–4: sill, roof, point, door, bonnet), and any car ID (`e30`, `e36`, `bmw-2002`, `e34`, `e30-pandem`). For example, `node --experimental-strip-types scripts/export-character-preview.mjs e36-lift .62 0 e36` captures the sill crossing. Prefix the name with `crew` to show both occupants or `fall` to show their ejection; a fall also accepts elapsed seconds after the car ID.

```sh
node --experimental-strip-types scripts/export-character-preview.mjs crew-bonnet 1 4 e30
node --experimental-strip-types scripts/export-character-preview.mjs crew-door 1 3 e34
node --experimental-strip-types scripts/export-character-preview.mjs fall-door 1 3 e30 4
node --experimental-strip-types scripts/export-character-preview.mjs friend-transfer .4 0 e30
node --experimental-strip-types scripts/export-character-preview.mjs friend-dance 1 12 e30
```

Friend previews accept transfer progress, dance time and car ID. A name beginning with `friend-special` instead takes elapsed seconds, exclusive index (0–4) and car ID; for example, `node --experimental-strip-types scripts/export-character-preview.mjs friend-special-handstand 4 3 e30`. Driver previews and the clearance audit default to `DRIVER_MODEL`; `PERFORMER_MODEL` can override single-driver views and the audit. Pass the same view name to the Blender renderer. Outputs contain the actual Three.js-decoded and posed vertices under `assets-source/characters/preview/<view>/`. Blender lighting/material approximation is not the game's renderer.

Run the door-clearance audit after changing the choreography:

```sh
node --experimental-strip-types scripts/check-driver-clearance.mjs > assets-source/characters/preview/clearance.json
```

Pass `e36` or `bmw-2002` after the script name to audit another car. The audit refreshes world matrices and skeletons before CPU skinning, raycasts door materials (including the 2002's Leather_2 interior trim), and checks 101 exit plus 101 returning poses per routine. Each report records its car-space bounds and counts candidate, paired-surface and skipped vertex checks.

Historical results for the original three routines and older assets: E30 had 1,932 paired checks with zero flagged intersections; BMW 2002 had 2,862 with zero. These counts do not establish clearance for the rebuilt models, door/bonnet routes or passenger choreography. E36 has **zero paired checks**, with 9,078 single-surface samples skipped because its door lacks an inner surface. Its zero flagged count is not a clearance result. Single/absent surfaces are never counted as cleared. Reduced motion is enabled; roof, pillars, triangle-edge crossings and continuous collision are excluded. Use these reports alongside visual inspection.

### Refined performer review — 3 November 2026

The final full-suite run before recliner fitting passed 150/150 checks. After that fit, the new roof-support regression and the existing five-show/five-car continuity regression passed, followed by a successful TypeScript/production build.

- `clearance-refined-e30-v2.json`: 1,010 sampled exit/return poses; 31,674 candidate vertices, 5,514 paired-surface checks, 10,448 single-surface and 15,712 absent-surface skips. Corrected door/bonnet knee timing and ankle lift removed the sampled leg/shoe intersections. Finger/thumb intersections remain, with maximum sampled penetration 0.029663m, down from 0.058233m. This remains a bounded door-region audit, not continuous full-body collision validation.
- `refined-support-pursuit.json` records the **pre-fit** recliner problem and the grounded-pursuit audit. With a car translating at 12m/s and turning at 0.4rad/s, measured grounded root speed stayed at or below 7.5m/s for Running Boards/Pirates Lap and 3.6m/s for the finale on every car. Attach/detach blends are excluded.
- `src/crew-roof-support.ts` now fits the actual reclined skin to each roof once and caches the result per passenger/socket. The complete peak pose translates together, preserving limb lengths. `tests/crew-roof-support.test.ts` checks all covered skin vertices at the held pose, with 0.003 socket-metre minimum clearance, independent Three.js raycasts at the nearest contacts, and reattachment after car movement. Transition clearance is not implied.
- `friend-special-reviewed-{0,2,4}-<car>` contains sequentially advanced roof, runner and head-down previews across all five cars. `friend-special-fitted-roof-<car>` supersedes the earlier recliner renders. `crew-refined-door-<car>` covers the held two-person door pose.
- The 25 delivered assets validate with zero raw and zero decoded errors; each validation pass retains 50 source-derived warnings. Refined Manuel attribution and its SHA-256 are recorded in `public/assets/ATTRIBUTION.md`.

External Chrome completed the live 16-second finale with scheduler-seeded eligibility: progressive smoke concealment, retained scenery, inverted reveal, a 20m forward launch reaching 10m/s and 60 cred on completion. Contradictory driving/stunt/restart/navigation input could not cancel it; pause and focus loss froze it. No console warnings/errors or WebGL errors were observed in that review.

A subsequent short paused-state render sample at 1200×888 CSS / 2400×1776 canvas pixels, high graphics, measured 90 frames each: ordinary scene 8.8ms median / 17.2ms p95; peak smoke 17.5ms / 25.6ms. This isolates rendering with frozen simulation; it is not a sustained gameplay benchmark. The earlier live sample during concurrent offline workloads was substantially slower (85.5ms median / 100.6ms p95).

### Bill$ N Smoke venue preview

```sh
node --experimental-strip-types scripts/export-venue-preview.mjs
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --disable-autoexec --python scripts/render-venue-preview.py
```

Exports the actual `src/venue-scene.ts` geometry to `assets-source/venues/preview/bills-smoke/`, including all 1,464 fitted fallback tyre instances and spectator fence lines. Blender shares mesh data between instances and preserves their transforms. The offline render approximates daylight, sign fonts and materials; the streamed tyre scan, crowd, rubber marks and UI are excluded. It checks layout and silhouettes; live switching, WebGL batching, performance and controls require browser review. The browser paints its own MadBull calf/spoon signs at runtime, reusing textures for repeated copy.

## Remaining 3D replacement audit

The car, people, barriers and tyre stacks now use authored assets. Review the remaining geometry by visual prominence:
1. Parked minibus and container venue building: replace with licensed, geographically appropriate models.
2. Grandstands, floodlights and railings: authored modular venue kit, maintaining scale and batching.
3. Skyline buildings and cooling towers: authored regional landmarks/LODs once a venue direction is settled.
4. Keep the ground/ring meshes, sky, smoke sprites and skid overlay as rendering/effect systems; improve their art inputs when needed.

Avoid returning to procedural face/body/car-detail generation. Prioritize local artist collaboration for clothing, venue identity and character animation. Asset swaps must preserve simulation coordinates, camera readability and delivery budgets.
