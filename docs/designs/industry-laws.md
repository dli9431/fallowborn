# Targeted operating laws

The `owned_enterprise_law` event reader uses the canonical operation projection
for current household enterprises. Exemption and transition coverage retain an
applying law; repeal, expiry and loss of jurisdiction remove it. The
`industry_laws` observation tag gates this read before evaluation. The native
1204–1215 stall notice is a costless acknowledgement that changes no permission.
See events.md for shared validation, selection caching and the none technology
decision; the underlying law and enterprise technology gates retain their owners.

Ordinary household enterprises can be subject to optional, council-approved or ruler-granted
local operating terms.
No campaign starts with an enacted law. In the 1204 London setting, a qualified
local council member can open **Propose a council motion**, review London stall
permissions, and submit the ordinary seeded annual council vote. The same sheet
offers repeal of retained laws. Browsing and cancellation spend nothing. A
submitted vote uses the existing annual session and one deed day, whether it
passes or fails. It never takes property or charges an operating fee.

The London declaration is a game-scale reconstruction of differentiated trading
privileges. John's charter of 17 June 1199 confirmed London citizens' toll
exemptions; his April 1200 instructions allowed foreign merchants to trade while
paying customary dues. These are discussed with primary references by the
[Magna Carta Project, clause 41](https://magnacarta.cmp.uea.ac.uk/read/magna_carta_1215/Clause_41?com=!all).
The simulation uses household residence as an explicit, visible proxy for civic
privilege. Residence was not historically equivalent to citizenship. The fee of
2 per 90 days, thirty-day transition, annual duration and council approval are
simulation choices, not a transcription of a London licensing ordinance. The
existing county controller's public treasury represents the recipient; the game
does not create a separate municipal treasury or a historical sheriff.

## Contract and transactions

### Paid ruler grants

**Grant a guild monopoly → Guild monopoly terms** and **Petition for a guild
monopoly → Guild monopoly terms** offer optional paid terms in 1204 London.
The ruler chooses an exclusive craft-guild workshop right (18 once) or membership
or a non-member license (12 once, then 3 per 90 days from each non-member
operator). Both last 360 days and give existing workshops thirty days to comply.
Guild members operate freely; the grantor may explicitly exempt named existing
workshop UIDs for the whole term. Existing residence and earned-office exemption
criteria also work in imported grants. These are distinct from the retained
financial-only charter path and add no tax or enterprise-profit multiplier.

The selected guildmaster must already exist, live locally and have sufficient
personal funds. A player representative pays from household money to another
realm or a genuinely separate public account; payment into the same purse is
unavailable. Another
representative pays from their existing character wealth. The county ruler's
actual public treasury (or its ordinary unified dynastic purse) receives the
consideration once. The game neither creates
a guild treasury nor projects future business revenue to fund the payment. A
guildmaster petition needs 60 guild standing, 40 Standing with the actual ruling
realm and an unused annual petition. Meeting those declared terms supplies the
grantor's deterministic assent; there is no additional persuasion roll or waived
consideration. A landed petitioner addresses only their direct liege, and that
liege must directly control the declared county. A landless petitioner addresses
the actual county ruler, rather than an unrelated local role character.

The existing Guild Charters gate applies to new grants. The technology review
`enforceable_guild_grants` is **hard** with `guild_charters`; ordinary enterprise
ownership, careers and council operating-law proposals remain available as the
ungated fallback. Existing grants and their enforcement, petitions and revocation
do not acquire another technology gate.

`FB.industryLaws.quoteGrant(state, definitionId, slot, sponsorId, exemptUids)` is
pure; `commitGrant` rechecks the complete review before a transfer or UID change.
`FB.issueGuildMonopoly` and `FB.receiveGuildMonopoly` accept these reviews as the
two existing economic entry adapters. The canonical law has issuer kind
`ruler_grant`, its actual original ruler/realm/county and the normal original
public payee. Its `grant` receipt retains sponsor, actual amount, slot, named
business exemptions and `contractId`. The monopoly slot's `lawId` points to that
law; both share `guild_monopoly:law:<law.id>`. Terms live only in the existing
law record. Council and Estates voting are unchanged and cannot enact these
grant-only definitions. Stale authority, funds, generations, content, property or
membership reject without money, RNG, receipts or identities changing.

Institution repair keeps linked grants in this operating-law ledger rather than
creating a financial charter's legacy `term_only` privilege mirror. Network
opens the law's own review and revocation policy. Unlinked financial charters
retain their existing privilege provenance and effects.

The institution survives grantor death, ruler succession and the representative's
death. No successor pays again or receives a refund. Loss of original county
control suspends restrictions and enforcement; recovery resumes the original
remaining term and original payee. There is no separate guild dissolution system:
absence of all recorded living, free local members of the declared guild is the
explicit supported dissolution proxy. It suspends the law and enforcement;
admission or return of a member resumes the remaining original term without a
new payment. A representative's departure alone does not dissolve a guild with
other local members. No NPC businesses or autonomous guild-population pass are
created. Supported business ownership remains the household inventory; NPC
participation covers actual representatives, rulers and receiving accounts.

A living realm handover rekeys the same issuing institution from the temporary
player alias to its ordinary realm id. Law, permit and canonical case references
follow that existing realm; original issuer/representative people, contract id,
dates, paid amount and property do not change. The departed ruler cannot revoke
the successor's institutional law. Ordinary unified-purse inheritance and
separate-public-account rules remain with the existing treasury owner.

`quoteRevokeGrant`/`commitRevokeGrant` let the current competent original ruling
realm revoke its law without a day or fee. Affected owners use the existing
business-manager exemption and repeal petitions; a granted repeal addresses
that same grantor, records `ruler_grant` as repealer and clears the linked slot.
Refusal spends the ordinary petition. Plot exposure also ends the exact linked
law. Revocation and expiry remove future permission requirements and fees without
refund, property transfer or erasure of imposed personal liabilities. Named
exemptions follow the exact existing business UID, while membership and household
criteria recheck the current operator. There is no supported external sale
transaction. Closure and suspension retain property and worker contracts and
use the existing actual-output evidence, custody and judgment owners unchanged.

Matching saves retain the original paid consideration, grant-to-law link and
named exemptions through load, re-save and reload. Present malformed receipts,
missing live links and changed imported terms reject before adoption. The
retention graph keeps every law referenced by a charter slot and keeps its
original representative while the receipt remains. Released financial-only
grants have no `lawId` or grant receipt and acquire no retroactive law, fee or
restriction; their original frozen financial and lifecycle rules remain intact.

Historical qualification: Henry II's London weavers' charter restricted practice
to guild members, as transcribed in [Stow's 1598 Survey](https://mapoflondon.uvic.ca/stow_1598_BASI1.htm).
John's 20 March 1202 charter records an annual guild payment
and the citizens' petition for abolition, with a replacement payment to the
Crown; see the [primary charter translation](https://sourcebooks.web.fordham.edu/source/1202Weavers1.asp)
and [Magna Carta Project charter record](https://magnacarta.cmp.uea.ac.uk/read/newly_discovered_charters/Notification_of_the_King_s_prohibition_of_the_weaver_s_guild__assigning_responsibility_to_the_citizens_for_the_annual_rent_of_18_marks_previously_paid_by_the_guild_to_the_King).
The 1204 options are new optional reconstructions, not an opening assertion that
a particular historical monopoly survived or a transcription of an ordinance.
The broad workshop/craft categories, one-off consideration in place of the
historical annual farm, license alternative, exemptions, deadlines and penalties
are disclosed game choices. The ordinary JSON `guild-monopoly-river.json` example
independently configures fictional York press houses, a smaller payment, shorter
license/term, household residence relief and a fifteen-day court suspension.

### Shared permission contract

Definitions may target any ordinary enterprise whose definition has a registered
career, finite nonnegative purchase cost and positive finite seasonal yield.
The seven native enterprise types and imported definitions using that same
acquisition/staffing/yield contract share all law checks. Unknown or incomplete
enterprise types reject with an explicit unsupported-type reason. There is no
new business owner, government form or independent legal engine.

Alongside residence, exemptions may name an existing guild-enabled career or an
existing earned local-council office. Guild qualification reads the operator's
current career and member-or-higher rank, never a worker's rank or an invented
guild inventory. Office qualification requires the actual current local seat,
holder, residence, eligible station/career and earned office flag in the law's
county. A flag alone, a foreign seat or a previous holder cannot qualify.
Unsupported office kinds and non-guild careers reject. These criteria change
prospective assembly interests through the same permission projection; they
grant no vote or seat. Multiple matches retain the lowest fee and any permission
grant. Reads and detached validation do not initialize careers or offices.

The optional **Constantinople workshop permissions** proposal in the 1066 setting
targets workshops, charges 3 per 60 days, exempts craft-guild members and grants
existing businesses thirty days to comply. It lasts 360 days and is available
for proposal in 1066–1081. No law is enacted at campaign creation. The
[Book of the Eparch, edited by Jules Nicole](https://sourcelibrary.org/book/le-livre-du-prefet-ou-l-edit-de-l-empereur-leon-le-sage-sur-nicole)
provides earlier evidence for Constantinople's regulation of distinct trades.
The broad workshop category, fee, guild exemption, council review and thirty-day
operating suspension are explicit game abstractions, not an attested 1066 tariff
or a reconstruction of the eparch's appointment or full historical penalties.
The existing controlling realm receives actual fees in its public account.
The independent ordinary JSON `industry-law-press.json` example targets a press
house in 1204 York, varies guild and local-office fees, and permits court closure
without a fine. Its setting and terms are fictional.

`FBDATA.industryLaws` is a bounded typed definition table. Display text belongs to
the referenced ordinary `localCouncilMotions` definition, using its existing
localization owners. `FB.industryLaws.definitionFaults` validates bundled and
detached JSON candidates without changing content, people, RNG or identities.
Structural fields, nested terms and references use the shared `FB.schema`
declarative helper. Enterprise/office eligibility, unique motion ownership and
motion-effect exclusion remain trusted system rules. Deferred date references
retain selected-date review; supported revisions still govern jurisdiction.
The frozen definition acceptance matrix covers the former validator and the
shared implementation, including optional-field and reserved-id edge cases.
The independent `industry-laws-river.json` example supplies fictional paid and
prohibition alternatives, with different terms and beneficiaries through the
ordinary Mods file picker.

`quoteMotion(state, definitionId, repealId?)` is read-only. `validMotion` rechecks
the exact actor, local seat, controller, account, date, council chance, affected
property and retained laws. `FB.proposeLocalCouncilMotion` routes these proposals
through the same `FB.resolveLocalCouncilVote` owner as ordinary ordinances.
Successful approval alone creates or repeals a law. The law records the original
issuer's character and realm, county, enterprise type, frozen terms, original
public payee, dates and existing-property transition roster. Failed or stale
reviews cannot spend money, consume RNG or create a receipt. An actually
submitted losing vote consumes its ordinary session and seeded roll.
An unexpired suspended law must be repealed or expire before the same definition
can be enacted again; a change of controller cannot duplicate that saved term.

`operation(state, enterprise)` is the shared permission projection. `quoteOperation`
and `commitOperation` review and apply payment, pause, closure and resumption.
Existing staffed businesses have the declared lawful grace period. Afterward,
an unpaid or prohibited business produces no income, physical output or upgrade
benefits unless the owner explicitly authorizes deliberate violation under a law
with supported offense terms. Its assignments and property remain. Work & Enterprises → business
manager → **Review operating laws, payments and closure** discloses fees, payee,
deadlines, exemption, payment receipts and the free pause/closure choices.
Paid worker contracts continue until ordinary dismissal or their existing
unpaid-wage lifecycle ends them.
The management entry and new pause/closure transactions are confined to the
declared enterprise and county in the applicable campaign, or a retained law's
scope. Unrelated trades, counties and opening dates keep their existing screens.
Staffing plans and worker previews retain the enterprise UID and share its
permission checks; paid coverage remains visible in projected earnings, while
unpaid, prohibited or voluntarily closed operation has no projected output.

`FB.enterprisePurchaseStatus` includes the actual permission fees in the setup
total and exposes its `industryQuote`. `FB.acquireEnterprise` and `FB.buyEnterprise`
recheck that quote when supplied, all normal purchase gates and the complete
price before allocating property. Auctions also use this acquisition owner and
cannot override a prohibition with a winning bid or technology grandfathering.
Auction bid options disclose the combined winning price and permission fee;
insufficient funds or a stale permission review reject before advancing the bid.
`FB.treasuryHouseholdPurchase` preflights every original public account, debits
the combined private price once and credits each actual payee. Purchase fees and
later renewals issue one saved paid permit per law and enterprise. There is no
automatic renewal, permission debt, refund or review charge. A judicial fine can
leave a separate personal balance, described below.

## Lifecycle and saved identities

The optional `state.industryLaws` schema-1 ledger contains `laws`, `permits` and
`choices`, plus optional folded `retired` totals described under Settled history
retention. It is absent until the first commitment; restore never initializes it.
Paid permits bind a stable enterprise UID and the household account `player`.
They follow that property through household succession; changing a worker does
not transfer the obligation. A different enterprise UID never inherits a permit.
The supported enterprise owner is the player household. There is no NPC business
inventory or external business-sale transaction; a future external transfer must
review the new owner's permission separately while retaining original paid facts.
The public payee can be an AI-controlled realm, and both acquisition and renewal
use its actual account. No autonomous NPC business simulation is implied.

Issuer ruler succession and departure of the original councillor leave the law,
payee and permits intact. Loss of the issuing realm's county control suspends
future restrictions and fees; recovery of control resumes the remaining original
term. It never redirects an existing receipt to a conqueror. A current competent
local council can repeal a suspended predecessor's law. Expiry and repeal remove
future restrictions and fees without refunding or deleting paid obligations.
The original issuer and repeal issuer remain distinct saved facts.

Save validation checks exact effective terms, original issuer/payee references,
dates, supported record fields, unique identities, nonoverlapping paid windows
and receipt amounts. Missing legacy ledgers remain valid; present malformed
ledgers and changed imported content reject before adoption. Matching load,
re-save and reload preserve paid resources, property, RNG and UID without replay.

Technology impact `targeted_industry_laws` is **none**: these are ordinary political
and economic obligations. Purchase and expansion research requirements remain
with the enterprise owner. Optional offense terms support a bounded fine and an
explicit operation-closure remedy, subject to the canonical court boundary below.

## Affected-interest hearings

Two additional London proposals in the 1204 campaign use the same law ledger and
economic transactions: **London market levy hearing** and **London market
restriction hearing**. The former charges 3 per 90 days and exempts London
residents; the latter prohibits operation for 180 days without exemptions.
The earlier London stall permission and ordinary ordinances retain their simple
seeded session. Definitions explicitly opt into deliberation with `voting`.

The town entry is **Bring a motion before the council → Operating-law hearings
and ballots**. It needs an existing eligible local council seat in London, current
territorial-government consent and civic consent. A trading bench has weight 2
and a civic-notable bench weight 1. Living local guild members in the targeted
enterprise profession and existing civic representatives supply principals where
available; the current commercial or administrative councillor can represent
their corresponding bench. Other professions do not acquire a trading vote.
Otherwise the bench is explicitly bounded county representation, not a named
historical guild delegate. No new people, property or guild office are generated.

The Estates entry is **Governance → Institution → The Estates → Operating-law
hearings and ballots**, also available from the existing Estates sheet. Only
current sworn landed members of the county controller's political court can
propose. Existing direct noble houses supply influence, capped at 10 each, with
at most 128 houses; a larger court fails closed. Guild status never adds an
Estates seat. This adapter covers only a county directly controlled by that
court, not all land in its kingdom, subordinate courts or a municipal fiscal
office. Both native proposals affect London only, during 1204–1215; imported
definitions can declare another supported county and date range.

Both consumers reserve their existing annual hearing without money or a deed
day. Opening enacts nothing. Pending participants may support, oppose or abstain
through their own current principal; proposals may be withdrawn before settlement.
Withdrawal and rejection retain the spent hearing. Town hearings last 30 days,
require half the eligible influence to cast a vote and more than half the cast
weight to support. Estates hearings last 40 days, require 8 percent of eligible
influence to vote, a majority of cast influence and the controlling court's own
support. Abstentions count toward eligible influence but not votes cast. These
are game rules, not reconstructed medieval numerical procedures. The lower
Estates quorum permits county-specific business while unexposed houses abstain;
it does not grant them fictional trading assets to produce participation.

Trading interests respond to prospective lawful access, fees and resident
privilege. Civic notables weigh public receipts and restricted trade. Noble
interests respond only to the actual public payee or the player's existing
affected household business; unexposed nobles abstain. No NPC enterprise inventory
is assumed. Exemptions change these interests without creating eligible members.
The same pure projection provides automatic NPC positions and explicit player
ballots; there is no autonomous proposal scheduler or lobbying purchase.

`quoteAssembly` and `commitAssembly` recheck exact terms, actor, current principals,
control, government/civic consent, resources, session and retained law state.
Explicit ballots use `FB.politicalBallot` without RNG. A passed motion calls the
same private approval transaction as the simple council law. Estates laws record
`issuer.kind:estates`; their original county, public payee, operating effects,
transition and suspension rules are identical. Replacement principals do not
inherit ballots. Proposer death, loss of seat, lost control, unsupported government
consent or expiry closes a freshly reviewed hearing without enactment. Stale and
duplicate commits do nothing. An issuing ruler's succession requires a fresh
review, but does not itself cancel a lawful hearing or an enacted law.

The optional `industryLaws.votes` array retains pending/completed hearings, at
most 64 of them live, with original issuer/proposer, principal-bound ballots and completed
member/tally snapshots. Each enacted deliberative law requires its unique passed
hearing; a repeal retains its own approval. Matching restore initializes nothing
and enacts nothing. Missing legacy arrays remain absent; malformed tallies,
duplicate pending hearings and removed approval receipts reject before adoption.
**Review operating-law hearings** in Deeds retains access to records and interrupted
hearings after either political position is lost.

The historical setting is qualified by the primary charter text and scholarly
commentary in the Magna Carta Project: [city liberties, clause 13](https://magnacarta.cmp.uea.ac.uk/read/magna_carta_1215/Clause_13?com=!all),
[baronial common counsel, clause 14](https://magnacarta.cmp.uea.ac.uk/read/magna_carta_1215/Clause_14?com=!all)
and [merchant customs, clause 41](https://magnacarta.cmp.uea.ac.uk/read/magna_carta_1215/Clause_41?com=!all).
The 1215 charter is later evidence, not a claim that its rules governed 1204.
The game's Estates sheet stands for the English great council here, not a later
representative Parliament. Neither proposal is an attested ordinance. Residence
is a disclosed proxy for trading privilege, not historical citizenship.

Technology impact `affected_industry_law_consent` is **none**: current membership,
political consent and actual interests govern baseline deliberation. Existing
enterprise technology requirements remain unchanged. The independent
`industry-law-assemblies.json` example imports unequal benches, different quorum,
fees, exemptions and hearing windows through the ordinary Mods file picker.

## Compliance, petitions and enforcement

The business manager's operating-law sheet offers payment, pause, closure,
lawful resumption, temporary-exemption petitions and repeal petitions. A separate
confirmation discloses deliberate unauthorized operation, fines, closure and
continuing worker wages. Browsing and cancellation change nothing. Choosing
violation supplies no output or offense by itself. Actual staffed output at the
seasonal market or livelihood settlement records a material-evidence complaint.
Unstaffed, paused, exempt, permitted and transition-protected businesses produce
no offense. Only supported household enterprises participate; there is no NPC
business inventory or world surveillance pass.

`relief:{days,chance}` permits one seeded exemption request per business and law.
Grant waives that operator's permission and fee until the earlier of the stated
deadline or law expiry; refusal spends the request. The receipt follows its
original character, not their successor. Simple council laws also allow a
seeded repeal petition to the competent original court using this chance.
Deliberative laws instead take an affected owner's repeal request to the existing
town hearing, with its actual electorate, consent, quorum and passage rules.
The petitioner needs affected property, not a council seat; petitioning adds no
seat or ballot. A hearing request is available once per 360 days per proposer.
Rejection and withdrawal retain that spent request. All review/apply pairs bind
the current actor, terms, original jurisdiction, resources and court generation.

London's ordinary permission declares a fine of 8, its deliberative levy 12,
and the restriction 16 plus operation closure. Exemption requests have respective
chances of 50%, 40% and 25%, lasting up to 90, 60 and 30 days. These values and
temporary relief are simulation choices. The independent ordinary JSON example
`industry-law-enforcement.json` varies fees, relief, exemption, fines and closure.
Unrecognized sanctions and relief fields reject through detached mod validation.

A bounded optional `violations` array retains at most 512 live continuing violations,
one per law, enterprise UID and original operator. Each names the law and
jurisdiction, home at operation, actual output, fee, material evidence and turn.
Once filed, its source points to exactly one ordinary `justice.offenses` case.
Repeated market/livelihood detection, complaint review, restore and enforcement
cannot duplicate that case, assess another fine or replay a payment. Original
operation authorization ends at household succession. A finite record limit
stops new unauthorized operation rather than discarding evidence.

The current ruler of the original issuing realm needs actual county control,
public readiness and Peace. The canonical justice owner records the complaint,
projects arrest, obtains physical custody and queues the ordinary hearing.
**Answer the complaint** in the business sheet requests that process; the demand
appears as time advances. Submission, resistance, evidence challenge, clemency,
compensation and judgment retain their existing justice owners. A successful
challenge pardons through that owner without taking money or closing property.
A vote, accusation or detection never captures, convicts or kills anyone.

These offenses permit only release/pardon or the existing financial-remedy
hearing, intersected with current court law. They cannot justify imprisonment,
exile, religious penance, forfeiture,
corporal punishment or execution, including the restricted distribution's
normalization path. The fine is the law's frozen amount, paid from the original
operator's available personal funds to the original public account. Judgment
collects what is available, releases the operator and retains any unpaid personal
balance. The business sheet offers exact remaining payment; it requires the
original operator's funds and cannot charge their successor. No extra criminal
case is manufactured for that balance.

When declared, judgment closes only the named enterprise's operation, preserving
its ownership, workers and unrelated private property. It cannot reopen under
any active judged law even after permission payment; repealing one overlapping
law does not bypass another closure. Suspension permits lawful
resumption; return of jurisdiction restores that closure. Repeal or expiry
permits permanent lawful resumption. Repeal removes future restrictions but does
not retrospectively erase actual prior operations or imposed personal balances.
Issuer succession passes court competence with the realm while invalidating old
pending reviews. Jurisdiction loss suspends enforcement rather than redirecting
the case or payee. Records retain the original actor through all succession.

The optional `petitions` array is capped at 512 live petitions. Matching current-content saves
retain petition results, original evidence, open cases, closure and paid balances
without replay. Malformed evidence, case links, terms and payment totals reject
before state adoption. Released saves without these optional arrays remain valid.
Existing justice custody expiry and case pruning remain in charge; the bounded
industry facts prevent a pruned case from being filed again.

Settled history retention

The ledger uses the shared windowed retention of FBDATA.balance.ledgerRetentionDays (default 3600 days, never less than 360). Live records are unexpired, unrepealed laws (suspended ones included), pending hearings, permits whose paid window and law are both current, every petition and violation of a live law, violations whose ordinary justice case still exists, unresolved violations and judged balances still owed while their original operator lives, and every enterprise operating choice. Each record also keeps the law it names; a deliberative law and its passed enactment or repeal hearing keep each other, and a court-closure choice keeps its judgment. The limits of 256 laws, 4096 permits, 512 choices, 64 hearings, 512 petitions and 512 violations count only this live closure, so settled history never stops a new law, hearing, petition, permit or recorded operation. A full live ledger still refuses the new commitment.

The seasonal market and livelihood settlement first folds, at a season boundary, every record outside the live closure that settled before the window: a law at expiry or repeal, a hearing when it ended, a permit when its window or law ended, and a petition or violation when its law ended or its judgment was recorded. Folded records become optional `retired` totals. `retired.laws` is keyed by law definition with ended laws, repealed laws, permits, permit payments, petitions, grants, violations, assessed fines, paid fines and court closures. `retired.hearings` keeps passed, rejected, withdrawn and invalidated counts for each hearing body (town or estates). `retired.enterprises` keeps the same enterprise totals only for businesses the household still owns; totals for property no longer held remain in the law totals. Summaries name no person or record identity. Retained votes, petitions, permits and violations keep their original identities, justice links and paid facts. Folding is deterministic and spends no money, RNG or identities; a staged fold that fails validation changes nothing.

The business sheet lists retained permits, petitions and violations and summarizes earlier ones for that business. Each hearing list summarizes its earlier hearings, and Deeds → Review operating-law hearings lists per-law totals and stays available while any folded history remains. A folded law's county and trade keep the business sheet's operating-law entry, so a paused or closed business can still resume. Save validation accepts settled history beyond the old lifetime limits, requires exact summary fields keyed by current definitions, keeps grants within petitions, closures within violations, paid fines within assessed fines and enterprise totals within law totals, and rejects any ledger whose live closure exceeds a limit. Law rules, fees, voting thresholds and enforcement outcomes are unchanged.

Historical qualification: the [Magna Carta Project, clause 20](https://magnacarta.cmp.uea.ac.uk/read/magna_carta_1215/Clause_20?com=!all)
documents amercements in English courts around 1200 and proportionality protecting
merchants' trading stock. This later evidence informs the modest financial remedy;
it is not a 1204 licensing ordinance. Operational closure and temporary exemptions
are explicit game abstractions. The selected evidence does not establish
imprisonment, forfeiture or death for these stall offenses, so those penalties
are unsupported here. No confiscation or recipient of private assets is declared.

Typed offense penalties are `fine`, `closure` and `suspension`. Existing fine
definitions, including their optional closure flag, retain their exact terms.
A standalone closure or suspension has amount zero and uses the same canonical
fine/remedy sentence with no collection. It still requires competent authority,
material evidence, physical custody and a hearing, closes that one case, releases
the operator and invokes the law owner's operation remedy once. Suspension has
an integer `days` from 1 through the lesser of 360 and the law duration. Its
exclusive deadline is the earlier of judgment plus those days or original law
expiry. It continues to elapse during loss of jurisdiction; recovery cannot
restart it. Payment, new membership and another enterprise's permit cannot buy
out an imposed stop. At the deadline, repeal or expiry, the owner may explicitly
resume if remaining permission requirements are satisfied. Other active judged
laws still apply. Property and worker contracts remain with their existing owners.

For laws with guild/office exemptions, evidence additionally retains the
`exemptionMatches` indices of non-residence criteria actually satisfied at the
time of output. Residence continues to use the original `homeProvinceId` fact.
Later membership, office loss or succession cannot change historical liability.
Validation checks exact criterion references, uniqueness and the resulting fee;
it never rechecks mutable current standing to reinterpret an earlier operation.
A suspension judgment additionally retains its exact `suspendedUntil`; other
judgments must omit it. Missing facts for these new terms, unsupported criteria,
altered deadlines and inconsistent fees reject before adoption. Existing London
records retain their original shape, and released saves without this ledger
remain supported. No save envelope, migration or alternate retention owner is
added. The shared retention graph keeps each remedy's original law and evidence;
settled operating stops count in the existing `closures` summary total.

Technology impact `industry_law_suspension` is **none**: a finite operating stop
is an ordinary judicial remedy. The expanded `targeted_industry_laws` decision
remains **none** for all checked enterprises and both new standing criteria;
all enterprise technology gates remain authoritative.

Technology impacts `industry_law_enforcement`, `industry_law_relief` and
`industry_law_closure` are **none**: deliberate operation/evidence and fines,
temporary exemptions/repeal petitions, and operational closure are distinct
baseline political and judicial capabilities. Enterprise purchase/upgrade gates and canonical justice authority,
custody, property, treasury and distribution restrictions remain authoritative.

Event observations and review entry

The shared approved-law writer publishes law_enacted and law_repealed once, retaining the original law, definition, issuer and county ids. Registered industry_operation event reviews use the same ordinary business quote and commit for payment, pause, resume or close. The first matching owned enterprise, or exact context enterpriseUid, is quoted before confirmation. Original public payees, private charges, permission gates, stale rejection and retained ownership are unchanged. Browsing and cancellation grant no permit; Automation uses the same quote or its declared refusal. See events.md for routing and the none technology decision.

## Presentation

Operating-law reviews use the local council motion list and the enterprise
manager's retained modal history. Proposal sheets disclose the affected county
and business, fee and term, beneficiaries, existing-business transition, seeded
chance and session/day commitment. Business sheets disclose the original payee,
payment and expiry, lawful status and free pause/closure choices. Cancellation
spends nothing. Payment replaces the current review and Back refreshes the
manager while restoring its retained scroll and focus. Existing worker wages
remain explicitly disclosed when production pauses.

Business operating-law sheets also disclose the exact fine, whether a judgment
closes the affected operation, and the unsupported stronger sanctions. Reviews
distinguish a zero-fine closure from a bounded suspension,
show its duration before commitment and its exclusive deadline after judgment.
Proposal and hearing sheets label residence, career-guild and local-office
beneficiaries through their existing localized display owners. These disclosures
reuse the same retained modal history, cancellation focus and manager returns.
Deliberate unauthorized operation has a separate confirmation and costless
Cancel return.
Temporary-exemption petitions disclose chance, term, zero money cost and the
spent request on refusal; repeal petitions expose the existing hearing where
applicable, without promising the petitioner a seat. Complaint rows retain the
original operator's character card, actual-output evidence, decision, paid fine,
remaining personal balance and closure. Answering requests the canonical arrest
demand and hearing; it does not sentence. Hearing prose and judgment reviews
disclose closure, original public payee and unpaid balance. All business review
returns preserve the parent manager, focus and scroll.

Work & Wealth includes **Petition for a guild monopoly** only for a Craft or Trade
guildmaster; its locked description exposes the exact missing technology, guild standing,
Standing with the grantor, grantor, cooldown, or occupied-slot condition. Rank & Realm includes
**Grant a guild monopoly…** for every baron and greater ruler. Its keyboard-focusable
profession picker previews Craft and Trade with the current
tier-scaled fee, tax, enterprise, duration, and Popular support terms, then repeats all effects
in a confirmation sheet before spending the day. While Guild Charters is missing, its
technology-detail control stays inside the deed's shared desktop hover/focus tooltip or
compact-layout `?` disclosure instead of occupying a separate Deeds row.

Guild monopoly entry sheets offer enforceable operating terms alongside the
existing financial-only charter. A retained list leads to the existing local
guildmaster's portrait and personal funds, then a fact-card review of county,
business, restriction, exact one-off consideration and public payee, license fee,
term, transition, exemptions and court consequences. Named existing business
exemptions use labeled native checkboxes. Guild membership and qualifying-household
criteria remain explicit. The first blocker stays visible beside confirmation.
Browsing and Cancel spend nothing; issuance spends one day. Revocation has its
own free confirmation, discloses no refund and retains the original payment.
Back, Escape and mobile Back retain list position and focus. Affected owners use
the existing career and business-manager paths for admission, compliance,
petitions, pause/change of trade and deliberate unauthorized operation.

Operating-law hearing sheets are shared by the town and Estates entry points.
They disclose county, public payee, business, exemptions, transition, costs,
hearing deadline, electorate, weights, positions, quorum and passage rule before
proposal. Named current principals have portrait rows; unnamed county benches
explicitly disclose bounded representation. Only the player's eligible bench
offers support, oppose and abstain. Settlement retains the completed tally and
decision without replay; withdrawal explains the spent annual hearing. Retained
modal history refreshes the parent list while restoring scroll and focus through
Back, Escape and mobile Back. The Deeds record entry remains after lost office.
