# SPIN asset credits

## Recorded driving audio

- **BMW 320 1988..wav** — ninebilly. Source: https://freesound.org/people/ninebilly/sounds/173005/ . **CC0 1.0**, https://creativecommons.org/publicdomain/zero/1.0/ . HQ MP3 preview used to derive `audio/idle.wav` (2.8–4.6 s), `audio/mid.wav` (8.5–9.6 s) and `audio/engine.wav` (18.4–19.55 s).
- **Car tire squeal skid loop** — audible-edge (Tom Haigh), loop edit/submission by qubodup. Source: https://opengameart.org/content/car-tire-squeal-skid-loop . Used under **CC BY 3.0**, https://creativecommons.org/licenses/by/3.0/ . Delivered as `audio/tyres.wav`.
- Adaptations by SPIN: mono 44.1 kHz PCM conversion; related engine-band extraction, high/low-pass EQ, RMS level matching with peak headroom, runtime seam crossfades, load/RPM crossfades, smoothed pitch/filter/gain, filtered rubber scrub and road layers. Engine bands share one BMW recording across the garage; these are not individual recordings of each selectable car. The previous qubodup engine and domasx2 idle sources remain in the local source archive but are no longer delivered.
- Rebuild: `node scripts/build-audio.mjs` (FFmpeg required). Delivery checksums and source paths: `audio/manifest.json`.

## Interface type and imagery

- **VT323** — Peter Hull, SIL Open Font License 1.1. Bundled font and full notice: `fonts/VT323.ttf`, `fonts/OFL-VT323.txt`. Source: https://github.com/google/fonts/tree/main/ofl/vt323 .
- `ui/detail-*.webp`: greyscale crops of SPIN's rendered E30 asset, derived from Martin Trafas' model credited below; CC BY 4.0.
- Interface direction inspired by Codrops' *Clip Menu with GSAP EaseReverse*: https://tympanus.net/Development/EaseReverseClipMenu/ . SPIN implements its own CSS clip transitions, bracketed menus and instrument layout; no reference-site images, font files or JavaScript are bundled.


Assets are bundled locally. The game does not contact asset providers during play.

## [FREE] BMW M3 E30 — Martin Trafas

- Source: https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422
- Author: Martin Trafas
- License: **Creative Commons Attribution 4.0 International (CC BY 4.0)** — https://creativecommons.org/licenses/by/4.0/
- Artist-provided Blender source and textures: https://drive.google.com/file/d/1Q90hgp1deq4El61YaqiDfI7eSyEpCtjE/view
- Adapted file: `models/e30.glb`
- Changes by SPIN: rebuilt glTF-compatible PBR materials using the artist's textures; resized/compressed textures; mesh compression and tangent generation; removed the presentation floor/lights and small separate caliper decals; reset posed front-wheel steering; added named steering/rolling pivots and driver/perch sockets; opened the positive-X front side window for the stunt; added runtime paint selection.
- Source archive SHA-256: `5d21fb238d02fb6c9a10f53e9b790f6a9924616071c3eab90c3027505d1f0828`

The model depicts a BMW M3 E30. SPIN's handling and pit setup are fictionalized, not factory specifications. No endorsement or affiliation with the manufacturer or asset artist is claimed. The asset's CC license does not grant trademark rights.

## Imperfect Black BMW E36 — Xali

- Source: https://blendswap.com/blend/24561
- Author: Xali.
- License: **CC-BY**, as stated on the source listing; the listing does not specify a version. The separate CC0 comment is not used as the license grant.
- Adapted file: `models/e36.glb`.
- Changes: metre-scale normalization; conversion of older Blender shaders to glTF PBR; texture resizing/WebP compression; bounded mesh simplification and Meshopt compression; positive-X front-window opening; separate steering/rolling pivots and fixed brake calipers; driver/window sockets and runtime paint.
- Preserved source SHA-256: `58f717bf79855e6739eb6f09fdd41414ac80916f11847ae27c8a1834d7576b02`.

## BMW test 1972 2002TI Turbo Special — CloudHubOmniTeam

- Source: https://sketchfab.com/3d-models/bmw-test-1972-2002ti-turbo-special-ab28f3ff2f4049d19b836a412c8c1a9d
- Author: CloudHubOmniTeam (`cloudhub`).
- License: **CC BY 4.0** — https://creativecommons.org/licenses/by/4.0/
- Adapted file: `models/bmw-2002.glb`.
- Changes: normalized ground/axle origin; grouped static parts; separate wheel steering/rolling pivots and fixed calipers; opened both copies of positive-X front-window glass; selectable paint; driver/window sockets; corrected exported wheel UV references; bounded mesh simplification, tangent generation, WebP textures and Meshopt compression.
- Preserved source SHA-256: `f73a9e9fe1f8200eed5c18826fd6cf9dfedf27d5478befb5562e0bb5ebef2ff2`.

## BMW 525i E34 — Uralvagonzavod

- Author: Uralvagonzavod, https://sketchfab.com/UVZZZ .
- Source: https://sketchfab.com/3d-models/bmw-525i-e34-project-zomboid-c65aa3b7687d4f5dbbabdfad0b7816bb
- License recorded in supplied GLB: **CC BY 4.0**, https://creativecommons.org/licenses/by/4.0/ .
- Adapted file: `models/e34.glb`.
- Changes: isolated closed driving assembly; normalized wheelbase/ground; isolated wheels and added rolling/steering pivots, driver/window references and paint; opened front windows; converted unlit materials for yard lighting; compressed geometry and textures. Supplied open-door/bonnet/boot assemblies remain in source only.

## 2017 Pandem BMW E30 v1.5 bodykit — Ddiaz Design

- Author: Ddiaz Design, https://sketchfab.com/ddiaz-design .
- Source: https://sketchfab.com/3d-models/2017-pandem-bmw-e30-v15-bodykit-776628e54c494c42b730282d58d09114
- License recorded in supplied GLB: **CC BY 4.0**, https://creativecommons.org/licenses/by/4.0/ .
- Adapted file: `models/e30-pandem.glb`.
- Changes: metre-scale conversion, wheel/steering pivots and fixed calipers, front-window opening, driver/window references, paint selection, WebP and Meshopt compression.

## Authored workshop equipment — CC BY 4.0

License recorded in supplied GLBs: https://creativecommons.org/licenses/by/4.0/ .

- **Tool Cabinet** — Marcin.Kwiatkowski, https://sketchfab.com/Marcin.Kwiatkowski .
  Source: https://sketchfab.com/3d-models/tool-cabinet-710adec44e8045cd88367a19f95ca225 .
  File: `models/tool-cabinet.glb`.
- **Patriot WO 6-180 Air Compressor** — Arsen Ismailov, https://sketchfab.com/fdgasd7 .
  Source: https://sketchfab.com/3d-models/patriot-wo-6-180-air-compressor-4dcc9d376c1e48a782f3987900ad77c1 .
  File: `models/compressor.glb`.
- Changes: scale/ground normalization, material/UV export correction, embedded WebP textures and Meshopt compression.

## Eric — Renderpeople rigged sample

- Source: https://renderpeople.com/free-3d-people/ ; sample archive: https://renderpeople.com/sample/free/renderpeople_free_rigged_people_FBX.zip .
- Author: Renderpeople. Source model: `rp_eric_rigged_001_zup_a.fbx`.
- Adapted file: `models/performer-eric.glb`; playable driver in the local prototype.
- Terms reference: https://renderpeople.com/general-terms-and-conditions/ (version 13.12.2024). Standard Renderpeople terms restrict standalone/easily extractable model redistribution. Public delivery of this browser-extractable GLB is unresolved; the asset is not CC0 or CC-BY.
- Changes: neutral weighted skeleton and mesh retained; normalized to 1.72m; 88 bones including upper/lower arm and leg twist helpers; 20,542 triangles; embedded 2K colour, normal and roughness maps; WebP and Meshopt compression. Runtime adds reversible IK, palm/shoe orientation and twist distribution.
- Delivery SHA-256: `8bbf84527917a6742efee9734f72160a813c4b68a72a093f528cc4b9f9e86e90`.
- The FBX was checksum-verified during recovery from the incomplete source archive; this does not establish completion of the entire archive.

## Animated crew and neighbourhood — source terms unresolved

- **Manuel, Sophia and Nathan** — Renderpeople, https://renderpeople.com/ .
  Files: `models/manuel.glb`, `models/sophia.glb`, `models/nathan.glb`.
  Changes: FBX/glTF conversion, corrected mesh bind-parent transforms, 1.72m reference height, embedded/compressed textures and geometry, named Dance/Idle/Walk clips. Manuel's separate end-bone animation channel is merged into Dance. Runtime uses the weighted skins for passenger poses and authored animation, removes horizontal root travel and adds reversible transfers.
- **Refined Manuel passenger** — derived from the Manuel source above.
  File: `models/performer-manuel.glb`; the original `manuel.glb` supplies Dance animation through a hidden donor rig.
  Changes: locally refined 94,652-triangle mesh, preserved UVs and 69-bone hierarchy, interpolated skin weights and twist helpers; 1.72m reference height; three 2K PBR maps; WebP and Meshopt compression.
  Delivery SHA-256: `b29c86f59a50e60cac9f63732818c3d870ed5f39531659b463d199215a6a9e47`. Refinement does not change the unresolved source/distribution terms.
- **Shop and apartment variants** — downloaded architectural archives; author/source listing not recorded.
  Files: `models/shop.glb`, `models/apartments-low.glb`, `models/apartments-mid.glb`.
  Changes: selected meshes, scale/ground correction, zero-alpha material correction and delivery compression.
- These source assets and the refined Manuel derivative are present in the local prototype. Their source terms have **not** been established as CC0, CC-BY or another distribution licence. Obtain the original licence/source records before distributing these assets.
- Other downloaded files remain intake-only. Original downloads are preserved; intake metadata does not itself establish distribution permission.

## Poly Haven models — CC0 1.0

License: https://polyhaven.com/license
CC0 deed: https://creativecommons.org/publicdomain/zero/1.0/

### Concrete Road Barrier — Amal Kumar

Source: https://polyhaven.com/a/concrete_road_barrier
File: `models/concrete-barrier.glb`
Adaptation: simplified mesh with bounded geometric error, generated tangents, Meshopt compression, embedded 2K WebP base-colour, normal and packed roughness/occlusion maps. Repeated with instancing in the arena.

### Old Tyre — MP

Source: https://polyhaven.com/a/old_tyre
File: `models/old-tyre.glb`
Adaptation: generated tangents, Meshopt compression, embedded 1K WebP maps; rotated and instanced into tyre stacks.

## Poly Haven surfaces and lighting — CC0 1.0

### Asphalt 02 — Rob Tuytel

Source: https://polyhaven.com/a/asphalt_02
Original physical coverage: 3 × 3 metres.
2K JPEG diffuse, OpenGL normal and roughness maps, renamed:
- `surfaces/asphalt-color.jpg`
- `surfaces/asphalt-normal.jpg`
- `surfaces/asphalt-roughness.jpg`

### Concrete — Rob Tuytel

Source: https://polyhaven.com/a/concrete
Original physical coverage: 4 × 4 metres.
2K JPEG diffuse, OpenGL normal and roughness maps, renamed:
- `surfaces/concrete-color.jpg`
- `surfaces/concrete-normal.jpg`
- `surfaces/concrete-roughness.jpg`

### Kiara 7 Late-Afternoon — Poly Haven

Source: https://polyhaven.com/a/kiara_7_late-afternoon
2K Radiance HDR environment, renamed `surfaces/afternoon.hdr`.

Poly Haven source downloads were checked against the MD5 values in its file API.
Optimized model sizes, geometry counts and SHA-256 checksums are recorded in `models/manifest.json`.
## Microsoft Rocketbox characters — MIT

- Source: https://github.com/microsoft/Microsoft-Rocketbox
- Original character artists: Rocketbox; released by Microsoft.
- Copyright (c) 2020 Microsoft. Full MIT notice: [Microsoft-Rocketbox-MIT.txt](licenses/Microsoft-Rocketbox-MIT.txt).
- Pinned source revision: `0943055db6ec570bcef9f2c8b41c9e5467c808f9`.
- Selected source models: Female_Adult_01, Female_Adult_03, Female_Adult_08, Female_Adult_13, Male_Adult_09, Male_Adult_12, Male_Adult_17 and Male_Adult_18.
- Adapted files: `models/people/*.glb`; Male_Adult_12 supplied the earlier driver and remains part of the neighbourhood cast. The current playable driver is Eric, recorded above.
- Changes: restored source colour/opacity textures; converted FBX skinning to glTF; normalized standing height to 1.72 m; compressed geometry and embedded 1K WebP textures; converted hair opacity to alpha masking. Source normal maps are retained in the preparation inputs but are not used in the current character materials.
- Runtime adaptations: corrected hip parenting while preserving the bind skin; inverse-kinematic seated/window poses and three perch routines; eight baked GPU morph poses with individual spectator timing; instanced distribution with varied heights and orientations; animated gate visitors and security.
- Source downloads are checked against pinned Git blob hashes. Delivery sizes, counts and SHA-256 checksums: `models/people/manifest.json`.

Remaining background scenery, sky setup, smoke and contact-shadow textures are procedural SPIN content.
