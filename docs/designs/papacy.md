Cardinals in public service

A deceased cardinal is archived and removed from active papal office as usual, but its character record remains when public administration still references it through an appointment, recognition vote or candidate record. Death makes public service ineffective; it does not erase the person required by saved political records. The public-administration retention query is shared with court compaction.

# Papacy, Cardinals, elections, and schism

## Scope and historical abstraction

Catholic leadership is both a personal elective office and a territorial institution.
`state.religiousHeads.catholic` remains the compatibility pointer to the realm controlling
the Roman office and Papal States. `state.papacy` owns the people, elections, authority,
policies, sanctions, and rival obediences behind that pointer. Other papal_election offices use the same strategy with independent saved state, holder assignment and seat; appointment, hereditary and caliphal_claim heads use their registered rules.

The calendar milestones are gameplay abstractions grounded in the Vatican's
[history of the College](https://press.vatican.va/news_services/press/documentazione/documents/cardinali_documentazione/cardinali_documentazione_generale_en.html),
the [1179 election decree](https://sourcebooks.fordham.edu/source/lat3-elect.asp), the
[1274 conclave reform](https://www.vatican.va/roman_curia/secretariat_state/card-bertone/2006/documents/rc_seg-st_20061207_habemus-papam_en.html),
and the [1122 Concordat of Worms](https://sourcebooks.fordham.edu/source/worms1.asp).
They model changing constituencies and thresholds without claiming that every medieval
election followed one uniform constitution.

`data/papacy.js` centralizes the College target and cap, candidate requirements, Roman
title churches, cardinal orders and blocs, election laws and tactics, Papal-name seeds,
authority gates, Abbot and Bishop appointment chances, investiture policies,
excommunication costs, schism limits, and Papal income. Game logic belongs to
`js/papacy.js`, with household religious progression in `js/economy.js`.

Faith fracture is separate from a rival-Pope schism inside Latin Christianity. Papal
obedience is available only when a character or realm's effective faith retains both its
declared office and systems.papacy capability. A campaign-founded child drops that
office by default, even when its relation to the parent is `in_fold`; Papal obedience and
recognized-Pope lookups then return `null`, and Papal absolution is unavailable. A faith
definition that deliberately remains under Rome must explicitly retain
`properties.head`. See [religions.md](religions.md) for the inheritance rule.

Realm strength projections

The military strength multiplier reads the incumbent through realmRulerCharacterSnapshot and consults the existing Papal model. Missing or inactive realm allegiance falls back to the Roman obedience for the projection without writing that choice. Existing active excommunication sentences still reduce strength, while cleared sentences do not. A missing Papal model contributes no sentence and is never initialized by the projection. Army quotes preserve saved ruler metadata, Papal state, RNG and uid counters.

## Bishoprics and investiture

The Bishopric sheet uses the shared responsive label/value rows. Its see, Church
standing, and temporalities cards allow fields to stack at narrow card widths.
Succession shows Non-hereditary on the face and explains the separate treatment
of Church office and family property through the Temporalities disclosure.
The extraordinary-tithe deed uses the established money-bag emoji so its icon
does not depend on system-font support for the newer coin character.
Episcopal power cards keep their action and cooldown or blocker visible. Supporting
power descriptions use the shared desktop tooltip and compact `?` disclosure.
All Church facts follow the sentence-case label and bold-value UI contract.

The Catholic monastic and clerical ladders end in eligibility for office rather than a
purchased promotion. Abbot or Abbess uses a contested election with a 360-day refusal
cooldown. A Bishop candidate must be a living Catholic man, unmarried or widowed and not
betrothed or excommunicated, at least 30, an Abbot or Archpriest with fourteen vocational
years, Learning 12+, and backed by 160 piety and 80 prestige. The initial player route is
limited to gentry or below; gaining later lay titles does not strip an existing see. The
centralized Catholic head's `head.seat` is reserved for that office, so Roma cannot also
be granted as a personal Bishopric.

`state.papacy.investiture` selects the appointing authority through the candidate's
independent sovereign. Lay investiture relies on the liege, canonical investiture on the
recognized Pope, and concordat averages Standing with both authorities. The chance begins at 45%, adds
up to 15 points for Learning above the threshold, 4 points per permanent lay-standing
step, and a Standing term of up to ±20 points from the policy's appointing authority; it
is clamped to 20–90%. An optional 50-gold cathedral endowment adds 15 points, capped at
95%. Failure begins a 720-day
candidate cooldown. A failed ordinary petition has a 15% chance to queue a separate
200-gold simony offer; accepting appoints the candidate but gives the permanent Simoniac
reputation and damages piety, popular standing, and Papal relations.

Appointment saves a personal `character.bishopric` containing the see county, appointment
turn, appointing authority, appointer id, and investiture policy. The abstract see supplies
6 gold per season, a 120-person episcopal household, two Bishop focuses, four church powers,
and a Bishop event pool. It is non-hereditary and creates no province ownership or realm
node. If its holder later inherits secular land, both offices coexist. Cardinals retain
their bishopric; a Pope vacates it. Death likewise returns the see to the Church, and a
see-only dynasty successor continues as gentry with the family's private property.

Successful Bishop appointments, Cardinal petitions, and the player's Papal name choice
show an acknowledgement sheet with the appointed character's portrait aligned beside
the linked name and office consequences below the name, plus one Continue action.
The result retains the actual money, prestige, and piety changes as settled receipt chips. Returning from the character sheet
retains the result; acknowledgement never repeats the appointment or fee. Bishop
petitions finish their existing one-day management flow after acknowledgement.
Self aligns the recognized Pope's portrait beside the linked name, with authority and
status on a separate, unlinked line.
The Bishopric submits its red-hat petition directly, with the fee, office benefit,
and two-year refusal risk visible beside the action; no second confirmation is needed.
These presentation changes do not alter eligibility or technology dependencies.

## Cardinals

A living Catholic man who is unmarried or widowed, not betrothed, already holds a
Bishopric, is at least 35 with Learning 14+, and is backed by 250 piety, 150 prestige,
and Standing with the Pope +25 may petition for the red hat for 25 gold. Refusal starts a saved
720-day cooldown. Intrigue captivity blocks a new Cardinal appointment and removes a
captive Cardinal from conclave candidacy without stripping an office already held.

Cardinal is an appointed personal office, never a purchased ladder rank. It sets social
station 4 and replaces the Bishop's seasonal religious yield with 3.5 piety, but grants
no county, realm node, or secular tier. Cardinals and Popes cannot court, marry, or
complete a queued wedding. Existing children and family links are unchanged.

The target College has 12 Cardinals and a hard cap of 18. A Pope may hold one consistory
per year and appoint up to two candidates while below target. One appointment from the
Pope's dynasty is tolerated each pontificate; every later relative costs 5 authority
and 10 Curial opinion with each non-family Cardinal. These Cardinal-to-Cardinal election
relationships are pairwise and remain distinct from player-relative Standing.
The annual consistory candidate sweep reuses one derived reverse-spouse index, keeping
eligibility linear in the character population even in long-running saves.

Every Cardinal is a full `state.chars` character with an order, bloc, Roman title church,
relationships, residence, gifts, travel, and mortality. Appointees before 1100 relocate
to their Roman title; later appointees may retain an overseas home. From 1150 the oldest
Cardinal becomes Dean and the best steward becomes Camerlengo. Dead unrelated Cardinals
leave social rosters and become compact `state.papacy.archive` entries. A dead person
needed by the player's genealogy remains as a minimal deceased character.

## Vacancy and election

An installed elective ruler root includes role:null at creation, matching the restored succession-member shape. Repeated restoration preserves that root and generation; filling a missing legacy default is not a new election or accession.

The Papal States never use dynastic succession. World court initialization recognizes
the bookmark's Catholic territorial head before materializing a dynastic household, and
`FB.ensurePapacy` installs the incumbent's `papalElective` ruler root from the first
frame rather than waiting for the first conclave. Affected older saves keep the same
incumbent character while the invented consort, child links, and dynastic succession
roles are retired. The Pope's death starts an election in that obedience and leaves its
Roman territory under the Camerlengo.

| Years | Saved election law |
|---|---|
| through 1058 | Simple-majority Cardinal ballot plus two of clergy, Roman people/nobility, and imperial-patron assent |
| 1059–1178 | Cardinal Bishops establish the first shortlist; all orders vote by simple majority |
| 1179–1273 | All orders vote equally; two thirds are required |
| 1274 onward | Ten-day vacancy, enclosed conclave, equal votes, and a two-thirds threshold |

Each ballot saves every elector's vote, lean, score, and relevant opinion. The player
Cardinal chooses one tactic per ballot: private negotiation, doctrinal appeal, a saved
benefice promise, secular backing before enclosure, or withdrawal and endorsement.
Scores combine relationship, Learning, Diplomacy, piety, bloc affinity, culture,
promises, and backing; uncertainty always uses the saved RNG.

The **Papacy and College** sheet renders the latest saved ballot as candidate-grouped
columns: each candidate header shows the total and the electors who backed that candidate
sit directly beneath it. Before the first ballot, the same layout groups current projected
leans. Responsive columns collapse into a single vertical sequence on mobile, avoiding
crossing graph edges and unreadably small labels. The card face keeps candidate, total,
and elector names; order, title church, Curial bloc, College office, score, and relevant
opinion use the shared desktop tooltip or touch disclosure. The compact overview likewise
keeps claimant, recognition, authority, and College size visible while moving election
law, outside assent, enclosure, patronage, and rule explanations into header/card tooltips.
This is a presentation-only read of already-saved election data and has no technology
impact or save-schema change.

After six failed ballots, elections from 1059 onward may introduce a qualified outside
Bishop or Abbot as a compromise. A player must remain a Cardinal to be elected. After
twelve ballots, a non-schismatic election forces support toward the leading compromise.
The winner chooses a historic Papal name with the next saved numeral or retains their own
name. Bookmark-specific name counts prevent every campaign from restarting at “John I.”

## Authority and governance

Each obedience has authority from 0–100:

- 0–24 disputed
- 25–49 contested
- 50–74 established
- 75–100 commanding

The 867 Roman obedience starts at 65 and the 1066 obedience at 55. Authority 25 enables
justified sanctions and formal investiture demands, 50 enables arbitrary sanctions and
Catholic great holy wars, and 55 enables a general council. Accepted reform, obeyed
justified sanctions, and reunification raise authority. Defied commands, arbitrary
sentences, repeated nepotism, loss of Rome, and decisive Papal defeats lower it.

The Papacy screen exposes consistories, ruler audiences, legations, recognition bargains,
investiture demands, excommunication, queued absolution petitions, councils, and the
existing Catholic great-holy-war call. AI Popes use the same gates and costs at conservative
yearly frequencies.

## Investiture and excommunication

`state.papacy.investiture` stores one policy per independent Catholic sovereign; vassals
resolve through that sovereign. Lay investiture gives +5% tax and realm strength and costs
a sovereign player 1 piety per season. Canonical investiture gives −5% tax and strength
and +2 piety. Concordat is neutral and gives +1 piety. Formal Papal demands begin in 1075;
concordat becomes available in 1122. A non-sovereign player petitions their liege rather
than changing the realm policy.

Recognized grounds are attacking the Pope or Papal States, occupying Rome, refusing a
lawful investiture ruling, or defying an accepted reunification. A justified sentence
costs the issuing obedience 100 piety and has a two-year per-target cooldown. An arbitrary
sentence needs 50 authority, costs 300 piety, removes 12 authority, and further harms
Standing with Catholic rulers. Only realms recognizing the issuer apply the −25 Standing,
−10% strength,
marriage/diplomacy penalty, and Catholic great-holy-war exclusion.

Sentences are personal and keyed by target plus obedience. Death clears them. Absolution
requires peace, a rank-scaled offering, 100 piety for a player petitioner, and remedy or
penance for the saved cause. When the player is Pope, qualifying AI petitions arrive as
ordinary queued events and may be accepted or refused.

## Durable schism

A rival obedience may form after ballot nine only when authority is 30 or lower, both
leaders command at least one third of the College, and a top-quartile Catholic sovereign
will sponsor the runner-up. AI sponsorship has a saved 25% crisis roll; an eligible player
sponsor receives an accept-or-refuse request. Explicitly closing or dismissing that Papacy
sheet is a refusal: it clears the saved request without founding a rival obedience, so the
same unresolved appeal cannot block the calendar and reopen indefinitely.

Each active obedience owns its claimant, authority, College, supporters, sanctions,
election, and strongest patron. Independent Catholic sovereigns publish one saved
obedience and vassals inherit it. Rival claimants live at their patron's court until
taking Rome. Capturing Rome changes the territorial Roman claimant but does not by itself
erase the rival obedience.

Changing obedience costs 150 piety and 100 prestige, damages relations with former
supporters, and starts a five-year cooldown. A Cardinal moves Colleges with the realm.
Papal actions and sanctions affect recognizing realms only. A schism cancels a gathering
Catholic great holy war and blocks new calls; an already launched campaign completes from
its saved caller snapshot. Other faiths are unaffected.

A claimant with at least three Cardinals and two sovereign supporters receives a successor
election on death; otherwise the obedience collapses. Reunification may follow submission,
overwhelming recognition, loss of the last patron, or a council after ten years. A council
may recognize one claimant or depose all claimants and elect an outsider. A deposed player
may submit as a retired former Cardinal or resist while retaining Rome or a sovereign
patron; the saved obedience persists until neither support remains.

## Player continuity and saves

Election to the Papacy uses the ordinary abdication handoff: inheritable secular land and
titles pass intact to the lawful heir, while the personal Bishopric returns to the Church.
Enterprises, holdings, manor, and land plots are suspended in
`state.papacy.custody`. Portable gold and heirlooms remain with the Pope. A Roman Pope
receives Papal States revenue; a landless rival receives a small patron stipend.

At the player's death the relevant College starts its own election, while play resumes as
the currently lawful living dynasty successor at that character's actual political status.
That successor may inherit the handed-off realm through the normal royal-line absorption.
Without a lawful dynasty successor, the ordinary game-over path remains.

`FB.ensurePapacy` is an additive version-1 migration. It recognizes the current Catholic
head realm's ruler as incumbent, generates a date-appropriate starter College, seeds
regnal counts, and preserves the incumbent until death. Save/load can occur during a
vacancy, ballot, name choice, schism, sanction, or policy dispute without special handling.
Its Roman-office lookup uses the non-mutating religious-head snapshot, so status and
character-sheet reads do not install a missing legacy office map; save/load and world-tick
repair remain the mutation boundaries.
Character-keyed sanction grounds are removed in `FB.papacyCharacterDied`; the sanction
cannot outlive its target and the grounds table does not accumulate stale court ids.
The daily Papacy path reads the normalized saved pending/election shape first. A settled
office returns without rebuilding every Catholic court; the full ensure runs when a
decision, vacancy, or ballot is actually due, preserving those exact turn boundaries.
The read-only obedience and excommunication gateways (`FB.papalObedienceForRealm`,
`FB.excommunicationOf`) trust the same normalized collections: realm strength checks
reach them once per realm per research season and on every war evaluation, so routing
them through the world-wide repair rebuilt every Catholic court many times per quiet
day. The full ensure remains the boundary for creation, load, and incomplete shapes.
The yearly Papacy path likewise trusts a complete saved shape and synchronizes supporters
once. During realm AI, the territorial claimant lookup runs only for the realm holding the
Roman office and reads that normalized shape directly; it does not repeat the sovereign-wide
repair for every non-Roman realm rejected by the lookup.


Abbot and Abbess elections and ordinary religious rank advances also show congratulations, current social station, and seasonal office piety before returning to career management.

Promotion result dialogs guard acknowledgement for 350 ms and reject held shortcuts
and in-flight pointer activation. Character-sheet returns retain the existing receipt.
Money, prestige, and piety receipts use before/after transaction values.

## Worldly powers of the Pope

The Pope keeps the powers above (excommunication, legates, investiture and holy wars). The government powers of ecclesiastical_principality add the worldly side for the realm that holds the office, whether or not the player rules it: lands (stewards, leases and direct farming), a lay protector, a holy peace, sanctuary, pilgrim care and trouble at home. They are described in ecclesiastical-principality.md and use only the public treasury. The 1204 Innocent III start (data/starts_church_rulers.js) opens the player as the sitting Pope with family declared by officeFamily, and a papal death runs the existing conclave while the player continues as a relative. The opening guide points to Papacy & College first. A Pope cannot resign. A relative reaches a college seat only through the existing consistory rules, which require a bishop.

## Women's religious houses

Abbey leadership uses its own institutional record and election, preserving the
existing Bishop/Cardinal/Pope eligibility rules. An abbess can petition the local
sovereign for royal protection and then her recognized Pope for exemption. Both
require a year in office, community support 60, 160 piety and 80 prestige. Each
petition spends 30 from the abbey treasury on success or refusal and has a
two-year cooldown. A grant adds 20 prestige, raises personal station to at least
4, and increases resident capacity by one, retinue by 20, and seasonal estate
revenue and the allowance ceiling by 2. Privileges reduce encroachment chance.
These are rights of the house and survive a change of abbess. See [abbeys.md](abbeys.md).

Office strategy scope

The detailed model resolves its office through head.succession papal_election rather than a named faith. FB.withPapalOffice selects an exact office for synchronous operations; FB.papacyState is a read-only lookup for that model. Additional offices store their model at state.religiousOfficeStates[officeId].papacy, while the original office keeps state.papacy. Daily, seasonal, yearly, death and territory hooks visit each office once. Colleges admit followers recognizing the selected office and obey its holderSex restriction. Restoration resolves the authored province or site seat. Queued petitions preserve religiousOfficeId so later decisions use the originating office. Existing election laws, name seeds and college tuning remain the shared strategy data in data/papacy.js.

Availability boundary

The papacy system gates initialization, restore repair, world hooks, office queries, player decisions and the Papacy sheet. A disabled Papacy creates no college and consumes no election RNG. Excommunication is a separate system: sentences, absolution, sanctioned traits and AI sanction rolls stop when it is disabled, while an enabled Papacy may continue its other work. Transfer and extinction callbacks tolerate an unavailable Papacy. Existing saved records remain dormant when their institution is disabled. See docs/designs/systems.md.

Papal dispatch checks each office's effective papacy availability before initialization, repair or lifecycle work. A disabled office remains dormant even while another office keeps papacy available in the world; direct office callbacks follow the same guard. Starter-college generation stops if an appointment is rejected. Annual sanction-trait synchronization belongs only to the office recognized by the player's faith, so a foreign office cannot add or clear that trait or overwrite a nonpapal head's sanction.

Dated content

Papal regnalSeeds is an ascending list of from/counts records. FB.yearTableEntry selects the latest entry whose from is no later than the campaign's live year, without borrowing from the future. The 867 and 1066 count snapshots are unchanged; dates between snapshots reuse the previous snapshot, and dates before the first have no seed. Seeding occurs only for an empty saved count map, so advancing years or restoring an existing pontificate never resets its numbers. authority.starts uses the same ordered lookup with a timeless 65 baseline and 55 from 1000.

The papacy system's institutions table owns cardinal_shortlist (1059), nonresident_cardinals (1100), college_offices (1150), investiture_reform (1075) and investiture_concordat (1122). FB.papalInstitutionActive reads these live dates for simulation and the College label. Election laws retain their existing dated windows. These data do not enable papacy in a campaign whose optional-system rules disable it. Period membership has technology impact none; existing institutional requirements are unchanged.


Late 800 review seed

The Papacy's year table now has an 800 entry before the unchanged 867 and 1066 entries. Leo III, John VII, Benedict II and Gregory III are counted; Nicholas and Paschal begin at zero. A successor choosing Leo receives Leo IV. The 800 world assigns the Catholic office to papacy and the Sunni head to abbasid. The pre-1059 Roman-assent law and existing authority seed apply naturally by year. Cardinal and election institutions retain the shared game's historical abstraction. No election logic or save schema changes; older campaigns retain their saved counts. The 476 branch registers the independent 800 definition for ordinary campaign setup. Historical limitations remain in docs/research/800-bookmark.md.

Institutional temporal consumer

Fresh 1204 papal government uses ecclesiastical_principality and the existing 1179 two-thirds election profile without enclosed-conclave rules. papalOfficeIncumbentSnapshot projects the canonical territorial claimant without repair or election. Player accession in this form retains household possessions and personal station; legacy territorial campaigns retain custody behavior. See ecclesiastical-principality.md.

## Presentation

A date never enables `papacy` in its own `systems.enable`: the Catholic faith enables the
system for its believers, so a court of another faith at the same date shows no papal deed
or rule. The holy war call list offers a playing Pope only the faiths under the office the
Pope holds.

The Papacy deed opens `fullsheet-modal papacy-modal`. Claimant, recognition, authority,
College size, election phase, ballot number, and investiture effects remain visible;
patronage, election law, outside assent, enclosure, tactic explanations, elector metadata,
and longer rules use the shared modal-header or card tooltip/disclosure system. The latest
saved ballot is a responsive candidate-grouped flow: candidate totals head columns of the
electors who backed them, while pre-ballot state uses the same layout for projected leans.
Columns collapse into one vertical sequence on narrow/short screens, avoiding crossing
edges and preserving full-size names and touch targets. Every elector, candidate,
obedience, election tactic, regnal name, policy, sanction, and governance action remains
a native button or labeled control, so normal modal focus, number-key hints, screen-reader
labels, sticky footer behavior, and browser-history navigation apply.
Ruler audiences, Recognition bargaining, Demand canonical investiture and Excommunication
use the shared large list: the greatest realms first with portraits, a search field and Show
all. Each opening starts from a fresh view, and portraits are painted as rows are shown.
Rulers already received or approached this year stand in a group of their own.
Excommunication lists rulers with a recorded ground first and offers only sentences that can
be passed. A refusal that covers every ruler is said once above the list; while it blocks
arbitrary sentences, rulers without a ground are left out.
Mandatory Papal name, investiture, sponsorship, and deposition choices pause time and
reopen this sheet until resolved. The Work picker exposes “Petition for the red hat”
with exact unmet requirements.

Religious progression keeps Lay standing and the active Vocation visible together. Abbot
and Bishop rows open appointment previews instead of deducting a rank price; the previews
name every unmet gate, appointing authority, current chance, cooldown, and optional
cathedral endowment. An appointed player gains a Bishopric full-sheet from the Self panel.
It shows the see, tenure, authority and investiture policy, Papal recognition and Standing,
episcopal focus, temporalities, office piety, household retinue, non-hereditary succession,
and the four church powers with their costs and cooldowns.

Faith & Community contains the contextual absolution, Papal-restoration, and
Caliphate-claim deeds. Their resource/land consequences use ordinary focusable
confirmation sheets. The occupied Caliphate deed remains visible but disabled while
the player realm is already at war or committed to a great holy war, and its final
confirmation revalidates the live succession cause. A Catholic Papal conquest is marked as sacrilege in the war list
and uses its own second confirmation; no penalty is applied until that final button.
