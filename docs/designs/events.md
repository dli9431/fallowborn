Community-share triggers use kind culture or faith. The wider 476 Antioch relief event uses faith for its Miaphysite share. Event lookup validates the complete bundled catalogue before indexing any id, so period-inactive declarations must also satisfy this schema at an ordinary medieval boot. County references resolve against all registered bookmark revisions as well as the active province table. A small imported map does not invalidate unrelated historical events. Catalogue and random-pool construction each build this reference set once; live county selectors still use the actual event location.

# Events are data

Liege peace-demand choices have campaign-bound preview and receipt adapters. Comply previews white peace for the demanded war and reports its completion; Refuse previews continued war and possible peace enforcement, then reports the refusal. Stale contexts have no preview, and reading the consequences does not change state or RNG. The goldCounterparty effect key is transfer metadata for the existing gold consequence.

`adoptChild` gives the foundling the protagonist's recorded station and bondage
status alongside their dynasty, culture, and faith. Its family link remains only
in the adopter's `childrenIds`; it never invents biological parents. See
[characters](characters.md) and [state and saves](state-and-saves.md).

Friend stories check the friend's own station independently of the player's tier.
A Friend in Need, Standing Surety, and the enlisted-companion death story require
a living Lowborn or Freeholder friend and exclude every reigning ruler, including
foreign rulers and records whose personal station has not caught up with their title.
Standing Surety retains its additional local-authority exclusions. These stories
bind an exact required friend and recheck eligibility before display or resolution;
promotion or replacement expires the old decision without rewards, deaths, or RNG.
The Oath Remembered and A Friend's Warning remain suitable at every station and
also bind the original friend, so aid never redirects to a replacement.

The swarm's optional shared-work choice requires a local Lowborn or Freeholder
friend. Its other choices remain available without a suitable friend; manual and
automated resolution reject stale requests for help. Local neighbor and witness
selectors also exclude Gentry, nobles, royalty, and reigning rulers before choosing
from friends, rivals, contacts, or kin. Flight assistance keeps its existing local
friend/rival rules: a higher-status friend can credibly help someone escape.
These casting corrections add no capability or technology dependency.

`household_service_duty` is explicitly queued after each 180 completed working
days. Its localized forms follow the service path; exact saved protagonist,
employer, appointment serial and case number guard all outcomes. A temporarily
invalidated case is offered again on returning home, while renewal, resignation
or succession makes old contexts permanently invalid. The three owning custom
handlers clear the pending case once; their preview/report adapters show exact
patron Standing or county Common Voice changes and report the actual clamped
change. Repeated handling cannot award the same benefit twice.

The `lord` role resolves the actual holder of the household's home county through
`FB.homeCountyAuthority`, rather than generating a separate landless character.
Read resolution does not create a court or rewrite the role index; creating resolution
refreshes the index and retains the existing local-steward setup. Former generated
lords remain contacts but cannot serve as current grantors. Serf authority snapshots
recognize a county ruler even when their personal residence is another county.
Historical exact-participant contexts still name their original characters.
See [realms](realms.md) for the ownership foundation and later integration boundaries.

Event choices use QWE/ASD/ZXC, then Shift with the same letters, for their
action shortcuts. Digits are reserved for UI sections. Details remain ordinary
Tab stops. Input guards cover these letter keys across choices and outcomes.

The Go into town activity review is a dismissible generic modal before the
outing is committed. Its queued visit context may carry `outingOption`, the
authored option index selected by the player. The event presenter consumes this
index once, rechecks eligibility and uses the normal manual resolver after the
day's simulation. Autoresolve does not substitute another choice. If that option
became unavailable, the ordinary required visit event asks for a valid choice.
This navigation fix changes no activity eligibility or technology dependency.

Holy-war call and muster events select Crusade, Jihad, Sacred War, or generic
Holy War wording from the calling faith's group. Their event IDs remain stable;
the additive `campaignType:'sacred'` case also renders queued pagan campaigns.

Optional top-level `desc` holds supporting instructions separately from narrative
`text`. The event dialog localizes it through `FB.eventText` and presents it in the
shared Details tooltip/disclosure. Choice costs and material consequences remain
with their choices. This is display-only and does not change event resolution.

Household service referral has an explicit neutral consequence in the custom impact
adapter: the officer decides, with Standing and Popular support unchanged. The
same semantic record appears in the preview and settled receipt, replacing the
generic story-progress fallback without changing the once-only case resolution.

Ordinary war choices describe their actual field effect. `war_supply` refills the
event campaign's main host immediately; `{warProvisions}` quotes its capped gain.
It no longer raises campaign strength. Discipline, strain and reorganization keep
their existing bounded combat-effectiveness effects and disclose percentage points.
Preview and receipt impacts distinguish `hostProvisions` from `warCondition` and
troop losses. The grain and village-raiding stories now describe delivered cargo;
reorganization never claims to order a retreat. Event ids and option order remain
stable for saves and mods. See war.md for scope and technology review.

News reuses deeply frozen descriptors created by the message API. A transient
WeakSet distinguishes these from loaded or caller-authored objects, which still
receive defensive copies. Receipt-free Chronicle packing shares immutable message
parameters instead of serializing them again; receipt-bearing entries retain full
snapshot copying. No save schema or message order changes.

Courier receipt batches refresh Chronicle head metadata once before the first
arrival news entry. The internal `preparedChronicle` option identifies that exact
archive; ordinary news retains its usual head refresh. All individual messages,
audience masks, archive entries, outcomes and toasts remain ordered and intact.

Named cash payments may explicitly declare `goldCounterparty:'context'` beside
numeric gold. This pairs the player change with the exact live realm in the context;
it is not inferred from a Standing change. The serialized context paid marker prevents
duplicate cash resolution. Such effects use full reconciliation. Council casket and
agency overture handlers own their transfers, replacing their former declarative
gold to avoid double payment; their previews retain the same disclosed amounts.

For post-event reconciliation, the resolver exposes a conservative classification
of household-only options: numeric gold, prestige, piety, health, skills, Popular
support, and log effects. Every possible branch must qualify, and travel or a
named chance handler requires full reconciliation. Daily autoresolve uses this
classification to avoid synchronizing unrelated rulers after local work; custom
and unknown effect keys always retain the full path. Receipt contents and effect
execution order are unchanged.

Historical ambitions are on-demand ruler decisions, separate from dated scripted
conquests and random story selection. They complete through one validated
transaction and a dedicated success sheet, suppressing duplicate rank-investiture
results when promotion is included. Durable Chronicle descriptors preserve the
foundation and actual player costs and rewards. The four initial territorial
foundations have technology impact **none**; see
[historical-ambitions.md](historical-ambitions.md).

## State condition readers

The generic `state` condition list composes pure, typed predicates registered by
their owning engine modules through `FB.eventStateReaders.register`. The schema
foundation loads before those owners; the first condition validation seals the
session registry after the complete engine. Native and ordinary JSON definitions
share candidate validation and the existing trigger/option interpreter. Owner
availability is checked before evaluation and cannot be inverted by negation.

Government, personal office, recognition-source band, federate contract,
mobile membership/role/thirty-day food scarcity, religious institution membership
and qualified role, owned-enterprise law, open rent claim/religious case and active
staged-story readers use existing projections. Bands classify live recognition
sources; they do not invent a universal legitimacy score. Reader availability
tags affect event observation only; each underlying system retains its own gates.
The exact reader table is in MODDING.md and the short content workflow is in
data-authoring.md, State-aware event authoring.

Random and lifecycle selection share each distinct pure call once per synchronous
pass, including false answers. State filtering precedes all chance and weighted
selection RNG. Normal context checks re-evaluate event conditions and the original
lifecycle hook's conditions; option requirements re-evaluate on confirmation.
No derived eligibility or reader result is saved. Matching restore reads existing
facts without attaching stories, issuing appointments, opening cases or replaying
transactions. Existing events without `state` retain their selection order.

The native operating-terms notice observes an already enacted London stall law
from 1204 to 1215. Its acknowledgement charges nothing and changes no permission.
It cannot enter fresh 867/1066 pools. The independent fictional JSON events under
tests/e2e/fixtures/authoring demonstrate ordinary imported configurations.
Technology impact `state_aware_events` is **none**: observation requires no
discovery and grants no underlying capability.

## Committed system moments and canonical reviews

`eventSubscriptions` also accepts the system moments listed in MODDING.md.
Their owners publish only at successful appointment, recognition, contract,
coalition, casualty, arrival, access-ending, law, judgment, rent-settlement and
form-change writes. Each publication makes one ordered subscription pass through
the existing event queue. It executes no effects and consumes no RNG or UID. Subscription binding uses
existing participants only; a missing required person skips delivery rather than
creating a fallback person.
Repeated refused writes and reads publish nothing. Current-content restoration
retains queued contexts and never replays a moment. Observation uses the same
owner availability tags as state readers, including on queued-context rechecks.

Recognition bands count distinct effective sources, including changes at explicit
ruler succession and death commits. Nested writes coalesce their before/after
band observation without a saved cache. The seasonal authority owner closes
fixed-term recognition records and expires or contests invalid appointments;
these terminal writes are idempotent. There is no daily moment-detection scan.
Field-host loss observes the casualty crossing below the ordinary minimum;
voluntary demuster and column merge are not losses. Arrival requires an actual
change of the moving civilian court's county, independently of field movement.

An option can declare `review:{type,args,refusalOption}` instead of effects or
chance. Trusted adapters currently expose `industry_operation` and `story_choice`.
The former selects the first owned business matching its declared law definition,
or the exact `enterpriseUid` when supplied by the event context, and uses the
ordinary business quote and commit. Payment, pause, resume and close retain their
existing permission, private payer and public recipient. The native operating-terms
notice offers this review without changing either acknowledgement option.

The story adapter resolves only an existing registered and attached story's
currently offered choice, then calls the same `stories.quote/apply` as its Deeds
review. It creates no attachment or new decision. Declaration validation rejects
unknown story/choice references and household operations which advance a day;
work, hearings and day expenditure remain on their ordinary Deeds path.

The event confirmation displays canonical terms and blockers. Cancel, Back and
Escape restore the mounted event controls, disclosures, scroll and focus without
committing a transaction or resolving the event. Confirmation compares the exact
current quote and protagonist before the original owner commits. A stale quote
leaves the event open without payment. Manual callers must supply that reviewed
quote; Automation quotes and commits synchronously or takes the explicitly indexed
unconditional refusal. No parallel rewards, chance or chained review are permitted.
Payment receipts include the actual private charge; story changes keep the owner's
ordinary messages. Review options always retain full event reconciliation.

Technology impact `event_canonical_reviews` is **none**: reaching an existing
review is presentation and routing, while its transaction keeps all existing
technology, consent, authority and payment gates. System observation remains
**none** under `state_aware_events`.

Empty shared and dated event sources declare only their explicit pack period.
Shared sources load after events_common.js; each dated source occupies its own
ordered manifest entry. The static extractor's `events_*.js` registration covers
all of them without executing a source or regenerating catalogs. Empty packs add
no event, random-pool entry or distribution-specific behavior.

## Dated household packs

The 711 and 800 dated packs each contain twelve once-only local household events.
Their explicit early-medieval windows are 711-731 and 800-820, respectively;
each source loads only with its own bookmark. County selectors and the
`county_holder_government` reader observe the current holder in Toledo, Tangier,
Malaga, Aachen and Baghdad. Toledo and Malaga scenes require elective monarchy;
Tangier and Aachen require territorial government, and Baghdad requires
administrative monarchy. A changed holder's form or an unavailable holder makes
the scene ineligible. No household track is required.

Five events in each pack offer alternative opportunities to prepare a household
account for one private coin. The option is unavailable once that period's
preparation flag is set. Preparation adds fifteen percentage points before the
normal cap to the pack's two skill-weighted named chances; it creates no wages,
contract, office or tax exemption. Every event retains an unconditional leave
option. Other scenes offer small household consequences or bound-friend
conversations. No scene decides a campaign or changes a community. These are
configurations of existing event conditions, effects and chances, with no new
technology eligibility. Semantic fixtures cover every scene's government form,
unavailable holder, county and inclusive year boundaries.

## Post-decision outcomes

The shared resolver marks significant manual receipts for acknowledgement after
the single effect transaction. Its allowlist covers freedom and failed flight;
loss of land/station and bondage; peace and captivity; marriage, annulment and child
fever; grants and offices; constitutional, diplomatic and religious settlements;
legendary items, property/debt settlements, major plot endings, career milestones,
long undertakings, tournament competition and multi-chapter finales. Actual rank,
land, death, faith, home and marriage changes also qualify. Declines and ordinary
work remain lightweight. Existing dedicated result events are excluded.

Receipt metadata additively carries character ids, milestone message descriptors,
an optional war report id and the presentation decision. Exact participants are
captured before effects can clear courtship, relocate the household or kill someone.
The screen uses actual impact records and authored result text; acknowledging it
never invokes the resolver again. Custom handlers' Chronicle messages provide
settled prose where an option has no authored result text. Automation still commits
one ordinary receipt without an extra acknowledgement.

Selected delayed Chronicle milestones queue a presentation-only `decision_outcome`
event: freedom purchase/final service, player title lapse, war conclusion/release,
bishop appointment/refusal, trade settlement and frontier establishment. Messages
inside an event transaction instead join its receipt, preventing duplicate screens.
Adjacent delayed milestones on the same day share an acknowledgement. Freedom
terms with remaining service explicitly report the remaining days; only actual
release celebrates Serf to Freeholder. No gameplay eligibility, research gate,
random draw or save-format version changes are introduced by this presentation.
Acknowledgements are removed before daily story selection, then prepended to its
unchanged result. They consume no story slot and never delay a gameplay decision
to a later simulated day.

## Persistent Serf Tenure & Customary Obligations

Tier 0 serf households participate in a structured customary tenure model. Ten ordinary serf
burden stories (`serf_boon_harvest`, `serf_weekwork_tally`, `serf_mill_multure`, `serf_pannage_due`,
`serf_marriage_leave`, `serf_tithe_sheaf`, `serf_bridge_cartage`, `serf_common_oven`,
`serf_deadwood_amerced`, `serf_officers_quartered`) are converted to scheduled tenure events with
`trigger: { never: true }` and `contextValidator: 'serf_tenure_context_valid'`.

The daily tenure scheduler (`FB.tenureDay`) queues due duties based on calendar turns and active
archetype cycles, presenting at most one decision per season. Resolution advances regular duties by
their package intervals (720 turns) and clears conditional duties with a 12-season cooldown. Replay
protection and context validation guarantee that invalidated, stale, or relocated events are
discarded without gameplay side effects or double-charging. Extraordinary burdens
(`serf_extraordinary_tallage`, `serf_seed_grain_requisition`) remain in the random pool.

Scheduled duties stay ordinary code-queued major events: minor-event Automation leaves them
visible, while major/all Automation selects from the same currently valid nonmanual options and
calls the same `FB.resolveEventOption` boundary. Every duty has a continuity response that remains
valid without gold or a named optional participant. Custom payments expose their exact impact to
both the preview ledger and Automation scoring. Only the shared resolver consumes the old due turn,
advances or clears the saved schedule once, and writes the one receipt; stale copies cannot repeat
effects. Every visible scheduled duty makes its event-description text the compact **How this
duty works** control; its cadence and vertically listed valid-choice lesson use the shared desktop
tooltip or compact `?` disclosure without adding a separate teaching row. The first one records
the one-time teaching acknowledgement, while an autoresolved duty deliberately leaves that
acknowledgement available for the next visible duty.

The catalogue contains nine lord-based archetypes: `latin_manorial`,
`irrigated_fellah`, `pastoral_steppe`, `woodland_dependence`,
`norse_coastal_service`, `pagan_household_service`, `bound_house_service` (work in a
house, garrison or workshop, with no fields), `guard_barracks` and the unconditional
`dependent_farming` fallback. Three Roman estate archetypes serve the late antique
starts. `FB.serfTenureSelection` and its read-only diagnostic share one
priority/declaration-order matcher. Selection combines the household's culture and
faith, the people, ground, coast, `dev0` and settlement of its home, how it was bound,
the year and, for the barracks, the household's rise path. Captives whom no farming
custom fits, and non-Western households in cities or in desert, steppe or tundra
villages, owe house, garrison or workshop service. `guard_barracks` replaces field work
for both guard paths; its turns are the long drill and the night watch, and the watch can
be commuted. `alsoUnder` opens terms by local custom whatever the ruler's government
form, while the era and start date can still close them. A due whose event has unmet
`placeNeeds` (a church, lord or mill ground the place does not have) is left out. An
active saved record stands until a replacement or the yearly review. Regional tenure
has technology impact **none**: it describes baseline social conditions rather than
unlocking a capability through research.

`tenure.dueReview` saves the year of the last look at the dues and the household's
culture, faith, home and county holder at that time. When a new year finds other facts,
the archetype is chosen again. The same terms stay as they are, without a message. Other
terms are shown beside the old ones in `serf_dues_looked_at` and then replace them in the
same record. A due never falls before the old one would have, and agreed payments,
accepted freedom offers and freedom agreements carry over. A household that moved to
another county owes nothing until that review. It also cannot buy or petition for freedom
until then, and both screens say so: they check the same home and the same lord
(`FB.serfFreedomLord`) as the resolver. A freedom offer not yet accepted still
lapses when the lord changes or the household moves.

Scheduled event context additively carries the exact tenure archetype, province,
settlement, formed turn, duty, due turn, and composite variant id. Regional localized
forms select from that saved identity while retaining each event's one id and exact
requirements, choices, chances, effects, autoresolve, and advancement mechanics. Events
whose generic prose would otherwise contradict pastoral, woodland, or shore work may set
`tenureAware:true`; `FB.eventContextFor` snapshots the same active-tenure identity and
expires it after rank, home, protagonist, formation, or archetype changes. Invalid context
never falls back to generic copy and never charges the household.

Authority changes reach that saved custom through one code-queued
`serf_tenure_review`, not through the random event pool. `FB.serfHomeAuthority` keeps the
home-local lord, direct county holder, and top sovereign distinct; transfer, succession,
effective `custom_confirmed` changes, and an exact local-lord replacement coalesce into
one revisioned record. The earliest acknowledged authority and latest live authority are
retained as semantic ids and ruler generations. A deterministic proposal can confirm the
existing terms, add one archetype-authored duty, commute one safe labor duty, challenge
one recognized right, or restore a previously challenged right. The safe first option
preserves existing terms, so autoresolve cannot silently worsen them.

The authority review binds the exact current county ruler even when that person resides at a different capital. Its transition validator checks the current home authority and revision; residence is not an additional gate for that ruler. A resident witness keeps the same-home requirement. The holder's death may record both holder succession and local-person replacement in one pending review, without a second queued presentation.

Week work, harvest, mill and quartered-officer dues also accept a county holder who lives elsewhere. Their officer and neighbor or witness must be local.

Mechanical amendments increment the active tenure revision once. Ordinary duty contexts
and freedom offers carry that revision, making an older queued choice stale before any
effect. A commuted duty uses `serf_commuted_due`, preserves its original schedule, and
always offers a non-gold work response. Reviews have technology impact **none**: reacting
to a change of local or political authority is baseline customary life, not a researched
capability.

## Serf-only desperate measures

The baseline action id `poach` remains stable for saves, mods, shortcuts, and tutorial evidence,
but its player-facing **Desperate measures…** deed is now exclusive to tier 0. It opens a manual
choice among cutting reserved wood, poaching protected game, stealing from the lord's grain store,
and waylaying a dues cart. All four choices share the deed's 30-day cooldown, spend one day only
after confirmation, and use the ordinary event option resolver for one seeded chance roll, authored
success/failure effects, a consequence preview, and a durable receipt. Opening or cancelling the
picker consumes neither RNG nor time and starts no cooldown. Promotion to Freeholder removes the
deed rather than carrying serf resistance into an independent household's action list.

The choices are a cross-regional playable synthesis, not a claim that every lordship used identical
law. Medieval records document peasant deer-taking despite severe forest penalties, while agrarian
law codes punish theft from granaries, folds, and herds; English manorial records also repeatedly
record illegal fishing, breaking and entering, petty larceny, turf cutting, and reed mowing. See
Jean Birrell, [“Peasant deer poachers in the medieval forest”](https://doi.org/10.1017/CBO9781139170956.005),
the [Byzantine Farmer's Law](https://sourcebooks.web.fordham.edu/source/farmerslaw.asp), and
J. Williamson, [“Dispute Settlement in the Manorial Court”](https://www.reading.ac.uk/gcms/-/media/project/functions/research/graduate-centre-for-medieval-studies/documents/rms198507-j-williamson-dispute-settlement-in-the-manorial-court.pdf).

Serf desperate measures have technology impact **none**. Petty trespass, theft, and violent robbery
are baseline survival or resistance choices for a bound household, not advanced capabilities that
credible sovereign research would unlock.

## Exact local event participants

An event may declare up to four ordered `participants`. `FB.eventContextFor` binds each
slot once after an event is selected and saves the exact character id in
`ctx.participants`; `ctx.participantKinds` carries only small enums needed by select text
or requirements. Role, local-neighbor, local-witness, flight-contact, active-story, and
caller-context sources are allowlisted. Candidate order is deterministic and consumes no
RNG unless a required neighbor or witness must materialize the single local `notable`
fallback. Validation never substitutes a different person for an already-bound id.
Participant slots and their `storySlot`/`kindParam` context keys start with a lowercase
ASCII letter and may use lower camel case or underscores.

Participant tokens resolve before legacy role tokens. `standingCharacter` and the
participant form of `rivalContact` target only the bound id, while participant Standing
and kind requirements inspect the same context. Required deaths, moves, authority changes,
or protagonist succession expire the event before a choice can spend anything. Manual and
automated choices share `FB.resolveEventOption`, and durable receipts capture participant
names before effects can move the household or end a relationship.

The five Old Custom chapters keep one bounded `player.serfStory` record with the same lord,
manor officer, and witness. A changed steward is the sole substitution exception: a queued
bridge names the former and new officer before continuity is updated. Other authority,
tenure, home, rank, witness, or succession changes close the chain explicitly. Shifting
wartime quartering to a neighbor creates one bounded 90-day consequence involving that
same neighbor; it clears on resolution or when its serf-life context ends. Flight similarly
freezes an optional canonical friend or rival and starts from the disclosed 65%, 35%, or
50% named chance without generating a helper. Each additional living spouse or descendant
who receives freedom in the flight subtracts five percentage points, to a 10% floor. Dead
relatives and collateral parents or siblings who do not join that flight add no penalty.
The random freedom openings **Stakes in the Common**, **The Lord’s Eye**, and **The Open
Road** each use a `0.001` per-slot gate. Old Custom can be eligible alongside exactly one
of the mutually exclusive positive- or negative-Standing routes; across the ordinary four
seasonal slots and 30% chance of a second slot each season, those two gates provide about
a 1.03% combined annual candidate opportunity before weighted competition. Once the Old
Custom case has resolved, **What Is Remembered** has no second random gate: it concludes
the case promptly rather than pretending that delayed presentation makes the underlying
opportunity rarer. Soldier service may establish favor for the deliberate field-command
route, but no random wartime event now promotes the household.

Exact recurring local participants have technology impact **none**. Remembering who
testified, enforced a duty, or shared a village quarrel is baseline social continuity, not
a researched capability. Freedom advocacy also has impact **none**: support from a known
local steward or priest is an ordinary personal and legal relationship. A qualifying
advocate adds a disclosed +10 to term selection, is saved by id and role, and is rechecked
at acceptance unless the lord independently supports the saved term.

## Serf freedom routes

Every actual tier-0-to-tier-1 freedom route uses `FB.resolveSerfFreedom`; a generic
`tierSet:1` or `FB.setPlayerTier(state, 1)` deliberately creates no freedom history.
Any promotion that takes the playable head above tier 0 still releases every living
spouse and descendant to at least Freeholder personal station. This includes exceptional
office elevations and the explicit field-command victory that jump directly to Gentry or
higher; only the protagonist
receives the elevated station, and parents or collateral siblings remain bound unless a
freedom route explicitly includes them. The centralized `FB.setPlayerTier` boundary owns
this invariant so religious appointments, deliberate title awards, and modded custom
promotions cannot leave older children behind as serfs.
The bounded `serfFreedom:{route}` event effect accepts any freedom route marked
`event:true` (bundled: `old_custom`, `flight` and path routes such as the brave act); a
route with terms also needs the household's path to offer it and a living lord. It
preflights its route before any sibling effect, rejects combinations with `tierSet` or
`tierUp`, and resolves before movement. Direct purchase and saved negotiated offers call the same
boundary. It freezes the old home and tenure, charges at most once, closes tenure,
writes one route-specific message descriptor, and records bounded semantic family
history. Autoresolve scores `serfFreedom` and the exact-offer acceptance handler as
positive rank transitions, but can select acceptance only while the saved context and
price remain valid.

Review station & freedom is the single tier-0 Deed for lawful release. Its station
sheet opens either a direct purchase or negotiated terms; neither route has a separate
Deed. The land coachmark points to this same entry. Opening the purchase or terms sheet
derives the live quote and rechecks it before payment. Price, service, expiry, and any
blocker stay visible; family-share and Standing calculations do not appear in these
screens. Freedom outcomes use one release sentence and participant portraits, with
actual consequence chips in the shared Details tooltip/disclosure, with the complete durable messages retained in the Chronicle.
This is presentation only and changes no eligibility or technology requirements.

Purchase prices cover the living family that receives the rank change, rather than
charging the same amount to a lone serf and a large family. The household head costs
100% of `freedomCost`, each living spouse adds 50%, and every living descendant adds
25%, including married descendants living elsewhere. Each share rounds up separately.
Parents and collateral siblings are not included automatically. The purchase and
petition sheets may add named living serf parents or siblings at
`freedomRelativeFactor` each (50% by default); a negotiated offer snapshots the exact
selected character ids and family quote before applying its Standing discount, while
direct purchase uses the selected living family at confirmation. The same exact people
receive personal Freeholder station when the shared resolver closes the household tenure.
An omitted relative can later receive a separately priced personal manumission from their
character sheet.

The core `freedomCost` is 250 gold. Against the ordinary serf-toil midpoint of two gold
per season, the head share alone represents just over 31 years of gross work before living
costs and customary burdens. A spouse and two living descendants raise the undiscounted
family price to 501 gold. Negotiated Standing terms still reduce the snapshotted family
total, so patient relationship-building remains a meaningful alternative to buying the
household out immediately.

This is a broad playable abstraction, not a claim of one European tariff. Girona's
recorded custom usually valued redemption against the person's goods, and its account
books show both collective redemptions and sharply different values within one family:
a father paid 140 sous where his son paid 25, while one entire family was redeemed for
900. The age, work capacity, wealth, and future growth of a household were all relevant
to the lord's loss. A 1278 Peterborough charter likewise liberated a villein together
with his whole progeny. See Rosa Lluch Bramon, [“El precio de la libertad de los
remensas”](https://journals.openedition.org/framespa/3065?lang=es), and the translated
[Peterborough manumission](https://sourcebooks.web.fordham.edu/source/manumission.asp).
The family-price change is a numeric balance correction, so it does not add a technology
impact entry.

The Phase 2 freedom capabilities deliberately have technology impact **none**:
`serf_freedom_petition` is a baseline appeal to an existing lord, and
`family_freedom_record` is household memory rather than a researched capability.
The later `individual_family_manumission` capability is likewise **none** because it is
a baseline personal/legal recovery action rather than sovereign research.

`lords_notice` now creates or reuses one favorable saved offer instead of promising an
independent random promotion. `manumission` has `trigger.never:true` and is only queued
with the exact offer identity; declining leaves that offer unchanged. Stale protagonist,
lord, home, tenure, or expiry context removes the queued presentation before either
manual or automated resolution can mutate the household.

Exceptional sibling courtship uses three queued, context-validated events:
the one-time approach, illicit exposure, and the final proposal. Pair status,
target id, route, and resource checks are revalidated when the event reaches
the front of the queue. Dynamic consent and proposal odds use seeded game
RNG; custom effects write only stable ids and enum-like outcomes, while all
displayed prose remains in event data or localization-aware UI calls. The
approach queues its reviewed route and response chance, then rejects the event
if the live route or hard gates change before resolution. Autoresolution takes
the first authored option: make an already-reviewed approach, end an exposed
relationship, or make an already-reviewed proposal.

The ordinary `proposal_made` refusal stamps the life-local `match_refused` flag while
clearing the failed courtship. Marriage onboarding and the Deeds renderer use it to say
**Seek another match** and to contextualize the existing prospect-search cooldown; a
new courtship or successful wedding clears it. The flag changes presentation only and
has no technology impact.

Plot definitions may add a `target` selector. Beginning such a plot presents the
selector first and stores its JSON-safe choice in `player.plot.context`; that same
context is supplied to discovery and resolution events. The built-in
`border_county_without_dejure` selector has shape `{pid: "<province id>"}` and powers
`fabricate_claim`. Named chances `fabricate_claim` and `plot_discovery` keep its exact
claim formula consistent whether the plot reaches resolution or is discovered early,
and custom effects settle success/failure and end the plot. See `docs/MODDING.md` for
the full authoring shape.

The expanded political plots use the same boundary with compound semantic contexts:
liege obligation `{realmId,institution:"estates",contractId:"obl"}`, exact guild charter
`{contractId}`, Council schemer `{realmId,institution:"council",rulerGeneration}`, foreign
correspondence `{realmId}`, and a political rival `{characterId,...relevant connection}`.
`FB.plotTargetOptions` is authoritative; daily and resolution-time validation never
silently substitutes another realm, charter, officer, or rival. Discovery containment
stores only additive `exposure` on the active plot, lowers current power, and leaves the
single plot/focus lifecycle intact.
Estates and Council target discovery is read-only: projected customary Estates terms
may be selected without creating `liege.obl`, and an unformed Council yields no schemer
target without forming seats, consuming RNG, or writing Chronicle news.

Several random stories may share a top-level `contextSelector`. Eligibility calls the
selector without RNG; only after the story is selected does the picker choose and
snapshot one returned semantic context. Improve, Provoke, pact, and alliance stories use
this to speak about the same exact court their effects address. The selector is rerun
when the pending story actually reaches display or autoresolve, so an earlier choice that
ends the pact, alliance, or direction expires the later story. Code-queued succession
stories instead use `contextValidator:"diplomacy_succession_valid"` with a saved
`rulerGeneration`; stale queued embassies are dropped before either visible or automated
resolution. Custom triggers and option requirements receive that same context.
A selector can also name people in a nested `participants` object. Each named person is
compared, so the story ends when one of them dies or no longer fits. The early_kings
pack (data/events_early_kings.js, js/royal_stories.js) uses this for heirs, queens,
children and daughters, with the selectors royal_heirs, royal_consort,
royal_consort_child, royal_daughter, court_host, court_poor_host and brother_king.
Seventeen events cover a slighted warrior, a rival offering gold, a county that cannot
feed the court, sons quarrelling over shares and a treasure with a history; women act for
themselves in eight of them. The church_rulers pack (data/events_church_rulers.js) has 14
events from 1070, for a ruling church office and for the people under it, gated by the
church_rule state reader. The `realm_power` and `church_rule` readers are listed in
docs/MODDING.md.
Plot discovery and all plot resolution events use
`contextValidator:"plot_event_context_valid"` in the same way. Their queued context
carries `plotId`, so losing the active plot or changing any target component expires the
story before a choice can spend resources or apply a partial effect. Legacy queued
resolutions without `plotId` infer it only from an exact active-plot/event match.

`standingRealm:n` is the reusable declarative diplomatic effect. It adjusts the existing
player-relative Standing facade for `ctx.realmId` and is scored by autoresolve alongside
the visible resource effects. Pact, alliance, monopoly, obligation, and Council mutations
remain small custom handlers because their owning APIs are authoritative.

`js/events.js` interprets declarative triggers/effects (documented exhaustively in
docs/MODDING.md). New trigger keys must be added to the trigger rule table in
`js/events.js` (exported as `FB.EVENT_TRIGGER_KEYS`), read in `FB.checkTrigger` and
documented in docs/MODDING.md; validation rejects any key outside that list. New effect keys
must likewise be documented in docs/MODDING.md. Concept conditions (`government`,
`capabilities`, `stationFlags`, `cultureTraditions`, `cultureLineage`, `faithProps` and
their negations) gate content by what it assumes rather than by a bookmark, era or content
id. Events fired from code use `trigger:{never:true}` and are queued via
`FB.queueEvent` / effect `queue`.

Ordinary rank investiture starts in the on-demand rank sheet. Its enabled Deeds launcher
does not calculate eligibility; opening the sheet derives the live route, old and new tier,
semantic title snapshot, cumulative gold/prestige/piety quote, and any petition chance.
Confirmation rechecks that context. Direct recognition deducts resources and changes title
atomically; barony and county petitions first resolve their disclosed chance, charging the
investiture only on success and applying their stated penalty and cooldown on refusal. A
confirmed attempt spends one day and queues the appropriate result event. Opening,
cancelling, or activating a blocked confirmation spends nothing. The older
`rank_elevation_offer` plus `rank_elevation_context_valid` and `rank_elevation_claim`
transaction remains for authored-event and saved compatibility paths. Its accepted
offer opens the queued investiture result immediately in the same interaction,
removing that result from the daily queue so it cannot appear twice.

Phase 4C declarative mod deeds may name one effective event to queue instead of applying
their small scalar effect map. The deed validates that reference, including a same-mod
event, but does not inherit the event interpreter vocabulary: its own record cannot carry
triggers, custom handlers, choices, identity mutation, or arbitrary effects. It pays any
fixed deed costs and queues the event with ordinary protagonist/location context; the
event definition remains the sole owner of later choices and consequences. Replacing a
mod event invalidates the lazy event-id index before a queued deed can resolve it.
Phase 4E `resource_choice` options may use that same single-event transaction. The selected
option is revalidated before queuing, while merely opening or cancelling its picker never
touches the event queue.

The daily picker moves at most one valid queued event into the UI. A random slot event
is selected only when no queued event claimed that day, so a pause after resolving one
choice stops the stream with later events still in the serializable queue. As a second
guard, if another caller supplies a UI batch and the player pauses while answering it,
the unread tail is returned to `state.eventQueue` instead of being opened immediately.
Context validation runs both when the picker dequeues an event and immediately before
the modal displays it.

Random slot selection keeps an unsaved index of effective, non-`never` event definitions,
split by the wartime and childhood gates that otherwise reject most of the catalogue. Mod
event replacement invalidates this index beside the event-id index. Within one selection
pass, immutable trigger reads such as age, role, technologies, holdings, buildings, and
vassal status are retained, and each named context selector is evaluated at most once.
These caches are discarded after the pass: they neither enter saves nor change trigger,
chance-roll, weighting, or authored-order semantics.

Province triggers resolve against the event context's snapshotted `locationId` (falling
back to the player's home only when no context location exists). `provinceCultures` and
`provinceReligionGroup` read that county's live dominant demographic identity; terrain
and coastal checks remain immutable physical facts. `convertToProvince` uses the same
location and live dominant faith for the protagonist and an existing player realm, but
never edits county communities. This keeps travel stories local while leaving bookmark
activation and validation on authored province identity.

**Guild-path stories stay declarative.** An event may use
`trigger.career:{profession,specialization,guildRankMin,guildStandingMin}` to require
the protagonist's current working career. This is distinct from broad `professions`:
landed protagonists retain their calling as biography but cannot receive active-work
guild stories. Craft and Trade paths each have a small weighted, seasonal-cooldown
pool whose choices exchange coin, Guild Standing, prestige, skill, or a normal local
modifier. `guildStanding:n` is a clamp-aware declarative effect on the active guild
career. There is no guild-day tick, settlement membership list, or generated guild
population. The merchant salvage auction requires enough coin to place its bid, but its
failure branch represents being outbid and therefore leaves household gold untouched.

The rare market invitation is also an ordinary cooldown-controlled event. Its custom
effect opens the same bounded household auction as the deed; it does not start a
separate event chain or market simulator.

Faith fracture uses that same data boundary. `foundFaith` validates and stores a
JSON-safe definition, optionally converts the founder, household, and player realm, and
places the resulting id in `ctx.faithId`. A following `faithRelation` effect may refer to
it as `$founded` and persist directional recognition changes. `marriageEndReady` gates
the doctrine-defined petition route, while `marriageEnd` charges its snapshotted
success or failure costs. These keys keep authored schisms and marriage doctrine in
event data without allowing events to mutate `FBDATA`.

`collective_privilege_demand` is another code-queued boundary. Once per annual
institution tick, deterministic pressure gates choose at most the highest eligible demand
and save only stable demand, privilege, constituency, scope, polity, reason, and turn
ids. `contextValidator:'collective_demand_valid'` prevents a stale audience from granting
or refusing a different demand. Grant and negotiated settlement create the privilege
through its owning API; refusal lowers political support and adds bounded constituency
opposition, which increases that constituency's later demand pressure after the cooldown.
None of the choices creates an autonomous realm or starts a revolt directly. A
refused commons demand at low Popular support can queue `commons_uprising_warning`
for a bounded roster of directly held counties; its acknowledged 90-day grace period can later queue
`commons_uprising_begins`. Neighbor spread queues `commons_uprising_spread` with its own
acknowledgement and grace period. All three use `commons_uprising_valid` to bind every
option to the exact incident, global stage, county roster, per-county phases and deadlines,
privilege, protagonist, liege, and sovereign.
A partial transfer or separate concession invalidates the old roster and refreshes
an unanswered audience. Resource effects occur once; the custom concession grants
the approved privilege separately in every remaining county. Paid choices
recheck affordability at resolution. Concession, suppression, and enduring disruption
have explicit impact adapters. `commons_uprising_local_negotiation` adds a player-only
20-gold Diplomacy response through `commons_uprising_local_valid`, which extends the
shared uprising validator. Its context additionally binds
the current ruler and exact directly held counties; its local success/failure adapters
grant only those counties or preserve their deadlines and consume the local attempt.
The global response is independent; ordinary resource deltas remain declarative.
See [parliament.md](parliament.md#local-commons-uprisings) for the lifecycle.

Debt enforcement uses that code-queued boundary for its last claim. Once distraint
exhausts seizable property, `js/economy.js` queues exactly one station-specific event:
`manor_forfeit` for gentry, `bondage_sentence` for freeholders, or
`debt_labor_sentence` for serfs. They share the existing settlement and flight handlers
but keep foreclosure, enserfment, and extraordinary labor as distinct player-facing
outcomes rather than a second social-status system.

The `guild_monopoly_petition` event is one such code-queued contract. Its JSON-safe
context freezes the selected profession, grantor/scope identity, tier-scaled terms, and
display percentages before the event opens. The deed stamps its 360-day cooldown and
spends the day before any option resolves, so paying, persuading, or withdrawing cannot
avoid either cost. Its choice hints intentionally disclose exact contract costs, odds,
and failure penalties.

Bishop powers use the same code-queued boundary. Diocesan visitation, ecclesiastical
court, synod, and extraordinary tithe stamp their own cooldowns and queue exact events;
their choices expose the religious, popular, liege, Papal, health, and resource tradeoffs.
A separate five-event Bishop pool covers sanctuary, clergy misconduct, cathedral-chapter
resistance, tithe disputes, and doubtful relics. Failed ordinary episcopal appointment may
queue the rare simony event with the exact candidate in context. Its custom handler grants
the see to that candidate, while the `papalOpinion` effect adjusts the recognized Pope's
opinion of the context candidate (or the protagonist when no candidate is supplied).

Bishops outside papal obedience have five events in `data/events_faith_life.js` (refuge,
clergy scandal, clergy resistance, disputed dues and a doubtful shrine), each with a
`late_life` id (`bishop_local_*`) and a `medieval_life` copy (`*_medieval`). They require
`episcopal_sees` and the `bishop` flag and exclude faiths whose `systems.papacy` is true, so
no bishop receives both these and the papal bishop events.

Great holy-war transitions use that same blocking path. The religious head's call
queues `ghw_called` on the call day, and the first active-day tick queues
`ghw_muster_complete` after the campaign hosts have had their raising pass. With
war-event automation off, both open normally and stop fast-forward; war-event
automation may resolve them into the Chronicle like other wartime notices.
The War Council's live-host hunt order is unavailable while host command is Manual. Its
custom effect also rechecks that boundary, so autoresolution, a stale queued council, or a
direct event resolution cannot write a route or tracking target around manual control.

Great holy-war field recruitment instead uses the ordinary random-event path.
`ghw_pilgrims_under_arms` has a 1% slot-day gate, low weight, and a 36-season
cooldown. `ghw_swords_seeking_banner` has a 25% gate, requires at least 15 gold,
and has a four-season cooldown; its individual paid options repeat their own purse
requirements, so filtering and automation cannot overspend. Both also use the
`ghw_has_field_host` custom trigger, excluding preparation, personal expeditions,
liege service, and a shattered or absent player host. The custom outcomes reinforce
the live host immediately, while non-`first` automation scores every recruit above
refusal and prefers the larger mercenary package by default.

In the early and high medieval eras, six more offers in `data/events_faith_life.js` add
`faithProps.holyWarTradition` to the same condition: jihad (`ghw_jihad_volunteers`,
`ghw_jihad_equipping_gifts`), sacred (`ghw_sacred_farm_spears`, `ghw_sacred_warbands`) and
no named tradition (`ghw_other_faithful_arms`, `ghw_other_hired_blades`). A crusade
tradition adds none. The set follows the player's faith whether the host attacks or defends.
The three volunteer offers have a 1% gate and 36-season cooldown.
`ghw_jihad_equipping_gifts` has a 10% gate and 8-season cooldown. `ghw_sacred_warbands`
(10 gold) and `ghw_other_hired_blades` (15 gold) have a 15% gate and 6-season cooldown.
They reuse the core recruit effects, sizes and prices.

Ordinary campaign writing uses the same random-event and effect-interpreter path at
three scales. Personal stories cover the ruler's fear, wounds, courage, command
friction, illness, and reputation; host stories cover pay, food, discipline,
desertion, officers, camp followers, and requisition; whole-war stories cover the
objective, allies, enemy offers, exhaustion, occupation, and withdrawal. Their custom
gates inspect facts already present in the active player war and live host rather than
inventing narrative state. Their custom effects either adjust the abstract campaign
condition, mutate the live host through the shared deterministic allocator, or end the
ordinary war, and write the affected ledger into the campaign-feedback record. Because
visible choices and non-`first` autoresolve both finish through `FB.applyEffects`, they
produce the same mechanical outcome for a selected option.

The ordinary-war operational queue is distinct from those cooldown-bound stories:
`FB.queueWarEvent` stamps musters, councils, offers, and captivity audiences with the
active war serial and enemy. `war_event_context_valid` expires them after peace or war
replacement, while primary-host field reports remain historical results that may still
be read after their battle settles the war. Detached-host battles write only Chronicle
and campaign-ledger results, avoiding a second protagonist-facing modal. After daily
movement and battles, the first uncontested player host strong enough to work the war
target queues `war_occupation_policy` through the same exact-war path. It is a once-per-war
operational event, not a random slot story.

**Tournaments are bounded invitations, not a simulation.** `data/events_tournament.js`
holds the jousting family: a gentry tourney (tier 2, noble vocation) and a great
tourney for landed lords (tier 3+), each gated to spring/summer with a multi-year
cooldown so the stories remain occasions. Every mounted contest resolves through the
ordinary `battle` named chance, so Martial, Brave/Craven, holdings, worn battle
equipment, and blessings apply with no jousting-specific formula. The joust charges
an entry purse through ordinary option effects beside its chance branches; the melee
is free with smaller stakes. The wager option is gated by `notFaithProps` on the
`abstentions: 'gambling'` property, with a `faithProps` host-gift or patronage
counterpart on the same property, so every faith receives the same number of choices and
a faith that abstains from gambling never sees the wager. Default/Muslim/pagan text
variants and the lexicon terms `{term:tourney}`, `{term:joust}`, `{term:herald}` and
`{term:knight}` keep the ceremony's form and idiom faith- and period-appropriate. Attendance and withdrawal choices trade host Standing for safety.
Participation only: hosting, brackets, entrant rosters, and AI tournament calendars
are deliberately deferred.

The joust option requires the effective sovereign's `cavalry_lances`. It remains visible
when locked: gentry receive the exact technology name, while tier-3+ rulers can open its
detail. Melee, wagers or patronage, attendance, and withdrawal remain available, so an AI
research choice never removes the invitation itself.

Formal market-charter choices in Council, Estates, and the coastal wreck's market
compact require both Permanent Urban Markets and Authenticated Seals. Written
confirmation of local custom requires Recorded Customary Law. Each affected story
retains at least one ordinary response when the formal option is locked.

**Social audience is explicit.** `FB.societalRole` maps tier 0 to `serf`, tier 1
to `commoner`, tier 2 to `gentry`, tiers 3–5 to `lord`, and tiers 6–7 to
`crowned`. Event triggers and option requirements may use `societalRoles`; vassal,
sovereign, and liege checks remain independent. A `professions` requirement means
the player is personally practicing that vocation, so it never passes at tier 3+.
Queued and random events snapshot societal role and profession in their context,
allowing saved events and autoresolve to retain the wording with which they began.

Event-data `cooldown` stays in seasons — the engine multiplies by 90 (see
[time.md](time.md)).

**Serf life carries a dedicated customary-burden pool.** Ten ordinary tier-0
stories cover demesne boon-harvest, revised week-work, mill multure, pannage,
marriage leave, the Christian tithe sheaf, bridge cartage, the common oven,
deadwood amercement, and wartime quartering. Seasonal, terrain, faith, marriage,
and war gates keep the narrower customs in their proper circumstances. Most
choices exchange household coin or health for compliance, risk a larger fine,
or preserve one resource at the expense of another; this pool is pressure, not
an alternate early-game reward track.

Two once-per-life stories are deliberately extraordinary no-win burdens:
`serf_extraordinary_tallage` and `serf_seed_grain_requisition`. Both have low
slot gates, weight 2, and three unconditional choices. Every choice applies an
immediate resource loss; the wartime seed seizure can also cause a lean winter.
They never hide a safe refusal behind an unaffordable option or a chance roll.

Negative declarative `gold` effects now apply their full signed amount and may
leave `player.gold` below zero. An option with `require.goldMin` stays unavailable
until that exact cash threshold is met; an option without the requirement is an
authored commitment to its full result rather than a benefit whose cost disappears
at an empty purse. Every event that offers costly relief must therefore retain a
safe refusal or other non-cash route where the choice is meant to remain optional.
The resulting cash shortfall is explained and governed by
[finance.md](finance.md), separately from signed loan debt.

The motifs come from recorded obligations rather than a single universal
“serf law.” The ninth-century [*Capitulary de
Villis*](https://sourcebooks.web.fordham.edu/source/carol-devillis.asp) accounts
for tenant ploughing, pigs, rents, fines, forests, mills, bridges, transport,
grain, and livestock. The later [manorial management
texts](https://sourcebooks.web.fordham.edu/source/1275manors1.asp) describe
closely tallied boon-work and harvest service, while the recorded obligations
of [Matilda de Herdeby](https://www.nottingham.ac.uk/manuscriptsandspecialcollections/learning/medievalwomen/theme1/natureornurture.aspx)
include autumn work by the family except the housewife, pannage, and merchet.
The extraordinary levy draws on documented
[tallage-at-will](https://ueaeprints.uea.ac.uk/id/eprint/71006/) against unfree
tenants. The event gates treat these as geographically broad historical motifs,
not claims that every manor imposed every custom.

**A rare captive raid can strike every non-ruler life.** `historic_raid` is a
once-per-life, childhood-capable tier-0–2 opener with the same 3.5% slot gate and
weight 2 used by extraordinary tallage. A pure `historic_raider` context
selector snapshots both a semantic `raidProfile` and one of the six geographically
nearest counties matching that profile. Christian protagonists face Northmen;
Muslim protagonists face cross-bannered Byzantine or Frankish frontier troops;
Norse and Baltic pagans face Christian march forces; Slavic pagans and Iranian
traditions face steppe riders; Tengri and Turkic/Khazar Jewish traditions face Rus
raiders; remaining cultures receive a foreign rival war-band. The selector falls
back to a culturally or religiously foreign county when a modded map contains no
profile match. These pairings are data, not engine checks: `FBDATA.raidingTraditions`
holds the ordered `victims` rules (the first rule whose faiths, cultures or both match
the protagonist names the family), the `profiles` table of captor cultures and faiths,
and the `fallbackProfile` used when no rule matches or no captor county exists. A family
with neither list is any county of another culture or faith. Faith and culture ids
include their groups and branches. Every later chapter carries that exact
`{raidProfile,destinationId}` through `historic_raid_context_valid`, which accepts any
profile in the table, so the prose and captivity destination never change midway
through the chase.

The opener and `historic_raid_pursuit` each provide two kinds of survival: a skilled
clean escape with no loss, or a guaranteed escape bought by `raid_plunder`. Plunder
uses the saved RNG and chooses only among wealth the household actually has: one
armory item, household holding, maintained household-standard level, land plot, or a
bounded share of loose coin. Failure in the chase queues `historic_raid_captive`.
Submitting there invokes `raid_enslave`: all local property and loose coin are lost,
the household moves to the snapshotted captor county, and the protagonist falls to
the faith-appropriate tier-0 station without changing culture or religion. The only
alternative is a disclosed 25% escape attempt; success escapes after plunder, while
failure applies an explicit lethal health blow with raid provenance.

The severity follows period evidence rather than treating capture as a short prison
term. The [National Museum of Denmark](https://en.natmus.dk/historical-knowledge/denmark/prehistoric-period-until-1050-ad/the-viking-age/power-and-aristocracy/slaves-and-thralls/)
describes Viking expeditions in the British Isles and eastern Europe as a principal
source of captives and records their sale through long-distance markets. Research on
the [Arab–Byzantine frontier](https://pmc.ncbi.nlm.nih.gov/articles/PMC10962249/)
likewise distinguishes civilians taken in raids and sacked settlements amid the
ninth-century cycle of pillage, captivity, ransom, and forced labor. The eastern
profiles draw on evidence for Rus seizure and trafficking of captives across the
[Baltic and river networks](https://doi.org/10.1080/0144039X.2019.1592976), while
[Iranian evidence](https://www.iranicaonline.org/articles/barda-iii/) records war
captives and slave routes through the Caucasus and Transoxania. These were grave but
episodic hazards, so one low-gate chain per protagonist represents them better than a
repeatable seasonal tax on every household.

Earned traits use ordinary declarative effects. `traitProgress:{id,amount?}` adds
progress for the current protagonist (default one), clamps it at the trait definition's
`earn.threshold`, and awards the trait with a durable localized Chronicle notice when
the threshold is first reached. Removing an earned trait with `removeTrait` resets that
trait's progress only when a trait was actually removed, so a later acquisition can
start again. A failed pre-award removal therefore does not erase accumulated progress.

`kinslayer:true` is a qualifier for `killRole`; it records that the player directly
caused the resolved role's death and grants Kinslayer only if that character was the
protagonist's spouse or blood relative. It has no independent effect and does not make
ordinary `killRole`, `killChild`, or incidental lethal effects culpable.

Road content in `data/events_travel.js` is still ordinary declarative event data,
but carries top-level `travel:{kind}` metadata. `kind` is `culture`, `road`,
`capstone`, `decision`, or repeatable destination `work`; a capstone or work story
may also name its `purpose`. The travel driver chooses unseen culture/road events
at county arrivals, code-queues capstones with `trigger:{never:true}`, and schedules
work stories every 55–85 days during a destination stay without immediate repeats.
While traveling, already queued events remain valid, but the random home-event
picker does not add a slot event. Returning and the once-per-life permanent move
are destination deeds rather than automatic event choices. A work story may also
declare `contract:true` (only while the journey carries an active mercenary
contract) or `contract:false` (stood down for the contract's duration), and
contract stories read the frozen `mercPay`/`mercSeasons`/`mercPurse`/`mercServed`
context the travel driver supplies.

**Life-path content lives in `data/events_lifepaths.js`.** The pack extends the
existing careers rather than duplicating them: soldier command assignments and
operational war decisions (wartime, `battle`-resolved), physician outbreaks and
bedside calls, scholarly disputation, astronomer observations, and author
commissions. Its travel chapters are the mercenary contract family (a service
capstone substitute, contract work stories, and the completion and peace
audiences, whose effects call the `merc_contract_*` handlers in `js/travel.js`)
and the expedition family (`travel_expedition_record`). The once-per-life durable
works — Book of Remedies, Star Tables — use ordinary declarative `giveItem`;
the randomized commissioned treatise uses `lifepath_author_work` in
`js/economy.js`. All of them resolve identically when autoresolved.

## Path ways to freedom and patrons

The ways out of bondage are a typed table, `FBDATA.freedomRoutes` (data/economy.js,
js/rise_freedom.js). Six standard routes keep their saved ids and transactions:
purchase, manumission, old custom, flight, military service and ordination. Six more
cover a contract paid in parts, a service term, a brave act, a gift, a will, and freedom
with the former master as patron. A [rise path](realms.md#rise-paths) may list its own
ways to freedom, with its own names, terms and text. Without a list, the standard six
apply; a list replaces them. On a listed path the station sheet shows each route with the
first thing missing.

A contract, service term or promise by will keeps the terms it was made under after a
change of culture, faith, ruler, home or year. A contract part left unpaid past its grace
days ends the contract, the money paid is lost, and a new contract or service term must
wait 360 days. A contract shuts out other prices and service, not a gift, a deed or a
will.

A freed household may keep its former master as patron, with Standing, small duties and
help in return. The tie ends by agreement, the patron's death, a move, or the household
being bound again.

The flight event tells the town story of a year and a day, a plain road story or the
path's own story. A path's story is saved as a message key, never as prose. Technology
impact: `freedom_routes` and `patron_ties` are none.

## Events under a converting ruler

data/events_rise_conversion.js holds 14 events (pack rise_conversion) for households
whose ruler's court is [changing religion](conversion.md#court-changes). Each uses the
`court_change` condition with court ruler and back false, most also naming the
household's side and some the court's step. Nothing fires for a ruler about their own
court, while a court turns back, or for a household of neither religion, and a waiting
event cannot be answered once its condition stops holding. Five are for courts turning
Christian, three for courts turning Muslim and six for any change; the judge is left out
of changes between churches and of courts returning to local custom. Going along and
holding back can both help a household rise. No event changes anyone's religion: the
Convert faith deed stays the way to change sides. The events add no capability and no
technology gate.

The other data/events_rise_*.js packs support the regional paths and sworn followers.
They wait for their own people and years and change nobody's religion.

## Period-adapted events

The event packs are written once and read correctly in every era, government, faith and
culture. Three rules carry that, and the 867 and 1066 English text and event selection stay
identical to the original literals.

**Words are lexicon terms.** A word that differs by period, faith, government or culture is a
`{term:id}`, `{term:id.other}` or `{Term:id}` placeholder naming a base term in
`data/lexicons.js` (reeve, bailiff, steward, herald, parish, tithe, plough, pilgrim, county,
estates and the other event vocabulary, plus the faith-derived deity, cleric, temple,
faith_head, monastic and abbot). The base entry equals the old literal exactly, including
capitalization and plural, and an era, government or faith layer supplies the other words.
`eras.early_medieval` also covers the 867 start, so its entries read the base word. Sentences
use the definite article or the plural so that no article has to agree with a term. An event
that names `{term:faith_head}` also carries `notFaithProps: { head: null }`, because a faith
with no head resolves that term to the base word. `{god}`, `{holy}` and `{temple}` remain
valid. The terms and the lexicon are described in [i18n.md](i18n.md) and
docs/MODDING.md (Lexicons).

**Sentences that differ use forms selectors.** When a sentence differs beyond a word swap,
the text is a `forms` selector on the built-in context parameters `era`, `government`,
`faithFamily` or `cultureTradition`, with an `other` case that is today's English. Examples
are the pestilence events, which choose bell, wailing or pyre wording by `faithFamily`; the
travel stories `frontier_work_faith` and `travel_work_merc_camp`; and `council_wise_counsel`,
which has a `muslim` case. An option that assumes a faith practice carries
`require.notFaithProps` and keeps its authored index, while the title and text use the
selector. Existing faith-keyed text objects stay valid, but no new ones are added.

**Content is gated by the concept it assumes.** Event gates name a systems tag, `isVassal` or
`isLiege`, capabilities, a government slot, `stationFlags` or `faithProps`, and use eras,
`yearMin` or `yearMax` only for genuinely dated content. The conventions are:

- An event that assumes a tenure hierarchy declares `systems:['feudal_service']`, which
  governments without such a hierarchy disable, and where it names a lord or vassal also
  requires `isVassal` or `isLiege`. The noble hierarchy events (`vassal_tenure_renewal`,
  `liege_summons`, `title_request`, `vassal_revolt` and the rest) and the war host events
  (`host_battle`, `host_camp`, `host_discipline`) are gated this way. `vassal_demand` also
  requires `isLiege: true`, and `df_revolt` gates only its beg-your-liege option (index 2)
  on `feudal_service` plus `isVassal`, so the event itself stays live.
- An event about a side taken around the ruling house declares `systems:['crown_bloc']` and
  a `crownBloc` position, with `isVassal` or `isLiege` where it names the ruler or vassals.
  The condition reads the stored court allegiances and standing earned beyond the faith
  baseline, so a new campaign holds no position. The six `crown_bloc_*` public life events
  leave allegiance to the bloc rules.
- Events on a live mechanic are not gated off. The sixteen estates events in the parliament
  pack and the council events keep firing under `estates` and `royal_council` in every era;
  their words become terms. `council_domain_pressure` additionally requires `feudal_service`,
  and `council_demand_office` requires `isLiege` and `royal_council` only.
- `liege_summons` offers its papal appeal option (index 3) only with the `papacy` system and
  a faith head.
- A faith-specific option is a `faithProps` / `notFaithProps` pair on the same object,
  typically the faith's `abstentions` list. The fallback side admits every faith the specific
  side excludes, so no faith sees fewer choices, and `religionGroups` pairs are not used for
  this. The peasant, common, noble, tournament, war and world packs apply it to
  `court_feast`, `village_festival`, `drink_trouble`, `visit_village`, `visit_city`,
  `old_age_reflection`, `wandering_skald`, the tournament wager and camp dicing.
- Genuinely dated content keeps its window: `raiders_come` runs from year 790 to 1000 and
  requires a Christian viewer. In late antiquity the `late_raid_*` events choose the raider
  by year and county, and the plague arrives between 541 and 750
  (`late_pestilence_arrives`, and `later_pestilence_arrives` in the 711 start).
  `pestilence_arrives` still begins in 870.
- An option gated off keeps its place; options are never reordered or removed, because
  localization keys follow the authored index.

Two ratchets guard the vocabulary. `tests/e2e/specs/event-period-literals.spec.js` counts
tracked period words in event display text from the static pack sources against the per-pack
fixtures in `tests/e2e/fixtures/event-literals/`; a count may fall but not rise, and an
allowlist entry `{ event, word, reason }` exempts a documented pair. Placeholders, ids,
triggers and comments are not counted. `tests/e2e/specs/event-term-coverage.spec.js` resolves
every term used in event text, and every base term, across the three eras, every registered
government form and every faith family, and fails when the number of contexts that fall back to
the base word rises above the ceiling in `tests/e2e/fixtures/event-term-coverage.json`.
`tests/e2e/specs/lexicon.spec.js` checks that every placeholder names a base term, and
`tests/e2e/specs/period-event-parity.spec.js` and `tests/e2e/specs/era-content-gating.spec.js`
hold the 867 and 1066 text and selection identical. Technology impact is none: the concept
conditions and term words are presentation and condition vocabulary and grant no capability.

## Life event packs

New household, faith and community events go in one of three theme files, chosen by
subject: `data/events_household_life.js` (the household's own work and dangers),
`data/events_faith_life.js` (clergy, religious houses and religious practice) and
`data/events_public_life.js` (offices, assemblies, patrons, courts and followings). The
three packs are declared once, in the household file, and every event in these files names
its own `pack`. Do not add a late antique or dated story to an existing all-era pack, and do
not change an existing pack's window to fit one; `era-content-gating.spec.js` lists every
event that is closed in 867 or 1066 although its pack covers that era.

| The event | Pack | Period |
| --- | --- | --- |
| Belongs to late antiquity | `late_life` | `late_antique` era |
| Serves any medieval campaign once the household holds the right role or state, with no `trigger.state` reader | `medieval_life` | both medieval eras |
| Uses a `trigger.state` reader, or is dated to the later starts | `later_life` | both medieval eras, only the 711, 800, 1096, 1204 and 1241 starts |

- Fresh 867 and 1066 campaigns keep their original event selection. A `medieval_life` event
  therefore requires a flag, rank, role or system state that those starts do not begin with,
  and never carries a state reader. Reader events stay out of 867 and 1066 campaigns.
- A story that serves both late antiquity and a later start is two stable ids. Author the
  text once, inside the file's first `FBDATA.events.push(...)` call, and build the second
  event as a copy after it (see [i18n-authoring.md](../i18n-authoring.md), Route new text by
  where it lives).
- Every reader event has a row with a passing and a failing case in the theme's fixture,
  `tests/e2e/fixtures/event-packs/household_life.json`, `faith_life.json` or
  `public_life.json`.
- Every published date validates every event condition. Do not name a religious activity or
  service fund that only some dated sources add or edit, because the dates without it then
  fail to publish.

The packs hold these stories. The conditions on each event are the final authority.

**Household life.** The late antique plague and raid years above, and seven events for bound
tenants under `colonate` (home farm days, measures, collectors, extra demands, flight and
seed). The tenant events add no second way out of registered dependency and change no
Standing with the estate possessor.

**Faith life.**

- Bishops outside papal obedience (see the Bishop pool above).
- Late antique councils and synods, under `church_councils` and `episcopal_sees`: rulers,
  bishops, lay households, rival communions and Chalcedon. Only the ruler follow-ups read a
  real council, through `recent_church_council`, because the AI never convenes one.
- Late antique events after a ruler's change of official faith, under `ruler_conversion`,
  for the converting court, households under it and bishops. `recent_ruler_conversion`
  reads the player's own recorded realm conversion or the nearest recorded conversion by a
  court above the household, for as long as it delays the next conversion, only while the
  converting ruler keeps that faith, and never for a change inside one communion.
- Heads of religious houses in the medieval eras, of any faith with a monastic path:
  discipline, a questioned election, a lean winter, patrons' demands and a runaway. A head
  raised to bishop or pope no longer meets them. A founder who does not lead a house gets
  none.
- Lay characters under a live excommunication (`lay_player_excommunicated`). No choice lifts
  or changes the sentence; the papacy rules own absolution.
- The holy war tradition offers described above.
- Household and community practice for Zoroastrian, Jewish, Buddhist, Hindu, Jain and early
  Muslim characters.

**Public life.**

- Holders of public offices in later courts that appoint them: the seal, assessments,
  remittance, arrears, a contested or ended commission, army lists, complaints and
  succession talk.
- Assembly communities, late antique city councils, towns under a territorial lord from
  1200 and civic republics.
- Patrons, clients, client rulers and office holders under governments without a tenure
  hierarchy. These are separate ids from the `feudal_service` events.
- Guild masters and officers before a vote, under `guild_elections`. They change standing,
  relationships and household resources; the institution rules still decide elections.
- The Crown bloc events described above.
- Households while a leader or king is chosen in the 634 and elective 711 courts, and from
  1096 under courts of ruling kin and hereditary lords who seek oaths for an heir. A
  landholder may be asked to swear and a ruler may seek those oaths. These choices do not
  decide who succeeds; only an existing recognition review, where offered, records a
  position in the court's selection.
- Camp life for moving followings in late antiquity and the later starts: pasture, welcome,
  lost animals, trampled grain and lean seasons, using the mobile readers.

Outside the theme files, `child_page`, `child_lineage_arms` and the ordinary craft and trade
career events also serve late antiquity with era wording where it differs, and
`mill_will_not_turn` is withheld from households under non-territorial and coalition
governments. These stories add content to existing systems and open no new capability, so
they need no technology-impact decision; scheduled games in late antiquity are recorded in
[tournaments.md](tournaments.md).

## Weather events

An event trigger or option require may name weather with `weatherKinds`, a list of weather
kind ids from `FBDATA.weatherKinds` (`data/climate.js`). It passes when the weather this
season in the event's county (the player's county unless the event has a location,
`FB.weatherAt`) is one of the kinds. A county whose climate zone has no weather never passes,
and an unknown kind id fails validation at the trigger's path. It is the same derived weather
that sets hardship, march days and harvests (`js/weather.js`), so an event fires only under
the weather the player's map and county sheet show. Combine it with `seasonKinds`,
`terrains` and `coastal` for a place and season; a `seasonKinds` list must still include a
kind of every climate zone that can host the event
(`event-pack-validation.spec.js`, season triggers reachable in each zone).

`dayWeather` names the weather of the day instead: a list of kinds of day from
`FBDATA.dayWeatherKinds`, read at the same county (`FB.dayWeatherAt`). It passes only on
the days such a kind holds. `lying:` before a kind means that kind lying on the
ground (`FB.snowLiesAt`), so `lying:snow` passes from the day snow falls until it thaws. One
match in the list is enough. The two triggers are independent: `weatherKinds` goes on meaning
the season, and an event that names both needs both. A county without weather of the day never
passes, and an unknown kind fails validation at the trigger's path. A known kind that never
lies is allowed after `lying:` and does not pass, so a mod may replace a kind without breaking
an event that names it. Reading the trigger draws nothing from a random stream. It is a word
for authors that gates no capability by itself, so it needs no technology-impact decision.

`data/events_weather.js` holds the `weather` pack (all three eras, no dated window), nine
household events with ordinary effects and no new state:

| Event | Weather of the season | Day | Also needs |
| --- | --- | --- | --- |
| `weather_river_flood` | wet | rain or storm | spring or autumn, farmland or marsh |
| `weather_frozen_river` | hard frost | frost or snow | a winter season kind |
| `weather_murrain` | wet | any | a summer or autumn season kind, farmland, hills or steppe |
| `weather_drought_wells` | drought | any | a summer season kind |
| `weather_storm_coast` | storms | storm | a coastal county |
| `weather_good_year` | fair | any | autumn, farmland |
| `weather_first_snow` | any | snow | autumn or a winter season kind |
| `weather_snowed_road` | any | snow lying | a winter season kind |
| `weather_storm_camp` | any | storm | nothing |

The last three name only the day. The first two never come in a zone without snow. The
first deep snow is the first the player is told of, not a count of the snowfalls: its
cooldown of four seasons keeps it to once a year. The camp is one of drovers near the
player's home and not a host in the field, because a random event's trigger reads the
weather of the home county.

The flood, the frozen river and the coastal storm come about as often in a year as they
would without their day. A random event has its `chance` only on the one or two slot days
of a season, so theirs is the chance they had for any day of the season (0.35, 0.35 and 0.4) divided by the share of
its days that qualify: 0.49, 0.61 and 0.95. The share follows the `days` of the weather
kind and the zone's `snowShare`. One number serves every zone and is fitted to
`northern_temperate`: the flood is up to 12 percent rarer or more frequent elsewhere, and
the frozen river up to 11 percent more frequent on the steppe and about a fifth rarer in
the Mediterranean and arid zones, where a hard frost is rare anyway. A change to those
tables needs these chances fitted again.

Each is for households of rank 2 or below. Long climate episodes (`FBDATA.climateEpisodes`,
`docs/MODDING.md` Climate zones) move how often these happen without any rule of their own:
the cold after the 536 eruptions makes hard frosts likelier and fair weather rarer in its
years, so the frozen river and a lean year come more often in those years and zones. The
events add content to existing systems and open no new gateable capability, so they need no
technology-impact decision. The events change the seeded draw of a campaign on any slot
day on which one of them is eligible, so the weather of that day decides whether one of the
six that need a day draws its chance.

## Localized display

English event data remains authoritative and moddable. Localization is a shadow catalog:
the engine never rewrites `FBDATA` text. Core event fields use stable owner paths such as
`event.<id>.text` and `event.<id>.options.<authored index>.label`; filtering an option at
runtime does not renumber its localization key. Effective event data is indexed after stored
and bundled mods have been applied, so mod-provided English remains a valid fallback.

Event display text may contain `{term:...}` and `{Term:...}` lexicon placeholders, validated
against `FBDATA.lexicons.base.terms` by `tests/e2e/specs/lexicon.spec.js`. Faith-derived terms
read the viewer faith's properties alongside `{god}`, `{holy}` and `{temple}`. `FB.textParams`
also supplies `era`, `government`, `faithFamily` and `cultureTradition` for `forms` selectors
without overwriting a parameter the context already set. See [i18n.md](i18n.md).

`FB.prepareEvent` materializes roles in the same deterministic order as the original English
renderer. Display helpers then render without changing game state, and event option keys use
their authored indices rather than their filtered visible positions. An event that uses the
localized war summary declares `warStatus: true`; the summary is a compact
one-paragraph status line (host strength and condition, urgent supply or pinning
warnings, streak, logistics total, enemy host, siege progress) rendered as
independent structured clauses instead of being spliced into surrounding prose.
The full battle record, campaign losses, campaign effects, and the itemized
upkeep ledger stay in the war panels, not in the event modal.

New chronicle and event-log entries store locale-neutral `{key, params}` message descriptors
and are rendered in the player's current locale. Legacy saves and unstructured mod prose keep
their frozen English text as a compatibility fallback. Scripted-history descriptors use the
legacy entry's year and realm/new-realm id, not its array position, so inserting another
scripted event cannot change the meaning of a saved key. Precise-date entries use their
stable event id plus the active bookmark id. The daily scheduler described in
[time.md](time.md) makes `season` and `day` optional while preserving Spring day 1
behavior and flag keys for every existing 867 entry.

## Choice stakes and resolution receipts

Authored option `desc` text remains narrative flavor. `FB.previewEventOption(state, event,
option, ctx)` derives the mechanical layer from the live effect objects without writing
state, creating roles, or consuming RNG. The choice row itself retains only authored label and
description prose; its desktop contextual tooltip, or the question-mark disclosure on touch and
tablet-width or short layouts, separates non-empty **Guaranteed**, **If successful**, and
**If failed** effects. **Guaranteed** is omitted when the choice has no direct guaranteed
mechanical consequence. Guaranteed costs, penalties,
property losses, upkeep/duration, meaningful permanent outcomes, and lethal risks are exact.
Internal set/clear-flag bookkeeping is omitted because it does not explain a useful player-facing
consequence. Favorable
rewards remain qualitative until resolution. Numeric and named chance formulas render only as
Very likely (80%+), Likely (60–79%), Even (40–59%), Risky (20–39%), or Long shot (under 20%);
branch narrative is never shown early.

An option may declare all-of `requiresTech` and `showWhenTechLocked:true`.
`FB.eventOptionStatus` combines its ordinary `require` with the technology requirement.
Ordinary failed requirements retain the established hidden behavior; an opted-in missing
technology instead keeps the option visible, disabled as a choice, and annotated with the
exact missing ids. Tier-3+ players may use that row as a technology-detail link.
Autoresolve filters on the same ready status. Direct resolution rechecks the technology
portion before any RNG or mutation, so a custom caller cannot bypass a hard gate; ordinary
`require` remains an authored-flow condition for compatibility with direct event tooling.

An option may also declare `manualOnly:true` when its effect opens an interactive flow
that cannot be completed by a policy score. It remains an ordinary manual choice, but
autoresolve removes it from the candidate list and direct automated resolution rejects it
before RNG or mutation. The rare auction invitation uses this contract, leaving **Send
regrets** as its automation-safe outcome; a manual acceptance defers its auction sheet
until the current event queue has cleared.

`FB.resolveEventOption` is the single manual/autoresolve authority. It rolls once, consumes
one-shot chance bonuses, applies the top-level effects and then the selected branch in the
established order, and returns a structured receipt. `FB.applyEffects` remains safe for old
callers that ignore its return value, but now returns semantic before/after impacts with
actual clamp-aware deltas. Resolution suppresses transient effect toasts, not their durable
Chronicle messages, and adds one `kind:"choice"` entry containing the event/option/outcome
descriptors plus the complete player-facing impact ledger.
For outcome prose, concrete named-character role parameters are snapshotted before effects
run and merged into the otherwise post-effect descriptor. Marriage, annulment, friendship,
and similar relationship mutations can therefore clear their live role without replacing
the person named in the durable outcome with a generic fallback.
An autoresolved queue performs the shared post-event health, ruler-standing,
and promotion reconciliation once after the queue drains. The daily driver
does not repeat that pass after `runEvents` has already completed it.

`marketShock:{id?,provinceId?,goodId?,production?,demand?,flow?,seasons?,severe?}` is the
declarative bridge from authored harvest, disease, war, and local-disruption stories into
county markets. `provinceId` may use `home` or `context`; omitted goods affect every basket.
The preview and resolution receipt disclose the affected county, basket, direction, and
duration. Application stores only the normalized, locale-neutral shock record; it does not
consume RNG or bake rendered prose into the save.

Population-loss effects may add `populationCommunity:{culture?,religion?}`. The
interpreter passes that selector to the county population boundary after applying the
usual crisis or famine protection, so a scripted persecution, expulsion, or local famine
can affect matching live cohorts while an omitted selector remains proportional.

Declarative effects are formatted by the engine. A custom option effect also registers
`FB.eventImpactAdapters[customId]` with pure `preview(state, ctx, event, effects)` and
post-resolution `report(state, captured, ctx, event, effects)` functions; `capture` is an
optional pre-effect snapshot hook. Core custom effects must have an adapter. Unregistered
mod effects degrade to **Story-specific consequence** while the authored `desc` remains
visible, so a third-party story is never blocked by missing presentation metadata.

The event modal shows a character card for the event's `charCard` role and for every
`{role}` token the event's strings mention (js/ui.js `showEvent`); cards carry the
character's house arms, home county, and the arms of the realm holding it.
Diplomatic events that name `{rname}` or `{rulername}` from `ctx.realmId` add the matching
realm card with arms, ruler, rank, Standing, and current relationship, so a compact AI
ruler is not presented as bare prose.

`data/events_agency.js` contains the four code-queued ruler/family agency
decisions. Their validators recheck the exact ruler generation, managed family
member, marriage pair, or active rebel-sponsorship record before either visible
or automated resolution. `{partner}` reads `ctx.partnerId` and adds that exact
character's card beside `{student}`; `{ambition}` renders the locale-neutral
managed ambition attached to `ctx.studentId`.

A queued event with `nameChild: true` (births, `ctx.childId`) adds a rename field to the
modal — prefilled with the generated name, applied when any option is chosen; autoresolve
keeps the generated name.

Annual schooling stories become ordinary queued event data when their reserved date arrives.
A schooling definition's `annualEvents` ids are considered at New Year after its `schoolTerms`
mortality rolls. Each eligible educated child or grandchild reserves one story; the records
are spread evenly through the following year and only one due record enters the ordinary event
queue per day. Events marked `educationStory:true` enter the general formative pool, and an
optional `educationFocuses:["dip", ...]` restricts them to terms completed in those focuses.
School-specific events may replace that student’s general story after the general roll misses;
if neither probabilistic choice succeeds, the general story is still reserved.
`ctx.studentId`, `ctx.studentFocus`, and `ctx.schoolId` freeze the selected student and
arrangement. The
`{student}` token resolves that exact character and automatically adds their character card
to the modal. `effects.student:{skills:{...},addTrait:"trait_id"}` changes that exact student:
positive skill changes use the ordinary soft-cap roll, negative changes clamp the raw skill at
zero, and trait grants use `FB.addTrait`, including replacement of an existing opposite.
Core formative choices use a fixed 65% success chance. Previews and receipts name the student
and disclose the skill risk and prospective trait without mutating state or consuming RNG.
Noble Academy effects in `js/events.js` train that student rather than the protagonist, can
withdraw their current academy arrangement, and can introduce a generated or existing noble
through the current protagonist's normal Network contact API.

**Rival events require a real rival.** `FB.prepareEvent` and `FB.applyEffects` never create
the `rival` role from a `{rival}` token or `opinion:{role:'rival'}`. The random picker must
gate such events with `hasRole:'rival'`; code-queued rivalry events assign the exact
character before queueing. An event records a genuine hostile encounter with
`rivalContact:{role,score,cause}`, adjusts an existing feud with `rivalHeat`, and resolves
one through `endRivalry:true`. The `rivalHeatMin` / `rivalHeatMax` triggers separate ordinary
quarrels from the high-heat claim and murder cascades. The settlement stories use
compensation, third-party mediation, witnessed oaths, common labor, and satisfaction by
duel; Muslim, pagan, and Jewish branches phrase the public settlement in their own legal
and religious idiom. Rivalries can also begin without any event: the seasonal
`FB.tickRivalry` driver (see [time.md](time.md)) ages a character’s accumulated hostile
contacts and may have a slighted NPC declare a feud on its own, and a non-kin, non-spouse
rivalry outlives its holder — passing to the heir as a legacy feud ([characters.md](characters.md)).

Legacy data names remain stable: `opinion`, `opinionLiege`,
`roleOpinionAbove/Below`, and related mod keys still use their established schemas.
The interpreter routes their reads and writes through the typed Standing facade, so
existing events and mods affect the same score shown on character and realm sheets.

**Friend events also require a real relationship.** Lazy `{friend}` resolution never
generates a peer. Without a canonical `state.roles.friend`, it can resolve only the exact
living, eligible character currently receiving social attention at
`balance.relationshipOpinionThreshold`. The random `make_friend` story adds that same
readiness trigger and formalizes that exact person in both visible and autoresolved paths;
it does not add a second lump of Standing. Other events remain gated by `hasRole:'friend'`
when they require a canonical friendship.

**Lower-station stories have two paces.** The Old Custom landmark chain has a 0.1% opener
roll per eligible random-event slot for an adult serf, then advances through high-weight
stage flags so its five chapters unfold across later event slots. Its opener's fired marker
is the one household-level exception to the per-life fired ledger and survives succession,
so an interrupted or completed case is not offered afresh to every serf heir. Its hearing
uses four stat-specific formulas, with accumulated evidence and the player's situation modifying the case. The Mill's Due,
Master's Empty Bench, and Words Before Dawn are two-part stories whose second decision is
queued immediately; they are once per life. Short lower-station incidents remain ordinary
cooldown events. Chain flags are life-local and disappear at succession with the rest of
`player.flags`.

Prepared and queued event contexts record `protagonistId`. Succession discards
any pending story owned by the outgoing protagonist before the heir's events
can be selected. This prevents a dead character's station, profession, or war
chain from continuing under a renamed heir; legacy coming-of-age and
station-transition queues retain their explicit compatibility cleanup.

Promotion does not cut one of these stories short. The Old Custom, Mill's Due,
Master's Empty Bench, Words Before Dawn, levy-service, and Sweet Polly stage flags
remain eligible until their final decision. No new lower-station opener begins
after promotion. Once those flags clear, a once-per-character `station_farewell`
decision asks the new ruler to honor or renounce the former life; succession or
demotion cancels an unresolved farewell belonging to the prior station.

Random life-path stories do not promote the household. The former soldier knighting,
Abbot, Qadi, Chief Qadi, and unsolicited barony events were retired so an eligible event
slot cannot bypass the player-opened rank or office review. Winning a noble spouse's
`house_claim` still pays the inherited portion but no longer raises a commoner to Gentry.
The random independence offer likewise begins at Count instead of raising a Baron.
The explicit field-command victory remains an authored exception: it begins with a
player-selected Deed and requires that exact commanded host to win a real map battle.

**A woman’s road to arms.** With the martial training foci closed to women (see
[characters.md](characters.md)), the *Sweet Polly Oliver* chain is one of the few ways a
low-station woman gains real martial skill: when the man she has set her heart on is swept into
the war levy, she cuts her hair, takes a man’s name, and follows him into the ranks. It has two
openers, both **once per life** via a `polly_ever` guard flag: a random one (`polly_farewell`,
gated female + unwed + *not* courting + serf–gentry) when a man she fancies is levied, and a
`never`-triggered one (`polly_propose_war`) that the 💒 Propose deed rolls ~1-in-4 of the time
for an eligible woman, when her intended is called up before he can answer. From there it is a
five-flag chain (`polly_1 → polly_2 → polly_3 → polly_4 → polly_reunion`, each chapter
`once:true` and high-weight so it unfolds across ~a year of slot days). The random opener spawns
the soldier into the `{suitor}` role via `FB.fns.polly_court`; the proposal opener simply reuses
the suitor she is already courting (and clears the `courting` flag so the ordinary
courtship/proposal events stand down while she is afield). Either way his card and name carry
through every chapter, and the reunion weds him with `marry:'informal'` or dismisses him with
`clearSuitor`. The informal wedding uses the ordinary marriage and family-link mechanics but
does not settle a second dowry after the story's own arrangements. The shield-wall chapter can
win loot, leave scars, or kill: the grave wound is a
visible `health` hit (so the autoresolve guard in [time.md](time.md) can see it) plus a small,
martial-tempered `FB.fns.polly_rout` roll that the rout proved mortal. It fires for women of
every faith — the woman-in-arms motif is at home in the Persian and Arabic epics too (Gordāfarid,
Khawla bint al-Azwar) — so the setup, drill, and reveal carry `{default, muslim, pagan}` text
variants: the *amir’s* muster and a nod to the warrior-women of the old tales in Muslim lands,
the *chief’s* war-band and the shield-ring among the pagans (Christian/Jewish players get the
`default` Frankish register).

**The tutorial chain is code-queued teaching content.**
`data/events_tutorial.js` holds three `trigger:{never:true}`, once-per-life chapters
queued from `FB.tutorialCheck` (js/main.js): `tut_welcome` a couple of days into a
tutorial life, `tut_legacy` when the Family-and-legacy checklist track completes through
play, and `tut_livelihood` when the lower-rank Making-a-living track completes. A protagonist
who is already married when family guidance becomes eligible silently completes that track
and skips `tut_legacy`, whose child-and-inheritance framing would otherwise be misleading.
Stage flags live in `player.flags`. While the checklist remains unfinished, its
`tutorial`/`tut_*` subset follows the household through succession so a child or
collateral relative resumes the remaining chapter; other protagonist-local flags and
event memory still reset. Dismissing the checklist stops further chapters.
Options are small and all-positive so automation scores them sanely.

Related: [war.md](war.md) for the war-council events, [characters.md](characters.md) for
the childhood event filter, [time.md](time.md) for slot days and autoresolve.

## County community effects

Declarative outcomes may make one exact demographic transfer with
`countyCommunityTransfer`, begin or replace one axis project with
`countyCommunityProject`, or stop it with `stopCountyCommunityProject`. County targeting
uses the effect's explicit `provinceId`, then the event's snapshotted location/province,
then the player's home. `$owner` and `$player` are the only semantic sponsor shorthands;
save state receives the resolved realm id. These effects call the population subsystem's
ordinary conservation and project boundaries and emit semantic preview/receipt records.

The full live-demography trigger surface is `countyCulture`, `countyFaith`,
`settlementCulture`, `settlementFaith`, `countyCommunityShare`,
`settlementCommunityShare`, `countyCommunityMixed`, `settlementCommunityMixed`,
`countyCommunityProject`, and `settlementCommunityProject`. Share bounds are inclusive
fractions. Mixed checks may require `minCommunities` and `minorityShareMin`; project checks
may require `active`, `target`, and `policy`.

Settlement outcomes add `settlementCommunityTransfer`,
`settlementCommunityProject`, and `stopSettlementCommunityProject`. Conserved movement uses
`communityMigration`, `communityExpulsion`, or `communityResettlement`, with explicit
source/destination county tokens, optional settlement slots, an optional culture-faith
filter, and exactly one `amount` or `rate`. All population event definitions are validated
against the combined core-plus-mod culture, faith, province, and community-policy tables.

`data/events_communities.js` holds five `never:true` historical situations. The annual
agency pass supplies and revalidates an exact county or settlement context before queueing
one; `agency.lastCommunitySituationYear` enforces the global cooldown. The data therefore
remain reusable by scripted history while ordinary campaigns see only locally applicable,
rare choices rather than deterministic regional outcomes.

This event surface does not imply political conversion. `convertToProvince`, founded
faith options, and personal/household/realm conversion continue to change characters or
realm identity only. Conversely, a county transfer changes no named character, realm,
owner, or population total. Events and scripted decisions must opt into a project
explicitly; conquest and ownership changes never synthesize one.

Temporary modifier integration is described in [modifiers.md](modifiers.md). Event
contexts snapshot `locationId`; top-level `tags` scale only negative signed effects
through county/estate tag bonuses; and declarative content may use the `hasModifier`
trigger or `addModifier:{id,pid?}` / `removeModifier:{id,pid?}` effects. Grants record
the event's stable id, never its rendered title, as the modifier's optional semantic
source. The interpreter clones a scaled effect object and never rewrites the source
event definition.

The event modal derives modifier consequences from those ordinary effect objects.
Before a choice, it states the modifier name, snapshotted county, catalog duration,
exact adverse effects, qualitative favorable effects, upkeep, and county-transfer rule.
After resolution the receipt states every supported effect exactly. Chance branches label their
success and failure consequences separately. Autoresolve scores the same modifier
objects and applies them through the same interpreter path; presentation adds no
parallel mutation.

## Intrigue decisions and evidence

Hostile attempts resolve in `js/intrigue.js`, but player-facing uncertainty remains
declarative event data in `data/events_intrigue.js`. `intrigue_warning` is a mandatory
pre-attempt choice for AI murder or abduction aimed at the protagonist or managed
household. Its context validator stamps the AI scheme id and actor generation, so a
cancelled scheme or succession silently expires the warning. Investigation, security,
counter-trap, and ignore effects update only that exact scheme.

`intrigue_hearing` is the sole gate to severe punishment of a player plotter. Queued
context contains a hearing id, exact victim/county ids, target kind, and the derived
sentence/fine preview shown before the choice; the durable
hearing holds locale-neutral evidence, severity, offense, success, and authority fields.
Suspicion never queues a hearing. Testimony, material proof, and red-handed capture do.
Challenge, compensation, penance, sentence, flight, and resistance are ordinary options
backed by custom validators/effects. Ransom demands likewise queue an exact captive and
captor-generation context. No queued intrigue event stores rendered prose.

## Settlement-folk activities

`data/events_settlements.js` owns four deliberate, never-random daily-life scenes:
commons, shared work, worship, and market or household hospitality. Starting one queues
the exact resident, county, settlement, venue, and protagonist through the ordinary event
context. Each scene offers three approaches using existing resource, named-skill-chance,
exact Standing, and rival-contact effects. The private
`local_folk_activity_resolve` adapter only records the known contact and shared 30-day
resident cooldown; it does not add a public interpreter effect or saved prose. Resolving
the event spends the day through the same queued-action path as other deliberate events.
Autoresolve always takes the first available approach for these scenes instead of
applying the campaign's risk-style scoring to a deliberately chosen social meeting.

Voluntary ordinary-war peace options use `confirm:'war_end'`. The event UI retains the unresolved event while quoting the exact `FB.warPeaceTerms` transaction. Cancel/Escape restores its mounted controls without repeating preparation or firing; confirm revalidates the exact war and current option. Category automation must show these events; Resolve everything remains explicit authorization to automate them.

Refusing tribute and continuing a campaign is an ordinary decision, not a milestone
outcome. Outcome rendering tolerates touch boots without a desktop tooltip element.

Significant decisions keep their result toast alongside the Continue screen; delayed milestones also retain their ordinary news toast, including under autoresolve. Purchasing lawful freedom grants +20 Standing from each newly freed family member, including separately purchased relatives, once at actual release.

Outcome aftermaths state the result in one concise sentence for downfall, tournaments, grants, political negotiations, and commissioned works. Specific custom-handler prose replaces generic chance text when available; otherwise actual consequence chips in Details carry the result without repeating the chosen instruction. This changes presentation only.

Commons petition and outbreak prose keeps deadlines and material risk concise. Shared concession terms are grouped only for display in option disclosures; resolution and receipts retain every county impact.

Commons option disclosures use short, separate consequence chips for settlement, county scope, duration, modifier benefits/costs, and transfer persistence. The deferral uses four chips for grace, recovery, conditional loss, and disruption duration; zero upkeep and repeated narrative are omitted.

Negotiation uses the same concession chips in its success section. Suppression success has an uprising-ended chip; failure and endurance separate continued disruption, unchanged deadlines, and spread risk into three chips. Chance, payment, and support impacts retain their ordinary sections.

All event and outcome modal result chips stay inside the shared tooltip/compact disclosure. Standard decision outcomes, promotion results, and inline commons settlements use the same Details renderer; disclosures start collapsed and never apply effects again. Chronicle entries and receipt toasts retain their existing chip summaries.

The liege's demand for peace uses the dedicated `war_peace_demand` event, with
Comply and Refuse choices, rather than campaign-sheet buttons beside Withdraw.
Compliance ends only the demanded war, without withdrawal prestige cost; refusal
retains the war and permits enforcement. The event shows the calendar deadline.
Its context carries `warId`, `demandLiege`, and `demandDeadline`; the validator
rejects ended wars, answered or expired demands, and changed lieges. Pending
legacy demands queue once on the next campaign day. Campaign withdrawal remains
an independent action. No new event trigger or effect keys are introduced.

Receipt capture uses a conservative local path for numeric gold, prestige, piety, health, skills, Popular support, and log-only effects when no player journey is active. It retains household deltas while avoiding snapshots of every character, county development, modifier, and pact. Unknown keys, custom effects, and active journeys retain full snapshots so indirect consequences remain visible. Effect order and seeded randomness are unchanged.

Modifier receipts render separate short chips for the modifier, county, duration, paid upkeep, transfer persistence, and each effect. Resolved receipts retain exact numerical effects; previews retain their existing concealed-gain rules. Zero upkeep is omitted, while the complete prose formatter remains available for detailed explanations.

War outcome acknowledgements show recorded peace terms directly above Details. The same recorded terms appear in the archived war report; later household resource changes do not alter the amounts displayed.

## Revolt response quotes

The revolt module supplies live text parameters, named chances, affordability,
custom payment effects and impact previews for the existing uprising choices.
Manual and automated choices share the same resolver and recheck funds before
rolling. Gold/prestige charges precede conditional outcomes and apply even on
failure. No event catalog record is mutated to store a rendered quote.

News audience preferences control toast presentation only. Chronicle storage and
both Chronicle views preserve events independently of those preferences.

Scheduled games use exact edition, protagonist, track and round/incident contexts from js/tournaments.js. The two legacy instant invitations now have never triggers but keep their ids and option indices for queued saves. Scheduled custom handlers validate before effects and register preview/report adapters; war invalidates both queued records and retained modal copies. See tournaments.md and ../plans/tournaments-and-regional-games.md.

Optional system requirements

Events, their triggers, options and option requirements may name registered systems. Queuing and random selection reject disabled events before participant binding or chance evaluation. Previously queued disabled events fail the normal context-validity check. Disabled options are hidden and the shared resolution entry point refuses them for both manual and automated choices. Unknown tags are authoring errors, including tags on nested options. See docs/designs/systems.md.

Period membership

Profession effects check the target career's stamped era and live-year bounds before changing player.profession or professionBack. Permanent acquisition updates those fields only after setCareer succeeds, preserving the current career and civilian backup on rejection. Temporary campaign service checks the same period membership while retaining the civilian career for restoration.

Every core data/events_*.js file declares one FBDATA.eventPacks entry and assigns its appended events to that pack. The pack's eras list is explicit. Optional yearMin and yearMax are inclusive live-year bounds. An event may override each field independently; omitted fields inherit the pack, and an empty eras list deliberately disables an event. A standalone legacy mod event without pack or period fields remains shared for compatibility. Unknown packs, unknown or repeated eras, noninteger years and reversed effective windows are authoring errors. Runtime mods may add or replace eventPacks alongside events; validation checks the resulting windows before modifying data.

Membership is compiled once per campaign era at bookmark activation. The era remains the creation stamp as the calendar advances. The year pool refreshes on its first query in a new year, before any slot filtering, trigger chance or weighted draw. Restoring a save rebuilds both indexes for its stamped era and current year. FB.eventById remains a complete lookup for historical receipts and saved references; membership never removes a definition. Queuing, participant binding, context validation and option resolution independently reject out-of-period stories, including stale queued or retained choices, without effects or RNG.

Pack audit

Artifacts share all three eras, and each legend's own dates, faiths and places decide where it surfaces. Tournaments share all three eras, with late antique wording where it differs; the `tournaments` system still decides availability. Paths defaults to medieval court and religious-institution material; ordinary craft and trade work, ordinary soldier service, early monastic work, hunting, local disputes and a reviewed commercial charter petition explicitly share all three eras. The two caravan factor stories stay medieval because the specialty needs distant trade houses. Common, peasant, noble, parliament, world and war packs share ordinary life and political material, with medieval overrides for manorial customs and rent, scutage, Viking raids, skalds, papal petitions and great holy wars. Existing optional-system requirements continue to filter institutional content within those era memberships.

Agency, communities, council, intrigue, lifepaths, politics, settlements, travel and tutorial packs declare all three eras: their content concerns ruler relationships, demographic change, consultation, justice, ordinary careers, local work, journeys and onboarding. System-scoped council and other institution events still require their enabled system. Ordinary marriage-law petitions, grain theft, charter disputes, liege levies and debt recovery remain shared, so period filtering does not strand a baseline legal, plot or financial transaction waiting for its continuation. Both medieval eras remain in every original core event's membership, preserving 867 and 1066 selection order, weights, triggers and RNG behavior.

Technology impact for content_period_membership is none. Period membership describes authored historical availability, not a discovery. Existing event, career and activity technology requirements remain independent. tests/e2e/specs/era-content-gating.spec.js covers medieval eligibility and seed parity, 476 exclusions, field inheritance, live-year entry and expiry, real annual ticks, restore and stale-resolution rejection.


Africa's four regional household events are literal declarations in data/bookmark_476_africa.js, appended before the ordinary event packs load. Each has africa_476 pack membership and late_antique era membership; the pack's 476-600 window bounds selection. Vandal or Moorish community-share conditions constrain local selection, and civic or trading work constrains the occupational events. Relief, record copying, market mediation and cargo work use ordinary numeric effects and authored log fields; they introduce no trigger, custom handler or technology eligibility. Local goodwill uses popularOpinion, changing support in the event's county through the ordinary interpreter and appearing in the option preview and saved choice receipt. The static catalog extractor reads regional events and preserves authored option indexes.

Regional late antique dispatches

data/bookmark_476_dalmatia_east.js appends eight literal events to the ordinary event registry and declares the dalmatia_east_476 pack for late_antique, 476-649. The encyclical and Isaurian letters override yearMax to 477. The other events concern Dalmatian petitions and relief, eastern commission forms, Balkan service receipts, Danube dues and off-map Persian dispatches. They use existing household effects and skill chances, with no custom handler, new trigger, research prerequisite or territorial consequence. Live culture, faith, community and career gates select the household context; couriers and copied records make the place of origin distinct from the receiving county. They retain normal preview, receipt, save and localization behavior, including rejection of an expired retained choice before effects.

Gaul and Iberia regional events

data/bookmark_476_gaul_iberia.js appends the gaul_iberia_476 pack with late_antique membership and a 476-600 date window. Its eight ordinary-life events concern mixed-law records, civic accounts, bishop vacancies, Rhone grain relief, Iberian assessments, Frankish provisioning, Armorican arrivals and Rhine captive relief. Existing countyCulture, countyCommunityShare, coastal, religionGroup and careerRoles triggers read live communities and circumstances. Events spend or grant ordinary household resources; they do not force a conquest, migration, religious conversion or office appointment. The same period gate excludes stale options after the date window and all medieval starts. Period eligibility retains the existing content_period_membership technology decision of none.

Regional county selectors

trigger.countyIds and option require.countyIds accept a nonempty array of distinct known stable province ids. Malformed declarations fail the ordinary community event validator. FB.checkTrigger reads the live event context locationId, falling back to the player's current provinceId, so restore and changed location do not preserve stale regional eligibility. County membership combines with the existing period, community and household gates; it conveys no territorial power. The three Italian events explicitly select their owning region's counties. This is a selector schema extension, not a research-gated capability.

Additional eastern provincial events

The dalmatia_east_476 pack now has sixteen late_antique events. Its eight additional choices use existing countyIds, careerRoles, live community shares and household requirements for provincial registers, Sirmium's mixed court, lower-Danube supplies, Gothic office petitions, rival-host reports, Isaurian retainers, recalled command disputes and the reconciliation formula. Gothic petitions close after 483, meeting accounts after 479, Isaurian command letters after 488 and reconciliation copies use 482-488. Recalled letters do not require a deceased writer to be alive or enact a historical rebellion. Effects use ordinary resources, skills and opinion with the existing preview and durable receipt; they do not change public offices, territorial owners or community religion.

Wider spring-476 households

The outer_476 pack declares late_antique membership and years 476-649. Eight events in data/bookmark_476_outer.js cover British boundary and landing disputes, northern iron exchange and compensation, eastern congregational relief, frontier receipts, shared water-channel work and multilingual accounts. Explicit countyIds and live community/career requirements constrain local eligibility. Costs use goldMin and existing money tokens; outcomes reuse ordinary household skills, piety, prestige and county Popular support. No event creates a realm, converts a community or transfers land. Source grouping introduces no new trigger or effect key.

Estate release selectors

Registered estate-tenure system data owns the blocked career roles, release career and rank, and flight event id. The event registry resolves that id for queueing, context validation and once-only flight completion. Release quotes include the declared career, rank and event so a changed declaration cannot reuse an earlier review. The existing freedom-route enums, skills, family coverage and saved tenure records retain their meanings; this internal refactor adds no technology gate.


Data-defined chances

eventChances supplies ordered bounded arithmetic for ordinary named chances and explicit registered policies for algorithms that need canonical family, military or negotiation calculations. Previews and event resolution read the same declaration. Trait and role references resolve against effective data, and missing roles never materialize people. Imports reject unknown operations, missing referenced chances and invalid numeric ranges before mutation. Eighteen existing arithmetic formulas retain their original addition order, conditional overrides and final clamps. Registered policies are session-fixed trusted code. This is an authoring refactor with no new technology dependency or save field.

Lifecycle subscriptions

FBDATA.eventSubscriptions maps stable event ids to bounded lifecycle subscriptions. FB.validateEventLifecycle validates the effective candidate table without publishing it. FB.queueLifecycleEvents selects declared subscribers in event catalogue order and uses FB.queueEvent for canonical contexts and participant binding. The index is transient and invalidates with the event catalogue. Birth, education, adulthood, home raids, protection offers, justice requests and travel arrival expose named engine moments. Conditions, system/period availability and once/cooldown gates filter delivery; subscriptions never run effects or consume randomness. Event payloads and saved queue records retain their existing formats. See docs/MODDING.md for the supported hooks and condition fields.

Event pack membership must be explicit even for declarations inserted before a file's bulk pack assignment. The colonate crop, account and flight events belong to the peasant pack; their colonate system gate still determines availability. Period regressions distinguish the original shared packs from later additions limited to another era.

Social station queries

Friendship thresholds and lowborn participant selection ask the named social-station queries, preserving the current era and government interpretation. Numeric comparisons remain only in validated data boundaries recorded by the station source lint.

Native tenure selector references

Runtime validation of the native tenure catalogue recognizes date ids in the sealed source manifest while the live data root belongs to its accepted selected or complete publication. A deliberately withheld date remains a reference identity, not a selectable or initialized world. This exemption applies only to native bookmark selectors. Explicit catalogue validation and detached JSON candidates must resolve their own references; unknown dates and duplicate selectors still reject. Tenure formation, saved records and matching against the actual campaign remain unchanged.

## Presentation

### Go into town

Go into town retains its settlement list while showing the selected village,
town or city's activity choices in a generic history view. Back, Escape and
mobile browser Back restore the same list, scroll and settlement control.
Close cancels the whole outing and clears its provisional cooldown. Browsing
destinations spends no day and grants no tutorial credit; choosing an activity
commits one outing day and the exact event option. Existing choice labels and
consequence disclosures remain localized through the event data renderer.

### Station & home and freedom

For unlanded tier 0 players, `UI.showRankDetails` presents the household's active
customary tenure (`FB.tenureView`) within the **Station & home** modal. Every culture and
faith uses the same compact hierarchy: station, linked permanent home, current lord, and
one sentence explaining that customary service arrives through relevant events. The sheet
deliberately omits the internal tenure archetype, controller and steward, work description,
duty calendar, conditional burdens, customary-right ledger, and Old Custom cast. Those
details remain authoritative in saved state and appear only when a focus or event makes
them relevant to a player decision.

Rank & Realm exposes this sheet through the read-only **Review station & freedom** action.
The Freedom section shows the current household purchase price without its calculation,
plus purchase and petition/review controls. This is the only freedom Deed; neither
route has a separate launcher in the Deeds list. A disabled petition gets a short actionable reason rather
than a numeric Standing threshold. A current offer retains only its price, service, expiry,
acceptance blocker, or active-service completion date; current gold, affordability rows,
family-share arithmetic, issuer metadata, and tenure revision are omitted. The stable
containers are `data-serf-tenure`, `data-serf-freedom-routes`, and `data-serf-offer`;
Family landmarks retains `data-family-freedom`. Linked home and lord controls use normal
modal history, focus, Escape, and Back behavior. At 320 CSS pixels rows wrap and
coarse-pointer controls retain the shared 44-pixel minimum.

A fresh serf introduction points to station and freedom in Rank & Realm without replacing scenario prose or obeying the
optional hint toggle. First steps retains exactly its three universal requirements and adds only a
linked station-and-freedom note. After that track, a serf life gets one per-save tenure coachmark
before the optional **Desperate measures…** picker and family lessons; opening the sheet acknowledges it.
Visible first duties and favorable offers
teach their live saved terms, while Automation does not mark unseen teaching as seen. Every
scheduled-duty event uses the same description disclosure: desktop hover/focus and the compact
`?` control expose its terms, while the complete description wraps beside that control instead of
being height-clipped on mobile. Routine date
changes use a transient semantic signature and never announce a daily countdown.

The authority-review event uses the same generic modal, participant cards, realm card,
number-key choices, nested Back route, and Escape dismissal. It identifies the permanent
home, exact retained former/current local people and political authority, consolidated
causes, and one affected duty or right from saved semantic context. At 390 CSS pixels the cards and proposal text
wrap within the scroll sheet; no color-only meaning or new political roster is introduced.
Accepted amendments remain visible when their scheduled event next requires a decision;
**Station & home** does not duplicate the resulting duty ledger.

The same modal contains a concise **Freedom** section. It shows the direct price,
exact saved offer price/service/expiry and acceptance lock, or paid final-service
completion. Its stable selectors are
`data-freedom-routes`, `data-freedom-offer`, `data-freedom-offer-price`,
`data-freedom-offer-service`, `data-freedom-offer-expiry`, and
`data-freedom-service-progress`. The petition button opens a standard scrollable modal:
creating terms changes only the saved offer, Back returns to the explanation, and Close,
Escape, or Not now leaves terms unchanged. Native controls retain keyboard activation and
44-pixel touch height at a 390-CSS-pixel viewport.
Before creating an offer, eligible already-known stewards and priests appear in stable
role order as optional advocates with portraits. Each preview says only whether support
improves the terms. Terms and purchase screens show the exact price and commitment,
without family-share arithmetic or Standing calculations. The saved offer shows its
supporter's portrait and identity. Freedom acknowledgements use one concise release
sentence, actual consequences, and portraits; full messages remain in the Chronicle.

### Event participants

Events render every living bound participant named by their selected prose or explicit
card list exactly once. A compact participant strip keeps portrait, identity, story role,
and Standing visible; the standard character summary uses the shared desktop tooltip or
compact `?` disclosure. The strip itself is a native **Open character sheet** button.
The standard sheet's visible/browser Back returns to the still-open event, restores its
scroll position, and focuses the originating participant control. Participant ids remain
simulation context rather than separate browser-history state.

### Choice details

The Choice control retains only its label and authored flavor description; mechanical
consequence chips do not repeat beneath that text. On pointer/focus desktop the full
Guaranteed / If successful / If failed breakdown uses the shared accessible tooltip,
positioned beside the choice and clamped within the viewport, and there is no separate
Details button. Touch, tablet-width, and short layouts never depend on hover: a
question-mark control with an accessible Details label toggles that breakdown inline and
remains at least 44 pixels high. The event surface is an `aria-modal` dialog labelled by
its title and description, and expanded details remain inside the modal's scroll area.
Declarative resource-choice modals use the same presentation: the face keeps the choice
label and a plain immediate-cost or unavailable line, while authored explanation and the
full cost/effect breakdown live in the shared tooltip or touch disclosure rather than a
second row of visible consequence chips.

Authored showWhenTechLocked choices stay in their original order with an exact requirement. They are disabled for dependent households and act only as technology-detail links for free households. Autoresolve excludes them until the technology is complete.

### Freedom sheets

Freedom sheets align each portrait beside its name. Optional relatives use one checkbox,
portrait, and stacked name/price row. Blocked social access shows the missing station
inline and links an existing, reachable local intermediary with a portrait. No person
is generated by opening this guidance. Read-only event Details controls remain usable
during the brief input guard; committing and acknowledging choices stay guarded.

Outcome sheets do not suppress or remove result toasts. Freedom uses one sentence describing the new station and opportunities; exact consequences remain in the Details disclosure.
