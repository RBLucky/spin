# SPIN — vehicles with a past

Creative consultation · intake inspected 18 November 2026; story placement revised 19 November 2026  
Companion to [CREATIVE-DIRECTION.md](CREATIVE-DIRECTION.md). Part One now establishes past, present life, relationships and stability before a rupture; competition and the duo's spinning career begin in Part Two.

## What was inspected

Read the JSON headers of 19 BMW/Volkswagen GLBs in `/Users/lucky.nkosi/Downloads`; confirmed the E36 Blender source also exists. Extracted file sizes, mesh primitive/accessor counts, material counts, animation names, embedded source/licence metadata and runtime-node presence. This is an intake audit, not visual inspection, a full glTF validation, or proof of commercial clearance. Unrelated Downloads content was not opened.

All 19 GLBs lack the exact required SPIN runtime nodes (`Body`, `DriverSocket`, `Steer_*`, `Roll_*`). All report no external image/buffer URIs. Several are sources for cars already delivered by the project, rather than additional playable cars.

Triangle figures below sum triangle-mode mesh primitives once each. They are source mesh totals, not active-scene, instanced, shadow-pass or measured GPU costs. MiB means 1,048,576 bytes. Licence labels are embedded claims; confirm provenance and applicable terms before choosing release assets. Renaming a vehicle does not change its source-asset licence.

## Story casting

A car should answer four questions: who owns it, who maintains it, who may borrow it, and what it would cost emotionally to sell it.

| Download filename | MiB / mesh triangles | Embedded licence | Proposed role and production decision |
| --- | --- | --- | --- |
| `1973_bmw_3.0_csl.glb` | 5.70 / 86,494 | CC BY 4.0 | The Chairman's heritage showpiece. A restoration invoice reveals who actually built the collection. Strong early collector-scene candidate: 48 primitives, 18 materials; stage as a parked hero before stunt fitting. |
| `1974_volkswagen_golf_mk1_lp.glb` | 46.18 / 29,578 | Sketchfab Standard | Naledi's dependable daily and parts runner. A quiet late-night drive can carry more romance than a supercar reward. Only seven materials but a large delivery source; inspect/rescale textures before packaging. Confirm acquired licence terms. |
| `1979_bmw_m1.glb` | 18.30 / 354,631 | CC BY-NC-SA 4.0 | The glass-case aspiration: valuable because everyone agrees it must never be used. Centrepiece of a collector's choice between sale and a living exhibition. Obtain commercial permission or commission a replacement for release. |
| `1988_bmw_m3_evolution_ii_e30.glb` | 5.10 / 54,989 | CC BY-NC-SA 4.0 | A rival's carefully preserved old build. A restrained silhouette can signal mastery. 468 primitives despite modest triangle count; merge within moving-part boundaries. Additional permission/replacement needed for commercial use. |
| `1990_bmw_m3_sport_evolution_e30.glb` | 17.88 / 260,089 | CC BY-NC-SA 4.0 | A collector-owned, condition-controlled loan: player access is not ownership. 1,503 primitives make raw import especially unsuitable. Defer until the role justifies preparation and commercial permission/replacement. |
| `2010_dtm_fiberwerkz_bmw_m3_e30_widebody_kit.glb` | 5.63 / 70,801 | CC BY-NC-SA 4.0 | The rival's evolution after signing a sponsor. Bodywork tells a relationship story before dialogue does. 459 primitives; could instead commission bodywork on an already prepared base. |
| `2017_pandem_bmw_e30_v1.5_bodykit.glb` | 6.18 / 80,351 | CC BY 4.0 | Source family already represented by playable `e30-pandem`. Use the existing delivery model for the crew's first visibly successful build or a rival loan. This does not require another source import. |
| `2023_bmw_m2_g87_adro_carbon_fiber_aero_body_kit.glb` | 15.36 / 271,731 | CC BY 4.0 | MadBull's sponsor loan: immaculate, desirable, contractually revocable. Recommended first genuinely new drivable hero after optimisation. 58 primitives/27 materials; create handling and stunt capability profiles. |
| `2024_vorsteiner_bmw_g87_m2_vrs_aero_body_kit.glb` | 15.54 / 280,629 | CC BY-NC-SA 4.0 | A higher-tier campaign fleet or celebrity appearance car. Similar dramatic role to the ADRO; defer the duplicate role until commercial permission and distinct gameplay justify it. |
| `2026_bmw_m2_cs.glb` | 16.99 / 275,823 | CC BY-NC-SA 4.0 | The sponsored champion's temporary throne. One embedded animation appears door-related by name; actual channels and usability were not inspected. Reserve for later after permission/replacement. |
| `bmw_525i_e34__project_zomboid.glb` | 4.60 / 37,890 | CC BY 4.0 | Source already represented by playable `e34`. Workshop loaner, family errand car and everyday dignity. First story slice can use this without a new car pipeline. |
| `bmw_cabriolet_baur.glb` | 20.72 / 560,411 | CC BY 4.0 | Leila's self-funded restoration and wedding-hire side business. Makes glamour into labour, autonomy and taste. Heavy geometry; start parked and optimise. Its roof needs bespoke stunt capabilities rather than automatic sedan choreography. |
| `bmw_e24_635csi.glb` | 16.36 / 278,860 | CC BY 4.0 | The Chairman's recognisable personal car. Arriving in it signals borrowed access to rooms the player could not previously enter. Parked hero first; 164 primitives/36 materials. |
| `bmw_e39_free.glb` | 10.16 / 286,684 | CC BY 4.0 | Uncle Sol's personally owned executive sedan. A later voluntary sale could make an offer of help tangible; it is not silently transferred with the workshop operation. 61 materials: reduce material cost as well as geometry. |
| `bmw_m3_coupe_e30_1986.glb` | 10.71 / 272,288 | CC BY-NC 4.0 | An older crew's memory car. For production, an authored condition/paint variant of the existing playable E30 can tell this story more economically; commercial permission needed for this source. |
| `bmw_m5_e34.glb` | 26.14 / 292,575 | CC BY-NC 4.0 | The beloved heavyweight of a successful local promoter. Treat as a named person's car, not automatically a faster `e34`. 84 materials; defer pending permission/optimisation. |
| `bmw_test_1972_2002ti_turbo_special.glb` | 11.27 / 177,021 | CC BY 4.0 | Source already represented by playable `bmw-2002`. A regular customer's treasured build; its Part One collection and return establish care, workmanship and clear ownership. |
| `volkswagen_crafter.glb` | 42.21 / 996,074 | Sketchfab Standard | The crew's livelihood: tools, tyres, merchandise and equipment transport. Seven named door clips offer promising loading-scene staging, not yet tested. Nearly a million source triangles; major optimisation/replacement before gameplay. Confirm licence. Never treat it as a minibus-taxi substitute by default. |
| `volkswagen_golf_gti_2025.glb` | 24.75 / 371,637 | Sketchfab Standard | A presenter/influencer's daily, whose instalment costs explain commercial compromises. Twelve named clips include doors, sunroof and interior actions; channel validity not tested. 52 materials. Start with a parked cameo and confirm licence. |
| `Imperfect Black BMW E36.blend` | 34.44 MiB / not parsed | Project records CC-BY, version unspecified | Existing `e36` source, file existence/size checked only. Make the delivered E36 Tasneem's competition car. No need to re-open or execute the Blender source for this consultation. |

There are eight GLBs labelled CC BY 4.0, eight labelled with a noncommercial Creative Commons variant, and three labelled Sketchfab Standard. Metadata is useful triage, not a substitute for source and distribution-term verification.

## Existing garage across the opening two parts

The delivered `src/garage.ts` roster already supplies five templates. Their narrative availability follows the revised opening:

- `e34`: the first ordinary driving job in Part One. Use the same template for a clearly identified historical customer car in the playable past if helpful; distinct instance IDs preserve different ownership.
- `bmw-2002`: a current customer's careful collection/return commission; establishes responsibility and workmanship without performance scoring.
- `e30`: Sol's personally owned car, visible in the background during Part One. Give it the stable instance identity `yard-e30-01`, explicitly excluded from the workshop business sale. Borrowing it for supervised practice becomes a consequential decision in Part Two.
- `e36`: Tasneem's car. She first becomes a substantive character through beginner instruction in Part Two, then a competitive benchmark later.
- `e30-pandem`: a later aspirational build or named rival, outside Part One's playable roster.

The sale affects specified business assets and future work arrangements. Customer cars and personal possessions do not silently become the buyer's property. The separately run Yard arena remains available by agreement with its organisers; selling the workshop does not automatically transfer that venue.

Asset names such as Eric and Manuel are model identifiers, not established fictional character identities. Likewise, an asset identifier such as `e30` should describe a template; it cannot uniquely identify every person's E30.

## Recommended intake order

1. **Use a small subset of the existing garage for the life-first opening.** The E34 and BMW 2002 cover ordinary work; Sol's E30 can appear parked. Part Two activates a prepared E30 for practice and introduces Tasneem's E36. Spend preparation time on a recognisable past/present workshop, ordinary driving and remembered relationships.
2. **ADRO M2:** one aspirational sponsor-loan car with a sharply different narrative role.
3. **E24 or CSL:** one collector-world hero, staged parked initially.
4. **Golf Mk1 and Crafter roles:** valuable additions to everyday life and logistics. Resolve their terms and delivery cost; commission leaner equivalents if necessary.
5. **Baur:** relationship/restoration chain once individual car ownership and borrowed access exist.
6. Add remaining prestige variants only when they have distinct owners, missions or capabilities.

## Three implementation tiers

### Parked story car

Normalised geometry, authored materials, low-cost collision and a persistent owner. May support an interaction camera. No performer fitting or vehicle simulation necessary.

### Driveable road car

Adds wheel pivots, measured footprint, steering/driver socket, a road handling profile and supported seating. It does not need every arena routine. Stock front-wheel-drive Golfs should not silently inherit the current rear-drive spinning behaviour.

### Arena stunt car

Adds prepared open windows, performer contact surfaces, explicit supported routines, crew paths, smoke/skid contacts and per-car regression coverage. Missing roof or bonnet support means the routine is unavailable with a readable explanation.

## Runtime work required

`src/vehicle.ts` enforces `Body`, `DriverSocket`, four steering pivots, four roll pivots and a recognised paint material. Preparation docs additionally define window/front markers, scale, axes and support-fitting conventions. A downloaded GLB being valid does not satisfy this contract.

Current `stepCar()` has shared acceleration/grip/steering constants; `World.configureSimulation()` supplies footprint, obstacles, boundary and crew art availability. Add per-template handling deliberately, starting with a baseline-preserving default. Do not claim that adding an M2 mesh creates M2 behaviour.

Persist car instances separately from templates: owner, keeper, paint, condition, modifications, access terms and location. Retain the previous usable car if a new one fails to load. Define zone-level asset release and shared-resource ownership before filling every location with cached hero models.

## Yard background cars (parked and ring-road traffic)

All 19 Downloads GLBs above, plus the 17 later vehicles in the table below, now appear as non-driveable scenery in the Yard: 231 event-field cars, 257 township plot cars, the ring-road sedans and the ring-road taxis. These are the parked-story-car tier only, with no vehicle contract, handling or performer support. Vehicles longer than 6.2 m or wider than 2.5 m (`PARK` in `src/yard-world.ts`: the Isuzu Elf and Triple E) never park and only drive the ring road.

Pipeline (re-run in order after changing a source):

1. `scripts/prepare-yard-cars.py` (Blender): scale to real length, stand upright, nose on glTF +Z, decimate to about 20k triangles. Output: `assets-source/yard-cars/prepared/<id>.glb`. Orientation was verified numerically (roof/sill width, ground contact, light materials, red lamp faces, door mirrors). The E39 and Golf GTI need a 180° yaw, and the M2 CS a 180° roll.
2. `scripts/bake-yard-car-lods.py` (Blender): bake texture and material colour into vertex colours, split into `YardPaint`, `YardChrome` and `YardGlass` groups, and decimate to a mid (about 6k triangles) and far (about 1.2k triangles) LOD.
3. `scripts/build-yard-cars.mjs`: WebP textures, meshopt compression and the group finishes, writing `public/assets/models/yard-cars/<id>[-mid|-far].glb` and their manifest records (`author`, `license`, `url`, `commercial`).

Multi-vehicle packs keep one named node per Yard id (optional sixth field in `CARS`). Packs that park cars at an angle are turned to their tightest footprint first. Tall vehicles (`TALL`: Elf, Triple E, HiAce ambulance) keep their glTF up axis. The 2005 HiAce, ambulance, 2016 Hilux, Elf and Triple E need a 180° yaw. When the seam-aware far simplify stalls, `build-yard-cars.mjs` falls back to sloppy simplify, kept only while the used bounds stay within 3 cm of the mid LOD.

At runtime `Scene.loadYardCars()` streams the 72 LOD files after the playable car arrives, and `YardWorld.useCarModels()` instances them, so there are at most three draw calls per model and LOD. If any model fails to load, the remaining ones are used; if none load, the box stand-ins stay.

| Yard id | Model | Author | Licence | Commercial use |
|---|---|---|---|---|
| `csl` | [1973 BMW 3.0 CSL](https://sketchfab.com/3d-models/1973-bmw-30-csl-dfe78b060e0e4f39a14f3326ca9e0fab) | Car design (AnswerBlue38) | CC BY 4.0 | Yes |
| `golf-mk1` | [1974 Volkswagen Golf Mk1 (LP)](https://sketchfab.com/3d-models/1974-volkswagen-golf-mk1-lp-2193b76ebc66474a8dac01242014c911) | KrStolorz (Krzysztof Stolorz) | Sketchfab Standard | Yes (confirm purchase terms) |
| `m1` | [1979 BMW M1](https://sketchfab.com/3d-models/1979-bmw-m1-381d36aaa42e4a3a88502971f385334f) | Ddiaz Design | CC BY-NC-SA 4.0 | **No** |
| `e30-evo2` | [1988 BMW M3 Evolution II (E30)](https://sketchfab.com/3d-models/1988-bmw-m3-evolution-ii-e30-9099df483850404a8cf94529b3df148b) | Ddiaz Design | CC BY-NC-SA 4.0 | **No** |
| `e30-sport-evo` | [1990 BMW M3 Sport Evolution (E30)](https://sketchfab.com/3d-models/1990-bmw-m3-sport-evolution-e30-99eaf66a49764c13b80bf8145ebefb2d) | OUTPISTON | CC BY-NC-SA 4.0 | **No** |
| `e30-dtm` | [2010 DTM FiberWerkz BMW M3 E30 Widebody Kit](https://sketchfab.com/3d-models/2010-dtm-fiberwerkz-bmw-m3-e30-widebody-kit-272aa2f2a82e4e85bfb9de34877a336f) | Ddiaz Design | CC BY-NC-SA 4.0 | **No** |
| `e30-pandem-kit` | [2017 Pandem BMW E30 V1.5 bodykit](https://sketchfab.com/3d-models/2017-pandem-bmw-e30-v15-bodykit-776628e54c494c42b730282d58d09114) | Ddiaz Design | CC BY 4.0 | Yes |
| `m2-adro` | [2023 BMW M2 G87 ADRO Carbon Fiber Aero Body Kit](https://sketchfab.com/3d-models/2023-bmw-m2-g87-adro-carbon-fiber-aero-body-kit-8cfd37cb5dd14596b88037f88293a96d) | Ddiaz Design | CC BY 4.0 | Yes |
| `m2-vorsteiner` | [2024 Vorsteiner BMW G87 M2 VRS Aero Body Kit](https://sketchfab.com/3d-models/2024-vorsteiner-bmw-g87-m2-vrs-aero-body-kit-0c0fa796ac4842fcbfe87994aba0e2eb) | Ddiaz Design | CC BY-NC-SA 4.0 | **No** |
| `m2-cs` | [2026 BMW M2 CS](https://sketchfab.com/3d-models/2026-bmw-m2-cs-e9cc1241ed1d41dd83b1f10c3fee7d75) | OUTPISTON | CC BY-NC-SA 4.0 | **No** |
| `e34-zomboid` | [BMW 525i E34, Project Zomboid](https://sketchfab.com/3d-models/bmw-525i-e34-project-zomboid-c65aa3b7687d4f5dbbabdfad0b7816bb) | Uralvagonzavod | CC BY 4.0 | Yes |
| `e30-baur` | [BMW Cabriolet BAUR](https://sketchfab.com/3d-models/bmw-cabriolet-baur-cc663d66c6af4acfb224ec50d65904a7) | Configcars / maxipub | CC BY 4.0 | Yes |
| `e24` | [BMW E24 635CSi](https://sketchfab.com/3d-models/bmw-e24-635csi-77de92d93fd44c21a86bfc12c1dbfdab) | Black Snow | CC BY 4.0 | Yes |
| `e39` | [BMW E39 Free](https://sketchfab.com/3d-models/bmw-e39-free-531a5a93da5d493d9918eb36f011c20d) | Black Snow | CC BY 4.0 | Yes |
| `e30-1986` | [BMW M3 Coupe (E30) 1986](https://sketchfab.com/3d-models/bmw-m3-coupe-e30-1986-8fa21fe97a6042a2a09e0b09fd546b91) | Lexyc16 | CC BY-NC 4.0 | **No** |
| `m5-e34` | [BMW M5 (E34)](https://sketchfab.com/3d-models/bmw-m5-e34-10a95624ce5046f5805bd9d17256e033) | temich | CC BY-NC 4.0 | **No** |
| `2002-turbo` | [BMW test 1972 2002TI Turbo Special](https://sketchfab.com/3d-models/bmw-test-1972-2002ti-turbo-special-ab28f3ff2f4049d19b836a412c8c1a9d) | CloudHubOmniTeam | CC BY 4.0 | Yes |
| `crafter` | [Volkswagen Crafter](https://sketchfab.com/3d-models/volkswagen-crafter-647fb3d619c645a4b8e62d80db7cab98) | geyges | Sketchfab Standard | Yes (confirm purchase terms) |
| `golf-gti` | [Volkswagen Golf GTI (2025)](https://sketchfab.com/3d-models/volkswagen-golf-gti-2025-84fe6c2b9feb4c8a854d16f3daf33eab) | geyges | Sketchfab Standard | Yes (confirm purchase terms) |
| `hiace-2005` | [2005 Toyota HiAce](https://sketchfab.com/3d-models/2005-toyota-hiace-c8a13f7fa53e45a2b151339d402f3392) | ActsOfDoge | Sketchfab Standard | Yes (confirm purchase terms) |
| `hiace-2013` | [Low Poly 2013 Toyota HiAce](https://sketchfab.com/3d-models/low-poly-2013-toyota-hiace-f83b4ed4d8534efb81def77b6c1b642d) | Alvin.Woodly | CC BY 4.0 | Yes |
| `hiace-h100` | [1990 Toyota Hiace (H100)](https://sketchfab.com/3d-models/1990-toyota-hiace-h100-1764351001194f66b85c495dd8ce2d71) | ImperialBlue | CC BY 4.0 | Yes |
| `hiace-ambulance` | [Toyota HiAce Ambulance](https://sketchfab.com/3d-models/toyota-hiace-ambulance-1d90b6700bce4c6f9e4aa2a55729f999) | ActsOfDoge | Sketchfab Standard | Yes (confirm purchase terms) |
| `hilux` | [Toyota Hilux](https://sketchfab.com/3d-models/toyota-hilux-417915f419f945c8a424b2a7943eb25a) | David_Holiday | CC BY 4.0 | Yes |
| `hilux-1983` | [Toyota Hilux 1983](https://sketchfab.com/3d-models/toyota-hilux-1983-d874f5e016fe41bd8461adb0c6d41ede) | elkarimeldino | CC BY 4.0 | Yes |
| `corolla-e80` | [low-poly Toyota Corolla E80 Sedan](https://sketchfab.com/3d-models/low-poly-toyota-corolla-e80-sedan-6254cf268d9b46f79dd2a6511e153891) | D_U | CC BY 4.0 | Yes |
| `lowpoly-sedan`, `lowpoly-wagon` | [Lowpoly Sedan & Wagon](https://sketchfab.com/3d-models/lowpoly-sedan-wagon-e11a46478c674b279fe9d299b2125c30) | Han66st | CC BY 4.0 | Yes |
| `isuzu-elf` | [2006 Isuzu Elf](https://sketchfab.com/3d-models/2006-isuzu-elf-a2e86b9db3ff4636a4164de55c4f430e) | ActsOfDoge | Sketchfab Standard | Yes (confirm purchase terms) |
| `defender-130` | [Land Rover Defender 130 Outbound Custom (2024)](https://sketchfab.com/3d-models/land-rover-defender-130-outbound-custom-2024-a7129469a82f45f8bfc082085fbb949d) | geyges | Sketchfab Standard | Yes (confirm purchase terms) |
| `range-rover-svr` | [2016 Mansory Range Rover Sport SVR](https://sketchfab.com/3d-models/2016-mansory-range-rover-sport-svr-23528a98d95a485faa97ed733122a911) | Ddiaz Design | CC BY-NC-SA 4.0 | **No** |
| `triple-e` | [Triple E Commander](https://sketchfab.com/3d-models/triple-e-commander-340bc55b3b8d4882ace2f68a9cec1727) | ActsOfDoge | CC BY-NC 4.0 | **No** |
| `land-cruiser`, `patrol`, `g65`, `sierra` | [4x4 Off- Road Hajwala Pack](https://sketchfab.com/3d-models/4x4-off-road-hajwala-pack-bbe21211166d41578ca51eeb8c1e6e2d) | r34maxpro | CC BY 4.0 | Yes |

**Before any commercial release:** remove or replace the ten non-commercial vehicles (`m1`, `e30-evo2`, `e30-sport-evo`, `e30-dtm`, `m2-vorsteiner`, `m2-cs`, `e30-1986`, `m5-e34`, `range-rover-svr`, `triple-e`). Remove each one's id from `YARD_CAR_MODELS` in `src/yard-world.ts` and delete its files and manifest records. Filter `manifest.json` on `"commercial": false` to find them. The CC BY-NC-SA models also require derivatives to keep that licence. CC BY credits (author, title, link, licence) must appear in the shipped credits screen.

### Minibus taxis

Ring-road taxi slots use the 2005 HiAce, 2013 HiAce and H100 (`TAXI_MODELS`), each with an instanced gold stripe. If none of them load, the box taxis stay. The ambulance only parks. The Crafter is a panel van and is never used as a taxi substitute.

Record each new model's licence from its download page in `assets-source/intake/downloads.json` (`scripts/inventory-downloads.mjs ~/Downloads`) before preparing it.

## Yard pedestrians

84 township pedestrians walk rounded loops on the street edge around their blocks, clear of the ring road and the plots (`src/yard-walkers.ts`). They are built from 14 static, unrigged figures:

1. `scripts/prepare-yard-people.py` (Blender): split the pack into 14 people, lower the A-pose arms about the shoulders, and bake two stride shape keys (`stride`, `stride-mirror`). Output: `assets-source/yard-people/citizens.glb`.
2. `scripts/build-yard-people.mjs`: WebP textures, meshopt compression and the manifest record, writing `public/assets/models/yard-people/citizens.glb`.

At runtime the walkers are instanced per body part, and the stride blends through morph targets, so there is no skinning.

| Asset | Model | Author | Licence | Commercial use |
|---|---|---|---|---|
| `yard-people/citizens` | [Citizen NPC Pack 1 Character Lowpoly Mobile](https://sketchfab.com/3d-models/citizen-npc-pack-1-character-lowpoly-mobile-711ee48bcf80426bbf98ad01e1b9da1c) | 00amza | CC BY 4.0 | Yes |

The animated civilian helicopter download (assetfactory, Sketchfab Standard) has an intake record but is not used yet.
