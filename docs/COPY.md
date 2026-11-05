# SPIN — copy guide

## Voice

Original South African observational humour: everyday money pressure meets absurd corporate confidence. Write the detail first, then the quiet sting. Petrol, prepaid electricity, debit orders, a bond instalment and the neighbour with unsolicited rim advice do more work than a pile of slang.

The Yard is warm, skilled and opinionated. MadBull is the galaxy-leading marketer that happens to sell baby-food purée; its money can move an entire circuit. The joke targets the sponsor's power and vocabulary. Its advertising is completely sincere about its own ridiculousness.

Writer-only character direction for the eventual Bill$ N Smoke story: rich grootmans with big bellies, big wallets, expensive cars, designer clothes and political connections; baddies as glamorous adult companions with their own taste, opinions and agency. Their enthusiasm for South African car culture is genuine. Let individual characters reveal these details naturally when their stories are developed. They are background seeds, not a current crowd-description script or a feature request. Keep physical descriptions matter-of-fact and aim any satire at status and access.

Use the energy of satirical open-world advertising without borrowing existing brands, campaigns, quotations, catchphrases or any comedian's exact voice. Do not turn ordinary South Africans into caricatures or make poverty the punchline. A little local specificity beats phonetic accents and compulsory “eish”.

## Names and story boundaries

- **SPIN:** “Big noise. Small change.”
- **The Yard:** retain this name. “Community run / advice comes standard.”
- **Bill$ N Smoke:** exact display spelling; uppercase treatment is **BILL$ N SMOKE**. Internal ID stays `bills-smoke`. Tagline: “Big show. Small print.”
- **MadBull:** “Baby food. Big money.” Supporting line: “Small mouths. Big margins.”
- **Follow the money:** the story heading. Money is the theme.
- **iMali — Karyendasoul & Zakes Bantwini:** soundtrack selection only. The build does not include or play the recording. No lyrics, artist participation or endorsement claims.
- Cash, sponsorship contracts, missions and a career remain story proposals. Ads are scenery, not offers, shop controls or rewards.
- Writer-only future-story seed: the venue's 50× markup is something characters may already know or quietly learn on arrival. Keep it incidental and out of current headlines, ads, dialogue, menu copy and overt exposition. It introduces no prices, transactions, multipliers or other gameplay.

## Usability comes first

Commands, timings, scoring, failure reasons, accessibility labels and error recovery use plain language. Keep PLAY NOW, RESTART RUN, BACK TO MENU, COOKED, stunt names and input labels recognisable. Humour belongs in scene-setting, adverts, the pause aside and post-run flavour.

Use “venue”, “arena”, “centre” or “showground” for player-facing location descriptions. Coaching is **SPIN COACH** and help is **SPIN SCHOOL**. Technical symbols such as `PIT_RADIUS` need no rename.

Never alter a number to improve a line: 90-second runs, 3-second stunt charge, routine-specific return/deadline timings, 2 dance laps at 4–11m within 40 seconds, pickup at 3–6m, Switchback eligibility and bonuses remain as implemented. Preserve dynamic values, key/device variants and all loss conditions. Street cred and score are run-local; neither is money.

## Original sign copy

These are copy allocations and optional alternates, not claims that new sign geometry exists. The concrete replacements for existing signs are in `copy-edits.json`.

| Placement | Title | Subtitle |
| --- | --- | --- |
| Venue stands | BILL$ N SMOKE | BIG SHOW. SMALL PRINT. |
| Venue gate | BILL$ N SMOKE | YOUR WEEKEND. OUR WRITE-OFF. |
| MadBull perimeter | MADBULL | SMALL MOUTHS. BIG MARGINS. |
| Product jar / sponsor islands | MADBULL | BABY FOOD. BIG MONEY. |
| Corporate frontage | MADBULL | GALAXY LEADER. LOCALLY INVOICED. |
| Hospitality | MAJORITY SHARE | HOSPITALITY / INHERITED ACCESS |
| Ticket office | PAY HERE | EXPOSURE CANNOT BUY PREPAID. |
| Purée concession | SPOON ME | PEAS. CARROTS. MARKET SHARE. |
| Cash kiosk | LIQUIDITY | CASH ONLY. PROGRESS CAN WAIT. |
| Packing plant | MADBULL | WE OWN THE FOOD CHAIN. |
| Delivery compound | MADBULL | FIRST WORDS. FINE PRINT. |
| Optional jar alternate | MADBULL | GROWTH YOU CAN SPOON. |
| Optional Yard sign | THE YARD | ADVICE COMES STANDARD. |
| Optional tyre-shop ad | TREAD CAREFULLY | THE QUOTE IS PER TYRE. |
| Optional prepaid ad | UNIT ECONOMICS | YOUR KETTLE HAS A BUDGET. |
| Optional food-stall ad | KOTA CAPITAL | A QUARTER WITH EVERYTHING. |
| Optional workshop ad | JUST NOW AUTO | WE WILL PHONE YOU. JUST NOW. |

## Technical copy limits

- Current `paintVenueSign` paints a **1024 × 256** texture: one title and one subtitle, no wrapping. Titles use 96px bold sans-serif, or 116px for MADBULL; subtitles use 29px monospace. Available widths are 960px for normal titles, 695px for the branded title and 940px for subtitles. Canvas `fillText` can squeeze long text; it does not make it readable.
- Editorial budgets, including spaces and punctuation: **16 characters per title**, **32 per subtitle**. Keep the exact `MADBULL` title where the painter uses it to trigger the calf/spoon artwork. Use the product/category line on the jar so baby food stays legible.
- The smallest perimeter sign is about **2.7 × 0.65m**. Its title is the moving-view read; the subtitle is a close-view bonus. Do not add disclaimers, paragraphs, prices or another line to that texture.
- Menu subtitle: **28 characters**. Venue description: **120 characters**, preferably two short sentences. Venue sponsor strip: **56 characters**. Short action labels: aim for **20 characters**. Existing factual instructions may need more; accuracy takes precedence.
- Preserve selectors, IDs, attributes, quotation escaping, `${...}` interpolation, geometry and logic. HTML text requires appropriate escaping; a dollar sign alone in `Bill$ N Smoke` is literal.
- Exact replacements must match once. Apply JavaScript string replacements with a literal callback (`() => newString`) so replacement metacharacters and interpolation survive unchanged.
- Parent review still needs to check rendered text at small-screen sizes and sign-reading distance. These budgets are editorial constraints, not a claim of visual verification.

## Handoff

`src/venues.ts` contains the applied string changes. `docs/STORY.md` contains the creative direction; its physical-layout paragraph and implementation/verification status belong to the parent task.

`docs/copy-edits.json` is an array of targeted replacements for parent-owned files and gameplay-module text. Review/apply each against current source; concurrent parent edits may supersede an anchor. `src/scene.ts` contains only technical-comment uses of the retired location term; `src/style.css` contains no player-facing wording requiring replacement. Neither needs a cosmetic code change.

The lesson, driving feedback, physics, friend challenge, crew reward and run-failure copy were reviewed. Clear warnings, numeric score announcements and device-aware instructions remain direct. Suggested lesson/feedback/physics changes are limited to non-critical flavour; the friend challenge's location instruction is made explicit.
