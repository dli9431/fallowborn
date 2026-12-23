# Time, focuses & automation

Finite household work

Reviewed household start_job, work_job, spend_day and hearing settlements enter passDay with a typed householdAction. The ordinary event, pending public-decision, travel-picker and death blockers run before the transaction. The day loop revalidates and commits the current story quote before any work or money changes, then fills exactly one day with skipFocus:true. Acceptance funds escrow and performs the first shift in that same action day; later shifts require separate reviews. A failed preflight advances no calendar and creates no contract. Ordinary focus income and recurring deed automation do not run for that day. Other ordinary daily systems and event risks retain their order. Costless narrative decisions and immediate account settlements still spend no day.

## Recurring deed preferences

Settings can opt into scrolling to and highlighting a recurring deed when it
becomes available, pausing time when the notice is revealed. Use Play to resume;
the same notice does not pause again. Notifications switch from any tab to Deeds
and close the Self/Kin drawer, then open the owning section in either grouping.
Visible keyboard focus stays in place; a control hidden by the switch hands focus
to the revealed deed. Notifications wait through dialogs and fast-forward bursts.
A card remains marked until used or unavailable; repeated
refreshes do not scroll again. A fresh campaign, loaded state or successor starts
a fresh readiness baseline rather than replaying old notifications. The pause
uses `setPaused(true, {liveTick:true})` so its UI refresh retains mounted controls.

Bring a motion before the council uses its next session date for the same readiness notice and pause. The vote remains a manual choice and is never selected by recurring deed automation.

Automation offers independent, initially unchecked selections for immediate
recurring deeds: rival schemes, alms, mediation, squeezing taxes, mercenaries and
extraordinary vassal taxes. The checklist shows only deeds relevant to the current
character's role, age and situation. Cooldowns and resource shortages do not hide
otherwise relevant deeds, and hidden selections survive role changes. Costs and
risks remain visible in Details. Deeds that
open choices are excluded, including immediate handlers that queue a decision.
Consequences such as a revolt after extraordinary taxes retain normal event flow.
At most one selected eligible deed runs at the start of a flowing day, in catalogue
order, replacing Daily Focus for that day. Its existing handler, cooldown and
completion credit apply once, without a nested daily tick. Manual deed days,
Observe, travel, captivity and open dialogs cannot trigger automatic deeds.
All ordinary eligibility is rechecked; insufficient resources leave the selection
enabled for later. Both preferences live on this browser, outside campaign saves.

Technology impact: `recurring_deed_automation` is `none`: selecting repeat uses of
existing deeds has no credible research dependency. Each deed retains its own
technology and other requirements. Readiness highlighting is presentation only.

Household service reuses `toil` with an appointment-specific label, income and
training; it adds no focus slot. Accepting, renewing or leaving an appointment
spends one day with `skipFocus:true`. Read-only offers and canceled reviews spend
nothing. The appointment is reconciled before focus work and after world/travel
changes, with an immediate return when no appointment exists. Daily wages and
experience have a once-per-turn guard, including a same-day promotion. Rest,
study, travel and captivity earn no service progress; promotions require explicit
review. Completed terms can discharge a scheduled ordinary tenure labor duty,
without consuming the seasonal story slot or excusing cash/extraordinary dues.

Canceling the Go into town settlement picker clears its provisional cooldown
through the shared modal dismissal callback, including Close, Escape and browser
Back. It spends no day and grants no tutorial deed credit. Selecting a settlement
opens a dismissible activity review; only choosing an activity keeps the cooldown
and spends the visit day. Back restores the settlement picker without completing
the deed. The committed option travels with the ordinary queued visit and resolves
once after the daily pass, retaining event ordering and final eligibility checks.

Serf daily focuses use plain activity names: Work the fields (with regional
alternatives), Practice with the levy, and Manage the household. Their shared
hover/focus tooltips and touch Details explain that fieldwork earns harvest income
without training skills, levy practice can train Martial without focus income,
and household work earns coin scaled by Stewardship and can train Stewardship or
Diplomacy. Training is a chance over time. Choosing another focus does not cancel
scheduled tenure duties. Availability and economic/training formulas are unchanged.

Court overtures require player tier 3 (Baron) or above, in addition to ordinary
ruler relevance. Candidate selection filters out non-rulers before consuming an
approach slot; the overture-specific context validator and outcome handlers also
reject letters after a loss of rank. Marriage offers retain their separate rules.
This corrects court-letter eligibility and introduces no new capability or technology gate.

Cultivate the court describes its fixed +2 seasonal prestige, up to +4 Standing
with the current liege or local lord, and Diplomacy training chance. The description
is contextual so a changed liege is reflected immediately; Diplomacy does not scale
the prestige reward. Existing gain and training formulas remain unchanged.

Local fast-forward profiling groups courier checks, movement and arrivals into
one daily row, with a separate queue-removal row and pending-visit/removal counters.
Gift-scoped helper rows separate queue repair, standing, cooldown bookkeeping,
favor selection, treasury transfers, message creation and news. The scan row's
self time excludes these timed children; it does not isolate validity from movement.
No timer runs per pending courier. Helper wrappers are restored after each burst,
including errors, and measurements remain transient and opt-in.

Observe mode includes the shared ordinary-war seasonal tick after technology
and before annual world processing and daily army movement. This advances AI
campaigns and their peace deadlines while retaining the observer's suppression
of personal events and autosaves.

Player-facing deadlines use calendar dates, never internal turn numbers. Truce
expiry uses the shared date formatter; turn indexes remain simulation/save data only.

Automation follows the shared UI typography and spacing contract. Each checkbox
keeps its selected state and action visible; its explanation uses the shared
desktop hover/focus tooltip or compact `?` disclosure. The everything option
always displays its mortal-danger and heir-decision warning. General operation
belongs to the modal-title details, and host/research rules use the same disclosure
pattern without changing saved preferences or simulation behavior.

Post-decision acknowledgements pause the existing event sheet until Continue or
Escape. Delayed acknowledgements are separated from the gameplay queue before
daily selection and do not consume seasonal story slots or postpone decisions.
Acknowledging a result consumes no day and no random draw; event auto-resume
preferences apply after the final visible acknowledgement or decision.

## Registered daily phases

`G.passDay(opts)` dispatches the ordered `FB.dayPhases` registry in
`js/day_phases.js`. Each declaration has a unique id and numeric order, a cadence
(`daily`, `seasonBoundary`, `newYear`), a mode (`play`, `observe`, `both`),
a nullable condition and a synchronous function. Trusted systems register new
phases without extending the call list in `main.js`; see
[architecture.md](../agents/architecture.md) for the registration API. Boundary
cadences refer to the date just advanced by `calendar.advance`. A new year also
requires a season boundary; the building boundary hook itself still runs daily
because it owns its own local-season rules.

A day can also be done phase by phase: `start` fixes the campaign, the phase list
and the day's read token without running anything, `step` runs the next phase that
applies and says whether more may follow, and `finish` runs the rest and returns the
day's result. `run`, which `G.passDay(opts)` uses, does all three at once.
`seasonalNext` tells from mode and cadence alone whether the next phase in line is
seasonal or yearly, without asking its condition.

`G.passDay(opts, pauseDay)` may leave a day open: `pauseDay` is asked after each
phase, and when it says true the call returns `open` and the next such call goes on
with the same day. There is at most one open day. Nothing outside may see or change
half a day, so `G.finishOpenDay()` runs the rest of it in one go before anything
that acts on the campaign or stores it: another `passDay`, a pause, a save, autosave
or export, a load, the content preparation of another date, the return to the title,
a lesson, and every press, click, key, field change, Back step or hidden tab, which
one listener on the window catches before the controls do. After such an input no day
opens until the timers its handlers started have run. A repeated F key is exempt,
since it only asks for the skip in progress. Called from inside a phase of the open
day it does nothing, so the seasonal autosave stores the same moment as before. A
phase that throws ends its day and pauses the game. A day that something else
finished still returns its result to the caller that left it open. Only fast-forward
passes `pauseDay`; the ordinary clock and every deed do a whole day at once.

A day that may stay open is started in pieces, and then a long phase may do its work
in pieces too: it sets `c.unfinished`, keeps its place on the context, and the next
`step` runs it again without asking its conditions. Six phases do so: the world's year
and, in play, the season of accounts, the season of offices and contracts, the yearly
life of the characters, the day of the institutions and the season of games.

`FB.worldTick(state)` does all of it; `FB.worldTick(state, year)`, with an
object the caller keeps, does one piece a call and may wait between its parts and
between realms. The order of realms, the indexes made once for the year and the
annual context are the same either way. What later systems do after the world's year
(breakaways, dated conversions, court change, heirs' claims) is a function added to
`FB.worldYearParts`, run in script order; do not wrap `FB.worldTick` for it.
Within the year, `FB.aiBuildingsYear` and `FB.treasurySurplusYear` take an object as last
argument and then do one piece a call. The building pass may wait while the fiscal
snapshot is read, before a realm chooses, after each purchase and before landmarks are
offered; the distributions wait while they read a snapshot of their own.
`FB.dayPhases.inPieces` runs such a step inside a phase that is itself done in pieces.

`FB.authoritySeason(state)` and `FB.authoritySeason(state, season)` work the same way.
The season may wait after recognitions, contracts and appointments are settled, after
each court that fills its offices, and before each later part. The list of courts is
made once, before the first court acts. The church systems (lands, holy peace, factions
and the choices of religious rulers) are functions in `FB.authoritySeasonParts`, run in
script order; do not wrap `FB.authoritySeason`.

`FB.treasurySeason(state, playerTax)` settles the season's accounts at once; with an
object the caller keeps as third argument it does one piece a call. It may wait between
realms while the fiscal snapshot is read, before and after public officers are paid,
between the realms and lords that take their turn in the season of settlement lords,
after each village granted, and before each later part. The snapshot's sums and its
shared reads are kept from its first piece to its last, and no account is credited
before it is complete. `FB.treasurySnapshot` and `FB.settlementLordshipSeason` take the
same optional last argument; without it they do everything at once. Civic salaries and
the opening goals are functions in `FB.treasurySeasonParts`, run in script order once
the accounts are settled; do not wrap `FB.treasurySeason`.

The yearly life (`yearlyLife` in `js/main.js`) may wait after the wider family's
weddings and births, after each death, and before the yearly drift of support,
standing and councils. The family links and the mortality inputs are read once, before
the first of these deaths, whether the year is done at once or in pieces. When the
protagonist dies the rest of it is left out, as before.

`FB.institutionsDay(state)` is a daily phase that does a season's work on one day, so its
pieces run within the smaller budget of an ordinary day. With an object the caller keeps
as second argument it does one piece a call. It may wait after each religious institution
that acts, before the local institutions are listed, after each of them and each office
petition, and before the repair of elections, privileges and demands. The list of
institutions is made once, before the first one acts. A day without any of this work is a
single piece. `FB.localInstitutionsSeason` and `FB.religiousInstitutionAI` take the same
optional last argument. `FB.dayPhases.piece` is the shared way to write such a function.

`FB.tournaments.season(state)` takes the same optional last argument. It may wait between
realms while the fiscal snapshot is read, before each host's income is sampled, before
the hosts are grouped by kingdom, and before each ruler decides whether to hold games.
The snapshot and its shared reads are kept until the hosts are listed. A booking is
never split: the quote, the payment and the edition belong to one piece.

Readers that run on a timer, a frame or a hover must not look at half a day either,
since a lookup could fill a cache of that turn too early. They wait while
`G.dayOpen()` is true (tooltips, music, queued portraits, the focus scene, the
telemetry timer) or while a skip runs (map, panels, realm names). A new reader of
that kind needs the same check. A load also pauses the game before the saved world
is prepared.

Dispatch preserves the existing sequence and seeded RNG order. Preflight gates
run before any work or calendar change. Rejected production/household actions
stop without a day; recurring deeds precede focus and replace its tick, while
travel skips both focus tick and validation. Optional hook checks are evaluated
at their former positions. Papal decisions probe world availability even when
observing, but only block play. Papacy, abbeys, tournaments and great holy wars
retain `systemAvailable` gates; landed council and parliament repair retain
`systemEnabled`, and dependent tenure retains `tenureEnabled`.

The observe branch finishes after clearing personal events and refreshing. Its
tournament reconcile checks availability once; its season/tick phases reuse
that transient decision, with season work only at the boundary. Play can stop
immediately after seasonal intrigue or yearly life kills the protagonist.
Seasonal tax quotes, finance results and annual world context pass only through
the transient dispatch context. Household income still precedes necessities;
the winter ledger and slot RNG still precede annual revaluation/world processing;
autosave still precedes mortality. A deferred refresh stays deferred, a live
refresh retains its option, and visible/autoresolved events finish through
exactly one existing post-event path. No system's own rules or saved data change.

`world.placeNames` is registered by `js/place_names.js`. It checks a few counties
a day for a lasting change of ruling culture (`docs/designs/provinces.md`, Names
during play), picks them by `state.turn` and draws no random numbers, so normal
speed and fast-forward agree. No boundary phase does any of this work.

The complete built-in order is below. `condition` supplies optional-hook and
availability checks in the engine declarations; related calculations that form
one accounting transaction remain together within their phase.

| Order | Phase | Cadence | Mode |
| --- | --- | --- | --- |
| 10 | `gate.state` | `daily` | `both` |
| 20 | `gate.events` | `daily` | `both` |
| 30 | `gate.travelPicker` | `daily` | `both` |
| 40 | `gate.papalDecision` | `daily` | `both` |
| 50 | `gate.holyWarSettlement` | `daily` | `play` |
| 60 | `preflight.production` | `daily` | `both` |
| 70 | `preflight.household` | `daily` | `both` |
| 80 | `play.recurringDeed` | `daily` | `play` |
| 90 | `deed.completion` | `daily` | `both` |
| 100 | `play.maternalCustoms` | `daily` | `play` |
| 110 | `play.householdServiceBeforeFocus` | `daily` | `play` |
| 120 | `play.focus` | `daily` | `play` |
| 130 | `play.socialAttention` | `daily` | `play` |
| 140 | `calendar.advance` | `daily` | `both` |
| 150 | `building.boundary` | `daily` | `both` |
| 160 | `building.dayAI` | `daily` | `both` |
| 170 | `government.supportDay` | `daily` | `both` |
| 180 | `play.firstDayActivation` | `daily` | `play` |
| 190 | `government.localDay` | `daily` | `both` |
| 200 | `world.scripted` | `daily` | `both` |
| 210 | `world.historicalAmbitions` | `seasonBoundary` | `both` |
| 220 | `world.fortifications` | `daily` | `both` |
| 230 | `world.settlementFounding` | `daily` | `both` |
| 240 | `religion.headRecovery` | `daily` | `both` |
| 250 | `religion.papacyDay` | `daily` | `both` |
| 260 | `guild.monopoly` | `daily` | `both` |
| 270 | `modifiers.day` | `daily` | `both` |
| 280 | `intrigue.day` | `daily` | `both` |
| 290 | `politics.day` | `daily` | `both` |
| 295 | `world.placeNames` | `daily` | `both` |
| 300 | `observe.marketSeason` | `seasonBoundary` | `observe` |
| 310 | `observe.treasurySeason` | `seasonBoundary` | `observe` |
| 320 | `observe.authoritySeason` | `seasonBoundary` | `observe` |
| 330 | `observe.storySeason` | `seasonBoundary` | `observe` |
| 340 | `observe.treasuryRevalue` | `newYear` | `observe` |
| 350 | `observe.intrigueSeason` | `seasonBoundary` | `observe` |
| 360 | `observe.techSeason` | `seasonBoundary` | `observe` |
| 370 | `observe.warSeason` | `seasonBoundary` | `observe` |
| 380 | `observe.worldYear` | `newYear` | `observe` |
| 390 | `observe.authorityYear` | `newYear` | `observe` |
| 400 | `observe.storyYear` | `newYear` | `observe` |
| 410 | `observe.federatePrepare` | `daily` | `observe` |
| 420 | `observe.mobile` | `daily` | `observe` |
| 430 | `observe.armies` | `daily` | `observe` |
| 440 | `observe.federates` | `daily` | `observe` |
| 450 | `observe.storyDay` | `daily` | `observe` |
| 460 | `observe.holyWarDay` | `daily` | `observe` |
| 470 | `observe.tournamentReconcile` | `daily` | `observe` |
| 471 | `observe.tournamentSeason` | `seasonBoundary` | `observe` |
| 472 | `observe.tournamentTick` | `daily` | `observe` |
| 480 | `observe.clearEvents` | `daily` | `observe` |
| 490 | `observe.refresh` | `daily` | `observe` |
| 500 | `observe.complete` | `daily` | `observe` |
| 510 | `play.institutionsDay` | `daily` | `play` |
| 520 | `play.financeDay` | `daily` | `play` |
| 530 | `play.intrigueSeason` | `seasonBoundary` | `play` |
| 540 | `play.intrigueDeath` | `seasonBoundary` | `play` |
| 550 | `play.marketSeason` | `seasonBoundary` | `play` |
| 560 | `play.taxQuote` | `seasonBoundary` | `play` |
| 570 | `play.tournamentSample` | `seasonBoundary` | `play` |
| 580 | `play.treasurySeason` | `seasonBoundary` | `play` |
| 590 | `play.authoritySeason` | `seasonBoundary` | `play` |
| 600 | `play.storySeason` | `seasonBoundary` | `play` |
| 610 | `play.publicIncome` | `seasonBoundary` | `play` |
| 620 | `play.privateIncome` | `seasonBoundary` | `play` |
| 630 | `play.livelihoodSeason` | `seasonBoundary` | `play` |
| 640 | `play.publicOfficeSettle` | `seasonBoundary` | `play` |
| 650 | `play.enterpriseUpgrade` | `seasonBoundary` | `play` |
| 660 | `play.necessities` | `seasonBoundary` | `play` |
| 670 | `play.papacySeason` | `seasonBoundary` | `play` |
| 680 | `play.abbeySeason` | `seasonBoundary` | `play` |
| 690 | `play.householdStandards` | `seasonBoundary` | `play` |
| 700 | `play.retainers` | `seasonBoundary` | `play` |
| 710 | `play.enterpriseLabor` | `seasonBoundary` | `play` |
| 720 | `play.education` | `seasonBoundary` | `play` |
| 730 | `play.prestige` | `seasonBoundary` | `play` |
| 731 | `play.rankPrestigeYear` | `newYear` | `play` |
| 740 | `play.piety` | `seasonBoundary` | `play` |
| 741 | `play.councilEnsure` | `seasonBoundary` | `play` |
| 742 | `play.parliamentEnsure` | `seasonBoundary` | `play` |
| 743 | `play.autoBuild` | `seasonBoundary` | `play` |
| 750 | `play.realmPolicy` | `seasonBoundary` | `play` |
| 760 | `play.reinforcementUpkeep` | `seasonBoundary` | `play` |
| 770 | `play.techSeason` | `seasonBoundary` | `play` |
| 780 | `play.warSeason` | `seasonBoundary` | `play` |
| 790 | `play.devastation` | `seasonBoundary` | `play` |
| 800 | `play.holyWarSeason` | `seasonBoundary` | `play` |
| 810 | `play.sacredCustody` | `seasonBoundary` | `play` |
| 820 | `play.foreignPolicy` | `seasonBoundary` | `play` |
| 830 | `play.financeSeason` | `seasonBoundary` | `play` |
| 840 | `play.fiscalSeason` | `seasonBoundary` | `play` |
| 850 | `play.rivalry` | `seasonBoundary` | `play` |
| 860 | `play.seasonLedger` | `seasonBoundary` | `play` |
| 870 | `play.scheduleSlots` | `seasonBoundary` | `play` |
| 880 | `play.financeYear` | `newYear` | `play` |
| 890 | `play.worldYear` | `newYear` | `play` |
| 900 | `play.authorityYear` | `newYear` | `play` |
| 910 | `play.storyYear` | `newYear` | `play` |
| 920 | `play.tournamentSeason` | `seasonBoundary` | `play` |
| 930 | `play.autosave` | `seasonBoundary` | `play` |
| 940 | `play.yearlyLife` | `newYear` | `play` |
| 950 | `play.yearlyDeath` | `newYear` | `play` |
| 960 | `play.fiscalDay` | `daily` | `play` |
| 970 | `play.births` | `daily` | `play` |
| 980 | `play.federatePrepare` | `daily` | `play` |
| 990 | `play.mobile` | `daily` | `play` |
| 1000 | `play.armies` | `daily` | `play` |
| 1010 | `play.federates` | `daily` | `play` |
| 1020 | `play.storyDay` | `daily` | `play` |
| 1030 | `play.holyWarDay` | `daily` | `play` |
| 1040 | `play.tournamentReconcile` | `daily` | `play` |
| 1050 | `play.travel` | `daily` | `play` |
| 1060 | `play.religiousActivity` | `daily` | `play` |
| 1070 | `play.tournamentTick` | `daily` | `play` |
| 1080 | `play.giftDelivery` | `daily` | `play` |
| 1090 | `play.peakTitle` | `daily` | `play` |
| 1100 | `play.freedom` | `daily` | `play` |
| 1110 | `play.householdServiceAfterTravel` | `daily` | `play` |
| 1120 | `play.tenure` | `daily` | `play` |
| 1130 | `play.serfStory` | `daily` | `play` |
| 1140 | `play.serfNeighbor` | `daily` | `play` |
| 1150 | `play.educationStory` | `daily` | `play` |
| 1160 | `play.pickEvents` | `daily` | `play` |
| 1170 | `play.refresh` | `daily` | `play` |
| 1180 | `play.dispatchEvents` | `daily` | `play` |
| 1190 | `play.afterEvents` | `daily` | `play` |
| 1200 | `play.complete` | `daily` | `play` |

`daily-phases-parity.spec.js` pins complete-state SHA-256, serialized byte count,
RNG, UID, date, result, refresh and autosave checkpoints from the former loop for
fixed-seed play and observe campaigns. Each stages ordinary, seasonal and annual
dates directly and advances only three days. The complete-state digest follows
property order, so creating a state field in a different place changes it without
changing play; the spec also pins a digest of the same state with sorted keys, and
when only the first one moves the pinned value is refreshed in the same change.
`daily-phase-registry.spec.js`
checks this phase list, registration and dispatch guards, preflight purity,
deed/travel focus branches, event completion and refresh options, mortality
exits and reviewed engine-id counts. These bounded checks do not
establish longer-campaign, visual, package or device acceptance.

## Daily time, focuses, and deeds

**Time is daily** (`G.passDay` in main.js): 90-day seasons, 360-day years; `state.turn`
counts days. Each day the player's **focus** ticks (`FB.focuses` — continuous
activities with per-day rates); **instants** (`FB.instants`) are one-shot deeds that normally
spend the day or open the interface where a final action is chosen, and may use day-based
cooldowns (`cd`). For tier 0 serfs, `FB.tenureDay` checks customary duties and presents at most
one due tenure decision per 90-day season (`lastPresentedSeasonKey`), ensuring regular cycles
without flooding the daily event flow. The Deeds panel presents this as a strong
two-kind contract: **Daily Focus** repeats automatically whenever a day passes, while
**one-time deeds** are chosen once. Immediate and choice-backed deed buttons use different
border accents; their supplementary **Resolves now** / **Opens choices…** timing and action
description follow the shared card-details convention (hover/focus side tooltip on desktop,
`?` disclosure on touch/tablet), keeping the button face to one prominent action line. Thus
an immediate deed is visibly different from picker-backed deeds such as Go into town and the
serf-only Desperate measures. A picker opener is not itself a
completed deed: cancelling leaves the tutorial step unfinished, while confirming the
eventual day-spending choice completes it.
The browser-local `uiPrefs.groupDeedsByActionType` option keeps Daily Focus first but
replaces the five thematic deed sections with direct one-shot/recurring deeds, personal
decisions, and ruler decisions. Immediate and no-day actions default to the direct section,
choice-backed actions default to personal decisions, and `layoutGroup` records authored
exceptions such as raids and realm governance.

The five live-clock intervals remain ordered slowest to fastest. A browser with no valid
preference starts at the fastest interval; changing speed through Settings or the `−`/`+`
keys updates `uiPrefs.speedIdx` in `fb_ui`, so the choice survives reloads without entering
campaign state or affecting deterministic simulation.

The active tenure saves a semantic nearest-duty pointer (`nextDutyId`, `nextDutyTurn`,
conditional marker, and bounded list index). Formation, deterministic normalization, schedule
resolution, conditional-duty change, amendment, closure, and replacement are the normal
recompute boundaries. Ordinary days compare the current turn with that pointer before inspecting a
duty or the event queue; the realm-wide wartime check is bounded to a weekly wake turn. A visible
due duty interrupts on its exact day through the normal event modal, while an autoresolved duty
records its receipt and allows manual flow or fast-forward to continue. Existing fast-forward
refresh coalescing performs one presentation flush at completion.

Regional serf packages reuse that scheduler without changing Toil. Pastoral steppe and
Norse coastal households each carry three two-year duties (1.5 due slots per campaign
year); woodland households carry four (2 slots per campaign year). Every duty keeps the
720-day interval and authored first-due calendar recipe, while the existing one-per-season
ceiling remains authoritative. Their contextual work labels do not alter wage, gain,
health risk, elapsed days, eligibility, skill training, or RNG order.
An existing pending authority review is checked at the same bounded daily tenure boundary
before ordinary duties. Reviews coalesce during a 360-day cooldown and queue once when
eligible; they do not scan world realms or consume RNG. An accepted additional duty recurs
every 1,440 days and first falls in its authored season at least 180 days later. A commuted
duty retains its saved next due turn and original interval, and its code-queued event still
counts against the ordinary one-per-season presentation ceiling.
Freedom offers last 180 days and measure their 360-day petition cooldown from creation.
Creating, reopening, or declining an offer spends no day. Acceptance spends one day.
The highest-Standing offer includes 90 days of final service: its price is charged once,
ordinary tenure duties remain possible, and `FB.freedomDay` completes freedom on the exact
saved turn. The daily post-calendar order runs `freedomDay` immediately before
`tenureDay`, so a completed service term cannot queue another duty that day. The same
pre-selection phase then runs `FB.reconcileSerfStory` and
`FB.reconcileSerfNeighborConsequence` before `FB.pickDailyEvents`; therefore an Old Custom
officer bridge or due neighbor reckoning is queued, and stale participant state is cleared,
before ordinary queue validation or random selection.

The baseline focus and deed records keep their metadata, audiences and routine work in
`data/actions.js`. `js/actions.js` owns the handler registries, which keep only ids,
protected guards and the transactions and sheets that stay in the engine, and validates
and projects those records into the compatible `FB.focuses` / `FB.instants` shapes. Every
baseline id, order, and handler binding is protected. Catalogue orders are unique; the
baseline orders run from zero, with the command focuses placed after them.
Late antique city, church, council, office and station deeds follow the existing
baseline records with unique orders. Static institutional descriptions belong to
the data catalogue so validation and both disclosure layouts share their source.
Fixed cooldowns, technology
requirements, group, and explicit `immediate` / `no_day` / `choices` flow are data; day
consumption, deferred cooldowns, compatibility aliases, modal behavior, callbacks, and RNG
remain handler capabilities. `FB.rebuildActionCatalogs` replaces both projections and their
id indexes atomically, so even a same-length catalogue replacement cannot retain a stale
focus or deed. Phase 4B accepts partial runtime-mod overrides for baseline ids:
presentation, order, deed group, alternate-layout group, fixed cooldown, technology requirements, and bounded
static eligibility, and a replacement visibility record. Data rules compose with the
handler's named protected guards: an override can narrow an action, or widen it by
replacing its shipped visibility, but never past those guards. Handler callbacks, UI
flow, day consumption, dynamic cooldowns, and every baseline id remain protected.

Static conditions share one pure vocabulary in js/action_conditions.js
(`FB.actionConditions`): focus and deed visibility and eligibility, deeds-section
availability and action roles validate and match through the same registered fields.
Besides the original station, age, career, trait, faith, culture and flag fields it
covers several station permissions at once, careers worked past apprenticeship, a
career's primary role, temporary levy service, household service and an appointment
ready to work, a see, an abbey, a church office (or specifically an abbey or a see)
held alone, papal office,
excommunication, sovereignty, a least number of vassals, a running plot, a ruler's
contingent, a great holy war host, riding with a liege at war, heading a following
(`any`, `commanded`, `coalition` or `none`), a rank held without land, Standing
progression, serving afield, and `anyOf` alternatives. The player's own war stays
`atWar`. The dated context fields (`bookmarksAny`, `erasAny`, `yearMin`, `yearMax`,
`culturesAny`, `cultureAncestorsAny`, `faithsAny`, `faithAncestorsAny`,
`faithLawsAny`, `governmentFormsAny`, `systemsAll`) read a context record: the
player's start, year, culture, faith, era and home government form for actions, and
the household's own question for tenure archetype selectors, which match their
shared fields through the same code. `FB.actionRoles(state)` returns the player's
overlapping roles from `FBDATA.actionRoles` (characters.md, Action roles) and
`rolesAny`/`rolesNone` read them. The commoner and career focuses and the noble,
ruler, church and situational focuses below decide their lists through these fields,
so no built-in focus keeps a `show` of its own; the commoner devotion and rest, the
role versions of devotion and rest, the command focuses and the commoner work focuses
read roles. Every built-in deed (work and life, faith and church, realm and war, and
the government and sheet deeds, below) likewise takes who is offered it from its data
visibility and eligibility; a handler keeps a check only as a named protected guard
(docs/MODDING.md, Protected deed guards), which data can narrow but never widen.
Reading a condition never draws RNG, allocates ids or changes the campaign; the role
answer is kept for the day unless rank, holdings, trade, liege, live rules, the rank
held without land or the headed following change, and a mod that changes the role
table clears it.

The routine tables in data/actions.js are laid out in labelled blocks by kind of
action (commoner and career focuses; noble, ruler, church and situational focuses;
devotion and rest by role; command focuses; work and life, faith and church, and realm
and war deeds), and `FBDATA.focusDefaults` holds labelled blocks in default order.
Technology impact is none: the vocabulary and roles change no current list or
eligibility.

The commoner and career focuses (study, play, rest, pray, toil, militia, work_land,
market, keep_house, craft_work, trade_run, keep_records, practice_physic,
scholarly_work, drill, stand_guard, copy_books and serve_church) have no `show`,
`tick`, `gain` or `desc` callback. Each data record declares its audience in
`visibility`, `contexts` (home and/or afield; home when omitted), `childhood` (offered
before 16) and `duesNote` (the serf's dues reminder), and its work in
`focusRoutines`. The serf's harvest with its injury roll, household service work and
trading profit are the `serfHarvest`, `householdService` and `stockTrading`
operations in the commoner block of the focus operation registry. They read their
numbers from `actionPolicies.toil` and `actionPolicies.trade_run`, and draw
randomness in the former order: the harvest wage, then the injury chance; trading pays
its expected profit and draws only its Stewardship training roll. While an active appointment does the
day's work, `householdService` stops the rest of the Toil routine, its gain, preview
and guard, and the vocational multiplier. Protected guards remain in engine code:
`keep_records` also reads `actionPolicies.keep_records.professions`, a suspended
appointment blocks Toil with its reason, and the household service phase credits work
only under Toil. A built-in focus override may replace these visibility records but
cannot widen past the guards.

`FB.defaultFocus` takes the focus named by the first `FBDATA.focusDefaults` record
whose conditions pass. Two records come first: an adult leader of a following rides
among the columns, and an adult holding a rank without land below gentle rank attends
the lord's hall (Leaders and landless court figures below). The remaining shipped
records reproduce the former chain in order: childhood study, drill afield, Toil for
a workable service appointment, the abbey or
see held alone, rule for the landed, the manor for gentry, cloister and clergy work,
militia during levy service, the learned careers' own focuses, then the primary
career role's work, with courtly graces for a gentlewoman and the household for
other women in place of martial training. If the wanted focus is not offered, the
`fallback_focus` rule and then the first offered built-in focus apply as before.
Technology impact is none: the records reproduce the former lists, defaults, yields,
training and injury rolls exactly and gate nothing new.

Devotion and rest by role. Keep the faith (`pray`) and Rest and mend (`rest`) are the
commoner versions and stay unchanged for commoners. Each other role keeps its own
devotion and rest as a declarative focus with its own routine, offered to mutually
exclusive audiences:

- A landed ruler keeps the court's devotions (piety, a little prestige and Standing
  with the head of the faith, or else the local bishop) and hunts with the court
  (health, a little prestige and a small Martial chance).
- Gentry without land lead the household's prayers (piety and Standing with their lord
  or patron) and ride to the hunt (health, less prestige and the same Martial chance).
- A church officeholder, or clergy and cloistered people who do not rule, keep the
  hours of prayer (more piety, a Learning chance and Standing with the local bishop)
  and withdraw in retreat (health and a little piety).
- A leader of a following without land leads the camp's rites before the faith's own
  deity (piety and a little prestige) and rests in camp (health, and member support
  where the following keeps it, through the same memberSupport step as Hold council
  with the commanders, so captains and the player are left out).

The Standing steps never create a person and do nothing when nobody holds the role.
`FBDATA.focusSuccessors` lists, for each role's version, the focuses it replaces.
When the current focus is not offered, `FB.validateFocus` takes the first successor
whose conditions pass and whose focus is offered, then tries the focus held before
service and its successor, and only then `FB.defaultFocus`. So a save that held pray
as gentry loads into the household's prayers, and a ruler who loses the last holding
returns to the version of the new role. Successor resolution and previews are pure;
the routines keep the ordinary daily tick, and no automation chooses these focuses.
Technology impact is none (`role_devotion_and_rest`): no discovery opens or closes
prayer, a hunt, a retreat or rest in camp.

Noble, ruler, church and situational focuses are data. Manage the manor, Attend the
lord's hall, Cultivate the court, Train at arms, Lead the host, Advance the plot,
Shepherd the diocese, Administer the temporalities, Govern the demesne, Patronize
scholars and Keep your followers company have no engine show, tick, gain or
description function and no handler guard. Each record's `visibility` states who
is offered it with the shared condition fields: gentry rank for the manor and the
lord's hall; an adult gentle woman for the court; an adult gentle man who holds land
or does not work an arms career for Train at arms (the lord's hall, the court and Train
at arms also open to a rank held without land, below); the player's own war, a great
holy war host, a ruler's contingent, riding with a liege at war or heading a following
for Lead the host; an adult with a running plot for Advance the plot; a see for the two
diocesan focuses; land beyond a church office alone for Govern; adult land holders for
Patronize; adults with sworn followers who head no following for Keep your followers
company. Their daily work is their `focusRoutines` record. The only engine check left
is the applies test of the `fieldCommand` step: Lead the host is offered only while the
player has a host to lead. Three operation kinds in the registry's
noble, ruler, church and situational block keep trusted algorithms in the engine:
`fieldCommand` (a day in the player's own war counts toward the next field battle; a
great holy war host has no patron; otherwise the commissioning ruler's or the liege's
Standing rises, or, for the head of a following with none of those, the following's
hosts are steadied as `hostReadiness` does; then the training roll), `plotProgress` (the player's plot gains power,
may be discovered and springs its event, through the intrigue engine for a hostile
plot, with the training roll after the power gain only on the days the plot works) and
`researchPatronage` (research step arithmetic into the national account, banked while
no technology is under way). Lists, yields, Standing, research, plot progress and the
order of every draw are unchanged. A description in braces reads named values from the
focus's routine, or the resolved variant's routine (below): its seasonal gains, the first standing step's amount and recipient,
and what each operation describes (the kind of command and the rank a field victory may
win, the plot's power and need, the nation's current technology). Former
`actionPolicies.lead_host` and `actionPolicies.scheming` records in older mods are
copied onto the operation's step at import. Technology impact is none: availability
and work did not change.

Government and sheet deeds. Governance, the Estates, the Royal Council, councils and
senates, offices and legitimacy, local kingship, the elective crown, public
administration, provincial continuity, the mobile coalition, ecclesiastical and civic
government, the civic constitution, the local assembly and the early kingdom keep
their sheets and run functions in the engine. Their label, description, section and
visibility are data. Visibility reads government condition fields, each a pure read of
the module that owns the government or institution (`governanceEligible`,
`estatesSeat`, `cityInstitutions`, `localKingship`, `electiveSelection`,
`electiveConversion`, `communityAssembly`, `localFollowing`,
`ecclesiasticalGovernment`, `civicGovernment`, `civicConstitution`, `royalKingdom`,
`provincialContinuity`), a station (`isRoyal` for the council; `rulesRealm` with an
elective conversion) or, for offices and public administration, the deed's systems
alone. A handler without `show` is shown wherever its data allows. A handler may keep
one named protected `guard` instead, which data can never widen: the ecclesiastical
government deed needs an existing court to review. The deeds shown, their blocked
reasons, order and sections are unchanged, and the lists match the recorded baseline.
Technology impact is none: availability moved into data without changing who sees a
deed.

Work and life deeds offer from data. Every deed in the work and life section, the
travel and follower deeds included, takes who is offered it from its data visibility
and eligibility records. A handler `show` or `can` remains only as a protected guard,
the state the deed's own transaction, sheet or picker cannot run without (a rival to
scheme against, a journey under way, a plot not yet begun); docs/MODDING.md lists them
under Protected deed guards and `FB.deeds.guards(id)` reports them. Data can narrow a
guarded deed but never shows it past its guard. Three condition fields serve these
records: `roleStanding` (Standing with the friend, rival, priest or lord within a
range, false with nobody in the role), `settlementsHere` and `heldCaptive`. Go into
town keeps its disabled reason, "Only wilderness here.", as data eligibility text. The same
deeds are shown with the same disabled reasons, in the same order, for every start and
role. Technology impact is none: availability only moved from code to data.

Period, culture and role variants. A focus or deed record may list `variants`, each
with an id, a selector over the dated context fields plus `rolesAny`/`rolesNone`,
and replacement wording, symbol, Play button scene and, where the record's work is
data, numbers: a focus routine, a declarative focus's seasonal, daily and training
values, a declarative or routine deed's costs and effects, or the event a deed
opens or queues. The catalogue builds each variant's merged work once and validates
it like an authored record. Every read resolves the first variant whose selector the
player meets, otherwise the base record: the projected focus's preview, gain and
tick, the deed's availability cost, preview and run, `FB.focusLabel`,
`FB.focusDescription`, the deed label and details, the Play button scene and the
shortcut labels, so a preview always matches what the day pays. Resolution reads the
campaign only (`FB.actionVariant(state, kind, id)`), draws no RNG and is never saved;
saved focus ids, cooldown keys and `focusBack` keep naming the record, and a record
without variants takes the same path as before. Records whose work still runs in the
engine accept wording, symbol and scene variants until their work becomes data.
Dated authoring lives in `data/actions_<date>.js` (one `FBDATA.datedActions` table
per bookmark date, merged once in load order before the first catalogue) with the
events those records queue in `data/events_actions_<date>.js`.
Mods append variants by id, replace their own and cannot replace a shipped one
(MODDING.md, Focus and deed variants). Technology impact is none: variants change how
existing work is described and priced, not who may do it.

Phase 4C adds new mod deeds only through the fixed `declarative_deed` adapter. They are
manual-only, cannot open or defer UI, and derive their visible timing from a required
`spendsDay` boolean. One pure status record supplies visibility, the disabled reason, fixed
resource costs, and exact effects. Execution rechecks that record, applies its transaction
once, stamps cooldown and tutorial completion, and only then invokes the existing
`passDay({skipFocus:true})` path when requested. A no-day deed completes at return; there is
no new in-flight save state.

Phase 4D similarly admits new focus ids only through the fixed `declarative_focus`
adapter. A complete record declares home and/or afield context plus at least one bounded
seasonal resource yield, daily health change, or seeded seasonal skill-training chance.
One pure status projection owns visibility, disabled eligibility and technology reasons,
and the exact preview; the daily tick consumes those same authored values. Resource yields
are divided across 90 days, health clamps daily, and skill chances use the saved RNG in
fixed `dip`, `mar`, `ste`, `int`, `lea` order. New focuses are manual-only: no automation
chooses them, and default selection takes one only when a `FBDATA.focusDefaults` record
names it or it opts into `fallback_focus`. Removing an active definition falls back to the
ordinary built-in default without consuming RNG or clearing unrelated action state.

Phase 4E exposes two individually registered capabilities without opening the handler
boundary. A `resource_choice` declarative deed derives `choices` flow from one to 12 fixed
transactions. Opening, cancelling, and mobile Back are state-free; confirmation rechecks
the deed and choice before applying one transaction, then uses the existing cooldown,
tutorial, and optional day-spend sequence. There is no saved in-flight picker record.
`fallback_focus` is the only automated focus capability: after the normal role focus fails,
eligible opt-in definitions compete by fixed score, then action order and id, before the
ordinary built-in fallback. Status and score projection are pure and consume no RNG.

The full deed-list API resolves visible definitions in one linear pass. The Deeds panel
may request visibility-only entries for collapsed accordion groups, postponing cooldown,
technology, and other eligibility work until those controls are opened.
Daily focus validation likewise requests availability only. Mechanical preview ledgers and
seasonal projections are presentation data and are materialized only for an explicit focus
status or the open Deeds panel, never merely to let the active focus advance another day.

Fast-forward uses the same daily discovery and military calculations as normal play.
Maternal-custom discovery batches contact reads only within each synchronous pass;
recruitment likewise indexes hosts by county for that projection. Faith/culture graph
reads reuse revision-checked compiled records without scanning generated identity tables
on every lookup. These optimizations preserve day ordering and RNG consumption; none
changes the fast-forward frame budget or keeps military/contact results across days.
Focus-based skill training applies the shared
`balance.focusSkillGainRate` multiplier (0.75 by default) to its seasonal chance; other
focus outcomes and non-focus skill gains are unaffected. Martial *training* foci (`militia`, `drill`,
`stand_guard`, `train_arms`) are male-only; women instead get `keep_house` (tier ≤ 2,
household thrift into coin) and `courtly_graces` (tier ≥ 2, Standing with the liege and courtly polish), and
the shipped `FBDATA.focusDefaults` records map female characters to them. Generic and vocational arms work are
mutually exclusive: temporary levy service retains `militia`; an active Soldiering career
at tiers 1–2 substitutes `drill` and `stand_guard`; and at landed tier 3+ the former career
becomes biography and `train_arms` returns. The one exception: while a woman is *afield*
in the *Sweet Polly Oliver* disguise chain (`afield()` in actions.js — any `polly_*` flag set),
`listFocuses` offers only focuses whose `contexts` include afield — `drill`, `rest`,
`pray` — and the `afield_drill` default picks `drill`, so it trains her martial like any recruit; see [events.md](events.md). War *leadership* foci and deeds
(`lead_host`, `muster_host`, `hire_mercs`, `declare_war`) are deliberately NOT gated —
see [characters.md](characters.md) for the chatelaine model. Season boundaries apply upkeep/taxes, run the
player war tick, and pre-roll 1–2 random event "slot days" (`state.slotDays`); new years run
`FB.worldTick` + mortality. Days auto-advance on an adjustable interval (`G.SPEEDS` /
`G.setSpeed`, +/- keys or menu → Settings) while unpaused (`G.paused` / `G.togglePause`); death, succession,
load, skip, a hidden tab, and — on phone-sized screens — window blur all re-pause. The ticker is gated by open event
modals/dialogs.

The browser-local Automatically resume after events setting (autoResumeAfterEvents in fb_ui) defaults to disabled. Older preferences without a boolean value use that default; explicitly saved true and false values are preserved. With the setting disabled, resolving the final event modal leaves time paused until the player uses Play.

Enabling it resumes time regardless of whether normal flow, fast-forward, or a manual pause
reached the event; the first-event
hint reflects this preference. An autoresolved batch opens no modal and preserves its caller's pause state.
An ordinary daily batch containing only household resource effects reuses the
normal revision/signature-based promotion check and skips global ruler
synchronization. Season boundaries, visible decisions, custom or unknown effects,
named chance handlers, travel, and non-tick callers retain full reconciliation.
Death and pending marriage handling still run after every completed batch.
`G.skipAhead` fast-forwards until an event/season/death.
Starting a fast-forward counts as letting the days flow for first-life guidance, even when
the player has not previously used Play.
It still executes the authoritative daily tick for every date, but invariant
repair work is retained between relevant mutations. Political courts key off
the realm revision plus compact Standing, commerce, council, relationship, and
modifier inputs, so an eligible landed court is not rebuilt, territorially
rescanned, and adjacency-rescored on every unchanged day. Institutions
track revisions of their owned stores and fingerprint external council and
guild inputs, then wake at the exact next term, cooldown, privilege, or
mistreatment deadline. Stable Papal and religious offices bypass their full
repair until an election or vacancy is due, while idle great-holy-war
eligibility sleeps until its next authored date or restored-head deadline and
wakes early on sacred-control changes. Scripted history likewise retains its
next due date, and materialized ruler synchronization reuses each ruler
projection within a pass. These retained paths never batch RNG-bearing
mechanics or move expiry boundaries; focus, travel, armies, events, and dated
transitions keep their ordinary per-day order. The player-facing skip is
frame-sliced between the phases of a day, to a budget of 12 milliseconds, or 40 inside
a seasonal phase that is done in pieces (and at most six days per frame as a
coarse-timer safeguard), with per-day UI refresh requests,
political-map base
rebuilds, canvas renders, transient Chronicle-news toasts, and the replaceable
autoresolve receipt toast deferred until the burst ends. Completion refreshes
the lightweight date, resources, controls, and incremental Chronicle while
retaining the mounted panel tree. If Deeds is open, its already-mounted deed
rows receive one status-only cooldown and eligibility pass; the same pass runs
at most every seven game days during ordinary flowing time. It does not turn a
large data-driven Deeds catalogue into a synchronous end-of-skip rebuild, and
it reuses that pass's visibility result without materializing deed previews.
Rank-up launchers contribute only a rung check and static description to this pass;
freedom, manor, barony, county, and higher-dignity status is derived only when the
player requests the corresponding review sheet and is rechecked on confirmation.
An active title lapse likewise reuses its last territorial check between mutations and
wakes only on its exact warning or demotion day, rather than rescanning de jure substance
on every skipped day.
At the Winter-to-Spring boundary, realm AI builds one pass-local index of active wars and
alliances, then memoizes defensive strength until a conquest, succession, breakaway, or new
conflict invalidates it. Candidate wars, raids, breakaways, and marriage alliances therefore
do not repeat whole-realm political scans. Stable royal houses keep the succession order their
last mutation established instead of rebuilding every accumulated generation each Spring; a
death or other succession mutation refreshes only that house, using one parent index so the work
is linear in its saved members rather than a whole-tree scan for every dead branch. That repair
derives an unsaved living-court frontier and current-consort lookup, so later annual court fill
and mortality ignore accumulated dead generations entirely. The court pass also returns an
unsaved set of unrelated courtiers whose mortality it settled, letting the following player-family
pass skip them without repeating the retention classification. The player's annual mortality pass
reuses its one reverse-family-link snapshot for household residency, and household enumeration
uses that same derived spouse index rather than rescanning every character for a few descendants.
It reads market hardship once and skips equipment resolution for characters without a household
loadout. The Papal
claimant is resolved only for the Papacy's territorial realm, and that read trusts the normalized
Papacy model instead of repairing every Catholic sovereign for each realm considered. A consistory
also builds reverse spouse links once for its all-character eligibility sweep rather than once per
candidate. These are derived, unsaved optimizations; mutation order, random draws, and annual
outcomes remain authoritative and unchanged.
The annual population pass similarly computes each county's population, capacity, occupation,
and market-shock status once, and each owner's war status once. Natural growth and conserved
adjacency migration share that snapshot rather than repeating capacity and conflict scans for
every neighboring edge. Natural change uses stable largest-remainder apportionment over each
county's saved culture-faith communities. Proposed migration edges are grouped by source while
they are created; after stable capping, each source apportions its total outflow once and sends
those exact cohorts across canonically ordered edges. Destination counties receive the same
identities, the migration ledger remains world-sum zero, county floors hold, and the pass consumes
no RNG. Explicit county faith-conversion and culture-assimilation projects then resolve once in
canonical county order, carrying sub-threshold fractional work and transferring only whole people
inside the unchanged county total. The demographic work stays bounded by counties, adjacency
edges, and live community records rather than individual people.
Annual AI construction snapshots direct holdings once before development grants begin, preventing
each grant's cache invalidation from forcing another complete map ownership rebuild.
Mounted disabled deeds with a known standard or system-specific readiness turn
are the narrow deadline exception: if a cooldown expires between general passes,
only the due row is patched on the exact day. Large raid, conquest, holy-war,
intrigue, diplomacy, and land-management catalogues remain deferred until the
player opens their picker.
Only a rare change in deed visibility promotes the pass to an exact render.
Chronicle entries are still recorded on their exact simulation day; only the last five notices that
the live toast rail could have retained are rendered afterward. This keeps input
and painting responsive without making
wall-clock timing part of simulation state. A coachmark raised during an active
burst still pauses it immediately, and an already-open lesson keeps the skip
from starting until the player dismisses it.

Focus defaults are role-first. A landed adult defaults to `govern`, gentry to
`manage_manor`, and only serfs/commoners default from their vocation. Hands-on
soldier, craft, trade, and clerical foci stop at tier 2. An already-active Sweet
Polly disguise remains the deliberate exception until its chain ends; promotion
also ends tier-1–2 travel immediately.

Personal social attention is independent of the daily focus. On every ordinary player day,
`FB.tickSocialAttention` adds the fixed `balance.socialAttentionDailyOpinion` to the
assigned character's existing Standing, including a day filled by an instant deed. It does
not tick in Observe mode. At home it advances only for a locally resident target;
while traveling it remains paused on outbound and return roads and advances after
arrival only when the target resides in the traveler’s current county. The removed `court_suitor`
focus is accepted only as old-save input: restore converts it to attention on the current
suitor and selects a normal valid focus.

Gift couriers are independent of the player’s personal journey and focus. After the
calendar advances, `FB.giftDeliveryTick` runs exactly once beside `FB.travelTick` on each
ordinary player day. It advances every in-flight recipient concurrently, including a day
spent dispatching another gift. Observe mode never ticks, delivers, fails, or returns a
player courier.

The campaign's origin is saved as
`state.start:{id,year,season,day}` and its current calendar remains
`state.date:{year,season,day}`. New lives copy both from the selected bookmark; old
version-3 saves without `state.start` are interpreted as Spring day 1, 867. Duration
and start-relative display use this origin. Turn-based future dates such as pact
expiry are converted relative to the current saved date, rather than assuming turn
zero was 867.

`FB.worldTick` also runs `FB.rulerAgencyYearly` once per New Year. It repairs
generation-stamped aims, updates only structural ruler relations, advances the
bounded managed-family ambitions, maintains at most three rebel-sponsorship
records, and may queue at most one relevant ruler approach plus one family
request. A single cached breadth-first county walk supplies every player-distance
gate for that pass. No agency work runs daily, and Observe mode updates AI-to-AI
aims, relations, and rebel support without queuing player decisions.

Bookmark scripted history is checked after every calendar advance in both play and
Observe mode. A legacy `{year,...}` entry is due on Spring day 1 and retains its
existing flag and durable-message keys. Entries with `season` or `day` must also
have a stable `id`; their once-only flag and message identity combine that id with
the bookmark id, allowing exact dates without array-position identities.
The same daily post-calendar phase runs `FB.religiousHeadRecoveryTick`. It is inert
without an eligible vacancy; once a saved vacancy is 360 days old it can restore a
qualified AI-controlled seat or assign the strongest eligible AI claimant in stable
order, including in Observe mode.
The same phase runs `FB.guildMonopolyTick` before any season-boundary income, so a
charter whose saved `endTurn` equals the new turn expires without contributing to that
day's income. A second idempotent pass after army/holy-war/travel movement catches a
same-day relocation or political invalidation; clearing the slot makes its durable
Chronicle notice one-shot.

At a season boundary `FB.marketSeason` first updates deterministic county production,
demand, two adjacency-flow passes, shocks, and prices. Observe mode runs this same world
market pass without any protagonist settlement. In ordinary play the household then
receives normal landed/property income and livelihood wages before paying locally quoted
station and resident-family necessities. An unpaid share becomes market hardship instead
of a fixed wartime surcharge. Maintained household standards settle next. If their total is
unaffordable, discretionary levels lapse in a stable order until the remainder can be paid.
At landed rank, title-floor living standards remain active and their compulsory remainder
may leave a cash shortfall; surviving luxuries then grant their prestige. Retainer capacity/pay and active
school terms settle after standards, so a lost quarters level can reduce service capacity
before contracts are paid. Unaffordable schooling pauses for that term. Any live player
host then pays its full composition-based logistics as an already-incurred obligation,
which may push the household purse below zero,
before the ordinary war and great holy-war seasonal drivers run. Then
`FB.financeSeason` collects assigned revenues and processes loans and passive trade partnerships
in stable numeric-id order. The measured season ledger closes after those contracts. At a
new year `FB.financeYear` then moves the price index and revalues any positive remaining coin before
`FB.worldTick`, autosave, and yearly life. The revaluation is visible immediately in
Finance but enters the following season's measured net. `economy.lastYear` prevents a
loaded spring save from applying the annual step twice.

An observe mode (`G.observe`, New Game → 👁 Observe) strips `passDay` to the
calendar, the yearly world tick, and daily army marches — no focus, upkeep,
mortality, births, events, or autosaves — while the UI hides the player chrome
(`body.observing`) and every world-news gate opens to the chronicle. Settings
while observing (`G.obsQuiet` / `G.obsBare`) silence the news toasts or hide
the Land & Chronicle panel entirely (`body.observing.obshidepanel`).

An optional Automation mode (`G.auto`, Z key / ⚙ button, persisted to localStorage)
silently resolves event categories via `autoResolve` in ui.js, logging outcomes to the
chronicle — fast-forward rolls through them. Four independent switches: `minor`
(everyday slot-day happenings), `major` (once-in-a-life and story events), `war`
(musters, war councils, tribute envoys, battle reports — hosts still raise, march,
and fight on the map by their own rules), and `all`, which resolves every event and
stops only for death and the succession screen. Short of `all`, three guards keep
choices human: an event whose worst outcome could drop the player to 0 health is
always shown (`worstWound` in ui.js), and so is any event offering the naming of an
heir (`hasHeirPick`) or a title/independence choice (`hasTitleChoice`); under `all` a
`pickHeir` effect instead names the first in line
silently (`UI.autoResolving`). A separate three-way host command (`G.auto.hosts`:
manual / defensive / offensive) automates the war host's marches — see
[war.md](war.md). A route canceled by choosing manual control remains idle rather than
becoming a persistent hand-issued halt, so choosing an automated stance again takes effect
on the next daily tick whether time is flowing normally or fast-forwarding.
`G.auto.hostResupply` independently controls the default-on low-supply
return for defensive and offensive host command. It sends an automated host toward friendly
territory at one week of projected supply or when empty, then keeps it refitting through the
normal low-supply threshold. It never moves a manually controlled host. Death is never
delegated: the succession screen takes no auto-focus, so a stray Space/Enter cannot sign the
succession for the first heir.
The mode can also auto-raise the cheapest building. A sovereign player may separately
enable automatic research and choose either cheapest-first or a preferred domain;
`FB.autoResearch` fills every open national slot immediately and after completions
without consuming RNG. A preferred domain falls back to the cheapest eligible technology
elsewhere when necessary. The enabled state and priority live in the existing
`fb_automation` localStorage preference. Vassals cannot choose or automate their
sovereign's projects, though eligible vassals can advocate one project annually.
The Automation sheet filters these persistent preferences through the current
role: host commands appear for landed rulers or a protagonist with an actual
war/host commitment, auto-building appears only at landed rank, and research
controls appear only for a sovereign ruler. A landed vassal sees only the
explanation that the sovereign directs research. Hidden settings remain saved
for a later eligible life but do not light the Automation checkmark while they
are inaccessible.
Event-data `cooldown` stays in
seasons — the engine multiplies by 90.

Related: [events.md](events.md) for the event interpreter, [war.md](war.md) for the
seasonal war tick, and [finance.md](finance.md) for contract and annual price processing.

Season boundaries also run `FB.livelihoodSeason`: wages from resident household members,
profits from staffed enterprises, and learned household piety enter the same measured
season ledger as focus income and upkeep. `FB.householdStandardsSeason` follows it, then
retainer settlement, then `FB.educationSeason`, so those household wages can meet standards,
service, and school fees in the disclosed order. `FB.educationSeason` first applies the
saved household education policy to newly eligible or otherwise empty choices, then settles
the resulting live arrangements. Education records one quarter of the
arrangement's annual learning bonus for every paid term. New years run `FB.livelihoodYearly` for
apprenticeship progress and ordinary career experience. All career progression and
enterprise outcomes use the saved RNG.

Learned trainees use that same yearly tick to accumulate vocational years and earn
Lettered after the career's literacy threshold, but neither age sixteen nor accumulated
experience promotes them automatically. Their license and permanent specialty examinations
are explicit one-day actions with fees, seeded pass rolls, and a failed-attempt cooldown.
The learned daily foci are Keep records, Practice physic, and Scholarly work; each reads the
active licensed career and its saved specialty for income, Standing, prestige, or national
research. Landed protagonists retain learned careers as biography but cannot sit exams or
perform their hands-on focus, matching the general tier-3+ livelihood rule.

The same boundary runs `FB.techSeason` once for every living sovereign, including in
Observe mode. Each nation adds `2 + min(4, realm development × 0.04)` research plus
completed technology bonuses to one shared pool. The pool divides evenly across one,
two, or three occupied slots; unused points and completion overflow remain reserve.
Patronage, libraries, and `research` event effects always resolve through the
contributor's current top independent realm. The first day of each year also runs
saved-RNG technology diffusion after prerequisites and permanent exposure are checked.

For a tier-3+ player, the yearly livelihood tick freezes secular career experience
and ordinary vocation work. Clerical vocational years continue solely so religious
standing can advance. Other household workers are unaffected.

An active overland journey (`player.travel`, [travel.md](travel.md)) replaces the
player’s daily focus tick with `FB.travelTick`. County legs take three days by
default and may be shortened by maintained transport at departure. The enterprise
specifically staffed by the traveling player produces
nothing, while other household work, enterprises, contracts, pregnancy, aging,
armies, and world simulation continue. Travel arrivals queue their own encounters;
ordinary random home slot events are consumed but suppressed until the traveler is
home or settled. Personal social attention is presence-aware during the journey:
road days pause it, a co-located destination stay advances it, and returning home
pauses a remote assignment without deleting it. A permanent move still clears
local cultivated relationships, an active courtship, and its assignment.

For an independent count or higher, season boundaries also run
`FB.tickForeignPolicy`. Saved Improve/Provoke assignments adjust neighboring sovereigns’
Standing deterministically after the player’s war tick. On the winter boundary this happens
before `FB.worldTick`, so the new Standing affects that year’s AI declarations; yearly
Standing decay follows in `yearlyLife`.

On every normal day after the calendar advances, `FB.financeDay` resolves dispatched
self-founded trade ventures whose exact saved `dueTurn` has arrived. This is independent
of the season-boundary partnership pass. The resolver stores its sole seeded roll and
result before adding the payout to the current household purse.

Great holy wars use all three existing clock scales without a new timer. The daily
tick records sacred-place control, launches a prepared call on its exact 180th day,
advances or decays objective sieges after field armies march and fight, and checks
resolve/objective/deadline victory. Season boundaries award one service contribution
to every active participant, increment vow service, queue the personal service event
for vassal or unlanded expeditions, and then run `FB.sacredCustodySeason`. Custody
held by the player's realm or a vassal pays 2 piety only while a custodian's sovereign
bloc controls at least one saved site. The new-year world tick runs the saved,
seeded historical call
scheduler before ordinary realm declarations, so campaign participants cannot open a
second war that year.

The call itself queues a wartime announcement event immediately. Launch marks a
second announcement pending; it is queued on the following daily holy-war tick,
after that day's army tick has raised the newly active sovereign hosts. Both use the
ordinary event-modal/autoresolve path, so fast-forward stops on them whenever war
event automation is off.

Observe mode runs the same yearly scheduler, daily host movement, battles, occupation,
repair, and settlement deterministically; it merely suppresses protagonist event
handling. Catholic calls unlock in late 1095 and Sunni calls in 1105. Resolution
starts an 18-year per-faith cooldown; a preparation collapse starts eight years.
An active campaign has an eight-year deadline.

Season boundaries also run `FB.tickRivalry`, for every player, right after
`FB.financeSeason` and before the season ledger closes: it ages recorded hostile contacts,
decays an active feud’s heat, honors post-settlement peace cooldowns, and can have a
slighted NPC declare a rivalry of its own. It moves no gold/prestige/piety, so the measured
season net is unchanged. See [events.md](events.md) for the feud interpreter and
[characters.md](characters.md) for rivalry state and the heir’s legacy-feud choice.

The daily post-calendar phase also runs `FB.modifierTick` beside the guild-monopoly
sweep and before season-boundary income. Records expire exactly when
`state.turn >= endTurn`, so an expiring county contributes neither upkeep nor bonuses at
that boundary. Direct-demesne modifier upkeep settles with household income; campaign
host supply adjustments settle later with the live host bill. See
[modifiers.md](modifiers.md).

Seasonal livelihood accounting includes doctrine benefits: communal worship adds
2 player piety; organized alms appears as a 1-gold expense and grants 1 Popular support
only when funds after wages cover it. Shared craft knowledge raises positive wages
of household workers who follow that culture by 10%, leaving enterprise revenue
and apprentice costs unchanged. See [doctrines.md](doctrines.md) for discovery,
inheritance, and the four explicit ungated technology reviews.

Institution daily repair tracks transient revisions for the owned policy, election, privilege, and demand stores, plus their identities and the next exact expiry. Mutating institution APIs invalidate that revision; external career, council, monopoly, faith, and realm inputs remain checked. Bulk saved histories are not serialized on quiet days. Code that edits institution records directly must call `FB.ensureInstitutions` afterward; replacing an entire store is detected automatically. These caches never enter saves.

Any realm or modifier change starts that repair, so on most of those days it finds nothing to do. Its parts ask whether a system is in use only when a record depends on the answer: FB.ensureLocalInstitutions returns an existing ledger as it is, council terms ask only when a term or a confirmation privilege is on record, and a sound royal policy record is kept without asking. The realm and modifier revisions stay in the daily check on purpose. They also bring the days on which changes the check does not name, such as the death of a guild officer, are noticed, and those days are part of the game.

## Calendar and local seasons

The calendar is global. state.date.season counts 0 Spring to 3 Winter for the whole map, the top bar names it, and every date, deadline, due date and season boundary uses it. What a season means is local: each county's climate zone (assigned by its geography base, with optional bookmark overrides) maps the calendar season to a season kind (data/climate.js), and engine rules read the kind's properties instead of the calendar index.

- Armies in the field draw extra supply (balance.supplyWinterDrainMult) when the county they stand in, or the county a provision estimate is for, is in a season of hardship.
- Scheduled games open only in a fair-weather season of the venue's climate; the hosting form lists the dates that qualify for the chosen venue.
- Event triggers name season kinds with seasonKinds, evaluated at the event's county (the player's county unless the event has a location). The legacy index trigger seasons still reads the calendar for older mods.
- Province sheets (the Land panel's County section and the governance county sheet) show the local season with its zone.

FB.localSeason(state, provinceId) returns the kind, FB.seasonKindAt(provinceId, calendarSeason) answers for another calendar season, and FB.localSeasonHas / FB.seasonKindHasAt test a property. Zones and kinds are derived from data and never saved. europe_regional assigns northern_temperate to every county, whose kinds are the calendar's own (Spring is spring, Winter is winter), so 867 and 1066 keep their previous seasons. The 476 bookmark assigns regional climates without changing the shared base. Its Mediterranean dry summers and mild winters, continental winters and arid hot dry summers use ordinary season-kind flags. southern_temperate turns the calendar half a year around. Authored due dates such as a tenure duty's firstDueSeason name calendar seasons, not local kinds. See MODDING.md, Climate zones and season kinds.

### Weather

Seasons also vary from year to year. js/weather.js gives every county one weather kind per season (data/climate.js: drought, fair, wet, storms, hard_frost), chosen by the county's climate zone from its chances for the calendar season. The choice reads a slow field of weather fronts: fronts sit about four seed-grid degrees apart, each lasts about two seasons and the field moves east 1.5 degrees a season, every front carries one value hashed from the campaign's world seed and bookmark (FB.creationScope, the seed source seed-stability work keeps stable), and a county takes the value of the nearest front to its seed point in space and season. Neighbouring counties therefore share weather while each kind still comes up as often as its zone's chance. FB.weatherAt(state, countyId) returns today's kind, FB.weatherForecast(state, countyId) next season's (certain for now) and FB.weatherKindAt any season.

Weather is derived and never saved, and it draws nothing from any random stream. One byte per county holds a season's kinds; the array is built on the first read after a load or a season change (only the current and next season are kept) and dropped when the campaign, world, bookmark or tables change. FB.weatherReset() drops it after an in-place table change. No rule reads weather or its declared effect fields yet, so no simulation result depends on it. This is presentation only and adds no technology-impact entry.

data/climate.js also defines the tables of a weather of the day, which changes every few days on top of the season's: the kinds of day (FBDATA.dayWeatherKinds: clear, rain, storm, snow, frost), their chances in each weather kind (days), the share of rain that falls as snow in each climate zone (snowShare) and the timing (FBDATA.dayWeather). FB.dayWeatherFaults checks them with the climate tables. The march factor of a season sits on its days: clear 0.93, rain and snow 1.41, storm 1.2, frost 0.9. Together with the chances that keeps the average of a drought, a fair season and a hard frost within 5 percent of 1, that of a wet season within 5 percent of 1.35 and that of a season of storms within 5 percent of 1.15. Those are the averages where no snow falls. Falling snow has the factor of rain. Snow on the ground has a marchMult of its own, 1.25, on the clear and frost days after it fell: they come to 1.16 and 1.13, slower than an ordinary day and still better than a snowfall. It moves the average by about 2 percent at most where a zone's snowShare is 0.25 or less and by about 10 percent at most in a snowy winter, so a fair winter there averages 1.12 to 1.14 and a hard frost 1.10 to 1.14. The supply factor of a hard frost sits on its days too: frost 1.3 and snow 1.08, which keeps its average within 5 percent of 1.15 and that of the days of every other season within 5 percent of 1; drought keeps its own 1.1 on every day. The battle factors of wet and stormy seasons sit on their days as well: rain and snow 0.85 for cavalry and horse archers and 0.9 for missile troops, storm 0.85 for horse archers and 0.7 for missile troops. That keeps the averages within 5 percent of 0.9 for all three in a wet season, of 0.85 for missile troops and 0.9 for horse archers in a season of storms, and of 1 everywhere else. See MODDING.md, Climate zones and season kinds.

The sizes of the season's fronts and the numbers of the forecast (how often it is right, and by which skill of the stores keeper) stand in FBDATA.weatherRules, checked by FB.weatherRulesFaults. All of these tables are mod keys: weatherKinds, dayWeatherKinds and climateEpisodes merge by id, dayWeather and weatherRules field by field. js/mods.js checks the merged tables with FB.validateClimateData before anything is applied, then replaces each table and drops the derived weather. They stay out of the mod fingerprint until a mod names them. A weather kind without a row in FBDATA.mapOverlays shows as calm on the map. Opening the tables to mods gates nothing and changes no shipped number, so it adds no technology-impact entry.

js/weather.js works the weather of the day out from these tables. A season is divided into steps (36, so one every 2.5 days, and a season's first day always starts one). A second field of smaller and faster fronts, sampled at each county's seed point with the step as time and seeded from the same campaign seed under its own key, gives each county a kind of day by the days chances of its season's weather kind. Each front also carries a second value that is held against the zone's snowShare, so rain falls as snow over the whole of a front rather than in scattered counties. With the shipped values one county changes about once a week. FB.dayWeatherAt(state, countyId) returns today's kind of day, FB.dayWeatherStep(date) the number of a date's step counted through all seasons and FB.dayWeatherKindAt(state, countyId, step) the kind in any step; all give null where there is no weather. Like the season's weather it is never saved and draws nothing from a random stream, so a loaded game and a skipped one agree with one that ran every day. A step is worked out for all counties on its first read, and only the steps from snowLiesSteps before today to two after it are kept. The county sheet names it, marching hosts are slowed or helped by it day by day (war.md, Movement), every host uses more supply on days of frost and snow, and a battle is fought in the weather of its own day (war.md). FB.weatherFactor(state, countyId, field) gives today's marchMult or drainMult and FB.weatherBattleFactor(state, countyId, classId) today's battle factor of a unit class: that of the season's weather kind times that of the kind of day, and of lying snow if its record has one (shipped: marchMult). It is a change of numbers on ordinary marches, supply and battles that gates nothing, so it adds no technology-impact entry.

Snow lies on the ground after it fell. FB.snowLiesAt(state, countyId) returns the kind of day that lies in a county today (snow, the only shipped kind with a lying record) or null; a step number as a third argument asks for another step. It is worked out from today's step and the snowLiesSteps before it (6, about 15 days): what fell lies until a later step thaws it. Rain and storm thaw at once, two clear steps in a row only where the zone's snowShare in that season is below 0.35, and frost never. Those steps are always read in full, also across a season or a year, so a loaded game and one that kept running agree and nothing is saved. Like a step it is worked out for all counties at once, on its first read.

A plan must not know which day brings what, so FB.weatherExpectedFactor(weatherKind, zoneId, calendarSeason, field, classId) gives the average instead: the weather kind's own factor times the average factor of its kinds of day, by their chances after snowShare. field is marchMult, drainMult, harvestMult, or battleFactors with a unit class. On days when snow lies and another kind of day holds, the factors of the lying record multiply the day's own. How often that is the case is counted once on a fixed sample of 1500 places with a seed of its own, the same in every campaign, by the same rule FB.snowLiesAt follows; snow left over from the season before is not counted. FB.weatherExpectedAt(state, countyId, year, season, field, classId) gives it for a county. Quoted march days and the weather days of a route, the AI's route weight, its campaign timing, orders that weigh a fight to come and supply reckoned ahead read it (war.md; ai-decisions.md, Weather). A kind of day has no harvestMult, so that expected factor equals the weather kind's own.

The player gets an uncertain outlook instead. FB.dayWeatherOutlook(state, countyId) returns a list of { kind, step, accuracy } for the next two steps, about five days, nearest first. The nearest step is right with the probability of the season's forecast (FB.weatherForecastAccuracy with the skill of FB.weatherKeeper; war.md, Presentation: weather forecast and route days), the second with outlookStepMult (0.85, FBDATA.weatherRules) times that: 60 and 51 percent without a keeper, 95 and 81 with the best. Whether it is right is one seeded roll for the county and the step that depends on neither skill nor distance, so a better keeper never turns a right outlook wrong and one that was right stays right as its day comes nearer. A wrong outlook names another kind of day of that season by its odds after snowShare; where no other can come up the outlook is certain. A step without weather of the day is left out. It is never saved and draws nothing from a random stream. No rule and no AI may read it: hosts of the AI feel the weather of the day and do not plan around it. FB.dayWeatherOutlookText(state, entry) puts one entry into words with the calendar days of its step, for example Spring 11 to 13: Rain, and FB.dayWeatherKindEffectsText(state, kind) says what a kind of day does by itself. It informs the player and gates nothing, so it adds no technology-impact entry.

Presentation: below Local season, the Land panel's County section has the rows Weather today (the kind of day and what lies on the ground from an earlier one, for example Frost · Snow on the ground, FB.dayWeatherText, data-county-today), Next days (the outlook, a line for each of the next two steps with its chance to be right, for example Spring 11 to 13: Rain 78% chance, data-county-outlook with data-weather-outlook on each line), Weather this season (the season's kind, data-county-weather) and Forecast (next season's local season and kind, for example Autumn: Wet, data-county-forecast). They are text and are omitted for a county whose zone has no weather; Weather today is also omitted for a weather kind without days, and has the picture of its kind of day before the text (data-weather-sign; ui.md, Weather and resources on the map). Next days is hidden while the next steps have no weather of the day. Each of the four has Details with its effects: those of the day itself for Weather today, those of each kind of day alone for Next days, without the season's own factors and lying snow, and the averages of a usual season for the other two (war.md, Presentation: weather forecast and route days). While snow lies in the county, Next days adds what it does besides, for example Snow on the ground: march speed -20% on top, until more falls or it thaws (FB.lyingWeatherText, data-weather-outlook-ground). Next days also says who reads the weather and by which skill. The panel is not rebuilt while days pass, so these rows and Local season stand in a wrapper of their own (data-county-season-rows). While the Land panel is the open tab, a live tick rewrites the text and Details of Weather today and Next days when the step of the day changes and all the rows when the season does, keeping open Details and the focus. A day inside a step reads no weather.

## County support recovery

The annual tick moves every stored county support base 15% toward neutral.
Unjust-war debt separately recovers in twelve equal annual steps, measured in
360-day years from its latest declaration refresh. There is no personal score
to decay or halve on succession.

Fast-forward retains the six-day coarse-timer cap and yields after 12 milliseconds
of work, looked at after every phase, so one day may take several frames. A seasonal
or yearly phase never starts in a frame that has already done daily work: it waits for
the next one. In such a frame a phase that is done in pieces may go on to 40
milliseconds, which keeps the last day of a season from spending most of its time
waiting for frames, but once 12 are used no further phase begins. When a season turns
in a frame that has used its 12 milliseconds, the refresh that ends the skip waits for
the next frame. A single phase is never
interrupted, except the six that can be done in pieces: the world's year, the season
of accounts, the season of offices, the yearly life, the day of the institutions and
the season of games. A phase or a piece of one can exceed either budget. Events, death, pause and season boundaries
are still checked after each whole day: a day that is open goes on to its end even when
the game was paused meanwhile, and its result is collected before the skip stops. A
frame in which no day may open, because an input is being handled, counts as no day.


## Local fast-forward timing

Enabled bursts record start/end workload snapshots: army and marching/starving
counts, holy-war participants/resolve, soldiers, active ordinary wars, treasury
balances/accrual, and provisions stock. These are pure aggregate reads performed
only twice per burst, never daily UI work or saved simulation state. Supply-pass
counters accumulate host-days, soldier-days, marching, holy-war, and starvation
workloads; provisioning reports actual coin/units and reasons for shortfalls.

Treasury inputs are timed only beneath a `Treasury:` operation, so their rows do
not include unrelated tax/support reads elsewhere in the game. Logistics quote,
market source, withdrawal, and resupply-goal helpers receive separate nested rows.
All wrappers restore at burst completion, including errors. Interpret inclusive
and self time separately, and compare workload changes before judging speed.
The owner-only save profiler includes this report, a treasury-disabled reference
mode, and a gameplay hash excluding only diagnostic accounts. See the stress-save
recipe in `docs/TESTS.md` for the root winter holy-war fixture and measurement steps.

`FB.game.fastForwardTiming.enable(true)` enables console diagnostics only on
file://, localhost, 127.0.0.1 or IPv6 loopback. Other hostnames refuse activation.
It defaults off on every page load and has no save, preference or telemetry field.
`enable(false)` disables it; changing the setting during a burst is refused.
Disabled runs install no wrappers and take no diagnostic clock readings.

Each completed burst prints a report and function table; `fastForwardTiming.last`
retains only the latest report. elapsedMs includes frame waits and synchronous final
UI refresh. betweenBatchesMs includes browser scheduling and any other browser work
between batches; it is not necessarily idle CPU time. simulationMs measures passDay.
One day may take several passDay calls, so the calls of that row count pieces of days
and its maxMs is the longest piece; `days` counts the days. The rest of a day that an
input or a save finishes is not in that row.
Rows report calls, inclusive totalMs, exclusive selfMs and maximum call duration.
Inclusive rows must not be added together: save serialization, for example, is also
inside autosave and the enclosing day. Untimed work remains in its parent's selfMs.
Deferred paint, asynchronous IndexedDB completion and worker compression are outside
this report. Timing itself adds overhead. Original functions are restored even on
an exception; simulation results and the scheduling budget remain unchanged.

For comparison, load the same save before each of three runs. Enable diagnostics,
fast-forward once, then copy `JSON.stringify(FB.game.fastForwardTiming.last, null, 2)`
from DevTools. Reloading the page requires explicitly enabling diagnostics again.

Local fast-forward diagnostics split the army tick into campaign setup, muster and
disband, orders, movement, reinforcement/cohorts, supply, battles, and sieges/rebellions.
Nested operation rows include AI goal choice, actual path searches, recruitment,
pursuit/regrouping, cohort replacements and battle resolution. Religious rows expose
head normalization, claim/restore eligibility, holy-war targets and sacred-control
tracking. Missing rows mean the operation was not reached during that run. Timed
phases close on early return and exceptions; the recorder exists only during an
enabled local burst. These diagnostics do not change military or religious rules.

Goal counters compare selected goals with the existing order and identify marching
hosts and current-county goals. Order counters distinguish unchanged destinations,
marching hosts, prepared plans, halts and rejected plans. Path counters distinguish
requests, actual searches, order-cache hits, failed searches, returned legs, frontier
pops and neighbor edges. Repeated endpoint pairs are counted within each day;
matching endpoints alone do not establish identical movement permissions or costs.
Provisioning counters group quotes by host/realm/county and realm/county within a
day. Hosts without ids share their realm/county diagnostic group. Repeated quotes
can still require fresh stock, funds or control. Scoped provisioning rows time
consumption, technology, hostility and fort inputs. Repetition sets exist only in
the enabled recorder and reset each day; nothing is saved. Compare runs using the
same instrumentation because inner-search counters and timers add overhead.

An idle restored-head holy-war check verifies its historical unlock, cooldown,
AI head and player-Pope restrictions before enumerating target kingdoms. Initial
unlock checks similarly skip target construction for an ineligible head/cooldown.
Target checks still precede any random launch roll, preserving the RNG stream.

The local profiler's counters distinguish muster projection requests for new hosts
and detachments, per-realm projection builds, failed raises, capacity-rejected
splits and created detachments. Nested muster rows cover war/realm lookup, allied
troop refresh, new-host checks, detachment checks and peace/disband checks.
County-input counters distinguish same-phase hits, retained inputs, cold counties,
changed input signatures and changed reader functions. Bypass reasons identify
unsafe support/modifier readers, community projects and active ambitions; reasons
can overlap and must not be summed as rebuilds. Timing wrappers preserve readers'
`militaryCacheSafe` flags. Wrapping changes function identity, so a previously warm
county may rebuild once when profiling starts, but should then retain valid inputs.
Supply counters distinguish cache hits from actual builds, map counts discarded,
state/world/control/alliance-campaign invalidations, and per-realm/campaign rebuilds.
Control-change diagnostics further separate ownership, hierarchy, player holdings
and rebel occupations. Several invalidation reasons can apply to the same reset;
reason counters must not be summed as a reset count. The first observed validation
has no prior diagnostic control snapshot. Friendly-source scanning and distance
propagation have separate timing rows. Diagnostic snapshots and counters add some
overhead only while profiling; comparison runs should use the same instrumentation.

Path diagnostics use whole-search and fort-fallback timers. Heap operations, route
ties and leg quotes retain counters but no longer enter individual timing rows,
reducing overhead in the inner loops. Settled-edge skips are counted separately for
primary and fallback searches. Comparisons against the earlier fine-timer reports
include reduced instrumentation cost as well as runtime optimization.

Annual world diagnostics split worldTick into preparation, fortifications/population,
religion, indexes/family links, realm families/rulers, vassal breakaways, alliances,
ruler agency and AI buildings. Nested operation rows cover dynasty normalization,
crown recognition, population, royal-family aging, succession, deaths, compacting
court records, raids and the annual subsystem calls. Public annual-operation rows
are recorded only within worldTick, so ordinary daily/UI calls do not pollute them.
A skip does the year in pieces, so there the calls of worldTick and of its phase rows
count pieces and maxMs is the longest piece.
Counters report realms and royal families processed, ruler deaths, breakaways and
alliances formed. Phase timers close on exceptions and do not change RNG or execution
order. These rows appear on year-boundary fast-forwards; diagnostics remain local-only
and disabled by default. Inclusive phases and their nested operations must not be
added together when estimating total annual cost.

Population annual diagnostics further separate normalization, setup/conflict
snapshots, natural growth/capacity/attraction, migration edge proposals, sorting and
outflow limits, cohort distribution, population/settlement application, faith/culture
projects and final invariants. Nested operations measure county repair, community
allocation, settlement reconciliation and arrivals, project resolution and invariant
checks. Counters record counties, adjacency entries and proposed migration edges.
Private population timings are scoped to populationYear and restore their prior
context on early return or exceptions. Gameplay order and RNG remain unchanged.

Annual population growth builds one detached enterprise-upgrade snapshot grouped by
county. Enterprise normalization and staffing reads share one synchronous batch;
capacity and migration attraction reuse the snapshot, including explicit zero
bonuses in counties without enterprises. Other callers keep live upgrade queries.
The next annual pass rebuilds the snapshot, so staffing, death, upgrades and relocation
are observed. Profiling exposes this cost as enterprise upgrade snapshot rather than
charging repeated enterprise scans to each county's capacity and attraction.


The daily army supply pass charges player non-food deployment alongside AI accrual,
using the existing once-per-turn treasury stamp. The seasonal treasury step rolls the
player's paid total into the last-season record; the later player ledger charges only
replacement drilling, not live-host deployment again. Government expenses settle with
landed income. Annual public distributions follow AI construction in both Observe and
normal play. No extra daily all-realm fiscal scan is introduced.


Settlement scaling diagnostics wrap founding, seasonal grants/development, baron account
settlement, holding/capacity scans and fiscal projections. Nested input rows isolate
ruler resolution, county ownership, settlement population, building bonuses and kin
lookups within these operations. Recruitment blocking is separately timed to expose
holding scans reached from army work. Counters distinguish counties/sites scanned,
holder-index rebuilds/invalidations and fiscal capacity/population cache hits/builds.
Wrappers use the existing burst-scoped try/finally cleanup and preserve reader cache
flags; counters are transient and disabled outside an enabled local profiling burst.
Boundary workload snapshots report recorded established/delegated sites, accounts and
founding projects without normalizing state. They count saved records, not map markers.
These diagnostics change no gameplay eligibility and require no technology gate.

The owner-local settlement fixture tools prepare matched control, dense-direct and dense-delegated exports from the existing source used for lordship scenarios. All share characters, population, date and RNG; dense variants set eight established sites per owned county, and delegation gives six to a funded synthetic baron. Import reconciliation and subsequent AI decisions can change counts, so inspect both workload snapshots. This offline fixture preparation does not run the game. Owner-controlled measurements should reload each export, hold viewport, selected panel and Observe mode constant, and compare equal-day seasonal bursts. Measure year-boundary bursts separately. Import and deferred paint are not measured. Source-level suspects are repeated holding scans within recruitment/fiscal reads and per-candidate ruler resolution during seasonal grants; timings are needed before attributing the regression or changing cache/invalidation behavior.


Wartime settlement scaling: recruitment's personal-holding check examines only the
requested county's established sites, using the same holder/actor rules as the full
holding list. It has no retained cache, so grants, deaths and county transfers are
observed immediately. County-challenge muster uses this same local check.
AI muster projections share county population shares alongside settlement quotes and
capacity within the existing synchronous muster context. A military-input revision
clears all three together; the next daily muster pass creates a fresh context.
This removes repeated domain scans and population reads without postponing retries,
changing eligibility, or adding a cross-day cache. No technology gate changes.


Settlement projection reuse is scoped to synchronous reads. Military muster requests
only levy/specialist amounts from the common settlement formula, skipping tax, toll,
national-income and upkeep calculations; it reuses the holding list already computed
for direct-capacity limits. County support, population factors and levy modifiers,
and actor county penalties, are read once per context. Muster input revisions clear
these records together with quotes/capacity/population shares; each daily pass starts
fresh, so daily development, support, ruler and technology changes are not hidden by
a retained cross-day cache. Recruitment blocking remains live and retries are unchanged.
The seasonal treasury snapshot and subsequent baron credits share full fiscal quotes
before any grant or building changes can occur, then discard their context. Quote and
county-input build/hit counters expose this reuse in the local profiler. No gameplay
eligibility or technology gate changes are introduced.


Holding scans resolve the realm's ruler once and read each candidate county's visible
settlement count once. Their internal holder queries accept that synchronous count
instead of repeating visibility's building, fort, enterprise and project checks for
every slot. Standalone holder queries still read live visibility. Fiscal contexts also
share visibility per county and discard it at the same boundary as other muster or
treasury inputs. Military revisions reset this visibility alongside other phase data.
No holding list, visibility count, or recruitment outcome is retained across days.
The profiler reports fiscal visibility builds/hits; holding-scan coverage compares
results with construction authority before and after death and county transfer.


Annual construction and public distributions can share the full treasury snapshot
when the construction pass buys nothing. The snapshot is created after annual
population, succession and ruler agency. Any successful ordinary-building purchase
clears the handoff before changing buildings/development; public distributions then
rebuild their snapshot, preserving post-construction income, upkeep and reserve rules.
The handoff is local to worldTick, never persisted or shared with seasonal accounting.
Military construction reserves are still read again for the distribution pass.
Profiler counters distinguish annual unchanged-snapshot reuse from a fresh
post-construction snapshot. This is a read-reuse optimization, with no research gate
or change to spending eligibility, building choices, simulation order or RNG.


Annual rank prestige is paid once at the winter-to-spring boundary, alongside
ordinary prestige sources and before the completed season's net is recorded.
The payment reads current ranks through `FB.rankPrestigeYearly`; seasonal income
estimates carry its yearly categories separately. A restored spring save cannot
repeat the payment on its next ordinary day. Observe mode skips it. See
[characters.md](characters.md#annual-rank-prestige) for amounts and eligibility.


Scheduled games reconcile war and lifecycle eligibility before travel, then progress after travel and before daily event selection. Ordinary war registration, holy-war launch and armed revolt creation also reconcile immediately. Season boundaries sample recurring income and plan AI editions; annual intentions renew at their saved opening minus 60 days. Observe mode resolves fields without player modal chains. See tournaments.md.

Optional institution hooks consult the system resolver before daily, seasonal and annual work. Disabled events are filtered before participant binding or random eligibility evaluation, and disabled focuses cannot remain active through the ordinary focus validation path. Availability does not consume RNG or add a save stamp. See docs/designs/systems.md.


Deeds sections and travel presentation

The Deeds registry in data/actions.js assigns each deed a primary section and optional alternate layout placement. js/actions.js validates section references and system availability along with action metadata, then replaces the effective section catalogue and action projections together. Section availability composes with the deed's data visibility and any protected guard its handler keeps. Travelling-list membership is declared with availableWhileTraveling rather than a second engine list of deed ids; travel commitments resolve their entry controls from action metadata. This refactor preserves day consumption, cooldowns, seeded execution, save fields and technology eligibility.


Declared trait mechanics

The traitMechanics catalogue supplies the supported literacy, prayer, social, intrigue, justice, religious and AI-policy effects documented in docs/MODDING.md. Consumers read the same effective rules for player previews and AI actors, with no historical trait-id branches. Existing numerical defaults and prerequisite checks are retained. Grouped alternative motives use their maximum contribution; independent yield/support channels use their documented sums. Legacy saved-trait migration and trait-award identities remain separate compatibility concerns. This conversion introduces no technology dependency, saved ledger or additional RNG draw.


Simple alms, oath, extra-tax and synod transactions now read deedRoutines, using canonical event effects, current cost checks and shared previews. New declarative deeds may use the same bounded transaction shape. Who is offered them is data visibility and eligibility (below); cooldowns and elapsed-day accounting remain owned by the action engine. Bespoke institution, property, travel and office transactions retain their dedicated handlers.

Chance deeds. A deed routine may roll for success: a base chance plus skill terms, then a success or failure branch, each with its own effects, training roll, exact Standing change, queued event and news. Mediate a quarrel runs this way. Its draws keep the order of the former handler: costs, the success roll, then the branch's training roll before its effects, so seeded campaigns resolve it identically. Old mods that set actionPolicies.mediate still work; their values are copied onto the routine at import through the routine's policyFields. The Deeds details show the success chance, each branch's consequences and the training chance.

Scheme against a rival runs the same way. Its chance adds a Standing term: the player's Standing with the rival divided by the routine's divisor. A branch may also change rivalry heat, after Standing and before the news, and a message may name the rival as {name}. The success roll, training roll, prestige, Standing, heat and news keep the former handler's order and values, and actionPolicies.scheme_rival maps onto the routine through its policyFields.

Faith and church deeds. Every deed in the faith and church dealings sections takes who is offered it from data. Seek a blessing refuses the excommunicated through its eligibility, and Hold a feast asks for five coins the same way; both refusals are data reasons. Seek absolution needs an excommunication. Papacy & College needs a faith that keeps a papacy and a landed household, a clerical or monastic career, a see or a papal office. Restore the Papacy needs that faith and sovereignty, and Claim the Caliphate a royal household. The Bishopric and Visit the diocese need a see or a part in a civil rent claim, and Hold ecclesiastical court also opens for a named case. Convene a synod needs a see or a fee agenda, Levy an extraordinary tithe a see, Abbeys an adult in a faith that keeps abbeys and a papacy, and a church council a ruler. Their simple effects already run from deedEvents and deedRoutines. As for work and life deeds, a protected guard is checked before the data rule. The guards that stay in the engine are listed in docs/MODDING.md (Protected deed guards): absolution needs a faith that offers it, restoring needs a vacant head office, the caliphate claim a contested office that is vacant or open to a succession war, the four great holy war deeds the campaign and the player's pledge, and church dealings, religious activities and membership an institution or household member to act with. Conversion keeps its transaction probe and the synod its one gathering per interval. Lists, reasons, their order, outcomes and draws are unchanged; a see is now read through its snapshot, so building the list no longer repairs a legacy see record. Technology impact is none: availability moved into data and no capability became newly gateable.

Focus routine steps are named operation kinds in a registry, each with typed parameters, a pure validator, a seasonal gain, the daily work and a preview. The registry is laid out in labelled blocks by area, so later work on commoner, ruler and command focuses adds its own kinds without touching shared lines. Running a routine dispatches each step to its kind in declared order, which keeps every draw where it was.

Command focuses. A player who heads a following (role following_leader) is offered Ride among the columns and camps, Hold council with the commanders and Hunt and train with the guard. Their command operations work through the module that owns each value: host readiness through the battle owner, member support through cohesion, Standing through the shared Standing owner and captains' loyalty through its one change function. Each command kind has a pure applies test, and a routine whose steps all have one is offered only while one of them applies; training and resource steps always apply, so the three built-in focuses stay listed. Custody or a lapsed commission keeps the headship but suspends every command effect; the built-in focuses stay listed and say so. No command operation draws RNG. docs/designs/mobile-command.md describes the effects, and docs/designs/mobile-columns.md (Captains' loyalty) the loyalty value, bands, relief requests and departures the council's loyalty step feeds.

Leaders and landless court figures. A leader of a following (following_leader) and a holder of a rank without land (landless_rank_holder) see no commoner work: Work your land, Haggle at market, Work the fields, Practice with the levy, Work the bench, Run trade ventures, Drill at arms and Stand garrison duty carry `rolesNone` for both roles. Manage the household, Keep records, Practice physic and Study and write are not commoner work and keep their audiences. A leader keeps the command focuses and the camp's devotion and rest, and is offered Lead the host while the following they command is at war with a host or has a host in the field (a host sent to a war), without the gentry rank and territorial patron a contingent needs; leading it steadies the following's hosts for their next field battle on its own wars, the same led days Ride among the columns adds, and trains Martial. Custody or a lapsed commission leaves no host to lead. A holder of a rank without land who heads no following (Aetius, Alexander, or a leader whose following is gone) gets the court list instead: Attend the lord's hall, Train at arms for men and Cultivate the court. Manage the manor stays with gentry rank, the game's manor-holding rank, so Alexander keeps it and Aetius does not. There is no separate office focus: an office such as Aetius's warrant works through its own deeds and story, and a records career keeps Keep records. Keep your followers company is hidden for a leader of a following, because Hold council and Hunt and train with the guard already do its work for a following; it stays for sworn rise-path followers otherwise. A leader who loses the following gets the ordinary list for their rank back: the court list with a rank held without land, the commoner list without one. The defaults follow: a leader rides among the columns, a rank held without land below gentle rank attends the lord's hall, and gentry keep the manor. The role set is read again within the day when the rank held without land or the headed following changes. Technology impact is none: the lists narrow and Lead the host reaches a following's hosts through the same readiness the command focuses already have (command_focus_readiness, none).

Realm and war deeds as data. Who is offered each built-in realm and war deed (other than the government and sheet deeds) is its data visibility in data/actions.js, written in the shared condition vocabulary; the handler keeps no show function, only a named protected guard where its sheet or transaction needs some context to run at all (a realm, a liege, a castellany, a host, a claim, a campaign, empty land). `FB.deeds.guards(id)` reports these guards, and an operation's guard and blocked reason, as it does the work and life guards. A replacement visibility may widen such a deed only as far as that guard. An open auction or a settlement founding keeps its deed listed as a kept commitment. Buy out a weak neighbor and Declare independence read their Standing 20 and prestige 200 checks from data eligibility, whose reason names the declared and current values; cooldowns, balance thresholds shared with their sheets, spent resources, truces and engine statuses stay protected checks. Hire a mercenary company, Demand extraordinary taxes, the Castellan renewal and resignation, Take a field command, De-muster the host and Abandon fabricated claim run from deed routines that name a registered engine operation (a labelled-block registry beside the focus operations); each operation carries its guard and blocked reason, rechecked before costs are paid, so outcomes and draw order are those of the former handlers. Reading visibility, guards and operation checks draws no randomness and changes nothing. Technology impact is none: the lists, reasons and outcomes are unchanged.

Stateful toil and trading retain their canonical owners. Bounded actionPolicies supplies their injury, return and training tuning, and the careers Keep records is limited to; focus details use those same values. Former policy records for mediate, scheme_rival, lead_host and scheming are mapped onto their routines at import. Field command and plot progress are routine operations whose steps carry their Standing, training and plot-pressure numbers.

Seasonal physical boundaries

After the canonical date advances, optional buildingSeasons first records once-only term interruptions and stock expiry against existing resource/production owners, before other daily consumers. A separate bounded due-period/local-season AI dispatch reuses the same useful funded water-service transactions; it performs no production shift or population update. Player and observer dates share this checkpoint. Pure projections already hide expired stock and benefits, and restore never runs either checkpoint. See docs/designs/building-seasons.md.

## Presentation

A focus or deed variant shows in place of the base record everywhere the record appears: the Daily Focus and deed buttons, their ? details and previews, the Play button label and scene, and shortcut labels in Settings and the keyboard help. A variant symbol replaces the label's leading symbol. The Deeds panel keeps its sections, order, shortcut hints, open Details and scroll position when a variant changes, because the change is only a new resolved label on the next refresh.

Cultivate the court names the actual Standing recipient and displays its fixed seasonal prestige and Standing rewards alongside Diplomacy training. The amounts come from the declared focus routine. Previewing the focus uses a non-creating role lookup and cannot create a patron, spend RNG or repair inventory.

The descriptions of Cultivate the court, Lead the host, Advance the plot and Patronize scholars are data text in their focus records. Lead the host, Advance the plot and Patronize scholars choose their sentence with a forms selector on a value their routine describes (command, plot, patronage); the wording is unchanged except that Advance the plot now reads "Weaving: {power}/{needed}. Patience, whispers, ink." without an em dash. Their seasonal previews keep the same training, patron Standing, plot power, discovery risk and research lines, now drawn from the routine step.

A command focus's ? details carry one line per command effect, saying what it does now (host readiness with its current battle bonus, the seasonal member support, Standing with the named superior, captains' loyalty and its council interval) or why it does not apply: suspended command, no host, no war, no member support, no commission from a person, or no captain. The Play button shows the command scene for riding the columns, the hall for council and the training ground for the hunt.

For a leader of a following, Lead the host reads Command your men in the field and its ? details show the host readiness line Ride among the columns shows, in place of patron Standing. Leaders and landless court figures see the same Daily Focus buttons with fewer of them; the list keeps its order and view state.

The commoner and career focuses look as they did before they moved to data. Labels and descriptions come from their data records (or a resolved variant) through the shared localized text, except where a work operation supplies its own while it applies, which comes first: Toil shows the household service appointment's label and pay description while an appointment is active, and a serf's tenure work label and description with Earns harvest income; does not train skills. Below the stock threshold the trading focus reads Little stock, little profit — but a start. A serf's Toil, militia and keep-house descriptions end with the reminder that dues remain. A suspended appointment leaves Toil disabled with the suspension reason as its first blocker. The preview lists the seasonal income, Toil's injury risk and the trading focus's Stewardship training from the same routine the day runs.

The role versions of devotion and rest appear in the Daily Focus list in place of Keep the faith and Rest and mend, after the other shipped focuses, as the ordinary focus buttons with their routine previews in the ? details: seasonal piety or prestige, daily health, training chances, and a note naming the Standing recipient by role (the head of your faith or your local bishop, your lord or patron, your local bishop) or the support of a following's members. Their own record art sets the Play button scene: prayer for each devotion, woodland for the two hunts and rest for the retreat and the camp. When a saved or current focus moves to its role's version, the Daily Focus list and Play button show the new focus on the next refresh; nothing else in the view changes.

Hire a mercenary company's ? details now show its 15 gold cost from its routine, and a short purse reads Requires 15 gold, the wording other routine deeds use. Other converted realm and war deeds keep their former details.

A chance deed's ? details list its cost, then the success chance, one On success line per consequence (each resolved with the shared impact text, naming the Standing recipient without creating one) and the training chance, then the On failure lines. The lines come from the deed's routine, so an imported routine changes them too. A branch that changes rivalry heat, as Scheme against a rival does, adds a Rivalry heat line.

Recurring deed readiness is an opt-in Settings control. The ready deed button
itself is restyled (brighter border, warm fill, soft glow) and carries an inline
Ready again chip, rather than boxing the whole card or flashing.
Notices switch to Deeds from any panel and close the Self/Kin drawer; dialogs and
fast-forward defer them. The switch uses ordinary panel navigation so Back can
return to the previous tab. Opening a collapsed section reuses its disclosure
handler and leaves other controls mounted. Visible keyboard focus stays in place;
if the switch hides the focused control, focus moves to the revealed deed. Revealing the notice
also pauses time; Play resumes it. Further refreshes retain the highlight without
scrolling or pausing again; unavailable cards lose it.

Automation uses the existing labeled checkbox cards and Details disclosures for
immediate recurring deeds. Only deeds visible for the current character's role
and situation, with any adulthood requirement met, appear. Cooldowns and temporary
resource shortages remain visible beside the interval and one-day cost. Saved
selections for hidden deeds are retained; costs and political risks are disclosed
before choosing. The shared
Automation indicator includes recurring selections. Settings and checklist use
the existing modal navigation, scroll restoration and mobile hit targets.
