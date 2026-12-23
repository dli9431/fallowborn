# Piety, intrigue & diplomacy

Successful shared captivity records a turning point in the captive's tracked
life history. Failed or repeated capture attempts add nothing. This presentation
does not change custody, ransom, character retention or technology requirements.

## Baronial county claims

Landed barons may use the existing Fabricate a County Claim plot against a county
containing their barony. Counts and higher rulers retain bordering foreign targets.
Personal/appointed baron titles without a settlement do not qualify. Stored claims
remain valid within a liege's realm and survive temporary lack of a foreign-war
target; this is essential for challenging the home count. Existing plot progress,
chance, failure consequences and claim consumption remain in force.

A superior authorizes a named county challenge when the petitioner has a claim and
65 Standing. Otherwise the superior defends the incumbent; refusal and unauthorized
rebellion remain distinct choices. Unclaimed challenges reuse aggression penalties.
County recognition is a separate recovery petition, charging ordinary investiture
resources only on acceptance; refusal preserves control and surviving rival claims.
These expansions use the none county_challenges/county_recognition tech reviews.

Successful courier arrivals share one ruler-cooldown cleanup per synchronous daily
batch. Each gift still records its recipient's current ruler generation and turn.
Direct gifts retain full cleanup; replacing the cooldown table forces fresh cleanup.
Courier news similarly refreshes the dynasty head once per batch, with the exact
archive passed through the internal `preparedChronicle` news option. Each receipt
still receives audience classification, archival packing, log, outcome and toast
handling in order. Replacing the archive forces a fresh head snapshot. Batch data
is transient and cleared in `finally`, including errors.

Cash gifts, explicit ally subsidies, succession gifts and ransom payments involving
reigning rulers now debit and credit their treasury counterparties. Courier cash
is prepaid and credited only on valid arrival. Saved ransom demands retain their
amount even when the paying ruler becomes insolvent; release consumes the demand.
Ordinary household payments retain their existing accounting. See the Stage 4
payment audit in `../plans/archive/ai-treasury.md` for scope and saved-payment rules.

## Targeted claims and alliances

Plots may carry a selected target in `player.plot.context`. The landed
`fabricate_claim` plot selects a baron's own county or a count-and-above bordering foreign county not already
covered by a de jure right and stores `{pid}` through discovery and resolution. It needs
14 plot power; its chance is
`clamp(0.30 + intrigue*0.03 + learning*0.01 + prestige/1000, 0.10, 0.90)`.
Success creates the player's single persistent fabricated claim. Failure creates none
and costs 5 prestige. The claim follows the county through ownership changes, survives
succession and failed wars, can be abandoned, and is consumed only when its county is
successfully conquered.

Defensive alliances complement pacts but do not replace them. AI crowns may form rare
same-faith-group neighbor alliances; independent player kings and emperors may offer an
adjacent sovereign king or emperor an alliance at Standing 60+, spending 25 gold and
using the envoy chance plus any qualifying family-marriage bonus (capped at 90%). A successful neighboring sovereign royal marriage is
the other player route. Each realm may have one ally, partners cannot attack one
another, and a compact ends when either stamped ruler generation changes.

**Piety, intrigue, and diplomacy are active systems.** Piety is spent on blessings (the
`seek_blessing` event sets `blessed_crops`/`blessed_war`/`blessed_union` flags the engine
reads and consumes, sells an anointing against sickness, and offers three pure-effect
spends — the clergy's good word with your lord (`opinionLiege`), masses for the family
dead (prestige and popular opinion), and a blessing upon your house (spouse Standing)).
The `give_alms` deed closes the loop, turning gold into piety (with a little popular
opinion) so the temple's services stay within reach.

The `convert_faith` deed is the largest discretionary piety spend: adopting another
faith costs piety scaled by scope (self, household, realm) and by the relation-graph
distance to the target, while `adopt_culture` spends prestige the same way. Both carry
heavy Standing, popular-opinion, unrest, and (leaving the Papal fold) excommunication
penalties. See [conversion.md](conversion.md).

**Piety also backs household religious standing.** The player resource is the house's pool
of reputation and support, so it gates the advancement of the player, a spouse, or a
dependent child; the candidate's age, Learning, and years in the vocation remain personal.
Gold pays for alms, journeys, study, or an optional cathedral endowment, while piety is
normally a threshold rather than a spent currency. Lay and vocation standings are both
retained and displayed, but `FB.livelihoodPiety` uses only the higher seasonal yield. A
Cardinal's office replaces both; non-player clerical careers retain their underlying career
contribution as well. See [characters.md](characters.md) for the Catholic and Muslim paths.

Catholic Abbot and Bishop are appointments rather than purchased ladder steps. Abbatial
election weighs Learning and long lay standing. Episcopal appointment requires age 30,
fourteen vocational years, Learning 12, 160 piety, 80 prestige, celibate availability, and
standing as an Abbot or Archpriest. The realm's investiture policy determines the appointing
authority and modifies support; Standing with the Pope contributes under canonical or concordat
settlements. A cathedral endowment raises the chance without buying certainty. A Bishop's
see adds seasonal temporalities and a 120-person household retinue, plus diocesan visitation,
ecclesiastical judgment, a synod, and an extraordinary tithe. Those church powers coexist
with homage, Estates, construction, feasts, and liege military service, but replace generic
baron court, tax squeeze, monopoly, title-petition, private-war, and independence actions.

A Catholic ruler who confirms a sacrilegious war against the active Papacy forfeits all
current piety and creates a recognized ground for excommunication. Papal sentences are
personal and tied to the issuing obedience. Recognizing realms apply the Standing,
realm-strength, marriage, pact, and great-holy-war penalties; death clears the sentence.
Absolution requires peace, a rank-scaled offering, piety, and remedy or penance for the
saved cause. Investiture policy likewise belongs to each independent Catholic sovereign:
lay, canonical, and post-1122 concordat choices trade tax and strength against seasonal
piety. Authority gates formal demands, arbitrary sanctions, councils, and Catholic great
holy wars. A campaign-founded branch without an explicitly retained Catholic office has
no Papal obedience and cannot seek Papal absolution, even when it remains `in_fold` with
Latin Christianity. See [papacy.md](papacy.md).

Intrigue runs on plots: `FBDATA.plots` (map_data.js) + the Scheming
focus accrue power with discovery risk, then a resolution event fires (`plot` named
chance — for plots with a personal victim it adds the target's `opinion/500` to success;
options end with `{custom:'plot_end'}`). The Scheming focus is the repeatable source of
Intrigue growth; the repeatable Locked Chest payout does not also train the skill that
speeds and strengthens its next attempt. Diplomacy has envoys buying
non-aggression pacts (`state.pacts`, honored by the AI and by `FB.warTargets`),
oath-brotherhood, and quarrel mediation — one ending for the **interactive rivalries** a
slighted character can declare after real hostile contact, whose visible feud heat escalates
toward claims and knives or is bought off by compensation, a witnessed oath, common cause,
or a duel (see [events.md](events.md) and [characters.md](characters.md)). An independent count or duke also has two points
of **political attention**, a king three, and an emperor four. Each point can maintain an
Improve or Provoke direction toward one adjacent sovereign court. The direction persists
in `player.foreignPolicy` and changes Standing with that realm’s ruler at every
season boundary; Diplomacy increases the seasonal amount. War suspends a direction until
peace, while a pact leaves it active because the pact—not Standing—is the hard guarantee
against attack.

The first political-content tranche raises the core catalog from seven to twelve plots.
The five targeted additions use existing state rather than a parallel intrigue model:

- `feudal_obligation` targets the current liege’s exact `obl` record. Evidence gives the
  next redress vote a bounded bonus; immediate relief moves the ordinary aid one step and
  costs coin, prestige, and Standing.
- `guild_monopoly` targets one instance-stamped `contractId`. It may end that exact charter
  through the monopoly invalidation API, preserve it for compensation, or defend it for
  guild support at a Popular support cost.
- `council_counter` targets one seated, cold-Standing schemer. Exposure, leniency, and a
  manufactured charge all resolve through existing seats, Standing, and authority.
- `diplomatic_correspondence` targets one living sovereign court already reachable through
  adjacency, a direction, a pact, or an alliance. Its choices move Standing, may extend a
  live pact, or reinforce Provoke without declaring war.
- `rival_claimant` requires the real active rival and a real claim, office, Council, ruling,
  or royal connection. It never manufactures a replacement rival.

Every targeted plot copies only stable semantic ids and narrowly scoped validity stamps
into `player.plot.context`. The target is revalidated while weaving and again by
authoritative outcomes. Death, realm extinction, contract replacement, lost office, or
institutional change ends the plot rather than retargeting. Discovery now offers a
tailored abandonment consequence, paid containment that loses power and raises later
discovery risk, or an early lower-odds attempt. Its modal repeats the exact target label
and available identity card. The player still has one plot and one Scheming focus; there
is no intrigue currency or agent roster.

Diplomatic slot-day stories use reusable context selectors for Improve, Provoke, active
pacts, and active alliances. Twelve stories cover arbitration, safe conduct, concrete
compact offers, insults, tolls, deniable riders, bounded pact/alliance requests, renewal,
domestic concessions, and counterpart succession. Their ordinary effects expose gold,
prestige, piety, Popular support, and skill tradeoffs; `standingRealm` changes only the
player-relative score for the selected `realmId`. They never create pairwise AI opinion.

Counterpart succession queues an occasional first-embassy or compact-review story only
when the player is a related sovereign neighbor. The queued context stamps the exact new
`rulerGeneration`; a further succession invalidates it. A predecessor’s Standing still
disappears; a materialized heir may retain only Standing already earned with that exact
person. Alliances still expire through their generation stamps, and state-level pacts
still follow their saved expiry. Prose cannot inherit or revive any of them.

Foreign Standing uses the existing player-relative `player.liegeOps` backing store and the
canonical typed `FB.standingOf` / `FB.adjustStanding` facade. The historical
`FB.realmOpinionOf` / `FB.adjustRealmOpinion` names remain compatibility adapters; this
is not a realm-to-realm matrix. Standing shifts
envoy success and multiplies the annual chance that an adjacent AI realm attacks the
player, but never forbids war. All predecessor Standing and political directions clear on
protagonist succession; state-level pacts do not.

An ordinary player war caps Standing with the enemy ruler at −60 (Hostile) when
hostilities begin. This applies to offensive and defensive wars, including rebellion and
defection, through the canonical typed Standing facade. It is a one-time declaration
consequence rather than continuing decay, and peace does not erase the grievance.

**The realm interaction card is the diplomatic counterpart surface.**
`FB.foreignPolicyTargetStatus`, `FB.envoyStatus`, and
`FB.allianceOfferStatus` expose the owning mechanics' capacity, adjacency,
rank, resource, Standing, pact, alliance, and war gates together with exact
costs and odds. `FB.realmWarCauses` narrows the existing lawful-cause list to
one realm without creating a second war system. Its read-only path projects
the saved religious-head assignment, including an old save's bookmark default,
without repairing that office while a card renders. The UI shows these
projections in stable order and
routes to the existing policy, envoy/alliance, and war pickers; those paths
remain the only mutation and confirmation authorities.

Personal attention and foreign-policy capacity remain separate commitments.
Cultivating a ruler uses the ordinary character visit and personal-attention
mechanics, while Improve/Provoke consumes political attention and advances only
at season boundaries. Pacts, alliances, rivalry, courtship, and feudal
obligations remain distinct state even though every relevant sheet displays
the same typed Standing value.

Finance uses the same economic core across faiths. The UI selects complete culturally
appropriate partnership phrases (including qirad and commenda) without a blanket
allowed/forbidden interest rule. Relationship loans remain event territory; the always
available Finance deed offers explicit pledge, merchant, and revenue contracts instead.

Related: [events.md](events.md) for named chances, [war.md](war.md) for what pacts block,
and [finance.md](finance.md) for contract forms.

## Expanded hostile intrigue

Hostile setup remains one `player.plot` and the Scheming focus, but now selects an exact
target, one authored method, and an optional same-sovereign accomplice. Assassination,
abduction, blackmail, fabricated charges, and sabotage use the shared preview and seeded
resolution APIs in `js/intrigue.js`; ordinary plots keep their event definitions and old
math. Personal victims may be any living named non-self character in the actor's
sovereign realm. Cross-border action is limited to the existing rebel sponsorship and
sabotage of an immediately adjacent foreign border county.

Scheme-specific method names inherit one of three shared profiles: careful is slower but
adds 10 success points and removes four annual exposure points; bought access begins at
`5 + 5 * target station`, then multiplies by `balance.rankAccessCashCostMult` for every
target station beyond the actor's ordinary one-rank reach. It runs at 1.2 speed and adds
five success points; forceful runs
at 1.5 speed, loses five success points, adds ten exposure points, and lets Martial join
Intrigue in progress. The review sheet shows the resulting exact odds, duration, cost,
and exposure before confirmation.

Assassination uses the authoritative character-death and succession paths. Abduction
creates one durable captive per abductor. Blackmail creates the actor's one exact
two-year leverage record. Fabricated charges remove the stamped office, Council seat,
claim/restoration right, or landed foothold where it still exists, otherwise they lower
the target at the direct liege's court. Sabotage applies `covert_sabotage` for 720 days.
No outcome retargets when a person dies, moves courts, loses office, or succeeds to a
different generation.

Evidence, not a flat failure penalty, controls consequences. Suspicion damages
Standing; testimony, material proof, or red-handed evidence records a case before
the competent ruler. Evidence never captures the organizer automatically. Player
and AI barons and higher rulers must obtain physical custody before imposing a
sentence. The wronged ruler controls their own case; arbitrary or excessive
punishment incurs county-support penalties. Judicial prisoners and cases pass
to the lawful successor. See [ruler justice](justice.md) for jurisdiction, the
severity ladder, regional sentences, prisoner expiry, and player response events.
Legacy hearings no longer execute, depose, fine, or imprison uncaptured people.
Their validity/payment queries do not convert saved records. Restore converts
them using the saved authority and explicit original victim; it never selects
a replacement court from a changed residence. Public player and AI exposure
both delegate to canonical justice, whose pending responses recheck reviewed
policy and authority before effects or choice receipts. The faith-only legacy
sentence projection is not used by the shipped public hearing path.

The regional presentation follows the historical institutions the ladder abstracts:
[the National Archives on treason](https://www.nationalarchives.gov.uk/whats-on/exhibitions/treason-people-power-plot/)
and [medieval outlawry](https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/outlaws-outlawry-medieval-early-modern-england/),
[the British Museum on penance after Becket's murder](https://www.britishmuseum.org/blog/who-killed-thomas-becket),
[Harvard on Byzantine political blinding](https://dash.harvard.edu/entities/publication/31093e1f-6c00-409c-928f-b15083378cf6),
and [Cambridge on qisas and diya](https://assets.cambridge.org/97805217/92264/excerpt/9780521792264_excerpt.htm).
They inform names and sentencing forms; the bounded severity ladder remains the shared
game mechanic.

AI rulers receive the same odds and outcomes through a bounded seasonal pool of six records
by default. Annual agency starts no more than two by default, no more than one
player-facing, with one scheme per
actor, no duplicate lethal/abduction target, and a four-year actor cooldown. A murder or
abduction attempt against the protagonist or managed household always pauses at a clue
event before final resolution. Investigation, paid security, and a counter-trap can
identify, weaken, or cancel it; ignoring it preserves the lethal possibility.

The annual pass sorts the living by sovereign realm once and searches only the plotter's
own realm for targets and accomplices, checking each person live as before. Recording a
new scheme moves nobody. A leaked attempt brings a sentence, so the pass sorts again after
it; any later step of the pass that can kill, exile, move or enthrone somebody, or change
who owns a county, must do the same. The player's lists always look at everybody.

The shared hostile limits, cooldown, leverage duration, ransom ladder, and named method
profiles live in `FBDATA.intrigue`. Runtime mods merge the scalar fields and merge
profiles by id only after validating their bounded types and every hostile method's
profile reference. No sequencing moved into data: yearly candidate ordering, target
validation, preview math, resolution, repair, and all RNG calls remain in
`js/intrigue.js`, and no saved field was added. The configured pool limits are the
limits themselves; the numbers of the preview math and the seasonal AI pass are data
groups described under Court life as data below.

## Court life as data

`FBDATA.intrigue.schemeOdds` holds the base chance, Intrigue weights, Standing divisor,
accomplice bonus, success clamp, progress formula, same-residence multiplier, exposure
base and clamp, compelled exposure and paid-accomplice cost that `FB.intriguePreview`
reads for both the player and AI schemes. `aiAccompliceChance` (0.40) is the chance an AI
scheme seeks an accomplice; `aiSeasonProgressDays` (90) is the daily progress an AI
scheme gains each season; `captiveEscape` is the seasonal escape roll of a secret
captive (0.08 plus 0.01 per captive Intrigue less 0.005 per captor Intrigue, between
0.03 and 0.25); `sacredOffense` is the 20 piety loss and severity-3 excommunication
under a papal faith for an offense against clergy. The AI pool limits `maxAiSchemes`,
`aiStartsPerYear` and `aiPlayerFacingPerYear` (6, 2 and 1) are the only limits;
mods may set them up to 24, 12 and 12. `FB.intrigueConstantFaults` checks the groups and
`js/mods.js` merges them field by field. Fields and bounds: docs/MODDING.md (Court life
as data).

Every `FBDATA.plots` row with `hostile:true` is a hostile plot; no engine list of plot
ids remains. The row declares its outcome, its hearing severity for a failed and a
successful attempt, whether it is violent or warns the protagonist, its target limits,
its AI weight and its eligibility. The labelled region of js/intrigue.js reads them
(`FB.intriguePlotKind`, `FB.intriguePlotEligible`, `FB.intrigueAiPlotRanking`) and the
region of js/justice.js reads the same row for offense kinds and severities, so a
hearing and a court never disagree.

Outcome kinds are engine rules the row selects and parameterizes: `death` (kinslayer as
before), `captive` (a secret captivity under the captor court's captivity profile, see
Captivity profiles in docs/designs/descent.md: a profile other than the default is kept
on the captive and its own ransom price replaces the intrigue ransom), `leverage`,
`foothold` (strikes one of the declared foothold kinds, with liege favor and Standing
fallbacks), `countyModifier`, `opinion`, `trait` (for example blinding), `exile` (the
justice exile record, out of the sovereign realm's counties for five years), `deposition`
(the realm passes to its heir as at an abdication; never the protagonist's realm) and
`disgrace` (prestige, and liege favor for a vassal ruler as the measure of legitimacy).
Foothold kinds (`restoration`, `office`, `council`, `landed`, `claim`) are the ordered
list `FBDATA.intrigue.footholdKinds`; each id is an engine rule. Hearing severity is the
row's severity plus the existing raise for a ruler, clergy or heir target, at most 4;
justice records the plot id as the offense kind with the row's severity at most 3. A
proven successful death marks a murderer and a captive outcome an abductor. The one
lethal or abduction AI scheme per target is `targetLimits.onePerTarget`.

Eligibility (eras, years, cultures and faiths with their lineages, the plotting sovereign
realm's government form, systems) gates the target lists, the player's start and AI
choice; a plot under way runs on. AI plot choice lives in the labelled region of
js/agency.js (`FB.aiPlotOrder`): an intrigue decision policy's `schemeOrder` stands alone,
otherwise the ruler's trait order comes first and the remaining plots follow by
`ai.weight`, ties in table order, weight 0 never chosen. The order is a deterministic
ranking with no random draw, so the seeded stream of a campaign is unchanged; a row
without a weight, severity or flag takes the value its outcome kind had before rows
declared it, so older mod rows behave as before.

The five default rows reproduce the former outcomes, hearing severities, offense
severities, sentences, conduct and AI choice exactly. Regional plot tables join
`FBDATA.plots` after `data/intrigue.js` with matching household court events in
`data/events_intrigue.js`: `data/plots_west.js` adds six Western period plots
(`forced_tonsure`, `palace_coup`, `suitors_raid`, `hall_burning`, `court_poisoning` and
`treason_framing`, including Langobard courts in the last three and `suitors_raid`),
`data/plots_east.js` adds six Eastern period plots (`byzantine_tonsure`,
`palace_guard_coup`, `byzantine_blinding`, `circus_incitement`, `steppe_feast_murder`
and `boyar_conspiracy`), and `data/plots_south.js` adds five Southern period plots
(`court_poison`, `guard_coup`, `household_succession`, `fidai_strike` and
`heresy_denunciation`, with `court_poison` and `fidai_strike` also registered in Islamic
law blood-money and retaliation lists). Technology impact is none (`plot_kinds`): a plot
is people, money and opportunity at a court, and its own eligibility places it in time
and culture.

Raid eligibility is likewise one validated configuration record rather than duplicated
culture and faith literals. `FBDATA.raidingTraditions` owns ordered culture, exact-faith,
and root-faith-group lists; `FB.hasRaidingTradition` is the shared player/AI tradition
reader. A player expedition additionally requires an adult landed ruler and reads that
protagonist's personal culture and faith rather than inheriting the sovereign realm's
tradition. AI sovereigns continue to read their own realm identity.
Range, technology extensions, spoils, cooldowns, AI cadence, and raid resolution remain
engine behavior. This configuration exposure changes no baseline capability, so it does
not add a technology-impact ledger entry.

## Family ties in defensive-alliance negotiations

`FB.dynasticAllianceTieSnapshot(state, realmId)` derives living ordinary marriages
between close family of the current protagonist and the current foreign ruler.
Close family includes self, parents, grandparents, full/half siblings, children, and
grandchildren, regardless of residence. Betrothals, dead spouses, ended marriages,
and exceptional sibling unions do not qualify. Multiple marriages do not stack.
Succession recalculates the relationship to each current ruler; an unrelated
replacement house inherits no bonus. Existing saves need no migration.

`balance.dynasticAllianceBonus` defaults to 0.15. `FB.allianceOfferStatus` exposes
the tie, base envoy chance, bonus, and final chance capped at 90%; every alliance
preview and the actual offer use that final chance. Peace-pact odds are unchanged.
Sovereign/rank, adjacency, Standing, cost, war, and one-ally restrictions remain
authoritative. Losing a marriage removes only the negotiation bonus, not an already
negotiated alliance, whose existing expiry rules continue.

Network / Realm's **Alliances & pacts...** centralizes neighboring sovereigns and
current commitments, including blocked offers, costs, Standing, odds, estimated
defensive aid, and family ties. Envoy entry points use the same list. Each court
links to its marriage candidates. Technology review `dynastic_alliance_negotiation`
is `none`: family-based diplomacy has no credible research dependency.

The bishop appointment sheet stacks merit, endowment, and Back controls at full width with consistent spacing; cost and success chance remain in each petition label.

Submitting a bishop petition closes the management modal history and shows a success or refusal receipt. Acknowledgement spends the day and returns to the game without reopening Work; cancelling before submission retains the normal Back route.

Successful Cardinal promotion closes the Bishopric/management history before opening its result; acknowledgement returns to the game. Refused Cardinal petitions also close the Bishopric and show a Petition refused result with the two-year cooldown. The refusal omits the money chip because the petition button already states the fee; the fee is charged only once. Continue returns to the game; reopening the Bishopric shows the disabled petition.

A refused bishop petition uses only the standard news outcome, titled Appointment refused, with its candidate portrait and any paid endowment in the receipt. It does not precede that outcome with a separate religious-office result.

Promotion result resource chips use the shared Details tooltip on desktop and compact tap disclosure. The result title, identity, and benefit summary remain visible; previously omitted petition/examination fee chips remain omitted.

### Forced provisions

The player may enable **Force supplies without payment** in army automation.
It defaults off and persists with automation preferences. While enabled, player
hosts requisition real food in their current county, including friendly and neutral
land, instead of paying; debt and disabled purchases do not block seizure. There
are no remote seizures. Reserve, loading, stock and enemy-fort limits still apply.
Every actual seizure uses existing requisition support loss and market disruption.
The county's direct holder (not its sovereign) also loses player-relative Standing:
the first seizure lowers it to at most -25, and subsequent seizures subtract the
same amount as county support loss. Player-held counties have no self-opinion loss.
Empty or blocked withdrawals cause no penalties. Hostile Standing does not itself
declare war. Ordinary AI purchases and enemy requisition remain unchanged.
Technology impact `forced_army_provisions` is **none**: coercive emergency food
collection needs no research; paid provisioning remains the ordinary alternative.

## Endowed abbeys

[Abbeys and noble women's communities](abbeys.md) extend the Catholic monastic
route with real institutional finances, guests, elections and privilege petitions.
Religious service and mature noble stewardship are alternative qualifications.
Donations do not purchase office. The Abbeys deed, Work and Self share one
management surface. Royal protection and papal exemption improve the institution
without ordination, a secular county grant or an independent realm. Private-war,
independence and generic baron-government shortcuts use the shared church-only
office guard. Territorial secular titles may still coexist with an abbacy.

800 court agreements

The gifts_800 and recognition_800 data instances negotiate Frankish-Abbasid funded gifts and eastern recognition of an existing western imperial title. Original ruler identity, independent courts, capital control, current coastal ownership, peace and resources govern eligibility. Saved quotes recheck the negotiating generations and money before applying. Gift transfers and two-year realm-pair truces use shared treasury and war state; they create no defensive alliance. Imperial recognition uses the existing authority recognition ledger and its issuer-succession rules. A concluded story never repeats a payment or creates replacement recognition on restore. Technology impact period_800_diplomatic_agreements is none because ordinary court gifts, peace and title recognition need no research. The date windows and money values are gameplay abstractions; see carolingian-800.md and ../research/800-bookmark.md.

Faith office and tradition selection

Absolution and religious head claims use the current faith's effective head office, registered succession strategy and balance references. Papal sanctions and remedies remain scoped to the recognized office's obedience; other offices may author flat-price absolution. Intrigue sentence forms read legalTradition while preserving existing cultural precedence. Character-held heads participate in clergy-policy Standing changes as characters, without requiring a temporal realm.


Declared trait mechanics

The traitMechanics catalogue supplies the supported literacy, prayer, social, intrigue, justice, religious and AI-policy effects documented in docs/MODDING.md. Consumers read the same effective rules for player previews and AI actors, with no historical trait-id branches. Existing numerical defaults and prerequisite checks are retained. Grouped alternative motives use their maximum contribution; independent yield/support channels use their documented sums. Legacy saved-trait migration and trait-award identities remain separate compatibility concerns. This conversion introduces no technology dependency, saved ledger or additional RNG draw.

Papal and religious authoring

papacyRules declares tactic kinds and costs, cardinal-order allocation and shortlist roles, investiture kinds and institution gates, and default selections. UI and AI resolve those same effective records. religiousOfficeRanks maps each vocation's contested office and candidate ranks without assuming a particular faith path or rank index. Appointments still use canonical office transactions; automatic religious advancement cannot buy a contested office.
AI intrigue, alliance/cultivation and court preference consumers now use the typed AI decision policies documented in docs/designs/ai-decisions.md. Scheme target eligibility, legal consequences, consent, real payments and bounded workload ceilings retain their existing owners. Existing agencyRules and traitMechanics are reused rather than replaced by a second planner. No new technology-gated activity is introduced.

## Presentation

The Foreign Policy deed opens a keyboard-focusable neighboring-court list and then
Improve/Neutral/Provoke controls; both use the standard keyboard-focusable, mobile
bottom-sheet modal. Foreign province panels link their sovereign to the ruler sheet, and
both views show Standing and the current direction.

Alliances & pacts shows one card per court with ruler, counties, army, Standing and a
marriage-candidates button. When the player's own rank rules out a pact or an alliance
(`playerRank` on `FB.envoyStatus` and `FB.allianceOfferStatus`), the sheet says so once
at the top and leaves those buttons out. A refusal that belongs to one court stays on
that court's button. Active pacts, the current ally and family marriages stay visible.

Semantic plot targets use the same identity-card convention. Realm targets show arms,
ruler, Standing, pact/alliance status, and current foreign-policy direction; character
targets show a portrait and role context. The picker submits the full canonical target
context rather than a display label or list index, so a saved plot continues to point at
the same realm, character, institution, or contract after reload.
The discovery modal repeats that target label and reuses the same character or realm card
when one exists, making the endangered relationship explicit before the player abandons,
contains, or rushes the scheme.

Every living AI ruler sheet exposes **Cultivate relationship…** and **Offer a gift…**.
Cultivation materializes that ruler only when chosen and opens the ordinary capital-visit
review; once materialized, the ruler identity card and **Open full character sheet**
action expose applicable friendship, rivalry, courtship, marriage, and spouse actions.
The unified ruler-character sheet suppresses the ordinary character travel duplicate and
shows the ruler-specific cultivation route exactly once.
Both sheets route gifts back through the
ruler picker, so its cash choice uses the rank price, exact armory influence,
Standing, and the ruler-generation cooldown rather than the ordinary five-gold path.
Foreign-sovereign choices preview courier time and later show outbound/return ETA. The
Royal Council opens this same picker for seated vassals. Its Back/Close behavior uses
generic-modal history, and all choices are native buttons, retaining number-key selection,
Tab/Enter/Space, and mobile bottom-sheet navigation.

**Hostile intrigue remains in Deeds.** Begin a Plot opens the ordinary plot list; a
hostile choice then uses exact target, method, optional accomplice, and review sheets.
The target sheet groups named people by rulers/officeholders, household, and other realm
residents, groups sabotage counties by own realm/foreign border, and supplies a live
search over names, station, county, and realm. Every named target and accomplice keeps an
identity card. Method and review sheets disclose exact success, estimated duration,
up-front cost, annual exposure, acceptance, and refusal-leak chances before mutation.

The Ongoing Commitments card and Intrigue Affairs deed expose the active scheme, exact
target/method progress, captive, player captivity, and leverage actions without adding a
tab. Eligible character sheets add **Plot against…**, including kin, spouses, and minors;
the route still applies the authoritative target gates. All sheets use generic-modal
focus, keyboard action ordering, nested history Back, minimum touch targets, and mobile
bottom-sheet behavior. UI strings use `FB.T` or localized data fields, while saved
contexts keep ids and numbers only.

**Alliances & pacts...** under Network / Realm is also the envoy overview. It lists
neighboring sovereigns and active commitments, with exact blocked reasons and links
to each court's marriage search. Marriage cards distinguish designated succession,
future negotiation benefits, and the existing personal royal-marriage alliance rule.
New display text routes through `FB.T`; catalogs remain integration-owned.

Qualification success disclosures retain prestige and other non-money rewards but omit the examination fee chip; the examination action already quotes the payment.
