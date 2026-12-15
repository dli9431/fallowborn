# Deployment and cache-busting

Fallowborn ships as a self-contained folder — no build step. It is served from **two independent
targets**, and `FB.VERSION` (top of `js/main.js`) is the cache-bust key for both, which is why
[VERSIONS.md](VERSIONS.md) and `AGENTS.md` insist every change landing on `main` bumps it.

When promoting dev into main, assign a fresh FB.VERSION for cache invalidation and include it in the integration commit subject, while preserving existing FB.CHANGELOG entries once. Do not add a second message that repeats or paraphrases changes already recorded on dev, including an announcement that they are now in main. Add an entry only for player-facing changes introduced during the merge that are not already covered; a promotion-only cache version needs no matching changelog entry. See docs/VERSIONS.md for the full rule. Packaging an already integrated build does not itself require another bump or changelog entry.

## itch.io

Zip the folder contents with `index.html` at the zip root, upload to itch.io as an HTML5 project
("played in the browser"), and enable *Mobile friendly*. In practice the owner runs
`notes/deploy.cmd` (butler push), which packages and pushes automatically.

`notes/deploy.cmd` runs `notes/stamp.ps1`, which appends `?v=<FB.VERSION>` to every `css/`, `js/`,
`data/`, and `mods/` URL in the **staged** `index.html` before the push. That makes the version
the cache key for the itch build, so browsers and the itch CDN fetch fresh files on each release.
The bookmark source loader inherits that version query from the staged manifest tag for every
lazy source URL.
The script stages only `index.html`, `LICENSE`, `css/`, `data/`, `docs/`, `js/`, `mods/`, and
`static/`, then uses `tools/music_catalog.py` to validate and add the complete soundtrack.
Gameplay music must fit beneath 200,000,000 bytes; all three intro themes are required and sit
outside that cap. Deployment fails if the complete catalog no longer fits, so itch never receives partial
contextual banks. The staged generated catalog describes the complete copied soundtrack. That
fail-closed process is the artifact boundary. Test files, Node packages, reports, and repository
metadata must not be added to it.

Sprite atlases ship as PNGs under static/sprites/. Stylesheets reference them with relative, query-free URLs in the committed game so file:// works. Release staging stamps those CSS image URLs with the same version as the document assets; hosted builds use the deployment fingerprint and include the referenced sprites in the worker's versioned precache. The generated PNG ships through the existing static/ allowlist. Editable art and authoring tools remain outside the game repository.

The itch page does not register a service worker or advertise the hosted web-app manifest.
`FB.platform.isPlay` is false inside the itch-owned iframe, so the root-scoped offline shell
cannot compete with itch's CDN or depend on third-party iframe storage.
When music is enabled on itch, the player uses the same faith, culture, and folk/court/war context
selection as play.fallowborn.com. Play-only ratings and explicit offline-bank downloads remain
hosted features because they depend on the first-party play origin and its service worker.

## play.fallowborn.com

A **separate** origin - a Coolify app (nginx behind Cloudflare) that auto-deploys on every push to
`main` (`deploy.cmd` does not touch it). Its Dockerfile validates the full `music/` tree and
generates `data/music_catalog.js`, then copies the explicit runtime allowlist plus
the play-only `sw.js` and `manifest.webmanifest` into the nginx document root. It stamps one
deployment fingerprint (Coolify's `SOURCE_COMMIT`, with `FB.VERSION` as the local fallback) into
both the served `index.html` asset URLs and the worker cache name. Versioned `css/js/data/mods`
assets remain **immutable**; `index.html`, `sw.js`, and the manifest are always revalidated.
Cloudflare must preserve the worker's `no-cache` policy.

### First-party play telemetry

The committed `index.html` loads the self-hosted Umami tracker only when the document itself is
served from exactly `https://play.fallowborn.com`. The event dispatcher repeats that exact
protocol-and-host check before accepting an event. It therefore sends no pageviews or gameplay
events from itch's iframe origin, `file://`, localhost, staging hosts, forks, or mirrors.

The Coolify Umami service sets `TRACKER_SCRIPT_NAME=fb-client.js` and
`COLLECT_API_ENDPOINT=/api/fb-event`. The committed loader requests the renamed tracker at
`https://stats.fallowborn.com/fb-client.js`; that generated tracker selects the renamed
collection endpoint itself, so game code does not hardcode the collection route.

The hosted game records a small anonymous vocabulary. Schema 3 uses event names that describe the
player action or campaign transition directly (schema 2 had the same names, without the play entry
id and the system reach counters described below):

| Event | Meaning and cadence |
| --- | --- |
| `new-game-{starting-date,seed-dialog,beginning,birthplace,character}-viewed` | A New Game attempt reached that setup screen. Each screen emits at most once per attempt, so Back navigation does not inflate the funnel; the seed dialog is an optional branch. |
| `campaign-started` | A new campaign was created. Carries the committed starting county, culture, and religion plus `quick_start`: one stable curated-start ID, or `custom` for the ordinary setup path. |
| `campaign-resumed` | A saved campaign began an uninterrupted foreground play entry. Loading another save during that same entry neither restarts its active clock nor emits another resume; returning to the title ends the entry. |
| `observer-mode-started` | A new observer-mode world was started. |
| `first-day-advanced` | A fresh campaign advanced its first simulated day. Emitted once per campaign. |
| `first-event-resolved` | A fresh campaign resolved its first event choice, manually or through automation. Emitted once per campaign with `resolution_mode`. |
| `first-deed-done` | A fresh campaign completed its first one-time deed. Emitted once per campaign with `deed` (the deed's stable ID) and `active_seconds`, the time it took. |
| `first-focus-set` | A fresh campaign's player chose a Daily Focus for the first time (the current one counts). Emitted once per campaign with `focus` (the focus's stable ID) and `active_seconds`. |
| `first-play-pressed` | Time first flowed in a fresh campaign through Play, Space or fast-forward. Emitted once per campaign with `active_seconds`, `fast_forward` (1 for fast-forward, else 0), and `focus_chosen` and `deed_done` (1 when the first focus or first deed came before it, else 0). |
| `guide-entry-opened` | The player expanded a Guide entry. Emitted at most once per entry and 20 times per play entry, only after the player's own input, with `guide_entry` (the entry's stable ID), `guide_category`, `guide_source` (`link` from a sheet's Guide button or another in-game link, `search` while a search is typed, else `browse`) and `active_seconds`. An ID or category that is not a plain lowercase slug, possible only from a mod, is sent as `unlisted`. |
| `active-play-reached-{1,5,15,30,60}-minute(s)` | The current gameplay session reached that much visible, active play. |
| `active-play-checkpoint` | Active time was recorded because the page was hidden or unloading, or (`checkpoint_reason` `periodic`) because five more foreground minutes passed; this is not a unique visit or session count. The first positive checkpoint is retained, later visibility checkpoints require 60 additional active seconds, and final page-hide checkpoints retain the latest value. Carries the current in-game year as `game_year` and the entry's system reach counters. |
| `returned-to-title` | The player deliberately returned from a running campaign or observer world to the title screen. |
| `player-life-ended` | The current player character died with at least one playable heir. |
| `succession-completed` | An heir took over after a death. |
| `retirement-completed` | A living player character handed the dynasty to a successor. |
| `campaign-ended-no-heir` | The campaign ended because no playable heir remained. |
| `community-cta-clicked` | A Discord community link was activated. Carries only the bounded `cta_surface`: `menu`, `saga`, or `report`. |
| `rating-cta-clicked` | The direct itch.io rating link was activated. Carries only the bounded `cta_surface`: `menu` or `saga`. |
| `sound-choice` | The first boot music prompt was answered. `music_choice` is `on` or `off`; `sound_source` is `boot-choice`. |
| `sound-changed` | A later manual sound change. `sound_source` is `settings`, `title-control`, `playback-control`, or `volume`; `music_choice` is the saved `on`/`off` preference. |

Every event also carries `sound_state`: `on`, `silent`, `unknown`, or `unavailable`.
Silent includes manual playback pause and zero game volume as well as the saved off
preference. Automatic background pauses do not change this classification. These values
describe in-game intent, not OS/browser muting or whether a track actually played.

For the initial silent-choice percentage, divide `sound-choice` events with
`music_choice=off` by all `sound-choice` events and multiply by 100. For ongoing play,
break down `campaign-started` and `campaign-resumed` by `sound_state`; divide silent
entries by on plus silent entries, excluding unknown/unavailable. This second measure
is a percentage of campaign entries, not distinct people. Use visitor counts for a
visitor-based comparison and expect overlap when the same visitor changes sound state.
Do not use toggle-event totals as the denominator: frequent togglers would skew it.

Every event inside a play entry (from `campaign-started`, `campaign-resumed` or
`observer-mode-started` until the entry ends) carries `entry_id`: sixteen random hex digits drawn
from the browser's crypto source when the entry begins. It names that one entry only, so its
milestones, checkpoints and ending can be joined; it is never saved, never reused and carries no
seed, name or game state. Setup screens before a campaign have none.

System reach counters count how often the player deliberately used each game system in the current
play entry. A use counts only within two seconds of the player's own pointer or key input, so panels
and sheets the game opens by itself are not counted; automated event resolution is the one exception
and is counted separately. The counters live in memory only, reset with each entry, cap at 999, and
are sent only when above zero, on `active-play-checkpoint`, `returned-to-title` and
`campaign-ended-no-heir`. Observer mode counts nothing. The key list is fixed:

| Key | Counts |
| --- | --- |
| `use_deeds`, `use_self`, `use_kin`, `use_network`, `use_land`, `use_chronicle` | A switch to that panel (or opening the Self/Kin drawer). The panels a campaign opens on are counted only when the player returns to them. |
| `act_realm`, `act_life`, `act_war`, `act_faith`, `act_work`, `act_other` | A deed run or a focus chosen, by the deed's theme section: realm (with offices, cities, administration, local kingship and elective crown), life, war, faith (with church dealings), work; any other section, including a modded one, is `act_other`. |
| `use_finance`, `use_market`, `use_household`, `use_marriage`, `use_intrigue`, `use_justice`, `use_council`, `use_parliament`, `use_tech`, `use_buildings`, `use_story`, `use_guide` | That system's sheet opened: coin and credit; markets and trade ventures; the household, its plan and service; the marriage finder, match choices and pickers, residence and lineage review; plots and intrigue; justice; the council; the estates; technology; buildings; a story track; the Guide. Moving among one system's sheets while the sheet stays open counts once. |
| `map_army`, `map_place` | An order given to a host by tapping the map; a province or settlement opened. |
| `ev_hand`, `ev_auto` | An event choice resolved by the player, or by automation. |
| `use_goal` | The current goal line followed (see `docs/designs/guidance.md`). |
| `nudge_seen`, `nudge_used` | A what-now nudge shown (counted without input, since the game shows it), and one followed by using the control it lit. |
| `guide_read` | A Guide entry expanded for the first time in this play entry (the entries `guide-entry-opened` reports). |

The same events also carry the guidance the player sees at that moment, read from the game state:
`goal_kind` (the current goal's source: `checklist` for the First steps checklist, `opening`, `agenda`, `rank` or `none`) and
`goals_done` (completed opening goals).

What-now nudges also send the low-cardinality hint events (`hint-shown`, `hint-interacted`,
`hint-dismissed`, `tips-disabled`) with `hint_kind` `nudge`, `hint_id` `nudge-{rule id}`, and two
bounded fields: `nudge_id` (the rule id, or `unlisted_rule` for an id that is not a short plain
slug) and `nudge_trigger` (`paused` or `drift`).

Every event carries `telemetry_schema`, `game_version`, and `locale`. When available, the shared
campaign properties are `start_bookmark`, `quick_start`, `player_tier`, and `dynasty_generation`; lifecycle
events add only bounded context such as `entry_type`, `scenario`, `family_preset`,
`quick_start`, `starting_location`, `starting_culture`, `starting_religion`, `active_seconds`, `game_year`, or
checkpoint reason. Engagement calls to action add only the fixed `cta_surface` values documented
above. The three `starting_*` properties, `scenario`, and `family_preset` accompany campaign events
when known, use stable internal IDs, and describe the original committed start even after
moves, conversions, or succession. Player and dynasty names,
world seeds, later locations, rendered death text, and save contents must never be sent. Do Not
Track remains respected by the Umami loader. Older event names remain only as historical schema-1
rows in Umami.
Fresh campaigns save the bounded `quick_start` origin so engagement, resume, and lifecycle
events can be compared between `custom` and each curated start. Saves created before that field
existed report `unknown` after load and are grandfathered past the two campaign-once activation
events rather than producing false first-day or first-event records. Original setup details
are recovered from valid saved start codes where available, without sending the code itself or
guessing that missing quick-start provenance means custom.
A Quick Start that is replaced in a later release stays a valid saved origin: `js/main.js`
lists every retired ID beside the telemetry vocabulary, so a campaign begun from one keeps
reporting it after load. Any other ID that is not a current Quick Start reports `unknown`.
When removing a Quick Start, add its ID to that retired list.
Once campaign state exists, every event carrying `start_bookmark` also carries the current
`game_year`. The pre-campaign New Game screen events are the deliberate exception: they may name
the selected bookmark before any campaign date exists.

`js/util.js` adds the manifest metadata and `js/main.js` registers `/sw.js` only when the page
is on `https://play.fallowborn.com`. The worker derives its versioned precache list during the
Docker build from every `css/js/data/mods` reference in the unstamped `index.html`, including
the inert deferred `ui_modals.js` asset pointer, every per-date bookmark source listed in
`data/bookmark_manifest.js`, and every shipped `data/lang_*.js` catalog. It also
precaches PNG sprite URLs referenced by css/style.css and all three intro themes, but not the full
soundtrack. Installation activates only after that whole bundle and the unversioned HTML,
manifest, favicons, install icons, and intros have cached successfully.
The same build stamps each quoted `data/...js` path in that manifest with the deployment
fingerprint, so a date loaded on demand requests exactly the precached URL and works offline.
The build fails if a manifest path is missing from the image.

Hosted navigation is network-first so an online visit still receives the newest deployment.
The response is not written into the active worker's cache: only a completed worker installation
seeds cached HTML, so a failed update cannot replace the previous complete document with one that
expects partial or missing assets. Versioned assets are exact cache-first; only after a network
failure may a query-insensitive fallback serve a precached asset. That last fallback is required
for dynamically loaded language catalogs, whose runtime query uses `FB.VERSION` while the Docker
precache uses the deployment fingerprint. Activation claims existing pages, deletes only older
`fallowborn-offline-*` caches, preserves the separate stable `fallowborn-music-v1` cache, and makes
the title-screen **Game available offline** status visible once the page has a controlling worker.
An open play-host page also requests an update at boot, every five minutes while visible, and on
refocus. Once a replacement worker has installed its complete bundle and activated, it reports the
same stamped deployment fingerprint used by the document's asset URLs. A different fingerprint
reveals a persistent **New version available** banner; **Save and reload** synchronously updates the autosave
before loading the new document. Matching fingerprints and a first worker installation stay quiet,
and no part of this notification path runs on itch or `file://`.

Gameplay music is fetched a complete track at a time and stored in `fallowborn-music-v1` under a
revisioned URL. A repeated track reuses that response. The offline-music screen can download or
remove a complete selector bank or the entire soundtrack; completion markers are recorded only
after every required track is present. Range requests bypass this cache so a partial response can
never masquerade as a fully downloaded track. Cached soundtrack storage remains subject to normal
browser eviction.

The manifest makes the hosted game eligible for browser installation, but the service worker is
what provides offline refresh. Browser storage remains evictable: clearing site data removes the
offline bundle and local saves, and storage pressure may remove cached assets. Exported saves
remain the durable player-controlled backup.

`tests/e2e/support/verify-runtime-manifest.js <document-root> [target]` verifies either staged
artifact against the runtime allowlist, rejects development output anywhere below it, and confirms
that the deployed `index.html` asset URLs were stamped. For a `play` artifact it also validates
the worker fingerprint and generated asset list plus the manifest and icon dimensions. Pass
`play` or `itch` to require the target-specific boundary; omitting it keeps auto-detection for
older local workflows. CI applies the play check to the built nginx image. The private itch
staging check remains part of the separate release workflow.

## test.fallowborn.com (branch test builds)

The test app builds `deploy/test-builds/Dockerfile`, never the repository-root `Dockerfile`.
At build time `deploy/test-builds/build.sh` clones every pushed branch from the public
repository except `main`: `dev` is served at `/` and every other branch under `/<name>/`,
where `<name>` is the branch name lowercased with any other character turned into a dash
(`v2/foo` becomes `/v2-foo/`). `/branches/` lists every build with its commit and date.
Each build stamps its own `?v=` cache key exactly as the play build does. A branch whose
`music/` matches `dev` ships no audio of its own; nginx serves the root copy for the same
path, so the image holds one copy of unchanged audio.

Builds share one origin, so the test build injects `window.FB_STORAGE_SCOPE` (the branch
path name) into each branch's `index.html`. `js/util.js` turns it into `FB.storageKey(name)`,
which suffixes every browser storage key and the save database name (`fb_slot1@476`,
`fallowborn-saves@476`). Saves, start progression, settings, language, automation and mods
therefore never cross between builds. The root `dev` build sets no scope, so its existing
saves stay where they were. Every other distribution leaves the flag unset and keeps the
released keys exactly. `window.FB_BUILD_LABEL` (branch and short commit) is appended to the
title-screen version. To move a life between builds, download its save file and load it in
the other build. No test build registers the service worker or install manifest, sends
telemetry, or is indexed by search engines (`X-Robots-Tag: noindex`).

The test app is redeployed by hand from Coolify after pushing; nothing calls the Coolify API,
so it can stay disabled. One redeploy rebuilds every branch, so new, updated and deleted
branches all appear after the next one. The test build files are outside every shipped
allowlist: the play `Dockerfile` copies an explicit folder list and the itch
packager stages only its game folders.

## The `file://` rule

Never add `?v=` to the **committed** `index.html`: query strings break `file://` loads, and the
game must run by opening the folder directly. The stamp is applied only in the deploy/build stage,
never to the repo. Likewise there are no external network assets. The generated Opus catalog uses
only files under the self-contained `music/` folder, so playback still works inside the itch iframe
and from `file://`.

The committed worker remains a deliberately unsubstituted template and is never registered from
`file://`; the hosted Docker build is the only path that stamps and activates it. The manifest
link and theme metadata are also injected only on the play host.

Scheduled games adds data/tournaments.js, js/tournaments.js and js/ui_tournaments.js as classic local script references in index.html. The existing data/js directory allowlists cover these files in packaging; the offline asset list is derived from the same index references. No new asset directory or external resource is required. New files must be tracked before a tracked-file package is assembled. No private workspace or site source is included.

Historical story support adds js/story_history.js as a classic local script reference before story instance registration. Existing js directory allowlists and index-derived offline assets cover it. Track this new file before assembling a tracked-file package. English story displays and durable news use the existing storyCampaign and news extraction; no new asset directory or external dependency is added.

Mobile coalition assets

index.html loads data/mobile_confederations.js after the assembled story declarations, js/mobile_confederations.js after all government owners and adapters, and js/ui_mobile.js after ui_misc.js. These are ordinary authored data/JS assets included by the distribution allowlists and index-derived offline asset stamping. Historical and fictional regression journeys share the runtime contracts. No private capture or packaging file belongs in the public game.

Expanded 476 scripts

index.html loads data/geography_expansion.js immediately after data/geographies.js, then data/bookmark_476_wider_identities.js and data/bookmark_476_wider.js after the merged mobile and story declarations. The ordinary data-directory allowlist includes these assets. All new files must be tracked before producing a release package. Index-derived offline assets include the new script tags.

The 800 terrain composer, data/bookmark_800_expansion.js, loads after those identity declarations and before data/government_rollout.js. Every distribution requires this data script, through the existing data-directory allowlists. It does not change music, locale controls or storage. The index-derived offline asset scan includes its script tag. Feature-branch versions and generated language catalogues remain integration-owned; tools/i18n_catalog.py reads the expansion's literal name tables without executing its composer.

The private debug script inventory mirrors this order with its existing eager English catalogue and modal extras. Private review ledgers and packaging tools remain outside this repository. Historical, raster, save/performance and distribution acceptance must refer to the same integrated revision.

Expanded 493 asset

The authored data/bookmark_493_world.js script loads from index.html through the normal data-directory distribution rules and index-derived offline precache. It must be tracked before a package is assembled. Language, music and storage policies are unchanged. No private research plan or packaging file is copied into the game. The private debug loader still requires integration review against the assembled branch.

Expanded 1066 script

index.html loads data/bookmark_1066_inhabited.js after the shared wider declarations and before data/government_rollout.js, alongside the other date expansion scripts. data/communal_revisions.js follows data/bookmark_1204_terrain.js, the last date expansion script, and precedes data/government_rollout.js: it builds every date's declared jewish_samaritan_v3 revision before the rollouts derive from it. Existing data-directory allowlists cover the packages; index-derived offline assets include the local reference. Track the new file before assembling a tracked-file package. There is no network asset, build dependency or asset directory. Version assignment, generated translations, private debug inventory synchronisation and packaged-device review remain integration work.

2.0 script distribution

index.html declares the ordered local data and engine inputs. js/ui_modals.js stays reachable through the inert hidden asset pointer, so deployment stamping and offline precache include the deferred modal script. Use the current index.html and data/bookmark_manifest.js as the source of truth for script inventory and order: dated sources outside the eager title set are listed by date in that manifest, after the eager script they originally followed, and load on demand as ordinary local script elements (file://, the itch iframe and the hosted origin alike). A new file for such a date belongs in its manifest run rather than index.html; the hosted precache and version stamping include it automatically, and the tracked data directory already ships it. play.fallowborn.com copies the css, data, docs, js, mods, music and static folders whole and derives its versioned precache from index.html, the per-date manifest, language catalogs, sprite URLs and intro themes. The itch staging copies css, js, data, mods, docs and static whole from the working tree into a fresh staging folder, so removed files never linger, and refuses to stage while any untracked or ignored file sits in those folders or at the shipped root files. Track a new script before staging either target.

tools/settlement_import.py fills only the shared base layouts declared in data/settlements.js (867, 1066 and 476). It refuses a date whose settlements are authored in its own data/bookmark_<id>*.js files (711, 800, 1204, 493) rather than filling it from the 867 fallback. tools/i18n_catalog.py reads the 1204 period kingdom names from FBDATA.bookmarkContent['1204'].kingdomNames and the transformation option names of forms declared outside data/political_institutions.js. tools/music_catalog.py validates selector syntax only and needs no date list.

Autumn 634 assets

data/bookmark_634_identities.js loads before the dated regional inputs. After the initial detached 568 contributors, index.html loads data/bookmark_634_scaffold_a.js, data/bookmark_634_scaffold_b.js, data/bookmark_634_scaffold_c.js, data/bookmark_634_scaffold_d.js, data/starts_634_ordinary.js and data/bookmark_634.js in that order, before data/bookmark_711_terrain.js. The composer stages the complete hidden baseline, layouts, dated identities and Medinan government for shared publication at bootstrap. The four regional scripts remain independent source declarations; no earlier political world is read to construct the date. Shared culture and required physical-site literals are explicit compatible inputs.

The tracked data-directory shipping rules already include these scripts. The itch and hosted distributions retain their ordinary language, music and storage behavior. No allowlist expansion, external asset or date-specific engine module is required. The hosted offline asset list derives from index.html, so these sources belong to the same complete cached bundle as the other loaded worlds. Asset inclusion does not make the hidden date selectable or establish runtime acceptance.

Spring 1241 assets

The complete 1241 source set uses the existing data-directory shipping boundary. These date-owned classic scripts occur once each in index.html, in this relative order (shared and other date inputs occur between some entries):

data/identities_1241.js
data/bookmark_1241_scaffold_a.js
data/bookmark_1241_scaffold_b.js
data/bookmark_1241_scaffold_c.js
data/bookmark_1241_scaffold_d.js
data/bookmark_1241.js
data/starts_1241.js
data/starts_frederick_1241.js
data/starts_kyiv_refugees_1241.js
data/story_frederick_1241.js
data/story_households_1241.js
data/story_koten_1241.js
data/story_kyiv_refugees_1241.js
data/starts_novgorod_1241.js
data/story_novgorod_1241.js
data/starts_alexander_1241.js
data/story_alexander_1241.js
data/starts_silesia_1241.js
data/story_silesia_1241.js
data/story_ruler_agendas_1241.js
data/bookmark_1241_frederick.js
data/bookmark_1241_alexander.js
data/bookmark_1241_operations.js
data/bookmark_1241_core_starts.js

The identity and regional declarations follow data/bookmark_1204_terrain.js. data/bookmark_1241.js composes them before data/communal_revisions.js and the government rollouts. The start declarations precede data/story_ruler_agendas_1241.js, which captures explicit offered-start lists for the baseline and royal_households_v2 revisions. A later start must reconcile every applicable revision's starts and startLocations; merely appending a scenario does not offer it. Koten is excluded from the earlier lists and added only by the core-starts composer.

The dated story scripts append their instances after data/story_instances.js creates the shared catalogue. data/story_koten_1241.js follows data/story_households_1241.js. The final composer chain is data/story_ruler_agendas_1241.js, data/bookmark_1241_frederick.js, data/bookmark_1241_alexander.js, data/bookmark_1241_operations.js, then data/bookmark_1241_core_starts.js. Each successor consumes the prior effective world; reordering changes the copied people, layouts, offered starts or opening provenance. The fresh world is core_starts_v2 with operations_v2 as its opening setup identity. Earlier revisions remain available to matching saves.

The shared engine order is js/mobile_confederations.js, js/mobile_command.js, js/mobile_columns.js, js/mobile_guard.js, js/mobile_camps.js, then js/expedition_programs.js. The story registry loads before its household, observer, ruler-agenda and opening-profile factories. js/main.js loads last, seals type registration, publishes staged bookmark ownership units, loads the bundled instances, applies stored mods through detached validation and seals the effective registry before world construction. Historical declarations stay in data; no date-specific engine or external asset is required.

The normal itch staging includes these tracked scripts through the unchanged data/js folder allowlist. Its untracked-file guard must remain in place. The hosted Dockerfile copies the same folders and derives each script's versioned offline entry from the unstamped index.html, including scripts for retained revisions. Its worker installs only after the complete listed bundle is cached. Keep committed URLs query-free for file://; staged itch URLs use FB.VERSION and hosted URLs use the deployment fingerprint. An itch or file:// page does not register the play-origin worker. Runtime and offline acceptance require owner checks of the actual staged artifact.

The 1241 content uses the normal storage, language and music behavior. Public historical evidence, reconstruction limits, current starts and retained revision semantics are recorded in docs/research/1241-bookmark.md and docs/designs/bookmarks.md. Visibility and release acceptance remain separate from asset inclusion.

Shared trusted composer loader

The 568 data/start/revision scripts keep their existing relative positions and stage a detached draft. data/bookmark_568_composition.js loads once immediately after data/story_households_568_ravenna.js and before data/story_pilgrim_1096.js. It completes the ownership envelope before engine loading, with a fail-closed pending source if final assembly is absent. The private debug script list mirrors this new data tag. The existing data-directory allowlists and index-derived offline discovery cover the new public file; commit it with the loader before packaging. No locale/music behavior or storage paths change.

index.html initializes js/bookmark_composition.js immediately after data/starts.js, then js/bookmark_sources.js, before the dated builders. Only metadata capture and private source assembly are usable during data loading; neither module invokes engine validators or story factories at load. Premature validation returns a failed report. js/util.js preserves the same FB namespace when the normal engine sequence begins. All eleven date chains assemble in their original loader order against the private authoring view. data/bookmark_sources.js loads once after data/bookmark_1066_north_atlantic.js and seals the complete manifest before music and engine loading. js/main.js calls publishPending after validators and factories have loaded, before bundled story loading and the mod baseline/fingerprint snapshot. Authored title spellings and ordered catalogue arrays remain compatibility obligations. The private debug loader mirrors both new tags and their positions.

The tracked js/data allowlists, container directory copies and index-derived offline discovery include both new public scripts when committed with index.html. Browser-only former-source fixtures under tests/e2e remain excluded. Owner package review must verify the upload contains the two scripts and their relative loader order, with no private coordination files. The ordinary file-origin game requires no fetch, module loader or build step for source composition.

The module uses no external assets or distribution-specific authoring behavior. Standard itch staging and hosted folder copies include tracked js files; the hosted offline list derives the script from index.html. Commit the new module together with its loader before packaging, retain the untracked-reference guards, and keep private loader files outside both public distributions. Package and device acceptance remains owner-controlled.

AI decision policies load data/ai_decisions.js after data/ambitions.js and js/ai_decisions.js after js/balance.js, before js/governments.js. The directory allowlists include the files; the existing index-derived offline/stamping scans discover their references. Track new files before tracked-file packaging. No private plan or tooling is a runtime dependency. The private debug loader must gain the same references when this branch is integrated into its sibling game checkout; loading branch-only paths from an unintegrated checkout would fail. Ordinary live decisions, language and music remain under their existing consumers.

AI authoring examples and acceptance specifications remain outside runtime staging. docs/research/ai-decision-acceptance.md records the shared tracked data/engine loader positions, offline/device evidence and integration-owned version/catalog steps. The policy conversion adds no private runtime dependency or new package root.
