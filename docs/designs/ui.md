UI shell

This document describes how the user interface shell works, surface by surface: the ui_* script split, title and setup, the top bar, the retained panels, the map HUD, character sheets, notices and teaching, the generic modal engine, tooltips, keyboard layers, compact layout, Settings and localization of chrome.

The shared rules every surface follows are in ui-standard.md, which takes precedence over this document. Feature presentation (what a particular system's cards, reviews and sheets show) is recorded in that system's own design doc under Presentation, not here. Change this document when a shell surface changes.

## Architecture and refresh

**Where the UI code lives.** The former `js/ui.js` is split into four files that augment one
`FB.ui` namespace. The first three load consecutively; the modal sheet is deferred until
after the initial title paint:

| File | Contents |
| --- | --- |
| `js/ui_misc.js` | Shared name/format/standing helpers, large-list surfaces, the shared form row (`SH.formRow`) and whole-number stepper (`SH.stepperControl`; rules in ui-standard.md), interaction cards, mobile back navigation, screens, toasts, hint coachmarks, the generic modal engine, boot wiring. Loads first and owns `FB.ui._shared`, the internal namespace the other three bind at load. |
| `js/ui_panels.js` | The retained panels — Deeds, Self, Kin, Network, Land, Chronicle — plus tabs, drawers, and the family tree. |
| `js/ui_topbar.js` | Top bar refresh: stats and per-season breakdowns, portrait, date, pause/skip controls. |
| `js/ui_modals.js` | Deferred by the title boot, then loaded before `FB.game.bootReady`; owns the event modal, autoresolve, and every dialog sheet: pickers, coin & credit, household, technology, character sheets, death, menu, settings, save/load, the Guide. |

Cross-file module state (`travelPicker`, `activeTab`, `logRenderedTail`,
`logRenderedLen`, `portraitKey`) lives as properties of `FB.ui._shared`; shared
functions are exported onto that object by their owning file and bound by later
files at load. Keep new cross-file internals on `FB.ui._shared` rather than
inventing a second channel.

Initial data and engine scripts use ordered defer tags. The browser can parse the title and fetch later dependencies while an earlier file is pending, then execute the complete sequence before DOMContentLoaded. Title controls remain disabled until ordinary boot readiness. This changes resource scheduling without moving validation or campaign preparation into the title.

Natural clock ticks and the completion handoff from fast-forward use a low-priority
`UI.refresh({ liveTick:true })`: the lightweight topbar and date remain current, while the retained Self, Kin, Deeds, Land, and Network trees
stay mounted. The visible retained Self tree patches every player skill, Age, Health, and
Popular support on every live tick. Its retained protagonist portrait also checks the complete
live visual key and repaints synchronously when age, health, ailments, appearance, equipment,
profession, or rank changes. The visible Kin tree likewise patches spouse and child ages,
so those changing personal values remain exact without rebuilding sections or listeners.
Its retained roster also records the derived family revision. A birth, death, marriage,
succession, or other relationship change promotes the next live refresh to one complete Kin
render, while days with no family change keep the mounted tree intact.
An open Deeds panel performs a bounded status-only pass every seven game days
and once when fast-forward ends, updating its mounted deed buttons and cooldown explanations
without rebuilding the catalogue. Any mounted disabled deed with a known standard or
system-specific readiness turn additionally refreshes on its exact cooldown boundary. These
deadline patches update only due rows and do not build expensive picker catalogues. Raid,
conquest, holy-war, intrigue, diplomacy, and land-management targets stay deferred until
their respective pickers open. Rank-up launchers are a stricter exception: their visibility,
enabled state, and short description depend only on the current rung, so freedom, manor,
barony, county, and higher-dignity eligibility is calculated only after the player opens the
relevant sheet. A rare change to which deeds are visible promotes that pass
to an exact Deeds render. A changing
host value
otherwise makes Land recompute and replace the host card, county economy, settlements,
population, people, and all their bindings; Deeds reconstructs every action and eligibility
description; and the other retained panels repeat household, relationship, tooltip, and
portrait projection work even when their visible facts did not change. The Chronicle is
the live exception: its bounded renderer appends new entries without rebuilding the other
panel column. These whole-panel frame spikes matter more than their average frequency, so
the live clock does not invoke the calculation-heavy renderers. An ordinary refresh — used by pauses, tab/selection
changes, orders, deeds, and modal outcomes — bypasses the live snapshot and makes every
value exact immediately. The topbar portrait still checks its live visual key, but does so
once rather than deriving the same descriptor separately for the crest and portrait paths.

Live refreshes also never compete with a direct map gesture. While a pointer drag, pinch,
or wheel-zoom is active, refresh requests retain the last completed topbar and panel DOM
and collapse into one deferred refresh. Pointer release, cancellation, or 120 ms of wheel
idleness, once the zoom has also arrived, flushes it without raising its priority: deferred natural ticks remain lightweight
and cannot cause a whole-panel rebuild between repeated drags, while a deferred pause or
other exact request still repaints immediately. The simulation updates daily throughout;
only repeated text calculation and DOM replacement are skipped.

**Portrait-heavy panels retain unchanged markup.** Self, Kin, Network, and Land keep a
module-local record of the state reference, locale, and unlocalized HTML used for their
last insertion. An identical refresh preserves the existing nodes and listeners, skips
localization and large-list setup, and still calls `FB.paintFaces`; the portrait target
stamp then decides whether a retained canvas needs new pixels. A state replacement or
locale transition resets these records. This content-equivalence optimization is
deliberately limited to the four named panels and does not cover active forms, event choices,
or modal history.
Direct tab navigation renders only the newly selected pane. It does not recompute the
other desktop panel column: right-side navigation therefore leaves Self/Kin untouched,
and Self/Kin navigation leaves Deeds/Land/Network/Chronicle untouched. Exact UI refreshes
after game-state changes still update both visible columns, while opening the mobile
Self/Kin drawer renders its selected pane immediately.

Surface-specific browser behavior is centralized in `FB.platform`, initialized by
`js/util.js` before boot. Its current `isPlay` flag is true only for the HTTPS
`play.fallowborn.com` origin; `file://`, local test servers, and itch-owned embeds remain false.
Only the play surface injects web-app manifest metadata and registers the offline worker. The
title-screen offline status is an `aria-live` region that stays absent from layout until a worker
actually controls the page, at which point it shows localized **Game available offline** copy.
That status covers the core game and intro; soundtrack banks have separate download controls. A
rendered page alone is never treated as proof that its complete bundle was cached.
While a play-host tab remains open, it asks the worker to check for a deployment at boot, every
five visible minutes, and when the tab regains focus. A newly activated worker reports its stamped
deployment fingerprint; only a fingerprint different from the page's stamped `main.js` reveals
the persistent, localized **New version available** status banner. Its **Save and reload** action
writes the current playable life synchronously before reloading. First worker installation,
`file://`, localhost, mirrors, and itch never reveal the banner.

## Title, setup and loading

The committed HTML renders a complete critical title shell before the full stylesheet or game
scripts finish. A tiny head script reads only the saved music-choice flag so returning players
do not see the first-visit card flash. First-time players see that card immediately; its buttons
remain disabled until localization, mods, the deferred modal sheet, and title wiring are ready.
Choosing music is still the browser gesture that starts the title theme and permits contextual
music to continue in play. Choosing silence hides the card and records the same persistent
preference. The title menu is hidden behind the unresolved first-visit choice and is disabled
during boot for returning players.

The procedural Fallowborn crest is repainted whenever the centralized screen controller reveals
the title, not only during initial boot. This restores the bitmap after a hidden canvas backing
store is discarded during world compilation on a memory-constrained browser. A restored 2D
context also triggers the same repaint, and a missing context fails without interrupting title
boot or recovery navigation.

The title boot does not activate a default bookmark. New Game activates the date the player
chooses, while Continue and Load activate the bookmark stored in that save. The loading screen
is reserved for those real world-construction paths and keeps its title and progress state inside
one explicit dynamic-viewport-height wrapper. The critical CSS in `index.html` owns only the
initial title/card geometry; `css/style.css` remains the full source of presentation and loads
without blocking that first paint.

Committing character creation first locks and visibly dims the complete form, then lets that
pending state paint before synchronous seeded campaign creation begins. The public `G.start()`
operation remains synchronous so deterministic callers retain one atomic state transition; only
the player-facing button adds the painted handoff. The form unlocks after success or failure, so
returning to character creation never inherits stale disabled controls.

The title screen scales its crest, heading, button height, gaps, and footer spacing against
viewport height so the full menu fits common standalone and itch iframe heights; genuinely
short viewports retain `.screen` scrolling as the fallback.
Each main-menu action has a distinct leading system icon in a fixed-width slot. The icons are
decorative and hidden from assistive technology, leaving the localized text as the accessible
button name.

New Game opens with one-click **Quick Start** lives above the ordinary setup path, one per
headline date in date order. Each begins at the lowest station its date offers, in the place its
bookmark is about, with an authored name, sex, county, exact settlement-site birthplace, family
preset and exact county community: Flavia, a colonus at Ravenna in 476; Zayd, a Medinan farming
household in 634 (that date has no tier-0 beginning); Bertrada, a serf at Aachen in 800; Osric,
a serf at Barcelona in 867; Wulfric, a serf at Lewes in 1066; and Ilona, a serf at
Székesfehérvár in 1241. Each native-button card face shows a procedural portrait, the year in
gold, the name, the station and the home settlement. A tier-0 beginning names its own role
(Serf, Colonus); a higher one names its station band (Freeholder). County, culture, faith and
season remain in the card's accessible name. Dates other than 867 and 1066 load on demand, so
their cards first render from display previews in data/bookmark_manifest.js (county and
settlement names, plus summaries of a start or faith whose data has not loaded, and a loaded
ancestor faith that dresses the preview portrait). Selecting such a card loads its date and
rechecks the live start, site and community before construction; a rejected card reports the
existing Quick Start unavailable message. A named start's optional portrait profile is used by
both its preview and campaign character, so Osric retains his defining facial features
after selection. **OR** and a ruled divider
keep these shortcuts visually and semantically separate from **Choose a Starting Date**.
Selecting a card activates its bookmark, feeds those choices through the ordinary campaign
constructor, and reaches the normal story introduction without exposing the intervening setup
screens. A missing bookmark, county, exact settlement site, or exact community under an active
mod removes only the invalid shortcut; the ordinary path remains available. This is a setup presentation shortcut
over existing beginning eligibility, not a new gameplay capability, so it needs no technology-impact
ledger entry. Each portrait is dressed for its own bookmark's era rather than for whichever date
was last previewed, so returning from another date never changes a Quick Start face. Card contents
stack from the top, so a card with fewer wrapped lines stays aligned with its row. At 820 pixels
and narrower, Quick Start is one horizontally scrolling row with snap points and the next card
peeking in at the edge, so the starting dates begin on the first phone screen.

**Choose a Starting Date** lists each bookmark as a compact tile in chronological order: a large
gold year, its season, and the bookmark name, with no description. Tiles fill about five across on
desktop and exactly two across at 560 pixels and narrower, so every date can be compared at a
glance. The tile's accessible name is the full `Season year: name` title. The bookmark
description is not dropped: the beginning screen opens with the chosen bookmark's name and
description beneath **Choose Your Beginning in year AD**, where the player reads one date's
situation instead of every date's at once.

Historical start cards show the ruler's procedural portrait beside the start name and up to three
fact lines: the ruler's realm and seat, then culture, faith and age, then the authored martial
value and signature trait. The description follows beneath. The picker shows only what the date
authors before the campaign exists; diplomacy, stewardship, intrigue, learning and further
traits are rolled when the campaign is created, so they are never displayed here, and a missing
authored fact is omitted rather than invented. The realm name stands in for a rank word, which
depends on government state that does not exist yet. On desktop the beginning grid uses six
tracks: ordinary cards span two (three across) and historical cards span three (two across). At
760 pixels and narrower ordinary cards are two across and historical cards take the full row,
and at 520 pixels every card takes the full row; the portrait stays beside the name throughout.

The beginning screen lists existing-ruler and office starts under **Historical starts**, fixed-place households with a player track at home and map-chosen roles whose tracks are bound to named counties under Story starts, and every other map-chosen role under **Open starts**, as full-width gold section headings in the card grid. The headings appear only when a date offers more than one kind, so dates with only open roles keep a plain list. A story-start card adds one gold line, for example "Story start: begins in Ravenna." or "Story start: begins in Cherson.", so the player knows where the story runs before choosing. The card does not discuss other birthplaces; the birthplace bar explains an ordinary household when the player taps a county outside the story. A story start opens the birthplace map with its county already chosen, so Continue goes straight to that settlement choice. A role bound to story counties may tap any other allowed county, while a fixed-place household refuses other counties and chooses only a settlement in its own. Because the county was chosen for the player, Back from that map returns to the beginnings instead of clearing to an empty map; open starts keep the two-stage Back that first clears the chosen county. The birthplace bar says whether the chosen county begins the story or an ordinary household, naming the story’s counties in the second case. When a beginning is offered in only some counties (an estate role, council cities, federate camps or a fixed household), the birthplace map keeps those counties in their realm colors and bakes every other county, wasteland included, toward a dark neutral; the bar adds "Only the counties in color offer this beginning." while no county is chosen, and tapping a muted county still explains that the beginning is unavailable there. The muting is a birthplace-map option of the map renderer that the in-game map never sets. Existing-ruler starts still go straight from the beginning card to character creation, and Back there returns to the beginnings. Before the first locked card, one full-width note explains that locked beginnings open when any life reaches their station and that beginnings written for a specific date are always open. Every later date offers one always-open household at its headline place: Toledo in 711, Aachen in 800 and Constantinople in 1204, alongside the Pontic Household at Cherson in 476.

The ordinary path proceeds directly through bookmark → social scenario → province → character,
rolling a fresh seed before the starting-date screen so the ordinary path has no preliminary
choice dialog. The starting-date screen keeps **Use a Seed or Start Code** as a secondary
action; it opens the paste field for shared full starts or world seeds without placing that
advanced choice in every new player's path. Every
browser profile begins with Serf as its only playable social scenario. Reaching a higher
station during a life unlocks every authored starting scenario at that station: Freeholder
opens Free Farmer, Craftsman's Apprentice, Novice of the Faith, and Man-at-Arms; Gentry
opens Hedge Knight; Baron opens Petty Baron. Locked cards remain visible and focusable,
carry `aria-disabled`, use a clearly greyed presentation, and state the exact in-life
achievement required at the bottom. Beginning cards use a prominent role name and one short,
factual flavor sentence without a difficulty rating. Observe follows the same compact shape.
Observe remains
available because it creates no character. A locked shared start code stays in the seed dialog
above the starting-date screen and explains its missing station instead of bypassing progression.
This browser-profile
recognition is recorded as `earned_starting_stations` with `mode:'none'` in
`FBDATA.techImpactReviews`: it exists outside the simulated world, so no historical
technology credibly gates or improves it.

Bookmark
cards use the same responsive grid and native-button keyboard behavior as scenario
cards. Their date and bookmark name use a colon rather than a dash, and their heading
size matches the beginning-role cards. Selecting one activates its world before the
province picker is shown, so the
preview owner colors, county details, headings, era help, Observe mode, and character
birth year all read the same active definition. The birthplace screen asks only for a
province on the map; **Random Province** remains available without being advertised in
the instructional sentence. Once a county is chosen, its compact summary emphasizes the
county name, places realm and terrain beneath it without a dash, and offers one native
settlement select defaulted to the county seat. **Continue** commits that selection. The
map's **Find location** control follows the same two stages: an exact county result chooses
the county, and an exact settlement result preselects that settlement before Continue. The
province pick bar lists all authored communities, and character creation uses
native coupled culture-and-faith radio choices in the same authored order when more than one
community is present. A single-community county omits that redundant picker and selects its
principal pair; Back to the same county preserves the chosen pair. Family cards carry their own
age and household summaries, while the final card shows only the world seed and points to the full
shareable start code in the in-game menu. Returning from scenarios goes back to the bookmark list
without wiring another set of map listeners. Every Back into a setup list, from beginnings to dates,
from the birthplace map to beginnings, and from an existing-ruler character screen to beginnings,
restores that list's scroll position and focuses the card that was chosen, found again by its
stable bookmark or scenario id after the list rebuilds. A screen opened without a return target
focuses its first shown, editable field or enabled button. The starting-date and beginning lists
reserve bottom padding for the title music controls, so their Back row always scrolls clear of the
corner the controls occupy; the birthplace and character screens still hide those controls on
phone-sized screens. Character creation names the start's place on every start, which matters for
fixed starts that skip the map. A chosen birthplace reads **Birthplace**. A known person's place
reads **Birthplace** only when the start declares `bornHere`; otherwise a ruler, or a mobile
principal who leads the opening coalition, reads **Ruling from**, and any other known person
(a guarded principal or an existing courtier) reads **Starting in**. An existing court or office start fixes who the player is,
so its name and sex appear as a summary card instead of read-only controls, and focus starts on
Begin Your Story. Hosted telemetry emits a distinct viewed event for
starting date, the optional seed dialog, beginning, birthplace, and character creation. Each
screen emits once per New Game attempt, so revisiting it with Back does not inflate the setup
funnel; bookmark and scenario are the only step-specific context. Once character creation
commits the campaign, `campaign-started` records stable internal IDs for the starting county and
the character's selected culture and religion. Its bounded `quick_start` property records the
selected curated ID, or `custom` for the ordinary setup path, so each card's popularity can be
compared without sending names or the world seed. Quick Start emits no false viewed events for
the setup screens it bypasses. That origin is retained in the save and accompanies later
engagement, resume, and lifecycle events, allowing Quick Start and custom cohorts to be compared.

Continue-game restoration is guarded after the world reaches 100 percent. If a synchronous
save repair still throws, the loader returns to the title and opens a persistent recovery
message instead of remaining on “The world is made”; the stored slot is not rewritten.

### Deferred campaign preparation

The title becomes interactive after chrome, locale and save storage are ready. FB.game.bootReady describes this shell. FB.game.contentReady describes complete catalogue preparation; FB.game.campaignReady(id) also accepts the current prepared unmodded date. The date picker and Quick Start cards read display-only summaries from the sealed native source view and enabled mod declarations until the complete catalogue is available. Settings, Help and save browsing do not publish worlds, compile stories, install mods or generate a map. There is no idle world prewarm.

Preparation progress advances when work completes, with a rendering opportunity between steps. Full preparation yields between date reviews, date publications, stories, mods and interface finalization. Selected-date setup yields between its publication, identity configuration and locale finalization. Healthy starts share one batch of checks within a date so selecting a bookmark does not recompile the growing story catalogue for each start. The loading bar uses completed stages, never a timer that pretends unfinished work has completed. Failures return to the existing menu and diagnostic modal.

The loading status names the upcoming operation before yielding to paint: preparing bookmarks, checking or loading a named bookmark, shared content, stories, mods, faiths and cultures, and interface preparation. Map generation keeps its existing task messages. Begin Your Story, Quick Start and Observe paint Creating campaign before invoking their synchronous constructors; a refused constructor returns to its caller's screen. The title reports initial scripts, language, interface and save storage separately. Dynamic status uses localized literal phrases with bookmark placeholders and a polite live region, without exposing internal validation identifiers. Locale finalization cannot replace an active status with the initial static message. Labels describe real work rather than elapsed-time estimates and do not change validation, seeded ordering or campaign content.

Choosing a bundled bookmark with no active mods canonically reviews only that date, its retained revisions, starts and required shared catalogues, then activates its map for setup. Begin Your Story and Observe reuse this accepted date and finish its story registry, shared runtime configuration and locale. They do not review other dates or capture a mod baseline. Quick Start and shared start codes prepare their declared date; saved lives prepare the saved date before the ordinary migration and restore gates. Name, sex, family, community and birthplace choices survive the handoff. Direct campaign constructors require campaignReady for the active date and still recheck its world and selected start. Active mod stacks retain their whole-candidate gate because imports can replace shared definitions across dates. Every expensive handoff shows the existing loading screen; no background proof blocks setup interaction. Rejected dates keep their diagnostics, and Back continues to use display metadata until complete preparation finishes.

Changing saved dates suspends the current life during preparation and retains its accepted source session, state, map view and RNG for rollback. Failed preparation, preflight or restoration restores that context. Mods and authoring still request complete catalogue publication and the pristine mod baseline. Opening Mods from a scoped running campaign suspends it, completes publication, then rebinds its saved revision and map view before reopening the dialog. The unmodded save signature remains unchanged. An in-game Chronicle view uses its current accepted campaign; the title library can request the complete catalogue.

Local load measurements

Append ?loadTiming=1 to a file or localhost game URL before reloading to measure the initial main menu, each bookmark selection and each game load. FB.game.loadTiming.enable(true) enables subsequent loads from the developer console; window.FB_LOAD_TIMING = true before main.js is an equivalent boot opt-in for a local harness. Instrumentation is disabled by default and unavailable on public hosts. It stores no preferences, saves or telemetry. FB.game.loadTiming.reports() returns detached copies of the latest twenty reports; JSON.stringify(FB.game.loadTiming.reports(), null, 2) exports them as text. Each completed load also prints a collapsed Fallowborn load group and tables in the console. FB.game.loadTiming.current() identifies an unfinished load. Disable subsequent measurements with FB.game.loadTiming.enable(false) when no load is active.

Main-menu timing begins at navigation and ends when title controls are ready, excluding the player's time choosing music. Bookmark timing begins at date selection and ends at the start picker; shared codes end at character setup. Game timing begins at Begin Your Story, Quick Start, Observe or saved-game loading and includes any still-required content preparation. Successful reports include the next rendering opportunity after readiness; paintWaitMs is that delay, not a claim to measure GPU presentation. contentReadyAtStart reports readiness for the relevant campaign; allCataloguesReadyAtStart separately reports the global catalogue gate. Scoped loads record Prepare campaign content with their date; only complete preparation records Publish all source catalogues.

elapsedMs is the overall interval including paintWaitMs. readyMs ends at logical readiness. Operation rows include calls, totalMs including timed children, selfMs excluding those children, and maxMs for the longest call. Sort by selfMs to find expensive work without double counting parents. measuredWorkMs sums the outermost synchronous measured calls. unattributedMs includes uninstrumented work, resource loading, scheduling and rendering waits before readiness; it is not solely idle time. Phase intervals can overlap operation totals and must not be summed with them. Navigation and initial scripts is an aggregate for parsing, fetching and executing scripts before DOMContentLoaded, rather than individual script CPU attribution.

With diagnostics enabled before navigation, the main-menu operations also include Author source for each native contributor, nested Synchronize shared source foundations, and Seal native source declarations. Their synchronous time contributes to measuredWorkMs once and is removed from unattributedMs. These temporary authoring wrappers are released before normal menu instrumentation and never carry into bookmark or game reports. initialScripts separately reports the static script count, resource entries available from the browser, latestResponseEndMs and the ten slowestResources with fetch start, duration and response end. Resource durations overlap and include queue, cache and transfer time, not JavaScript execution. A browser may omit resource entries, particularly on file URLs; no missing entry is treated as zero-cost work. The opt-in head probe raises the resource buffer to retain the full initial sequence.

Read changed source foundations and Snapshot shared source foundations are nested within synchronization. Their call counts distinguish actual full-data reads from cheap checks of unchanged public data. Source comparisons still detect nested edits between contributors, while canonical world validation remains at the selected-date preparation boundary.

paintOperations separately measures queued interface rendering, map rendering and autosave writes between readiness and the next rendering opportunity. measuredPaintWorkMs sums those outermost synchronous calls; unattributedPaintMs is the remaining paintWaitMs, including browser layout, scheduling and uninstrumented work. These rows do not contribute to measuredWorkMs or readyMs. Temporary method wrappers still restore at readiness; only the explicit render and autosave hooks observe the pending frame. Background worker and storage completion are outside those synchronous measurements.

Nested render rows distinguish the top bar and panels, each visible panel, focus choice enumeration, visible deed enumeration, each deed's visibility predicate and static Deeds sections. Their totalMs overlaps the parent Render interface row; use selfMs for attribution. Validate shared catalogues records uncached catalogue checks during source review, while revision-owned checks remain under Validate bookmark and revisions. These hooks change measurement only; they do not defer visible controls or alter eligibility.

Timings cover source envelope assembly, each date's review and publication, composition validation, story compilation, world/start checks, mod snapshots, the map's raster and settlement steps, campaign subsystem initialization and interface work. Async source publication and world activation have elapsed phase spans around their synchronous work. Wrappers preserve arguments, receivers, return values and exceptions, and are removed on success, rejection or failure. Diagnostics consume no seeded RNG or identity counters and do not change the preparation schedule. Measurements have instrumentation overhead and remain owner-controlled.

## Top bar and time controls

The topbar resources (money/prestige/piety) are real buttons: hover shows the
instant `#tooltip` with the per-season source breakdown (`FB.incomeBreakdown`
in js/actions.js — focus, rents, vassal dues, buildings, household holdings,
treasures, station upkeep, resident-family provisions, maintained standards, local-market
adjustments and hardship, raised-host logistics by component, and school fees), tap or click opens
the same rows as a small modal
(`UI.showStatModal`), and keyboard users Tab to them with native Enter/Space
activation. The money button uses `FB.money`: compact formatting for its visible
balance, the configured `icon` for the mark, and localized long denomination names
for its accessible label. Compound amounts may therefore use multiple units without
changing the underlying `player.gold`. The deprecated
`FBDATA.balance.coinageSymbol` changes only the default icon when no full currency
definition is active.

The topbar's coin icon is a small inline SVG with explicit gold fills and strokes, scaled to the surrounding text and separated from the amount. It needs no font glyph or external asset. The decorative SVG is hidden from accessibility APIs; the purse button supplies the currency name and amount. Other resolved currency icons retain their escaped text rendering.

Daily Focus art experiment

On narrow time bars, hiding the scene retains the compact label without its Space keyhint when needed to keep Play and Pause legible. Widening the viewport recalculates the fit and restores the hint and scene when both fit.

The active Daily Focus has one decorative scene at the right end of the Play button, visible across panels on desktop and phones. Thirty eight-frame loops cover every built-in focus, including Rest, childhood play, all professions, noble and clerical duties, command, intrigue, and government. All fourteen household-service roles select matching work scenes. Serf work reflects the active tenure: farming, irrigation, boats, herding, woodland work, or household service. Related focuses share appropriate scenes, such as writing for accounts and manuscripts or training for the household guard. Unsupported mod focuses, unavailable focuses, travel, observation, and the birthplace picker hide the scene. Deeds retains its compact text buttons, selection markers, keyboard shortcuts, eligibility, localized text, and separate Details controls. This is cosmetic and introduces no technology gate, simulation effect, RNG draw, or saved-state field.

The scene is drawn at 1x through an 82x46 CSS-pixel window that crops each 96x64 atlas frame to its drawn band (x 7-88, y 16-61). It is absolutely positioned and pointer-transparent, so it never resizes the time bar or intercepts the button. The label keeps its own retained element: a label change never restarts the loop. The scene shows only where the label still fits beside it, first with the Space keyhint and then without it (Space remains in the keyboard help); where even the bare label would truncate, the scene is hidden. That fit is measured only when the scene, label, or viewport changes. Changing panels does not move or pause it. CSS runs the 1.44-second loop only with game time running; pause, fast-forward, and background visibility stop it, and reduced motion shows the first frame. The 768x1920 atlas ships at static/sprites/daily-focus.png; css/style.css references it with a relative URL and selects the appropriate row. Release builds version-stamp that URL, and the hosted worker precaches the PNG. No authoring tools are needed at runtime. Regression coverage lives in tests/e2e/specs/daily-focus-art.spec.js.

## Deeds panel

An exact Deeds render passes its visible list to the recurring-readiness alert refresh in the same synchronous call. The list is not retained between refreshes. Standalone alerts and refreshes that reuse existing panel contents evaluate visibility afresh, so closed-section alerts still observe current state.

One-time deed rows use this convention too: the card face keeps only the enlarged action
name, with gold, green, or blue-green border accents distinguishing day-spending immediate,
choice-backed, and no-day immediate actions. Timing and descriptive copy live together in
the hidden details, exposed through the desktop side tooltip or compact-layout `?`.
Daily Focus rows use the same enlarged action-name treatment and move their descriptive
helper copy into that disclosure. Declarative mod focuses remain visible but disabled when
their static eligibility or technology gate fails; the disclosure shows that exact reason
and, when available, links the first missing technology. Their seasonal resources, daily
health change, and exact 90-day training chances use the same preview-chip treatment as
declarative deed transactions. Network management actions match the Deeds action-name size
and weight and likewise keep helper, eligibility, cost, and duration prose in their desktop
tooltip or compact `?` disclosure instead of beneath the button label.

The Deeds panel begins with the responsive **Ongoing commitments** ledger
rendered by `UI.ongoingCommitmentsHtml`. Its title is an accessible
collapse/expand button, and the browser-local collapsed state (`fb_ui`) changes
only its presentation. Serfs hold almost none of these levers — no travel, no
research say, no political attention — so the ledger is omitted entirely at
that station. On full desktop layouts the ledger omits the redundant
daily-focus row; on compact layouts that row appears first and routes to the
top of the combined focus list. When expanded it shows the personal-attention
assignment; national research projects/policy appear only for independent rulers
who control their nation's research. Common households and vassals omit this row
while retaining their Technology routes;
political attention appears only when the independent ruler has that capacity,
while travel and financial-contract rows appear only while active. Each native
row routes to the authoritative existing control: the compact focus-list
heading, the assigned character or Network Connections, Foreign Policy,
Technology, the available travel deeds, or Coin & Credit. A journey marks focus as paused and
non-editable because travel replaces its daily tick; return travel is likewise
read-only because no route decision remains. The ledger creates no
shared capacity, saved record, or mutation path; it only consolidates status
and navigation. The compact-layout daily-focus route focuses and aligns the
focus-list heading with the top of the scrolling panel, rather than dropping
the player into the middle at the currently selected focus. On narrow screens
its rows keep full-width touch targets and
move their action label beneath the status rather than overflowing the panel.

A separate personal-attention summary names the assigned character, current Standing, fixed
daily rate, estimated active days to the relationship threshold, and whether progress is
active, paused while on the road, or paused because the target is in another county; attention
never replaces the work focus.

Independent counts and higher also get a compact political-attention summary above those
groups.

The Deeds panel uses accessible accordion groups for Work & Wealth, Life & Family,
Faith & Community, Rank & Realm, and War & Diplomacy. Group headers are real buttons
with `aria-expanded`; closed actions are not rendered, so a section-local letter can never
activate an invisible deed. Opening or closing a group updates that group in place without
rebuilding the commitments, focus, or other group controls. Every available daily focus
appears together in one block above the category accordions; the accordions split and count
only deeds by category. The stable `1`–`6` section keys do not renumber when a role has no
actions in one category, preserving muscle memory across promotions and temporary states.
The optional action-type layout uses the same retained accordion behavior and lazy status
construction, but presents three stable deed sections after Daily Focus: direct/repeatable
deeds, personal decisions, and ruler decisions. Direct action flow supplies the default
classification; authored `layoutGroup` exceptions keep raids with deeds and realm, foreign
policy, religious-office, and technology choices with ruler decisions.

During childhood the focus block contains exactly Study and Play. Adult-only deeds that
otherwise fit the child's station and situation remain in their normal groups as disabled
rows whose disclosure says they unlock at age 16; they are not removed and do not renumber
the surrounding catalogue. Better the Household remains actionable when an inherited
standard can be reduced, while its purchase controls expose their childhood restriction.

Building Deeds first evaluates only each deed's visibility so every accordion retains an
exact count. Cooldowns, technology gates, and potentially expensive eligibility reasons are
evaluated only for open groups, when their controls are constructed. Returning through a
player tab click or panel-cycle shortcut reuses the mounted Deeds tree if no UI refresh has
been requested since its last render, preserving its controls, listeners, disclosure state,
and expanded details. Any exact or natural state refresh marks that tree stale immediately;
the next Deeds visit then performs the full exact render before reuse is allowed again.
While Deeds remains open, natural time updates mounted deed statuses every seven game days
and at fast-forward completion; collapsed groups still calculate their current status only
when opened. Mounted deeds with known readiness turns also update on the exact day their
cooldown expires, without calculating picker targets during the panel refresh. The playable
rank-up launchers do not participate in either eligibility path: they remain actionable for
their current rung and defer the full check to their modal. The playable character crossing
age sixteen is an immediate lifecycle boundary:
the retained tree rebuilds on that live refresh so Study and Play give way to adult focuses
and every otherwise-eligible adult deed unlocks without waiting for the bounded interval.

Registered Deeds sections

FBDATA.deedSections owns the complete Deeds layout, including tutorial guidance, ongoing commitments, campaign cards, household summaries, Daily Focus and the deed accordions. The panel dispatches bounded renderer types in declared order rather than naming a section list. Theme and action-type layouts retain their existing order and grouping; a section with layout both participates in either. Equal order values use lexical section id as the deterministic tie breaker. Keyboard section numbers follow the available registry order. Story cards join the deeds sections named by FBDATA.storyPlacements; a section holding only story cards is shown and numbered like any other. Placement is presentation only and stores nothing in saves.

Each deed names its section and protected handler. FB.deeds supplies section lookup, filtered membership, localized section text and trusted registration. A section's optional system requirements and bounded availability conditions determine whether it appears. Unavailable primary sections also hide their deeds and prevent normal deed execution; existing action eligibility and technology checks remain in force. Runtime JSON mods add ordinary deed sections and declarative deeds in the same validated transaction, without executable UI callbacks. Story sections render attached stories through the existing shared story card and sheet.

Accordion bodies remain lazily constructed and retained when collapsed. Modal Back, Cancel, Not now, Close and Escape continue through shared navigation. Exact Deeds redraws retain the scrolling sidebody position, expanded Details and the focused surviving panel control; ordinary modal returns can reuse the mounted panel. A registry revision or availability change invalidates reuse, so a disabled section cannot leave stale visible controls.

Technology impact: this is a presentation and registry refactor of existing actions. No new player capability or research gate is introduced, so no technology review ledger entry is required.

## Self and Kin

Self keeps the house name and pencil in one flex row, aligned to the left with
an explicit gap; long house names wrap beside the fixed-size edit control.

Self skill labels shrink and wrap beside the portrait as desktop sidebars narrow. Numeric values retain their own space and stay inside the panel, with no horizontal scrolling or clipped numbers.
The Self overview places its skill bars beside the compact portrait; both the portrait and
the narrow button directly beneath it open the equipment sheet. Traits sit below the
overview, before the full identity and household details. Self and full character sheets
group trait chips in the fixed order Disposition, Formation, Reputation, Condition,
then Other, preserving the character's stored order inside each class. Compact event,
family, and other character cards keep one flat chip row. Trait chips are native
focusable buttons: hover gives the class, acquisition guidance, and exact root/grouped
effects, while click, tap, Enter, or Space opens the same detail modal. Sibling-courtship
trait effects are the exception: both surfaces use understated character-tendency phrases
and qualitative inclinations, leaving the exact kinship, live score, and chance to the
courtship review. Unclassed
mod traits appear under Other. Titles and Possessions use collapsed-by-default,
counted accordion rows matching the Deeds group controls so large realms and armories do
not dominate the Self panel. When expanded, Titles presents high dignities as aligned rank-and-style rows and renders
directly held demesne counties as a dedicated multi-line list under a clear count header,
preventing large territorial rosters from squishing dignity labels. Title styles and county
names are interactive links that navigate directly to the target county (or duchy/kingdom/empire
capital) on the map and Land panel. Active maintained standards appear in the livelihood summary
as compact icons with numeric levels; dormant purchased levels stay off that active row.
The Self panel's work summary is an action that opens Work & Enterprises directly; the persistent
Network action and contextual Deeds action remain alternate routes. Religious standing and office
rows remain informational because there is no separate character-standing sheet.
The full-name heading leads the mobile/short-screen drawer,
where that drawer covers the topbar, and is hidden in the desktop panel because the
persistent topbar already names the character. On desktop, a subtle divider separates
Traits from the rank, age, culture, faith, and health details below.
The rank value is a native link-styled button. It opens a compact realm-and-demesne
sheet showing the current seat, direct holdings and capacity, realm-wide territory,
vassals, landed tax and levy, and the directly held county names.

Compact in-panel edits, such as House rename, sit inline beside the value they change as a
small bordered icon button with an accessible localized name and tooltip; the icon is
decorative and the button expands to the 44 px touch target on compact layouts. Its modal
form keeps Rename in the body and Back/Close in the shared sticky `.gm-footer`,
using the shared body-action layout for the form controls.

Kin is reserved for the dynasty and wider family tree; it does not repeat local lords,
stewards, priests, friends, or rivals. Political notables remain in Land, while personal
and local ties remain in Network. Relationship labels follow the current protagonist's
resolved kin graph; a founder's compatibility `role:'sibling'` tag cannot relabel that
person as a sibling after succession to the next generation. The dedicated Children
section uses that same resolved graph rather than only the protagonist's saved backlink,
so it agrees with the family tree and succession review after a collateral succession.

The Family Tree uses its own near-viewport sheet instead of the generic narrow dialog, so
wide generations have the available desktop map area. Names and relationships remain
legible on the face of every portrait. Fine-pointer users can drag any non-interactive tree
background to pan its viewport, and hovering or keyboard-focusing a portrait opens the
standard character summary in the shared side tooltip. Opening a character from the tree
creates a modal-history entry: **Back** restores the same tree view, including branch,
focus and internal scroll state, while **Close** dismisses the complete stack.

The single family canvas finds the nearest recorded common ancestor of the house founder and current
player, then begins up to two recorded ancestor steps above that connection and follows every
recorded descendant generation without an arbitrary depth cutoff. Retaining this nearby ancestry
keeps the founder's parents and sibling branches visible after succession. It also keeps a
collateral succession connected by its real bloodline rather than falsely drawing the founder as
the heir's parent. A genuinely disconnected founder from an
old or modified save shares that canvas with the current recorded lineage instead of creating
a separate scroll area. Maternal and paternal ancestor lines, their collateral descendants,
and stepfamily branches all share this same pannable canvas; the view never creates separate
mother-side, father-side, or stepfamily trees. Their oldest recorded components sit beneath one
neutral whole-family root rail, so a complete pedigree remains one visible tree without
inventing a biological ancestor shared by unrelated parental lines. A relative already used to connect an earlier
branch appears as a dim reference rather than a second authoritative relationship. Direct
ancestors beyond grandparents remain identified as
Great-grandfather or Great-grandmother, then 2× great-grandparent and onward. The same
recorded-parent paths identify deep descendants, great-aunts and great-uncles,
great-nieces and great-nephews, and cousins by degree and generational removal. A house
founder retains the founder role alongside any direct or collateral relationship.

On every initial opening, the canvas and modal body explicitly center and focus the current
player after layout rather than depending on nested `scrollIntoView` behavior or beginning at
the founder. This applies equally to desktop and narrow/mobile layouts. Returning from a nested
character sheet restores the player's later pan position normally. The house founder keeps its founder role label at every viewport size. The blue played-life border takes precedence over the copper founder accent when both apply.
The blood-line, portrait, and panning instructions live behind the title's compact info tooltip
instead of consuming vertical canvas space; hover, keyboard focus, and tap all expose it.

Family Tree portrait tooltips keep their scroll box above the modal navigation footer. Hover and keyboard focus retain the character summary while Back and Close remain visible and clickable.

Played lives in the family tree have a blue border and a Played/Playing label.
The existing ancestry connectors are tinted the same blue along the route between
consecutive recorded protagonists, including intervening ancestors for collateral
succession. No separate succession line or explanatory toolbar text is added.
Prospective heirs are not marked. Missing records or collapsed played cards break
the highlight. Connector colors refresh after branch changes and resizing; ordinary
ancestry layout, keyboard navigation and saved tree position remain intact.

## Land panel and map

Land's narrow
sidebar always stacks labels above left-aligned values, including ruler and
sovereign links, rather than mixing stacked facts with right-aligned columns.

The Land tab groups realm, county, and development facts into compact cards. A county
with authored communities keeps its principal Culture and Faith rows and adds the full
ordered culture-and-faith list, so the political baseline and every available local
start identity are both visible. Short facts
use aligned label and value columns on desktop, while explanatory values such as alliances,
de jure paths, and development history use a full-width stacked row. Narrow and short
layouts stack every Land fact with its label above the value, keeping long translations and
proper names readable without horizontal overflow.

The map Home control zooms Counts and lower ranks to settlement detail. Counts
center on their home county; lower ranks center on their exact home settlement,
falling back to the county at the same detail level if its anchor is unavailable.
An already closer zoom is preserved. Keyboard and Land-panel Home share this rule;
Dukes and higher ranks retain the wider county view. Home also shows the home
county's double border (provinces.md) and leaves the selection as it was.

Market legend labels wrap inside their grid cells when the center map column is
narrow; symbols and labels remain distinct without shrinking the shared text size.

The map HUD exposes a **Map filters** overlay from the 🗺 button or `R`. It presents
nine views in three rows as direct choices instead of making the player cycle through them:
Realm, Mine, Liege; de jure Duchies, de jure Kingdoms, War; Weather, Resources, Market. The
active choice stays marked; Liege and War remain visible but disabled with a short reason
when the player is independent or at peace, and Weather when no county has weather. Below the
views, **Show on the map** holds two switches that work over any view: Events (hidden in a
world without tournaments) and Weather overlay, on by default and kept as a browser-local
preference.
Arrow keys move among available choices, Enter applies one, and Escape returns focus to the
HUD button. While the chooser is open the shared letter grid belongs to it: `Q W E` /
`A S D` / `Z X C` pick the views in panel order, `Shift+Q` switches Events and `Shift+W` the
weather overlay, and no other grid letter reaches Deeds, Network or the pause key. Every
option carries its key badge on desktop only.
Choosing a filter leaves the chooser open, so another view can be selected
immediately; only Market closes it, because the basket picker stands in the same corner.
Map canvas interactions, including panning, keep it open. Close, Escape,
the HUD toggle, or an interaction outside both the chooser and canvas dismisses it.
De jure Duchies and Kingdoms outline every title on the map in pale parchment with a
dark keyline, while retaining the selected county and title focus.
At wider zooms these filters show title names instead of county names. County names
return at close zoom when the visible labels have enough room; other filters show realm,
capital and county names without overlap, as provinces.md describes.

The map HUD also exposes a **Find location** overlay, with `?` as its desktop
shortcut. Its local, cached index covers settlements, counties, duchies, and
kingdoms in the active bookmark; choosing a result selects its county and
centers the map at a scale appropriate to the result type. Arrow keys move
through matches, Enter chooses one, and Escape returns focus to the HUD button.
On the birthplace screen, choosing an exact county feeds that county into the
start picker, while choosing a settlement also selects its stable birthplace
slot. Its settlement matches are limited to the slots visible at the bookmark's
starting development; broader duchy and kingdom results remain map-navigation
aids rather than silently choosing an arbitrary county.
The map overlays and the Market basket picker never share the map corner: opening music or
find leaves the Market view, and the picker waits while Map filters is open. The key of the
Weather and Resources views gives the corner up to any of them and returns when they close.
Portrait maps reserve enough height to keep the six 44-pixel HUD targets (music, zoom in,
zoom out, home, map filters, find) in one rail; shallow landscape maps use a compact
two-column HUD cluster while preserving the same touch floor.

### Map look

The map's colors come from one data table, `FBDATA.mapLook` (`data/map_look.js`;
`docs/MODDING.md`, "The map look"), compiled once into numbers and ready-made style
strings by `FB.mapLook.current()`. `FB.map.buildBase` bakes the land tints by terrain,
the teal sea, the calmer and coarser sea speckle and the ink-tinted borders and coast
into the existing base and flat images. It adds no canvas and no per-pixel work beyond
the old pass, and a frame only copies finished images. Each realm's color is mixed over
the ground at the table's strength after a light wash toward grey, so neighbours stay
apart; the player's own realm skips the wash and uses the color and opacity chosen in
Settings exactly. Place, capital and title names are bold, near-black ink on a thin light halo
(a 2 CSS pixel stroke, half of it outside the letters), so they stay readable under the weather
wash, which lies over them. Realm names are translucent dark ink with a faint halo, and wasteland names use their own softer ink.
The county seat marking is described under Settlement markers. The player's home is a
drawn flag (a pole with a swallow-tailed cloth) standing just below the county centre;
`FB.map.homeFlagBox` gives the rectangle that names keep clear of, together with the strip
below the centre that the earlier glyph held. Hit targets and keyboard behavior did not change.

`FB.map.buildBase` remembers what the two images show: the world, the palette, the rivers and
each county's final color, owner and holder. After a conquest it paints again only the boxes
of the counties that differ, each one cell wider to the left and above, because a cell's border
looks at the cells to its right and below. The same cell painter serves a part and the whole,
so an update gives exactly the pixels of a whole new paint, in the same step as before: the
next frame shows the new colors. Where a box meets a river, the rivers are drawn whole on a
temporary world-sized canvas, freed right after, and only the box is copied from it, since
a stroke cut off by a clip comes out slightly different in some browsers. A refresh that
changes no county paints nothing. The whole world is painted for a new world, a changed
palette or river list, an image that was replaced, resized or lost by the browser, after the
tile path was on, and when the boxes together would cover more than half of it. The county
boxes come from the first whole paint (`FB.provinceBounds` reads the same ones).

### Weather and resources on the map

`js/map_overlays.js` (`FB.mapOverlays`) draws the weather of the day and of the season and the
county resources, in both the plain and the tiled map. Its pictures are painted by
`js/map_icons.js` (`FB.mapIcons`) and its look is data (`FBDATA.mapOverlays` and the washes of
`FBDATA.dayWeatherKinds`, see MODDING.md). It only reads `js/weather.js` and
`FB.countyResourcesAt`; no simulation, save, timing or random draw depends on what is shown.

The **Weather** and **Resources** views replace the realm colors with the tint of each
county's weather or strongest resource, stronger for a higher level and grey for a county
with none. Realm borders and names stay, and nothing is shaded around the selected county.
Every color is paired with a picture: a weather sign or a resource icon with one to three
gold lozenges for its level. A key in the top left corner of the map lists each color with
its picture and name, plus the two main effects of each weather, or the levels of resources;
its × returns to the Realm view. Under the season's kinds the Weather key lists the kinds of day
that the overlay shows on the other views, each on the color of its wash. On small screens the key
starts folded to one 44-pixel line that keeps the colors and pictures of the season and drops the
names and the days; a tap opens it. The same facts are text on the county sheet (its Weather today, Next days,
Weather this season, Forecast and Resources rows); Weather today also has the picture of the day.
In the Map filters panel the Weather view says This season, and the overlay, while it is on, On:
today’s weather. Switched off, the overlay keeps no element, timer or canvas.

The **weather overlay** is a soft, uneven wash over the rain, storms, snow and frost of the day,
above the borders, names and hosts, which it tints slightly. It reaches a little over the sea near
storms and leaves clear land untouched, except that snow lies on for some days after it fell and a
drought shows on its clear days. When the weather of the day changes, the old wash fades into the
new one in at most 900 ms, less at a fast game speed, and weather that stays keeps its strength
meanwhile. With reduced motion, and after a skip, it changes at once. The wash lies over the names,
so it gives way to the selection: thinner over the realm of the selected county (or the group the
map view lights up with it) and over its enemies in red, thinnest over the county itself, at the shares in
`FBDATA.mapOverlays.weather.selected`. The finished picture is kept at full strength, so a new
selection only puts it up again, in a task after the frame. In the Weather, Resources and
Market views, where color is the key, the wash is left out. Each front of the day has one sign
where there is room (rain, storm, snow, frost or drought; lying snow has none). In the Weather view,
whose colors are the season's, the signs are those of the season too. Signs come last: settlements,
hosts, march orders, names, the home flag, map buttons and open panels keep their places, and a sign
moves to a free place in its front, shrinks to three quarters in a narrow one, or is left out. A
sign keeps its place, through a pan and from one weather to the next, while its own weather covers
that place and nothing else takes the room. New signs fade in and old ones out with the wash.

**Resource icons** stand on the map in the Resources view, and in every view at close zoom
(zoom 12 and up). Farther out, nearby counties with the same resource share one icon; the
grouping is worked out in world order for a band of zooms, so panning never changes it. At
close zoom a county's whole row stands inside it, else a smaller row, else its rarest
resource, else nothing, and they leave the place of the county's own name free where they can.
Other names step aside for icons, and icons give way to hosts and orders.

Cost. The wash is a canvas at a quarter of the world grid each way. The one for the next change of
weather is worked out ahead in slices of a few milliseconds between frames, and painted into a
second canvas on its day; the browser alone fades between the two. If it is not ready then, the old
one stays up and the newest day is prepared next. Nothing is prepared during a fast-forward; what
comes after it finds the day that is then current. The canvases
lie in an element of its own right above the map canvas (`#map-weather`, which takes no pointer
input) and the browser stretches them: a frame only sets their transform from the view it draws
(`FB.mapOverlays.placeLayers`), so both move together, and a change of weather draws no frame of the
map, no map tile and no world image. A frame does that last, and puts up its signs in the same step:
after a changed style, the next font set on a canvas makes the browser work out the styles of the page,
which would stop the drawing halfway. The element is hidden in the views where color is the key and
exists only while the overlay is switched on. Each sign is a small canvas of its own in a second
element above it (`#map-weather-signs`), placed from the corner of the world, so a pan moves only
their common parent. The pictures of the signs and the places they may move to are worked out in the
same slices as the wash. The new colors of the Weather view are computed in bands in the same way.
Panning copies finished pictures. Icon sheets are painted once per size, at most eight at a time. The
search for free icon places at close zoom tries a limited number of places in one animation
frame, fewer while the view pans and none while it zooms, and goes on in the next, or once a moving
view rests. The weather signs do the same: while the view pans, a sign that stands stays and a new
one is added only where its front's own place is free, while it zooms none is added, and a moment
after the view rests the missing ones look for another place, without a frame of the map. Which hosts
the player commands (`FB.commandedHosts`), a search through offices and contracts, is worked out once in a frame for the signs, the icons and the hosts together. All of
the overlay's canvases count against the memory cap of the map tiles, on phones only what passes
2 MB, so that the weather does not make the tiles of a dense phone screen coarser. Switched off, it
holds no canvases and is prepared again when switched on. After a lost canvas context everything is painted again.

The signs move: drops fall, the bolt flashes, flakes sink, a glint runs over the frost and the air
ripples above the drought. Each loop is a sheet of eight pictures (`FB.mapIcons.drawLoop`), painted
one or two at a time as they are first needed and copied into the sign's own small canvas eight
times a second. A step of the loops draws no frame of the map. Rain and storm show each picture for
one step, the others for two, and nothing fades inside a loop. At most twelve signs in view move, of
at most six pictures and sizes; the others stand still. All of them stand still with reduced motion,
on a hidden page, during a fast-forward and when the player turned Moving weather icons off in
Settings (`FB.mapIcons.mayMove`), which also frees the loops. They move on phones and with Map detail
set to Simple too. On a phone with map tiles a loop is made only where it leaves the map as sharp as
without it (`FB.mapTiles.roomForLoop`): tiles out of view and loops no sign has used for two seconds
make way, and a sign that still finds no room stands still. Loops that would cost the map a level
later, after a zoom or beside a border image, are freed before the frame is drawn.
The few signs in the key and on the county sheet move under the same rules as long as they are on the
page (`FB.mapIcons.movingElement`); there the rays of the clear sun turn.

### Map tiles

`js/map_tiles.js` (`FB.mapTiles`) draws the map backdrop when the Map detail setting is Full;
on Simple the map draws exactly as described above. The choice is the browser-local
`mapDetail` preference. A player who never chose one follows `FBDATA.mapDetail`
(`data/map_look.js`), one value for desktop (Full) and one for phones (Simple; any touch or small
screen), read when the page loads. The preference stays empty until the player chooses, so a
changed default reaches everyone who left it alone. `FB.mapTiles.setDetail` stores a choice and
switches the map at once, with no reload; `FB.mapTiles.setEnabled` is the switch below it, which
leaves the preference alone.

Full falls back to Simple by itself when the browser refuses a tile canvas, or when the memory
cap described below cannot hold one screen of tiles. The frame that finds this out already draws
Simple: the tiles and the worker are freed, and the world images come back. The player's choice
does not change, and Settings says why Simple is shown. Full is tried again for a new world, when
the player chooses Simple and then Full, after a reload and, if memory was short, when the map
gets small enough. Short of that, a zoom whose own level does not fit the cap draws the nearest
coarser level that does, so a very large window gets a softer map and never a partly finished one.
When the browser drops its canvases, every tile is painted again on a new canvas: drawing on an old
one that has not come back yet is lost without an error.
The lowest level has no coarser one: each still frame there adds up the tiles its view really
touches, cut off at the world's edges, and the map falls back to Simple when they do not fit
together. The ring of tiles around the view never causes a fallback. Full returns only to a
smaller map whose view would fit wherever it lies on the tiles, so a pan does not end it again.
When the browser reports that it lost its canvases, every tile is painted again.

On Full the backdrop is painted in 256-pixel tiles at four zoom levels (1, 2, 4 and 8 tile pixels per world cell, the
nearest to the current zoom). Each tile has two layers: a ground layer with the terrain, the sea,
the coast and the rivers, which changes only with the map look; and a realm layer with the realm
colors, the birthplace picker's muting and the county borders, which is painted again after
`FB.map.buildBase` (an ownership or color change). From zoom 8 the tiles use the flat look of
the close-zoom backdrop (no grain), and the vector county borders draw over them as before.

The ground layer is painted by `js/map_paint.js` (`FB.mapPaint`), which works on numbers and
typed arrays only and touches no page element, so it also runs off the main thread. Terrain
tints (`FBDATA.mapLook.terrain` with the wasteland mix) blend softly into each other over a few
cells, with large mottled patches and a fine grain. Hills and mountains get relief shading lit
from the upper left, mountain crests carry snow over bare rock, and gentle rolling ground gives all
land a faint shade. Relief is soft at the farthest zoom and comes up toward the middle one.
Every terrain has its own ground, read from the county's terrain: wooded patches with round trees
in forests (firs north of a set latitude and on the lower slopes of mountains), small groups of
trees on hills, strips of ripe, green and ploughed land with furrows on farmland, grass tufts on
the steppe, pools and reeds in marshes, stones and patches of snow on the tundra, and dunes in
deserts. From the middle zoom in, trees, tufts, pools and stones stand at fixed world places, at
least a set number of CSS pixels apart, so zooming in only adds more between them and they go on
across tile edges; farther out they are left out. They stay off the shore and the rivers, and
farmland has no trees, so it is never taken for woods. The sea runs from a pale shallow band along the coast through open water to deep water
farther out, with a slow swell and pale shore lines (three by default) parallel to the coast, placed at
fixed screen distances. A dark ink line runs along the land side of every coast; it follows the
shifted county grid described below, so the realm layer, selection and hit testing keep the
same coastline.
Rivers wind gently, grow wider downstream, have a dark edge and show only on land; the realm
layer is cut away under them so they keep their color under a realm's wash. Colors, depth bands,
relief, shore lines, rivers and the marks of each terrain come from `FBDATA.mapGround` in
`data/map_look.js`. The painter keeps its lookup data as single bytes: the distance from the coast
at full resolution, the blended terrain tint, the mountain and hill shares and the forest or
desert share at half resolution, and one terrain per county, about 2.5 bytes per world cell with
the rivers. The lookup data and the painter's fixed scratch space count against the memory cap
below. When the ground table fails its checks, the ground keeps the plain look of the base
image, and the two layers together then give the base image's colors.

The realm layer is painted in one shared canvas and laid over the ground into the tile's view,
so each tile keeps two canvases (its ground and its view) and a frame copies one opaque image per
tile instead of two layers with transparency. A tile's realm layer is painted only once its
ground is finished, and a new ground lays the view again.

A frame only copies finished tiles. Missing tiles, visible ones first and then one ring around
the view, are painted after the frame, and until then the simple base image fills their place,
so the map never shows a hole. Painting stays off the main thread or in short slices. A
background worker, started from a Blob in the same way as the autosave codec (so it also starts
from `file://`), builds the ground painter's lookup data and paints whole ground layers, one
tile at a time; it returns raw pixels, which the main thread only puts into the tile. Until its
lookup data arrives, the simple base stands in for every tile. The realm layer and the cut
under the rivers depend on live realm data and are painted on the main thread in bands of rows.
When the browser refuses the worker, or it reports an error or stays silent for ten seconds, the
ground is painted on the main thread too, in bands of 4 to 16 pixel rows, sized by how long the last one took, that give exactly the pixels
of the whole tile, from lookup data built there in one task. Every painting task yields after
about 6 ms, so no task paints a whole tile at once. One memory cap covers every retained map
canvas (width times height times 4): the visible canvas, the base, flat and highlight images,
the border caches or the kept ground, the weather and resource overlay and the tiles, together with the ground painter's lookup data and scratch
space on the main thread and the worker's copy of the lookup data, the world grid and its
scratch space. It is 96 MB on desktop and 32 MB on phones (touch or small
screens), where the first 2 MB of the weather and resource overlay come on top, about 34 MB in all; when a tile does not fit, the tiles farthest from the view are dropped first. A ring
tile that would not fit even then is not asked for and drops nothing. The screen-sized border
image of a de jure view counts from the moment the view is chosen, so the first frame already
takes the level that fits beside it instead of losing finished tiles to it afterwards. On
phones tiles are painted at a pixel ratio of at most 2. When the ratio the ground is painted for
changes (a browser zoom, another screen), every tile is painted again, since river and shore
widths and the marks on the ground are sized by it, and ground still under way for the old ratio
is dropped; a resize that leaves it alone keeps the finished tiles. On every device the world-sized base and
flat images are dropped while tiles are active, so an ownership change or a new map rebuilds only
the realm data and a half-resolution simple base, which stands in for missing tiles.

After an ownership change the rebuild compares each county's realm paint (owner and holder,
realm color and weight, muting) with the one the finished tiles were painted with. A tile is
painted again only when it touches a changed county: a cell of that county inside the tile or
one cell beyond its edge (a border looks at the cell to its right and below). Its realm layer
is laid over the ground it already has, so no ground is painted. Every other finished tile,
at every zoom level, keeps its image. Visible tiles are painted first, then the ring around
the view, in the same short slices as any other tile. The simple base is rebuilt with the new
colors in the same step, so a touched tile shows the right political colors at once and only
its fine detail follows. A rebuild that changes nothing paints nothing. Changes that arrive
before the painting is done are joined: a tile still waiting stays waiting, and the next
change is compared with the colors last asked for. A change spread over more than a quarter of
the counties, or a new map look, paints every tile again. Which tiles a change touches is found
through each county's bounding box in world cells, read from the whole grid once per world
before any change needs it: taken from the boxes the county outlines already read, else read by
the worker once it has no ground left to paint, or without the worker by the main thread in the
same short slices once no tile is waiting, never while the view moves. A change that arrives
before that read has finished completes it in its own task. During a fast-forward the map
refresh is deferred as before (`UI.mapDirty` and `UI.fastForwardFinished`), so the whole
fast-forward is one comparison afterwards, and tile painting tasks do not run until it ends.

With tiles on, coasts and county borders do not follow the square cells. One shared edge shift
(`FB.mapPaint.shiftAt`) moves every point of the drawn map by less than half a cell on each
axis: a gentle wave over a lattice of four cells plus a small jitter at every cell corner,
blended smoothly between corners and fixed by the world grid, so it never changes between
frames or saves. A drawn point shows the county of the shifted point, and where three cells
around a corner belong to one county and the fourth is a different county, that county's
corner is cut off so the border runs diagonally (`FB.mapPaint.drawnAt`); land never turns into
sea or sea into land by the cut. Both tile layers paint from this drawn county per tile pixel,
and the coast ink, shallow band and shore lines measure from the shifted coast.

Everything laid over the tiles follows the same edges. A tap, a click and the keyboard pick
read the county under the drawn point (`FB.map.countyAt`), so a tap near a border picks the
county the player sees, and a tap on drawn sea picks nothing. The selection and realm outlines,
the province outline used by every overlay (`FB.provinceOutline`), the close-zoom county
borders, the de jure borders and the market colors trace the drawn edges, including the cut
corners. From zoom 6 the darkened area around a selected realm or the birthplace picker's
choice is filled from the same drawn shapes; below it the shade comes from the raster and stays
under the outline. The muted counties of the birthplace picker are painted into the realm layer,
so they follow the drawn edges directly. From zoom 1.5 settlements, armies, war targets, raids,
travel routes, market routes and tournament markers are placed at the drawn point of their
grid point (`FB.map.markPoint`), so a marker sits in the county it belongs to; below it the
shift is under a pixel. With tiles off nothing is shifted.

The outlines around counties with troops, drawn below zoom 1.35, stroke the county's closed
drawn shape (`FB.provinceShape`) when tiles are on. It holds the same edges as
`FB.provinceOutline` joined into a few loops. That outline starts a new line for every half
cell, and stroking thousands of those on each frame slowed the far view. With tiles off the
overlay strokes `FB.provinceOutline`. The outlines of the selected county and its group are
closed loops of the drawn edges for the same reason.

The close-zoom county borders are traced from the world grid in blocks of 64 cells. With tiles
on each block is traced once and its edges are joined into lines between the same two counties,
which the map keeps until another world is loaded (64 blocks, or one screen when that is more;
the least recently used go first). An ownership or color change only sorts the kept lines by
border strength again and repaints the same canvas, so the new strengths show in the next frame
without reading the grid. With tiles off the borders are traced again after every change.

With either Map detail setting, while the view pans at one zoom or rests, the **kept ground**
(`js/mapview.js`) holds one picture of everything that stands still on the land: the backdrop
and the county borders. A frame paints only the strip a pan uncovered
and the tiles that changed, then copies the picture. It wraps around on a sheet of separate
pieces (512 pixels wide, 256 on phones), because a browser copies a whole canvas that was shown
before it is drawn on again. Where the memory cap has room without a coarser tile level, the sheet
reaches 192 CSS pixels beyond the screen on each side (64 on phones), and what a pan is about to
uncover is painted in a task between frames once half of that is used up. A resting view goes
without the margin where the tiles around it would have to be dropped for it, and a pan gives
it back there once it has stopped for 160 ms. Without the margin a pan
keeps its ground only at close zoom and for the smoothed world image far out. On phones, Simple
keeps no ground below close zoom, moving or at rest: its one world image reaches the screen in
less time than the pieces of the sheet. A pan follows the
view in whole pixels; at rest the picture is drawn once more, exactly. Anything it shows that
changes (`groundKeys`) makes the next frame draw directly. A new picture is painted piece by piece
in tasks of about 5 ms, and frames are drawn directly until it is complete. Over a resting Full view,
a new season and repainted tiles do not discard the picture: it stays up while its changed pieces
are painted again in the same short tasks, and one more frame shows the result.
`FB.map.keepGround = false` in the console draws every frame whole, to compare. The sheet and the cached picture of the county
borders share one allowance under the cap: only one of them has pixels at a time.

The wheel, the zoom buttons and the zoom keys do not jump: they set the zoom the map is to reach,
and the animation frames take `FB.map.zoom` there around the same point of the screen, nine tenths
of the way in about 100 ms whatever the frame rate. Another step moves the target. `FB.map.zoom`
is always the zoom drawn. Pressing on the map stops the zoom where it is, centring, fitting the
view and a resize drop the rest of it, a pinch follows the fingers directly, and during a skip or
with reduced motion the zoom is set at once, as by `FB.map.zoomIn` and `FB.map.zoomOut`. A wheel
event counts by its size: 100 pixels or three lines are one step of 1.18, at most three steps an
event, so the small events of a touchpad zoom a little each; sideways scrolling does not zoom.
The Scroll zoom speed setting (`FB.map.scrollZoomSpeed`) multiplies those steps, not those of the
buttons, the keys or a pinch on a touchscreen.

While zooming, the tiles already present are stretched to the new zoom and no tile is painted;
the level matching the new zoom is chosen and painted once the zoom has been still for 200 ms,
and the view sharpens tile by tile. A tile missing at the current level is filled from a
finished tile of another level, stretched, before falling back to the simple base. While the
view moves in an animation frame, tiles are copied without smoothing and the county and de jure
borders are stroked directly instead of through their caches, the county borders only as far as
they lie in view; a smooth frame follows 150 ms
after the view stops. Only the area outside the world is cleared before the tiles are copied.
While the view moves, painting tasks yield after about 3 ms and only visible tiles are painted;
the ring around the view waits until the view is still.

### Settlement markers and the settlement sheet

The canvas adds a settlement layer in screen space between the selection overlay and
the army/objective/traveler passes. The layer is reserved for close inspection: below
zoom 6 there is no settlement rendering at all, so ordinary panning and zooming never
pays for it. From zoom 6, county heads and authored cities show as shape-coded
markers — circle village, square town, diamond city — never by color alone. From zoom
12, every currently visible settlement of a county draws as its procedural emblem
(`js/siteart.js`: a deterministic cottage cluster, towered town, or walled city
generated from the physical site slug, one fixed canvas cached per rank/site and
scaled to the zoom at draw), sized in css pixels and growing with zoom up to a cap;
the county head (the county seat) carries a red ruled line under its name, or a
short red rule under its emblem when the name found no room, and the bare markers of
the intermediate band keep a ring in the same red; the map zooms to 80x so dense historical
clusters separate. Settlement name labels live only in this emblem band, so the
intermediate band stays bare markers. From zoom 6 the backdrop cross-fades from the
noisy base raster into a flat sibling — one solid tone per county, no baked
borders — and county boundaries draw as an anti-aliased vector pass that cuts the
raster staircase into smooth diagonals with the same demesne/realm/sovereign
strength graduation, so the close-up reads crisp rather than blocky or blurred.

Labels reject
deterministically on rectangle overlap in priority order (kind, head status,
authored status, province/index), each name label sits below its emblem and moves
above only under collision pressure, drawn emblems
count as obstacles for later settlement and county labels, and a rejected label
keeps its marker and tap target. Only markers drawn on the last frame are hit targets, in a
reused `FB.map.visibleSites` list cleared on bookmark switches; the named hit radii
(7 mouse, 15 touch/pen screen px) are a floor that widens to the drawn emblem's
half-size, with overlap resolved by nearest center, then that same priority.

An ordinary marker tap selects the parent county and opens the settlement sheet for
the exact slot. Every explicit county-targeting mode — new-game province picking, the
travel picker, army selection and march orders — keeps receiving the parent county, so
a marker never blocks the county beneath it; keyboard province navigation stays
province-based. `UI.showSettlement(pid, index)` is universal: it names the county,
holder, localized kind, and a compact development summary. Growth thresholds and
development history move behind its hover/focus tooltip on desktop and inline details
disclosure on touch/tablet layouts. The sheet shows matching household plots, manor, and
enterprises when present. For the county's tier-3+ player holder, it also lists the
buildings and ruins of the exact slot. Each building, ruin, or fort renders as a compact
card with an icon, name, and one-line effect. Fort cards also keep the next-tier
quote, requirements and action visible. Supplementary stakes and description
sit behind a per-card details disclosure (a hover/focus tooltip on desktop, an inline tap
toggle elsewhere, one or the other per layout), and demolition rides inside the owned
card as an icon button. Authorization lives inside the sheet, so foreign, non-demesne,
and commoner sheets omit county works entirely, while a valid tier-3+ held settlement
keeps their information plus construction and demolition.

Building Works and the building and landmark cards on the Land panel and settlement sheet
are described in docs/designs/development.md (Building Works groups).

## Network panel

Network's Alliances & pacts, Governance, and Royal Council use the same action
renderer, including keyboard shortcuts and responsive details.

The contextual **Network** panel (`N`) answers who is tied to the current household and
what that relationship does. Its six sections are Household (resident family,
capacity-limited retainers, office, pay, work assignment, and maintained-standard
summary/upkeep), Connections (canonical
friend, cultivated contacts, rival, suitor, priest, steward, encountered neighbor, and lord), Trade & Guild (career,
rank, standing, exact income modifier, enterprises, partnerships, positions, bounded
guild commissions, and the shared privilege roll), Political Blocs, Realm, and Local folk. For a qualified territorial ruler,
Political Blocs is the compact shared-court summary and Realm contains one
Governance route, foreign ties, and the computed levy ledger rather than duplicating
liege, vassal, Estates, or Council prose. Other protagonists retain the compact legacy
relationship summary. A Town Councilman sees the seat's county, active ordinance and
expiry, and next available session in this Realm section; these are reads of the local
office record and consume no RNG. Empty sections explain what is absent rather than inventing
placeholder people.

Network keeps Household, Connections, Trade & Guild, Political Blocs, Realm, and Local folk
distinct. A person or realm
appears once within a section with combined role labels, but may still appear in another
section for a genuinely different context. Household includes valid unpaid family-office
holders, including manageable siblings serving the family. Their existing portrait rows
combine relationship, office, unpaid duty, career and the same benefit text as paid
retainers; immediate-family holders gain this context without a duplicate row. Resident
family and paid-retainer counts and costs retain their existing economic scope.
Character and ruler rows open the consolidated
authoritative cards; Governance, Household Plan, Council, guild favors, vassal favors, and
other focused management routes remain separate. Row states such as open slots, warnings,
commitments, opportunities, and vacancies use the same desktop tooltip or touch/tablet
disclosure instead of face chips. Section attention still covers active commitments,
warnings, opportunities, missed retainer pay, and vacancies even when routine context is
collapsed. On desktop, `1`-`6` select those sections in order, opening a closed
section, scrolling its heading to the top, and focusing and highlighting it. Pressing the
active section's number again collapses it; its next press reopens it. The active
section assigns `Q W E / A S D / Z X C`, then their Shift variants, to its first 18 visible
management actions, matching Deeds. Character, ruler, and political-bloc rows that only
open an information sheet never receive a letter shortcut. Household is active by default
for a newly opened life; touch layouts show no keyboard selection or badges.
Character rows keep the portrait, left-aligned name and context, and Standing value in one
non-wrapping row shell on compact layouts. The text itself may wrap within its column, but
Standing does not fall onto an unrelated line beneath it.

Network uses the same disclosure for routine **Established**, **Known tie**, and **Vacancy**
labels instead of rendering those words as face chips. Household and Connections
disclosures add the character's age, home, section-relevant roles or ties, standing, and
the gameplay significance of that relationship. Political-bloc disclosures add the
bloc's definition, leader, influence, any current forecast or posture, the four most
influential member houses, and the three strongest interest reasons. Larger member and
interest lists show their omitted count and direct the player to the complete Governance
breakdown instead of creating a viewport-height tooltip. Urgent warnings, opportunities,
and active commitments remain visible on the card face, except a realm's redundant war
warning chip: its visible war-status line already carries that state. The player's own Household entry
is explicitly identified as **You — Household head** on both its card and disclosure.

Network appends **Local folk** as section six, leaving shortcuts 1–5 unchanged. It shows
the player’s physical home or arrived destination roster grouped by settlement and
household; while on the road it shows an explicit empty state. Adults open their normal
character sheet, where an unmet resident offers only four daily-life meeting settings.
The first resolved meeting records a **Known contact** and unlocks the ordinary cultivate,
gift, friendship, courtship, hostility, intrigue, and retainer actions. Assigning personal
attention changes the Connections label to **Cultivated connection**. Children remain
profile-only household context.

The Network Household summary keeps ordinary counts and costs as aligned two-sided rows.
The potentially long active-standards value receives its own full-width line, preventing
icons, levels, or translated names from collapsing into one-character columns.

Connections begins with the same personal-attention summary as Deeds. The item card's
compatibility recipient picker still shows exact +Standing and disables a person for the
remaining shared cooldown; character and ruler sheets are the primary unified gifting
surface. All assignment, friendship, courtship, and gift buttons are native focusable
controls, so the same labels and disabled state remain available to keyboard and mobile
users.

Connections also keeps the protagonist's **Direct liege** as a dedicated person row at
every station where one exists. Unlanded households use their living local-lord character,
falling back to the reigning ruler of the home county's direct holder when a start has no
local role; landed vassals use the reigning ruler of `player.liege`; sovereigns show no
invented superior. The row deduplicates with friend, rival, lord, or other roles and opens
the same authoritative character/ruler sheet. This is relationship discoverability only,
so it introduces no technology-impact review entry.

The panel summarizes other systems and links to their focused controls. Character sheets
remain the place to call a friend or manage one retainer; Work & Enterprises remains the
staffing surface; Royal Council remains the crown-office manager. Retainer hire,
dismissal, and friendship replacement use the standard focusable modal and confirmation
patterns. Guild and vassal favors are direct focusable Network actions whose buttons state
their full cost and duration before activation. Network is hidden in observe mode alongside
other protagonist-only panels.

The Network Household section body forms one bordered card below the section
toggle. It contains counts, costs, active standards, Household Plan, Hire a retainer
when available, character cards and Show all. The generic introductory sentence
is omitted. Collapsing the section hides the entire card.

Connections uses the same bordered section-body card as Household, enclosing
its attention summary, related actions, character rows and Show all. Its section
heading remains outside the card and collapses all of that content together.

All six Network sections use this same bordered section-body card, including
Trade & Guild, Political blocs, Realm and Local folk. Summaries, actions, rows,
empty states and Show all stay inside; section headings remain outside.

Network section-body cards share Land's opaque dark background (#1c1710), quiet
border and 8px corners through one CSS rule. Inner person and action cards retain
the shared raised-card and control styles. No gradient or transparency is used
on section backgrounds.

Unboxed labels and helper text on Network section backgrounds use main ivory
for contrast. Inner cards keep their existing label and supporting-text colors.

## Work and Household Plan

The Work & Enterprises deed remains available to an adult protagonist below county rule, and
at every station to a household that owns an enterprise (see holdings.md),
because an owner may hire qualified local labor even when no resident relative can staff
a business. The sheet treats a tier-3+ protagonist's career as a read-only former calling
when they worked one (`FB.playerFormerCalling`). A ruler who began with land has none: the
Self panel shows Work and enterprises… in its place and the sheet lists them with No occupation.
Career changes, guild steps, and personal enterprise assignment are removed while household
occupations, religious-office advancement, business staffing, and local hiring remain
available. Its Group enterprises and Enterprise order selectors use the
same parchment treatment as the Market basket picker.

Work & Enterprises and Network share a render-only large-list grammar. Every semantic
section is a native, independently collapsible button. Both surfaces move total and
needs-attention counts into the project-standard hover/focus tooltip on desktop and `?`
disclosure on touch/tablet so their navigation stays uncluttered. Work row faces keep a
plain critical career/staffing state, while guild history, assignment explanations, base
value, locks, and other audit prose use the same tooltip/disclosure path. Rows are ordered
by attention state, stable role/state
priority, their existing meaningful order, and stable identity; changing income, Standing,
or another daily number does not reorder otherwise equivalent rows. Disclosure, focus, and
scroll, plus Work's filters and search, are in-memory UI state only. They consume no RNG and
never enter a save.

The shared large-list threshold is **12 total rows per surface**. Above it, each section
initially shows every needs-attention row plus **5 routine rows**. **Show all {count}**
reveals the remaining routine rows in that section. Owned enterprise rows are exempt:
all owned businesses appear by default, including staffed ones and grouped views. Work also exposes an explicitly labeled
literal local search and All, Needs attention, Assigned, Staffed, Idle, and Unavailable
filters; search and non-All filters show every match rather than applying the routine
budget. Network omits this toolbar so its six sections remain the navigation. Work
distinguishes no records from a filter/search with no matches; Network simply explains an
empty section. Hidden rows use the native `hidden` state, receive no positional shortcut,
and leave the accessibility tree.

Work adds a session-only enterprise view on top of that grammar. Its compact default
keeps idle and blocked property before staffed property; alternate deterministic sorts
cover localized name, acquisition order, authored base value, live yield, settlement,
and staffing state. Enterprises may remain in one section or be grouped by Farming,
Craft, and Trade profession or by exact derived settlement. The selected view survives
opening and returning from an enterprise. Household Plan consumes the same sorted
enterprise records for assignment labels and exposes the shared order selector, but it
does not pretend its person rows can be grouped as properties.

Work keeps Household work and Family enterprises separate. Household rows label settled
careers/offices, genuinely available career choices, former callings, and authoritative
unavailability without treating every unassigned character as a problem. Enterprise rows
are exact uid-backed instances ordered idle/actionable before staffed; they show worker,
lock, settlement, and live yield. The summary reports owned, staffed, idle, blocked, and
approximate seasonal yield totals, while **Staff all idle enterprises…** remains the
explicit bounded bulk review.

Work separates owned businesses under Family enterprises from settlement purchase
links under New enterprises. The staffing assistant action sits above the owned
section, outside its disclosure, including when the list is grouped.

The Work & Enterprises overview has no automatic positional shortcuts or positional badges.
Tab, Enter/Space, Escape and explicit Back remain available; filtering and returning
from nested views must not reinstall number hints on this overview.

Network → Household also opens the responsive **Household Plan**. Its desktop modal uses a
wide seven-column table ordered as household head, resident family, then paid retainers.
On narrow or short layouts, each person becomes a stacked card and every cell repeats its
localized column label. Education, instruction, work/standing, assignment, match, and
equipment summaries are derived from their owning APIs; actionable cells are native
buttons that retain modal focus, Tab/Enter/Space, minimum touch sizes,
and browser-history Back. The scope introduction uses the modal-title details affordance.
Touch, tablet-width, and short layouts keep each primary status and warning on the card
while moving secondary and tertiary helper lines behind an adjacent touch-sized `?`
disclosure. Actionable cells retain a raised parchment fill, bronze border, and gold edge
accent in their resting state, so they remain visibly distinct from read-only text before
the player taps or focuses them. The Education Policy and Descendant Match Assistant
summaries use the same
compact disclosure for the helper lines beneath their titles. Opening a
character-specific picker records that person's row and its current offset inside the
ledger; Back, Cancel, or a completed return rebuilds the authoritative plan and restores
that row at the same reading position, with the old numeric scroll position as a fallback if
the person no longer belongs in the plan. Picker cancellation and no-day changes re-render
the plan, while day-spending career, retainer, enterprise-purchase, religious-office, and
match choices advance the day and then rebuild the originating plan or person manager beneath
any queued event. Its bottom-pinned footer is outside the ledger's own scroll pane and owns
only Back/Close, with Back disabled at the root. Whenever an enterprise is idle, the staffing-preview action stays inside the
scrollable plan beneath the ledger and uses the same tooltip/disclosure treatment as other
helper copy. A successful no-day apply returns to this authoritative table rather than the
intermediate Work & Enterprises sheet.

Enterprise Plan replaces the enterprise staffing preview title and entry labels.
One Upgrades card adds native settlement/type selectors and full-width batch actions.
Totals and affordability stay visible; shared hover/focus and touch Details itemize
costs and blocked upgrades. Each click buys one level per eligible business, with
staffing consequences disclosed. Redraws preserve selection and scroll.
Upgrade action rows reserve space for the mobile Details control: the action
shrinks and wraps within the remaining width instead of pushing Details off-screen.
Applying household staffing refreshes Enterprise Plan in place; Back returns to its
origin. Compact Household Plan cells give Details its own grid column and include
the touch target in the row height, so short values cannot overlap the next row.
Compact match cards place candidate names above their Details and Pledge controls
to preserve readable names inside narrow dialogs.
Phone rank comparisons stack Current and New vertically with a downward arrow,
leaving the full card width available for each rank name.
Grant settlement recipient cards use a compact identity column beside a visible
48px Details button; expanded details span both columns below the selection.
Recipient identity uses the portrait's actual 40px width, with name and standing
aligned beside it. Details occupies its own grid cell without overlapping the
selection button or using a raised z-index. No empty bottom row is reserved.
Enterprise purchase cards likewise reserve a bottom row for compact Details, inset from the purchase action's lower edge. The purchase action overrides generic list-button margins so that inset remains intact. The disclosure participates in positioned painting after the purchase action with an automatic z-index. The enterprise catalogue scrolls in its own content region above the separate navigation footer, with eight pixels of scroll padding and disclosure scroll margin to keep touch targets clear of fractional clipping at the scroll edges. Bottom content padding also lets the final disclosure clear the footer. Modal history retains the position of content regions marked data-modal-scroll along with the originating control and expanded Details.
Household Plan's Enterprise Plan entry uses a separate Details column whose touch
target contributes to row height. These controls stay in the scrolling content,
without a raised stacking layer that could cover the modal footer.

Enterprise staffing compares Household plan and Local workers in two cards, each
with its own action. Idle businesses before/after, payment now, recurring new wages,
and extra seasonal income remain visible. Estimated local income includes those
new wages; the header disclosure explains assumptions. Recommendations use text and
a highlighted border, with explicit blockers for unavailable options.

Work-list return rendering captures scroll before deferred focus and scroll events
can replace it. Staffing-preview redraws manage scroll explicitly and disable
browser scroll anchoring so updated summary content does not shift the restored view.

On phone and short-screen
modal layouts, each disclosure
control matches the height of the neighboring action family: ordinary card actions,
participant rows, event choices, and fixed equipment slots remain aligned rather than
mixing 40–52 px controls. Better Household standard steppers use that same switch:
roomy pointers get action-specific hover/focus terms, while compact layouts get one
48 px `?` that expands both decrease and increase consequences inline.

## Character sheets and interaction cards

### Immediate-family navigation

Ordinary character sheets use the existing family portrait strip for spouses,
children, parents and siblings, including the player's descendants. Relations
are relative to the character being viewed. Each link opens a character sheet;
Back restores the originating sheet's scroll and link focus at mobile and
desktop widths. Nieces and nephews expose ordinary arranged-match management
without acquiring household work or education controls.
Royal character sheets show the same court-family strip and courtesy title when
opened directly, from a Pledged to link, or through the ruler's family. Personal
audience restrictions do not hide family information. Direct-profile family links
retain the originating sheet, scroll and link focus on Back; the realm sheet keeps
its existing court navigator.
Court chips identify relationships to the displayed person first (Wife, Husband,
Mother, Brother, and so on). If a consort is unrelated to that person, the chip
names the ruler explicitly: **Consort of Count Ingelram**. Likewise a ruler's
sister viewed from the consort's sheet reads **Sister of Count Ingelram**, retaining
the Heir marker when applicable. An unclassified relationship names the ruler's
court instead of implying a family tie to the displayed person. Courtesy titles
remain Countess/Duchess and their equivalents; these labels change no relationships.
The consort chip follows the ruler's actual marriage, including the player, rather
than requiring a generated court slot. Their recorded children therefore show both
parents. A spouse already listed in the compact court is shown only once. These
links retain the existing character-sheet Back, focus and scroll behavior.

Every reigning ruler uses the standard character sheet, rather than a duplicate
realm-ruler sheet. Their title, **Realm muster** line, court, political actions, and
personal actions share that one sheet; the muster names the current approximate troops
the realm can raise. An active war is the first notice under the card, and the Land tab
places the same linked status line directly below its county heading. The notice's realm links always
open the linked ruler's sheet — including the player's own realm, whose self sheet wears
the same ruler frame (rank title, muster, war notice) while still skipping the foreign
Standing and diplomacy card. Each ruler notice follows the live war record with a compact
goal for the attacker and defender (or both great-holy-war coalitions), so either linked
sheet explains what both sides are trying to achieve. A sheet reached through a return
chain shows both **Back**
(walk the chain) and **Close** (dismiss the modal outright), so linked sheets can never
trap the player in a back-and-forth loop. The larger skill line carries
the same compact Skills Guide icon as an ordinary character sheet. Every
character-sheet portrait centers the map on that
character's home county without dismissing the sheet. A decorated ruler portrait frame and a quieter heir
portrait frame make the line of succession legible at a glance. The ruler's bounded consort-and-children
portrait bar becomes the royal family's local navigator: opening a consort or child
keeps their matching portrait bar beneath their card (a consort sees spouse and children),
omits the repeated context grid, and uses Close rather than Back. Selecting another
portrait replaces the card in place, so court browsing never needs a stack of return
screens.

### Character and realm interaction cards

One target now has one detail-and-action surface. Character, realm, and
political-ruler rows open the same character sheet; a reigning ruler merges
their realm and personal actions there. It uses the shared interaction-card
renderer and the fixed group order: current
commitments, relationship/attention, gifts, travel, diplomacy, feudal actions,
hostility/war, then focused management. Empty groups disappear, while a
progression-relevant blocked action remains visible with its authoritative
reason.

Card builders are read-only derived projections. They may call status and
preview adapters but never assign attention, spend resources or days,
materialize a character, start travel, send an envoy, or declare war.
`interactionActionRow` renders every action as a native button with a stable
semantic id and accessible name. Its face keeps only a Deeds-sized primary
label; desktop number hints sit immediately after that label. Detail text states
exact cost, duration, Standing effect, cooldown, and replacement consequence
supplied by the owning system, using the shared hover/focus tooltip on roomy
desktop layouts and the shared `?` disclosure on touch, narrow, or short layouts.
An unavailable row shows its authoritative blocking reason alone, rather than
repeating its normal detail and consequence text. Clicking routes
to the existing action or confirmation, which
revalidates its own gate.

Every living AI reigning ruler has a materialized character record. Their
single character sheet carries a bounded court strip for the current consort
and displayed heirs; each court member is a native character-sheet button, and
all faces use the shared portrait pipeline. A crest-only realm fallback remains
only for malformed or temporarily incomplete state. Realm office, faith,
capital, succession, courier gifts, diplomacy, feudal dealings, and war appear
alongside personal traits, courtship, rivalry, and household dealings. Typed
Standing is shared. War notices render both realm names as links: in Land they
open the named ruler's character sheet, while a ruler-sheet link opens the
opposing ruler or returns to the current realm's capital county.

Court-strip kin labels come from recorded character and compact genealogy,
relative to the displayed person. Succession order alone never implies Son,
Daughter, Father or Mother. The designated successor retains their kin label
alongside Heir; unknown parentage uses Court member. Opening a sibling heir
therefore still identifies the ruler as their brother or sister. Labels are
localized display projections and never alter saved relationships.

Personal-name editor return focus runs after the destination sheet's deferred
autofocus and checks that its pencil is still attached before restoring focus and
scroll. This applies to both family sheets and the protagonist's equipment sheet.

**Heraldry is procedural** (`FB.drawCrest` in js/util.js, seeded by house name or realm id —
the same seed gives the same shield everywhere, from the topbar to the liege sheet).
Character cards carry the character's house arms and the arms of the realm holding their
home county (`FB.homeOf` resolves the county). `FB.paintFaces` also paints every
`canvas.crest[data-seed]` under its root, so any panel that renders faces gets crests for
free.

**Temporary modifiers use one accessible chip pattern.** The selected Land county lists
its active county records, and the great-holy-war service section lists the
protagonist's campaign records. Each native-button chip exposes localized icon, name,
and remaining duration. Pointer hover shows description/effects; click, tap, Enter, or
Space opens the same information in a focus-managed modal. County chips remain visible
when ownership changes. See [modifiers.md](modifiers.md).

## Chronicle, notices, teaching and Guide

The in-game Chronicle has session-local **All / Choices / News** filters. Choices are typed
event receipts with rich exact-change chips; News includes legacy untyped entries and ordinary
notices. Each filter renders its newest 80 matches from the 300-entry live compatibility
window, while the compact complete journal described in [state-and-saves.md](state-and-saves.md)
continues across the entire campaign. **Explore full Chronicle** opens that complete paginated
viewer directly from this panel; Back, Escape, and mobile browser Back close it onto the same
live Chronicle panel with campaign state and the prior play/pause setting intact.
Its summary gives the house and the highest title a line each, since names can be long, and
keeps the four small boxes for numbers.
The full viewer keeps **Download Chronicle** with the Chronicle summary rather than grouping it
with Back in the navigation footer. On mobile, its sticky filter tray has a 44-pixel toggle that
can collapse the search, category, generation, and order controls to leave more room for history;
the same toggle restores them without changing the active filters.
Recorded-choice cards use a generous inner inset to separate their date, title, selected option,
outcome, and impact chips from the card border. The incremental prepend cache
includes the active filter, so switching views cannot reuse markup from another category.
Recent player raids, player-involved battles, and ordinary player wars carry a lightweight
saved hostile-report id and presentation-kind tag. Their Chronicle face remains readable prose plus a clear **View raid
report**, **View battle report**, or **View war report** control. Activating it performs the
only history lookup and opens the result sheet: raids reuse the expedition summary, battles
show the action, outcome, location, forces, and class losses, and wars show cause, objective,
result, duration, record, and their currently retained battle list. The 200-report archive is
not rendered or traversed during ticks; opening a report scans only that bounded list. Expired
report ids degrade to the original non-interactive Chronicle entry.
An English session normally stays on authored source records. If a reloaded Chronicle contains
an opaque durable message whose originating code path has not run in that page session, opening
the panel lazily loads the generated English source manifest, shows a bounded loading row, and
rebuilds the same filtered window; raw `news.*` keys never stand in for prose.

The viewer is a full-sheet, bounded rendering surface. Its summary shows house, span,
generations, entry count, choices, and peak title; horizontally scrollable protagonist cards
show the succession of household heads. The complete timeline supports search,
category, generation, and order controls, but mounts at most 60 records per page. Generation
cards are also filter controls. A partial archive adopted from an old save carries a prominent
explanation that older already-discarded lines cannot be restored. The viewer uses resolved
fallback text from the artifact, escapes every imported field, and remains useful when the
originating mod or message source is absent.

**Chronicle Library.** Save Game offers **Download Chronicle**, and the no-heir end screen
offers **Explore full Chronicle**, **Download Chronicle**, and **Return to title** as separate
terminal actions. Returning to title retains the latest expanded archive in page memory; the
title menu's **View Chronicle** opens that recent history, reads the autosave or any of the three
manual save slots, or imports either a downloaded `fallowborn-chronicle-*.json` artifact or an
exported `.txt` save with the native file picker. Reading a saved game's Chronicle derives a
detached history artifact without restoring the life. It does not activate a bookmark, mutate
live game state, consume RNG, overwrite the source save, or occupy save-slot storage.

### News visibility

Settings > Notices has three additive checkboxes: Family-relevant events
and Realm-relevant events default on; All significant events defaults off and
includes world news. The filters apply to ordinary news toasts and automatic event
receipt toasts. They never
suppress decisions, simulation effects, save errors, or other direct UI feedback.
Existing visible news toasts are removed when their audience is disabled. The separate routine-world-history
policy below bounds old low-significance notices regardless of these checkboxes.

News records retain their family/realm/world audience at creation, using stable
ids and the existing proper-name parameters for old emitters. Personal decisions
are family news; realm scope includes the home sovereign's counties and vassals.
Older entries without audience metadata use a conservative classification against
the current family and realm; past relevance cannot be reconstructed exactly.
Toast flushes insert their retained notices before one rail layout. Chronicle
updates find the previous tail by identity even at the 300-entry retention cap;
missing overlap or a visibility change triggers a complete bounded rebuild.

The Chronicle viewer discloses the cumulative number of pruned routine world
notices. Family/realm events, decisions and major outcomes stay permanent; unrelated
modifier expiries, rebellion warnings and AI settlement notices retain five complete
calendar years. This is a storage rule, not a visibility toggle.

The Family, Realm and All significant events settings filter news popups only.
Neither the live Chronicle nor the full/exported Chronicle viewer applies these
preferences; their own Choices/News and other explicit viewer filters still apply.

Because the event modal opens as a bottom sheet under the thumb, its choice buttons ignore
input for 350 ms after they render (`EVENT_INPUT_GUARD_MS` in `ui_modals.js`, touch only, via
`armEventGuard`/`eventInputGuarded`): a tap already travelling down toward the fixed time bar
must not pick an outcome by accident, while a deliberate next tap should feel immediate. The
guard rearms for each queued event. Autoresolved events render no buttons, so they bypass
the guard naturally; question-mark detail controls never resolve and need no guard. Chance choices no
longer create a blocking outcome screen unless they settle a significant milestone; one receipt toast appears for six seconds above
the event layer in the map's bottom-left toast region, and the queue advances immediately.
It remains the bottom-most toast when tutorial notices stack above it and stays within the
map on narrow layouts, including throughout its fade-in, so it cannot cover panel action
buttons or climb into the top bar.
The toast replaces an older receipt instead of stacking. Activating it dismisses the
popup in place by default, without changing the active Self, Kin, Deeds, Land, Network,
or Chronicle panel; the durable receipt remains in the Chronicle. The browser-local
Settings option **Open Chronicle when dismissing event toasts** restores the former route
to the Chronicle's Choices filter. Exceptional choices that automation intentionally
shows remain protected.

The promotion-path note is new-player guidance rather than a mechanic. Settings offers
a browser-local **Disable guide hints** preference (`fb_ui`) so experienced players can
remove it without changing progression or available deeds. The preference covers the
whole beginner-guidance layer: the path note, current goal row, tutorial checklist and scripted tutorial
chain, tab nudges, first-player map tip, empty-state
guidance lines, stat teaching lines, the contextual one-line hints below, and the
first-time tips further below. The complete Guide remains available from the menu.

Only the first campaign begun by a fresh browser profile carries
`player.flags.tutorial`, which puts a dismissible tutorial
checklist at the top of the Deeds panel. `uiPrefs.onboardingStarted` records that the
checklist was offered; profiles that already hold a save when this preference first
appears are grandfathered out. The checklist is staged in tracks (`TUTORIAL_TRACKS`
in `js/main.js`), and the first eligible unfinished track shows: **First steps**
(complete a one-time deed rather than merely changing Daily Focus, choose a Daily
Focus, press Play to let the days flow, answer an event; the focus step completes when
the player picks any focus, the current one included, and also once days have flowed and
an event was answered, so it never holds the checklist or an older save back),
**Family & legacy** (open the Kin tab, wed a first spouse, welcome a first child), then
**Making a living** (tier 0–2 only: take up a livelihood, start an enterprise, and
reach a first land plot; a serf is told to buy freedom first). Landed ranks skip
Making a living and finish with the family track. If the protagonist dies before the
checklist finishes, its `tutorial`/`tut_*` progress follows the household through the
chosen succession while ordinary life-local flags reset. The resumed card identifies
whether play continues as the previous head's child or another relative. A minor's
livelihood, enterprise, and land wording first explains that adult deeds unlock at
sixteen; inherited enterprises and land still satisfy their live-state objectives.
Step state comes from `FB.tutorialStatus` (live state plus one-time flags
written at each action's single choke point: `G.setPaused`, `FB.setFocus` (`tut_focus`), direct
`FB.runInstant` resolution or `G.passDay({skipFocus:true})`, the event-option handler,
`setTab`). Direct deeds stamp completion as soon as their action resolves, with the
opening Desperate measures lesson retaining the legacy `tut_poach` evidence key; picker-backed
deeds stamp only when a confirmed choice actually spends the day. Opening and cancelling a
picker therefore never completes the lesson. Tutorial
lives saved before that shared stamp also accept a retained authored deed cooldown as
read-only completion evidence. If an affected action left no cooldown, completing every
other First steps outcome likewise repairs the stranded deed item; neither path requires
replaying the deed.
`FB.tutorialCheck` runs from the coalesced
`UI.refresh` before the repaint, so a finished track disappears in that same frame.
It does not stamp steps, show completion toasts, or launch chapters from a later track
until the preceding track is complete, even when the player satisfied that goal early.
Completion detection uses only state reads and no RNG; it toasts each completion
once (`tut_seen_*` flags survive a hints-off phase), marks each finished track
(`tut_track_*`) with a chronicle line, and retires the tutorial when every eligible
track is done. Dismiss deletes the flag per save; old saves without the flag never
see the card.

Track progress also advances a scripted **tutorial event chain**
(`data/events_tutorial.js`): a neighbor’s welcome queues a couple of days into the
life, and one chapter queues as each later track completes. The chain is ordinary
declarative event data — `trigger:{never:true}`, `once:true`, queued via
`FB.queueEvent` — with small all-positive options so autoresolve stays sane. With
**Disable guide hints** enabled, the stage flags still advance but these chapters are
not queued.

Around the checklist, the rest of the beginner layer for a tutorial life
(`FB.tutorialLife` — the checklist was offered, finished or not): tab **nudge
dots** mark the tab holding the next unfinished lesson (Deeds until the first deed,
then Kin after First steps until the first look), and the same dot marks Play once a
Daily Focus is chosen until time first flows; each topbar stat’s breakdown carries one teaching line,
served by the shared renderer to both the desktop hover tooltip and the mobile tap
sheet; and the Kin and Network panels add a guidance line when they would otherwise
be empty. (The older first-open **panel intro sheets** and tier/role **orientation
sheets** were retired in favor of the coachmark lessons below; their content lives
on as Guide entries.)

Contextual hints (`UI.hintDue` / `UI.maybeHint` in `ui_misc.js`) deliver a single
one-line lesson the first time its moment arrives — for example, "events pause
time" inside the first event modal — each recorded as a
per-save `hint_*` flag so a life teaches it exactly once. The new-game intro modal
keeps only the scenario flavor and a one-line pointer to the Deeds tab.

A lesson fired to the screen shows as a **coachmark** (`UI.coachmark` in
`ui_misc.js`), not a toast: corner toasts faded before a lesson could be read,
so each coachmark is a tooltip anchored to the button or area it teaches (the
time buttons, a tab, a topbar stat, the map), with that target lit by a pulsing
outline. The player moves on with **Got it** or chooses **Stop tips** directly on
the coachmark. Showing a lesson retires any desktop hover tooltip, and hover/focus
tooltips wait while the lesson is visible so they cannot obscure its controls.
Tooltips in an open modal remain available while that modal covers a waiting lesson.
Closing a generic sheet over a waiting event clears its tooltip and returns focus
to that event, retaining its originating event control when available. It must not
focus a background Deed whose tooltip could cover the unanswered choices.
Clicking the highlighted control learns and immediately closes a
one-step tip before the control's own handler runs; this lets the requested deed or
time action respond to that first click and prevents a lesson hidden behind a picker
from silently blocking fast-forward.
If an exact refresh rebuilds the Deeds or Land panel while a lesson is open, the
coachmark reacquires the replacement target and reattaches its glow and interaction
listeners; a detached pre-refresh button never becomes the lesson's stale target.
First-time tips are persisted only at one of those acknowledgement points, not
when they are queued, so leaving mid-prompt does not lose the lesson; Continue
reconstructs the unfinished opening prompt from tutorial progress. Nothing
auto-fades, and only the
buttons take pointer input, so a waiting lesson never blocks the map or a panel
beneath it. A popping lesson also pauses a running game on the spot (the day
flow and an F-skip burst both respect that pause), so a fresh event modal cannot
bury it mid-read. One coachmark shows at
a time; later lessons queue behind it, and while an event or dialog holds the
screen a fired lesson waits its turn (pumped by `UI.refresh` and the modal
close path) rather than fighting the modal. A missing or hidden target drops
the arrow and rests by the toast corner, except targets with a natural
revealer: on small layouts the Self/Kin tabs live in a drawer that a portrait
tap exposes, so their lessons point at the topbar portrait instead
(`COACH_ALT_TARGETS`). Hidden Self/Kin panel targets first fall back to their tab,
then to the portrait when the drawer is closed. Kin lessons explain the portrait -> Kin
route; opening the portrait keeps that lesson unread and moves its arrow to Kin until
the player uses Kin or acknowledges the lesson, without queuing a Self lesson en route.
Drawer navigation and viewport changes
refresh the text, arrow, glow, and interaction target together. The Self lesson tells
players to tap the portrait only while that is the visible target; using it leaves the
drawer open for inspection, while **Got it** closes the
drawer before family guidance continues. Only a truly tall area
(the map) is pointed at near its top edge;
a lesson targeting either retained side panel places its card in the adjacent visible map
space and points back with a side arrow (or an up/down arrow when the portrait layout stacks
map and panel). This keeps the lesson from layering parchment over dense panel text. A
full-screen Self/Kin drawer overlaps the map and therefore retains ordinary safe placement.
a short full-width bar (the mobile time controls) gets the ordinary
above-or-below placement, so the lesson never covers the controls. Screen
switches retire any lesson in flight.

The once-per-profile succession lesson is created only after the player chooses the
actual successor, so its wording distinguishes a child from another relative and adds
the childhood limitation for a minor. It targets the Chronicle tab rather than the
departed protagonist's portrait. On desktop that retained-panel target uses the standard
over-map placement instead of falling back to the bottom-left toast corner.

First-time **player tips** (`UI.tipDue` / `UI.maybeTip` in `ui_misc.js`) teach a
brand-new player once ever per install rather than once per save. The opening acts
first and explains later: it starts on a deed, not on a warning. One health
coachmark anchored to the topbar health value warns that low health greatly
increases the chance of dying. Adults also receive a pointer to **Rest and mend**
under Daily Focus in Deeds. It waits for the first real loss of health in a tutorial
life: the top bar's shown (rounded) health falling below the value it last showed for
the same protagonist record (`noteShownHealth` in `ui_topbar.js`, reset by a load or a
new heir, never saved), which calls `UI.maybeHealthWarningTip`. Acknowledgement or use of the highlighted health
control records `tipsSeen['health-warning']` in the existing browser preference. Later
health losses do not repeat it; the ordinary hint opt-outs apply. It adds no gameplay
change.

The lessons begin with a deed: when **Go into town…** is usable (an adult
in a county with settlements), the deed coachmark opens its Deeds section and points
at it, adding an Osric-specific opening line
for the Osric quick start; otherwise it points at the Deeds tab with the general deed
lesson. The first outing of a tutorial life (before `tut_deed`) skips the settlement list
and opens the home settlement's activities directly, so the first deed is one tap from its
decision: what to do there. **Go to another settlement** on that sheet opens the usual
**Where To?** list, and every later outing starts from that list. Closing either sheet
refunds the deed as before. The time loop and the first event follow. The first event's own
outcome sheet or result toast reports what changed and the goal line names the next step,
so no separate result lesson follows it (the former `first-event-result` tip is retired).
After First steps the map sequence runs: map controls hand off in order to the **Home**
button (recenter on the exact home settlement below Count rank, or the home county for
Counts and above) and **Map filters** (choose realm, de jure, war, weather, resource
and market views, and switch events and the weather overlay). Continue resumes at the first unread lesson.
A lesson that points at a deed carries that deed id (`revealDeed`). The coachmark opens the
deed's section again when a queued lesson is finally shown, Deeds keeps that section open on
rebuild while the lesson is on screen, and a rebuild (including switching **Group Deeds by
action type** in Settings) re-anchors the card and arrow to the deed in its new section, so
the lesson works under thematic and action-type grouping alike.

In standard editions the opening follows the playable loop: do a one-time deed, choose a Daily Focus and press Play,
answer the queued welcome event (its result shows in its own toast), and, for a serf, try **Desperate measures…**.
The player must select one of its four hostile acts before the lesson completes. When that deed
resolves, the coachmark returns to Deeds and highlights the newly active **Family & legacy**
checklist before continuing to **Self**. A prior opening hostile deed is
recognized from its tutorial flag or retained cooldown and skips directly to that checklist;
a higher-station start skips this serf-only lesson as well.
On mobile and tablet
layouts the Self lesson targets the always-visible portrait because the Self/Kin drawer tabs
are hidden. Afterward, ranks 0–2 finish **Family & legacy** before unfinished
**Making a living** steps hand off to
**Work, training & enterprises…** for the first business, then to the rank-aware land
route in **Rank & Realm**: serfs are shown **Petition for terms of freedom…** and
**Buy freedom outright**, while freeholders are
shown **Buy a plot of land** directly. The lesson opens the owning Deeds section before
anchoring its coachmark, waits for the enterprise objective to be completed before teaching
land, skips an objective already completed, and Continue resumes at
the first unread lesson. Family coachmarks, including the Kin-area lesson, remain gated
until **First steps** is complete. The marriage objective ends with the first spouse;
when doctrine permits more, the checklist and a one-time Kin coachmark say that additional
marriages are optional while the Deeds action changes to **Seek an additional spouse…**.
A refused proposal changes it to **Seek another match…** and exposes any remaining search
cooldown in the same guidance. The Kin panel's beginner courtship line follows the same
gate. If Kin was opened early, its coachmark resumes once the gate clears instead of being
lost. Resumed family lessons also wait for the map, Home, filters, and Self lessons;
an early Kin visit cannot insert a queued family hint into that orientation sequence.
After the checklist handoff and Self, the Family & legacy action guidance begins
when the player acknowledges
the Kin-area lesson: it opens **Life & Family** and points to **Seek a match**, then sends an
active courtship back to the Kin panel for personal attention. Once the authoritative
proposal gate is ready, it opens **Life & Family** again and points directly to **Propose
marriage**; it never advertises that action while it is hidden or unavailable.
The intervening courtship coachmark states the current calculated number of personal-attention
days required before the proposal gate will be ready.
If the protagonist is already married when the family track first becomes eligible, all
three family checklist items complete silently (without inventing a child or showing Kin,
courtship, proposal, or legacy-event guidance) and the next eligible track takes over.

Acknowledging the opening Deeds prompt immediately
hands off to the time loop as one lesson (`first-focus`, `UI.maybeFirstTimeFlowTip`) on the
current focus row in Daily Focus, opened and scrolled into view (`revealFocus`): choose the
Daily Focus, the work repeated every day, then press Play. Choosing any focus, the lit
current one included, learns it; completing a day-consuming deed is a second trigger for the
same once-only lesson. It shows only in a tutorial life whose focus is not yet chosen, and
not to a profile that learned the former separate Play lesson (`first-time-flow`, retired).
The Play half needs no second coachmark: the checklist's next step on the goal line reads
Press Play to let the days flow, directly above Play, and Play carries the nudge dot.
Kin, Land, Network, and Chronicle otherwise teach themselves only when the player first
opens that area; Settings and the full Guide
are not pushed into the opening. Other contextual one-liners fire from engine choke
points the first time a situation occurs: the first wage, marriage offer, war
declared on the player, child, land plot, burning of the home county, household
hardship, and succession. Every tip
carries the selector of the control or area it teaches and shows through the
coachmark layer above. Learned tips are recorded in the browser-local
`uiPrefs.tipsSeen`, so no campaign ever re-teaches them. The layer has its own
Settings switch, **Disable first-time tips**
(`uiPrefs.hideTips`), is also silenced by the wider **Disable guide hints** switch,
and never starts on an install that already held a save when the layer first
initialized — the upgrade case — decided once from `FB.save.hasAnySave()` when the
prefs load and kept as `uiPrefs.tipsGrandfathered`. The per-save `hint_*` layer
above is unchanged: those are lessons a life may need again, while tips are lessons
only the very first player needs. Hosted telemetry emits low-cardinality
`hint-shown`, `hint-interacted`, `hint-dismissed`, and `tips-disabled` events keyed
by authored hint ID and kind; no hint text or save content is sent.

The first successfully advanced day and first resolved event choice also emit campaign-once
activation events. Their saved completion markers prevent resumes from replaying the funnel, and
older saves are grandfathered because their original first actions cannot be reconstructed.

Help opens the offline **Guide**, a single `fullsheet-modal` whose native search field,
category selector, inline expandable entries, sticky footer, and normal modal history
remain usable by keyboard, touch, and `file://`. Opened from another dialog — a context
sheet or the menu — the guide also gains a **Back** button that restores that dialog
with its listeners intact (its live nodes move aside and return), while **Close**
always dismisses the guide outright rather than dropping to the menu. Expanding an
entry reveals its complete
guidance in place without replacing the search and result screen. Entries cover basics,
skills, resources,
roles, careers, family and inheritance scope, settlements, technology, travel, intrigue,
war, government, and stories and goals (the v2 entries for stories, opening goals, ruler
agendas, household stories, the colonate, offices, Governance, the Estates and the royal
council are owned by `docs/designs/guidance.md`). The Technology category and its generated catalogue appear only
while the current protagonist is a landed ruler. Search indexes titles, aliases, key terms, and generated technology
effects/unlocks. Career and technology entries read live definitions; current
resource and settlement entries read live state. Self skill links close back to the
existing Self panel or phone drawer; character-sheet links restore their source modal.
Self/character skills, Work,
Technology, settlement, travel, inheritance, Governance, and the conquest picker
deep-link to the relevant entry. The War entry explains recognized claims, explicit
aggression costs, siege requirements, and the difference between field victory and
territorial conquest. Every expanded entry ends with a **More info** link to the
corresponding GitHub player, design, or research-document heading; document-root links are
not used. Fixed topics and generated skill, role, and career entries resolve to focused
sections, while generated technology entries select the catalogue heading for their
authored domain. These external links are optional; searching and reading the complete
in-game Guide remains offline-capable.

Character and ruler skill-info buttons open the Guide through shared modal history.
The Guide must not capture its source separately: Back restores the original live
sheet, its scroll position and focused info button; Close dismisses the full chain.

`player.roleOrientationsSeen` is a retired save field: the one-time per-save
orientation sheets for the current social tier and religious vocation/office were
dropped in favor of the coachmark lessons, and the same complete orientation
remains available as an inline Guide entry. Old saves may still carry the field;
nothing reads it now.

## Generic modal engine

Generic `historyView` dialogs retain their previous DOM on desktop as well as mobile.
Visible Back and Escape restore that view even when browser-history navigation is
unavailable, including its scroll, focus, and listeners. Explicit `historyBackRender`
callbacks still own flows requiring refreshed data; root Back is disabled and Close exits safely.

`UI.openModal` also takes `{modalClass}` to tag `#genmodal` with a per-dialog CSS modifier
(cleared on the next open): the Changelog uses `changelog-modal`, and the Menu, Automation,
and end-game dialogs use `fullsheet-modal` for their own mobile layouts (see below).
`modalClass` may contain multiple whitespace-separated classes; open and history-restore
paths apply and clear each token individually.

`UI.openModal` normalizes older builders into this shared footer, retaining navigation
node IDs and return callbacks. Former action footers become `.modal-body-actions` in the
scrolling body. **All non-navigation controls**, including Confirm, Apply, Save, Rename,
Continue, and Return to title, belong in the body next to their relevant content. Cancel
or Not now is no longer a footer label: use Back to abandon a draft and return, or Close
to leave the modal stack. Never add a second footer or a special action-order exception.

Every generic modal uses a flex-column card with a scrolling `#gm-body` and a sticky,
centered `.gm-footer`, so its terminal controls remain at the bottom middle while long
content ends at the footer's opaque, bordered cutoff rather than fading behind it. Search
and select controls inside a sticky modal toolbar keep a small horizontal inset, so their
focus border never visually merges with the card edge. Sticky modal toolbars (such as
`.war-target-toolbar`, `.raid-target-toolbar`, `.market-lens-controls`, `.guide-controls`, and
`.tech-controls`) standardize on dark parchment inputs (`#201a13`/`#211a12`), bronze borders
(`#66522f`/`#775f32`), gold focus rings (`#ffd24a`/`#e0c060`), custom chevron wrappers
(`.raid-strategy-select-wrap`/`.market-lens-select-wrap`/`.war-target-select-wrap`), search input wrappers with leading
magnifying icons and dismissible clear buttons, and minimum 44 px touch heights on mobile.
Dropdown options inside these toolbars must remain short and concise (e.g. `⚔ Deep Sack`, `🐎 Swift Skirmish`);
never embed long multi-clause explanations or parenthetical descriptions inside `<option>` labels, which
cause text to extend past dropdown bounds or clip horizontally on narrow screens. Any dynamic explanatory
helper or hint text belongs immediately below the dropdown when a selection is picked.

Two families break only the bottom-sheet framing: the Changelog
(`.changelog-modal`) stays an evenly margined centered panel, while the Menu, Automation,
Work & Enterprises, Enterprise staffing preview, and end-game dialogs (`.fullsheet-modal`) fill the whole screen edge to edge.
The Changelog opens on the 20 newest versions; Show older versions adds the rest below them,
keeps the scroll position and focuses the first added version.
Disclosure controls of a large list on a full sheet stay in the list's stacking context, below
pinned navigation, so scrolling cards cannot draw help buttons over the footer.
Action buttons never flex-shrink inside these columns, so wrapped descriptions and expanded
translations remain inside their button borders and contribute their full height to scrolling.
Ordinary modals (including event, settlement, and resource dialogs), the nested equipment
picker, the raid map picker (`.raid-picker`), and the travel destination picker float above the device's bottom safe area with a
complete rounded frame. Only deliberate full-screen sheets and the Self/Kin drawer meet the
bottom edge.

Mobile-layout UI states mirror their navigation in the browser's same-document history:
switches among Deeds/Land/Network/Chronicle, the Self/Kin drawer, generic dialogs, selected
nested dialog views, the travel picker, and the equipment-slot overlay each add a same-URL
entry. Browser/device Back unwinds one state at a time, returning through previously selected
panels before leaving the game, and visible Close/Back controls consume the same owned entry
so dead entries do not accumulate. This uses only the game's own frame history and never
reaches into an embed's parent page. Android consumes physical Back to leave itch's
browser-owned iframe fullscreen before it traverses that history, so nested equipment
pickers show a sticky in-game Back control on embedded mobile layouts; it invokes the same
owned history entry and keeps fullscreen active. A dialog with contextual Guide help puts a
compact, accessible info icon beside its optically vertically centered title; it retains the exact Guide destination. Closing
the Guide restores its originating dialog, while footers remain for terminal modal controls only. Direct play on
`play.fallowborn.com` continues to use device Back normally. Entries carry UI descriptors
only; gameplay actions and mandatory event decisions are never made undoable. If the History
API is unavailable or rejects an entry, all existing visible controls remain the fallback.

Explicit modal Close discards the dismissed flow's queued and Forward history
entries as well as its retained snapshot. A later map settlement tap opens the
settlement sheet afresh; Back within an open grant flow still retains its parent.
Backdrop dismissal follows the same whole-flow cleanup and required-choice rules
as Close. A pointer click can activate a modal only if that gesture began in the
same rendered view; the trailing click of a map tap cannot activate Rename or
dismiss its newly opened settlement sheet. Keyboard activation remains available.
Deferred Back focus and scroll restoration is discarded if that view has since
been closed or replaced.

Modal return context records only the originating view, not simulation state.
Governance, Council, Estates, Household Plan, and card-to-card routes reconstruct the exact
source on visible/browser Back and after an in-scope completed management action; Network,
Land, and Deeds remain beneath an ordinary overlay and are revealed by Close. Focused gift,
visit, foreign-policy, envoy,
alliance, and war sheets participate in that same history contract. Both card
types use the full-sheet mobile layout, sticky footer, focus containment,
number-key action behavior, and expansion-safe text wrapping.
A gift opened from a unified ruler character sheet returns to that sheet without
inserting a duplicate character-card entry before its original source surface.

Modal history retains live title nodes as well as body nodes, so inline heading
controls (including the equipment name pencil) retain their listeners on Back.
Header Details restores its expanded state and accessible toggle label with the
retained body. Inspecting the county ruler from a charter uses that retained view.
Deferred modal autofocus belongs to the rendered content that scheduled it and
must yield to an explicit focus choice made while opening or restoring that sheet.

Read-only event disclosures, including the first-duty teaching anchor, remain available by pointer and native Enter/Space activation during the event input guard. Choices, confirmations and outcome acknowledgements retain their guarded activation boundary.

## Tooltips and disclosures

**Card details follow one tooltip convention per layout — never both.** Any request
to add a tooltip, including one phrased only as hover behavior, is incomplete until
both modes are implemented: hover/focus through the shared tooltip on roomy fine-pointer
layouts, and an enabled, visible, minimum-44-pixel `?` control that toggles the same
details inline on touch, tablet-width, and short layouts. New tooltip work must use
the shared layout switch and include regression coverage for both modes; a desktop-only
tooltip is a UI bug. For help that applies to the entire modal, generic modal titles may opt into the same system through
`titleDetailsHtml`: the heading
becomes the desktop hover/focus anchor, while compact layouts expose the shared
`?` disclosure and place its details at the top of the modal body. A phone or short-screen
heading that also has a Guide button keeps the title, Guide and `?` on one row. The most
crucial facts stay visible on the card face at all times — identity, standing, and
the numbers a player acts on — while supplementary detail (audit tables,
descriptions, charter and tenure terms, siege math) lives in a hidden
`.settcard-details` div keyed by the card head's `.settcard-info` `?` button. The
canonical example runs from the Deeds tab: the buildings ledger's county link opens
the settlement sheet (`UI.showSettlement`), whose building and fort cards carry this
pattern; the Governance Vassals section follows it too, keeping each vassal's
standing, territory, and tax/levy contribution on the card and moving the service
charter, tenure, political terms, council office, and exceptional levy into the
details. On desktop (fine pointer, wider than 1100 px and taller than 520 px) the `?`
button stays hidden and hovering or focusing the card opens the shared `#tooltip`
side panel just right of the card (flipping left near the viewport edge); the pointer
may move onto the tooltip without closing it, so any supplementary controls rendered
inside it stay clickable. Fort upgrade and requirement actions stay visible on the
card face alongside the next tier and its quote; the siege audit and supporting terms move into
Details. Every shared tooltip uses Georgia,
14 px primary copy, and 13 px supporting copy with one line-height, spacing rhythm,
and semantic palette: gold for headings, green for benefits, rose for danger, and
the configured helper color for context. Copied disclosure HTML keeps its source
detail class inside a neutral `.tooltip-content` wrapper, so component-specific
structure survives without importing modal padding, borders, backgrounds, or type
sizes. The family-tree title tooltip follows the same typography. On touch and tablet-width or short
layouts the hover tooltip never opens and the `?` button toggles the same details
inline instead. `eventChoiceUsesDisclosure` in `ui_misc.js` is the JS half of the
switch (it also gates the settcard tooltip), and the `.settcard-info` media query in
`css/style.css` is the CSS half; event-choice stakes follow the same rule with their
`.event-details-button`. Entering a disclosure layout, or interacting with one of its cards,
immediately clears any open side tooltip so it cannot cover or intercept compact controls.

Keyboard focus owns a card's desktop tooltip until focus leaves or the pointer
moves. Scrolling a focused card into view must not let another card passing under
a stationary pointer replace its tooltip.

Chip tooltips never overlap their activating chip. When the content cannot fit
below, place it above or beside the chip; without side room, constrain its scroll
box to the larger vertical gap. Keep viewport margins and pointer access to both
the source chip and the scrollable tooltip.

Desktop resource tooltips cap their scroll-box height to the space below their
actual position, leaving an eight-pixel viewport margin. Long budget breakdowns
must scroll through the final net row without extending below the screen.

Self possession and other item-chip tooltips measure their wrapped content before
placement, keeping eight-pixel viewport margins on every edge. Long content scrolls
inside the tooltip. Each chip resets sizing left by other tooltip types, so long
character names or a lower position in Self cannot push details off-screen.

Related: [items.md](items.md) for the item card's hover/tap duality.

## Keyboard

Generic modals opt action buttons into this policy with `data-ui-action-hotkey`
(or the shared semantic action selectors in `modalShortcutControls`); a CSS
`actionbtn` class alone never grants a shortcut. Section controls use
`data-ui-section-hotkey`; Governance's section tabs are recognized directly.
`UI.refreshModalShortcuts` and `UI.runModalShortcut` share the same visible
controls, retaining disabled slots and excluding hidden sections. Refresh after
changing a section or rendering new actions. `noHotkeys` suppresses both layers.
Equipment overlays and other entity pickers have no positional shortcuts.

Pressing Escape on any modal closes it, and pressing a modal's opening hotkey
again (such as `V` for Automation, `M` for Menu, or a custom action shortcut) closes the open modal
unless that key is assigned to a visible section action; the displayed action badge wins.
Tab and Shift+Tab wrap between the first and last focusable controls of an open generic
dialog or mandatory event, so keyboard focus cannot move into the obscured game until the
dialog closes. Event option letter shortcuts target only the resolving Choice buttons;
their separate Details buttons are ordinary Tab stops and cannot resolve an event.
Dialogs whose first choice must be deliberate focus the dialog container on entry rather
than preselecting a choice; the first Tab still enters the dialog's controls.
Costed election tactics, full default settlement, family ambition and office changes,
unlawful privilege revocation, and exceptional sibling courtship use that neutral entry.
Closing a generic dialog restores its activating control after keyboard or pointer
activation, including browsers that do not focus a button when it is clicked.
Pointer-opening Automation deliberately returns to Play/Pause when the sheet closes,
so the global Space command resumes or pauses time instead of natively reopening Automation.
Keyboard activation still returns to its actual opener.
An Enter handler that closes a dialog and changes screens must prevent the key's
native default before focus restoration; otherwise that same key can activate the
restored opener and place the old dialog over the new screen.

Desktop Settings also owns persistent semantic action bindings. They map an otherwise
unused letter to `action:<instant id>`, `focus:<focus id>`, or an authored
`focus-family:<family id>` instead of a rendered list position. The default Q binding
opens `livelihoods`; Reset to Defaults restores it. Duplicate keys block saving, removed
action ids remain visible as unavailable saved bindings, and hidden or disabled targets
keep their key while reporting the current reason. `toil` and `work_land` deliberately
share the `farmer-work` focus family, so promotion preserves that binding's meaning.
Modal section/action navigation still wins while a dialog is open. Desktop Settings places the
shortcut entry in its own Keyboard section. Touch and compact layouts omit that section and
global-key badges.

The desktop Deeds panel has its own two-stage keyboard layer. `1` selects Daily Focus and
`2`–`6` select Work & Wealth, Life & Family, Faith & Community, Rank & Realm, and War &
Diplomacy respectively. Numbers follow the rendered headings: an available section with no
listed deed shows no heading and takes no number, so later sections keep consecutive keys. Selection opens a closed category, scrolls its heading to the top of
the panel, focuses and highlights it, and assigns `Q W E / A S D / Z X C` to its first nine
rendered focuses or deeds. Taking a focus or deed never changes this keyboard selection merely
because its button belongs to another section. By default, pressing the active section's number
again leaves it open. Desktop Settings offers a persistent opt-in that makes a repeated active
section key collapse the section and a later press reopen it. Daily Focus is the active,
expanded section by default when a life opens on
desktop, so its letter badges and shortcuts are present from the panel's first render rather
than appearing after the first click. Touch layouts have no default keyboard section. If a
section extends beyond nine items, subsequent items are
assigned `Shift+Q, Shift+W, Shift+E, Shift+A, Shift+S, Shift+D, Shift+Z, Shift+X, Shift+C`
(items 10–18). Only the active section shows these letter badges. These local
letters take precedence over panel, time, autoresolve, and configurable semantic shortcuts
while that Deeds section is active; modal and event action handling still takes precedence over
the panel layer. Shift+digit does not extend the Deeds list.
When **Group Deeds by action type** is enabled in Settings, the same positional layer uses
`1` for Daily Focus and `2`–`4` for One-shot & recurring deeds, Personal decisions, and
Ruler decisions. The preference is browser-local and does not alter action eligibility,
cooldowns, simulation order, or saved campaign state.

Panel tabs keep their full localized titles on every layout: Self, Kin, Deeds, Land, Network,
and Chronicle. Desktop navigation uses `T`, `G`, `B`, `Y`, `N`, and `U` respectively, shown
as separate trailing key badges beside those titles in the same style as the fast-forward
control's `F` badge. Touch layouts retain the plain titles without badges. These six letters
are reserved from semantic action bindings so panel navigation cannot be intercepted by an
older saved shortcut.

## Compact and mobile layout

**Responsive layout lives in css/style.css.** `#panels` wraps the two side panels — invisible
on desktop (`display:contents`). From the 821 px desktop breakpoint through 1440 px, the
persistent Self/Kin and Deeds/Land/Network/Chronicle bars scale together from 80% to their
established 290 px and 340 px widths. This preserves a useful center-map column on the
smallest desktop layouts without changing wide-desktop sizing. On phones the
Deeds/Land/Chronicle panel takes the full width and Self/Kin becomes a drawer (`#left`
fixed, shown by `body.showself` — toggled in
`setTab`, opened by tapping the mobile-only topbar portrait, closed by `#btn-closeself`).
The drawer Close uses the same footer control at the bottom middle, immediately above the
fixed time bar. On compact phone and tablet layouts, opening that drawer pauses a running
game and records that it owns the pause; closing it, including through browser Back, resumes
only when the drawer paused previously running time. A game opened while already paused
stays paused. Pressing Play or fast-forward in the fixed mobile time bar closes the drawer
first; Play begins ordinary time and fast-forward hands the paused clock directly to its skip.
Education-focus and schooling sheets opened from Self carry an explicit Self
return context, so their visible or browser Back closes the sheet directly onto the open
drawer instead of inserting the protagonist's character sheet. The map toast rail is hidden
behind the full-screen drawer and returns with
any still-live notices after the drawer closes.
The redundant topbar portrait is hidden when the Self panel is persistently visible on
desktop. The time controls become a fixed thumb-zone bar above the drawer (hidden by
`body.picking` during
the birthplace pick), most modals render as bottom sheets, and touch targets stay ≥44 px
with safe-area insets. In portrait the topbar wraps to three rows: identity and ☰ up top,
then the full date (with year) on its own line, then the four resources on their own
full-width row (`#tb-date` order 4, `#tb-stats` order 5; a single stats row clips its
leftmost figures on narrow screens, and the date is hidden in the tighter landscape bar).
Below that bar, portrait play uses a balanced split: the map is bounded to roughly one-third
of the remaining height (190–260 px) and the Deeds/Land/Network/Chronicle workspace receives
the rest. A 44 px drag target straddles the boundary without consuming its full height in the
panel. Dragging it resizes continuously and release snaps to Panel-first, Balanced, or Map-first;
tapping cycles those states, while Up/Down and Home/End provide the equivalent keyboard path.
The chosen snap state lasts for the page session and is recalculated when the viewport changes.
Opening a generic sheet snapshots the divider's exact current height. Closing that sheet, including
a linked ruler-sheet chain, restores the snapshot so modal focus or mobile browser chrome cannot
silently shrink the map underneath it.
Panel-first leaves a small live map strip and hides its dense HUD and overlays until the map is
expanded again. The map HUD uses two columns while the map is below 324 px so all six controls
retain their 44 px touch targets without forcing the old minimum; dragging into a tall Map-first
pane returns them to a single right-hand rail. Map overlays and toasts recalculate their clearance
for the active HUD arrangement. The portrait toast rail remains clipped inside the map; while a
map sheet is open, new notices compact to one line and sit beneath the sheet instead of covering
its controls.
The play/pause button shows only ▶/❚❚ and its `Space` badge — the running date is not
repeated there, so the button never changes width as the days flow.

## Settings, menu, saves and recovery

Settings resolves the current campaign state when opened, including a null state on the title screen. Its root sheet keeps Back disabled and Close enabled; nested settings sheets retain their return route.

Settings divides its controls into six tabs: Game (speed, resuming after events, Deeds, keyboard,
observing and language), Display (text size and colors), Map, Music, Notices (notifications and
guidance) and Saves (deleting saves and unlocked beginnings). The sheet keeps one height; the tabs
and footer stay in place while the open section scrolls. `UI.showSettings(sectionId)` opens a named
section; without one it opens the section last used in this session, so shortcuts, downloads and
confirmations return to where they started.

The Game section places **Automatically resume after events** beside the speed control. This
keyboard-accessible checkbox defaults to disabled and
persists in browser-local `fb_ui`.
Turning it off leaves time paused after a visible event's final choice; Play continues
the game. The first-event hint follows the preference.

The Display section starts with **Text size** (`#set-text-scale`), a slider from 80% to 150%
of the normal size for all text: the interface, through the CSS variable `--text-scale`, and the
names, army strengths and prices on the map, through `FB.map.labelScale`. It is kept in `fb_ui` as
`textScale` and applies when the slider is released, since the sheet itself changes size.

Display also owns separate
controls for the two neutral text roles. Ordinary labels, values, and body copy
share a brighter ivory main-text default; explanations beneath actions, event choices, cards,
form controls, and compact metadata share a higher-contrast parchment helper-text default.
Each has a browser-local custom color that applies live without replacing gold accents or
semantic gain, danger, and warning colors. Settings also owns a dedicated Map section with the
Map detail choice (Full or Simple, a native select whose hint explains the two or says why Full
shows as Simple on this device; see Map tiles), Moving weather icons (`#set-weather-motion`, on by
default, `weatherMotion` in `fb_ui`; its Details say what it costs and when the icons stand still
anyway), Map name colors (dark letters with a light outline,
or the two swapped; `mapLabelsLight` in `fb_ui`), Scroll zoom speed (a slider from 25% to 300% of the
normal step, left out on touch devices, kept in `fb_ui` as `scrollZoomSpeed`) and the
browser-local realm-map color and fill-opacity controls. The latter set the
focus outline and the independent player realm's displayed political fill without mutating
saved political state; lowering opacity reveals terrain while keeping the outline clear.
Its Notices section also owns the browser-local event-toast navigation preference.
The unchecked default dismisses a receipt toast without changing panels; enabling it makes
that same activation open Chronicle Choices. The Chronicle record is unaffected either way,
and the setting's explanation follows the shared desktop tooltip/compact disclosure rule.

The live in-game menu exposes **Community** and **Rate on itch.io** as ordinary outbound links.
Community uses the same permanent Discord invite as the report flow, while rating opens the
game's direct itch.io `/rate` page. Both open in a new tab and leave the current campaign and menu
intact. The completed-campaign screen adds **Share your saga** beside its Chronicle actions. That
action opens a non-dismissible full-sheet view with a copyable localized summary containing the
house, duration, generation count, highest rank, shareable start seed, and itch.io play link.
The same view offers Community and Rate on itch.io links; Back restores the completed-campaign
screen through normal modal history. The summary reads the already-created Chronicle artifact,
does not alter the campaign, and consumes no RNG.

Save-slot buttons remain pending until storage commits; success feedback and
hosted-update reload occur only afterward. Returning or closing a save sheet cannot
make its eventual callback close a different sheet.

### Deleting save slots

Save and Load sheets include a labeled Autosave row (Continue uses it) and separate
Delete buttons for Autosave and slots 1-3. Settings offers Delete all saves. Each
opens a confirmation showing estimated UTF-16 game localStorage and save IndexedDB
payload sizes, excluding database overhead and offline downloads. Unavailable stores
are identified rather than reported as empty. Settings and downloaded files remain.
The dialog explains that continued play can create a new autosave.

Confirm delete stays in the body above the shared Back/Close footer. Back receives
initial focus; automatic positional shortcuts are disabled for this destructive confirmation.
Back and Escape restore the source sheet and scroll position. Close dismisses the modal
stack without deleting anything. Success returns to fresh slot metadata and updates
Continue; failures remain in the dialog with an error.

Unreadable progression does not prevent continuing a healthy campaign. Unreadable campaigns remain protected against autosave, manual save and import-triggered persistence until deliberately reset. SDK Data Module initialization failures still block that edition's title until account data is available. All recovery controls use shared buttons, native textarea/details elements, localized text and the existing keyboard/mobile modal navigation.

## Localization of chrome

Settings exposes English plus French, German, Italian, and Spanish as AI-translated Preview
locales, plus the contributor-translated Brazilian Portuguese (pt-BR) Preview catalog. The preference is browser-local and takes effect after a reload. The selected
query-free locale script is loaded before final catalog validation; a missing, stale, or
invalid catalog falls back to English and records a diagnostic instead of blocking boot.
Settings is reachable from both the title screen and the in-game menu. Changing language
during a life autosaves before reloading; observe mode remains intentionally unsaved.

Authored static controls use `data-i18n`, `data-i18n-title`, and `data-i18n-aria-label`.
Completed modal and panel trees may receive an exact-source localization pass for legacy
markup, but localization must never replace substrings or fragments inside mixed text.
Dynamic UI uses message keys or localized parts plus proper names. Rendered messages are
plain text and substitutions are escaped before insertion into HTML. Keyboard hint badges
(`.keyhint`) label physical keys, so they are authored as literals and never localized; the
time-bar badges (`Space`/`F`/`V`) are re-emitted on every `refreshNow`, so a locale reload or
any DOM re-render cannot leave them stripped.
