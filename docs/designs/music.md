# Music

Era selection

Gameplay banks can declare a non-empty eras list. The resolver first searches banks naming the campaign's stamped era, then unscoped banks using the existing role, culture, exact faith, faith lineage, configured faith fallback and general fallback order within each pass. A bank scoped only to another era never participates. If neither pass finds a bank, sync stops and releases existing title or gameplay audio and clears active and pending bank state so the campaign stays silent. A later eligible context resumes contextual selection normally. Existing catalogs without scopes retain their selection order. Title themes, observer playback, manual history and explicitly downloaded offline fallback banks retain their existing behavior. No simulation state or technology eligibility changes.

tools/music_catalog.py supports music/<era>/<faith>/<culture>/<role>/<NNN>-<slug>.opus alongside the original four-part paths. Era folders create distinct bank and track ids and declare the folder era in the bank's eras list. Optional music/banks.json maps existing bank ids to non-empty, unique era-id arrays; it can scope a legacy folder or broaden an era folder's list. Unknown bank ids, malformed lists and duplicate eras fail catalog generation. Build, check and stage-itch all read the same scopes, and staging retains them in the generated catalog. No soundtrack assets or generated catalog changes are required until period content is authored.

Fallowborn's soundtrack is optional, self-hosted Opus audio. The core game must still boot when
the catalog is empty, the browser cannot decode Ogg Opus, a track fails, or the player stays
silent. Music is not simulation state and never changes deterministic gameplay.

## Catalog and files

The source of truth is the `music/` directory. `tools/music_catalog.py build` validates the files
and writes the classic-script catalog at `data/music_catalog.js`; runtime code never scans a web
directory. The three title themes are:

`music/intro/000-fallowborn-<faith>.opus`

where `faith` is `christian`, `muslim`, or `pagan`. Gameplay tracks use:

`music/<faith>/<culture>/<role>/<NNN>-<slug>.opus`

`faith` and `culture` are lowercase selector ids. The role is `folk`, `war`, or `court`. File
numbers make ordering stable, while the slug becomes the displayed title. A content change also
changes the generated revision token, allowing the persistent music cache to keep exact files.

## Choosing music

The inline title shell checks saved preferences and Ogg Opus support before its
first paint, hiding the music prompt when a choice already exists or the codec
is unsupported. If the early probe throws, the shell keeps the pending prompt;
runtime detection remains authoritative and resolves it during boot.

The first boot with a non-empty catalog asks whether to play music and shows the expected download
size. Its loading-screen surface uses an explicit viewport-height content wrapper so the title,
download explanation, and both choices remain rendered and scrollable in narrow mobile browser
viewports and device-emulation modes. The answer is remembered, and Settings can change it later. Each page load chooses one of
the three title themes with an equal one-third chance and keeps that choice for the loaded
session, including title-screen pauses, resumes, and returns. In a campaign the context resolver
selects:

- `war` while the player's sovereign realm is at war, during a pledged great holy war, or in a
  soldier/campaign context;
- `court` for ruler tier 3 or greater;
- `folk` otherwise.

Faith and culture selectors prefer an exact bank, then related lineage/group selectors, then a
broad faith fallback. The final general fallback is the Christian collection, but no faith outside
the Christian family should reach it: the soundtrack has only Christian, Muslim and pagan banks, so
each faith family declares `music.lineage` and `music.fallback` on purpose, on the highest record
that covers the whole family, and children inherit it. A child overrides it only where it differs
from its family. The mapping is:

- Christian communions, including Nicene, Chalcedonian, Homoian, Miaphysite, East Syriac and the
  Caucasian and Aksumite Christian identities, play the Christian bank.
- Islamic schools and allegiances, including Sunni, Shia, Ibadi, Isma'ili and the dated court
  identities, play the Muslim bank.
- Jewish, Samaritan, Zoroastrian (including the Sasanian court identities), Mesopotamian
  traditional worship (Harranian, and its 451 copy), Arabian, Iranian and Sogdian traditions play
  the Muslim bank. Mesopotamian traditional worship descends from the pagan record but overrides
  it, because Carrhae sits in the Syriac and Arabic world.
- Buddhist, Hindu (Brahmanical) and Jain communities play the Muslim bank, the nearest
  Asian-facing collection.
- Norse, Germanic, Slavic, Baltic, Insular, Finnic, woodland, steppe (Tengri and the Hunnic
  court practices), Caucasian traditional, Berber, Nile, Horn and Sahelian traditions, and the
  Ghana and Middle Niger local practices, play the pagan bank.

These are presentation choices; a closer collection would need new audio, which the size budget
does not allow. Adding a more precise folder and regenerating the catalog makes it available without changing
runtime code. `music-faith-fallbacks.spec.js` walks every faith offered at the twelve start dates
and fails when a faith outside the Christian family reaches the general fallback.

Every Christian, Muslim, or pagan gameplay bank also includes its matching title theme as one
ordinary shuffled song. It follows normal history, repeat, preference, rating, and transition
rules there; only title-screen playback loops it automatically.

The hosted and itch builds use the same contextual bank selection and weighted shuffle. The itch
artifact includes the complete current soundtrack, so faith, culture, and role resolution behave
the same on both release surfaces. Observer mode continues to shuffle the whole catalog.

## Playback and controls

The player keeps two audio elements and crossfades between fully loaded tracks. In-game context
changes never interrupt the current song. The resolver queues the latest matching bank and starts
it when the song ends or the player chooses **Next**, so a quick war-to-peace reversal does not
skip back and forth. A seeded weighted shuffle avoids immediate repeats where possible. **Hear
this more** gives a persistent weight to the current track. The bounded listening history powers
both **Previous** and **Next**,
while **Repeat** replays the current track without changing that history.

Entering gameplay switches to the first contextual gameplay song immediately. The active title
theme stops looping and is released without a crossfade as soon as the gameplay song is ready.

During gameplay the shuffled next track is reserved and fully loaded while the current track is
still playing. A natural transition can therefore start it synchronously without depending on a
new background fetch after Android has ended the old media session. Visible-page transitions keep
the crossfade; hidden-page and already-ended transitions switch at the saved volume because
animation frames may be suspended while the screen is locked.

The pregame screens share a compact pair of lower-left music controls, clear of the itch.io
fullscreen control. The first displays a pause icon while music plays and a music icon while
silent. Pausing retains the intro element and playback position for an in-session resume, while
also saving the persistent **Play music** choice as off. The next visit therefore stays silent
without asking again. Resuming the same page continues from the saved position and stores the
choice as on, so later visits autoplay the title theme. The adjacent next control cycles through
the three title themes in catalog order and wraps at the end; while paused it changes the theme
that will play on resume without enabling music. Enabling music from a newly loaded silent
preference starts the selected intro normally. Entering gameplay releases any paused title
element. The controls stay hidden during loading, gameplay, or when the soundtrack cannot play,
and on phone-sized birthplace and character screens, whose Back button takes the same corner.

A dedicated music button on the map HUD rail opens the music controls overlay directly over the map.
The overlay provides full playback controls, track details, repeat, and preferences, and closes when
clicking anywhere else across the UI. On mobile and compact screens, technical metrics are hidden and
the layout condenses into a single scroll-free card fitting within shallow map views. By default, leaving the game
window or tab pauses playback, and returning resumes only music that was playing before focus was
lost. Settings can instead keep both the title theme and gameplay soundtrack playing while the tab,
window, or screen is inactive. This preference bypasses only the automatic focus-loss pause; it
never changes the saved **Play music** choice or overrides a manual pause.

The title theme and a player-repeated gameplay track use the audio element's native loop mode. This
keeps Android browsers from seeing a seek-and-restart gap at the loop boundary. The player also
publishes each track and its intended playing or paused state through the Media Session API, with
notification actions for play, pause, previous, and next. Hosted playback includes the game icon;
`file://` playback omits artwork because Chromium rejects local Media Session image URLs while
still accepting the track metadata and controls. While background playback is enabled, an
unexpected pause on a hidden page receives one guarded resume attempt. Focus, page-resume, and user
interaction reconcile playback again after a browser freezes and restores the page. A bounded
in-memory diagnostic trail records media errors and lifecycle recovery events without sending them
off the device.

Like and dislike are available only on play.fallowborn.com. Each changed rating persists locally
and emits the first-party event `music-rating` through the existing telemetry boundary. Its
`track_id`, `track_title`, `rating`, `music_bank`, and `music_role` properties support per-song
breakdowns in analytics without creating a separate event name for every song. Ratings do not
affect shuffle weight. The modal's center Play/Pause control retains the current track position
without changing the saved **Play music** preference.

## Sound telemetry

On the official play origin, `sound-choice` records the first boot answer and
`sound-changed` records later Settings, title-control, manual playback, or zero-volume
changes. Repeated identical Settings values and volume adjustments within the audible
range do not emit changes. Automatic background pauses and playback recovery emit none.
Events use the existing telemetry boundary and add only bounded `sound_source` and
`music_choice` (`on` or `off`) properties.

All gameplay events also carry `sound_state`: `on`, `silent`, `unknown` (no choice yet),
or `unavailable` (no supported soundtrack). `silent` includes disabled music, manual
pause, and zero game volume. This measures the player's in-game intent, not browser/OS
muting, autoplay rejection, or successful audio decoding. Campaign starts and resumes
include remembered preferences, so returning silent players are represented too.

## Caching and offline play

Online playback fetches a complete track, verifies the response, stores it in the stable
`fallowborn-music-v1` Cache Storage cache, and then plays a blob URL. Replaying it uses the cached
response. Gameplay reserves one additional shuffled track ahead, so at most the current and next
song need live blob URLs. The service worker also treats full music requests as cache-first and
bypasses Range requests. Old revisions are cleaned without deleting still-current music.
Local development origins deliberately skip Cache Storage and use the ordinary fetch path; cache
persistence is a release behavior, not a boot requirement, and some WebKit builds report handled
localhost Cache API failures as page exceptions. `file://` continues to use direct asset paths.

Only play.fallowborn.com exposes offline downloads. A player can download any complete bank or the
entire soundtrack. A bank is marked complete only after all its tracks are cached. Offline
selection uses the best matching complete bank; if there is no match, it uses the most recently
chosen fallback bank. One downloaded bank therefore loops by itself. Browser storage is evictable,
so the engine checks the actual cache rather than trusting completion markers alone. Download
progress shows inside the downloads dialog while it is open and on a small floating chip when it
is not, so a download started from the title menu stays visible inside the game. Finishing toasts
the result and refreshes the dialog only when it is already open — it never pops the dialog over
the game.

The service worker's app shell includes all three intro themes but excludes gameplay-only tracks.
The title's **Game available offline** message refers to the core game, not to every music bank.

## Distribution

The play.fallowborn.com Docker build validates and ships the full catalog. The private itch deploy
uses `stage-itch` to require and stage the same complete catalog beneath a 200,000,000-byte
gameplay-audio cap, with the intro themes outside the cap. If the complete catalog exceeds that
boundary, deployment fails instead of silently dropping tracks or leaving contextual banks incomplete.

Faith bank properties

The context resolver reads effective music.lineage and music.fallback. Exact faith selectors retain priority, followed by the ordered authored lineage and remaining faith ancestry within the existing culture and role loops. The configured fallback supplies the general bank before the final catalog fallback. A custom child may override music lineage independently of its legal or marriage doctrine. Playback, title themes, offline banks and distribution flags retain their existing behavior; no new audio assets or dependencies are introduced.

## Presentation

During gameplay, the music button on the map HUD rail opens and closes the music
controls overlay over the map (see Playback and controls). Shallow portrait maps keep the
HUD in a tighter vertical rail. The HUD button and the overlay's native controls retain
44-pixel minimum touch targets. Settings keeps focus-loss pausing as the default and
offers an opt-in background-playback checkbox for inactive tabs, windows, and locked screens.
