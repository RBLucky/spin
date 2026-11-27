# SPIN: Small Change
## Creative direction and implementation brief

**Consultation draft · revised 19 November 2026**

**Opening structure — creator direction:** Part One establishes the protagonist's past, present life, key relationships and a believable period of stability before a major rupture. The main spinning storyline begins in Part Two at the earliest. This revision replaces the earlier event-first Borrowed Time opening. The specific backstory, workshop-sale incident, names and timings below are proposed ways to deliver that structure.

An original creative-director proposal for the Johannesburg team building SPIN. This is proposed fiction and development direction, not a statement of involvement by any real writer or celebrity. The existing creative decisions in [STORY.md](STORY.md) remain the baseline; new names, characters, missions and systems below are recommendations for discussion.

**Companion:** [Vehicle story inventory](VEHICLE-STORY-INVENTORY.md), covering the 19 relevant GLBs and one Blender source found in Downloads.

---

## 1. The recommendation

**A Johannesburg workshop driver finally builds the dependable life they once put their ambitions aside to secure. When their mentor secretly sells the business, that future disappears. Rebuilding alongside their closest friend leads them into spinning—and eventually into a sponsorship deal that threatens to put a price on the partnership.**

The campaign begins with the person before the performer. Part One lets the player inhabit Si's history, work, friendships and an earned stretch of ordinary happiness. Its closing rupture changes the direction of that life. Part Two introduces spinning through learning, pleasure and a practical opportunity to rebuild; the national circuit and MadBull arrive after the duo has begun to earn its place.

**Opening emotional progression:** belonging → competence → affection → confidence in tomorrow → rupture → a chosen new direction. The player should have plans for Si's old life before being asked to imagine the new one.

Working campaign title: **SPIN: Small Change**. Keep **Big noise. Small change.** as the main tagline and **Follow the money** as the thematic instruction.

The story's central question:

> When everybody helped you get here, how much of your future belongs to them?

The mechanical question already exists:

> Who trusts you enough to climb out of a moving car?

Put those two questions together. The game's distinctive emotional language is physical trust. A passenger entering the arena beside you is a relationship made visible. Their absence can say more than a speech.

Success should be genuinely desirable: money in the account, a properly equipped workshop, a reliable daily, someone else paying for tyres, your friend recognised by name. The story becomes interesting when those benefits come with different costs for different people.

### Five creative pillars

1. **Skill earns attention. Relationships decide what attention becomes.** Arena performance opens doors; conduct outside it determines who walks through them with you.
2. **Cars are biographies.** Every important car has an owner, a keeper, a history and someone who would be hurt by its sale.
3. **Money changes obligations.** An invoice, an advance and an ownership share are three different promises.
4. **Johannesburg supplies pleasure as well as pressure.** Music, food, good clothes, mechanical ingenuity, attraction, jokes and chosen family deserve playable time.
5. **The arena is where private tensions become public.** Every major performance should resolve or complicate something established elsewhere.

A useful mission-writing rule: each mission needs a playable action, something learned about a person, and a later observable consequence. Early actions include walking home, choosing a response, returning a car, making a promise and spending an evening with friends. Let some scenes establish comfort without immediately placing it under threat.

Part One teaches navigation, interaction and ordinary driving. Scored spinning, drift instruction, crew stunts, competition progression and sponsorship negotiation begin in Part Two or later. Ambient car culture can exist from the beginning, but a championship flash-forward or mandatory opening doughnut would undermine this order.

---

## 2. What the foundation actually supports

This review examined the current working tree, including its existing uncommitted work, rather than treating historical documentation as a current test certificate.

| Observed foundation | Narrative value | Required extension |
| --- | --- | --- |
| Fixed 120 Hz, renderer-independent simulation in `src/physics.ts` | Testable event outcomes and repeatable performance challenges | A session result boundary feeding persistent career state |
| Driver routines, three-clean crew reward, dance circle and five exclusive shows | A believable duo with shared skill and bodily trust | Named companions, chosen repertoires, pre-run availability and individual motivations |
| `COOKED`, exposed collision and return-to-seat banking | Performance has readable stakes | Explicit distinction between retryable fatal attempts and persistent story setbacks |
| Two venues with distinct geometry and branding | Community and corporate worlds already contrast | Location factories and a small social district connecting events |
| Five prepared cars and measured footprints | Borrowing and access can matter immediately | Persistent vehicle instances, ownership and access terms |
| Crowd moods and cosmetic gate/security incidents | A venue feels inhabited | A handful of named regulars with remembered story states |
| Yard actors, workshop props and buildings | Strong starting location for the story hub | Interactions, dialogue staging and player-controlled exploration |
| Existing MadBull fiction and copy guide | An original satirical engine | Contracts and mission consequences that make its power playable |
| Local high-score storage | Existing small persistence example | Versioned career saves with exactly-once settlement |

### Important constraints in the actual code

- `src/main.ts` owns menu/session phases, resets, results and the frame loop. `start()` and `home()` create fresh `CarState` objects. Career history cannot live solely inside that state.
- `CarState.streetCred` is run-local, and `cookRun()` wipes run rewards. Preserve that meaning. Durable standing needs separate fields.
- `src/garage.ts` defines templates, not owned instances. `e30` cannot identify both the player's car and another person's E30.
- `stepCar()` currently uses shared driving coefficients. Visual changes and footprints distinguish the five cars, but model selection does not supply separate engine, mass or drivetrain profiles.
- `World.selectVenue()` explicitly branches between the Yard and Bill$ N Smoke, retaining constructed assets. Adding names to `VENUES` alone will not create additional worlds.
- `src/collision.ts` supports flat X/Z footprints with circular or convex polygon boundaries and oriented-box obstacles. Elevation, bridges, arbitrary road networks and general pedestrian navigation are additional engineering.
- The driver exists as a car-attached performer; an on-foot player controller is new work. The friend and local actors offer reusable rigging/movement techniques, not a finished exploration system.
- `src/crew-special.ts` automatically cycles one passenger through all five shows. A story-specific repertoire must enter that scheduler deliberately.
- The 16-second Smoke & Mirrors sequence locks gameplay controls. Put story decisions before or after it. Its existing space checks and protection rules must remain authoritative.
- New source models do not satisfy the runtime car-node contract. The Downloads inventory separates parked, road-driveable and stunt-ready roles.

### Documentation drift worth tracking

The README describes five-second friend transfers, while the inspected `FRIEND` constant in `src/friend-challenge.ts` specifies seven seconds for both exit and entry. Current main-menu help also says seven. Use current code for mission timing; reconcile historical documentation during implementation.

### Verification performed for this consultation

- `npx tsc --noEmit`: passed.
- `npm run build`: passed; Vite reported a nonfatal main-chunk warning, with an approximately 883.28 kB minified / 245.30 kB gzip JavaScript chunk.
- First `npm test` attempt hit its 120,000 ms tool timeout after 121 passing checks, with termination-related failures/cancellations.
- Second attempt requested a 600,000 ms timeout and also returned a timeout. Its summary reported 163 passing checks and four failed file-level entries: `crew-special-motion`, `door-clearance`, `performer-contacts`, and `roof-transition`.
- The second runner reported approximately 6,124,593 ms elapsed despite the configured timeout. The timing discrepancy and generic file-level failures do not identify an assertion-level cause. Full-suite completion is unresolved.
- Source inspection of `crew-special-motion.test.ts` shows extensive five-car/120 Hz animation sampling and skinned-surface raycasts. That suggests potentially expensive validation; it does not prove the cause of termination.
- No fresh interactive browser, audio-listening or sustained performance review was performed. Historical browser evidence in existing docs remains historical.
- Downloads were inspected through GLB metadata, not rendered and qualified as production-ready art.

For this narrative consultation, further full-suite retries are not useful. A separate validation task should isolate the four unfinished/failed files and distinguish runtime cost, process termination and real assertions.

---

## 3. The city beyond the barriers

### Setting decision

Use **contemporary Johannesburg, with fictional characters, businesses, venues and compressed districts**. Let the city keep its name and its cultural identity. Invent the locations that need destructive plot events or compressed geography.

This is a proposed setting decision; the existing plans have not yet committed to one.

The first world should feel socially extensive even when its physical footprint is compact. A new relationship changes access to a garage, an upstairs office, a private forecourt or an invitation-only event. Returning to familiar streets with changed circumstances is valuable world growth.

### Five connected districts

**The Yard / Southside workshop quarter**

A fictional cluster of workshops, homes, food stalls and small businesses. A roller door, an upstairs flat, the tyre supplier and an outdoor table become recurring stages. The player can see who has arrived from the cars parked outside. When money comes in, the changes are concrete: working tools, paid staff, fresh paint, better lighting.

First-build target: one short loop road, a walkable workshop courtyard and three interaction locations. Dimensions should be selected through blockout and playtesting, not city-scale ambition.

**Location continuity:** Sol's workshop operation and the independently organised Yard arena are distinct. The workshop sale does not transfer the arena. In Part Two, Naledi negotiates use of a small shared bay elsewhere in this quarter, funded by ordinary work and later performance fees; while funds are low, paid hourly access and a borrowed meeting table keep preparation possible. Later crew planning scenes take place at this new base. Visits to Sol's former premises require an authored reason and the new operator's access. Si's rented home is separate from the business sale.

**Railbank / industrial belt**

A fictional depot and fabrication district inspired by the wider city's industrial texture. Loading yards, workshops and freight traffic establish how events are physically made possible. Leila's production office and the crew equipment depot live here. Rain on corrugated roofs competes with a supplier explaining why payment is still outstanding.

**The Mile / nightlife strip**

Restaurants, barbers, clothing shops, music venues and late-night parking. A neighbourhood capable of enjoying itself. You come here to meet people, celebrate, collect someone after a difficult evening and waste money on something beautiful. Fame changes the way people approach you.

**Glassridge / northern commercial enclave**

A fictional concentration of office campuses, guarded entrances and collector properties. Quiet is expensive here. The player encounters assistants, technicians, cleaners, security staff and genuine enthusiasts as well as executives. Access is socially complicated; a car can get you through a gate while making its owner visible to everyone.

**The Cut / Highveld edge**

Open sky, old industrial land and the future site of an independent festival. Use distant mine-land silhouettes as geography and memory, not as a generic wasteland. The performance surface is a prepared flat apron in the early implementation. Freeform terrain and elevation can follow if they earn their cost.

### Travel and exploration

Start with streamed/loaded district scenes linked by a journey choice and short authored drives. Give every district at least one compact place where the player can park, get out and interact. Longer connecting routes become a later production commitment.

Build intimate travel scenes: a passenger holding a takeaway bag upright, an argument that stops when a favourite song comes on, a person who normally talks suddenly watching the road. Dialogue can be staged with minimal bespoke animation before a full cinematic pipeline exists.

An optional journey skip should preserve the scene's essential choice. A quiet driving scene should not demand a speed challenge merely to justify its existence.

---

## 4. Six arenas, six reasons to perform

The six-venue campaign is a content target, not a claim about current implementation. Each new venue must have a performance grammar, social identity and story purpose.

| Venue | Spatial identity | Performance emphasis | Story purpose |
| --- | --- | --- | --- |
| **The Yard** — existing | Intimate circular stage; spectators know the cars | Control, clean circles, early duo trust | Your home crowd remembers who helped build the act |
| **Bill$ N Smoke** — existing | Large clipped polygon, tyre runs, sponsor islands and hospitality | Planned transitions, arena use, sponsor showcase | A public breakthrough becomes a private negotiation |
| **The Switchyard** — proposed | Flat industrial apron with two linked performance pockets | Switchbacks and changes of direction | Different workshops must cooperate to make a night happen |
| **After Hours** — proposed | Closed event forecourt with lighting towers and a protected central orbit | Dance-circle precision and crowd intimacy | Pleasure, romance and a rival becoming a friend |
| **The Glasshouse** — proposed | Collector-estate exhibition apron; spectators kept at a conspicuous distance | Precision exhibition and careful handling of borrowed machinery | The difference between preserving culture and possessing it |
| **Common Ground** — proposed | Modular festival on The Cut's prepared apron | The crew's selected signature set and organiser decisions | The coalition built outside the arena becomes visible inside it |

Use geometry to create variety before adding new trick systems. The Switchyard can initially score recognised alternating circles; do not call that a detected geometric figure-eight. Existing stunt-space and dancer-orbit checks must gate authored layouts.

Common Ground can reassemble a developed barrier/stand kit. Its emotional distinction comes from who supplied it, whose banner appears and who came to help. A finale does not require the largest draw distance.

---

## 5. The ensemble

All names and biographical details below are fictional working proposals. Eric, Manuel, Sophia and Nathan are current art identifiers, not established fictional identities. Final casting and appearance should follow character development and local collaboration.

### Sizwe “Si” Mokoena, 27 — the player

A capable workshop driver whose paid days are spent moving other people's cars. Eight years earlier, at 19, Si accepted work from Sol when reduced household income made continuing a technical course difficult. A temporary arrangement became a livelihood, friendships and a place in the neighbourhood. Show that choice in a short playable past scene; their family is still part of their life.

At 27, Si wants reliable income, their own daily and room to make plans. Part One lets them earn a more responsible role and put money aside. They are a competent road driver, familiar with local car culture, but have never built a professional spinning act. The player learns performance with them in Part Two.

**Contradiction:** Si hates owing people and promises too much in order to feel generous.

**Arc:** from borrowing permission to deciding how to share ownership. Keep one authored protagonist for the first campaign; an ensemble around one playable lead already offers substantial dramatic scope.

**Player authorship:** decide how Si negotiates, credits others, spends money and handles commitments. Their history supplies a position, not a fixed morality.

### Kabelo “KB” Maseko, 28 — passenger and co-author

Si's closest friend: an event-setup freelancer and dancer who knows venues from the loading entrance. In Part One, meet him collecting equipment, pursuing his own bookings and turning an ordinary evening into a good one. Establish a friendship with a history before attaching any gameplay reward to it.

In Part Two, his stage experience and Si's driving become the beginnings of an act, developed through instruction and rehearsal. He becomes meticulous about their routines. Only later does being introduced as “the guy on the roof” begin to sting.

**Wants:** initially steadier bookings, a dependable daily and time to perform his own work; eventually his own credit, fee and say in the duo.

**Contradiction:** wants to be recognised as an equal, yet avoids the awkward administrative work that would make the partnership explicit.

**Betrayal:** he signs a separate performance agreement after feeling excluded from the main deal. He tells himself it protects his family; the sponsor can now separate the duo.

**Gameplay expression:** rehearsal, selected repertoire, availability and credit. A refusal happens before a run, with a reason and an alternative performance plan. Low trust must never secretly sabotage driving physics or cause an unavoidable accident.

### Naledi Khumalo, 29 — builder, potential partner

A fabricator and tuning specialist building a viable business of her own. She drives a maintained Golf Mk1 because the daily must start while customer projects occupy every spare hour.

**Wants:** paid work, authorship of her builds and an eventual stake in a proper workshop.

**Contradiction:** gives away labour to people she loves, then becomes angry that they accept it.

**Romance:** develops through shared time, attraction, teasing and the way Si treats her work. A repair bill and a date should not become the same transaction. Friendship has a full arc too.

**Breaking point:** a sponsor presents her work as its own engineering. Si can support her public credit, negotiate privately or accept the deal while asking her to be patient yet again.

**Independent future:** she may accept work elsewhere. A healthy relationship need not require her to abandon it.

### Leila Jacobs, 31 — producer, potential partner

An event producer with a restored Baur and a small wedding-hire side business. Glamour is one of her skills; scheduling, negotiation and remembering who has actually paid are others.

**Wants:** ownership of an event she can build without a patron taking the credit.

**Contradiction:** understands how access works and sometimes protects it at someone else's expense.

**Romance:** a different adult possibility, built around late-night drives, work, style and conflicting ambitions. She is neither a reward for wealth nor an intermediary to a more important man.

**Loyalty test:** keep a lucrative corporate production booking or move scarce equipment to the independent festival. Her decision should depend on how earlier commitments were treated.

Only one romance arc needs full production in the first release. Both characters remain substantial whether or not either romance is pursued; disclose exclusivity expectations through dialogue rather than hidden penalties.

### Tasneem “Taz” Daniels, 30 — rival and possible ally

An E36 driver with disciplined technique and an unglamorous day job. Runs occasional practice sessions for newcomers. She wants a national platform and the chance to pay people properly.

**Contradiction:** dismisses Si's spectacle as marketing while carefully managing her own reputation.

**Arc:** rival, benchmark, potential collaborator. She may take the contract Si refuses. That is a reasonable response to different obligations, not evidence that she was secretly bad.

**Gameplay expression:** authored target performances first; recorded ghosts can follow. Simultaneous competing AI cars are a separate feature.

### Solomon “Uncle Sol” Molefe, 57 — workshop keeper

The mentor who gave Si their first dependable job. Establish his generosity, humour and actual skill in the past and present-day workshop. He maintains an immaculate E39 and a personally owned E30, distinct from customer cars and business assets.

**Wants:** protect what he built, escape years of financial pressure and be allowed to retire without admitting how tired he is.

**Contradiction:** talks about a shared future while retaining the sole authority to decide what happens to the business.

**Part One reveal:** he has signed a sale of the workshop operation and specified business equipment to a regional service company, with the required premises arrangements already agreed. He withheld the sale while letting Si and Naledi plan their future there. The buyer offers different roles and operating terms; the independent workshop they expected to help shape is ending.

The first-pay and promotion scenes were real. The sale does not erase earned wages, player savings, customer ownership or Naledi's personally owned tools. What it destroys is the promised path to shared responsibility and a workplace on the crew's terms.

**Later tension:** how much did he receive, which assurances did he make, and why did he not trust the people who trusted him? Part IV explores those consequences rather than repeating the sale as a second surprise.

**Choice:** decide what relationship to have with Sol and how to build a future beyond his authority. His separately owned E30 can later be lent under explicit terms; accepting it is emotionally difficult, and does not constitute forgiveness.

### Vusi “The Chairman” Radebe, 54 — patron and collector

A logistics entrepreneur with an E24 he genuinely loves, a CSL people are instructed not to touch and a collection maintained by less famous people. “Chairman” began as a joke and became an expectation.

**Wants:** a legacy in car culture, prestige and influence over the new circuit.

**Contradiction:** sincerely funds things people need, then treats gratitude as a permanent asset.

**Offer:** stable support with his name on the event and a controlling interest behind it. He can be charming, useful and exploitative in the same conversation.

### Rina Venter, 39 — MadBull's sponsorship director

Competent, observant and fluent in the language of financial inevitability. She sees the duo's value before most people do.

**Wants:** a successful national activation and protection from executives who will cancel it without visiting a venue.

**Contradiction:** believes professionalisation helps performers while measuring them as replaceable campaign components.

**Power:** budgets, dates, image rights, distribution and which events receive support. She does not need to bribe judges to shape who can afford to compete.

**Human beat:** she can win one concession for Si and still enforce the clause that hurts KB. Personal sympathy does not dissolve an institution's incentives.

---

## 6. Campaign: a life established, then transformed

Use **Part** consistently for the seven major campaign movements below. Part One is the introductory chapter; its playable past is contained within it. The player crosses into Part Two before receiving their first spinning lesson or competitive objective.

Budget Part One separately from the later performance missions. The old event-first slice's 35–50 minutes and approximately 18-mission total are superseded. Six venue identities remain a long-term target; campaign duration and mission count need re-estimation after the life-first opening and Part Two handoff are playtested.

### I. Ordinary Days

**Question:** what has Si built, and what do they expect their life to become?

A short playable scene eight years earlier shows Si accepting Sol's workshop job after putting a technical course on hold. Cut to the present: the same place, now navigated with familiarity. Work introduces responsibility; time outside work introduces KB and Naledi as people with their own lives.

Over several authored days, the player helps deliver a job, earns increased responsibility, receives pay and starts making small plans. Allow a complete, comfortable work-and-evening cycle after things improve. Tomorrow appears understandable.

Then Sol reveals the completed sale of the workshop operation. The equipment handover and changed roles make it tangible. The crew's promised future was negotiated without them.

**End image:** the player returns the workshop keys they were recently trusted to keep. KB waits outside, still carrying the food he brought for an ordinary evening. Choose who to speak to and leave with a next-day plan to meet. Let the loss land before presenting a new ambition.

### II. Borrowed Time

**Question:** what can these people build together now that the old arrangement has ended?

Begin with the aftermath. KB brings Si into paid event-setup work through Leila. The work supplies immediate income and a new social world. A proper visit to a Yard event introduces spinning as craft, pleasure and possibility.

Tasneem offers a beginner practice slot. Si can negotiate borrowing Sol's separately owned E30 or use an organiser's supervised loan car. Road-driving competence helps, but performance takes learning. KB's dance and stage experience become useful as the friends start rehearsing together.

The first small paid appearance follows practice and a clear agreement about costs, labour and credit. The money helps fund a shared work bay and another booking; it cannot reverse the workshop sale. Spinning earns its place because the crew enjoys it, has complementary skills and discovers that people want to see them again.

**End image:** a booking message addresses both Si and KB by name. For the first time, the promise is something they helped write.

### III. First Words, Fine Print

**Question:** what exactly did the sponsor buy?

A MadBull stock delivery becomes an invitation to Bill$ N Smoke. A successful appearance unlocks an advance, better equipment and access to an ADRO M2 loan car later in production.

The proposal names Si prominently and describes KB's work as included services. The partnership agreement the friends made in Part Two now matters. The duo earns this invitation through local appearances; the delivery job provides access rather than an instant discovery.

**End image:** the same duo beneath a giant campaign portrait showing only one face.

### IV. Other People's Cars

**Question:** how much of access can you mistake for belonging?

Collector commissions and private showcases introduce the Chairman. The crew makes real money. Naledi's build gets attention; Leila's events become desirable; Si enters rooms that once required someone else's name.

Side stories let the city breathe: a birthday convoy, a Baur repair before a wedding booking, a restaurant date, a car returned to a former owner for an afternoon.

Return to Sol and the workshop sale with new knowledge and bargaining power. What did his settlement protect, and what did he promise on other people's behalf? Si can decide whether to help him, accept his help under clear terms or keep their distance. The sale was revealed in Part One; this is its aftermath, not a repeated surprise. Their new future does not require buying the old workshop back.

**End image:** an expensive borrowed car parked outside a home whose repair has been postponed.

### V. Separate Accounts

**Question:** can loyalty survive a better offer?

MadBull approaches KB separately. Tasneem receives a rival offer. Naledi is asked to surrender build credit. Leila has an event contract that conflicts with the crew's independent-event plans.

The betrayal is specific: KB signs away availability for a date the crew was counting on. His reason is understandable; his concealment is not. The player remembers how it felt when Sol made decisions about their future without them.

The player can confront him privately, let the argument become public or admit their own role in excluding him. The plot continues through each outcome.

**End image:** Si completes a technically successful performance with an empty passenger seat.

### VI. Exit Liquidity

**Question:** what survives when the money leaves?

MadBull changes strategy. Deposits, expected payments and advertised events are suddenly disconnected. The company's withdrawal affects people who never signed Si's deal.

The crew must settle obligations, recover equipment through negotiations and choose which event can still happen. A collector sale could fund it; so could the Chairman's controlling investment. Small independent contributions can work only if earlier relationships justify them.

MadBull remains present through inventory, branding and contracts even after its people leave.

**End image:** volunteers dismantling sponsor dressing while the giant baby-food jar waits for collection.

### VII. Common Ground

**Question:** what should success look like after you understand its price?

The finale is both a performance and an organisational outcome. Earlier agreements determine equipment, staffing, publicity, ownership and who will perform with you.

Three viable structures:

- **The Franchise:** professional salaries, national reach and corporate control. Some friends gain stability; others build a life elsewhere.
- **The Cooperative:** shared ownership and autonomy, with modest cash reserves and difficult collective decisions. Solidarity becomes work.
- **The Patron's Circuit:** immediate financial security under the Chairman, with personal access replacing formal freedom.

Do not present these as three isolated last-minute buttons. Earlier financing and contracts create the feasible options, with late opportunities to renegotiate at a visible cost.

Performance quality affects the night's receipts and standing. It does not retroactively rewrite signed ownership.

**Endings:** use a shared finale structure with authored variations in who arrives, who rides, who is credited, whose car remains and who locks the crew's work bay afterwards. Add a playable next-morning coda: invoices, equipment returns, breakfast and the first normal job in the new arrangement. Recall the daily, course or home plan chosen in Part One. The player should recognise what it now means to make plans for tomorrow.

---

## 7. Mission placement, actions and consequences

These are selected mission designs, not a consecutive opening playlist. The complete Part One sequence is specified in section 8.

### Keys Before Cash — Part One, present-day work

**Playable:** collect a customer's already-prepared BMW 2002 and return it to the workshop along a short road route. Park, talk to the customer and hand the keys to Naledi.

**Dramatic purpose:** Si is capable and trusted with other people's possessions. Naledi diagnoses a problem through conversation; later spend time with her beyond this work encounter.

**Choice:** discuss a customer's request with Naledi before promising a deadline, or commit on her behalf. This introduces Si's tendency to overpromise without a dramatic crisis.

**Outcome:** the customer remembers how the job was handled, and Naledi refers to it later. Coaching and retries support inexperienced players; a tutorial mistake does not cause the workshop sale.

**New work:** route triggers, road-session rules, customer interaction and one persistent outcome.

### Three Clean — Part Two, after first driving instruction

**Playable:** rehearse in the E30 at the Yard after learning throttle, traction, a controlled doughnut and recovery. KB's first passenger routine follows an explicit agreement to try it.

**Dramatic purpose:** the friendship established in Part One acquires a new physical expression. Let the friends enjoy discovering something they can do together.

**Choice:** agree the rehearsal boundaries and, before a later paid appearance, the division of labour, credit and money.

**New work:** dialogue and mission completion adapter, plus a session capability gate. The current automatic three-clean reward and point-show scheduler must be disabled during beginner solo exercises, then enabled deliberately when the crew lesson starts. The first three successful circles cannot unexpectedly send an unintroduced performer out of the car.

A dance circle, driver climb-out and the five exclusive shows are taught in later lessons. Completing Part Two does not require every routine.

### Early-Stage Investment — Part Three, access through work

**Playable:** choose a delivery job and take MadBull stock to Bill$ N Smoke. Use a prepared E34 with explicitly agreed transport access; the Crafter role comes later.

**Dramatic purpose:** the delivery crew uses a different entrance from the performers. A contact knows the duo from local appearances and discusses a slot.

**Choice:** accept product-only compensation, insist on a modest transport fee or decline. Every option changes access or immediate resources visibly. Declining the delivery leaves a later performer enquiry through Leila.

**New work:** destination interaction, payment type and invitation state. Loading can be a staged interaction rather than physical cargo simulation.

### The Name on the Poster — Part Three, the first substantial deal

**Playable:** qualify at Bill$ N Smoke, then review a short plain-language deal at the crew's shared work bay.

**Dramatic purpose:** KB is absent from the headline and present in the obligations. The player remembers being excluded from Sol's decision.

**Choice:** accept promptly; negotiate duo credit with a smaller advance; or keep independent access and a less certain next booking.

**Persistent effect:** the poster, next invoice, KB's availability conversation and sponsor expectations differ. Reuse the same next venue with different circumstances.

### No Scratches — Part Four, collector commission

**Playable:** carry out a collector's precision exhibition using a supported prepared car. A later E24/CSL unlock makes it more distinctive.

**Dramatic purpose:** the owner values the object's condition; its builder wants their work experienced.

**Choice:** seek permission for a fuller demonstration, respect the original brief or exceed it. Terms and likely financial consequences are stated beforehand.

**Outcome:** workmanship credit, a future loan and the relationship with the owner can change independently of score.

### After the Music — Part Four, friendship or romance

**Playable:** meet Naledi after a difficult booking, buy food and drive home. Choose a stop and a conversation topic; allow silence.

**Dramatic purpose:** return to the easy company established in Part One, now with more history. She talks about her own desired future.

**Choice:** make a specific commitment, admit uncertainty or enjoy the evening without promising a future. No score popup interrupts the scene.

**New work:** expand the opening's stopped-car conversation staging, dialogue memory and short routes. An optional romance beat branches from an otherwise complete friendship scene.

### Two Seats, One Name — Part Five, the separate agreement

**Playable:** arrive at an event after learning of KB's separate agreement. Re-plan the set with the available performer or commit to a solo set.

**Dramatic purpose:** a missing companion changes the performance language.

**Choice:** honour KB's agreement, ask him to negotiate release or pressure him to abandon it. Outcomes follow contracts and choices rather than random trust checks.

**New work:** pre-event availability/repertoire, solo-valid objectives and a shared narrative outcome. Never make an unavailable passenger a softlock.

### Exit Liquidity — Part Six, rebuilding the event

**Playable:** visit three familiar locations to secure one piece of equipment, settle one debt and recruit one missing supplier. Choose the sequence because a committed event date is approaching.

**Dramatic purpose:** the people who looked like background scenery can save the show.

**Choice:** sell a personally owned car, accept a patron's terms or call in specific earned favours. Offer an honest smaller event if resources remain insufficient.

**New work:** bounded preparation state and authored time slots. Use story advances rather than a real-time countdown while the player explores.

### Small Change — Part Seven, the finale

**Playable:** set the final bill, choose the duo/solo performance and run Common Ground.

**Dramatic purpose:** technical mastery meets a social world assembled through earlier choices.

**Outcome:** the crowd sees the act; the player sees who made it possible. A low score can mean modest receipts and a smaller next event while still completing the story.

**New work:** venue variant, finale settlement and next-morning coda. The existing 16-second finale can be a rehearsed signature option when properly unlocked and spatially valid.

### Side chains worth building

- **The Baur:** Leila's restoration, a missed part delivery, a wedding booking, then a decision about accepting a wealthy buyer's offer.
- **A Car for Tuesday:** help KB choose a reliable daily instead of automatically awarding him another show car. He can pursue security while loving performance.
- **The Previous Owner:** learn why a workshop regular sold a car. An optional visit lets its new owner choose to bring it back for an afternoon.
- **The Invoice:** Naledi's first commercially credited build. Who appears on the plaque matters as much as its paint.
- **The Regulars:** three spectators recur at events and the neighbourhood. Their recognition should be authored and observable before attempting a universal crowd-memory system.

---

## 8. Part One: Ordinary Days

**Purpose:** let the player understand Si's life well enough to have expectations for tomorrow. The rupture matters because it interrupts those expectations.

**Pacing hypothesis:** approximately 75–100 minutes for the required path, including a short playable past, several authored present-day time blocks and space to linger. Validate the length through playtests. Preserve the emotional order when cutting; repetition without new meaning is expendable, the comfortable period after things improve is essential.

**Production footprint:** Si, Sol, KB and Naledi carry the opening. A customer, a food-stall regular and a brief family call supply everyday texture. Use a compact workshop quarter, Si's small rented home, a food-stop/social space and a bounded road route. Reuse the workshop in past and present with deliberate differences. Leila and Tasneem become substantive introductions in Part Two.

### 1. Just for Now — the playable past

Eight years earlier. Si, 19, arrives at Sol's workshop carrying course papers and looking for paid work. Household income has fallen; continuing the technical course has become difficult. The player learns this through a short conversation about starting work and a family call, while moving through the place.

Walk to the office, look around, greet Sol and carry a key envelope to a customer. Si is inexperienced at the job, not a blank person waiting for a tutorial. Sol notices their interest in how things work and makes time to explain something even while busy.

The job is accepted in every version. The response shapes what Si admits: they intend to return to studying, need to help at home, or are relieved someone has given them a chance. Sol remembers that response later. Do not offer a fake branch in which the player can reject the premise.

**Closing action:** Si hangs the customer's keys on a badly labelled hook. Sol jokes that they will learn where everything belongs.

**Controls:** walking, looking, interaction and dialogue selection. End on an action the player can repeat years later.

### 2. You Know the Way — present-day routine

Cut to Si, 27, beginning the morning at home. Follow the short walk to work and reach for the same key hook without needing directions. The player recognises the layout; the worn floor, altered notices and familiar greetings show the years between.

Collect an E34 for an ordinary errand. Introduce acceleration, braking, steering, reversing, camera control and parking through a reason to go somewhere. Then complete **Keys Before Cash**, returning the customer's BMW 2002 and discussing the job with Naledi.

Let competence feel good: someone hands Si keys without checking with Sol, a customer asks for them by name, and they know which gate sticks. Teach only when the relevant action first appears; do not keep prompting actions the player already understands.

**Player impression:** this life has limits, but Si belongs here and is useful.

### 3. Same Table — people beyond their jobs

Spend the evening with KB at the regular food stop. He has just finished unloading an event and is trying to secure a dance booking of his own. Establish shared jokes, something Si knows about him and something he remembers from Si's past.

Naledi joins after closing. She talks about a fabrication project she wants to sign with her own name, then changes the subject to music, food or something funny that happened on the way. Give the player room to like her before any question of romance.

Choose whom to walk with, whether to stay for another conversation and what to share about Si's plans. The core introductions happen on the required path; optional conversation adds texture rather than hiding the reason a principal matters.

**Controls:** conversation choices, a simple purchase and an optional passenger journey. Money is an ordinary resource here. No affection meter or performance reward interrupts the evening.

### 4. Your Own Set — life improves

A few authored days later, finish a customer handover whose preparation the player has already helped with. The work earns repeat business. Sol gives Si responsibility for opening, arranging collections and coordinating the bay, with a real pay increase.

He hands over a separate set of workshop keys. Si and Naledi discuss what they could make of the place together. Sol allows them to believe this responsibility will grow into a lasting role in shaping the workshop.

Receive the increased pay. Set aside money towards a dependable daily, a course enquiry or making home more comfortable. These choices create a concrete plan and a later callback; they do not purchase an entirely different campaign.

**Important:** Sol's confidence in Si's work is genuine. His failure is withholding a decision that changes the future he lets them plan.

### 5. A Good Day — stability becomes playable

Play a complete work-and-evening cycle after the improvement. Open the workshop with the new keys. Handle a familiar job with fewer prompts. Pay for an ordinary purchase without a crisis. Follow up the plan chosen on payday.

Let the evening have a small payoff: a meal Si can treat someone to, a course prospectus discussed with KB, or a home improvement Naledi notices. The player chooses how to spend the time. End with a specific plan for another normal evening.

Allow warmth, jokes and unhurried movement. Keep the score, soundtrack and camera from announcing an impending disaster. A routine business visitor or Sol taking a private call can make sense on replay without turning the whole section into a mystery hunt.

**Required achievement:** the player has experienced what a better week feels like, rather than merely hearing that life is better.

### 6. New Management — the rupture

Begin the next work block with a recognisable task. A representative arrives with a handover inventory and asks about equipment Si still needs for the job. Sol has to explain in front of people who thought they would have been told first.

He has signed the sale of the workshop operation and listed business equipment to a regional service company. The premises arrangements are agreed; this is the final independent workday before the scheduled transition. He kept postponing the conversation until a practical handover made further concealment impossible.

Make the loss specific. Si's promised role in shaping a local workshop becomes an offer of centrally assigned work after transition. Naledi's planned independent fabrication use has no place in the buyer's operating model. Customers will be routed elsewhere during the change. The crew can no longer decide what this place becomes.

Si can ask when Sol decided, challenge the promise he made, or attend first to Naledi and the unfinished customer job. These responses change later conversations and immediate priorities. None can undo a signed sale during this scene.

**Causal boundary:** this is Sol's decision, not a consequence of poor tutorial driving or insufficient friendship points. Employee arrangements and outstanding obligations are addressed in the transition; the story does not treat a business sale as automatically cancelling employment or earned pay.

### 7. Leave the Keys — emotional aftermath

Give control back. Finish the customer's handover, collect Si's personal things and speak to Sol or Naledi. The same spaces now mean something different. Returning the general-access keys marks the end of Si's independent-workshop role; any transitional assignment has its own access arrangements.

Keep the material continuity honest: wages already earned and savings remain Si's; customer cars remain customers' property; Naledi takes her own tools. The player's earlier purchase or plan is still visible. The disruption changes income expectations, relationships and a shared future, rather than erasing the inventory.

Choose whether to consider the buyer's transitional shifts, pursue independent jobs with Naledi, or take a little time before answering. Each route leaves room for KB's short event job in Part Two. None requires Si to reconcile with Sol or suddenly decide to be a professional spinner.

**Closing image:** KB waits outside holding the food he bought for the ordinary evening they had planned. He asks whether Si wants to talk or walk. Let the player choose.

End Part One after that walk and a plan to meet tomorrow. The meal and friendship survive even though the old arrangement does not.

### How Part Two introduces spinning

**Borrowed Time** starts with the consequences still present:

1. **Tomorrow's Work:** KB brings a paid event-setup shift through Leila. The terms are clear. Their existing friendship explains the introduction; the job supplies income before performance could plausibly do so.
2. **From the Other Side:** after setup, Si and KB watch an authored Yard performance. The player meets organisers and Tasneem, sees preparation and enjoys the craft. Interest grows from this experience.
3. **An Hour on the Apron:** Tasneem offers beginner instruction. Introduce traction, controlled oversteer, a doughnut and recovery one at a time, using coached practice with retries.
4. **Whose Keys?:** use Sol's personally owned E30 under an explicit loan, or an organiser's supervised E30 with a separate instance identity. Sol's car was excluded from the business sale. Declining his help remains viable; supervised event access can be extended on stated terms.
5. **Three Clean:** once solo control is established, Si and KB agree to rehearse a limited passenger routine. Their first success is fun before it becomes a commercial proposition.
6. **Both Our Names:** agree credit, costs and fees for a small paid appearance. Settle it, make a practical next plan, and receive another booking addressed to both people.

The first lesson can use the supervised car before the longer-term loan decision. By the paid appearance, the chosen access agreement must explicitly cover that event.

The sale creates the need for a new direction; friendship creates access; enjoyment and developing skill create the decision to pursue spinning. Sponsorship becomes substantial in Part Three. Keep ordinary paid work available as the act grows.

### Two distinct financial contexts

**Part One:** ordinary wages, existing living costs, a modest discretionary purchase and savings towards a player-chosen plan. Essential introductory travel and the aftermath remain possible regardless of optional spending. Record payroll and purchases once; do not charge the entire future cost of a plan merely because Si expresses interest.

**Part Two:** an illustrative performance-job ledger, not a claim about real-world fees:

- Gross fee for the first completed appearance: **R2,400**.
- Agreed KB fee: **R600**.
- Consumables supplied on agreed credit: **R800**.
- Naledi's agreed preparation labour: **R700**.
- Net from this job after those obligations: **R300**.
- Optional deposit for the next booking: **R600**.

This ledger is separate from the player's existing balance. Saved wages or setup income may cover the deposit; if they do not, defer it, negotiate openly or take another modest job. Do not manufacture a cash shortage by forgetting money earned in Part One.

Label obligations and optional spending separately. Use new job-specific preparation costs, not an unexplained unpaid-labour debt imported from the opening. Practice earns no career money. Fatal retries restore the pre-attempt checkpoint; an accepted survivable result settles once.

### Acceptance criteria

**Part One**

- The player experiences past → current routine → relationships → improvement → a full stable day → rupture → aftermath in that order.
- A new player can explain why Si joined the workshop, what they hoped to do next and why Sol's choice hurts.
- KB and Naledi each have a memorable scene outside providing help or gameplay rewards.
- Earlier choices change at least one line and one tangible plan, purchase or later opportunity.
- Walking, looking, interaction, conversation, ordinary driving, parking and spending are taught through relevant tasks.
- No scored spinning, crew routine, competitive gate or sponsorship negotiation is required or automatically triggered.
- Save/reload retains story time, pay, purchases, relationships and access; it cannot repeat payroll or undo the sale while retaining its rewards.
- The rupture preserves personal money/property and makes the changed work arrangements understandable.
- Five external playtesters can describe a moment when life felt settled and something they expected to do next.

**Part Two handoff**

- The setup job, event encounter, instruction and first appearance form an understandable causal sequence.
- Refusing Sol's loan or exhausting discretionary cash does not block practice or the first booking.
- Beginner solo practice cannot trigger automatic passenger routines; a later crew lesson enables only its taught repertoire.
- Fee agreements precede performance; settlement is exactly once; a solo-valid alternative handles an unavailable companion.
- Fatal failures remain noncanonical retries. The player can finish the early arc without mastering every stunt.
- Both parts meet agreed target-hardware frame-time and memory budgets, including repeated location transitions.

The opening's most important test question is: **“Before Sol told you, what did you think tomorrow was going to look like?”**

---

## 9. Systems that make choices real

### Four forms of value

**Cash:** pays explicit obligations and purchases. Store integer rand or cents consistently.

**Standing:** durable recognition within a few authored circles: local crews, promoters and sponsors. Keep it separate from current run-local street cred.

**Trust:** character-specific expectations and remembered actions. Start with explicit facts and a small state machine, not a universal morality number.

**Ownership:** rights over a car, build, act, image or event. This is a story model attached to specific agreements, not a general-purpose legal simulator.

A valuable outcome can improve one form and worsen another. Money should not be a disguised good/evil score.

### Small, authored consequences

Part One starts with facts such as `past_job_response`, `naledi_deadline_consulted`, `personal_plan`, `first_pay_received`, `stable_day_completed`, `workshop_sale_revealed` and `work_transition_response`. They preserve remembered conversations, the experienced stable period and the response to its loss. Later add `sol_loan_accepted`, `kb_fee_paid`, `kb_credit_requested` and `naledi_build_credited`. Check these at authored scenes; accepting Sol's loan and forgiving his concealment are separate facts.

For KB, a readable progression might be **close → strained → renegotiating → reconciled or professional-only**. Affection, availability and contractual obligations can differ. Paying an overdue fee repairs an obligation; it does not automatically erase humiliation.

For each major decision, show:

1. Immediate transaction or response.
2. A changed later scene or physical detail.
3. A practical opportunity or limitation.
4. A final callback if the choice is important enough.

Keep main plot locations mostly shared across branches. Different ownership, people and dialogue make revisiting them meaningful without multiplying every mission into three separate levels.

### Relationship content

Each major character needs at least one scene about pleasure, one about work and one where they can disagree with the player without becoming an antagonist. Romance gets its own authored moments; money gifts are not a substitute for conversation and compatibility.

A character's signature stunt can be learned through rehearsal. Make the emotional unlock the agreement to perform together; the actual stunt still requires physical conditions and player competence.

### Story failure policy

The current game explicitly treats some COOKED outcomes as fatal. For the first campaign:

- Fatal COOKED is a noncanonical failed attempt, followed by checkpoint retry.
- A completed event with poor score can settle as a survivable setback.
- Authored cancellations and contractual failures may advance the story.
- Any future injury/recovery branch requires distinct simulation outcomes, presentation and writing. Do not relabel the current fatal state in a ledger and pretend continuity is solved.
- Death is not a repeatable currency tax, and essential cast members are not permanently removed by an incidental physics mistake in this first design.

---

## 10. Satire with a job to do

Retain MadBull's baby-food identity: jars, spoons, market domination and absurdly oversized marketing. Its sincerity makes the joke work. The existing copy is already strong.

Fictional brands should change what people need, desire or owe. Most can begin as signs, receipts, messages and voiced ads.

| Brand | Short line | Playable or narrative function |
| --- | --- | --- |
| **MadBull** | Baby food. Big money. | Buys image rights, dates and access to the act |
| **Tread Carefully** | The quote is per tyre. | Supplier whose small extension of credit matters |
| **Unit Economics** | Your kettle has a budget. | Workshop operating-cost texture and power-service branding |
| **Kota Capital** | A quarter with everything. | Warm recurring social location and source of neighbourhood news |
| **Just Now Auto** | We will phone you. Just now. | Workshop humour, delays and a useful rival supplier |
| **SoftLife Finance** | Your future. Our instalments. | Prestige purchases and deferred costs; show terms plainly |
| **CloutSure** | Cover for public exposure. | A publicity service with enthusiastic exclusions |
| **Nepo Executive** | Arrive already connected. | Private transport and hospitality status satire |

These are working fictional names, not clearance claims. Keep the source copy guide's short sign budgets. Longer jokes belong in conversations or audio where they can be understood.

### Famous-person parody approach

Create recognisable **public-persona composites** rather than building the main plot around thinly renamed allegations about identifiable people. Borrow the structure of fame: endorsements, reinvention, access, outrageous self-belief, charity staging and incompatible sponsor obligations.

Three recurring celebrity-scale characters:

**Cash Pastor** — a motivational wealth performer who rents the appearance of effortless success. He books the crew for a seminar. His real dramatic problem is that people who supplied the event still need paying.

**DJ Receipt** — a music personality who launches a new consumer brand with every release. Their guest appearance can save ticket sales, but the hospitality rider consumes resources. Beneath the joke, they are a working artist whose entourage makes decisions in their name.

**The People's CEO** — an always-recording entrepreneur who wants an “authentic” workshop campaign, then asks whether the workers can arrive after filming. The mission centres on who gets included in the paid production.

If later using explicit caricatures of public figures, centre clearly fictional public conduct, rhetoric or branding and make the parody legible. Avoid implying an invented private crime is a factual biography.

Fame should have a mundane reverse side: a broken daily, a frightened assistant, an unpaid technician, a genuine fan moment. Give the celebrity characters a scene in which the joke pauses.

### Sample scene: the poster

Part Three, at the crew's shared work bay after a successful appearance. KB places a rolled campaign poster on the workbench. Only Si is pictured.

**KB:** They made me very small.

**SI:** You're not on it.

**KB:** Exactly. Excellent printing.

**NALEDI:** Did they send the payment?

**SI:** They're processing it.

**NALEDI:** Then both of you are very small.

Leave room after the joke for KB to explain what he wants. The scene ends with a decision, not another punchline.

### Sample quiet beat: the daily

KB has found a sensible car he can afford. Si asks whether he wants something more impressive.

**KB:** This one starts on Monday.

**SI:** That's the whole advert?

**KB:** You only need me on Saturday.

That line should complicate the player's view of his sponsor deal later.

---

## 11. Cars as a narrative network

The full intake findings and source filenames are in [VEHICLE-STORY-INVENTORY.md](VEHICLE-STORY-INVENTORY.md).

Roles for the existing garage, in story order:

- **E34:** Part One's ordinary work and errands, with clearly identified ownership and job-specific access.
- **BMW 2002:** a regular customer's treasured build; Part One's collection/return establishes responsibility.
- **E30:** Sol's personally owned car, parked in Part One and explicitly excluded from the sale. A negotiated loan makes it a possible centre of the duo in Part Two; the organiser's alternative E30 is a distinct instance using the same prepared template.
- **E36:** Tasneem's named car, introduced through instruction in Part Two before she becomes a competitive benchmark.
- **Pandem E30:** later visible ambition, a rival build or a crew transformation.

Strong additions from Downloads:

- **ADRO M2:** a sponsor loan with a return clause. The car's arrival and removal can be major scenes.
- **E24 / CSL:** the collector world, built through distinctive parked heroes before fully driveable vehicles.
- **E39:** Sol's personally owned pride; a later voluntary sale can make an offer of help tangible.
- **Golf Mk1:** Naledi's independent daily, parts work and intimate travel.
- **Baur:** Leila's restoration, taste and side business.
- **Crafter:** the crew's logistical freedom. A van can matter more to the finale than another performance coupé.
- **Modern GTI:** a presenter's financed daily and the pressure to keep appearing successful.

The M1 and extra M2/E30 variants belong to later collector/rival stories when their dramatic roles and preparation costs are justified.

The inspection found eight vehicle GLBs labelled CC BY 4.0, eight carrying noncommercial Creative Commons terms and three labelled Sketchfab Standard. These are recorded source claims, not independent rights verification. In particular, plan commercial permission or replacement for the noncommercial files; confirm acquisition/distribution terms for the Standard assets.

The Crafter contains about 996,074 source mesh triangles; the Baur about 560,411. The Mk1 is roughly 46.18 MiB despite modest geometry. Preparation has real cost. A fictional badge does not solve a source licence, large textures or missing wheel pivots.

The most valuable car-system feature is **persistent identity**: the same dent, owner, modification and story history reappearing later. A larger selection menu does not supply that.

---

## 12. Implementation plan tied to this codebase

All module names in this section are proposed. The consultation does not implement them. The development order now serves **Ordinary Days**, then proves its connection to **Borrowed Time**.

### Stage A — a life that persists between scenes

Build the smallest narrative state layer that can remember a workday, a conversation and a purchase:

- `src/career.ts`: plain serialisable state for part, scene, authored story time, money, named facts and vehicle access.
- `src/career-save.ts`: versioned save/load, validation and explicit save failures; retain an in-memory session if persistence is unavailable.
- `src/missions.ts`: authored scene progression, task conditions and stable effect IDs for payroll, purchases and access changes.
- `src/dialogue.ts`: dialogue nodes, conditions, choices and effects.

Keep this outside resettable `CarState`. At `main.ts`'s boundary, distinguish on-foot exploration, dialogue and ordinary driving from the existing arena phases. Introductory missions complete through interaction, arrival and handover events; they do not need an arena score screen.

Initial durable state:

- Schema version, current part/scene, past/present era and authored day/time block.
- Completed tasks, committed choices and applied effect IDs.
- Integer cash, savings allocation if used, and explicit obligations/payment status.
- Character facts, chosen personal plan and work-transition response.
- Vehicle instance IDs referencing templates, their owners and current access agreements.
- Hub/location, arrival anchor and last safe checkpoint.

Commit the state change and its effect ID together so reload cannot apply the same payday twice. Historic scenes cannot add spendable present-day money through replay. Advance story time at authored transitions; no real-time NPC scheduling system is needed for this opening.

**Verify:** choice and transaction idempotency; interrupted save; reload before/after payday and sale; invalid spending; unavailable storage; save-version migration; personal possessions and funds retained through the transition.

### Stage B — a playable ordinary life

Add `src/hub.ts` and a minimal interaction layer:

- A grounded walking controller with collision, camera and interaction range.
- Workshop courtyard, modest home and food-stop anchors, plus a short road loop.
- Past/present workshop variants with recognisable geometry, different dressing and the appropriate Si/Sol appearances.
- Authored morning, evening and post-sale scene states; named-character positions rather than a general schedule.
- Car enter/exit staging and ordinary seated passengers.
- Dialogue cameras, subtitles and audio hooks.
- Contextual control prompts that fade as the player learns.

Use existing E34/BMW 2002 delivery models for road tasks. Explicit session rules must control scoring, timers, tyre economy, driver stunts, passenger reward activation and automatic point shows. Ordinary-life sessions disable performance systems at their trigger points, including `src/crew-reward.ts` and `src/crew-special.ts`; hiding the HUD is insufficient. Preserve a default profile for current arcade behaviour.

The first road loop can use flat geometry and a bounded convex exterior with box obstacles. On-foot collision, input ownership and scene transitions are new work. Larger irregular districts or elevation require additional spatial support.

Establish a small load/unload contract for the hub and road scenes now. Past/present variants must not leak actors, colliders, input handlers or stale access permissions into one another.

**Verify:** walking and parking without stunt triggers; dialogue/car input handoff; enter/exit; focus loss; checkpoint recovery from a road failure; correct historical/current state; repeated transitions and restored arrival anchors.

**Narrative check:** play through the past, the first present-day job, the shared evening, the improved day and the rupture. Confirm the stable day survives editing and that first-time players can navigate it without constant instructions.

### Stage C — the Part Two handoff into spinning

Connect the life-first foundation to the existing performance simulation:

- Author the paid setup job, first event encounter and Tasneem's instruction.
- Give Sol's E30 and the organiser's E30 distinct instance IDs and explicit loan terms.
- Gate solo lessons, consent to crew rehearsal, supported repertoire and pre-event companion availability.
- Add `src/session-result.ts` for immutable attempt results and exactly-once career settlement.
- Record labour, credit and payment agreements before the first paid appearance.
- Establish the shared bay or a low-cost temporary work arrangement through dialogue and a real transaction.

At the session boundary, create an attempt ID, select practice or career-event rules, and capture a result once. Apply durable rewards only through settlement. Practice, demos and retried fatal attempts cannot pay. Ordinary job income and Part One savings remain part of the same career balance.

Mission progress consumes simulation-derived events or completed results through a thin adapter. Money and relationship decisions do not belong inside every 120 Hz physics step.

**Verify:** no crew auto-activation during solo instruction; explicit enabling of the taught routine; fatal retry continuity; low-score completion; no duplicate payout; loan refusal and low-cash alternatives; solo-valid objectives; save/reload across the first booking.

The Yard supplies this handoff. Bill$ N Smoke and the first substantial sponsorship negotiation belong to Part Three.

### Stage D — broader vehicle ownership and capabilities

The opening already requires persistent vehicle identity and borrowed access. Extend those basics with condition, modifications and distinct handling when story content requires them.

- A road-only car need not support rooftop choreography.
- A Baur must not inherit a solid sedan roof's stunts by accident.
- A stock Golf needs a deliberate front-drive handling choice.
- A sponsor loan can be accessible but not sellable.
- Two E30 instances can have different owners, paint and histories.

Extend `World.configureSimulation()` at the car/session boundary rather than leaving coefficients hard-coded in every mission. Start handling profiles with the current values as a baseline. Keep authored contact fitting tied to the prepared model.

**Verify:** the default profile preserves current driving tests; distinct profiles produce intended responses; unsupported routines are gated; model-load failure preserves the previous usable car; ownership survives selection and reload.

### Stage E — district and arena growth

Expand the minimal scene lifecycle from Stage B into explicit location factories as additional districts and venues are introduced. Replace the hard-coded two-venue conditional when extending that roster.

Each location needs geometry, boundary/colliders, arrival points, social anchors, lighting and asset ownership. Prepare arrival, retain shared resources and release zone-specific resources deliberately.

Hidden scene objects still occupy memory. Establish resource ownership before disposing shared materials or adding a large cache of hero cars. Measure renderer memory/draw calls and long-run frame times on chosen targets.

**Verify:** repeated hub/arena transitions settle memory usage; colliders, crowds and spawns match the chosen location; stale loads cannot attach assets to a departed scene.

### Stage F — relationship and production depth

Expand the dialogue memory and companion rules already proved in Parts One and Two. Event staffing, poster variants, work-bay improvements and parked cars can express story state economically.

Recorded voices, authored facial/interaction animation, richer NPC schedules, driving ghosts and replay highlights follow when the core life/performance loop works.

### Engine decision

Keep Three.js/TypeScript for the life-first prototype and Part Two handoff. Measure the new on-foot, dialogue and location work alongside the existing performance loop.

Reassess the production engine once target platforms, team expertise, world traversal, animation tooling and measured budgets are explicit. A Godot or other native-engine evaluation should reproduce one representative hub, event and dialogue transition. A port is new implementation work, not an export option.

---

## 13. Production priorities and decision gates

| Gate | Deliverable | Evidence required to proceed |
| --- | --- | --- |
| **1. Shared direction** | Agree past, present, relationships, stable period, rupture and transition | Team can explain what Si expects from life before spinning and why the disruption changes it |
| **2. Ordinary-life proof** | Playable past → present job → evening choice → pay/purchase → save/reload | Players recognise continuity, learn basic controls and encounter a remembered choice; pay cannot duplicate |
| **3. Ordinary Days** | Complete Part One, including a full improved day, sale and playable aftermath | Testers can describe the old life and what was lost; the chapter meets technical budgets |
| **4. Borrowed Time handoff** | Setup job → event encounter → instruction → chosen loan → rehearsal → first paid appearance | Entry into spinning feels motivated; beginner gates, settlement and access alternatives work |
| **5. Content pipeline** | Part Three sponsor scene, one new venue, one prepared new car and one side chain | Measured authoring/optimisation cost supports expansion while ordinary-life scenes remain substantial |
| **6. Campaign commitment** | Part-by-part production plan and platform/engine decision | Budget reflects demonstrated narrative, traversal and performance content throughput |

The team composition and budget were not supplied, so calendar estimates would be invented. Scope by these gates, then estimate from the opening and its handoff.

A larger campaign will need capabilities in narrative/mission design, gameplay engineering, technical art and animation, environment art, sound/voice production and QA. People may cover multiple roles; the work still exists.

Paid local collaboration should include spinners, crew members, organisers, mechanics, photographers and writers. Ask about who performs which work, how fees really circulate, what audiences notice and what outsiders routinely get wrong. Record ordinary affection and leisure alongside conflict. Do not ask one consultant to stand in for the whole city.

### Editorial discipline

- Establish a routine before disrupting it.
- Let the player enjoy an improvement before making its future uncertain.
- Every principal needs a desire beyond helping or obstructing Si.
- Every recurring joke must reveal a person or a pressure.
- Every expensive new car needs a story role.
- Every new arena needs a distinct reason to perform there.
- Every major choice must have a later observable consequence.
- The finale should remember the ordinary future Si wanted in Part One as well as later agreements.

### Immediate development recommendation

Build **a playable past-to-present transition and one ordinary work-and-evening cycle with a remembered choice**.

Then complete the improvement, stable day and rupture before adding the Part Two lesson. The first milestone succeeds when the player knows the way home, recognises who is waiting there and has a reason to look forward to tomorrow.
