# Temporary modifiers

Temporary modifiers are data-defined, save-safe effects attached to a county, to the
protagonist's participation in the one active great holy war, or to a realm or a living
character (see Local life as data). There are no route, AI-participant or ordinary-war
scopes, and campaign records do not persist into a later campaign.

## Catalog and storage

`data/modifiers.js` owns `FBDATA.modifiers`. Each id maps to a complete record:

```js
{
  name: 'Granaries Opened',
  icon: '🌾',
  desc: '...',
  scope: 'county',
  days: 1080,                 // optional; absent means no fixed turn expiry
  upkeep: { gold: 2 },        // optional seasonal direct-demesne cost
  fx: { famine: -0.30, commonVoice: 8 }
}
```

County instances are stored as
`state.modifiers.county[provinceId] = [{id,endTurn?,sourceEventId?}]`. They belong to the
county rather than its current holder and therefore survive ownership changes. The
optional `sourceEventId` is a locale-neutral pointer to the granting event; it lets Land
and Governance name a surviving story source without saving rendered prose. Campaign
instances are stored as
`state.greatHolyWar.modifiers = [{id,endTurn?,sourceEventId?}]`; they affect only the
protagonist's valid vow in that campaign. Realm and character instances are stored as
`state.modifiers.realm[realmId]` and `state.modifiers.character[charId]`, lists of the
same records. Each store exists only while it holds a record, so a campaign without
them saves as before, and repair drops the records of a fallen realm or a dead
character. A record may also carry `stacks` (a whole number above 1, for a row with
`maxStacks`) and `sourceCondition` (the condition type that attached it; see Local life
as data).

`FB.ensureModifiers(state)` lazily creates the county container, repairs both scopes,
discards unknown ids, invalid shapes, and invalid county ids, and collapses duplicate ids.
A record without `endTurn` remains permanent. A duplicate permanent record wins over a
timed one; otherwise the latest valid expiry wins. This is an additive repair under save
format 3.

`FB.modifierTick(state)` runs daily. It expires records at
`state.turn >= record.endTurn` and emits localized Chronicle descriptors for gains and
natural expiries. Adding an already-active id refreshes its catalog duration without
stacking it or repeating the gain notice. A refreshed event grant also replaces the
semantic source id with the most recent granting event. The tick retains the normalized
storage identities and nearest timed expiry in memory, so quiet days before that turn do
not rescan every county record. Modifier mutations invalidate that snapshot; loads and
campaign replacement also miss it by identity and repair normally.

A tick after such a mutation still does the whole repair in the same order, but reads
only the lists it can change. Each county, realm and character store keeps a clock with
the next turn at which a record of each list ends or recovers. `FB.addModifier` and
`FB.removeModifier` take their list off the clock, so the next tick repairs and reads it
again; a change of support or of fiscal support touches no list. The clock is derived,
never saved, and dropped when the store, the catalogue or the world is replaced and by
every `FB.ensureModifiers` call. Code that edits a stored record must do so right after
the `FB.addModifier` call that granted it, before the next tick. Liveness of realms and
characters is still asked for every record holder in each repair.

When `js/institutions.js` is present, adding or refreshing a recognized county effect
also upserts its legal `state.privileges` provenance; removing or naturally expiring the
effect removes that wrapper. This does not change modifier storage or arithmetic. The
wrapper supplies holder, grantor, scope, rights, duration, and revocation terms to the
privilege sheet and survives county transfer for exactly as long as this record does.

## Core county content

The institution-content tranche adds seven bounded county definitions:

The pre-existing `open_storehouses` modifier also adds 15% provisions production while
its lord-funded stores are active, and `covert_sabotage` now reduces all production by
15% and market-flow capacity by 10% alongside its fiscal and levy effects.

- `market_charter` — +8% county tax, −8% construction cost, and 1 gold seasonal
  upkeep plus 15% market-flow capacity for 1,440 days;
- `contested_tolls` — −10% county tax and +25% harmful `unrest` exposure for
  720 days, with 20% less market-flow capacity;
- `levy_exemption` — −12% county levy and +6 effective Popular support for
  1,080 days;
- `muster_burden` — +15% county levy, −6 effective Popular support, and +15%
  harmful `unrest` exposure for 540 days;
- `roads_patrolled` — +4% county tax, −20% harmful `unrest` exposure, 12% more
  market-flow capacity, and 1 gold seasonal upkeep for 720 days;
- `settlement_grudge` — −7 effective Popular support and +25% harmful `unrest`
  exposure for 900 days.
- `tax_concession` — −8% county tax, +6 effective Popular support, and −10%
  harmful `unrest` exposure for 1,080 days.

Council and Estates choices grant the original six; a settled collective demand for
tax remission grants `tax_concession`. Plot discovery, a failed obligation scheme, a
border response, and a foreign merchant compact provide cross-system sources.
`parliament_local_redress` can end Contested Tolls or Settlement Grudge and replace the
dispute with a positive charter; natural expiry remains the fallback.

Ordinary aggressive conquest grants `conquered_without_right` for 4,320 days:
-15% county tax, -20% levy, -40 Popular support initially, and +40% harmful unrest.
Every unjust declaration also grants `aggressive_rule` to all currently ruled
counties, initially -20 support. Each subsequent declaration increases the new
hit and conquest penalty by 10 points. See [war.md](war.md) for stacking rules.

Recovering definitions use `recoverSupport:true` and `supportPerStack:-10`.
Instances may retain `supportStacks`, `supportDebt`, and `supportSince` alongside
`id`, `endTurn`, and `sourceEventId`. Debt is positive; its remaining negative
support effect falls by one twelfth each completed year. A refreshed declaration
rebases remaining debt and restarts the twelve-year clock. Other modifier effects
last until expiry. The daily cache schedules annual recovery boundaries as well
as expiries, keeping derived output and UI caches current.

Deliberate conversion (see [conversion.md](conversion.md)) supplies `zealot_unrest`
and `cultural_unrest`: 1,440 days of +35% harmful `unrest` exposure, −12 effective
Popular support, −8% county tax, and −5% county levy. A household faith conversion grants
`zealot_unrest` to the home county; a realm faith conversion grants it to every county the
player holds. A household culture conversion grants `cultural_unrest` to the home county
and any player-held counties that do not share the newly adopted culture.

County community projects add `community_coercion`: 720 days of +40% harmful `unrest`
exposure, −8 effective Popular support, −5% county tax, −8% county levy, and −10% market
flow. Starting a controlled coercive project grants it immediately, and each controlled
annual resolution refreshes it. If the sponsor loses control or the project stops, the
county keeps the political aftermath only until the ordinary timed record expires.

Royal religious-tolerance and settlement policy (see
[council.md](council.md)) adds five standing definitions without `days` — they have no
calendar expiry because the policy, not the clock, ends them: `persecuted_minorities`
(+5% county tax, −10% levy, −10 Popular support, +30% `unrest` exposure, −15% market flow),
`tolerated_minorities` (−10% `unrest` exposure, +4 Popular support, +5% market flow),
`protected_worship` (−15% `unrest` exposure, +6 Popular support, +2% tax, +10% market
flow), `closed_settlement` (+4 Popular support, −10% market flow, −4% tax), and
`encouraged_settlement` (−3% tax, +10% market flow, 1 gold seasonal upkeep per county).
`FB.realmPolicySync` in js/institutions.js is their only writer and remover: it applies
them to the sovereign player's directly held counties (minority-faith counties for the
tolerance levels) while the level stands, and strips them when the level, the holding,
or the crown lapses.

## Public APIs

- `FB.addModifier(state,id,pid?,options?)` and
  `FB.removeModifier(state,id,pid?,options?)` mutate one scope.
- `FB.hasModifier(state,id,pid?)` tests active records.
- `FB.countyModifierRecords(state,pid)` and
  `FB.campaignModifierRecords(state)` return active records.
- `FB.countyModifierSnapshot(state,pid)` returns the same repaired projection without
  writing it back, for read-only overview surfaces.
- `FB.modBonus(state,key,pid)` sums a county effect key.
- `FB.campaignModBonus(state,key)` sums campaign effects only while the protagonist has a
  current, renewed, unwithdrawn vow.
- `FB.modifierUpkeepEntries(state,key?)` and `FB.modifierUpkeep(state,key?)` read costs
  from `FB.modifierCounties` (see *Whose counties* below).
- `FB.modifierRemainingDays(state,record)` returns an integer or `null` for an untimed
  record.
- `FB.realmModifierRecords(state,realmId)` and `FB.characterModifierRecords(state,charId)`
  return active realm and character records; `FB.realmModBonus(state,key,realmId)`,
  `FB.characterModBonus(state,key,charId)` and `FB.countyRealmModBonus(state,key,pid)`
  (the county's holder and every liege above it) sum their effects. For realm and
  character scope, `pid` in the mutating calls is the realm or character id.
- `FB.modifierCatalogFaults(data?)`, `FB.modifierKeyInUse(key)`,
  `FB.evaluateConditionalModifiers(state,options?)`, `FB.conditionalModifierIndex()` and
  `FB.invalidateModifierCatalogue()` belong to conditional modifiers and the effect key
  registry (Local life as data).
- `FB.countyPopularSupport(state,pid)` adds that county's active `commonVoice`
  effects to `state.countySupport[pid]` (default zero). `FB.popEffective` remains
  a compatibility query for the current county, with no personal score.

Callers do not write effective Popular support back into state. Existing gains, losses, and
yearly decay change only the county base. Base support is bounded to -100..100;
temporary debts can take the displayed total below -100. Tax and levy output use
`clamp(1 + total / 100, 0, 2)` after ordinary county modifiers. Uprising resistance
then multiplies the remaining output, using that same county's support.

## County effects

Supported county keys are:

- `tax`: fractional county tax before domain, national, council, position, monopoly, and
  liege adjustments. It applies to vassal counties contributing dues as well as the
  player's own counties.
- `levy`: fractional base county levy before technology, Martial, and domain adjustments.
- `buildingCost`: fractional construction-cost multiplier in the affected county.
- `marketProduction`: fractional adjustment to every basket produced in the county.
- `marketProvisions`: fractional adjustment to provisions production only.
- `marketFlow`: fractional adjustment to the county side of each adjacent market edge.
- `commonVoice`: flat Popular support belonging to the affected county, regardless
  of whether its ruler is the player or AI.
- Event tags such as `famine` and `unrest`: fractional scaling of harmful tagged-event
  outcomes in the event's snapshotted county.
- `populationGrowth`: fractional adjustment to the county's natural growth rate in the
  annual population pass while the county is below its capacity; decline above capacity
  is unchanged. Realm records of the county's holder and every liege above it add to it.

County upkeep is charged only while the county is one of `FB.modifierCounties`. It feeds
seasonal settlement, reliable income, and the localized income ledger. County-local
effects, support, and the Land-panel chip continue after a transfer; only the
former holder's upkeep stops.

## Whose counties a county modifier acts on

One explicit rule, `FB.modifierCounties(state)`, because several consumers used to decide
it separately and disagreed. A landed ruler experiences the modifiers on the counties
they hold directly. A baron holds none: their seat is their liege's county. But the
estates that grant these records sit from tier 3, and the agenda that grants them is
chosen by reading that seat, so the seat is where they act. `FB.modifierSeat(state)`
names that substituted county, and returns `null` for a ruler who holds counties of
their own.

Upkeep, county tax, county levy, and the Governance projection read this ownership
rule. Support itself belongs to each county regardless of ownership. They did not always: upkeep and Popular support went through `FB.demesne`, which
substitutes the seat, while tax, levy, and Governance read `player.provs`, which is empty
at tier 3. A baron therefore paid for a Market Charter that returned no tax, was granted
a Levy Exemption that changed no muster, and could find neither record in Governance.

Consumers that sum over held counties do not gain rent or levy from a seat they do not
hold. They add the seat's *effect* to what the player does have: the tier-3 rent floor
carries the seat's `tax` fraction, and the standing barony household carries its `levy`
fraction, each itemized like any other modifier line.

## Campaign effects

Supported campaign keys are:

- `supplyUse`: fractional adjustment to the live player host's seasonal logistics.
- `contribution`: fractional adjustment at the shared player-contribution award function.
- `withdrawalPenalty`: fractional adjustment to the shared piety and prestige costs.
- `marchSpeed`: fractional speed used by
  `round(baseDays / max(safeDenominator, 1 + marchSpeed))`, with a one-day minimum.
- `battleOdds`: fractional multiplier on the player host's battle power.
- `desertion`: a seasonal fraction resolved daily as
  `men * desertion / 90`, using `FB.rng` for fractional seeded rounding and normal unit
  loss order.

These values never affect AI participants or ordinary-war-only hosts. `Oathbound Host`
is synchronized centrally: calling or answering a valid vow and renewing an inherited
vow adds it; succession pending renewal, withdrawal, settlement, or campaign destruction
removes it. Withdrawal costs are calculated before that removal. `Fractured Command` is
a documented compatibility/test fixture: it is fully authorable through
`FB.addModifier`, but core content deliberately has no grant path until a follow-up
campaign system exists.

## Event integration

Events may declare top-level `tags:['famine','unrest']`. `FB.eventTagBonus` sums the event
county modifier and, when available, `FB.traitBonus(player,'estate',tag)`. The summed
factor is `max(0, 1 + bonus)`.

Only negative signed effects are scaled: gold, prestige, piety, health, war service,
research, popular opinion, liege opinion, role opinion, and negative skill changes.
Positive rewards, chances, flags, custom handlers, metadata, and all other effects remain
unchanged. The interpreter clones changed effect objects instead of mutating source event
data.

`addModifier:{id,pid?}` and `removeModifier:{id,pid?}` are event effects. County
targeting resolves explicit `pid`, then the queued event's `locationId`, then the
player's current home province. Campaign targeting uses the matching active great holy
war. Event grants record the event id as `sourceEventId`; direct API callers may pass
the same semantic option explicitly. `hasModifier` is a trigger and option requirement
accepting either an id string or `{id,pid?}`. Event contexts snapshot `locationId` when
queued so a delayed county event cannot drift with later travel.

## Presentation and mod replacement

The selected Land county shows every active county record. Governance repeats the exact
records for directly held counties beneath the active institution, without becoming a
modifier-management screen. The great holy-war service section shows campaign records.
Each localized native-button chip includes icon, name, and remaining days (or “Until the
campaign ends”); hover exposes the description and effects on pointer devices, while
click, tap, Enter, or Space opens an accessible detail modal.

The detail modal uses the shared asset/effect row to separate county/campaign
ownership and scope, event-granted setup, seasonal upkeep, mechanical effects,
transfer behavior, and exact expiry. When `sourceEventId` resolves, it also localizes
the granting event title. Event options that add, refresh, or remove a modifier append
a text preview naming the modifier, target county, duration, exact supported effects,
upkeep, and transfer rule; chance branches label success and failure separately.

Runtime JSON mods may provide a top-level `modifiers` object. Like traits and other
id-keyed definitions, a later mod replaces the complete definition at a matching id.
Catalog ids and numeric state remain locale-neutral; `name` and `desc` are structured
display fields and are extracted for localization.

`covert_sabotage` is the intrigue-owned county record. Success applies it through the
ordinary `FB.addModifier` API for 720 days with `tax:-0.12`, `levy:-0.12`, and
`unrest:0.25`. It remains attached to the county through conquest and expires through
the shared daily modifier tick; intrigue has no parallel county timer or cleanup path.
The existing Land chips, tax/levy consumers, event-tag scaling, save repair, and mod
replacement rules therefore apply unchanged.


`commons_uprising` is an institutions-owned county modifier lasting 180 days, with
a live tax and levy reduction: 25% at effective Popular support -20, rising
linearly to 100% at -100. The penalty is applied after other county modifiers
through `FB.modBonus`; `FB.modifierEffects` supplies matching display values.
Support recovery eases the penalty without extending its deadline. No severity
value is saved. It has no Popular support penalty, upkeep, or autonomous
army. The local uprising lifecycle removes it early after a concession, successful
suppression, or exit from the originating ruler's subrealm. Internal vassal transfers
preserve disruption and its expiry. A county transferred outside that authority loses its modifier;
other participating counties continue. Succession ends the entire incident. Its fixed expiry is never extended after a failed response.

## Public distributions

`public_distribution` is a county modifier with +5 `commonVoice` for 360 days and no
upkeep, production or stock effect. The shared Finance distribution action applies it
to directly governed counties after payment. AI uses the same action above its reserve
target. A ruler may pay only once per 360 days; larger sums do not stack or improve the
modifier. It follows normal county ownership and expiry rules. The owning capability
has technology impact `none`, as ordinary governance requires no research gate.

## Fiscal support

Fiscal pressure is a scalar contribution from `FB.fiscalSupport`, not a growing
county-modifier list. It follows current direct ownership. Stage changes advance
the existing modifier revision and the military county signature includes the
contribution. Emergency extraction uses the ordinary fixed-duration
`fiscal_extraction` county modifier and existing refresh/expiry behavior.

## Local life as data

Each New Year `FB.countySupportYear` keeps `balance.countySupportYearlyRetention`
(default 0.85) of every county's base Popular support, rounded toward zero. Era,
government form, bookmark and mod layers may set it to any number from 0 to 1. Exact
keys and checks are in `docs/MODDING.md` (Local life as data).

### Conditional modifiers

Conditional modifiers attach to and detach from a county, realm or character because of
data conditions rather than an event or action. Their rows go in the contract rows and
content blocks of `data/modifiers_conditional.js` and join `FBDATA.modifiers` at load,
rejecting an id that already exists; a JSON mod adds them through its ordinary
`modifiers` table. The region "Local life: conditional modifiers" in `js/modifiers.js`
holds the evaluator.

A conditional row is an ordinary modifier record (`name`, `icon`, `desc`, `scope`, `fx`,
optional `days` and `upkeep`) with these fields:

| Field | Meaning |
|---|---|
| `scope` | `county`, `realm` or `character` |
| `attach` | Conditions that must all hold for the modifier to attach; at least one |
| `attach.terrain`, `attach.climate`, `attach.seasonKind` | Lists of terrain ids, climate zone ids and local season kinds |
| `attach.war` | `county` while the county is a war objective or occupied in an active war, `realm` while its realm or that realm's sovereign is at war |
| `attach.holderDiffers` | `culture`, `faith` or a list of both: the holder differs from the county majority on any listed axis |
| `attach.minorityShare` | `[least, most]`, from 0 to 1: share of the county's people in its second-largest community |
| `attach.development` | `[least, most]` county development band |
| `attach.settlementKind` | Settlement kind ids of the county's head settlement |
| `attach.years` | `[first, last]` whole-year window |
| `attach.near` | `{ holySite }` (a pilgrimage travel site id) or `{ landmark }` (a landmark building id), with optional `within`, 0 to 10 counties of land adjacency (default 0, the site's own county); a landmark must be standing |
| `detach` | `conditions` (default): leaves at the first season boundary its conditions fail; `expiry`: each season the conditions hold renews `days`, and the record ends when they run out |
| `days` | Required with `detach: 'expiry'`, a whole number of at least 1; not allowed otherwise |
| `maxStacks` | 1 to 100: each further season the conditions hold adds one stack, and every effect is multiplied by the stack count |
| `stackDecay` | 1 to `maxStacks`: the stacks lost each season the conditions fail; the record leaves when no stack remains |
| `source` | The attach condition recorded as the record's `sourceCondition`; default the first condition in the order of the table above |

Bounds are inclusive. Every condition except `years` reads a county: a county reads
itself and its holder; a realm reads its capital (the player's realm falls back to the
player's county); a character reads the capital of the realm they rule, and the player
character reads their home county with the player's realm while it stands, otherwise
that county's holder. The player's culture is the player character's. Candidates are
every playable county, every living realm, the player character and the materialized
ruler of every living realm.

`maxStacks` generalises `supportPerStack`: a granted record of a row with `maxStacks`
also gains a stack when granted again while active, unless `options.stacks` sets the
count. A row cannot combine `maxStacks` with `supportPerStack` or `recoverSupport`, and
`detach`, `source` and `stackDecay` need `attach`.

Rows are compiled into an index keyed by condition type, rebuilt only when
`FBDATA.modifiers` or `FBDATA.fxKeys` is replaced or `FB.invalidateModifierCatalogue()`
runs (a JSON mod's apply calls it). Terrain, climate zone and nearness narrow a
county row's candidates once per world and bookmark. `FB.modifierTick` calls the
evaluator first each day: on the first day of a season it evaluates every row; on other
days it re-evaluates only the rows reading `war` or `holderDiffers`, and only when the
active wars or the realm holdings and lieges have changed since its last look. No county
is tested daily otherwise. `FB.evaluateConditionalModifiers(state, { types, ids })`
re-evaluates at once, optionally limited to rows using the listed condition types or to
the listed rows. The first attachments of a new campaign come at its first season
boundary.

The evaluator attaches with `FB.addModifier(state, id, target, { sourceCondition })`, so
records use the ordinary saved instance shape plus `sourceCondition`; the conditions
themselves are never saved. A record without `sourceCondition` was granted by an event or
code: the evaluator never removes or duplicates it, and granting an id the evaluator
attached removes `sourceCondition`, handing the record to the grant. A record whose row
no longer declares `attach` is removed at the next season boundary. A row with faults is
never evaluated; bookmark validation reports it.

The content block of `data/modifiers_conditional.js` ships 26 county rows: religious
minority tension (`local_religious_tension`: another-faith ruler and a 10–50% second
community), frontier march (`local_frontier_march`: development 0–2 under a ruler of
another culture), steppe raiding (`local_steppe_raiding`: steppe terrain), four dated
plague windows (`local_plague_first` 541–544, `local_plague_return` 558–561,
`local_plague_later` 664–666, `local_plague_black_death` 1347–1352, for development 2 or
more), arid drought (`local_drought`: arid climate in `hot_dry`, so it never attaches in
867 which has no authored climate zones), 15 holy-site pilgrimage seasons (within 1 step
of a pilgrimage site, several with historical year windows), fair season
(`local_fair_season`: autumn in counties headed by a `town` or `city`), war devastation
(`local_war_devastation`: `war: 'county'` with `detach: 'expiry'` and `days: 360`,
avoiding stack drift on off-season war/holding checks) and winter isolation
(`local_winter_isolation`).

Technology impact: `none` (`FBDATA.techImpactReviews.features.conditional_modifiers`).
Conditions describe local circumstances rather than a learned capability, and the new
population growth and research speed effects stack on the existing rates.

### Realm and character effects

- `populationGrowth` at realm scope adds to the county key of every county the realm or
  a vassal below it holds (`FB.countyRealmModBonus`).
- `researchSpeed`, at realm and character scope: fractional adjustment to
  `FB.techResearchRate` of the researching sovereign realm, from that realm's records and
  those of its ruler (the player character for the player's realm, otherwise the
  materialized AI ruler). The rate is multiplied by `max(0, 1 + sum)` after the existing
  policy factor.

Both consumers skip their sums entirely while no modifier row names the key
(`FB.modifierKeyInUse`).

### Effect key registry

`FBDATA.fxKeys` (`data/fx_keys.js`, block "registered effect keys") lists every modifier
effect key and the code that reads it. `FB.modifierCatalogFaults(data)` checks the
registry and every modifier row: an fx key missing from the registry, a key whose
`scopes` exclude the row's scope, a non-numeric effect, an unknown scope, upkeep at realm
or character scope, and malformed conditional fields or unknown terrain, climate zone,
season kind, settlement kind, holy site or landmark references. Each fault makes every
bookmark invalid through `FB.validateBookmark`, and a JSON mod whose composed catalogue
has one is rejected before it changes anything. The registry is not a mod key: a new key
needs engine code to read it. A row is keyed by the effect key:

| Field | Meaning |
|---|---|
| `scopes` | Scopes the key applies in: `county`, `campaign`, `realm`, `character` |
| `unit` | `fraction` (added to 1 and multiplied) or `flat` (added) |
| `consumer` | The module that reads the key, such as `js/modifiers.js`, through `FB.modBonus`, `FB.campaignModBonus`, `FB.eventTagBonus`, `FB.realmModBonus`, `FB.characterModBonus` or `FB.countyRealmModBonus` |
| `eventTag` | `true` when the key scales harmful outcomes of events with that tag |
| `label` | Optional routed display text for effect lines; no effect line reads it yet |

No other field is allowed. The default rows are the supported keys, listed in County
effects, Campaign effects and Realm and character effects: county `tax`, `levy`,
`buildingCost`, `marketProduction`, `marketProvisions` and `marketFlow` (fraction),
`commonVoice` (flat) and the event tags `famine` and `unrest` (fraction, `eventTag`);
`populationGrowth` (county and realm, fraction); `researchSpeed` (realm and character,
fraction); campaign `supplyUse`, `contribution`, `withdrawalPenalty`, `marchSpeed`,
`battleOdds` and `desertion`.

## Presentation

Governance's Institution section also repeats every active modifier record from the
player's directly held counties. These are the same native-button chips as Land—not a
second inventory—and open the same accessible detail sheet with semantic source,
remaining days, exact effects, upkeep, expiry, and transfer behavior. Event choices
that grant or remove a modifier show exact adverse terms and qualitative favorable terms
before the choice; the receipt shows the resolved record exactly. Icons and color never
carry a consequence alone. County transfer automatically removes
the record from Governance while Land continues to show it on the selected county.

County-modifier outcome and Chronicle chips contain one short fact apiece, sized for a single line in ordinary narrow cards. Wrap whole chips between rows; do not turn one pill into a paragraph or truncate numerical effects. Separate the name, county, duration, upkeep when nonzero, transfer persistence, and individual effects.

Conditional records reach the Chronicle only where the player feels them: gains and
losses in one of `FB.modifierCounties`, in the player's realm ("◈ {modifier} takes hold
in your realm.", "◇ {modifier} no longer shapes your realm.") or on the player character
("◈ {modifier} now shapes your life.", "◇ {modifier} no longer shapes your life."). Other
targets change quietly, including a conditional record expiring in another county. A
conditional county record shows in Land and Governance like any other record. Realm and
character records, `sourceCondition` and the registry `label` have no panel or effect
line yet.
