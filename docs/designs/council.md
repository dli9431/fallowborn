# The Royal Council

The separate commoner local council can approve targeted household enterprise
operating terms and repeal them through its existing seeded annual session. Pure legal
reviews do not pay fees or transfer property. These laws outlive the original
councillor's seat and do not use the royal council or Estates authority.
See [Targeted operating laws](industry-laws.md) for the shared approval contract.

Opted-in operating-law hearings additionally use the existing local seat and civic
consent, with distinct trading and notable benches, explicit ballots, abstention
and quorum. They reserve the annual session before deliberation. The royal
appointment council remains independent. See industry-laws.md for jurisdiction,
bounded representation, interruption, record access and exact passage rules.

Local civic and episcopal institutions

The late antique civic_institutions and episcopal_sees systems use FBDATA.localInstitutions in data/political_institutions.js. Councils, senates, bishoprics and patriarchates have separate identities, representatives, counterparty Standing, demands, consent rights and bounded histories. A physical site anchors each on-map institution; the county remains the existing authority scope for that seat. An institution never becomes a territorial realm. Off-map offices have no invented county or settlement.

FB.playerChurchInstitutions supplies the Bishoprics and mediation deed and sheet from the protagonist's exact current religion. At least one enabled, present episcopal office of that faith must exist in the campaign ledger; a vacant see qualifies, but non-episcopal congregations alone do not. The sheet includes only that faith's sees, patriarchates and congregations. FB.playerCityInstitutions supplies the Councils and senates deed and sheet in the same way. Both lists cover the player's own realm: seats whose county has the same sovereign owner as the player's home county, plus any seat in a county the player holds. An off-map seat belongs to no realm and stays listed, and so does a seat with an unfinished petition or bargain of the player's until it lapses or is settled. A realm with no such seat hides the deed. FB.localInstitutionList retains the complete institutional roster for world simulation, cross-faith civic mediation and provincial councils. This is a presentation filter and does not change institutional transactions or technology eligibility.

js/institutions.js owns petition, bargain, ratify and refuse. A local household, controlling ruler or effective federate contract partner may petition. Quotes are detached and pure; confirmation rechecks representatives, control, generations, funds, contracts and the petition. Only the controlling ruler may promise tax relief. Ratification cannot substitute unbargained terms. Refusal delays another petition for 90 days.

FB.politicalBallot supplies the tally for council confirmations, Estates blocs and local institutions. Explicit commitments consume no RNG; undecided benches draw once in the caller's existing order. Local provision, protection, courts, worship and taxation have weights 2, 2, 3, 2 and 1; six support weight passes. Standing at -50 or below withholds the court bench, and negative Standing during war withholds the protection bench. Persecution and emergency extraction oppose their respective benches. Seasonal AI uses the same transactions and seeks a local bishop's mediation for mixed-faith civic bargains.

Provisioning costs five gold only on a passed vote. The 360-day Civic Provisioning modifier gives provisions +10%, famine pressure -15% and Popular support +5. Combined protection, court and worship guarantees add 360 days of Civic Guarantees, Popular support +4 and unrest -10%. Tax relief uses the existing Tax Concession modifier. A controlling ruler's refused bargain causes 90 days of Institutional Resistance, tax -10% and unrest +15%. Modifiers refresh without stacking across several local bodies. Civic Peace and Consent rights belong to the representative through the ordinary authority ledger, independently of ownership and Revenue.

Consent lasts 360 days and follows the original representative, applicant, controlling generation and optional contract. Persecution suspends a promised worship guarantee; emergency extraction suspends promised tax relief. A different-faith applicant needs a living bishop of the city's faith before civic ratification. Church support grants no land, command or judicial office. Civic representatives may be replaced at a seasonal boundary; episcopal vacancies follow their head-office rules.

The daily local-institution visit runs religious compaction, institution AI and
activity AI in that order before checking the local ledger and settlement period.
Before the first 90-day period, or after the current period has been processed,
it returns without constructing a local-institution list. A due period still
requires a nonempty current list before recording its period, repairing the
ledger and settling institutions. Both boundary lists and public list results
remain detached; no roster is retained between queries. Same-period additions
are visible to public queries immediately and settle at the next due period.
A skip may wait between two institutions; their list and order are the same
(`docs/designs/time.md`).

Technology impact: local_institution_bargains and episcopal_institution_mediation are each none. Living offices, existing courts and supplies, resources and political consent govern these baseline capabilities; no research prerequisite belongs here.

Council casket gifts debit the selected councillor's treasury and credit the player
once through the custom effect. The offered 20 remains binding, including when
the councillor is insolvent. War chests similarly debit each contributing member
10. These are existing obligations, not new voluntary AI spending searches.

**At tier 6 (King) the player no longer rules alone.** The validated
`FBDATA.councilSeats` registry in `data/political_institutions.js` defines the royal
council's offices, while `js/council.js` owns appointments and effects. Core data ships
five great officers of the crown drawn from the player's own vassal realms:
**Seneschal** (+10% taxes), **Constable** (+10% levy), **Treasurer** (buildings 15%
cheaper), **Almoner** (+1 piety/season), **Chamberlain** (watches for schemes; the
player's own plots weave faster). Offices are historical household great-offices, not a
modern cabinet. Each definition owns its stable id, localized presentation, basic bonus,
activation tier, and ordinary holder eligibility. A seat's bonus (`FB.councilBonus`)
holds only while its holder is a living vassal not in open disgrace (Standing above
−50).

**Councillors are people, not chairs.** Generated rulers (`realm.ruler`, world.js) carry
a `trait` from `FB.RULER_TRAITS` — the house's temper. Traits listed by
`FBDATA.councilRules.schemerTraits` classify officers with cold Standing as
**schemers**; warm ones become **sycophants** who ingratiate themselves with gifts and
flattery. This is a deliberate enrichment
of the lightweight ruler object (see [realms.md](realms.md)) — vassal rulers are still
not full characters.

Runtime mods may add complete seat definitions or replace them by stable id. Added seats
use the generic vacancy, direct-vassal appointment, Standing, effectiveness, and bonus
flows; `tierMin` controls when each definition becomes active. The baseline seat ids are
protected. Treasurer, Constable, Almoner, and Chamberlain remain explicit capability ids
for their existing events, institution terms, and special consumers; an arbitrary new
bonus key does not create new engine behavior. `state.council.seats` continues to store
holders by seat id. If a mod definition is later absent, its saved holder remains inert
instead of being deleted, and becomes active again if the definition returns. This keeps
save format 3 and the active-mod fingerprint sufficient.

**Crown authority is the axis of the minigame** (`state.council.authority`, 0–100,
starts 60). High-handed acts — extraordinary taxes (+4), revoking a fief (+6), dismissing
an officer (+4) — raise authority but sour Standing; appointments and concessions lower it.
Yearly it drifts back toward 50 (`FB.councilYearly`). Two thresholds matter:

- Below `balance.councilConsentBelow` (35) the council outweighs the crown: the
  extraordinary-taxes and revoke-county deeds are blocked outright.
- Above `balance.councilCharterAbove` (70) with a sour board (average Standing < −5), the
  `council_charter` event fires — the Magna Carta moment: seal the charter (authority
  −25, every vassal +15 Standing) or tear it up (coin flip: supremacy, or the angriest
  magnate in open revolt via the existing `vassal_revolt` flow).

**Events** live in `data/events_council.js` — flattery, petitions, office-seekers,
uncovered schemes (two flavors, gated on whether a Chamberlain sits watching), council
feuds, a wartime subsidy, and the charter. Four substantial local decisions connect that
board to the rest of the realm: a Treasurer-led market charter, a Constable-led wartime
muster, pressure to prepare an over-limit domain for a lawful grant, and an Almoner-led
sanctuary dispute. They grant bounded county modifiers for market rules, disputed tolls,
service exemptions or burdens, road patrols, confirmed custom, and settlement
grievances. The grant recommendation never transfers land: the player must still name
and confirm a recipient through Governance's existing grant flow. Domain pressure is
suppressed once Crown Authority reaches the charter threshold, where the existing
charter confrontation owns that tension.

The Council remains appointed by default. Sealing the Charter of Liberties now records
the durable `office_confirmation` privilege. While it survives, Treasurer and Constable
vacancies are not automatically filled: the crown nominates one living direct vassal and
the data-defined constituencies hold a confirmation election. A successful nominee gains
a saved 1,440-day term and cannot be dismissed or silently replaced before it ends; a
rejected nominee receives a bounded candidacy cooldown and the existing holder or vacancy
remains. Seneschal, Almoner, and Chamberlain keep the original appointment rules. Existing
holders are grandfathered into one protected term when the charter first takes effect.

Technology applies only to the Council's advanced institutional choices. The Treasurer-led
market-charter event enters the random pool only after `urban_markets` and
`authenticated_seals`. The domain-pressure event remains available, but its written-custom
choice requires `customary_law`; its other responses remain ordinary alternatives.
Sealing the institutional Charter of Liberties and creating Confirmation of Great Offices
requires `representative_estates`, while defiance and the appointed Council remain
available. Locked mixed-event choices stay visible and route eligible rulers to the missing
technology. Existing privileges and protected terms are grandfathered.

Making the existing office catalogue and schemer classification data-driven records no
new technology-impact entry: it changes mod authoring and routing, not baseline gameplay
eligibility. Each seat's existing `tierMin` is an institutional rank gate rather than a
research dependency.

Triggers and effects are the `council_*` custom fns in `js/council.js`; like the older
vassal events, slot-day council events stay archetypal (no named ruler tokens) and let
the effect fns pick the councillor involved. The new custom handlers mutate only Crown
Authority and the relevant officer or board Standing. Modifier changes remain
declarative event effects.

The named **Counter-Scheme at Council** plot is a deliberate player action within that
systemic layer. Its context records the exact council realm and exact scheming officer.
Success can expose that officer, bargain for temporary restraint, or manufacture a
politically costly countercase; failure gives that same schemer leverage. If the seat
changes, the realm changes, or the target stops qualifying as a schemer, the plot
becomes invalid rather than silently moving to another councillor. The context also
stamps the realm ruler's generation, so succession in that vassal house cannot transfer
the evidence to a new officer.

**Royal policy: religious tolerance and settlement.** The crown also proclaims
standing realm policy directly — no Estates campaign, no bloc vote. Two
`institution:'crown'` families in the shared policy catalog
(`data/policies.js`; engine in js/institutions.js, see
[parliament.md](parliament.md) for the vassal-side catalog) carry ordered,
mutually exclusive levels: **Religious Tolerance** (persecution →
confessional preference → tolerated minorities → protected worship) and
**Settlement** (closed settlement → licensed newcomers → encouraged
settlement). Only the current level id and proclamation stamps are saved
(`state.realmPolicies`), healed additively to each family's declared default
on old saves; effects are always derived from the catalog.

Every effect rides a system that already exists, and none of them rewrites a
county's faith, moves an invented population total, or erases local identity:

- a level's county `modifier` (without `days`, so the policy rather than the
  calendar ends it) is maintained on the player's directly held counties by
  `FB.realmPolicySync` in the daily institution pass — on every held county,
  or only minority-faith ones (`modifierScope:'minority'`, meaning anything
  short of `same`/`in_fold` against the realm religion). Tax, levy, Popular
  support, unrest-event harm, and market flow follow the ordinary modifier
  consumers. Losing a county, changing level, or losing the crown removes the
  records; the proclamation itself carries the one Chronicle notice.
- `seasonPiety` trickles piety each season; `researchFactor` scales the
  player realm's research rate; `migrationAttraction` shifts the conserved
  migration draw of player-owned counties; `developmentGrowth` gives a
  bounded seasonal chance (`balance.realmPolicySettlementDevChance`) to raise
  the least-developed held county's development.
- Proclamation pays `balance.realmPolicyChangeCost`, is limited to one change
  per family per calendar year, and applies the level's one-time `onEnact`
  reactions: piety, prestige, Popular support, Crown Authority, Standing with
  the realm religion's head realm, foreign Standing with every living
  sovereign realm split by fold, and direct-vassal Standing by fold.
- Persecution is recorded through the existing mistreatment machinery
  (`religious_persecution` notes at proclamation, once a year while the
  policy stands, and from the unrest story), so it feeds the sanctuary-claim
  collective demand exactly like other mistreatment. Protected Worship
  records a durable faith privilege per minority county
  (`duration:'policy'`, `revocation:'policy_change'`); proclaiming another
  level within `balance.realmPolicyProtectedWorshipDays` is an unlawful
  revocation — Popular support falls, mistreatment is recorded, and the faith
  constituency organizes.

Three gated slot-day stories (`data/events_politics.js`) add pressure on top
of the standing effects: a burned prayer-house under Persecution, invited
settlers and specialists under Encouraged Settlement, and faith refugees
testing the charter under Protected Worship. They introduce cultural and
religious pressure, invited specialists, merchants, and refugees as narrative
and ledger effects without claiming a demographic simulation.

The persecution and refugee hooks read `FBDATA.policyGovernance`, not policy
or level ids. The persecution story and the yearly mistreatment note follow
the governing declared tolerance (the first active level that declares one,
as in the shared governance projection) when it is `persecution`, and record
that level's policy id. The refugee story follows any active level declaring
`protectsWorship`. A mod's own crown policy therefore drives these stories
the same way the built-in Religious Tolerance levels do.

Governance's Institution section shows each family's standing level and opens
the **Royal laws & policy** sheet (`UI.showRealmPolicies`), which lists every
level as a row that opens in place (see Presentation below). The sheet is
read-only until a proclamation; its Back contract returns to Governance's
Institution section. Both families record `none` technology-impact reviews in
`FBDATA.techImpactReviews`: tolerance and settlement are social prerogatives
of the crown with no credible research dependency.

**Interaction** is summarized in the landed ruler's **Governance** sheet and managed in
the focused `UI.showCouncil` modal: the authority meter, every seat with its holder's
trait and Standing, term protection where applicable, and the levers — offer a gift,
dismiss, nominate, or appoint to vacant seats. The confirmation sheet exposes the office,
electorate, term, candidates, expected support, campaign tactic, and final tally.
Each occupied seat and assignment candidate's heraldry previews the shared ruler card on
desktop hover. An occupied seat also exposes the preview to keyboard focus and opens the
full ruler sheet when activated; candidate heraldry remains part of its assignment card.
The desktop preview sits outside the modal's left edge so it does not cover Council
actions. On mobile, returning from an occupied heraldry's ruler sheet restores that exact
seat and scroll position.
The named **Ruler card…** action remains as the explicit textual route. Occupied-seat cards
use a larger 16 px ruler name and 14 px realm, trait, Standing, and term lines. Their Ruler
card, gift, replacement, and dismissal controls form equal two-column rows on ordinary
layouts and one-column rows below 420 px, so label length never determines button width or
placement.
`FB.councilSummary` is the deterministic, locale-neutral read model shared by both
surfaces. It reads the saved seats as they stand and never calls `FB.councilEnsure`,
repairs rulers, fills vacancies, consumes RNG, or writes Chronicle news. Formation and
self-healing remain simulation work; an appointment may call the existing mutating
helper because it is an explicit player action. When the focused manager was opened
from Governance, its visible and browser Back actions return to Governance's Institution
section. A direct-vassal interaction card also names that ruler's current great office
or lack of one and routes into the same manager; its Back actions return to that exact
ruler card.

Gifting opens the same
rank-priced cash-or-armory picker as the councillor's ruler sheet and uses the same
generation-stamped 90-day recipient cooldown; the Council cannot provide a second gift
path. `FB.councilGift` remains as a compatibility wrapper around the shared cash helper.
Standing uses the canonical typed facade over the existing `player.liegeOps` store, so
every older mechanism that moves vassal opinion through compatibility keys (grants,
demands, revolts) feeds the council for free.
An occupied seat may also deliberately replace its holder with an unseated vassal through
the same existing appointment mechanic. Council candidates use the shared
person-assignment card to preview the office benefit, absence of household pay, current
Standing and position, and the appointment or replacement consequences.
An explicit dismissal or punishment changes Crown Authority without running vacancy
healing in the middle of that action, so the removed magnate is not silently moved into
another office before the action completes. Ordinary vacancy healing remains simulation
work, and chartered vacancies remain open for nomination.
Any direct vassal may be placed in the `councilRealm` protection scope from Governance or
the Council manager. `FB.councilEnsure` leaves that vassal out when it fills a vacancy, and
`FB.councilRecommendation` uses the same rank/Standing order while omitting protected and
already seated realms. Protected candidates remain visible and manually appointable; a
reservation never dismisses a holder already in office. The focused manager summarizes
reserved and eligible counts in a closed native disclosure by default. Expanding it reveals
a bounded three-column roster (two on compact layouts) with concise Eligible/Reserved
states and full accessible action names. A toggle rerender keeps that disclosure open; a
fresh Council opening returns to the compact closed summary. This changes presentation only,
not the protection scope or automatic-appointment mechanic.

The Network Realm section routes a qualified territorial ruler into Governance rather
than maintaining another Council summary. Network keeps the exact host ledger; Governance
names occupied seats, active bonuses, vacancies, and the same Constable contribution
before routing into `UI.showCouncil`. Household steward, factor, captain, and tutor
offices never fill a great office of the crown; personal service remains below and
beside realm government. The former `royal_council` deed id remains a direct-call
compatibility alias but is not a second top-level Deeds entry.

**Saves**: `state.council` is optional and self-heals (`FB.councilEnsure` runs in the
season tick) — no save-version bump; kings in old saves find their council formed on the
next season. `state.realmPolicies` likewise self-heals in the daily institution pass,
with each family falling back to its declared default level. The shared institution ensure performs legacy office and privilege discovery
once for each loaded state; daily expiry/validity work then uses the normalized records
without repeating those whole-save legacy scans. Only the player monarch has a council;
AI realms are not simulated this deep.

Related: [realms.md](realms.md) for vassals and Standing, [events.md](events.md) for the
interpreter, [piety-intrigue-diplomacy.md](piety-intrigue-diplomacy.md) for plots.

## War laws

The policy catalog also contains Internal peace and External campaigns. These
sovereign laws apply throughout the realm and are available to independent dukes
as well as crowned sovereigns. Each permits customary warfare, requires permission
for the exact campaign, or prohibits it. They share the policy cost and yearly
change cadence, with ?10 direct-vassal Standing when tightened and +10 when loosened.
Existing campaigns continue on their declaration terms. War laws & permissions in
Deeds exposes proclamation, incoming requests and armed enforcement; the crown
policy sheet uses the same status and proclamation APIs. These capabilities have
technology impact none; see [war.md](war.md).

Campaign and war-law sheets use shared label/value rows and quiet section dividers.
Opponent, objective status, victory condition, upkeep, peace costs, current laws,
and actionable proclamation costs/Standing changes stay visible. A ruler eligibility
blocker appears once above the laws; unavailable ruler controls are omitted in this
read-only view. Law alternatives and campaign background use shared desktop
hover/focus tooltips and compact question-mark disclosures. Proclamation retains
scroll and expanded disclosures and focuses the changed law section. Nested Back
restores the prior sheet and its disclosures.

In read-only war-law views, only the current level appears as a label/value row.
Alternative levels remain in the details disclosure, without empty status rows.
For eligible rulers, alternatives head their visible proclamation controls.
The shared footer supplies the final divider.

## Fiscal constraints

Fiscal pressure subtracts at most 20 from effective Crown Authority. The stored
base continues to receive ordinary actions and annual drift; recovery does not
undo unrelated changes. Consent, charter and political tactic readers use effective
authority. A five-year fiscal composition blocks extraordinary taxation and
voluntary title revocation, and grants the existing enduring office-confirmation
privilege. Fiscal concessions are ungated recovery (`fiscal_settlements`: **none**).

Government ladder eligibility

Built-in councilSeats declare station: mayHoldCouncil. Seat discovery asks that named permission on the player's own era/form ladder, so a council need not be tied to the sixth saved band. Older mod seats without station keep tierMin, interpreted through the ladder's eligibilityTier as well as mayHoldCouncil. Seat definitions may name another supported station meaning. No-state catalogue reads still return every seat. Existing appointment records, holder eligibility, confirmation, Standing and bonuses retain their normal rules. Changing a form immediately changes active seats without creating territorial ownership or rewriting the saved tier. This is an internal refactor, with no technology change.

Availability boundary

The royal_council system gates seats, office confirmation elections, formation, bonuses, yearly authority drift, council events and the Council sheet. Disabled offices supply no bonuses and old seats are not filled by repair. The estates and scutage systems separately control assembly motions and silver-for-service terms. A guild election can likewise exist only where guild_elections is enabled; ordinary guild membership and mastery remain career mechanics. See docs/designs/systems.md.


Campaign institution definitions

A bookmark may declare localInstitutions as a complete table keyed by stable institution id. Omission retains the legacy FBDATA.localInstitutions fallback; an empty table creates no local institutions. The 476 declaration binds its existing catalogue explicitly. FB.localInstitutionDefinitions(state) resolves from state.start.id rather than the currently previewed world. All institution transactions, religious offices, progression and save validators use this resolver. Activating another bookmark never replaces the global catalogue or another campaign's definitions.

Each seat retains its provinceId, site, kind, culture, religion and optional officeId. historicalName and vacant remain compatible initial seeds. representative optionally supplies name, born, sex, role, station, skills and traits. Episcopal profiles must be adult male priests; congregations can name a priest or monk without an episcopal office. Unspecified fields keep their existing generation defaults. Activation and runtime-mod registration reject malformed profiles, unresolved seats, unknown cultures, faiths or traits, duplicate office ids and incompatible central faith offices. A see may seed its faith's existing character-held episcopal head, including an inherited head, through the same office ledger. A vacant seat cannot declare a named incumbent or profile.

Fresh ledgers use the campaign's profile unless a story or saved head already supplies a character. Existing ledgers are never reseeded: living and dead representatives, vacancies, petitions, consent, payments and rights remain saved facts. A saved head takes precedence over an initial vacancy when repairing a missing ledger. Seasonal civic replacements generate ordinary successors without reusing the opening historical profile. This extends the existing data boundary and changes no technology-dependent gameplay capability.

Gallic and Iberian city institutions in 476

The regional declaration contributes councils and episcopal sees through the existing local-institution catalogue. Southern Gaul has the denser set, including Arles, Lyon, Toulouse, Bordeaux, Narbonne, Marseille, Vienne and Geneva. Soissons, Reims, Tarragona, Merida and Lugo provide selected northern and Iberian actors. Leontius, Patiens, Graecus and Remigius have named profiles; uncertain officeholders are generated. Bordeaux begins vacant, and Toulouse has separate Nicene and Homoian sees. Existing appointment, mediation, voting and saved-ledger rules apply; councils and sees neither own counties nor change their communities. Technology impact remains none for local_institution_bargains and episcopal_institution_mediation: living representatives, protected worship, consent and resources govern these existing capabilities.


Government strategy integration

Government council strategies supply seats, holder eligibility and vacancy choice. The royal_council default retains catalogue order and existing system/station gates; strategyParameters.council.seats can select a validated subset. Summary, recommendations and appointments consume the same active catalogue and selection rules. See docs/designs/governments.md.

Appointed public courts

appointed_council replaces generated feudal Council seats with the existing scoped authority appointments shown in Public administration. Its empty feudal seat catalogue is deliberate and does not create another AI council ledger. Living public civil/military interests participate through the shared governmentRecognition projection, with independent principals and reviewed votes. See docs/designs/administrative-monarchy.md.

Explicit local mediation and fresh offices

A legacy church institution may declare jurisdictionIds to limit mediation to at most sixteen unique counties including its on-map seat. Missing jurisdictionIds preserves existing legacy behavior; profile institutions retain their required explicit jurisdiction. Worship review reads the non-repairing county modifier snapshot so a proposal cannot repair saved modifiers. This adds no religious jurisdiction, title or discovery gate. The Ctesiphon catholicos in the 493 world_v2 opening declares only its seat county.

Fresh-only offices are visible to the canonical office registry only after their local institution exists. Explicit fresh initialization can seed their opening incumbent; restore and seasonal repair cannot add their missing office, vacancy or representative. Existing incumbents, explicit null vacancies and canonical office ids remain authoritative. Council support remains scoped support without resident conversion or doctrinal change.

## Economy as data

Crown authority (start 60, resting at 50 with a yearly fall of 2 or rise of 1), the seat threshold (a seat grants its bonus above -50 Standing), the schemer and sycophant bands (-1 and 20), the charter's board Standing (-5), and every Standing, authority, gold and prestige amount of appointment, dismissal, the council events, the counter-plot and the seat and board decisions are balance keys in data/institution_rules.js. js/council.js reads them through FB.institutionValue with the player's realm as the subject: the first institutionRules row for the council whose government forms and cultures match the realm supplies the keys it names, and every other key comes from FB.balanceFor, so an era, a government form, a culture, a bookmark or a mod can tune them; the shipped default row customary_council names no values, so the council plays as before. FB.institutionBalanceFaults and FB.institutionRuleFaults check a mod's values.

Holders. A seat's holderEligibility names a councilEligibility kind. Every kind admits only living realms sworn directly to the player; a kind can narrow that by the holder realm's government form, culture or faith, the same culture or faith as the player, a ruler holding a household office, or one holding a household or public office. The core seats keep direct_vassal; household_officer, clerical_vassal, culture_match, faith_match and office_holder ship for mods and period councils. Appointment and the yearly vacancy fill use the same check (FB.councilHolderEligible). Holders remain vassal realms.

Seat bonuses. The five keys with their own consumers (councilBonusConsumers: tax, levy, build, piety, plot) keep them. A seat may instead name any realm-scope key of the effect key registry; the council then adds the bonus of its effective seats with that key to the player's realm effects (FB.realmModBonus), so every reader of the key sees it, with the seat threshold as before.

Outcomes. The council events' Standing, authority, prestige and charter outcomes and the seat and board decisions are institutionEffects rows run by the effect vocabulary (js/parliament.js, FB.institutionEffect) under their former custom effect names, with the same targets, draw order and amounts. Outcomes that seat a holder, move gold, start a war or resolve a plot stay engine handlers.

Period councils. A row of FBDATA.institutionAvailability (data/systems.js) of kind council whose year range, faiths, cultures and government forms match the player's realm opens a periodCouncils row (data/councils_west.js, data/councils_east.js, data/councils_south.js): its seats replace the royal council's, and its rules row applies. The regional files ship 7 Western courts, 10 Eastern councils and 4 Southern councils (diwan, Fatimid, Sasanian and Ethiopian courts, with the diwan and Sasanian religious offices requiring a vassal of that faith). All shipped period councils reuse the five customary seat ids so seated holders carry over across transitions, and they apply only where the ruler's government uses the ordinary royal council; governments with their own council strategy (such as administrative monarchy or appointed and magnate councils) keep their own council. The yearly council pass still runs only while royal_council is on.

Keys, ranges and shapes: docs/MODDING.md (Economy as data). Technology impact: none (council_estates_vocabulary): the vocabulary lets data say who may hold an office, what a seat grants and what an outcome does, and no discovery opens, ends or narrows a council, a seat or an outcome. Tests: council-estates-vocabulary.spec.js, councils-west.spec.js, councils-east.spec.js, councils-south.spec.js.

## Presentation

### Council seats

Every surface names a seat through `councilSeatName` and `councilSeatIcon`. The great
offices use their declared name and icon. A seat of a magnate court belongs to a landed
interest, so it carries that interest's name, and a seat without an icon shows 🏛. A raw
seat id never reaches the player.

### Royal laws & policy

Royal laws & policy shows one `SH.foldHtml` row per level under its policy's
heading. A row names the level, describes it and says that it is the standing
policy or what proclaiming it costs. All rows start closed, since the levels are
alternatives to compare. Opened, a row shows ongoing effects, scope, immediate
changes, protected terms and the Proclaim button; background and repeal rules use
the shared disclosures. A refusal that every policy shares stands once above the
rows, one that all other levels of a policy share stands once under its heading,
and any other refusal stands on its row. Proclaiming retains list scroll and open
rows and focuses the updated row after the modal's deferred initial focus.
A pending restoration does nothing if the policy view has been replaced or closed.

### Council manager

Royal Council seat and candidate heraldry use the shared ruler-card tooltip on desktop
hover. Occupied heraldry also supports keyboard focus and opens that ruler's full sheet
when activated; candidate heraldry remains part of its assignment action. The preview is
placed outside the modal's left edge to keep the seat actions clear. Mobile Back restores
the originating occupied heraldry and its exact Council scroll position. The manager keeps
its reservation roster collapsed behind a reserved/eligible count until explicitly opened;
the expanded roster is bounded and multi-column rather than pushing every office below the
fold. Occupied ruler identity uses the ordinary readable text role, and its four actions use
an equal two-column grid (one column below 420 px) instead of inline content-sized buttons.
