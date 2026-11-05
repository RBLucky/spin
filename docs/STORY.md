# SPIN — follow the money

## Creative decisions — 2 November 2026

- **Money is the main theme of the eventual story.** Petrol, prepaid electricity and tyres all need paying. The driver wants a little breathing room; the sponsor would like to own the air. Follow the shift from getting by to getting noticed, getting paid and finding out what the payment bought.
- **iMali — Karyendasoul & Zakes Bantwini** is the creator's official soundtrack selection, separate from the story's money theme. This records a creative choice, not artist involvement or a playback feature. The current build contains no song recording or lyrics and does not play the track.
- **MadBull** sells ordinary baby-food purée and is the galaxy's leading marketer. Its product department has a blender. Its marketing department has a space programme. Spinning occupies one line in an enormous sponsorship budget.
- MadBull represents **whale-sized financial power**: it can move the whole market without consulting the people in it. One deal can fund a circuit; one withdrawal can leave organisers and drivers stranded. Everyone else budgets for petrol. MadBull budgets for everyone else.
- Tone: original South African observational humour, dry understatement and glossy fictional advertising that accidentally tells the truth. Aim at corporate power, sales language and recognisable money pressures. Give the community skill, warmth and agency; everyday people are more than the bills they owe.
- The larger story setting, protagonist, cast, missions and economy are still to be selected. This direction adds no career or payment mechanics.

## Venue 01 — The Yard

**Big noise. Small change.**

The neighbourhood brings the skills, the folding chairs and enough advice to fix the economy. Bring your car. Nobody here owns your image rights; several people have opinions about your rims.

## Venue 02 — Bill$ N Smoke

Working fictional venue name: **Bill$ N Smoke**, with that spelling everywhere players see it. The internal identifier remains `bills-smoke`. The real-world Wheels and Smoke reference is inspiration, not a claim of affiliation or a recreation.

**Big show. Small print.**

Writer-only future-story seed: Bill$ N Smoke's 50× markup is incidental background knowledge. Some characters may already know; others may quietly learn when they arrive. Keep it out of current headlines, ads, dialogue, menu descriptions and overt exposition. It is a detail for eventual story development, not a plot announcement, pricing mechanic or new feature.

Future character direction: rich grootmans with big bellies, big wallets, expensive cars, designer clothes and political connections; baddies as glamorous adult companions with their own taste, opinions and agency. Their interest in South African car culture is genuine. Keep these details available for individual characterisation when the story develops, rather than reciting a crowd profile to players now. Humour can emerge from status and access; bodies and women are not the punchline.

An original fictional layout rather than a surveyed recreation. The references inform an enlarged, irregular rectangular arena: four times the former asphalt area, clipped corners, internal tyre-wall dividers, red-and-white perimeter barriers and mesh spectator fencing. Long covered stands, low buildings and open Highveld surroundings establish the place. MadBull adds its acid-lime banners, oversized baby-food jar and spoon, hospitality balcony and two sponsor islands; the central spinning space stays open.

### Environmental storytelling

- **Majority Share:** the hospitality suite. “Hospitality / inherited access.” A better view comes with a better surname.
- **Pay Here:** the ticket office. “Exposure cannot buy prepaid.” The cashier has already heard the proposal.
- **Spoon Me:** the purée concession. “Peas. Carrots. Market share.”
- **Liquidity:** the cash-only kiosk. “Cash only. Progress can wait.”
- Future packing-plant copy: “We own the food chain.”
- The oversized jar and spoon make the same point as the billboards: a modest product has purchased an unreasonable amount of attention.

## MadBull identity

**Baby food. Big money.**

Original acid-lime / aubergine / warm cream packaging, one front-facing bull-calf head and a spoon. The mascot is impatient and self-important. Product is sold in squat purée jars, not energy-drink cans.

Copy vocabulary:
- “Small mouths. Big margins.”
- “Galaxy leader. Locally invoiced.”
- “First words. Fine print.”
- “Growth you can spoon.”
- “We own the food chain.”

MadBull sounds delighted with itself. Its ads turn ordinary parenting products into financial conquest without noticing the contradiction. The brand never winks at the player: to MadBull, market domination is simply good manners. Short ads carry the joke; instructions explain the game. See [COPY.md](COPY.md) for sign limits and approved original lines.

## Proposed story engine — not implemented gameplay

MadBull does not need to fix every contest. It can decide which contest gets a budget.

1. The player wants enough cash to keep a car running after the debit orders have had their turn.
2. A sponsored event offers tyres, tools and visibility. For once, somebody else seems to be paying.
3. The paperwork arrives: exclusivity, appearances, image rights. Apparently the smile is a deliverable.
4. MadBull withdraws a deal. Events lose funding, suppliers change their terms and rivals chase the remaining offers. The press release calls it a fresh focus on community.
5. The player must decide what success means: a better contract, or helping build a circuit that can survive one company's change of mood.

Possible chapter pitches:
- **Early-Stage Investment:** deliver baby-food stock to Bill$ N Smoke and discover the promised prize budget is now “brand exposure.” Petrol stations remain strangely unmoved.
- **Exit Liquidity:** keep an event together after MadBull pulls its funding. The sponsor still wants the photographs.

These are story-development pitches, not committed missions or playable career features.

## Scope of the current build

Playable venue selection, an enlarged polygon arena with internal tyre walls and sponsor islands, matching swept collisions and map markers, relocated spectators/security, venue-specific atmosphere and UI copy, and an in-game story dossier. Cash, contracts, market manipulation, missions and a career save are not implemented. Existing run-local score, street cred and COOKED consequences continue to apply.

The enlarged venue update passed 118 automated checks and the final production build. The regenerated overview at `assets-source/venues/preview/bills-smoke/bills-smoke.png` was reviewed for the clipped-corner arena, six internal tyre-wall runs, two sponsor islands, spectator fencing, covered stands and surrounding buildings. It includes the fitted fallback tyre instances, uses approximate lighting/materials and excludes streamed tyre scans, crowd, rubber marks and UI.

External Chrome review on 3 November 2026 confirmed hardware-accelerated WebGL 2, closed-default landing menu, all five car loads, repeated venue switching, live scanned tyres and the polygon minimap. A full 90-second demo completed with 15 doughnuts, 3 driver stunts and 3 crew stunts. A seeded exposed wall collision exercised COOKED, point/cred loss and successful retry/restoration. Menu and HUD were reviewed down to Chrome's 500 px native window width. A short high-graphics frame sample measured 18.5 ms median / 29.1 ms p95 on the Apple M1 Pro; sustained performance, narrower phones, touch/gamepad hardware and audio listening quality remain outside this review. See README verification notes for coverage and limits.
