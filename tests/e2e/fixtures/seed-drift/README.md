# Seeded drift canary

`tests/e2e/specs/seed-drift-canary.spec.js` begins each start whose seeded
values other specs pin and compares sectioned fingerprints with
`sections.json`. A merge that moves seeded values it did not mean to move fails
this one spec, naming the moved sections and the specs that pin values in them,
instead of failing a dozen specs in the next full run.

The spec is a fixture guard (`tests/e2e/support/fixture-guards.json`). Its
inputs are world creation: `data/`, `js/world.js`, `js/starts.js`,
`js/royal_settlements.js`, `js/main.js`, `js/model.js`, `js/util.js`,
`js/save.js` and `js/save_v4.js`. Bounded changed selection and the post-merge
check therefore run it whenever one of them changes.

## Why seeded values move

World creation seeds the shared stream from the start code
(`FB.seedRng(FB.hashSeed(seed))` in `js/main.js`), and then every creation step
draws on a private stream (`FB.withSeed` with `FB.creationScope`, or
`courtScope` in `js/world.js` for realms). Rulers, courts, followings, opening
actors, stories, local institutions and each member of the player's household
have a stream of their own, keyed by a stored id. The other steps (papacy,
market, landmarks and so on) have one stream each. A step that draws more or
less therefore moves only itself, and the shared stream reaches the first day
at the seed: `rng` moves only when a step draws outside `FB.withSeed`.

Character uids still come from one sequential counter. Courts take none, since
their people have ids derived from the realm, so declaring or removing a court
moves no uid. Any other added or removed character (an opening actor, a story's
cast, a camp member, an institution's representative) shifts every later uid,
and with it every section that records ids, while the rolled values stay put.

Names can move a section without any roll. A county-rank realm takes its place
name from its county, and its court's house is "of" that place, so renaming a
county in `data/place_names.js` or a region file (`data/place_names_*.js`) moves
the `realms` section of every start where such a realm holds it. A player or
household member whose byname is "of" a renamed place moves `player` or
`household` the same way. `rng` and `uids` then stay put.

The cases "adding one declared court moves only that realm" and "removing a
declared court restores every section" prove this through an ordinary JSON mod.

## Files

- `sections.json`: the journeys (one begun start code each, grouped into cases
  of at most three starts) and, for each, the recorded `sections`.
- `watch` in `sections.json`: the realm ids per start whose court gets its own
  fingerprint, so a failure names them. Add an id there to watch another realm;
  re-record every journey of that start afterwards.
- `specs.json`: for each section and start, the spec files (names without
  `.spec.js`) that pin or read values in it.

## Sections

| Section | What it fingerprints |
| --- | --- |
| `player` | the begun character: skills, traits, birth, culture, faith, kin ids, rank, home county and settlement, opening gold, prestige and piety |
| `household` | father, mother, spouse, children, siblings, inherited household and retainers, with their skills, traits and kin ids (hash and count) |
| `realms.<id>` | one hash per watched realm (the `watch` list per start in `sections.json`): ruler record, dynasty, succession members and the characters opened for them |
| `realms.rest` | one combined hash and count for every other realm of the start |
| `leaders` | the saved start code after the leader is named (camp, mill and following codes only), readable so a moved name shows |
| `settlements` | home county and settlement, population records, county owners and holders, buildings and local folk |
| `population` | every other character the start created (hash and count) |
| `uids` | the next uid after creation and the lowest to highest numeric uid of the player, household, court and population groups |
| `rng` | the shared stream state after creation |

Hashes are FNV-1a over canonical JSON (sorted keys), eight hex digits, and are
not security values. A character belongs to the first group that claims it:
player, then household, then court, then population.

## Re-recording

A failure prints one `SEED_DRIFT_LIVE {"id":...,"sections":{...}}` line per
moved journey, and the failure message lists the moved sections and the specs
to re-record. When the movement is intended (name the commit in the task
handoff):

1. Re-record the pins in the listed specs first, as each spec's own header
   describes. Values several specs share are recorded once in
   `../seeded-state/`.
2. Copy `sections` from the matching `SEED_DRIFT_LIVE` line into that
   journey's `sections` in `sections.json`. A journey with `"sections": null`
   is unrecorded and prints its line the same way.
3. Run the canary again.

When the movement is not intended, do not re-record. Scope the change so it
draws nothing from the shared stream that later steps read. The sections tell
where to look: a moved `rng` means a creation step draws outside `FB.withSeed`,
a moved `uids` means characters were added or removed, and moved `realms.*`
entries name the courts that changed.

## Adding a start

Add a journey to `sections.json` (an exact start code that a spec begins, with
`"leader": true` if the leader's name is drawn), add its bookmark's spec lists
to every section of `specs.json`, and run the canary to print its line. The
canary's last case checks that every spec named in `specs.json` exists.

## Pins that are not seeded values

Specs that compare a live run with a rebuilt earlier source (the `EARLIER_*`
oracles in revolt-kinds, revolt-descent-setup and descent-paths) or hash source
files are not seeded pins and are not mapped here.
