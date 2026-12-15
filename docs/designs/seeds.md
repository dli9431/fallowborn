# Shareable start seeds

A start can be reproduced exactly because everything random about it flows from one
seeded stream. `FB.activateBookmark` is deterministic from its static world definition
(no RNG), and `FB.generateWorld` remains its default-867 compatibility wrapper, so the
map needs no seed. What a seed must pin down is everything drawn in `G.start()`
(`js/main.js`): `FB.initPolitics` (realm rulers, generated dukes/counts) and the player
character, parents, and siblings (`FB.makeCharacter`).

**Mechanism:** `G.start()` (and `G.startObserve()`) calls
`FB.seedRng(FB.hashSeed(seedString))` as its first step. Because the RNG is re-seeded at
that moment, pre-game draws that sit on the boot stream (Random Province, name
suggestions, name rerolls) cannot desync two players — identical seed + identical picks =
identical start, every time, and a second run in the same browser session reproduces the
first.

The starting-date screen's **Quick Start** cards, one per headline date, use the fresh world seed
already rolled for that New Game attempt, then supply an authored scenario (the lowest station
its date offers), bookmark, exact settlement-site birthplace, culture/faith community, sex, name,
and family preset. The card face names the station and home settlement; the county stays in its
accessible name. They still run
through `G.start()` and store its ordinary full start code. A quick life can therefore be shared
and replayed like any manually assembled life; Quick Start fixes the choices, not the world seed.
A card for a date that has not loaded yet loads it and rechecks its choices before construction.
Osric is the 867 card, an Iberian Catholic Serf in Barcelona's town settlement.
He uses the ordinary young-family age, Serf resources, and seeded character generation.
His authored `portraitProfile` supplies a stable visual identity without changing stats or
RNG consumption. The normal campaign constructor recognizes his exact bookmark, Serf
scenario, standard family, settlement, name, sex, and community choices, so replaying the
ordinary start code retains that same face without a new code field. Other combinations
continue to use their generated portraits.

## Formats

- **World seed** — any text normalized to `A-Z0-9` (`FB.hashSeed` in `js/util.js` hashes
  it to a uint32). Same political world; scenario/province/name stay the player's own
  picks. Fresh starts get a random 7-char base36 one.
- **Start code** — `SEED-BOOKMARK-SCENARIO-PROVINCE-SEX-NAME[-FAMILYPRESET[-SETTLEMENT[-CULTURE.RELIGION]]]`
  (for example,
  `K7F29QZ-1066-serf-kent-m-aelfric`). Names encode spaces as `_` and drop dashes so
  the six-part split stays unambiguous. The optional seventh part names a
  starting-family preset (`FBDATA.familyPresets` in `data/starts.js` — see
  [characters.md](characters.md)); it is omitted for the `standard` preset, so a
  pre-presets six-part code still spells — and reproduces — the exact same start.
  The optional eighth part is the birthplace settlement slot chosen on the pick
  screen (see [provinces.md](provinces.md)); it always spells the preset part
  before it (`standard` when the family start is standard), and a start at the
  county seat (slot 0, the default) adds no parts at all.
  A non-principal county community adds a ninth `CULTURE.RELIGION` part. It
  always spells both preceding optional positions, using `standard` and `0`
  when the family preset and county seat are otherwise defaults. Principal
  community starts retain their existing five- through eight-part spelling. For
  example, a Norse Catholic family at Iona's county seat may spell
  `K7F29QZ-1066-serf-iona-m-olaf-standard-0-norse.catholic`.
  A ruler start whose court identity differs from the county's principal
  community spells that court identity in the same ninth part; it must equal the
  scenario's `startCulture.startReligion` and needs no matching resident community.
  This
  is what `state.seed` stores (built in `G.start` from the picks actually taken, name
  edits included) and what the ☰ menu shows; pasting one through **Use a Seed or
  Start Code** on the starting-date screen lands on a pre-filled character screen.

Parsing (`parseSeedInput` in `js/main.js`): a six-, seven-, eight-, or nine-part shape
must fully
validate (known bookmark, scenario, settled province in that bookmark, `m`/`f`,
1–20-char name, for seven or more parts a known family-preset id, and for eight or
more parts an all-digits settlement slot). A ninth part must be one exact culture/faith pair
authored in that bookmark county's `communities` list; a fallback-only county or an
unknown pair is rejected. Any invalid code is rejected
with an inline error—a mistyped code must never silently
become a different world. A parsed settlement slot is *clamped* to the county's
visible settlements once the bookmark is active (`clampSettlementIdx`), so an
oversized but well-formed slot bends to the county seat's neighbors rather than
erroring. The old five-part format is still accepted and explicitly
means bookmark 867. Anything else is treated as a bare world seed and proceeds to
the bookmark picker.

Parsing a code does not override browser-profile starting-station progression. A valid code
whose scenario tier has not been earned remains in the seed dialog above the starting-date
screen with an exact locked station explanation. Once that station is unlocked, the same code
reaches its pre-filled character screen and retains its deterministic meaning. World seeds are
unaffected.

## Determinism across presets

A `mobilePrincipal` beginning fixes its origin, sex, identity and standard family
summary. A bound actor retains its exact authored name (up to 40 characters). An
unbound member keeps the canonical generated name from the campaign seed; the
code's name token does not rename the member. The saved code spells the actual
name after following initialization. Reopening that code selects the same member,
people, public stocks and private household without generating a duplicate.

A non-`standard` family preset changes the protagonist's birth year (a pure
parameter, no draw) and then draws its spouse and children. Each household member has
their own scoped stream (see below), so those extra draws move neither the parents and
siblings every start shares nor the world around them. The `standard` preset makes no
such draw. The birthplace settlement slot and county-community identity
are likewise pure parameters: the slot steers state (the farmer's starting plot,
`player.homeSettlement`) while the community selects which culture's names are drawn.
The start is still re-seeded immediately beforehand. Identical seed + identical picks —
preset and community included — remains
an identical start.

Scenario and family definitions are data-driven and may be replaced or extended by the
active mod set. Baseline ids and scenario tiers are validated for old-code repair, while
`standard` retains its historical no-extra-draw shape. Exact scenario effects add no
selection draws; each named starting-item pool deliberately adds one seeded pick. Thus
unmodified baseline codes keep their established stream, while a modded code remains
deterministic under that exact mod fingerprint.

## Scoped sub-streams

World creation does not ride the shared stream. Each step draws on a stream of its own,
so a change to one declaration leaves every other step's results alone. Realm rulers,
their standing and their support use one stream per realm; each following, opening
actor, story and institution has its own; the remaining world steps (population,
market, infrastructure and so on) have one each; and the player's household has one per
scenario and person. `FB.creationScope(state, key)` (`js/util.js`) builds the scope from
the world seed, the bookmark and a key that names what is made, never its position. A
step without keys for its items can still move its own results when its content
changes. The shared stream therefore reaches the first day exactly as the seed left it.

A realm founded later in play draws on the shared stream, because its id may have lived
before and a second founding must not repeat the first one's people.

Character uids are one sequential counter. Court people have derived ids and take none
of it, but any other added character still shifts every later uid.

Royal courts need the same protection after creation too. A court can be
built at world creation, at the moment a player first opens that realm, or during the
ensure chain on the load of an older save, and the same world must produce the same
people in all three cases. Determinism is a property of stored data, not of call order.

`FB.withSeed(scope, fn)` (`js/util.js`) saves the shared stream's state, re-seeds from
`FB.hashSeed(scope)`, runs `fn`, and restores what it found. Everything inside still
draws through `FB.rng` and friends, so the repository rule against `Math.random` in game
logic is untouched, and nothing a court draws perturbs a downstream world roll.

Court scopes are keyed on stored identifiers only - the **world seed** and bookmark, the
realm id, the ruler generation, and the member id. Nothing about call order, wall time,
or map-iteration position may enter that string. Note the world seed and not the whole
start code: `state.seed` also carries the scenario, province, sex, and name, and two
players sharing a world seed are promised the same political world whatever they then
pick. For the same reason a court character's id is *derived* from its succession member
(`FB.courtCharacterId`) rather than drawn from the sequential `FB.uid` counter, so eager
and on-demand materialization agree on one identity. The member id itself is also
derived from the realm, generation, role, and stable member ordinal or linked character;
it never embeds a sequential uid. A matching orphaned character record can be reclaimed,
but an unrelated derived-id collision is never replaced by an unscoped fallback.
Accession is itself an eager
materialization boundary: if a compact collateral beyond the displayed court inherits,
`FB.advanceRealmSuccession` creates that member's full character on the same scoped
stream before copying any ruler fields. Succession therefore has no shared-stream
fallback for Martial or ruler traits.

The initial Papal realm starts directly with one elective root and creates no dynasty.
Like every court, it takes nothing from the shared stream or the uid counter.

## Caveats

Codes reproduce only on the same game version and mod set: any change to `FBDATA`
(realms, cultures, traits, balance) or to generation code shifts the draws. `state.seed`
rides along in saves automatically; saves from before 1.19.0 have no seed and the menu
simply hides the row.

Bookmark visibility

FB.bookmarkAvailable(id) is the shared new-campaign gate. hidden:true excludes a registered bookmark from the date picker, its scenarios and Quick Start; its start codes, direct campaign creation and observer creation are rejected before state or RNG changes. Availability also honors legacy-mod world restrictions. Setting hidden:false restores the ordinary entry points. FB.bookmarks(true), FB.bookmark and FB.activateBookmark retain definition inspection and world activation for review and matching existing saves. Visibility is an author acceptance flag, not a historical technology requirement or save migration.

The hidden 493 review candidate has independent farmer_493, craftsman_493, cleric_493 and curialis_493 scenarios. The church household begins in any county with a declared see or patriarchate, and the curialis in any county with a declared council. Both preselect a Roman/Nicene community where one lives; otherwise, like the other households, they use ordinary local community selection. Review codes use the existing format, for example RAVENNA493-493-farmer_493-ravenna-m-Marcus-established-0-roman.nicene. They remain rejected while the bookmark is hidden; matching saved review campaigns remain loadable.

Fixed ruler identities

Fixed ruler names use the same space and hyphen normalization for code generation and comparison. After matching the encoded token, the parser restores the exact scenario characterName for the character screen and campaign. A hyphenated sovereign therefore reopens from the code the game generated, while altered names, sex, county, family and community remain subject to the ordinary identity gates. Ordinary household code spelling, RNG draws and saved names retain their existing behavior. This is a codec consistency fix with no new capability or technology requirement.

Existing-ruler scenario codes use the normal bookmark, scenario, county, sex, name and optional standard-family/settlement/community fields. They require the authored name and sex, fixed county and settlement slot zero. An omitted community defaults to the scenario's authored ruler community, which may differ from the county's principal community. An explicit community must match that identity. Hidden definitions reject codes before any new campaign is created. Ordinary codes retain their existing defaults and generation order.

Regional birthplace rules

An explicitly empty startLocations list also disables a start's place-bound tracks. Bookmark and runtime JSON validation still require those track counties to exist and be inhabited, but do not require a disabled start to be playable there. Nonempty location lists retain the ordinary track birthplace checks.

An effective bookmark revision may declare startLocations, mapping scenario ids to eligible inhabited county ids. Missing entries add no location constraint; an empty list disables that beginning. FB.startProvinceAllowed intersects the declared locations with fixed birthplaces and required systems under the county's opening faith and government. Offering, seed parsing, random selection, map picks and final creation use this shared gate before creating a household. A rejected code or final birthplace consumes no campaign RNG or uid. This policy does not change restored households or restrict later movement. A scenario's typed birthplaces rule (institution kinds, capitals of a government form, opening realms, counties or its own story counties) is resolved by FB.startBirthplaces against the same effective revision and applied by the same gate. The wider 476 Colonus scenario uses a positive estate-region rule rather than admitting every inhabited county.

Revision-scoped start tracks

Start codes keep their existing format and select the current fresh effective world. The picker, parser and direct creation share effective startTrackOverrides resolution and the fixed-home storyline gate. A saved campaign instead retains its original world/opening revision and successful attachment set. Replaying a code under the same world revision and exact mod fingerprint selects the same ordered tracks without adding selection RNG or identity allocation. Omission preserves the original scenario tracks and birthplace filters.
