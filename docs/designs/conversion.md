# Conversion: adopting a new faith or culture

Dated target eligibility

Personal, household and public ruler conversion use FB.faithAvailable for a target's local availability metadata. New county and settlement project previews and starts use the same query with consumer project, before materializing population records or charging anything. The canonical population transfer and existing-project status/annual progression retain existence-based validation, so an authoring date boundary does not remove minorities or interrupt a funded project. Existing campaign followers, generated ancestry and recorded project targets retain access to their original faiths. A changed date or explicit consumer restriction blocks a new commitment at apply. The catalogue gate grants no population, territory, affiliation or advancement; its technology-impact decision is none. See docs/designs/religions.md for the authoring contract.

The dated family profiles declare explicit consumer lists without conversion or project. These are samaritan, rabbanite, karaite, zoroastrian_sasanian_476, jain and the dated Ibadi, Zaydi, Imami and Isma'ili profiles. Personal, household, official and community-project conversion therefore never targets them. They enter a campaign only through authored communities, courts, characters, institutions or starts. Their existing followers and descendants keep them. ghana_local_practice_1066, mesopotamian_traditional and the provisional regional profiles declare no consumer list. Each remains an ordinary target only inside its own bookmark and year scope.

Late antique public ruler conversion

With ruler_conversion and episcopal_sees enabled, realm scope dispatches to FB.rulerFaithConversionStatus and FB.applyRulerFaithConversion in js/religion.js. Personal and household conversion retain their behavior below. Medieval realm conversion keeps its gates and price below and shares the county, recognition and record results of this section. [Medieval AI courts](#medieval-courts) follow the dated rows of FBDATA.rulerConversionTargets. A change of official faith then moves the court [over years](#court-changes). FBDATA.rulerFaithTargets authors public professions; the late antique table supplies Nicene, Homoian, Chalcedonian and Miaphysite identities. A ruler already personally following the target can still change the court's different official faith. Public profession requires adulthood, peace, a living territorial court and at least one directly held county. Player encounter rules, cooldowns and once-per-ruler limits remain. Reviewed facts include ruler, generation, funds, household, bishops, communities, support and old recognition ids; changes invalidate the review before spending.

The player pays the ordinary relation-scaled realm price, initially 600 piety and 400 prestige. AI courts have no player piety or prestige purse and instead pay 60 treasury gold with the same relation multiplier. The player brings the managed household; AI rulers bring living spouses and minor children, leaving independent adult followers alone. Official faith and governing elite faith change together. Culture, secular law, government form, rights, ownership, population, settlement partitions and conversion projects keep their existing values.

Each directly held county gains round(20 * newly aligned communion share) and loses round(30 * abandoned communion share) base Popular support, replacing the blanket -50 realm opinion charge for this institution. Shares use live communities and the inherited faith graph; followers accepted by both communions cause neither bonus nor backlash. At least 15% abandoned-communion followers additionally causes the existing 1,440-day zealot_unrest modifier, including -12 support, +0.35 unrest, -8% tax and -5% levy capacity. An 80% Nicene, 20% Homoian county under a converting Homoian court therefore gains 10 base support but incurs unrest. No resident converts. Subsequent communityGovernance and civicConsent read the new elite faith against the unchanged population, carrying faith tension through the governing-identity system.

Old-fold realms outside the new communion lose 25 diplomatic regard in addition to the directional faith-prior change; direct dependent courts lose a further 35. The ruler-regard API handles player Standing and AI relations. Old-fold church recognition is revoked, while new-communion bishops can recognize protected congregations at their own directly held sees and the capital. Recognition uses exact living offices and lapses on replacement. Conversion grants no judicial or fiscal office, and disabled papal or holy-war systems remain disabled.

FB.rulerFaithConversionEvaluation is pure. The AI score is round(40 * (new share - old share)) over population-weighted directly held counties, plus 8 for a living bishop in the target communion and 12 for a spouse in that communion, minus 20 for zeal. AI considers only departures outside the current communion. Eligibility needs score 24 and either 35% local following or a spouse in that communion, alongside the ordinary quote gates. Annual evaluation uses stable realm and target order, picks the highest scoring eligible target and gives it one seeded 6% chance. No eligible target consumes no conversion RNG. The annual pass asks the same gates and the same score without a quote, cheapest first, and draws up the full evaluation only for a court whose chance succeeds; a new gate in the quote or the evaluation must also enter willingTargets in js/religion.js. The saved lastAIYear prevents replay and each conversion stamps its ruler and generation. A successor may decide again; no historical ruler or baptism date is forced. World stories can call the same generic APIs. public_ruler_conversion has a none technology-impact review because profession, marriage and court allegiance are social decisions.

The zeal penalty reads the living ruler's traits array. Evaluation with or without zealous changes no state or RNG, and the annual evaluation stamp remains effective after save restoration.

Players may deliberately convert — themselves, their household, or their ruled realm —
to another culture or religion through two deeds on the Deeds tab: **Convert faith…**
and **Adopt a new culture…**. Both open a picker sheet that previews the exact cost and
every penalty before anything is spent. Neither deed consumes the day.

Historical shape: a private change of heart is cheap and quiet; dragging your kin along
is a public act; turning a whole realm is the kind of decision that tore kingdoms apart
(the Arian revolts after the Visigoths accepted Catholicism at Toledo in 589, the pagan
reactions against royal baptisms in Scandinavia and Poland, apostasy penalties under the
headed faiths). Costs and penalties therefore escalate steeply with scope.

Doctrine reform is adjacent but separate. Its first reform creates a child of the player's
current identity and converts only the player. Later reforms update that existing branch
for all its followers. Reform spends piety or prestige through
`FB.applyDoctrineReform`. Conversion remains the explicit way to bring a household or
realm into that branch. A landed founder's identity sheet may open the existing project
picker for the exact home settlement and new branch; choosing a policy still starts the
ordinary gradual local project rather than transferring population immediately. See
[doctrines.md](doctrines.md).

Returning the final doctrine departure moves only the player back to the remembered parent.
Communities already converted into the branch and projects still targeting it remain intact;
moving those followers back to the parent requires the same explicit, gradual conversion.
The UI routes this choice through **Return to parent faith/culture**, using the ordinary
personal conversion preview, costs, and cooldown rather than presenting it as a doctrine
edit. Existing engine callers of final doctrine restoration remain compatible.

## Scopes

- `self` — the player character only.
- `household` — the player and `FB.householdMembers` (the same managed-household unit
  `FB.foundFaith` uses).
- `realm` — **religion only**: sets `state.realms.player.religion` in addition to
  converting the household. Requires a living landed ruler (`tier >= 3` with an alive
  player realm). Culture has no realm scope: realms carry no `culture` field (realm
  culture is derived from ruler and capital). County culture and faith are live saved
  demographic identities, but a realm conversion deliberately does not transfer any
  county community population.

The realm scope is labeled **Realm’s official faith**, and both its explanation and
confirmation distinguish the household/official change from gradual local conversion.
Picker introductions distinguish changing an identity from reforming doctrines.

The general culture-adoption picker hides campaign-created cultures until they are
dominant in at least three non-wasteland counties. This uses live county identity, counted
once per picker opening and reused by search and scope changes. Authored cultures retain
their existing encounter rules. This is a discovery filter, not a new conversion gate:
settlement projects, saved followers, and explicit personal return to a generated parent
remain valid even below that threshold. Faith pickers retain their existing discovery rules.

Picker return navigation

Conversion pickers retain their parent view through shared modal history. Scope changes replace the picker view without adding navigation steps. A conversion review retains the same picker DOM, so Back, Escape and browser Back restore search, scope, scroll and focus without spending resources or advancing time. Explicit parent-identity returns keep their faith or culture details return context. Close exits the complete flow.

Conversion card tooltips constrain their scroll box above the modal navigation footer. A retained or hovered card cannot cover Back or Close after returning from review.

## County and settlement community projects

County conversion is a territorial demographic process, separate from every character
scope above. `FB.convertCountyCommunity(state, pid, request)` is the atomic boundary: a
faith transfer preserves the culture of every converted cohort, while a culture transfer
preserves its faith. The request names `kind`, `target`, an integer `amount` or bounded
`rate`, and optionally one source identity. Without a source, all eligible non-target
cohorts contribute proportionally through deterministic largest-remainder allocation.
The county and world population totals never change.

`FB.convertSettlementCommunity(state, pid, settlementIndex, request)` uses the
same request contract but transfers only inside the named settlement row. The exact
change rolls up into the county's combined community counts and dominant identity while
the settlement population and every other settlement row remain unchanged. The first
local write materializes the county's optional community-by-settlement matrix; read-only
settlement identity and share helpers never do.

Each county may save at most one faith and one culture project under
`communityProjects`. A project records only semantic inputs and numeric outcomes:
`target`, `sponsor`, `startTurn`, `policy`, fractional `progress`, cumulative `converted`,
the last calculated `resistance`, `lastTransfer`, and `lastYear`. A project survives
ordinary conquest as part of county population state, but progress stops whenever its
saved sponsor no longer controls the county. Ownership transfer and ruler, household, or
realm conversion never create a project implicitly.

Projects resolve once per year after conserved migration. The pure
`FB.countyCommunityProjectStatus` explanation separates pressure from the bounded annual
rate. Sponsor identity, target-community support, and target-faith temples or cathedrals
raise pressure. Population size, relation between source and target faiths or culture
groups, years of entrenched dominant identity, unrest, war, occupation, religious
tolerance, and policy holdouts shape resistance or reduce the rate. Sub-person minimum
work is carried as fractional progress until it reaches the data-defined meaningful
transfer floor; no RNG is consumed.

`FBDATA.countyCommunityPolicies` supplies localized policy identity and consequences,
while `balance.countyCommunityProjectPolicies` supplies mechanics:

- `voluntary` is slow outreach with low resistance and no forced flight;
- `integrative` uses office, marriage, schooling, and patronage for the strongest
  non-coercive rate;
- `coercive` adds the `community_coercion` county modifier and migration pressure, then
  pays substantially greater resistance, holdout pressure, and a lower rate cap. As the
  target share grows, those holdouts make its returns diminish sharply.

`FB.startCountyCommunityProject`, `FB.stopCountyCommunityProject`, and the player-facing
order boundary in `js/actions.js` remain UI-neutral. Land owns the player controls and
always carries the selected county id through target, policy, review, confirmation, and
stop. Only a living count-or-higher ruler who directly holds that county may issue them.
The pure `FB.countyCommunityProjectPreview` evaluates an unopened proposal through the
same pressure/resistance calculation as an active project, without temporarily writing it
to state. Starting or changing a baseline project has no immediate piety, prestige,
Standing, or relationship charge; the confirmation says so explicitly and presents the
actual Popular support, unrest, economic, and migration consequences of its policy. The Self
Faith and Culture sheets remain character-centered. Their general conversion actions never
own or silently target a territorial project. A campaign branch that the player currently
follows additionally shows its home-settlement following and an explicit **Spread to your
home settlement...** action. That action carries the exact home settlement and branch into
the ordinary policy picker; no project begins until the player chooses a policy. Culture
also shows the player's current culture, regional tradition, dynasty style, and
representative names. Other territorial faith conversion and cultural assimilation remain
in Land.

Settlement projects reuse the same saved project fields, annual pressure/resistance
model, and policy consequences under `settlementCommunityProjects[settlementIndex]`.
Their eligible population, target share, and potential transfer come only from that
slot. The selected settlement sheet owns start, change, and stop controls and retains
both the settlement and county name at every step. Its target and policy picker is a
two-step local flow: target rows keep only identity and current share visible, while
policy rows keep the immediate action, estimated annual pace, and resistance visible.
Descriptions, scaled county consequences, replacement terms, and annual timing use the
shared desktop tooltip or compact-layout `?` disclosure. Selecting a policy starts or
replaces the local project immediately; settlement policy has no separate confirmation
sheet. Stopping a local project is likewise immediate and redraws the settlement sheet
without a confirmation view. Local project authority follows actual direct settlement
lordship for both counts and barons; residence gives no authority, and delegated
settlements are controlled by their barons. County Land controls remain county-wide
and retain their review/confirmation step, and Self, Faith, or Culture never chooses a
settlement implicitly.

On the settlement sheet, each local-project card keeps only the axis, target, policy,
current annual estimate or paused state, and resistance visible. The policy description,
last annual transfer, exact scaled county contribution, local-only scope, and annual
timing live in that card's shared desktop tooltip or compact `?` disclosure. Inactive
cards say only that no project is active and offer the start action; their disclosure
explains scope and timing. Because the surrounding sheet already supplies the settlement
context, these actions use concise Start/Change/Stop project labels.

Tax, levy, Popular support, unrest, and market flow are county aggregates rather than
separate settlement ledgers. A local coercive project therefore contributes its policy
effects dynamically in proportion to that settlement's share of county population; it
does not create the full `community_coercion` county modifier. The settlement picker and
active-project card show the scaled county contribution, and stopping the local project
ends it immediately. County-wide coercion retains the ordinary temporary modifier and
expiry behavior.

## Costs

Piety pays for religion, prestige for culture, scaled by scope; larger scopes charge
both. All numbers are `FBDATA.balance` knobs.

| Scope | Faith | Culture |
|---|---|---|
| self | 100 piety | 150 prestige |
| household | 250 piety + 150 prestige | 450 prestige + 150 piety |
| realm | 600 piety + 400 prestige | — |

The realm faith cost sits deliberately near claiming the Caliphate (300 piety + 500
prestige), the other deed that reroutes the religious world.

Faith costs are further multiplied by how far the target is from the current faith on
the relation graph (`FB.faithRelation`): in-fold ×0.6, schismatic ×0.8, foreign ×1.0,
hostile ×1.25. Swimming to a neighboring branch of your own tradition is the historical
norm and the cheap path; apostasy to a hostile faith is the ruinous one. Culture costs
are similarly scaled by regional tradition distance (`FB.cultureRelation`): same
tradition group ×0.8, foreign culture group ×1.25.

## Penalties

Conversion is never just a purchase. Every scope carries penalties beyond the resource
cost:

- **Standing re-base (automatic).** Because Standing is stored relative to a faith
  baseline (`faithStandingBase` / `faithAdjustedStanding`), simply changing
  `char.religion` re-bases every character and realm Standing against the old faith:
  old co-religionists fall from +15 toward −10 or −25 with no extra code.
- **Popular opinion**: −10 (self), −30 (household) via
  `FB.applyEffects({popularOpinion})`. A realm conversion moves support in each held
  county by its own communities; `conversionPopularOpinionRealm` (0) adds a further
  home county change.
- **Old-fold and old-culture realms**: household and realm conversions apply an explicit
  Standing hit (−10 / −25 for faith, −15 for culture) with every realm of the abandoned
  fold or culture via `FB.adjustStanding`, on top of the automatic re-base.
- **Vassals**: a realm faith conversion costs −35 Standing with every vassal realm; a
  household culture conversion by a landed ruler costs −25 Standing with every vassal realm.
- **Zealot & Cultural unrest**: the `zealot_unrest` county modifier (1440 days: unrest +0.35,
  popular support −12, tax −8%, levy −5%) is applied to the home county on a household
  faith conversion, and, on a realm faith conversion, to each held county where at
  least 15% of the people follow the abandoned faith.
  The `cultural_unrest` county modifier (1440 days: unrest +0.35, popular support −12, tax −8%,
  levy −5%) is applied to the home county and player-held counties that do not share the new
  culture on a household culture conversion. This ongoing unrest depresses popular opinion
  and raises the long-term risk of traditionalist rebellions and peasant revolts
  (`cultural_backlash`, `peasant_revolt`, `df_murmurs` → `df_league` → `df_revolt`).
- **Excommunication**: abandoning a faith served by the papacy system while a Pope
  reigns earns an excommunication sentence through the ordinary papacy record path.
- **Great holy wars**: a realm converted out of the fold becomes a valid crusade/jihad
  target automatically, since great-holy-war targeting already filters on
  `FB.faithInFold`.
- **Doctrine fallout (automatic)**: marriage spouse limits, divorce cost, accepted
  relations, clergy access, blessings, and absolution all follow the new faith's
  position in the graph without conversion-specific code. Existing marriages stand;
  doctrine applies from the conversion onward.

## Limits

Both deeds carry a 730-day cooldown for personal `self` conversion (`faithConversionSelfCooldown` /
`cultureAdoptionSelfCooldown`) and a 1,460-day (4-year) cooldown for `household` or `realm` conversion
(`faithConversionHouseholdCooldown` / `cultureAdoptionHouseholdCooldown`), disabling subsequent
conversions across all scopes while active. Realm faith conversion is additionally **once per
ruler**, recorded as `player.realmFaithConversion = {charId, turn, from, to}` (the same
pattern as the once-per-ruler capital move) — a crowned convert does not get to shop
for religions.

## Medieval courts

AI rulers in medieval campaigns can publicly change religion without an enabled
institution. `FBDATA.rulerConversionTargets` (data/political_institutions.js) holds
dated rows for Latin and Greek Christian, East Syriac, Muslim, Khazar Jewish and
Buddhist targets. No row names a realm or a ruler. The rows serve campaigns whose
period and start do not mention `ruler_conversion`; late antique campaigns keep
`rulerFaithTargets`, their draws and their records.

A court's reasons count for it: a much stronger neighbor, a spouse, a rich market county
next door, missionaries or a first community, subjects, an overlord, and standing
between two rival powers. The old faith's followers, a hostile court and the zealous
trait count against. By default a court needs 24 points
(`rulerConversionAIThreshold`) and then has a 3% chance each year
(`rulerConversionDatedChance`). The draw depends only on the campaign seed, date, year,
realm and ruler, so the shared random stream never moves. Courts stay as authored until
the first new year. The quote, the AI gold price and the county, recognition and record
results are those of public ruler conversion above. A conversion changes no rank, land,
office, contract or population. Technology impact: none (dated_ruler_conversion).

## Court changes

A change of official religion starts a slow change of the court (js/court_change.js).
A ruler's public conversion starts one, and so does a new ruler of another religious
family where the row allows it. For an AI realm this also changes the official religion
at succession; governments that select their leaders are exempt.
`FBDATA.courtChanges` (data/court_changes.js) gives the steps for the old and new
religious families, in the order clergy, dues, laws, grants, offices. Bundled changes
take 10 to 17 years.

- Both religions lead to lordship until the last step begins; then the old one closes
  for new promotions. Nothing already held is lost.
- Religious law follows the laws step, and listed court systems follow their own step.
- Each finished step moves Popular support by each county's share of the two faiths.
- A ruler of the old religion turns the court back. A later conversion goes on from the
  present step.
- A lost war or open revolt in a listed share of the ruler's own counties stops or
  reverses the change, as the row says. A revolt counts only from one year after the last
  start or turn.
- A government form changes only in the last step, when the row names a new form, the
  present form declares it as a target and the ordinary transition checks accept it. The
  only bundled case is lineage kingship to regnum, from old custom to Christianity.
- A ruling player may pay support or piety to hurry or slow the present step. After a
  setback a ruling player may proclaim again the religion they still hold, at the full
  price, once the usual cooldown has passed.
- When the grants step ends, an AI ruler's grown kin accept the new religion, except
  devout kin and the player's household.

### Lords who accept or resist

While a court moves toward the new religion, its direct vassals and settlement lords
follow, stay quiet or resist, and choose again each new year without chance. They weigh
their faith, traits, favor or Standing with the ruler, strength and their own people.
Those who follow gain favor and those who resist lose it, and both move religious
support in their counties. Strong enough resistance stops the change or turns it back.
A vassal who has resisted for a year may rise in the existing independence war, or leave
for a lord of the old religion, only when every reason listed in the data is true, and
at most one goes each year. A player who is a landed vassal answers from Rank & Realm,
sees the results first and may change the answer later; resisting never starts a war for
them. Settlement lords under an AI ruler have no saved Standing with that ruler, so their
answer only moves county support.

### Households

Households under a changing court see their own
[events](events.md#events-under-a-converting-ruler). No event changes anyone's religion;
**Convert faith…** stays the way to change sides. Sworn followers lose or gain loyalty
when the household or its ruler's court changes religion
([characters.md](characters.md#sworn-followers)). A conversion review lists what would
change in the household's next step on its [rise path](realms.md#rise-paths), and a
bound household's dues are looked at again in the new year.

Technology impact: none (gradual_court_conversion).

## Soft gating (Interaction & Presence)

Conversion choices are soft-gated to traditions the player character or dynasty has
encountered through organic gameplay interactions:

- **Shared tradition / fold**: branches of your own religious tradition or culture group.
- **Kin & Court**: spouse, betrothed, household members, personal network contacts, or captives.
- **Geography & Lands**: any live community in the home county, realm provinces, capital,
  or bordering neighbor counties.
- **Diplomacy & Trade**: liege, vassals, trade partner realms, treaties, or active wars.
- **Travel & Pilgrimage**: visited destinations, campaign chronicles, and founded faiths.

Distant, unencountered traditions remain hidden from the picker and gated until the player
comes into contact with them through marriage, expansion, diplomacy, or travel.

Culture affinity is data-driven. Each `FBDATA.cultures` record may name one
`tradition`, resolved through `FBDATA.cultureTraditions`; missing memberships fall back
to `other` for legacy and newly added mod cultures. The same records supply both
same-tradition conversion distance and the picker's localized heading, icon, and order,
so engine and UI grouping cannot drift apart.

## Implementation notes

- `FB.conversionStatus(state, kind, targetId, scope)` in `js/actions.js` is the single
  gate/preview function; `FB.applyConversion(state, kind, targetId, scope)` revalidates
  and then performs the writes. `FB.conversionTargetPresence(state, kind, targetId)` and
  `FB.conversionTargetEncountered(state, kind, targetId)` determine soft-gated availability.
  County and neighbor presence uses positive live culture/faith share rather than the
  immutable bookmark principal, so migration can introduce an encountered tradition.
  Apostasy previews read the normalized saved Roman obedience without running the full
  Papacy repair for every candidate card; applying the conversion still enters the
  ordinary mutating Papacy path before recording the sentence.
- The picker sheet (`FB.ui.showConversionPicker` in `js/ui_modals.js`) presents encountered
  candidates grouped by tradition (Christian, Islamic, Pagan, Zoroastrian, Jewish,
  Reformed/Custom, or Cultural regions) with segmented scope controls, live search, clean cards,
  highlighted costs, and interactive doctrine tooltips, previewing the exact cost, distance tier,
  and penalty list before confirming.
- Deeds: `convert_faith` (Faith group) and `adopt_culture` (Life group), both
  `noConsume:true`, adult-only, war-locked like other religious deeds. A closed deed gives
  the reason of the cheapest target. A culture whose maternal custom the player has not met
  is refused before it has a price (`customUnknown` on its status), so it speaks for the
  deed only when no other culture is left.
- Technology impact review: `faith_conversion`, `culture_adoption`, and
  `county_community_conversion` are recorded in
  `FBDATA.techImpactReviews` as `mode:'none'` — personal and social acts with no
  credible technology dependency; rulers and county or settlement communities converted
  long before (and regardless of) literacy or law innovations. A later independently gateable
  administrative improvement must receive its own review instead of gating the baseline.

## Declarative events and ruler policy

Community-aware events test the live saved population rather than bookmark labels. County
and settlement triggers cover dominant culture or faith, an identity’s minimum/maximum
share, mixed-population thresholds, and active/inactive project state. Settlement checks
must retain a numeric slot, `$context`, or `$home`; county checks resolve an explicit
province, the snapshotted event location, then the player’s home.

Event transfers accept exactly one positive integer `amount` or fractional `rate` and call
`FB.convertCountyCommunity` or `FB.convertSettlementCommunity`. `communityMigration`,
`communityExpulsion`, and `communityResettlement` preserve the selected culture-faith
cohorts through `FB.moveCommunityPopulationByPolicy`; expulsion must name the affected
community. County and settlement project start/stop effects call the same project boundaries
as Land. None of these outcomes changes a realm, named character, or political faith.

AI rulers consider county-wide projects once per year after demographic resolution. A
ruler must directly hold the county; the ruler’s identity must already represent at least
12% of a stable local population; and a capital, a 25% local base, or a durable
`defend_faith`/`strengthen_crown` aim must supply a motive. War, occupation, high unrest,
and an existing project exclude a candidate. Related communities tend toward integrative
policy, unrelated communities toward voluntary policy, and coercion is reserved for a
zealous defender confronting a hostile faith under unusually stable conditions. A saved-RNG
16% annual choice can start at most one project, and
`countyCommunityAIMaxActiveProjects` caps concurrent AI-sponsored county projects at four
worldwide. A full cap skips both candidate construction and the RNG roll. Candidate
construction runs only after a successful annual roll and snapshots realm wars and
occupied or besieged counties once, so its accepted-year cost is proportional to realms,
conflicts, and counties instead of multiplying counties by complete conflict scans. These
values are data-driven under the
`countyCommunityAI*` balance keys.

`FB.observeCommunityProject` is a read-only 25/50/100-year calibration helper. It clones the
serializable campaign and runs the real project resolver without world simulation or RNG;
`FB.populationSaveDiagnostics` reports serialized population bytes, live community records,
maximum county diversity, materialized settlement matrices and cells, and projects.
Calibration covers culture and faith mixes, borderlands, trade centers, authored holy-war
regions, and a newly founded faith across both bookmarks, and deliberately expects mixed
communities to persist at each 25/50/100-year horizon. The reusable situations in
`data/events_communities.js` are informed by Nora Berend’s *Christianization and the Rise of
Christian Monarchy* ([Cambridge excerpt](https://assets.cambridge.org/97805218/76162/excerpt/9780521876162_excerpt.pdf)),
Miri Rubin’s [*Cities of Strangers*](https://www.cambridge.org/core/books/cities-of-strangers/DF614DA2B1B257B2F771EE9C412550E3),
and the Cambridge Economic History chapter
[“Settlement and Colonization of Europe”](https://www.cambridge.org/core/books/abs/cambridge-economic-history-of-europe-from-the-decline-of-the-roman-empire/settlement-and-colonization-of-europe/82F19CC44B726D691C367968AACCFB2F): gradual adoption, elite sponsorship,
frontier resettlement, durable urban minorities, and coercive flight remain choices rather
than scripted geographic outcomes. The annual agency pass may queue at most one currently
valid player-relevant situation, with a 10% roll and an eight-year saved cooldown; opening or
ignoring a different county never retargets the queued context.

Doctrine reform choices reuse `FB.conversionTargetEncountered`: only an encountered
identity can supply a new doctrine option. Current and parent options remain known.
Reform additionally charges escalating Popular support backlash and saves per-ruler
cost/recovery history; personal conversion does not reset that history. See
[doctrines.md](doctrines.md).

## Maternal custom contact and prospect invitations

Culture adoption that would introduce maternal permission also requires learned or actual
practitioner contact; same-group adoption cannot bypass the doctrine gate. The current
maternal culture remains selectable for household adoption, even when a newly founded
branch has fewer than three dominant counties. Self adoption of the current identity
remains unavailable. This lets a reformed head prepare managed relatives without silently
converting them at reform time.

The strict-interaction argument to `conversionTargetPresence` excludes adjacency, affinity,
old unsnapshotted visits, generic Standing records, and mere catalog existence. Actual local
or ruled communities, personal/family contacts, and established diplomatic/trade dealings
qualify. Arrival and daily observation snapshot current practitioners through
`learnMaternalCustoms`; `maternalCustomKnowledge` survives protagonist succession. An old
visit before the local adoption of the custom grants no retrospective knowledge. All UI
status reads remain pure. Prospect invitations use the separate status/transaction pair
in [marriage.md](marriage.md), change only their target, and preserve faith and dynasty.
The separate persuasion technology review is mode none: this is personal social agency.

Maternal-custom discovery shares kin, household, realm-county, and liege-chain reads
within one synchronous pass. Learning records the source from that same lookup rather
than repeating discovery. Each later pass reads live state again, including changes
made on the same day; no discovery cache enters saves or outlives the calculation.

Strict local-contact previews read the current travel position directly. They do not normalize travel records or add travel history and settlement fields to older saves. Discovery consumes no RNG and records knowledge only through the learning transaction.

Papal apostasy sanctions require the excommunication system for the former faith. A final bookmark disable prevents conversion from reviving a disabled institution. Conversion costs and ordinary community reactions continue to use their existing rules. See docs/designs/systems.md.


A successful realm-wide faith conversion updates an existing declared eliteFaithId along with the realm official faith. Personal and household conversion leave the institutional declaration unchanged. Community populations remain intact, and the original conversion costs, cooldown and eligibility still apply.


rulerFaithTargets is a validated whole-list JSON root shared by ruler conversion, annual conversion AI and the church-council menu. It resolves newly imported faith ids in the candidate catalogue and retains all existing authority, cost and eligibility checks.
AI ruler profession scoring now reads typed religious preference weights while its chance, minimum resident share and threshold reuse the existing realm-scoped balance keys. Canonical confession, doctrine, office, authority, cost and reviewed conversion transactions remain the owners of eligibility and mutation. Default score arithmetic and prospective choice order are retained. No new conversion route or technology gate is introduced.

## Presentation

Identity workflows explain their scope at the choice and confirmation: personal or
household adoption joins an existing tradition, doctrine reform creates or reshapes a
branch, and settlement projects gradually change local populations. Official realm faith
is labeled separately from population conversion. Campaign identity sheets link personal
return to the parent through the ordinary conversion preview and show local adoption with
territorial benefit availability next to the home-settlement project action. The general
culture picker lists a generated culture only after it dominates three counties; explicit
parent returns and territorial project pickers retain their independent scope.

Conversion reviews retain their picker through shared modal history. Back, Escape and browser Back restore its scope, search, scroll and focus; changing scope replaces the picker without adding a return step. Close exits the flow, and returning to a parent identity retains its originating identity-details context.

Settlement culture-assimilation and faith-conversion pickers apply this rule without a
third review screen. The target step shows identity and current local share. The policy
step shows the selected target plus each policy's immediate Start/Switch action, annual
pace, and resistance; its description, scaled county effects, replacement behavior, and
annual timing live in the standard hover/focus tooltip or compact `?` disclosure. Choosing
an enabled policy starts or replaces the local project immediately. County-wide projects
retain their separate consequence review and confirmation because their scope is broader.
Their settlement-sheet status cards use the same split: axis, target, policy, pace or
paused state, and resistance stay visible; policy description, last annual result, scaled
county effects, scope, and timing move into the shared details surface. Since the sheet
already names the settlement, its buttons read simply Start, Change, or Stop project.

The selected Land county is the canonical community surface. Its unchanged county
population, carrying-capacity, and annual-change rows are followed by independently
aggregated Culture and Faith cards; counts sum to the population row, percentages are
whole-number projections, and the saved dominant identity is first. Compact layouts keep
the two largest groups visible and place the remainder in native, focusable disclosure.
The annual movement line distinguishes faith conversion, cultural assimilation, and net
migration. Active faith and culture projects name their target and policy, show current
direction, last annual transfer, resistance, and material effects, but promise no finish
date. Start/change/stop controls appear only for a living count-or-higher direct holder.
Their final review repeats the county, estimated current rate, resistance, zero immediate
piety/prestige/Standing/relationship charge, and any Popular support, unrest, tax, levy,
market, or migration-pressure consequences before it revalidates the order.
