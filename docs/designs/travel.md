Protective guard departure

An original member of an opted-in guarded following party cannot depart through ordinary personal travel, temporary return, recovery roads or named household journeys while the protective restriction remains unresolved. The shared FB.characterGuarded projection blocks previews and commits without repairing state. Host-reviewed release creates no journey and clears no ordinary custody. Each released person uses existing residence, personal route, price and access rules; being named in the original party never moves another person with them. Command also requires actual arrival at the civilian camp. The independently none guard and identity technology decisions are specified in docs/designs/mobile-guard.md; ordinary travel research and station gates remain.

Personal expedition carriage

An admitted expedition protagonist uses the ordinary temporary travel record with a typed participationId. Civilian position projects from the real migration; a combatant follows its existing counted host position. No independent route advances alongside either carrier. The permanent household home and family remain unchanged. A carried stay offers no destination work event, capstone, settlement entitlement or automatic relationship benefit.

Admission, refusal, commander consent and leave belong to the personal story. Leaving retains a temporary stay at the reached checkpoint. A separate pure return quote prices the actual route from that county using current transport and ordinary provisions pricing. Its revalidating commit charges the private purse once and starts the ordinary return ticker. Repeated or stale confirmation charges nothing. Return cancellation preserves the reached county, while actual arrival releases the personal carrier once. These rules grant no protection, family transport or new equipment access. Technology impact personal_expedition_admission is none; the ordinary road and transport gates remain.

# Overland travel

Dated purpose eligibility

hungarian_visit_1241 is a sites-mode personal visit to the existing Bratislava county, offered to freeholders and gentry in 1241. It uses the ordinary expedition road encounters, reviewed five-gold purpose fee plus route provisions, and a separate arrival acknowledgment that grants nothing. The destination is a simulation option, not a historical refugee itinerary or protection agreement. Relatives and property remain at home during the visit; later household settlement uses ordinary residence, work and lifetime-move gates and preserves existing property records. This is content under the existing travel contract with no new capability, saved field or technology gate.

FB.travelRealmSnapshot reads one living court destination for a non-targeted capitals-mode purpose without initializing travel history or household standards. Household mobile stories use it only when that capital matches the actual stationary civilian camp. Acceptance still calls ordinary travelStart, and the existing return or turn-back transaction owns the return journey. Relatives and permanent holdings stay at home.

The ordinary departure gate enforces a purpose's declared eras and yearMin/yearMax as well as its system and rank gates. Read-only destination previews and direct starts use the same gate. An already-started journey keeps its commitment across the end of that authoring window; its ordinary interruption and settlement rules still apply.

The dated toledo_refuge_711 purpose supplies a personal journey to the existing northern-upland county in 711-730. Its sites-mode destination does not depend on a future court making that county a capital. Service-road encounters remain ordinary, while its separate arrival acknowledgment pays nothing and starts the existing destination stay. The protagonist goes ahead alone; later permanent household settlement retains its ordinary gates. Technology impact toledo_refuge_journey is none, because seeking refuge adds no discovery requirement or guaranteed protection.

Adult serfs cannot travel overland. Freeholders and gentry (tiers 1–2) may use
every ordinary purpose; barons and higher may make relationship visits,
pilgrimages, study journeys, expeditions, buying journeys, searches for a legend and
trips to scheduled games. A journey begins as personal and temporary:
`player.provinceId` remains the household home while `player.travel.currentId`
follows the traveler. This keeps holdings, enterprises, contracts, pregnancies,
household work, and local political ownership anchored to the household unless
an eligible tier-1/2 traveler later makes the character’s one permanent lifetime
move.

## Data and destinations

`data/travel.js` defines `FBDATA.travelPurposes`, `FBDATA.travelSites`, and the
travel balance values. The core purposes are pilgrimage, trade, study, paid
service, adventuring expedition, frontier withdrawal, buying journey, search for a
legend, and a character-targeted relationship visit:

The purpose picker prefixes each localized name with its data-defined system emoji.
Frontier withdrawal uses the broadly supported tent glyph (`⛺`) so the option retains
a visible icon on older Windows emoji fonts.

- pilgrimage uses authored sites filtered by the traveler's exact faith or any faith
  in its inheritance lineage;
- trade routes the player into the self-founded venture setup, whose finance
  definition accepts developed counties at or above `minDevelopment`;
- study uses authored learned/urban sites;
- paid service reads the current capitals of living realms, including generated
  vassal realms;
- expedition (`mode:'foreign'`) offers every reachable settled county whose culture
  differs from the traveler's own, nearest first, bounded by
  `balance.travelExpeditionMaxDestinations` (40); each foreign county can be
  charted once per character through the ordinary completed-destination rule;
- frontier withdrawal (`mode:'frontier'`, tiers 1–2 only) offers every wasteland
  bordering a reachable settled gateway county — see the frontier section below;
- a buying journey (`mode:'makers'`) offers the nearest markets that sell one chosen
  item, and a search for a legend (`mode:'quest'`) leads to the one county its rumor
  named — see the buying and legend sections below;
- relationship visits use `FB.characterResidence` for one named character and
  therefore do not appear in the generic destination picker.

Sites-mode purposes also read buildings. An active building with a pilgrimage special adds
its county to the pilgrimage destinations of a traveler whose faith, through its parents,
is one of the building's listed faiths. An active building with a school special adds its
county to the study destinations of any student. Idle, ruined and otherwise dormant
buildings add nothing. The county joins the same list as authored sites, goes through the
same route, eligibility and history rules, and pilgrimage keeps its once-per-life rule. The
building's seasonal visitor gold is paid by the building, not by the journey (see
docs/designs/development.md, Special effects). The two special effects add no saved travel
field.

Purpose definitions may set `minTier`, `maxTier`, `targeted`, and `repeatable`.
A definition with neither tier bound retains the historical tier-1–2 range.
Supplying either bound opts into an explicit range: the omitted lower bound is
1 and the omitted upper bound is 7. Serfs remain excluded. `targeted:true`
removes a purpose from the generic picker, while `repeatable:true` permits later
journeys to the same county. Core relationship visits are both targeted and
repeatable; pilgrimage retains its once-per-life rule.

`FB.travelRoute` is a breadth-first route over county adjacency. It excludes
wastelands and counties without culture/religion, while authored straits remain
ordinary valid adjacency. The unmodified cost is
`ceil(2 + roundTripLegs × 0.25) + purpose.cost`. `FB.travelCost` retains that
two-argument compatibility path. Passing the optional state applies the active maintained
transport multiplier and the origin county's provisions/transport market quote to the
route supplies, then adds the purpose's fixed service fee without multiplying it.
`FB.travelLegDays(state)` is the
shared preview/departure helper: a leg takes `balance.travelLegDays` (three by default),
or the active transport level's three, two, or one days. The current protagonist's
grouped `travel.legDays` trait effect is then added and the result is clamped to at
least one day. Roadwise supplies −1 day, so it changes only journeys whose departure
snapshot is taken after the trait is earned.
`FB.travelRouteOverhead` applies the same transport multiplier and market quote to the
route supplies alone. Self-founded ventures use that helper so their selected
10/20/50-gold stake is always charged in full. `FB.developedMarketDestinations` supplies the same reachable
map/list choices to Finance and Travel without applying the personal travel cooldown.

Arrival begins a destination stay rather than an immediate return-or-settle choice.
The traveler must remain for the minimum stay before returning. It is
`balance.travelMinStayDays` (90) unless the purpose sets `minStayDays`; the core buying
journey asks for 30 days and a search for a legend for 10 (`FB.travelMinimumStay`).
The traveler also receives a destination event every
`travelWorkEventMinDays`–`travelWorkEventMaxDays` (55–85), and may remain
indefinitely. For tier-1/2 travelers, permanent settlement becomes available
after `travelSettleOfferDays` (360) and at least `travelSettleWorkEvents` (four)
destination stories.

A tier-3+ protagonist who marries the exact target of an arrived relationship
visit receives a separate post-wedding residence decision immediately after the
wedding. The visit remains in its ordinary arrived stay instead of becoming
invalid when courtship ends. The ruler may abdicate and remain as landless
gentry at the destination, abdicate and continue as the current lawful heir, or
defer. Deferral removes only the automatic prompt: **Stay after marriage…**
remains in Deeds until the journey ends, alongside the unchanged return deed.

The departure cooldown begins when `FB.travelStart` or `FB.socialVisitStart`
actually spends the cost, not when the purpose or destination picker opens.
Pilgrimage is once per character (the legacy Pilgrim trait also counts); a
purpose repeats at a completed destination only when its definition sets
`repeatable:true`. Succession clears the history.
Dispatching a venture does not start or consult this cooldown and may revisit a
market. Accompanying one uses ordinary travel eligibility and preserves the
per-character completed-destination rule.
The destination picker remembers whether time was already paused: canceling it or
confirming departure restores a running clock, while a game that was paused before
the picker remains paused. Leaving the current game closes the picker without
resuming its clock.

## Saved state and ticking

`player.travel` is either `null` or a plain JSON record containing the purpose,
home/destination/current county ids, optional service realm, phase
(`outbound`, `arrived`, or `return`), remaining and original routes, visited
counties, leg clock, departure turn/cost, encounter counts, seen cultures/events,
and additive destination-stay fields (`stayStartTurn`, `nextWorkTurn`, `workEvents`,
and last work event). A signed mercenary contract adds `travel.contract`
(`realmId`, `startedTurn`, `paidSeasons`, `renewals`), described below. Accompanied trade ventures also save an optional `venture` child for outbound cargo
and an optional `returnVenture` child (`kind`, `goodId`, `stake`, `ladingFee`, `quantity`, `strategy`, `status`)
when cargo is loaded at the destination market before returning. A buying journey also saves optional `wantedItem`, and a followed legend rumor is held beside the journey in optional `player.artifactQuest` (`artifact`, `destinationId`, `charId`, `expiresTurn`, `departed`). A targeted journey also saves optional `targetCharId`, whether
departure initiated courtship, and a reigning-ruler realm/generation stamp when
applicable. A qualifying destination wedding adds
`marriageResidence:{spouseId,destinationId,promptPending}`. This child is
additive and lazily validated; `promptPending:false` means the automatic modal
was deferred, not that the decision has expired. `player.travelHistory` is an array of completed
`{purpose,destinationId,turn}` records. `player.travelSettlement` is `null` or the
current character’s completed `{turn,destinationId}` permanent move. All initialize
lazily, so version-3 saves need no migration.
Recording a new unique non-targeted history entry adds one Roadwise acquisition point;
targeted relationship visits do not count. Three entries award the trait through the
shared life-local trait-progress API.

Cost and `legDays` are copied into the journey when departure spends the purse.
Return travel uses that saved leg duration. Reducing, upgrading, losing, or dormancy of
household transport after departure therefore cannot change a journey already underway;
old journey records missing a valid leg duration repair to the unmodified base value.

`FB.travelTick` runs once per normal game day after household/pregnancy and army
simulation and before daily events are picked. The player’s focus does not tick
while traveling, and an enterprise staffed by the player yields nothing; all
other household income and world systems continue. Personal attention is
presence-aware: it is paused on outbound and return roads, but after arrival it
advances whenever the assigned character resides in the same county, even when
the journey has another purpose. Ordinary random home events are
suppressed, but already queued events still resolve. In the `arrived` phase the
same daily tick schedules repeatable `travel.kind: "work"` stories; it does not
advance a route.

The ongoing journey and Network household rows project actual daily focus,
enterprise assignments and adult family livelihoods. They distinguish the
travelling protagonist's paused focus/labor from continuing resident staffing,
unavailable workers and understaffed businesses. Named local enterprise hires
also appear in the household roster with their existing seasonal pay. The
journey keeps portraits beside the named workers throughout outbound travel,
destination stays and return travel. Dispatching cargo leaves personal work
active because it creates no personal journey. These are presentation-only
projections: residence, property, assignments, wage contracts and saved journey
records retain their existing owners and seasonal settlement rules. No new
technology gate or data capability is introduced.

County arrivals can queue `travel.kind: "culture"` or `"road"` events. A journey
has caps of three culture and four road encounters. A genuinely foreign
destination guarantees a culture event if the route supplied none. A purpose
capstone then introduces the required stay. Once the minimum stay has passed the
**Turn back toward home** deed follows the saved outbound route; turning back
before reaching the destination still reverses the counties already reached and
refunds nothing. Staying longer keeps producing destination stories.
The ordinary non-destination road roll starts at 38% and multiplies
`1 + FB.traitBonus(protagonist,'travel','roadIncident')`; Roadwise's −15% rate
therefore makes it 32.3%. Culture encounters, destination guarantees, and option
success chances are separate and unchanged.

Death, succession, imprisonment, personal war, or moving outside the current
purpose’s tier range cancels the journey and removes queued travel events. If a
targeted character dies, becomes unavailable to an initiated courtship, or no
longer resides in the quoted destination, invalid attention/courtship state is
cleared and the traveler starts home immediately without serving the destination
stay. The post-wedding child is the narrow exception: a living spouse keeps the
relationship visit valid after courtship is cleared. An ordinary spouse shares
the temporary destination stay; a reigning spouse must still rule from that
destination. If a paid-service realm dies or moves its
capital before arrival, the traveler receives the patron-gone capstone rather than
following an invalid realm reference.

Commoner destination stays retain local-work choices. Tier-3+ stays use guest
quarters and court-residence events, and relationship journeys use personal-visit
events at every rank.

## Market visits and buying journeys

During a destination stay in a county with a town or city, a **Visit the market…** card
sits in Deeds where going into town sits at home. It offers only that county's markets,
spends one day like a visit at home and opens the ordinary shop with local goods and
prices. It has no cooldown of its own and does not touch the home visit's cooldown.
`FB.travelMarket` names the open market; leaving the destination closes it, including for
purchases made through the engine. A county with only villages offers none, and home shop
access is unchanged. Stock rules are in [items.md](items.md). Technology impact
`travel_market_shopping` is `none`.

A **buying journey** goes to one of the nearest reachable markets that sell a chosen item
as their own goods, at most `balance.travelBuyingMaxDestinations` (5). The player starts it
from Goods of the world, and cost, days, minimum stay, the price there and any blocking
reason are shown before departure (`FB.buyingJourney`). It is repeatable, opens at tier 1,
costs a 2 gold fee plus route supplies, has a 30-day minimum stay and uses the ordinary
departure cooldown. The saved `wantedItem` makes an ordinary good part of a stock rolled
during the stay. After its arrival story a buyer gets no further arrival choice. Buying
journeys need no technology (`buying_journeys` is `none`).

## Searching for a legend

**Search for a legend** is open from tier 1 while a quest waits; the rumor and quest rules
are in [items.md](items.md). It leads to the one county the rumor named, costs a 5 gold
fee plus route supplies, asks for a 10-day stay and uses the ordinary departure cooldown.
`FB.questJourney` quotes it even when departure is blocked. Arrival records the completed
journey and queues the artifact trial, which is queued again if a load lost it before it
was answered. Turning back, settling elsewhere or any cancellation ends the quest. A
journey whose quest ends on the way out turns back. Technology impact `artifact_quests`
is `none`.

## Mercenary contracts and expeditions

A paid-service arrival at a **warring** realm's capital offers a sustained
mercenary contract instead of the ordinary court-service capstone when the
traveler is a working soldier (journeyman or master — the career is itself
male-gated and tier 1–2, so the offer inherits both bounds). Accepting saves
`travel.contract = {realmId, startedTurn, paidSeasons, renewals}` on the journey
record; nothing else is stored. The destination-stay tick pays
`balance.mercContractSeasonPay` (6) at each crossed season boundary, and after
`balance.mercContractSeasons` (4) it queues the completion audience once per
term: collect the `balance.mercContractCompletionGold` (20) purse and take the
road home (the first collected contract in a life also grants the family
**Company Standard** and the Veteran trait), renew on the same terms while the
patron's war lasts, or release the contract and remain. Contract work stories
(patrol, storming parties, camp life) replace the court-service stories while
the contract stands. If the patron's war ends or the realm dies mid-term, a
peace audience ends the contract honestly with a small severance.

The contract never blocks the road home. Coming home by any ordinary route —
the return or turn-back deeds, or an invalidated journey — settles the record in
`finishAtHome`: a served-out term pays its purse even without the audience,
while an abandoned term costs `balance.mercContractAbandonStanding` (−8) with
the patron realm. Death, succession, imprisonment, and personal war cancel the
journey and the contract together through the existing cleanup. Old saves simply
lack the field; a damaged record is dropped by `travelEnsure`, never invented.

An **expedition** is the adventuring counterpart for any non-serf tier (a landed
ruler deliberately accepts a temporary expedition; it changes no career). Its
capstone offers recording or profiteering; the first recording at a genuinely
foreign destination writes the family **Travel Journal** exactly once per
protagonist life (`player.flags.expedition_journal`), and expedition work
stories cover guides, foreign markets, and lawless miles. Return, settlement,
and the destination cooldowns follow the ordinary travel rules, so an
expedition can never strand the traveler.

## Frontier withdrawal and commoner settlement

An optional province settlementPolicy of protected excludes that scenic anchor
from frontier destinations and rejects a stale departure or homestead attempt.
Omitted policy and ordinary retain the existing behavior. Noble candidates,
frontier candidates/eligibility and direct materialization share the pure
FB.wastelandSettlementEligible fact. Rejection precedes ownership, population,
market, development, sites, money, plots, messages, RNG and UID changes. The
current pickers explain protection through localized text without asserting
historical vacancy. Independent inhabited routes remain ordinary routes.
Technology impact scenic_settlement_protection is none: this is a boundary on
world representation, with no credible discovery dependency. Existing travel
and holdings gates remain unchanged.

The **Withdraw into the wastes** purpose (`mode:'frontier'`, tiers 1–2,
`repeatable`) sends a freeholder or gentry household beyond the settled world
without granting noble land. Destinations are wasteland provinces that border
at least one reachable settled gateway county: the route is computed through
the ordinary settled-only BFS to the nearest reachable gateway (county ids
break ties), then extended by a single final wasteland leg. Wastelands remain
impassable for every generic mover — personal routes, gift couriers, and trade
ventures still run through the settled-only `FB.travelRoute`, and the army
route search never uses a wasteland as a leg. Departure snapshots
`travel.frontier = {gatewayId, holderId, sovereignId, charId, milestones}`
beside the journey's own frozen route, cost, and start turn; a damaged record
is dropped by `travelEnsure`, never invented, and the tick cancels a journey
whose attempt can no longer resolve (wrong protagonist, missing gateway, or a
destination no longer empty).

Arrival queues the frontier capstone and begins the ordinary destination stay,
but the work-event pool admits only purpose-written frontier stories —
shelter, water, food, weather, solitude, visitors, faith, illness, tools, and
the persist-or-turn-back decision (`data/events_travel.js`). Their genuine
work options advance the saved `frontier.milestones` count through
`frontier_milestone`; survival options grant nothing. The turn-back option
appears only once the ordinary minimum stay has passed and then performs the
ordinary return.

`FB.frontierSettlementEligible` requires the arrived phase, tiers 1–2, the
character's unused lifetime permanent move, a still-settled adjacent gateway,
the ordinary one-year residence (`balance.travelSettleOfferDays`), and
`balance.frontierMilestonesRequired` (4) successful work milestones.
`FB.frontierStatus` derives the unsaved progress summary (gateway, phase,
milestones, residence, availability) shown in the Deeds travel commitment row,
the journey review, and the settlement sheet.

`FB.frontierSettle` materializes the county through the shared
`FB.materializeWasteland` helper (see [provinces.md](provinces.md)): the
settler's culture and faith, development 1, no de jure membership, and the
gateway county's **live** political holder and sovereign (the departure
snapshot is the fallback and the deterministic reference). The household then
moves through the ordinary travel-settlement cleanup — which consumes the
one-per-character `player.travelSettlement`, so the same protagonist can never
chain frontier colonies — and receives `balance.frontierSettlementPlots` (1)
starter land plots at the new county's head settlement through the ordinary
`player.landPlots` holdings rules. No county title and no `player.provs`
entry is ever granted. Death, succession, imprisonment, personal war, and
leaving tiers 1–2 end the attempt through the existing journey cleanup, and
turning back abandons it without any property changing hands. No autonomous
unowned population, demographic migration, wilderness inventory, or parallel
hermit economy is simulated; once the county exists, ordinary holdings,
household work, development, mortality, and political rules take over.

Technology impact: `commoner_frontier_settlement` is `none`. Withdrawing onto
empty land is a core life-path and recovery choice riding ordinary travel and
holdings; no innovation credibly unlocks or improves it.

## Gift couriers

`FB.giftDeliveryPreview` compares the sovereign owning `player.provinceId` with the
sovereign owning the recipient’s destination. Same-sovereign gifts retain the immediate
path. A foreign ruler’s destination is the current capital; an ordinary character’s is
`FB.characterResidence`. Foreign dispatch uses `FB.travelRoute` from the permanent home
and freezes the route, `FB.travelLegDays` result, exact cash/item, effect, recipient
identity, and outbound ETA. Passing `{readOnly:true}` makes the preview inspect courier
records without running legacy repair or synchronizing a materialized ruler. Read-only
visit and courier previews also inspect the saved travel, Transport standard, and realm
technology records through snapshot helpers rather than normalizing them. Interaction card
builders use these forms so opening a target never changes saved state.

`player.giftDeliveries` is an additive array of JSON-only records. Each record saves its
sender character, ruler-generation or character recipient, gift kind and exact payload,
semantic item snapshot, effect, dispatch home, destination and sovereign, current county,
phase (`outbound` or `return`), remaining/original route, leg clock, start/arrival turns,
and any failure reason/return home. Multiple recipients may have couriers, but
`FB.giftDeliveryPending` permits only one record per recipient.

`FB.giftDeliveryTick` runs once beside `FB.travelTick` on every ordinary player day and
never in Observe mode. Delivery applies standing and starts the existing recipient
cooldown only on successful arrival. A dead sender, dead or succeeded recipient, moved
recipient, or moved capital marks failure without reversing the outbound road. At the
original destination the courier starts a new route to the player’s current permanent
home; a later permanent move reroutes that return. Cash is refunded or the exact item is
restored only on reaching that home. Dispatch, delivery, failed return, and restoration
write durable localized Chronicle descriptors.

## Settlement

Committed permanent settlement records the played head's first permanent move
in Life history and the linked Family landmarks overview. Eligibility checks,
visits, return travel and repeated settlement calls do not create entries.

`FB.travelSettle` is restricted to freeholders and gentry and moves
`player.provinceId` only after the destination capstone.
Culture, faith, enterprise ownership, finance contracts, and the active rival
remain unchanged. Enterprise staffing does not: the confirmation lists every
assigned worker who will no longer share the enterprise's province, and
settlement clears those worker ids and locks so the remote property stands idle.
Home-local lord, priest, friend, notable, cultivated-friend
contacts, courtship, and personal social attention are cleared; the lord and priest are
immediately regenerated from the destination.
The map’s household marker then moves to the new home. The action is exposed only
after a year and four work stories, uses an explicit confirmation, writes
`player.travelSettlement`, and cannot succeed again during the same character’s
life. A province-scoped incoming guild monopoly is a local right and ends during this
permanent move; other household property and institutional records keep their own
ordinary rules. Succession clears the lifetime settlement marker for the heir.

The marriage-residence move deliberately bypasses the year and four-story
requirements, but it consumes the same one-per-character
`player.travelSettlement`. Continuing as the same character uses the ordinary
settlement cleanup for destination-local roles and relationships while keeping
marriage, household wealth, items, holdings, enterprise ownership, and finance
contracts. Its confirmation uses the same exact enterprise staffing-impact
preview.
Continuing as the heir cancels the journey through living succession instead:
the household home does not move, and the former protagonist and wedding spouse
receive explicit residence in the destination county.

An accompanied self-founded venture adds only `travel.venture`: its kind, selected
commodity, origin quote, purchased quantity, stake, separately paid overhead,
destination/route snapshot, status, and irreversible settlement fields. No matching
finance investment record is created. The normal trade capstone multiplies the quantity
by the live arrival price and its former 1.2× cautious, 2.5× bold-success, or 0.3×
bold-failure outcome; delivered stock never exceeds the purchased quantity. A legacy
travel venture without commodity fields retains its fixed-stake payout. Turning back before arrival, death, succession,
imprisonment, personal war, or leaving tiers 1–2 discards or cancels this travel-owned
record without a refund or later payout.

The public surface is `FB.travelLocation`, `FB.travelRoute`,
`FB.developedMarketDestinations`, `FB.travelDestinations`, `FB.travelCost`,
`FB.travelRouteOverhead`, `FB.travelLegDays`, `FB.travelStart`,
`FB.travelEligible(state, purposeId?)`, `FB.socialVisitPreview`,
`FB.socialVisitStart`, `FB.travelTick`, `FB.travelStayDays`,
`FB.travelReturnEligible`, `FB.travelSettlementEligible`,
`FB.travelMarriageResidenceEligible`, `FB.travelMarriageResidence`,
`FB.travelTurnBack`, `FB.travelReturn`, `FB.travelSettle`, and `FB.travelCancel`.
The market, buying and legend surface is `FB.travelMarket`, `FB.travelMinimumStay`,
`FB.buyingJourney`, `FB.questJourney`, `FB.travelQuestOpen`, `FB.travelNearest` and
`FB.travelRoadOpen`.
The contract surface is `FB.mercContractOffer` and `FB.mercContractActive`.
The frontier surface is `FB.frontierSettlementEligible`, `FB.frontierStatus`,
and `FB.frontierSettle`, with the event handlers `frontier_milestone`,
`frontier_leave_ready`, and `frontier_go_home`.
The courier surface is `FB.giftDeliveryEnsure`, `FB.giftDeliveryPreview`,
`FB.giftDeliveryPending`, `FB.dispatchGiftDelivery`, and `FB.giftDeliveryTick`.
`FB.socialVisitPreview(state, character)` returns an object with `eligible` and
an optional localized `reason`, or the resolved destination, route, legs, leg
duration, one-way days, cost, minimum stay, daily Standing rate, active days to
the relationship threshold, and estimated days from departure. Passing
`{courtship:true}` to `FB.socialVisitStart` begins a geographically valid suit
as part of the same departure.

Settlement-folk presence follows physical travel state. Home residents are available
when no journey exists; destination residents become available only after the journey
enters `phase:'arrived'`. Intermediate road counties expose no roster and cannot host a
local activity. Arrival creates the destination’s deterministic bounded cast and prunes
unconnected casts outside home and the new location; return performs the same cleanup at
home. This does not add a new travel purpose in the first release.

A daily courier batch normalizes the delivery list once, records completed deliveries in a transient set, and removes them together at the end. Returning cash and items still settle in original delivery order, and pending-delivery queries exclude completed records during the batch. The removal set is cleared even when an effect throws and is never saved.


The targeted repeatable tournament purpose permits free adults through tier 7. It preserves household home, reuses routes, transport and road incidents, and exempts only its own journeys from the yearly departure cooldown and 90-day stay. Its quote reserves a physical return and requotes onward legs from the current venue. War starts that return before generic cancellation; return movement remains permitted during war, while death, captivity and succession keep priority. Exile still blocks entry into a prohibited county. Local attendance never replaces another journey. See tournaments.md.


Religious activity adapters

travelSiteSnapshot reads one authored site through the ordinary route, eligibility and history constraints without repairing travel or household standards. Explicit religious activity journeys attach a declaration to the same player.travel record. Their start-turn context makes a stale capstone reject before reward effects, and completion records a journey without asserting a separately performed rite. Activity profiles add no second route, charge or pilgrimage reward. Existing unwrapped saved journeys remain unchanged. See docs/designs/religious-activities.md.

Arrival subscriptions

Arrival at the declared destination emits travel_arrival through the shared eventSubscriptions catalogue after the existing foreign-culture encounter check. The event context includes locationId and destinationId and retains the ordinary protagonist defaults. These queued entries carry travel:true, so journey cleanup removes them with other pending travel events. The subscription has no authority to bypass a journey, destination or contract transaction.

Authoring contracts

Travel purpose identity is independent of its algorithm. travelRules declares the shared journey kind, encounter purpose and arrival event, while travelDefaults selects automatic trade, social, scheduled-games, buying and legend-search entry points. New purpose ids keep their own saved history and use the existing cost, route, patron, settlement and stale-journey checks. The complete field contract is in docs/MODDING.md.

Named companions on ordinary journeys

An opted-in household party can start an ordinary sites-mode journey for exact separately consenting people. The travel record carries householdPartyId and keeps the only route and movement clock. Named companions project that journey through FB.characterLocation while their permanent FB.characterResidence stays unchanged. Actual county crossings update bounded interruption checkpoints. Cancellation preserves reached position using partyInterrupted rather than implying arrival or a return home. The story review owns group return confirmation; direct solo return controls cannot bypass it. A normal destination stay retains its prepaid return fare and saved speed, while an interrupted recovery route prices current provisions and transport separately. Selective settlement uses the existing eligibility gate and changes only the accompanying people, retaining excluded permanent residences. See docs/designs/household-parties.md for consent, care, partial failures and optional save records.

Named camp continuity and new survivor roads

Named journey conflict checks distinguish an untouched pending expedition option from participation: without a requested role or held location it permits otherwise lawful departure and continuing paid recovery. Requested pending roles, active or suspended commitments, held locations and actual mobile principals retain their exclusions. Camp recovery retains the original binding, separately pays for its ordinary road once and releases home work only on actual return.

Optional named civilian companions project the canonical migration, separately from field armies and the protagonist's personal-admission place. The named and personal adapters share current/checkpoint projection before personal carriage closes. Lost command consent, term, care, custody or migration cannot infer arrival elsewhere. Family refusal preserves solo admission; a continuing original adult is released to that personal carrier while exact relatives stop at their actual checkpoints. A whole-party withdrawal or continuing parental-care group stops personal carriage through its existing owner.

A camp_return or explicit survivor_return prices ordinary current provisions/transport from the actual checkpoint for the exact reviewed eligible people. The new road uses the existing player.travel clock and householdPartyId; its recovery identity is separate from the immutable original carrier. Survivor recovery requires that protagonist already be a named stranded adult and includes only self and the exact reviewed existing dependent-care group. It adopts no absent heir and renews no other adult consent. Cancellation retains the next reached county. Ordinary selective permanent settlement retains its existing destination work and residence requirements; camp admission supplies no shortcut to those rights and no refuge journey.

Personal visit to Novgorod, 1241

The alexander_visit_1241 purpose is an ordinary non-targeted sites-mode expedition visit to the existing Novgorod county. It is available in high_medieval during 1241 to eligible free tier-1/2 travelers at the ordinary five-gold base price; the canonical route quote determines the full price and duration. The recall graph offers it only during its live reply window, while ordinary travel remains available independently. Beginning a journey pays once from the private purse; an existing journey retains its ordinary terms across the purpose's year boundary. Its separate arrival acknowledgment starts the ordinary visit without money, office, troops or family carriage. The permanent household home and public authorities remain independent. This adds destination content to the existing journey capability, with no new technology dependency, transaction or saved field.

## Presentation

The **Take to the road…** deed opens a purpose dialog filtered by the traveler’s
rank, then a map picker
with marked valid destinations and a synchronized, focusable destination list.
Map taps and list buttons select the same county and preview the settled-only
route; the final confirmation states county legs, days each way, and exact cost.
List selection updates its pressed state, summary, and Continue eligibility before scheduling
the map work after that paint. Travel uses `FB.map.selectProvince`, which draws cached crisp and
smooth outlines inside the selected county's bounds without allocating the ordinary world-sized
realm-focus raster. The route and destination marker retain their existing map presentation.
It also states the 90-day destination stay and whether this character’s one lifetime
permanent move remains available. Freeholders and gentry see every ordinary
purpose; barons and higher see pilgrimage and study, while relationship travel
begins from a named character sheet. Ruler reviews describe guest residence and
never expose permanent-settlement controls.
The Trade Venture purpose and Coin & Credit’s **Form your own venture…** action share
that picker. Their setup chooses 10/20/50 gold, lists only reachable development-4+
markets, and previews stake, transport-adjusted route overhead, road time, exact
dispatch date, and cautious/bold loss risk before any payment. Dispatch controls remain
available during the personal travel cooldown; the accompanied option displays its
ordinary travel/cooldown rejection in place.
The picker pauses time, supports the normal map keyboard navigation, number keys,
Tab, Enter, and Escape, and becomes a bottom sheet on narrow screens. During a
journey the map keeps the gold household flag at home, draws a separate traveler
compass and remaining route, and the Deeds panel replaces focuses/actions with
current journey status and **Turn back toward home**. At the destination the status
also counts days into the visit, guest residence, or local stay. Return unlocks
after 90 days; for freeholders and gentry, a year and four work stories unlock
**Settle here permanently…**, whose confirmation names the destination,
preserved property/culture/faith, and the once-per-character-life limit.
