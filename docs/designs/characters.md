Existing household identities

An existingPerson household start uses the named royal member's canonical character id and preserves their dynasty, personal station, health, both known parents, spouse, siblings and children. Only the explicitly declared co-resident close kin enter inheritedHouseholdIds; unrelated court residents do not. Known deceased ancestors may be materialized as dead genealogy records at this fresh selection boundary, through the same scoped court stream and stable ids. They are never resurrected or recreated by restore. Saved selection provenance retains this bounded original family through later death and compaction; unrelated dead courtiers still compact normally.

The existing complementary mortality paths remain authoritative: the player owns protagonist mortality, retained kin use the personal annual pass, unretained court relatives use tickRoyalFamily, and actual source rulers use their ruler owner. All ages still derive from one born year. Death updates the original compact member once. Source succession can install an eligible selected person through the ordinary accession and absorbRealm owners; player succession keeps the original selection as history without moving or generating relatives. Existing authored homes continue to govern family availability. Explicitly listed extra kin remain subject to ordinary residence, external authority, clergy and later-marriage gates. The existing_person_household_selection technology decision is none because identity and genealogy require no discovery.

Authored court residence

An authored royal member's homeProvinceId initializes the existing householdResidenceId when that person is materialized. This keeps a separately resident consort or child at the declared home when the ruler is adopted as the protagonist. Omitted residence keeps the ordinary household default. Canonical household settlement can later replace the saved residence; materializing an already existing person does not reset it. This repairs the existing residence contract and adds no technology gate or saved field.

Colonate status and careers

The colonus opening's estate possessor is a generated independent contact with a saved residence and no county jurisdiction. While the head remains bound under colonate, direct clerical, monastic and military career entry and station-raising religious advancement cannot bypass the estate release review. Consented military release enters the existing soldier career, retaining its ordinary training prerequisite; consented ordination enters the existing priest career through a living same-faith local bishop. Neither grants a public command or church office. Paid release leaves the tenant career available as ordinary work. Late antique band zero uses the freedom route; higher bands retain their existing standing routes. These are legal-status conditions covered by the none colonate technology reviews in holdings.md.

# Characters: skills & growing up

Self skill labels wrap within the available space beside the portrait on narrow desktop sidebars, keeping every skill value visible inside the panel.

## Life histories

Kin's Family landmarks links to a paged overview of every played life. Each
portrait row opens its existing biography. The overview selects the first
recorded attainment of each station across the played line, and each life's
first recorded household-service appointment, conquest, victory, permanent move,
and its retirement and death. The existing bounded freedom record supplies its
own attributed route; it is not reconstructed from Chronicle prose. First means
first among surviving recorded events, never an inferred date from present rank.

Committed first freehold-plot and first enterprise acquisitions add biography
highlights with the acquiring head, year, actual settlement and enterprise type.
A plot is the substantial-property boundary; tools, household standards and
ordinary purchases are not landmarks. Existing starting property does not receive
a backdated acquisition. A second purchase is not another milestone. Permanent
travel settlement, capital relocation and moving to a newly founded seat record
only the first move per played head; temporary visits and eligibility reviews do
not write history. No ancestor-to-heir financing is implied.

These three milestones use the existing opaque biography messages and 40-entry
played-life limit, with retention priority above repeatable accomplishments.
Deduplication reads retained played biographies only at the committed write.
There is no additional ledger, daily scan, reward, simulated historical person,
save-envelope change, or gameplay/technology gate. Older histories retain their
existing entries and condensation disclosure; missing events remain missing.

Life history is a shared feature of every edition. Character sheets, including
deceased relatives opened from the family tree, lead to a dated selection of
accomplishments and turning points. Chronicle's Remembered lives collection
keeps played protagonists and explicitly preserved people reachable even when
an unrelated dead court character has been compacted out of `state.chars`.

Histories live separately in `state.lifeHistories`; they are never participants
in simulation or a reason to retain a full court record. Existing family-tree
identity, dates and highest title continue to use the ordinary character rules.
An archived identity keeps the name, dates, procedural portrait inputs and highest
known title needed for read-only presentation, without a skill sheet, equipment
inventory, relationships, or AI state. Recording never materializes a person.

Retention is bounded in two dimensions:

- Every played protagonist has at most 40 highlights and remains preserved.
  This one collection grows with actual played lives, including retirement.
- Close family shares at most 128 temporary biographies, each with eight entries,
  across the entire campaign. Scope follows the current head: spouses, parents,
  grandparents, siblings, children and grandchildren, including recorded adoption.
  Death does not itself erase a biography. When capacity is needed, distant kin
  precede current close kin for eviction, deceased precede living within that
  priority, and the oldest touched biography goes first. Tree nodes are untouched.
- Up to 50 manually preserved lives, living or dead, each keep 32 highlights.
  Follow life preserves existing highlights and records future accomplishments.
  Stop following retains the biography and still records its eventual death.
  Removing preservation explicitly frees a slot; current close family returns
  to the smaller pool, while other detailed histories are discarded. A successor
  promoted into the played collection frees their manually preserved slot.

Within each biography, defining life/title milestones outrank routine victories;
equally ranked battles keep the largest force, with earlier entries breaking ties.
Condensation is disclosed in the viewer. No per-generation pool, daily history
polling, Chronicle text search, new RNG draw, or uid allocation is introduced.
Unrelated court deaths reject through local kin checks without rebuilding the
world's family graph. The indexed adoption fallback is cached by head and family
revision. Pool eviction runs only when a write needs space.

The first event set covers rank changes, royal accessions and crown lapse,
ordinary-war county conquests, field battles, regional historical foundations,
captivity through war/intrigue, judicial exile, retirement and death. Counts are
captured before battle losses; an individual realm's force never borrows allied
headcounts. Personal command wording requires the player's main host with active
Lead host and no travel/prison, or the exact entrusted military-command host.
Other rulers receive “their force” wording. Read-only rank reassertions do not
duplicate entries, and final title snapshots refine the same-turn promotion.
Opening a history, following someone, and restoring a save do not invent earlier
achievements or dates. Recording starts at the saved `since` year.

This is presentation of existing events, with no gameplay eligibility or research
change; the technology-impact ledger's presentation exemption applies.

Ordinary character sheets show a clickable immediate-family strip, including
the player's own children and grandchildren. It lists living spouses, children,
parents and siblings relative to the displayed character, deduplicated by id.
Following a family link opens the same character sheet and preserves parent
scroll and link focus on Back. Royal courts and local-household sheets retain
their existing specialized family navigators.
Royal profiles resolve their court from the character's recorded royal line,
including when opened through a betrothal or an ordinary character link. Court
membership, courtesy title and family visibility do not depend on the entry route
or personal-audience eligibility. Direct profiles retain the originating profile's
Back navigation; family links within those profiles retain scroll and focus.
Court-strip relationship labels are relative to the displayed person. An unrelated
consort is explicitly the named ruler's consort; a court relative without a direct
kinship label is identified by their relationship to the named ruler or by court
membership. These are display fallbacks, not new spouse or kinship links.
An existing spouse who accompanies a royal heir's accession appears in the court
strip even without a generated consort record. The same person appears as Father
or Mother on their recorded child's sheet. A spouse who is also listed in the
compact court appears only once; displaying either relationship never edits parentage.

Succession eligibility text identifies each close relative individually: son or
daughter, grandson or granddaughter, father or mother, brother or sister,
grandfather or grandmother, nephew or niece, and uncle or aunt. Death succession
and living handover share these localized labels; cousin remains gender-neutral.
This presentation does not change heir eligibility or ordering.

Settlement-lordship holders, founders, and saved nominees are retained references
for court compaction. NPC lordships use existing parent/child links, including
adoption, for deterministic hereditary succession; player lordships follow the
selected playable heir. No new characters or RNG draws are needed to repair a
lordship on restore. See [state and saves](state-and-saves.md).

## Judicial exile

Active exile supplies an NPC's authoritative residence before household or royal
provenance. The character remains alive and keeps family links, but does not
count as a managed household member during the ban. Existing injury traits and
death/succession implement physical sentences; no new medical model is added.
See [justice](justice.md).

At character creation, the selected county community supplies one coupled culture and
faith identity to the protagonist and the whole generated starting family: parents,
patronymic grandparents, siblings, and any preset spouse and children. Names and the
founding dynasty follow that culture. Character creation intentionally reads the county's
ordered bookmark community model and principal fallback defined in
[provinces.md](provinces.md), not its live saved population; later family identity
continues to live on ordinary character records, with no additional save field.

Children always keep their ordinary recorded father and mother. An adopted
child instead remains linked through the adopter's `childrenIds` without
inventing biological parents, including after succession and save restore.
Taking in a foundling records the adopter's personal station and bondage status,
as well as their dynasty, culture, and faith. A Freeholder's adopted child is
therefore a Freeholder. This corrects adoption's existing family-status behavior
and adds no capability or technology dependency.
`FB.childrenOf` reconciles both directions without mutating saved records; the
Kin child list and succession review consume that same projection, so a
surviving `fatherId` or `motherId` cannot leave a later parent-protagonist with
an empty family or demote their child to a distant-heir category.
Sibling presentation follows the current kin graph; the founder's legacy
`role:'sibling'` tags never relabel a later protagonist's aunts or uncles.
After a biological birth, `FB.applyCloseKinBirthRisk` classifies those parents through
the marriage kinship snapshot. Full siblings give the child a 20% risk roll;
half siblings give 10%, and close-kin parentage on either parent adds five
percentage points to a 35% ceiling. A hit uses seeded game RNG to add Frail,
add Sickly, or reduce starting health by one. The neutral
`closeKinParentage` record persists even when the roll misses so later
generations can calculate ancestry without inferring it from current family
views.

**Royal courts are eager for the living and compact for the dead.** Every reigning
realm's ruler, adult consort, and displayed heirs exist as full
`state.chars` records from world creation, so opening a realm shows a face and a
complete card instead of a stub line. A child ruler's same-age future-consort
reservation remains compact, unmaterialized, and unlinked until majority; the elective
Papacy has no dynastic household. If `COURT_EAGERNESS` is retuned from the default
`'court'` to `'ruler'`, opening the realm sheet materializes that same bounded consort
and heir set on demand through `FB.ensureRealmCourtForDisplay`; the lower startup policy
therefore changes timing rather than visible behavior. A court record is a *complete* record -
`sex`, `culture`, `religion`, `born`,
`station`, `health`, `traits`, `skills`, and a resolvable loadout - because a record
missing a field one of those readers consults produces a card or a face that disagrees
with the sheet printed beside it. `FB.makeCharacter` fills all of it; the court paths do
not bypass it.

FB.makeCharacter initializes health to 8 for every new character, including religious officeholders. Creation paths may then assign another value, such as newborn health or later injuries. The shared default matches compact-save inflation, so saving and restoring a newly created character does not introduce a health field that was absent in live state. This default consumes no additional RNG draws.

Portrait invalidation is narrower than the character record. One normalized descriptor
resolves the exact visual outputs: identity DNA, age, sex, culture palette (and the
culture it was borrowed from), faith group and faith, station, profession, the resolved
wardrobe id, three health classes, visible expression traits, permanent marks,
marked ailments, and frame-visible equipment. `FB.characterVisualKey` returns that
descriptor's key. Unrelated traits and exact health changes inside one visual class do
not evict a face; adding or curing a visible wound or sickness does. Bust keys include
only Head and Body — nothing hangs at the neck in the bust crop, so Neck items neither
paint nor invalidate compact faces — while figure keys include every displayed slot and
frozen snapshot identity.

Eagerness is also a throne invariant, not just a display choice. Accession materializes
the exact successor on the court's scoped stream before reading their ruler fields, and
the ensure pass advances a dead ruler root immediately. A retained corpse and a
previously compacted corpse therefore produce the same living successor on load or
realm revival; neither is reanimated and neither waits for the next mortality roll.

The living court population is bound by the map - roughly six people per realm,
regardless of how long a campaign has run. Everything past that number would be dead
accumulation, and the succession member already holds what the game needs about the
dead: a name, dates, and parent/child links. So when a court character dies,
`FB.courtRecordRetained` asks whether the player can still navigate to them - a kin tie,
a marriage or betrothal, held items, a household or retainer place, a role, a papal
office, an attention assignment, a journey under way to visit them, or a friend or
rival contact clock. If not, the record is deleted and the member entry becomes the
tombstone.

Original protector rulers referenced by a religious-campaign cause or response
receipt also remain retained. `FB.holyWarCauseReferencesCharacter` keeps those
strict saved principals valid through death and succession without recreating them
on restore; unrelated court characters retain the ordinary compaction rules.

**Cultivation opinion alone deliberately does not count**, and the distinction is
narrow: the *standing* a person earned lives in the realm-keyed store
`FB.syncRealmRulerStanding` mirrors and survives compaction without them, but an
*active* assignment on that exact person is a live reference the UI resolves back
through `state.chars` and does retain the record. The score is not a reason to keep a
sheet; a screen currently pointing at one is.

Two rules keep that safe. The member is marked dead **before** the record is removed, so
`FB.refreshRealmSuccession` can never mistake a compacted member for a living one whose
character merely went missing. And retention is read **before** `FB.killChar`, which
severs the very links the predicate consults - a spouse asked about afterwards reads as
a stranger. Compaction is forward-only: it lives in the death path and never runs
retroactively over a loaded save, where dead materialized royals the player once met are
already present.

Succession mutations refresh the affected house immediately. The ordinary Spring pass
therefore trusts an unchanged house's saved order rather than replaying its complete history;
its local legacy guard still closes a missing or already-dead materialized member. That repair
also derives an in-memory living-member frontier and the current consort. Annual court fill and
mortality walk this bounded frontier, so dead ancestral tombstones remain available to genealogy
without becoming yearly simulation work. A missing frontier pays for one full repair, as it does
when a save is loaded. When a refresh is required, one parent-to-children index expands every
dead branch in linear passes over the member table instead of rescanning the whole table at each
generation. The realm roll records which unrelated full court characters it handled, so the
following player-family mortality pass does not classify them a second time. Household membership
uses the shared reverse-spouse index to test the current children and grandchildren directly,
rather than scanning the complete world character table on every household read. Worker lists
likewise test manageable kin only within the already-derived sibling slice.

The accepted tradeoff: a never-inheriting royal child who died untouched has a name and
dates in the family tree, but no posthumous character sheet. Records are spent on what
the player can see and touch. See [realms.md](realms.md) for the court's structure and
the consort.

Named starts may attach an optional `portraitProfile` id to the character record.
`FBDATA.portraitProfiles` in `data/starts.js` supplies that identity's fixed facial
proportions, natural hair and eye colors, and baseline grooming. Osric uses long black
hair, a full beard, brown eyes, and a bare head while working as a Serf. The profile
stabilizes his face across the Quick Start preview and different world seeds without
adding RNG draws or changing stats. Saves retain the id; unknown ids fall back to ordinary
generation. Age, greying, wounds, expression, station clothing, and equipped items remain
live. Player `appearance` choices override the profile's grooming. Profile contents are
part of the portrait cache key so changing a profile cannot reuse stale artwork.
This is presentation only and requires no technology-impact ledger entry.

The current protagonist may replace the deterministic hairstyle and, once an adult man,
facial-hair family and family-specific style through **Visit Barber…** on the Equipment sheet.
The families are clean-shaven, stubble, moustache, beard, beard with moustache, goatee,
and sideburns; each exposes only styles that paint distinctly for that family. Moustaches
include natural, pencil, chevron, handlebar, walrus, and horseshoe designs. The
beard cuts use deliberately different coverage and terminal silhouettes (round, square,
spade, fork, or narrow goatee) so they remain legible at retained-portrait size. The
chinstrap is clipped to the head and follows the lower-cheek and jaw contour rather than
hanging outside the face. The
optional character record is `appearance: {hairStyle, beardKind?, beardCut?}`; it changes
style only, so identity, natural color, and age-related greying remain derived. Ordinary
cuts are elective for either sex, while baldness, recession, and tonsure remain generated
contextual results rather than picker choices. A minor's chosen hair persists after
majority, but facial hair remains generated until an adult man explicitly chooses it.
The semantic family/style picker resolves to one canonical `beardKind`/`beardCut` pair,
so it never offers Cartesian combinations that collapse to another visible choice. Invalid
or obsolete override values fall back to the corresponding deterministic result without
mutating the record. Preview descriptors may supply a temporary `appearance` and
suppress equipment or headwear; resolved style and suppression flags participate in the
visual key, so cached faces cannot cross appearance boundaries.

**A portrait is derived state and is never persisted.** The Court Illustration v2
renderer constructs a direct analytic scaffold of named face/body anchors and paints it
with raw Canvas 2D; it has no mesh vertices, faces, contour cache, external art, or game
RNG calls. Identity variations use separately salted hashes, so adding a wardrobe detail
does not reshuffle wounds or facial DNA.

Every bust and figure head faces straight forward and level: a per-identity turn or
lean made a row of portraits look in different directions and made the turned faces
read as wider. Sideburns grow from the temple under the hair, follow the face's own
edge in front of the ear and round off over the jaw corner, clipped to the head
silhouette, with a light outline so they read as hair rather than a cut-out shape.

The painter's detail follows the face's size in device pixels. Every bust shades its
cloth to the same key as the face (far shoulder in shadow, near shoulder lit, the head's
shadow on the chest, soft folds on fine renders), lays a contact shadow on the forehead
under any visible hair edge, tints the eye whites toward the skin with the upper lid's
shadow across the iris, and darkens the card's corners with a soft vignette. A render
whose face is at least 80 device pixels tall is rich: it adds a sheen band and crown-to-edge
strands on visible hair and parting lines with lit crests that set a beard in locks. The
jaw is held to at least .62 of the cheek width so lean faces do not taper into a long V.
Quick Start cards draw at a fixed 200x227 CSS-pixel backing so the browser only shrinks
them. Changing any of these changes portrait pixels, so the owner-run portrait parity
fixtures are recaptured after such a change.

Portraits choose nothing by culture, faith or bookmark id. Faces come from data: each culture's appearance profile (skin tone, fair and red hair chances, a hair tendency, headwear tendencies) is inherited through its parent cultures, and a culture with none in its lineage borrows the campaign era's default culture. Faith attire, inherited down the faith tree, supplies the tonsure, the pendant, the headwear a faith expects, garment substitutions and beard customs. Clothing comes from a wardrobe (data/wardrobes.js): the portrait subject's government form may name one through its costume, otherwise its era's costume applies. A wardrobe's ordered rules pick the garment and cloth color by career role and station band, the trim and fur colors, the headwear and the neck chain, testing named station queries, career roles, faith attire flags, culture and faith headwear tendencies and salted identity bytes. The garments themselves are named shapes in the portrait's garment library: tunic, robe, cote, court, royal, habit, cassock, gambeson, doublet, lateTunic, lateCivil, lateMilitary, lateMantle and lateVestment, with the mail, lamellar and plate shapes reserved for worn armor. Each shape declares its hem length, its identifying detail, drape folds, hem seam, waist cord, court cuffs and quilting, so a new garment is a registry entry rather than a new branch in the painter. The 867 and 1066 wardrobe and base appearance profiles reproduce the earlier tables exactly. Period grooming overrides do not alter their palettes. Validation (FB.validateWardrobeData) runs with bookmark activation. Period appearance (below) then resolves dated grooming profiles over the generated hair and beard and lets wardrobe dresses entries replace the era or government wardrobe's parts by culture, faith, year and court; it names no culture or faith in code either.

Natural hair generation keeps the selected red or fair color family for adults. The child ash-color correction runs after that selection, and the dark-family fallback applies only when neither the red nor fair chance succeeds.

Compact opaque busts use two state-local 8×8 atlases, each cell surrounded by a two-pixel gutter scaled with device pixel ratio. Targets up to 50×57 CSS pixels (the top bar, list rows, pickers) use the icon tier: 50×57 cells painted in the icon style, which crops in on the head, raises the ink weight and stroke floor, and swaps in simplified high-contrast eyes, heavier brows and a firm mouth line so features survive at 30 pixels. Larger targets up to 96×108 use the bust tier at the ordinary style. Resizing samples no neighboring portrait, so previously painted faces and later direct renders of the same character at the same size have identical pixels. Each tier holds 64 entries with LRU replacement. The bust atlas takes 2,867,200 bytes of raw pixel storage at device pixel ratio 1 and lives for the session; the icon atlas (843,264 bytes at ratio 1) is allocated on first use and freed whenever the derived portraits clear. `FB.portraitCacheStats` totals entries and allocated bytes across both tiers.
Persistent target canvases
carry a key-and-backing-size expando stamp, so an unchanged retained face does not even
acquire a context. `FB.paintFaces` paints one cold key synchronously, groups later
targets by key, and advances the bounded 128-key queue in animation frames with a
six-millisecond budget and at least one key per frame. State replacement or
portrait-affecting mod changes clear the atlas metadata, queue, and one-entry figure MRU.
`FB.paintPortrait` remains synchronous for direct callers. Court UI uses `FB.faceTag`
plus `FB.paintFaces`, and no view paints an unbounded list of court faces—the realm
sheet's court strip inherits the same six-member cap as `FB.realmFamily`.

**Bishops, Cardinals, and Popes are personal Catholic offices.** Both Catholic vocation
paths qualify for an appointed Bishopric, after which a qualified Bishop may petition
for appointment to the College. Cardinal sets station 4 and a 3.5 seasonal piety yield without granting a
county or secular tier. Bishops, Cardinals, and Popes cannot court or marry, but their existing
children and ordinary family links remain valid. Living Cardinals stay full characters
for travel, gifts, friendship, rivalry, and mortality; unrelated dead Cardinals compact
into the Papal archive while genealogy-critical family members remain as minimal dead
characters. See [papacy.md](papacy.md).

## Contextual serf livelihood

All tier-0 serf households retain profession `farmer`, focus `toil`, handler `toil`, and
shortcut family `farmer-work`. An active saved tenure changes only the displayed work
label and description: strips and demesne, fields and waterworks, household service,
pastoral herds, woodland and clearings, shore/boat transport, or neutral dependent
farming. `FB.focusLabel` and `FB.focusDescription` are the one read-only presentation
boundary. Tier 1+ farmers, non-Toil focuses, and missing, closed, or unknown tenure retain
generic focus text. No regional archetype changes wage, gain, health risk, skill growth,
eligibility, elapsed time, or RNG order. This capability has technology impact **none**
because it describes an existing household's baseline livelihood rather than a researched
option.

## Skills

**Skills grow on an uncapped diminishing-return curve.** Every skill gain (focus
training, event `skills` effects, education, coming of age) goes through
`FB.gainSkill` (model.js). Below `balance.skillSoftCap` (20) each point lands;
from 20 onward each must beat a `(softCap/current)^2` roll. At and beyond
`balance.skillMasteryThreshold` (40), that chance is further multiplied by
`(masteryThreshold/current)^skillMasteryPower` (power 8 by default). The resulting
per-attempt chances include 40→41 at 25%, 41→42 at 19.5%, 45→46 at 7.7%,
50→51 at 2.7%, and 60→61 at 0.43%. The roll uses only the raw trained skill,
so traits and equipped items do not make training harder. `FB.skillOf` has no
upper ceiling: every raw, trait, and equipped-item point retains its full effect.
Existing saves need no migration; stored values already remain valid, and bonuses
previously hidden by the old 40-point read ceiling become effective immediately.
Never write `c.skills[k]++` directly outside `FB.gainSkill`. Daily focus training
applies `balance.focusSkillGainRate` (0.75) to its authored seasonal chance before
this diminishing-return roll; event, education, and coming-of-age gains are
unaffected. Declarative mod focuses use that same rate and `FB.gainSkill` path. Their
daily rolls always consume the saved RNG stream in `dip`, `mar`, `ste`, `int`, `lea`
order, so authored object-key order cannot alter determinism.

The in-game Guide gives every skill a short conceptual purpose and names its major
current consumers without claiming to enumerate event scripts. Character skill labels
and full character sheets link to those entries. Learning explicitly covers national
research, education and tutoring, religious advancement, Papal systems, and
knowledge-oriented checks; these descriptions remain conceptual when the current
character cannot access one of those systems.

**Equipment bonuses belong to the wearer.** `FB.skillOf` adds skill effects from that
character's household loadout, not from every object the dynasty owns. Equipped health
protection likewise lowers that wearer's yearly mortality, including spouses and resident
children and grandchildren. Battle odds and seasonal gold/prestige/piety remain
head-of-household effects and count only the current protagonist's outfit. AI rulers,
strangers, independent siblings, and married-away descendants do not simulate
equipment; manageable resident unwed siblings share the family armory like household
members (see the manageable-kin rule below). See
[items.md](items.md).

**Children are players too.** When a minor heir succeeds (age < 16), the daily picker
fires only events tagged `childhood:true` (the childhood section of events_common.js plus
age-neutral events like sickness and plague) until they come of age.
Their Daily Focus catalogue contains only Study and Play. Role-appropriate adult deeds
remain visible in their ordinary groups but are disabled with an exact age-16 explanation,
so succession does not make the family's established options disappear. Existing
age-neutral management and resolution deeds retain their authored availability.

A player ruler under 16 cannot start a war or levy an extra tax, whatever their realm's
government and even while a steward governs for them. `FB.minorRulerRestriction` gives the
reason. It closes Declare war, Declare independence, a baron's county challenge, Squeeze the
taxes, Demand extraordinary taxes and every extraordinary levy, both in the deeds and in the
calls that carry them out. Ordinary taxes still come in, and a child still defends, continues
and ends wars. AI rulers are not affected. Technology impact: none, since the limit is the
ruler's age.

**Starting families are authored presets, not an editor.** The character screen offers
`FBDATA.familyPresets` (`data/starts.js`): `standard` (sixteen, unmarried, parents and
siblings — the historical start), `established` (thirty, spouse and young children),
and `elder` (forty-eight, spouse and grown children). Ages and family shapes are
fixed fields on each preset; the player picks a preset, never an age or a headcount.
Every preset keeps the protagonist an adult — the childhood regime above is a
succession mode, not a start — and every preset leaves a plausible heir behind
(`elder` guarantees an adult one). A preset's spouse and children are generated on
the shared seeded stream in a fixed order after the kin every start shares, so the
choice is deterministic under the start code, which carries it as an optional
seventh part (see [seeds.md](seeds.md)); the parents' usual 20–40/20–34 year
seniority still applies, so an elder start can have quite elderly living parents.
Each preset discloses its difficulty right on its card.

Mods may add another adult unmarried shape or an age/spouse/child-range shape, but the
constructor still creates every person and link. Presets cannot inject character objects.
The `standard` id remains the historical age-from-balance, unmarried, no-extra-draw start.

**Unmarried grandchildren share the managed household.** `FB.playerDescendantKind`
is the common relationship test for a current protagonist's children and grandchildren.
Every living unmarried grandchild derives resident status from family links, needs no save
migration, and receives the same age-gated education, work, equipment, health, upkeep, and
marriage management as a child. Marriage ends that residence even when the grandchild's
parents remain elsewhere.

**Focus and instruction are separate choices.** A child aged 6–15 chooses the skill being
studied, then learns at home, from a named household/neighbour tutor, at a religious charity
school, at a town merchant's school, at the Noble Academy, or from a personal learned master.
Named tutors use their actual focused skill. The lord fosters only gentle children — the
instruction picker offers him only at `FB.playerStation(state) >= 2` (gentry and up); a
serf's child is never sent to his hall. Merchant schools require local development 2 and do
not teach martial. The Noble Academy instead requires household tier 2 (gentry) and the
effective sovereign's Scholarly Networks technology, has no development gate, and teaches
all five education focuses. Personal masters remain generated characters, so their focused
skill can exceed the academy's fixed chance; they can also pass on traits or die.
Named tutor choices use the shared person-assignment card to show the projected learning,
fee, occupation, Standing, existing students, and which current instruction will be replaced.

**Household education policy fills empty choices, never revises them.** Household Plan
stores an optional default focus plus an independent “best instruction” mode and
non-negative seasonal fee cap. When enabled, it applies immediately after saving
and before every seasonal school settlement. That catches current empty slots and
descendants who first become eligible at age six. Existing focuses and arrangements from
older saves are treated as manual choices; later manual choices, including No directed
study and explicit home instruction, are overrides. A policy edit affects only future
empty slots. The per-child Follow household policy actions clear and reconsider only the
chosen dimension, preserving the other dimension, `lessonBoost`, and `schoolTerms`.
The seasonal formative-story ledger and each student’s story history are preserved too.
Placing a student in the `educationCharacter` protection scope omits that person from policy
details and applications, including seasonal refill, while leaving every manual focus and
instruction control available. Choosing **Follow household policy** is an explicit opt-in:
it removes that whole-person protection and reapplies only the selected dimension.

Instruction selection is deterministic and uses the same discovery rules as the manual
picker: eligible schools in data order, already-known eligible tutors in relationship
order, then home instruction. It maximizes the final projected yearly chance, then prefers
the lower seasonal fee and finally the existing option order. The fee cap is tested
separately for each child only when selecting an arrangement; it neither reserves coin
nor cancels schooling whose later live fee exceeds the cap. Generated personal masters
remain a deliberate manual hire and never enter the automatic pool. If no focus exists,
instruction waits and reports that once. A lost manual tutor leaves a manual empty choice;
a lost policy-selected tutor may be replaced from the currently eligible deterministic
pool at the next policy pass.

**Paid schooling is seasonal.** Charity schools, merchant schools, the Noble Academy, and
personal masters charge the exact training-cost-modified `FBDATA.schooling` fee at every
90-day boundary. An unaffordable fee pauses that term without cancelling the arrangement;
the household retries next season. Each completed term saves one quarter of the difference
between home instruction and the arrangement's full-year chance in `c.edu.lessonBoost`.
Every successfully completed directed term also increments its focus in
`c.edu.storyTerms`; institutional terms separately increment the matching id in
`c.edu.schoolTerms`. Missed fees and invalid tutors add no term, and changing schools
preserves every earlier entry. The New Year pass consumes and clears these term ledgers,
so changing teachers just before winter cannot buy a full year's result
or erase a dangerous term already attended. Old saves with a generated hired tutor lazily
identify it as the recurring personal-master arrangement.

**Tuition order.** Household Plan reviews current students, their named school or tutor,
each training-cost-modified seasonal fee and the household’s current cash. The household
can give one eligible student with an existing paid arrangement first consideration at the
next seasonal education settlement, or use customary order. The choice spends and reserves
no coin. At settlement the chosen fee is attempted first, then every other student is
considered in the usual order. An unaffordable fee pauses the chosen term and the remaining
students can still attend when their own fees can be paid. Ordinary instruction, missed-fee
notices, retries, accumulated credit and apprenticeships keep their existing rules.

The saved choice binds one student and their current paid arrangement to the current
household head and the next settlement. It expires at that settlement even if everyone
can pay or the chosen fee is missed. Coming of age, death, leaving the managed household,
being away on a household journey, or losing or changing the paid arrangement voids the
choice. Fees at settlement use current terms. Saves without a choice use customary order.
The technology impact is **none** for deciding the payment order. Schools and paid tutors
retain their own technology requirements.

**Academy opportunity has a cost beyond coin.** Each completed Noble Academy term adds
0.5% extra mortality at the next New Year, up to 2% after four terms. This roll happens
before directed learning and coming-of-age rewards. A dependent student's death uses the
ordinary character cleanup; a minor protagonist's death ends yearly processing and records
an academy-specific legend. Eligible resident children and grandchildren with completed
directed terms each reserve one annual education decision. A student’s focus is selected in
proportion to their own completed terms. A general formative story has first claim through a
per-student roll of `min(0.80, total terms × 0.15)`; if that roll misses, the student’s
surviving academy terms may substitute an Academy story with probability
`min(1, total terms / 4)`. If both rolls miss, the general formative story remains the
fallback, so siblings never compete for a single household slot. Reserved stories are spaced
evenly through the following 360-day year and at most one is released per day, avoiding a
stack of sibling decisions at New Year. Each student keeps `c.edu.storiesSeen` and
`c.edu.lastStory`; unseen eligible stories are preferred, then the pool recycles without an
immediate repeat. A queued story expires if its student dies or the protagonist changes. Patron
introductions create or warm a life-local noble Network contact for the current protagonist,
not a permanent relationship owned by the student.

Each built-in formative story presents three responses. The first two are 65% attempts that
pair a skill gain and shaping trait on success with a one-point skill loss on failure. The
third is a quieter 35% attempt: success grants only one fitting skill point, while failure
changes neither skills nor traits. This offers a lower-upside, no-penalty alternative without
making the child's progress certain.

**Childhood pacing.** A child's total skill income (Study focus, education tick,
childhood events) is tuned to land only modestly above an adult's (~5/yr vs ~3–4/yr):
Study starts from a 0.5 seasonal chance before the shared 0.75 focus-training
multiplier — below the best adult focus's 0.7 base chance — and childhood lesson
events carry 6–8-season cooldowns so the same lesson can't recur constantly.
Formative education decisions have technology impact **none**. Guiding a child through a
lesson is baseline household activity; the optional schools and personal masters that supplied
the completed terms retain their existing technology gates.

Home instruction has an 18% yearly directed-learning chance, charity school 35%, merchant
school 60%, Noble Academy 75%, and a named tutor or personal master `30% + 4%` per point of
focused tutor skill, capped at 90%. National technology and the family Letters holding add
their existing education bonuses. Keep new childhood content inside that envelope.

**Arms training is male; command is not.** No formal arms training for girls in the
867+ world: the martial *training* foci (`militia`, `drill`, `stand_guard`,
`train_arms`) are hidden from female characters, girls' Play trains diplomacy instead
of martial, and the Man-at-Arms chargen scenario is male-only (`sex:'m'` — the sex
radio is pinned on the chargen screen and conflicting start codes are rejected). The
historical nuance kept: noblewomen commanded castle *defense* as chatelaines —
organizers and commanders, not drilled soldiers — so female rulers keep the war
leadership deeds (`lead_host`, `muster_host`, `hire_mercs`, `declare_war`), and the
replacement foci train what girls were actually schooled in: `keep_house`
(household management, stewardship/diplomacy) and `courtly_graces` (hawking, letters,
patronage — Standing with the liege and prestige). Old saves self-heal: `FB.validateFocus` drops
a now-hidden martial focus and `FB.defaultFocus` re-maps it. The one road left for a woman who
means to actually *fight* is the *Sweet Polly Oliver* event chain (events_peasant.js) — cutting
her hair and following the war levy in disguise, which trains martial across about a year; see
[events.md](events.md).

**Traits describe four different layers of a life.** Every core entry in
`FBDATA.traits` declares `class:'disposition'|'formation'|'reputation'|'condition'`.
Disposition is persistent character (including the opposing personality pairs);
formation is education, service, or learned practice; reputation is what courts and
communities believe; condition is a lasting physical circumstance. Inheritance remains
orthogonal and uses the existing `inherit` probability. Event-earned entries declare
`noRandom:true` and `inherit:0`; mods without `class` remain generation-compatible and
display under Other. There is no trait cap.

Root skill, health, fertility, and general-Standing fields retain their existing
`FB.traitAgg` behavior. System-specific numeric effects live under named groups and are
read with `FB.traitBonus(character, group, key)`. The first consumers are assembly
votes/Popular support, travel leg time/road incidents, direct levy, direct rent, and
family Standing. Trait surfaces describe exceptional-courtship modifiers as quiet
character tendencies such as private affection, dynastic duty, sanctioned custom, and
discretion; exact kinship and probabilities remain in the dedicated courtship review
instead of being foregrounded on otherwise general personality traits. `player.traitProgress`
holds current-protagonist acquisition counters, is repaired additively in old version-3
saves, and clears on succession. Definitions
with `earn:{threshold:n}` are awarded by `FB.noteTraitProgress`; the resulting Chronicle
notice stores a locale-neutral trait data reference. Event-driven removal resets the
counter only when the earned trait was actually present, so a pre-award failure cannot
erase earlier progress.

The first progress traits are Moot-Speaker (three won estates votes), Roadwise (three
distinct completed non-targeted journeys), Muster-Bred (six war-service points),
Rent-Shrewd (three profitable Rent Days or extraordinary tax collections), and
Hearth-Steady (three supportive marriage/child outcomes). Hearth-Steady adds 25% to
positive event Standing only when the target is a spouse or blood relative. It adds to
the existing root trait-Standing multiplier before the one final rounding; losses and
unrelated characters do not use it.

The first-life onboarding warns once per browser profile that low health greatly
increases the chance of dying, with an adult-only pointer to Rest and mend. This
coachmark appears at startup. It uses existing tip acknowledgement and opt-outs; later
health losses do not repeat it. Mortality and recovery mechanics are unchanged.

**Wounds & sickness have names.** Beneath the 0–10 health number, the player carries
`c.ails` — a short list (≤3) of ailment ids into `FBDATA.ailments` (data/traits.js).
Hard blows (`fx.health` ≤ −2) add a random wound, severity 2 at −4 or worse;
`setFlag:'ill'` adds a random sickness; an explicit `fx.ailment` names one precisely.
Ailments are flavor, portrait marks, and a chip list on the character sheet — the
mechanics stay with health and the `ill` flag exactly as before (low health and
illness still drive mortality in `yearlyLife`). Wounds heal one per year once health
is back at 7+ and the character is not ill; sicknesses clear only with
`clearFlag:'ill'` (the recovery event). Portraits read `c.ails`/`c.health` directly
(`opts.ill` covers pre-ailment saves), so marks come and go with the condition;
`scarred` and `one_eyed` trait marks are drawn for every character, NPCs included.
Ailments remain the transient physical layer and are neither traits nor condition-class
entries. A wound may leave a permanent condition such as Scarred, One-Eyed, or Maimed,
but ailment caps, healing, sickness flags, and mortality behavior are unchanged.

**A rich table protects the young.** Each station above serf trims the yearly
mortality of the household's resident children and grandchildren (and of a child
protagonist) by `balance.richChildMortalityBonus` (7%), and each station gives a
`balance.richChildHealthChance` (10%) yearly chance that a resident descendant
under 16 gains a point of health, up to 8 — so the young descendants of rulers
and rich merchants die a little less often and grow a little hardier than a serf's.
Paid care in the `child_fever` event follows the schooling ladder: the wise
woman (3 gold, 60%), a physician (10, 75%), a renowned physician (30, 90%),
beside free prayer (55%).

**Local mortality conditions follow residence.** The `plague_here` flag describes
pestilence in the protagonist's permanent home county. Its extra yearly mortality
applies to another character only when `FB.characterResidence` places that person in
the same county. Genuinely remote relatives and retained foreign courtiers therefore
keep their ordinary mortality curve, while wider kin whose records resolve to the home
county remain exposed. Residence is derived from existing character and world state, so
older saves require no migration.

**Standing earns its keep.** Every eligible counterpart has one player-facing Standing
toward the current protagonist (−100…100). Ordinary characters retain the compatibility
field `character.opinion`; new code reads and writes it through
`FB.standingOf(state, {kind:'character',id})` and `FB.adjustStanding`. It gates deeds and
events (courtship, petitions, `roleOpinionAbove/Below` compatibility triggers), and
its starting point includes the counterpart's directional faith baseline
(`same` +15, in-fold +10, schismatic +5, foreign −10, hostile −25). The saved
`faithStandingBase` marker lets a changed faith relation rebase that prior without
discarding Standing earned from personal history. Three multipliers make it felt
everywhere: the dead `traitAgg(me).opinion` aggregate now
scales positive opinion effects in `FB.applyEffects` (likeable traits warm folk faster),
and the `scheme_rival` deed and the `plot` named chance (for plots with a personal victim)
add the target's `opinion/500` to success — a trusting victim is easier to undo.

**Recurring local event characters are ordinary people, not a village roster.**
Serf manor stories bind exact living character ids for the current lord, steward,
priest, witness, neighbor, friend, or rival and continue to use typed Standing,
cultivation, friendship, and rivalry for every personal consequence. Fresh serf
starts materialize the bounded local lord and steward before customary
tenure snapshots its authority, so Rank & Realm can name and link the relevant
people from the first playable frame. Deterministic
selection reuses an eligible local friend, rival, cultivated contact, or witness
before materializing the one bounded `state.roles.notable` fallback. That notable is
an adult local peer (station 0 for a serf household and never above station 1 later),
persists under the ordinary residence and death rules, and appears in Network as a
Neighbor only after being created. Neighbor and witness selectors require Lowborn
or Freeholder station and exclude all reigning rulers, including foreign rulers.
A neighbor selector excludes kin and authority
roles; a witness selector may additionally reuse an eligible resident manageable
relative. Events never generate a friend or rival, and changing an office does not
silently substitute a new holder for an already bound participant.

**Ranked access is a chain of introductions, not a hard prohibition.** A household can
normally approach its own station or one station above it. A cultivated contact at Warm
Standing (the shared +40 relationship threshold) opens the next exact station, so a serf
normally reaches a station-3 lord through a station-1 priest or freeholder and then a
station-2 lord's steward or gentle notable. The home cast therefore includes a local
`steward` at station 2 between priest and lord. Each station beyond ordinary reach halves
positive cultivation and gift effects and doubles cash-gift and bought-access costs by
default (`rankAccessInfluenceMult`, `rankAccessCashCostMult`). A spouse, kinsperson,
household member, named friend or rival, warm direct contact, and royal compact is already
a personal relationship and needs no intermediary chain.

A serf cultivating a reigning landed ruler retains the class-distance Standing and cash-cost multipliers even after becoming a warm contact or named friend. Personal familiarity still grants access, but does not accelerate daily cultivation or cheapen gifts. Ordinary warm contacts retain their existing access behavior. Serf-to-ruler friendship requires serfRulerFriendshipThreshold (+80 by default) rather than the ordinary +40 threshold. Manual naming, friendship stories, candidate selection and progress previews share this gate; existing named friendships remain intact. This is relationship balance with no technology dependency.

This models the institutional routes visible in surviving records rather than pretending
that medieval ranks never spoke. English manorial courts were presided over by a lord's
steward, with the bailiff summoning tenants and reporting business ([University of
Nottingham](https://www.nottingham.ac.uk/manuscriptsandspecialcollections/learning/laxton/theme2/manorialcourt.aspx));
petitioners seeking royal mercy commonly depended on patrons or intercessors with court
influence ([Cambridge, *Royal Pardon*](https://www.cambridge.org/core/books/royal-pardon-access-to-mercy-in-fourteenthcentury-england/intercessor/BEB12EB4D22B91BE9B10E9614294EFB3)).
Formal offices, event audiences, clergy advocacy, guild petitions, homage, and recorded
service already embody such an institutional route, so their authored Standing effects
do not pass through the manual-interaction penalty a second time. An existing attention
assignment remains a valid introduction for old saves. Personal wartime participation or
the local lord's explicit favor grants an extraordinary audience with that local lord,
though the class-distance influence penalty remains.

`player.socialAttention` is not another relationship meter: it names the one character
whose existing Standing gains `balance.socialAttentionDailyOpinion` (+0.2 by default),
scaled by ranked access, each ordinary player day. Assignment and withdrawal cost no day,
and Diplomacy does not change that rate. Courtship previews and daily gains share this
calculation; see [marriage.md](marriage.md) for the eligibility boundaries.
`FB.characterResidence(state, character)` is the
authoritative
county for social presence: managed household members and retainers live at the
household home, foreign notables in their saved roster county, royal children and
materialized reigning rulers at their realm’s current capital, and explicitly relocated
contacts at their recorded home. A reigning ruler’s capital residence takes precedence
over marriage to the player. A caller that has just looked up which realm the person rules
may pass that answer, `null` for none, as a third argument, so the lookup is not repeated.
`FB.socialAttentionPresence` reports `active`, `remote`, or
`on-road`.
Attention advances only when active, pauses on outbound/return roads or in another
county, and continues alongside work, study, war, destination residence, and deeds
that consume a day. Observe mode never advances it.

**Explicit gifts are recipient-bound.** Every living non-player character sheet offers one
gift picker once ranked access exists. Cash begins at 5 gold for
`balance.socialCashGiftOpinion` Standing (+4 by default); an unequipped, unpledged armory
object begins at the quality-tier value from `balance.socialItemGiftOpinion` (+4/+8/+12).
Ranked access raises the cash requirement and reduces both cash and item Standing effects
at the same per-station rates described above. Cash and items share the character-id clock
in
`player.socialGiftTurns`, so the same person may receive only one explicit gift every
`balance.socialGiftCooldownDays` (90 by default), and every accepted gift spends one day.
Spouses, dependent children, retainers, and other managed household members may receive
cash, but not an armory object: their equipment remains family property managed through the
shared loadouts. A materialized reigning ruler is never an ordinary recipient: both their
realm and full-character sheets use ruler rank pricing, ruler-generation cooldowns, and
Standing rules. These are ordinary-character gifts; realm rulers use the realm gift
rules in [realms.md](realms.md), but both sheets resolve the same score.

Character gifts remain immediate when the recipient’s residence belongs to the same
sovereign realm as the player’s permanent home. Otherwise the paid cash or exact armory
object enters `player.giftDeliveries` and travels home-to-residence. Standing and the
recipient cooldown begin only on arrival. Death, succession to a crown, or a change of
residence makes the courier complete the outbound road and return the gift to the
household’s then-current permanent home without starting a cooldown.

**Rivalries grow out of contact.** The rival seat remains `state.roles.rival`, so old saves,
events, and mods keep one canonical personal enemy. The player may deliberately name any
non-family character at Standing ≤ −40. An NPC may claim the seat only if that exact,
already-existing character has a life-local entry in `player.rivalContacts`, written by an
explicit hostile interaction (`FB.noteRivalContact` / event effect `rivalContact`), and is
also at Standing ≤ `balance.rivalOpinionThreshold`. Merely losing Standing is not enough, and
`{rival}` text or an `opinion` effect can never lazily invent a rival. Contacts expire after
`balance.rivalContactMaxAge`; wrathful, proud, cruel, and ambitious characters are readier
to declare, while patient, humble, kind, and content characters are slower.

An active feud has life-local `player.rivalry` metadata with heat 0–100. Heat, not Standing,
gates escalation: Standing measures willingness to make peace, while heat measures whether
the quarrel is cooling, simmering, open, or a blood feud. Hostile deeds and event choices
raise it; restraint and common cause lower it; a long quiet reduces it toward 5. The
character sheet offers mediated settlement instead of unilateral deletion. `FB.endRivalry`
clears the seat, rival plot, and rival-specific downfall flags, then protects the peace for
`balance.rivalPeaceDays`. On succession contacts reset and an active enemy produces the
queued `rival_legacy` choice: bury the dead ruler's quarrel, seek peace, or inherit it.
Old saves with a rival lazily receive `balance.rivalHeatOldSave`.

Related: [marriage.md](marriage.md) for spouses and child matches,
[events.md](events.md) for the event picker.

**A character's house and personal byname are separate.** `c.dyn` is the stable
house identity used by descendants and political systems; optional `c.byname` is
the character-specific surname rendered by `FB.fullName`. Patronymic cultures
derive that byname from the recorded father, using the culture's son or daughter
form. New patronymic starts therefore generate and link the paternal generations
needed to name the protagonist, father, and siblings consistently instead of
copying one founder label onto every generation. Restore deterministically fills
missing bynames only where a recorded father makes the relationship unambiguous;
non-patronymic house naming is unchanged. `FB.fullName` leaves the surname out when
the given name already is it or ends in it: a court without a recorded house takes its
founder's name as `c.dyn`, so Julius Nepos of that house is shown as Julius Nepos.

**A house named after a place reads as a house.** A generated house label such as
“of London” is a surname, so it cannot follow the words “House” or “the” directly.
`FB.housePlace(dyn)` returns the place of such a label, otherwise an empty string, and
the sentences that name the house (the opening Chronicle entry, the Chronicle heading and
viewer, the end of the line, the shared saga text and the rename entry) then use a
separate whole sentence with “the House of {place}”. The stored label is unchanged.

**The player can rename the house.** The Self tab's Dynasty panel offers
*Rename house*, which runs `FB.renameHouse(state, name)`. A shared `c.dyn`
label alone does not establish membership: unrelated local households can all
be named “of Caen,” for example. Renaming rewrites the protagonist and recorded
blood or adopted relatives from `FB.familyTreeMembers` whose `c.dyn` matches
the old name, including deceased ancestors and distant collateral branches.
The existing first-generation sibling fallback also covers older saves without
parent records. Relatives of another house and unrelated namesakes keep their
names. Renaming additionally rewrites
`state.realms.player.name` when it still equals the derived `'Realm of ' + dyn`
form and `state.realms.player.dynasty` when it matches. Validation
(`FB.validateHouseName`) trims, then requires 2–20 characters of letters,
spaces, hyphens, and apostrophes; digits, symbols, and emoji are rejected and
renaming to the current name is a no-op refusal. Personal names and bynames are
untouched — a patronym still shadows the dyn in `FB.fullName` while the renamed
house remains the identity underneath. Two consequences are accepted as
realistic: heraldry seeds from the dyn string, so a rename redraws the coat of
arms, and chronicle/legend entries already written keep the old name — history
is not rewritten. No new house record or save migration is required.

## Careers, training, and work

**Careers belong to characters.** Every managed household member lazily receives
`c.career = {profession,rank,experience,startedYear,guildRank,guildStanding,chosen}` through
`FB.careerOf` (`js/economy.js`). `player.profession` remains a compatibility mirror for
existing events, portraits, titles, and mods; succession mirrors the heir's own career
instead of inheriting the dead parent's occupation. That mirror now remains the head's
actual career at every station: acquiring a landed title does not silently replace a
merchant, craft, clerical, or military occupation with `noble`.

Career roles. Every career declares a role that says what kind of work it is: clergy, cloister, labor, craft, trading, arms, noble, learned or civic. The core careers map one to one except the learned role: Farming is labor, Craft is craft, Trade is trading, Civic Service is civic, Administration, Medicine and Scholarship are learned, Soldiering is arms, Letters and Faith is cloister, Clerical Service is clergy and Estate service is noble. A career may list secondary roles in roles; no core career does. Engine rules ask for the role (FB.careerHasRole, FB.professionHasRole) instead of a career id, so a new career with an existing role receives that role's work focuses, default focus, finance offers, guild election and monopoly rules, trade venture and investment terms, vows and marriage limits, skill-check bonuses, family-agency plans, portrait dress, title words and music. Events, deed eligibility and household holdings gate on roles with careerRoles. The first career declared with a role is that role's default: a character without a career record, an enslaved household, a restored levy and generated local folk take the default labor career, gentle dependents the default noble career, and generated cardinals, abbesses and monastic exiles the default cloister or clergy career.

A few rules still name one career on purpose. Each learned career has its own focus (keep records, practice physic, scholarly work); only Medicine protects household health; Administration joins craft and trade on the local council; the Bailiff save migration applies to Administration; and the 476 civic and church choices enter Civic Service and Clerical Service. Data that names a career for work (enterprises, work outfits, retainer offices, vocational focus multipliers and tournament jobs) accepts any career with the named career's role, except that work naming a learned career accepts only that career. Start scenarios, faith-route professions, guild election scopes and the professions lists that name learned careers stay exact. Technology impact: none; roles are an internal data refactor that changes no gameplay eligibility for the shipped careers.

Learned careers may add `specialization`, `examLastTurn`, and `authoredWorkRef` to that
record. Changing professions archives the complete active record in
`c.careerHistory[profession]`. Returning to that calling restores its vocational
rank, experience, specialization, exam cooldown, authored work, guild rank, Guild
Standing, and original start year without a second entry fee. A restored adult
apprentice in an ordinary trade resumes as a journeyman so a childhood apprenticeship
cannot reappear as an adult-only dead end. A learned trainee remains a trainee until
they pass the license examination. Inactive
records do not progress or decay. Old saves begin with an empty history and
archive their first active calling when it is changed. Old master administrators are
normalized to Bailiffs, preserving their attained rank while making the new branch
explicit.

**Learned careers advance through examinations, not age.** Administration, Medicine,
and Scholarship begin as trainee callings. After two vocational years a still-illiterate
trainee gains Lettered; ordinary education and religious routes can supply it earlier.
The license examination requires Lettered, minimum age, vocational years, personal
skills, a fee, and the career's national prerequisite. Passing creates a Clerk,
Practitioner, or Scholar. After eight vocational years, each licensed practitioner may
attempt one of two permanent master specialties: Notary or Bailiff, Physician or
Apothecary, and Author or Astronomer. Each specialty has its own skill and technology
requirements. No sex or faith restriction is applied.

An examination spends one day whether it passes or fails. Its chance is 55%, plus 4%
per Learning point above the requirement and 2% per other required-skill point above
the requirement, capped at 90%. Failure sets a 360-day cooldown; fees use the national
training-cost modifier. Licenses grant 5 prestige and specialties grant 15. These values
live in `FBDATA.balance`, while the requirements and branches live in each career
definition.

The three paths have distinct bounded payoffs. Keep records earns
`2 + Stewardship/4 + Learning/8` gold per season; Notaries add 1 gold and Bailiffs add
2 Standing with the relevant lord. Practice physic earns `1 + Learning/3` gold;
Apothecaries add 2 gold. Scholarly work earns `.5 + Learning/10` gold and
`1 + min(2, Learning/10)` national research; Authors add 2 gold and 1 prestige while
Astronomers add 1 research. A newly qualified Author also creates one repeatable
quality-rolled family treatise and retains its exact item reference in career state.
Resident active medical practitioners reduce yearly household mortality by 0.2%,
Physicians by 0.6%, and Apothecaries by 0.3%; only the single best locally present
provider applies.

**Craft and Trade guild paths are deliberate permanent specialties.** A working
Craft guildmaster may become a Smith, Weaver, or Cooper; a Trade guildmaster may
become a Broker, Caravan Factor, or Maritime Factor. Each path requires its configured
guild rank, Guild Standing, skills, inherited career technology, and induction fee.
Smith and Broker are the baseline routes beyond the Craft and Trade careers' own
technology gates. Weaver requires Horizontal Loom, Cooper requires Cooperage, Caravan
Factor requires Trade Houses, and Maritime Factor requires culturally neutral Coastal
Piloting rather than a particular ship type. The core numeric gates remain Guildmaster,
35 Guild Standing, Stewardship 9, and a 20-gold fee.
`career.specialization` is the one saved title field for both examinations and guild
paths, so it restores with that profession's career-history snapshot and is shown
wherever the character's vocation is named. The bonuses remain definitions on the
live path: Craft and Trade work focuses receive `fx.focusGold`; matching tagged
enterprises receive `fx.enterprise`; and a path may add `fx.tradeVenture` to the
formation-time venture preview. No enterprise copies a specialty bonus into its saved
instance. The picker derives both its complete requirements and unmet reasons from the
live definitions; it does not restate the core numbers as UI authority.

At tier 3+, that career is biography rather than daily employment. The player cannot
change occupation, seek guild advancement, earn ordinary career experience, or staff
an enterprise personally. Existing rank, guild standing, and history remain available
to flavor and return if the character becomes landless gentry again. Spouses, dependent
children and grandchildren, and retainers continue their normal work and enterprise
progression. Landed monks and priests keep gaining the vocational years required for
religious-office advancement, and office-derived seasonal piety remains active, but their
hands-on scriptorium and parish work stops.

**The working careers carry sustained life-path stories.** `data/events_lifepaths.js`
extends the existing careers instead of adding parallel professions; every path keeps
its entry route, recurring work decisions, advancement, personal risk, and at least one
durable accomplishment, and none of them passes the `professions` or `career` gates at
landed tiers. Soldiers in a realm at war draw command assignments (a scouting party, the
rearguard) resolved through the ordinary `battle` chance, with war service feeding the
existing muster-bred progress and failure costing blood; in peacetime they drill the
levy or spend the season at home. Practicing physicians face county outbreaks and the
lord's sickroom, and a master Physician completes the family **Book of Remedies** once
per life as an ordinary `giveItem` heirloom. Scholars dispute in public; Astronomers
choose between observation and paid horoscopes and bind the **Star Tables** once per
life; Authors accept patron commissions whose success grants another randomized family
treatise through the same item path as the qualification reward. The deliberate
tier-crossing exceptions are the temporary ones the player explicitly accepts: the
existing gentry field command, the mercenary contract, and the expedition (see
[travel.md](travel.md)).

**Guild standing is separate from career rank.** Guild careers display their standing as
Guild member → Master → Guild officer → Guildmaster. The saved `guildRank` ids remain
`member`, `master`, `officer`, and `guildmaster`; reaching Master also promotes the
character's vocational `rank` from journeyman to master.

An active adult guild career with a chosen, working vocation renews
`balance.guildStandingYearlyGain` Standing each vocational year, capped by
`balance.guildStandingMax` (5 and 100 by default). Apprentices, unassigned
characters, inactive archived callings, and landed protagonists do not gain it;
there is no passive decay. The Work and guild detail surfaces state the annual
source, cap, and commission threshold so spending Standing cannot create a
permanent unexplained lockout.

Trade leadership treats literacy as professional infrastructure. Promotion from master
merchant to Guild officer requires Lettered and Learning 6 in addition to the existing
Stewardship, prestige, years, and Guild Standing gates; Guildmaster requires Lettered and
Learning 8. Existing officers and guildmasters are grandfathered. Craft guild gates are
unchanged.

Guildmaster is also the personal qualification for the **Petition for a guild monopoly**
deed. The deed reads the protagonist's preserved character career, including at tier 3+,
and is limited to core Craft and Trade professions. It requires 60 guild standing,
Guild Charters in the effective sovereign nation, 40 Standing with the grantor, and an empty
incoming slot. Low-station guildmasters petition their local lord with baron terms;
landed vassals petition their direct liege with that realm's title-tier terms. An
independent landed ruler has no superior to petition.

**Friendship requires an intentional relationship.** Assigning personal attention records
an eligible living, non-family character in player.friendContacts. At the applicable threshold (normally relationshipOpinionThreshold, +40; serf-to-ruler friendship uses +80), the character sheet offers
**Call friend**; accepting installs that exact character in the compatibility role
state.roles.friend and frees the attention assignment. Cultivated contacts meeting their applicable friendship threshold remain nameable even when attention has moved elsewhere. A friendship story can formalize
only the currently assigned, eligible person at the same threshold: `FB.getRole` never
generates a stranger merely because event text contains `{friend}`. Naming a replacement
is explicit and clears sworn-friend state. Friendship, its cultivated contacts, and
personal attention clear on succession or permanent relocation; none is inherited by the
next head. `balance.friendOpinionThreshold` is a deprecated fallback for older mods whose
data does not define the shared relationship threshold.

A remote assignment remains saved but paused. Its character sheet offers a
repeatable targeted journey whose confirmation assigns attention and spends the
road cost atomically. The quoted visit keeps the traveler at least 90 days;
Standing starts changing on arrival, stops during the return, and resumes on a later visit.
Naming a qualified friend and marriage proposals remain deliverable at distance. Gifts
may instead require the saved courier journey described above.

### Serving another household

Adults at Serf, Freeholder and Gentry station may **Offer household service** to
the actual ruler of their home county. **Review household service** then manages
one personal appointment, separate from career, station, family freedom and the
player's own retainers. No AI-wide household roster or daily character scan is
created. The existing local steward is the named household contact. The head or a
principal of a mobile following, a known person of a court chosen at the start, or a
holder of a church office (a see, an abbey, a papal office or the rule of a church
state) is not offered new service, but can still manage or leave an appointment made
earlier.

The four paths are estate assistant → storekeeper → reeve/estate overseer →
steward; tally assistant → clerk → tutor; carrier → purchasing agent → factor;
and watch → guardsman → sergeant → captain. Guard appointments follow the game's
existing male military eligibility. `FBDATA.householdServiceRoles` owns wages,
training, predecessor experience, skills, literacy and Standing requirements.
Promotions are explicitly accepted. Previously held roles retain experience for
this life; completed work never automatically changes the role.

Appointments also consider role-specific character fit through each role's
`traitFit` map. Matching trait weights sum to a bonus or penalty capped at ±2,
added to each required effective skill for appointment eligibility only (floored
at zero). Effective skills already include ordinary trait and equipment effects;
this extra adjustment represents suitability for entrusted work, not skill growth.
Honesty and temperance help with stores; honesty and patience with accounts and
purchasing; kindness and patience with tutoring; courage and veteran experience
with guard work. Opposing dispositions and unreliable conduct can hinder those
roles. Earned estate, road and household traits help where relevant.
Estate assistant and carrier remain open entry jobs without skill or trait gates.
Experience, literacy, Standing and military eligibility still apply independently.
Trait changes never suspend an accepted job or alter pay, training or duty credit;
new appointments, promotions and renewals recheck current fit on acceptance.
Role Details and appointment reviews show contributing traits and each adjusted
skill against its requirement. Fit is derived, consumes no RNG, and is not saved.

Acceptance changes the existing `toil` Daily Focus from regional fieldwork to
the appointed work, and promotion changes its label again. Wages are paid per
working day (2.5–5 gold per 90 days); that productive work also delivers a small
net treasury surplus to the patron. There is no simultaneous harvest income or
equipment multiplier. Every 90 worked days gives +2 patron Standing, +3 officer
Standing and a 50% skill-training chance, alternating the role's two skills.
Accounts service teaches Lettered after 720 worked days. Tutors also offer
Learning training to one living child of the patron aged 6–15 per term. No
appointment grants career licenses, private troops or independent field command.

Service reviews and role cards distinguish experience in the named role from
total household service across appointments. Accounts and teaching show the saved
literacy progress out of 720 completed working days, or Lettered once earned.
Self names appointment work separately from the recorded occupation and keeps its
role-day count current on live ticks. Work & Enterprises and the occupation picker
also identify the appointment separately; ordinary career experience still uses
completed vocational years, and learned trainees show their annual literacy threshold.
These displays read existing counters without changing progression or saves.

Each completed term supplies one non-stacking credit for an ordinary labor
duty, expiring after 180 days. It never excuses taxes, cash commutations or
extraordinary dues. Every 180 worked days brings a bounded household case:
careful handling improves patron Standing; relief improves county support;
referral leaves those scores unchanged. The case binds to the exact protagonist,
patron and appointment revision and can resolve only once.
Its neutral preview and receipt explicitly say the officer decides and Standing
and Popular support remain unchanged.

Rest or another focus retains the job but earns no service wage or experience.
Travel, captivity and campaigning suspend work. Patron replacement/death requires
explicit renewal with the successor (neutral Standing suffices for the same
appointment); Standing at −40 dismisses the employee. Moving home, taking landed
rank or ending this life terminates service. Player succession does not inherit
employment or experience. Appointments enter life history; routine work does not.

Technology impact: estate, commercial, military and learned household service
are four independently reviewed **none** capabilities. Personal work, literacy,
ability, role-specific trait fit and relationships govern access. The same four
**none** decisions cover trait-aware appointments: personality and earned
reputation have no national research dependency. These baseline social opportunities
do not depend on the patron's national research; existing professional,
equipment and military technology gates remain in force.

**Paid retainers are managed people, not family members.** `player.retainers` stores
compact contracts pointing to ordinary characters. The office is additive to the
character's career: a merchant may serve as factor, a soldier as captain, and a monk as
tutor. Retainers may staff enterprises, teach children, and use household equipment, but
do not bring family wages or piety and do not add resident-family upkeep. Capacity follows
station through `balance.retainerCapacity`; seasonal pay, arrears, dismissal, death, and
succession are handled by the shared retainer APIs in `js/economy.js`. Protagonist
succession first resets all predecessor Standing to neutral; inherited contracts then
renew at −15 Standing, keeping inherited service distinct from inherited friendship.
Each office has one holder; two unpaid seasons or Standing at −40 ends service,
and marriage replaces a paid contract with ordinary spouse membership.
The retainer candidate picker uses the shared person-assignment card to preview the office
effect, entry and seasonal pay, occupation, Standing, and additive-office consequence before
the existing hire action spends the day.

**Paid enterprise labor is a narrower contract.** `player.enterpriseLabor` stores
`{charId,enterpriseUid,pay,startedTurn,unpaid}` for named local workers generated with the
enterprise's required career and guild rank. They belong to one enterprise, consume no
retainer capacity, hold no household office, and do not become family. Their first wage is
paid at hiring and recurs each season; dismissal or two missed seasonal wages ends the
contract and clears the assignment. They exist so larger enterprises do not depend on the
player producing enough eligible relatives.

**Political household authorities never enter the managed household.**
`FB.isExternalHouseholdAuthority` is the shared boundary for both a reigning realm ruler and
a generated local lord, recognized by the active `state.roles.lord` seat or the character's
persisted `lord` role after relocation. Friendship can make either person a cultivated contact,
and marriage can create ordinary spouse links, but neither relationship permits household
service, work or career direction, enterprise staffing, paid master tutoring, or
family-armory equipment.
Retainer admission rechecks the same boundary at candidate, eligibility, and contract
normalization time. Normalizing an older invalid local-lord contract removes its household
assignments and restores the canonical `lord` character role.

**Managed family members have ambitions and may hold household offices.** The
bounded family set is the current protagonist's resident spouse, unmarried
children and grandchildren, and resident manageable siblings; it never expands
to every visible or historical relative. `state.agency.familyAmbitions` stores
one locale-neutral goal, its start year, neutral/encouraged guidance, progress,
and the last yearly request for each member. Encouragement gives a seeded yearly
chance to gain the goal's skill; three gains complete a small prestige milestone.
Neutral kin may bring at most one family request to the household each year.
Steering someone away selects another appropriate goal without letting the
player dictate the exact replacement. Marriage or loss of manageability removes
the record through the ordinary ensure boundary.

`player.familyOffices` maps an existing retainer-office id to one managed adult
family character. The holder must have the office's required occupation, sex,
station, and residence, receives the same listed contribution without retainer
capacity or pay, and cannot staff an enterprise simultaneously. A family holder
and a paid retainer compete for the same unique office slot. Marriage removes a
non-head holder before the ordinary household transfer. The character card owns
the ambition-guidance and family-office sheets; the Household Plan and Work view
derive the resulting commitment from the same records.

Network's Household list also merges valid family-office holders by character id,
including serving manageable siblings. Each card combines their family relationship,
office, unpaid duty, career and the same contribution shown for paid retainers.
Relieving a sibling removes their service row; immediate-family members remain with
their ordinary family context. This display does not add siblings to the resident
wage/upkeep set or consume paid-retainer capacity. It changes no eligibility or
technology dependency.

`FB.familyOfficeStatus` supplies locale-neutral reasons to both appointment eligibility
and its review. The review lists every unmet requirement, including marriage out of the
managed household, minimum age and player station, occupation, captivity, and an occupied
office. Adult children and grandchildren outside the household retain a read-only office
review on their character sheet; this does not extend appointment eligibility. Occupied
offices name and link their current holder. Paid holders are dismissed through Manage
household service (immediate, no deed day, −15 Standing); unpaid family holders are relieved
through their office review (one deed day). Failed confirmation refreshes the requirements
without spending a day or silently replacing a holder. These are presentation changes to
existing household rules, with no new technology dependency.

**The Household Plan is a derived overview, not character state.** Network → Household
opens one row for the living household head, each resident family member, and each paid
retainer, in that order. The row reads the existing education, instruction, career, guild,
religious-standing, enterprise, office, marriage, and loadout records without introducing a
policy or assignment record. Applicable cells open the same detailed pickers as character
sheets and Work & Enterprises. No-day changes return to a freshly derived plan. Day-spending
career, retainer, enterprise-purchase, religious-office, and match choices advance normally
and then rebuild the originating Household Plan or person manager beneath any event that was
queued.

## Family, house, and household scope

**Family visibility is not household control.** Work & Enterprises names its scope:
the playable head, resident spouses and descendants, inherited resident family
dependents, other eligible unwed siblings, and hired retainers appear when old enough
for work or training. A spouse who
remains an external political household authority is excluded from that managed scope.
A visible relative outside the managed household is not assignable. Each present but
unavailable row states the applicable age, station, faith, career, or landed-head rule. The Guide
separately defines the line you play, house, managed household, visible kin, and royal
branch.

**A court shares a house only through blood.** A declared royalCourt gives its house
name to the founder, the ruler, the line between them, their full siblings and everyone
who descends from these through fathers (`FB.royalCourtHouse`, js/world.js). Someone who
came by marriage, a daughter's child and an official at the court are not in it. They
keep the `dynasty` their own declaration names, or have no house, and the Self panel and
character sheet then read None. A generated court person is named after the seat of the
realm. A number that sets a ruler apart from namesakes is never part of a house name:
the family of Valentinian III is Valentinian (`FB.unnumberedName`), and `FB.fullName`
says no house that the name already ends in. Saved people keep the house they have.

**Resident family dependents survive succession.** The household passes with its
home, property, and obligations; changing protagonists does not turn its former
children into independent people. `player.inheritedHouseholdIds` retains surviving
resident dependents before worker, office, and equipment cleanup. Unmarried adult
and minor siblings, adopted siblings, nieces/nephews, and widowed parents or
stepparents already in that household remain manageable, with ordinary family
upkeep and wages. Neither inherited noble station nor royal ancestry by itself
means the person rules a separate household. Actual rulers/local lords, married-away
family, vowed clergy, and people with an independent residence remain outside it.
A wedding removes inherited membership; a later widowhood does not undo that departure.
The roster carries only known living dependents, not all members of the dynasty.

`FB.isHouseholdDependent` joins resident descendants and inherited family without
rewriting biological or adoptive relationships. Education focus, instruction,
seasonal terms, formative stories, coming-of-age rewards, and the household's child
health protections use this scope. Work, enterprise staffing, family offices, and
loadouts continue through their ordinary household gates. School and career age,
station, cost, faith, and technology requirements remain in force. A posthumous child
of a resident inherited parent joins that household as a sibling of the new head.

A predecessor's `tutorId:'self'` names the predecessor: living handover replaces it
with that person's id; death clears the unavailable teacher and lets education
policy refill its own choices. Named living teachers remain assigned. Inherited adult
family are known tutoring candidates; a minor head is never offered as a teacher.
Older saves reconstruct dependency from recorded former heads' family links once,
without RNG draws, uid allocation, or invented parents. A saved empty roster stays
empty. This is a continuity fix to existing household management, with no new
technology dependency or technology-impact ledger entry.

**Other manageable kin are resident unwed siblings, without household membership.**
`FB.manageableKinKind(state, cid)` (model.js) is the single explicit rule for which
resident relatives the player may put to work: a living sibling of the protagonist by
recorded parentage (with the same role-plus-dynasty fallback `siblingsOf` uses for
first-generation kin of old saves) who shares the protagonist's dynasty, is not a
reigning realm ruler, is not established above freeholder (`FB.stationOf` ≥ 2), a
lord/notable, or a holder of a `royalLine` identity —
is not vowed to the faith (the vow *is* a monk or priest career record), has no living
spouse (checked in both link directions, exactly as `FB.isHouseholdCharacter`), and is
resident, meaning `FB.characterResidence` places them at the household home.
`FB.manageableKinBlocker` reports which test a sibling fails, so the Kin panel can
state each living sibling's scope in one line: "Lives with the household — can be put
to work", or married, reigning, landed, vowed, or away. Sharing a dynasty is never by
itself a license to redirect a married-away, landed, vowed, or ruling relative.

Manageable siblings join `FB.householdWorkers` and pass the `managedCareerCharacter`
gate, so Work & Enterprises, the career picker, enterprise staffing, the Household
Plan work/assignment/equipment cells, and the shared armory treat them like household
members — but labor-only siblings are never added to `FB.householdMembers`, so upkeep,
family wages, education, and instruction require actual household dependency;
match management keeps its existing descent-line semantics. The Household Plan keeps
education, instruction, and match cells disabled for labor-only siblings, with the
existing explanations. Manageability ends cleanly: both wedding paths (`FB.doKinWedding` and
the yearly `kinLifeTick` match) strip enterprise assignments and loadouts for any
non-head kin, and lazy enterprise normalization clears the assignment of a worker who
has left the labor pool. A resident sibling has no saved residence of their own, so
`FB.characterResidence` resolves them to the household home by fallback — they follow
the household on a permanent move and keep working, while enterprises left behind keep
the existing remote-ownership idle behavior.

**The family tree is a recorded-family navigator, not a second simulation.** New
campaigns record `player.houseFounderId` as the first playable head, or the declared
founder of a historical start (see Historical starts begin inside their declared
family); old saves derive a
jump target from the earliest protagonist legend or current head without a format
migration. Its single canvas begins from up to two recorded ancestor steps above the
founder/current-head connection so a generated starting family includes the founder's
parents and siblings and retains those branches after succession instead of beginning at
the downward-only founder node. Every other recorded maternal and paternal ancestor line,
its collateral descendants, and stepfamily branches join that canvas instead of opening
as separate family trees. Repeated connector cards are dimmed rather than rewriting
parentage.
Stepfamily supplements appear only when they add an unseen child or a recorded
parent-child connection not already drawn. An already visible stepchild with no
additional recorded parent does not create an earlier-household placeholder.
Search indexes that rendered scope, branch controls hide or reveal biological
descendant subtrees without rewriting parentage, and jump controls target the
protagonist, first eligible successor, spouse,
and house founder.

The compact tree cards keep names and relationships scannable; their portrait tooltip
adds a separate current **Status** line. The current protagonist and reigning foreign
rulers use their exact faith- and sex-aware rank word. Other characters use their own
recorded station; an unstamped relative falls back to Lowborn instead of borrowing the
current household head's rank. Characters who actually held tier 3 or above also keep
a locale-neutral `highestTitleData` snapshot, rendered as **Highest title achieved** with
its place (for example, Baron of York or King of England). `statusTier` records the last
exact playable or reigning status; demotion, death, retirement, and succession never
erase the higher title. Old saves repair current heads and retained protagonist legends
without inventing a title for an unrecorded life. This is saved presentation history,
not a new gameplay capability, so it has no technology impact entry.

## Sworn followers

A [rise path](realms.md#rise-paths) may let a free household keep sworn followers:
people who chose to serve the head of the house and may leave. Nobody owns them, and a
bound household keeps none (js/rise_followers.js). The path sets how many a house can
keep and how many go to war, where they join the household's own men in an existing unit
class. Only households with followers or a follower path show them.

- Feasts, hosted kin, events, won battles and raids bring followers up to the path's cap.
  Gifts raise loyalty, and recent gifts count when an heir takes over.
- They cost food money each season at the local price. Loyalty changes with the skill of
  the head, pay, victories, defeats and gifts. Below `followerLeave` (25) loyalty some
  leave each season. A defeat lowers loyalty but kills no followers.
- A change of religion in the household or at the ruler's court moves loyalty by a shown
  amount and never empties it at once.
- At succession the share who stay is the loyalty left, minus 25 for the change of head,
  plus or minus the heir's skill and age, plus recent gifts. A child heir may ask the
  others back once, on coming of age. If enough return, the family also takes back a
  rank it lost with them, when it has not changed rank since and the government still has
  that rank.
- A household that leaves a follower path loses them over the following seasons.

Followers can be a route requirement. The numbers are the `follower*` keys of
`FBDATA.balance`. Technology impact: none.

Presentation: the details of every Deed and focus whose `visibility` asks about
`followers` carry a context line (`[data-followers-context]`, `UI.followersContext` in
js/ui_panels.js), also while the action is unavailable. It is read from the household's
rise path: the culture, and the faith where the path asks for one, the next step that
followers can open with the smallest number needed, and whether an heir keeps the rank
only with enough followers. A player whose role hides the household climb
(`FB.risePaths.climbShown`) is not promised a next step. A mod's path and its actions get
the line without extra data.

A sovereign king with the royal_warband power keeps the same saved record under a
king's terms (js/government_warband.js): a size from the realm's counties, a cost in
food, gifts of feasts, treasure, weapons and land, and a loyalty of at most `oath` for
a new king. Existing follower events, Deeds and focuses apply to households only
unless the content sets `followers.of` to `king` or `any`. See realms.md, Early kings and
their powers.

## Succession and inheritance

A freedom offer belongs to the protagonist who received it, so ordinary death or
retirement invalidates an unaccepted offer and any queued presentation. Once a final-
service term is accepted, its paid price and exact end turn belong to the household's
active tenure and survive succession when the new head is one of the charter's named
people; that covered heir completes the same remaining service without another charge.
An unlisted collateral successor cannot receive the promised freedom. The bounded
`player.familyFreedom` landmark also survives every
handover, preserving the original negotiating protagonist rather than rewriting history
around the heir.

**Commoner succession follows the heir's personal station.** A lawful freedom
resolution stamps the exact living people covered by its charter: the protagonist,
living spouses, living descendants, and any parents or siblings explicitly added to the
purchase or negotiated terms. Personal `character.unfree` state distinguishes those
bound people from unrelated free Lowborn characters at the same station, so character
sheets and family-tree status use the character's rise path, faith- and sex-aware tier-0
title (for example Serf, Thrall, Bound Worker, or Bondman/Bondwoman). Parents and collateral
siblings otherwise remain bound.
Future children inherit the recorded station of their parents. If a tier-1 head is
followed by an unmanumitted collateral heir, household property still passes but the new
head returns to tier 0 and forms a new active serf tenure. A separately manumitted sibling
therefore remains a valid resident worker and succeeds as a freeholder.

Active tenure duties, rights, revision, and bounded authority-review history also belong
to the continuing household. A pending or queued tenure review is personal to the outgoing
head and clears on succession; the new head silently acknowledges the current authority as
their checkpoint, so no old lord, witness Standing, or unresolved proposal transfers.

Office-family succession. A player who holds a church office that does not pass to the
family (a start with startScenarios[].officeFamily, see ecclesiastical-principality.md,
Playing a church ruler) continues after death as a relative of the declared family. G.die
vacates a local office the player held through E.holderDied, and the heir review gives the
reason `office_ends` with the family's declared tier instead of the office's rank. A
resigned archbishop or abbess can hand the house to a relative at once, through the
existing living-abdication succession without the age gate; the Hand over the house sheet
shows the choices. The office's land and public treasury never pass to the family.

`FB.heirReview` is the shared read-only succession explanation. `FB.heirsOf` filters
that review instead of rebuilding the order. The review preserves the existing named
heir, children-first, then grandchildren/parents/siblings/grandparents/
nieces-nephews/uncles-aunts/cousins order before appending every remaining member of the
recorded blood or adoptive family tree by nearest parent/child link. This includes deep
direct descendants and ancestors, great-aunts and great-nephews, cousins of every degree,
and cousins any number of times removed. The traversal starts from the current head's
ancestors and walks down their descendant branches; it therefore never crosses through a
shared child into an unrelated spouse's family. Priority determines the default and
autoresolved successor; it does not block a player choice. Every living, non-retired
relative in that complete tree remains eligible even while a direct child lives, and the
death, named-heir, and retirement pickers show the complete eligible list rather than
truncating it.
An eligible direct child is described as a living son or living daughter from the
candidate's recorded sex rather than by the generic child category.
The chosen successor joins the playable house even when their prior dynasty differs.
Spouses without an independent qualifying kin tie, step-relatives, retired former heads,
and dead relatives remain outside the list or visible with an explicit reason. This
broader family choice has technology impact **none**
(`broad_family_succession`): choosing who carries an existing house is a baseline social
and dynastic act, not a researched capability.

An unfinished first-profile tutorial is household continuity, not a personal benefit.
`FB.game.succeedTo` preserves only its `tutorial`/`tut_*` flags while clearing the
predecessor's ordinary life-local flags, then records whether the chosen successor is a
direct child or another relative. Making-a-living guidance uses that relationship and the
successor's current age to explain inherited progress and childhood limits. Its first
succession coachmark is likewise selected after the heir choice and points to Chronicle;
gold, property, enterprises, and debts continue to follow their existing inheritance
rules. This is onboarding presentation and continuity, with no technology impact.

**A rise path may decide what the heir receives.** A household of rank 0 to 3 passes on
its rank by the rule of its [rise path](realms.md#rise-paths), or by the era and
government where the path names none. `FB.risePaths.inheritance` gives the path's answer
and `FB.heirOutlook` gives the rank and reason for one heir. The heir, retirement, death
and wedding screens show it before `FB.game.succeedTo` applies the same rules at death or
a living handover. `kept` passes the rank on, `personal` leaves the heir a free commoner,
and `followers` keeps the rank only if `FB.risePaths.followersStay` says enough followers
stay, otherwise the family drops one rank. Land, property and money pass in every case.
A settlement held by the household or the heir sets the path's rule aside. A see, an
abbey or a castle post goes back first, so only the rank held without it counts. Rulers,
popes and rank 4 and above keep their own rules. The holder's path at the moment of
handover decides, and a path rule makes its heir free even if nobody had freed them. When
a path rule drops the family below gentry, `player.gentryGeneration` is cleared; a
settlement charter then being built is kept but waits until the family is gentry again.
Where a path has `childrenFree`, children of a bound parent are born free, stay free if
the household is bound again and add nothing to the price of freedom. Technology impact:
none (`rise_path_heirs`).

**Voluntary retirement is a living handover, not a second succession system.** A
living head aged `balance.retirementAge` (50) or older may use the Hand over the
house deed to yield to any adult living relative eligible in the shared
review, including distant or removed cousins even when a child lives.
`FB.game.retirementBlockers` is the single gate the deed, modal, and
`FB.game.retireTo` all quote: imprisonment, a personal war or campaign, leading a
great holy war host, any other wartime duty, an active journey, and the absence
of an adult successor each block with their own reason. The transition reuses
`FB.game.succeedTo` with `livingAbdication`, so money passes in full (no death
dues) while personal prestige, piety, and Popular support shrink by the ordinary
succession rule, a personal bishopric returns to the Church, and courtship,
plots, and personal standings end. The predecessor stays alive as family:
`character.retired` marks them as a retired elder, their residence pins to the
household home, they remain visible in Kin, and they age and die through the
ordinary character mortality roll. They are no longer the playable head and
grant no benefits, so there is nothing a repeated retirement could duplicate.
Rival heirs, rebellion, and forced abdication are deliberately out of scope for
this first version.

**Apprenticeship complements tutoring.** A resident child or grandchild old enough for a
career's `apprenticeAge` may be placed with that trade from their sheet. It costs the
career's entry fee, adds vocational experience and the career skill during the yearly life
tick, and ordinary trades become journeyman work at sixteen. Learned trainees instead gain
Lettered after their authored vocational threshold and remain trainees until a passed
license examination. The ordinary education focus and instruction
continue in parallel. An apprentice may staff a matching family enterprise at half an
adult position, so two children are needed to replace one adult worker; residence, guild,
and household-management eligibility still apply. Family wage contributions remain limited to the player, spouses, and
unmarried dependent children and grandchildren; other kin and paid retainers do not send
invisible wages home.

**Resident family members cost coin as well as earning it.** The station-based household
upkeep remains the cost of the player's own establishment. Every resident spouse and
unmarried child or grandchild adds a smaller age-weighted provisions-and-quarters charge,
multiplied by the household's station standard. With no separate residence field in saves,
all living unmarried grandchildren are resident even when their parents have established
another household. Marriage removes a descendant from this managed household. This is an
expense model, not a room-capacity simulation: births are never blocked for lack of a housing
slot.

**Religious standing belongs to characters too.** `FBDATA.religiousPaths` owns the
ordered Catholic and Muslim ladders, their localized rank names, requirements, yields,
station changes, and compatibility flags. Effective faith
`properties.religiousPaths` route the lay path and exact professions to vocation paths;
optional path-level faith, capability, and profession requirements keep that routing
bounded. Household members lazily carry `c.religiousRanks`, a map from path id to the
legacy attained numeric index. Changing occupations selects a different path without
erasing progress on the old one. The title and next step appear beside the character's
livelihood. Lay and vocation standings remain visible together; seasonal piety uses
whichever attained standing has the higher yield instead of stacking both. The household
may sponsor advancement when that character meets its personal age, Learning, and
vocational-experience requirements and the house meets the shared piety and prestige
thresholds.

The paths are deliberately not symmetrical ordination trees. Catholic monastic standing is
novice → professed brother/sister → prior/prioress → abbot/abbess, with a male abbot able to
become bishop; Catholic clerical service follows clerk → acolyte → deacon → priest →
archpriest → bishop. Muslim learned service follows student → licensed scholar → mudarris →
mufti → qadi → chief qadi, while public mosque service follows servant → muezzin → imam →
khatib → chief imam. Islam has no ordained church hierarchy here: the learned path represents
recognized teaching, legal authority, and appointments. Women may become abbesses and Muslim
scholars or muftis; Catholic episcopal and modeled judicial appointments remain male-gated.

Lower vocation ranks advance deterministically when their gates are met. Catholic Abbot or
Abbess is instead a contested election, and Bishop is an investiture-aware appointment
available to a qualified male Abbot or Archpriest. A failed episcopal petition may rarely
produce a separate simony temptation; purchasing the mitre leaves a permanent reputation.
See [papacy.md](papacy.md).

Higher vocation offices raise a dependent's `station` for marriage and household society.
Abbot/qadi still raises the player to gentry, while chief qadi remains the Muslim alternate
route to tier 3. A Catholic Bishop receives a personal, non-hereditary `c.bishopric` at the
home county. The see grants tier-3 compatibility while the Bishop is otherwise unlanded, but
is not a generic barony: it has its own income, household retinue, actions, events, and
succession. A Bishop who later inherits real counties or a crown keeps the see alongside
those lay titles. On death or elevation to Pope, the see returns to the Church; a see-only
heir resumes as gentry and keeps the family's private property.
`player.flags.abbot/bishop/qadi/chief_qadi` remain compatibility mirrors for the current
office systems and old saves; the former random appointment events are no longer authored.

Every baseline path and rank remains at its historical index. Each rank now also has a
stable id for localization and special office consumers; mods may append ranks but cannot
reorder or remove the baseline prefix. A path missing after a mod is removed is inactive
without deleting its saved numeric progress. Restore and read paths remain deterministic
and RNG-neutral, and save format stays 3. The engine continues to own live gate checks,
resource payment, appointments, promotion side effects, and repair.

This data/modding boundary has no technology-impact entry: it neither changes baseline
religious eligibility nor adds a separately gateable player capability.

**The character interaction card owns dealings with one full character.**

Settlement barons without a realm court show their existing living spouses and
children in the same portrait-chip family strip used for higher rulers. Each
chip identifies relationship and age and opens the person's character sheet.
Back restores the baron's sheet, scroll position and selected family chip.
Opening the strip creates no relatives or succession records; an empty family
has no strip. This is presentation only and has no technology impact.
It derives identity context, residence, occupation, faith, station, typed
Standing, current personal attention, courtship, friendship, rivalry,
betrothal, travel, and household-service commitments. Its actions route to the
existing gift, targeted visit, courtship/proposal, friendship, rivalry,
retainer, equipment, education, work, arranged-match, and exact-relative
manumission mechanics. An available royal family member's sheet also opens the negotiated
picker for pairing that person with a managed child or grandchild; the marriage
engine retains all access, faith, rank, kinship, dowry, acceptance, and refusal rules.
A free adult household head can open Family Manumission from a living bound parent,
sibling, spouse, or descendant's sheet. The opened relative starts selected. The
review lists eligible relatives who live in and are present in the home county and
come under the same current authority. The household head can choose one or
several, see each person's price, and review the lawful recipient, total price,
and remaining household funds. Back retains the character sheet's scroll and focus.
The card derives its relationships for display alongside biography, the Household
Plan, and the long Network roster.

`FB.rankAccessStatus`, `FB.socialAttentionStatus`, and `FB.friendshipStatus` expose read-only,
localized gate results. Assignment and naming still revalidate through the
same mechanics before mutation. A reigning ruler represented by a full
character shares the realm target's typed Standing but has no personal gift
action; **Realm and court** opens the political sheet that owns ruler gifts
and ruler-generation commitments.

The deed adds each separately rounded individual share using the existing
`balance.freedomCost`, `freedomDescendantFactor`, and `freedomRelativeFactor`.
Confirmation rechecks the sponsor, current county authority and Standing, location,
custody, exact kin, bound status, individual prices and funds before any payment or
release. A stale or refused selection spends neither money nor time. Success spends
one day and charges the combined price once. Each selected person becomes a
Freeholder and receives their usual personal manumission receipt and Standing gain.
Property, debt, other relatives and negotiated household charters remain separate.
Direct rulers of the home county authorize the deed themselves at the ordinary price.
Only personal receipts persist, using the existing character fields.

The existing `individual_family_manumission` technology impact remains **none**.
Redeeming several named relatives together extends the same baseline legal recovery
available through an individual deed.

A free adult relative may receive a settlement grant, which raises them to Baron.
Unrelated recipients retain the Gentry requirement.

**Hostile conduct belongs to exact characters, including AI rulers and accomplices.**
The optional bounded `character.conduct` record holds successful-scheme progress and
deceit/cruelty axes from -3 to +3. Three successful hostile schemes grant Schemer
(+1 Intrigue and +5 percentage points to hostile success). Repeated deceptive or violent
choices move toward Deceitful or Cruel and replace Honest or Kind through the existing
opposite-trait rule; confession, abandonment, and mercy move toward the opposites.
Secret conduct advances the axes but does not create a public reputation. Conviction or
exposure grants Murderer (-15 opinion), Abductor (-10), or Traitor (-20) where applicable,
and an accomplice receives the same culpability. A proven killing of spouse or blood kin
also grants Kinslayer.

Intrigue captivity is a character condition read through the exact captive record.
Captives cannot travel, marry, hold or join plots, accept new household/Council offices,
or receive relationship visits. A captive sovereign cannot begin wars or schemes and
fields 20% less base host strength. These gates augment the existing protagonist prison
flag rather than introducing a second general prison simulation.

## Persistent settlement folk

Ordinary county residents use full character records without becoming rulers or player
kin. An active county has three deterministically generated households: two couples with
children and one household of unmarried adults. Their culture and faith come from the
county, their station stays between serf and gentry, and their occupation is drawn from
existing livelihoods appropriate to the settlement kind. Spouses and children have
ordinary reciprocal family links; all members record one exact county, settlement slot,
and local-household id.

Arrival creates the current destination cast. Permanent household moves—including
forced relocation, capital relocation, holy-war land awards, papal relocation, and
settlement after travel—immediately establish the new home roster.

These people participate in the ordinary annual mortality pass. Children who reach 16
become adult residents in their existing livelihood. There are no autonomous local
marriages or births. New Year cleanup removes unreferenced deaths and replenishes
missing households, while a relationship, courtship, rivalry, retainer place, captivity,
or queued event preserves the connected household. Unconnected casts are retained only
for the home and current destination counties. This bounded cast is a social foreground,
not a demographic simulation. The technology impact is **none**: everyday community life
is baseline social play.

Cleanup retains the family-reference closure of living residents in active counties, connected residents and non-local characters. A dead parent or spouse remains while a retained character references them, including reciprocal children links. An unconnected distant household has no retention root and can still be removed as a whole. This preserves genealogy and saved identity without creating new residents or extending autonomous household simulation.

Communal nursing is a cultural household practice: one adult resident follower
adds 0.001 annual mortality protection to the strongest professional provider.
Additional followers do not stack, and a traveling player supplies no protection.
This is informal mutual aid (`doctrine_mutual_care`, technology review `none`),
independent of professional qualifications and medical innovations. See
[doctrines.md](doctrines.md).

New starting families and generated settlement households record the shared marriage-lineage
contract. Starting children and later collateral births use its dynasty-source parent.
The founder's chosen house is preserved by identifying the permitting maternal ancestor
with that house at initial generation. Existing saved children and old backfilled ancestor
records are not migrated. See [marriage.md](marriage.md) for the cultural agreement rules.

Social-access guidance preserves the station ladder: Serfs can cultivate Freeholders
directly, then use Warm contacts to reach Gentry and their lord. A blocked character
sheet links an existing local priest, steward, or notable at the missing station when
that person is reachable. This only exposes existing cultivation, with no new gate.


Successful professional examinations show a qualification result before returning to career management. Completed apprenticeships and automatic non-guild mastery queue ordinary outcome acknowledgements; automatic resolution retains the normal no-interruption policy.

Professional qualification results retain actual examination spending and prestige
gains in receipt chips. Guarded acknowledgement spends the committed day once.

Played lives in the family tree have a blue border and a Played/Playing label.
The existing ancestry connectors are tinted the same blue along the route between
consecutive recorded protagonists, including intervening ancestors for collateral
succession. No separate succession line or explanatory toolbar text is added.
Prospective heirs are not marked. Missing records or collapsed played cards break
the highlight. Connector colors refresh after branch changes and resizing; ordinary
ancestry layout, keyboard navigation and saved tree position remain intact.

## Local life as data

The settlement folk numbers above are the default values of `localFolk*` balance keys:
the household count and how many are couples, the leading settlement slots households
are spread over, household ages and sizes, the adult age, the career role pools of each
settlement kind, the unfree labour and gentry trader chances, and the wait between
local activities with one resident. Every layer can tune them, and each is checked for
its range or shape. `js/localfolk.js` reads them, with the two tables below, in its region
"Local life: local folk profiles". With no matching profile row, household generation
draws the same values in the same seeded order, so every start keeps the same
households. Exact keys and field rules are in `docs/MODDING.md` (Local life as data).

### Local folk profiles

`FBDATA.localFolkProfiles` (`data/local_folk.js`, joined by `data/local_folk_west.js`,
`data/local_folk_east.js` and `data/local_folk_south.js`) holds household profiles by
settlement kind, era, culture and faith, which mods extend with the `localFolkProfiles`
key. A row has a `match` record naming at least one of `kinds`, `eras`, `cultures` and
`faiths`, and any of `households`, `familyHouseholds`, `settlementSlots`, `adultAge`,
`ages`, `sizes`, `professions`, `unfreeLabourChance`, `traderStationChance`, `rankNames`
and `requests`. A field a row omits keeps its balance key.

The default profile is the balance keys themselves, so `data/local_folk.js` holds no row
for it: it applies where no row matches. Among matching rows the one naming the most
`match` lists applies, then the one naming the culture nearest the household's own. Two
rows naming the same number of lists that can match one household are a fault. A
settlement kind that no matching row names counts as the village, town or city of its
rank. The kind is that of the county's first settlement. The household count, family
count and settlement slots follow the county's main culture and faith; every other field
follows each household's own, so a minority household can live by its own profile.

A county's households keep what they were generated with. A later change of profile, by
era, promotion or conversion, shapes new households; adult age, rank names and requests
are read live.

`professions` replaces the settlement kind pools for the whole county: a list is taken in
turn, and a role-to-weight record is drawn from the household's own seeded stream. Its
children also grow into those livelihoods. `rankNames` replaces the career's rank title
for a resident, but not a specialist or religious post title; the saved rank stays
`apprentice`, `journeyman` or `master`. `requests` names, by career role, an event a
resident brings after a shared activity, optionally by chance. A request stays pending
only while the player is in the resident's county.

The regional files add period profiles without changing the `867` and `1066` English
serf and freeholder defaults:

- `data/local_folk_west.js`: late Roman countryside and towns, Gothic and Frankish
  households, Norse farmsteads and towns, English villages, ports and boroughs, and high
  medieval guild towns.
- `data/local_folk_east.js`: 22 period profiles for Byzantine villages and city guilds,
  Caucasus villages and towns, Slavic communes and towns, Baltic, Finnic and Sámi
  households, and steppe camps and towns (Hunnic and Avar court cultures keep the
  default profile).
- `data/local_folk_south.js`: 13 period profiles for Berber and Arab camps, Coptic,
  Nubian, Ethiopian and other villages, late antique towns and cities, and later town
  and city quarters for artisans, traders, scholars and protected communities, with no
  serfdom from the early medieval era (Sahelian cultures keep the default profile).

### Local folk venues

The four default venues `commons`, `work`, `worship` and `hospitality` are built into
`js/localfolk.js`, queue the `local_folk_<venue>` events and are offered everywhere.
`FBDATA.localFolkVenues`, which mods extend with the `localFolkVenues` key, adds venues:
a `label`, an optional `desc` for the activity details, the `event` queued, optional
`kinds`, `eras`, `cultures` and `faiths` gates read against the resident, their
settlement and the campaign era, and an optional `cooldownDays`. A row under a default
venue's id may replace its label, description, event or wait but not gate it. The wait
is still one per resident: a venue's `cooldownDays` is how long since the last shared
activity with that person before this venue is open.

Regional venues and their scenes in `data/events_settlements.js` cover the West (such as
the bathhouse in late antique and early medieval Roman towns, the thing site, the moot,
the early and high medieval community house and the high medieval guild hall), East
(9 venues including the church porch, public bath and market) and South (mosque,
synagogue, church, fire temple, hammam, bazaar and caravanserai).

### Presentation

The character sheet of an adult resident lists every venue `FB.localFolkVenueIds` returns:
the four default venues first, then each matching registry venue in id order. Each is a
standard interaction row (`[data-interaction-action="local-folk.activity.<venue>"]`)
below Standing. Details show the venue's `desc` (built-in text for the default venues, or
a line naming the venue when a registry row has no `desc`), then the cost and cooldown;
a row that is not ready shows its first blocker instead. Activating a row queues that
venue's event through `FB.beginLocalFolkActivity` and passes the day. A profile's rank
names appear wherever a resident's occupation is shown.

Technology impact: `local_folk_profiles` is `none`. Households, rank names and meeting
places describe a place and period, not a researched capability.

## Family personal names

The character sheet offers a small pencil beneath the portrait for the living
protagonist's living spouses, children and grandchildren, including adopted descendants and
adult descendants outside the household. Grandchildren remain eligible after their parent dies.
Eligibility uses current spouse links and two generations of
`FB.childrenOf`, not dynasty membership. `FB.renameFamilyCharacter` rechecks this
relationship when saving, trims the name, and accepts 1?40 characters excluding
control characters and angle brackets. Only `c.name` changes; dynasty, identity,
relationships, resources, and time stay intact. Existing saved name fields persist
the edit without a save-format change; historical message snapshots stay historical.
Technology impact: `family_personal_names` is `none`, because personal naming is
cosmetic customization with no credible research dependency. Back discards edits;
Save returns to the same character and preserves its sheet position.

The current protagonist uses the same editor from the pencil beside their name in
the equipment heading. The heading is one centred name line whose last word carries
the pencil, so a wrapped name keeps the pencil on its final line; the mobile layout
adds Equipment as a smaller label line beneath it. Before the first personal rename, `portraitName` retains
the original name used for deterministic facial identity, background fallback and
visual cache keys. Subsequent edits preserve it; older saves without this field
continue to use their existing name. Authored portrait profiles remain authoritative.

Personal rename mutations are limited to the selected character's `name` and the
one-time `portraitName` snapshot. They consume no RNG and change no other saved
state. Invalid input and submitting the existing name leave all state untouched.


## Annual rank prestige

At the new year the living player receives a flat prestige bonus for their current
ruling, guild and religious ranks. Categories add together; only the highest active
religious standing or office counts. This belongs to the player, not the combined
household. Guild and religious bonuses require adulthood; inherited ruling rank
also pays during a minority. Archived occupations do not pay, while a retained
bishopric still counts as an office. A current working guild rank remains eligible
when the player also holds a ruling title. Apprentices and unassigned careers do
not receive guild prestige. Promotions retain their existing one-time rewards.

Values live in `FBDATA.rankPrestigeYearly` in `data/economy.js`:

- Guild member / Master / Officer / Guildmaster: 2 / 5 / 10 / 20 yearly.
- Baron / Count / Duke / King / Emperor: 12 / 24 / 40 / 60 / 90 yearly.
- Religious ranks range from 1 for an Almsgiver or Acolyte to 24 for a Bishop
  or Chief Qadi, 40 for a Cardinal and 60 for a Pope. Missing ranks pay zero.

The prestige breakdown shows each category and its yearly total separately from
seasonal income. Payment occurs at the year boundary before the seasonal net is
recorded; later changes of rank affect the next annual payment. Existing saves
use their current ranks without migration or retroactive rewards. Observe mode
has no personal payment. This is passive reward balance, with no change to rank
eligibility or technology gates and no new technology-impact ledger entry.
Regression coverage: `tests/e2e/specs/rank-prestige.spec.js`.

## Spring 476 dress and service

The late antique era uses the late_antique wardrobe. Clavi tunics, full-length civil dress, fastened military mantles and clerical vestments distinguish livelihoods and station. Imperial characters wear pearl diadems; Roman civic dignitaries below the imperial band remain bareheaded, while royal regnum and federate characters retain simple circlets. Roman and federate government rules select cloth palettes independently of career. Adult soldiers may wear a ridge helmet. Monastics use subdued cloth and clergy use linen-colored vestments, without medieval mitres. The visual cache key includes
the resolved wardrobe id, so late antique dress cannot leak into later starts and
any bookmark of the era (not only 476) dresses the same way. The late_antique wardrobe stays the
era's base: regional dresses entries dress each culture they cover by period over it, and it
supplies every part those entries leave out (Period appearance). The civic clerk is an ordinary
career whose local appointment is a separate authority record; the career alone
does not grant land, revenue or jurisdiction.

## Abbey office and religious vows

The monastic ladder now feeds a separate endowed abbacy for Catholic women.
A serving prioress with ten vocational years, an existing abbess, or a mature
noble woman with administrative experience can seek a contested appointment.
Candidates must be free, at least 24, unmarried or widowed without a betrothal,
and have Learning 9; the mature route additionally needs age 35, station 2 and
Stewardship 10. Household support requires 100 piety and 40 prestige. Related
women may be nominated even when their dynasty name differs from the player.

An appointed woman retains her previous career history but uses the monastic
religious path. `abbeyVows` permanently blocks courtship, marriage and occupation
changes. Temporary residents and lay patrons acquire no vows. The personal
office gives tier-3 compatibility, 80 household troops and 2.5 seasonal piety;
privileges increase capacity, allowance and religious prestige. The estate
survives death and retirement without passing its office to the dynasty heir.
See [abbeys.md](abbeys.md) for the separate technology decisions and lifecycle.


Scheduled games retain bounded protagonist circuit totals and at most eight recurring contact snapshots, without a permanent career. Major victories and completed hosting add tournament and games_hosted life facts. Individual performance uses skills, traits, worn equipment, health and fatigue; acreage and troop numbers confer no bonus. Tournament health damage uses ordinary health effects, and skill gain is capped to one per completed edition. See tournaments.md.

Optional trait requirements

A trait's system requirements apply before random selection, inheritance, acquisition, progress, effect aggregation and chip rendering. A saved disabled trait stays in the record but contributes no effects and is omitted from character UI. Excommunicated requires excommunication. See docs/designs/systems.md.

Portrait government scope follows FB.station.context for the subject: the protagonist uses their own living realm or immediate liege, an NPC ruler uses their realm, and other characters use their residence holder. The campaign default remains the fallback. The visual key includes the resolved government and era as well as wardrobe, so changing a subject's government refreshes dress and station-dependent details. Portrait queries remain read-only and consume no RNG.

Career and name periods

Careers may declare eras and inclusive yearMin/yearMax bounds. Both careerChoices and setCareer enforce the campaign's stamped era and live year. The civic_clerk career names late_antique instead of a particular bookmark. A legacy bookmarkIds field remains an additional explicit restriction for mods. Existing career records and experience are retained when their definition is out of period; the selection gate does not erase an occupation. Period membership has technology impact none; existing professional technology requirements are independent.

Cultures may declare nameEras, keyed by a known era, with nonempty male, female and/or family lists. Ordinary culture inheritance merges partial variants. FB.cultureNamePool selects the campaign's stamped era and falls back separately for each personal-name or family-name list to the base pool. Character creation and realm-family generators pass their campaign state; title-screen generation uses the active bookmark's era. Existing saved names never change. Name selection retains the same seeded draw and collision retry rules.

Names follow faith as well as culture. A culture may declare nameFaiths, keyed by faith id, with the same male, female and family lists. FB.cultureNamePool and FB.randomName take the person's faith as an optional last argument and walk that faith's lineage, most specific first, so a rabbanite or karaite Khazar uses the jewish list and a catholic or orthodox one the christian list; a matching faith list comes before the era's list and the base pool, and each list falls back separately. Character creation passes the new person's religion, as do institution representatives, rebel template rulers, the child-naming dice and the new-game name suggestions. Generators that do not yet pass a faith draw from the base pool, which is why a culture's base pool holds the names every faith of that culture may carry. Turkic and Khazar base pools hold steppe names, so a Tengri Qipchaq leader is never given a Hebrew court name, while Jewish Turks and Khazars draw the Hebrew names of the Khazar court. Selecting a pool consumes no random draw.

Late antique culture presentation

Roman, Gothic, Frankish and Greek appearanceEras entries supply period grooming without replacing their base appearance. A profile overrides only supplied fields of the inherited appearance for the stamped campaign era. Skin and hair palettes remain broad illustrative distributions, not diagnostic ancestry traits. Vandal, Burgundian and Suevic definitions inherit Gothic rules; Moorish inherits Berber rules. Their 476 communities, elite identities and rulers use the separate definitions while retaining community shares, faith, legal traditions and territorial ownership. Authored Burgundian story actors use the same culture as their court.

Name pools use late antique personal names for Roman, Gothic, Frankish and Greek generation. Greek family pools use late Roman naming forms rather than medieval dynasties. Dynasty generation receives the campaign state, including in local households. New period cultures supply their own personal-name pools; sparsely attested female pools include shared Germanic or Latin African names rather than invented historical rulers. Saved identities are never renamed. Period names span the era rather than representing only people alive in 476.

Wardrobe rules may select a resolved government form with government. Character visual keys include the resolved cloth kind and palette, headwear, neck-chain presence, pigment and hair color, so live content edits cannot reuse a stale portrait. Art remains procedural, read-only and independent of gameplay RNG. These are presentation and naming changes, with no technology-impact entry needed.

Visual reference basis

The garment shapes are small procedural interpretations of late Roman tunics and mantles, not reconstructions of individual finds. Tunic clavi and roundels: https://www.metmuseum.org/art/collection/search/444376

Fifth-century imperial coin portraits and solidus denomination: https://ikmk.smb.museum/object?id=18213856&lang=en&view=rs and https://collections.lacma.org/object/37329

Period Frankish and Burgundian personal names: https://sourcebooks.web.fordham.edu/basis/gregory-hist.asp

Vandal and African personal names: https://sourcebooks.web.fordham.edu/ancient/procopius-vandals.asp


Regional provincial identities in 476

Gallo-Roman and Hispano-Roman culture definitions are authored in data/bookmark_476_gaul_iberia.js and inherit Roman period name pools, appearance and cultural rules. They describe provincial communities independently of a Gothic, Burgundian, Frankish or Suevic court. Alamannic inherits the Frankish prototype with its own late antique name pool. Historical rulers and the existing Clovis and Burgundian co-ruler cast keep their identities and succession references. Unknown incumbents remain generated; a historical bishop name does not establish a researched birth year, skill or family.

Authored compact royal relatives

Optional royalCourt data initializes the existing compact family before religious heads and stories attach. Actual ruler, local relatives and deceased ancestors have durable realm-derived identities, with both parent links, reciprocal spouses and explicit siblings when parents are unknown. Unknown ancestry stays absent. The visible court remains bounded to six relatives; accession and declared spouse links materialize additional people only when needed. Generated declarations remain marked generated after materialization and restore. A declared child is filed under the father, so when the reigning ruler of such a court is a woman her own children are placed first in its order whoever their father is; a dead child is replaced by living descendants, and collaterals follow. Births add both known royal parents once, and death compaction preserves compact ancestry while removing ordinary dangling character links.

Historical starts begin inside their declared family

Every historical start opens on its person in place inside the best known family the data declares. A ruler start whose realm declares a royalCourt materializes the whole declaration, dead ancestors as dead records, through the ordinary royal member path and relinks it, as an existingPerson start already does for its court person. A command, original-principal, mobile-principal or church office start, whose person is not a court member, declares its family on the start (scenario.family) in the same member shape, naming the member who is the player and binding any member to an existing opening actor by actorId, so the actor and the relative are one character. Its unbound members become ordinary characters with derived ids (kin_<start>_<member>) drawn on a private stream keyed by the world seed. Siblings follow from shared parents. Relatives keep their declared homes: being in the tree does not put a relative in the household. A church office start's generated officeFamily relatives hang under declared parents when the start names them.

Cross-realm kin, declared residence and further wives

A royalCourt member may be a link to a person another realm of the same world declares (that realm's opening ruler or one of its court members) instead of a copy: { id, link:{ realmId, memberId } }. Parent, spouse and founder references of the court may name the link, and the linked person is one character wherever it is materialized, with its own court's derived id. Independent realms therefore share one tree of dead ancestors declared once. Example: thessalonica_1204 declares a dead father 'elder' for its ruler; epirus_1204 declares { id:'elder', link:{ realmId:'thessalonica_1204', memberId:'elder' } } as its ruler's father, and the two rulers are brothers under one record. Links stay out of the linking realm's succession: the court opens as if they were absent (js/royal_settlements.js) and the characters are joined by derived ids whenever both exist, at creation, on every later materialization and at the start. A ruler or court-person start materializes its linked people and their declared ancestors in their own courts as genealogy records; the dead stay compact elsewhere. A founderId naming a link is followed across it (FB.startHouseFounderId). A dynastic branch copied by FB.linkRoyalBranch never copies links, so it duplicates no one, and its root keeps a declared mother who is a person of the receiving court.

A declared residence (an authored member's or a start family member's homeProvinceId) other than the player's court county keeps that spouse, child or grandchild outside FB.householdMembers and FB.isHouseholdCharacter (FB.livesOutsideHousehold) while they still live there; they stay in the tree and kinship. Relatives without a declared residence follow the ordinary household rules. Example: a ruler's son declared at Adrianople while the court sits at Nicaea is the player's child and heir candidate, but not a household member.

A husband may declare further living wives with the existing polygyny model (additionalSpouseIds, rulerAdditionalSpouseIds for the ruler): each wife's spouseId names him and his spouseId holds the first. Marriages beyond his faith's spouse limit need an explicit marriageLawException:true (rulerMarriageLawException:true), the historical exception for a ruler such as a Christian king with two living wives; validation refuses an unmarked excess and plural husbands. The declared marriages stand at the start; every marriage made during play follows the law (FB.canWed counts the living spouses), so neither he nor his heirs may exceed it. Example: royalCourt { spouseId:'elisiv', rulerAdditionalSpouseIds:['tora'], rulerMarriageLawException:true } with Elisiv and Tora both declaring spouseId:'ruler'. Starts and realms without these fields keep their draws and character ids. No save field or version changes: wives, links and residences are ordinary saved character links and homes.

player.houseFounderId is the declared founder when the start's court declares founderId (or the start family declares one) and that person is the start's person or an ancestor already in the tree; otherwise the start's person founds the house as before. The family tree therefore roots at the declared founder and draws the dead ancestors above the player. Elsewhere in the world the dead stay compact genealogy, and every realm's visible court stays bounded to six relatives. A start or realm without a declaration keeps its existing draws and character ids exactly. Example: data/starts_1241.js declares Batu's father Jochi (dead 1227) as founder and binds his brother Shiban to the commander of the southeast column; Peroz 476 opens with his dead father Yazdegerd II as founder and his brother Balash at court.

Authored court kinship reads never treat two unknown parents as evidence of siblings. The existing court strip labels nephews, uncles, cousins and siblings through the compact graph, and keeps the effective heir marker. Regional declarations supply Clovis, Gundobad and Godegisel; the western story binds its cast references to those same people instead of installing another family. No new navigation, family subsystem or save version is introduced.

Reusable declared opening identities

An opening actor may be a generated or named profile, or a sole ref declaration resolving an existing realm ruler or story character field. Realm ruler references materialize the ordinary current ruler during fresh initialization. Story references wait until that story has initialized, and opening completion rejects unresolved or duplicate identities. Saved mappings retain actual people through death and succession; restore never replaces a reference with the new ruler. The 476 regional declaration reuses Theoderic, Strabo, Illus and Trocundes and adds generated provincial incumbents, two generated unit captains and Longinus's ordinary magnate profile. Unknown families stay unspecified. Reference declarations are identity plumbing, not a new technology-dependent action.

Public careers and sovereign candidates

The administrative_monarchy ladder retains all eight station identities and personal standing routes through freedom, wealth, service and effective office. Higher public jurisdiction comes from a revocable appointment rather than buying a hereditary county. Officers can enter an explicitly permitted eight-person recognition slate; a compact public_candidate links the actual person without invented parents or dynasty. Removal ends public power/pay and candidature but preserves private property. Sovereign succession applies the selected existing person through the canonical realm transition. See docs/designs/administrative-monarchy.md.

Aristocratic careers retain the same station identities but distinguish hereditary house standing, personal office and actual royal ancestry. An ordinary free household can qualify for public service through prestige and skill without becoming royal kin. A magnate's existing free adult relatives can inherit local public rights; governor replacement leaves that family and its private property intact. Living relevant kin and current provincial principals remain reachable during compaction. Royal descent alone does not supply the required live recognition. See docs/designs/aristocratic-monarchy.md.


Elective qualification and household continuity

The elective profile can permit a qualified free local person from another house to stand. Nomination adds a canonical court member reference without altering parents, spouse, children, dynasty, personal gold or property. Accession retains that person and suppresses generated consort replacement. Household succession retains its existing inheritance owner and does not automatically inherit the public crown. See elective-monarchy.md.

Civic personal standing

The city_republic ladder preserves all eight personal station bands with professional, economic and public-service advancement. Civic office selection checks actual local residence, free status, effective skills, service and declared eligibility; a sworn profile also requires separately reviewed admission. Wealth can support standing but cannot buy membership or ownership of the republic. Civic incumbents use ordinary character and household records without a new dynasty. Institutional rank continues to describe the public realm's size. See docs/designs/city-republic.md.

Clerical Standing and institutional office

Ecclesiastical household progression retains the existing station bands and service roles. Spiritual eligibility and chapter or temporal recognition are separate requirements; wealth and Standing cannot buy an unconditional office. Institutional public property remains outside private succession. See ecclesiastical-principality.md.


Declared trait mechanics

Unknown plot references in trait scheme preferences reject during catalogue validation.

The traitMechanics catalogue supplies the supported literacy, prayer, social, intrigue, justice, religious and AI-policy effects documented in docs/MODDING.md. Consumers read the same effective rules for player previews and AI actors, with no historical trait-id branches. Existing numerical defaults and prerequisite checks are retained. Grouped alternative motives use their maximum contribution; independent yield/support channels use their documented sums. Legacy saved-trait migration and trait-award identities remain separate compatibility concerns. This conversion introduces no technology dependency, saved ledger or additional RNG draw.

FB.traitIds is the shared detached behavioral-trait reader: a full character's list, including an empty list, precedes a compact record's single trait, and repeated ids contribute once in saved order. Policy inputs follow the actual current character rather than the summary's first trait. Ruler aims retain their generation-bound agency record; an absent full character uses existing compact identity and family facts without materialization. See ai-decisions.md for precedence and the legacy ordinary-war personality compatibility switch. These identity repairs change no gameplay eligibility, save format or technology capability.

Tactical willingness uses only the declared brave/craven policy selectors. The default compact rulerTraits pool excludes both, so ordinary initial generation remains tactically neutral; authored profiles and later current characters can carry them, and ordinary JSON may explicitly replace the pool to include them. Materialization preserves the compact trait and succession reads the incoming person's full list. Wrathful, patient and legacy personality values imply no bravery. Risk preferences change voluntary engagement margins, leaving martial skill and actual battle-power calculation with their existing owners; see ai-decisions.md.

Household service appointments expose typed promotion, training and trait teaching through householdServiceRoles. Religious contested ranks use religiousOfficeRanks together with faith routes. Quick-start cards choose declared scenarios and family presets and use ordinary character construction. Public shapes and limits are documented in docs/MODDING.md.


Ruler aim response policies now include ordered motion/family weights, marriage and petition bonuses, intrigue aggression/restraint, and conversion motivations/scores. Both household proposal paths and the ruler agency consumer read these parameters. The seven saved aim identities, bounded annual scheduling and canonical consent/resource checks remain structural engine contracts.

Holy-war ruler preferences, court loyalty, conversion resistance and rivalry formation now read the corresponding traitMechanics channels. Single-trait ruler summaries and multi-trait characters share the reader; signed channels retain their sum and unsigned alternatives their maximum. No historical trait identity selects those behaviors.

Separate original personal parties

A following's optional guardedParty retains original direct opening actors without creating kin or a second household roster. Guarded personal location precedes the mobile court capital; after reviewed release, existing residence and actual personal journeys own each person's position. Ordinary custody/exile remains independent and can supersede the protective location. The original people and provider remain referenced for matching restore, including after death. A moving civilian camp never carries the personal party. See docs/designs/mobile-guard.md for the shared restriction and finite authority contract.

## Action roles

`FBDATA.actionRoles` (data/action_roles.js) describes the player's place in society as overlapping data roles; `FB.actionRoles(state)` returns the ids the player holds, in table order. A role is only an id and a condition record in the shared action condition vocabulary (js/action_conditions.js; time.md, Daily time, focuses, and deeds); a role may read roles listed before it. The shipped roles are underage (15 or younger), bound (a serf), free_commoner (a free commoner), local_notable (a free commoner working a craft, trade, learned or civic career past apprenticeship), unlanded_gentry (gentry without land), landed_ruler (land beyond a see or an abbey alone), church_office (a see, an abbey headship or a papal office), secular_clergy (a clergy career), cloistered (a monastic career or an abbey headship), following_leader (heading a following, in one's own right or under a commission), court_figure (a member of a historical court's opening household without land) and landless_rank_holder (a rank held without land above the player's own). For example, Batu and Koten in 1241 hold free_commoner, following_leader and landless_rank_holder; Aetius in 451 holds free_commoner, court_figure and landless_rank_holder; a serf in 867 holds bound; a count holds landed_ruler.

Roles are read-only and carry no display text; reading them draws no RNG and changes nothing. The answer is kept for the day unless the player's rank, holdings, trade, liege, live rules, the rank held without land or the headed following change, and a mod that changes the table clears it. Focus and deed visibility, focus defaults, focus successors and variant selectors read roles through rolesAny and rolesNone. The devotion and rest focuses read them: Keep the faith and Rest and mend hide for church_office, landed_ruler, unlanded_gentry, secular_clergy and cloistered holders and for a leader of a following without land, who each get their own versions instead, and focus successors move a held focus between them as roles change (time.md, Devotion and rest by role). The commoner work focuses hide for following_leader and landless_rank_holder; a leader of a following gets the command focuses instead, and a holder of a rank without land who heads no following gets the court list (time.md, Leaders and landless court figures). Losing the role returns the ordinary list for the player's rank. Mods add or replace roles through the actionRoles JSON root (docs/MODDING.md, Action roles). Technology impact is none: roles name existing social facts and gate nothing.

## Presentation

Service household opens from the commoner Deed, Network, the active appointment
in Self, and the local patron/officer's character sheet. The list groups four
service paths, names the patron and contact, and keeps pay and the first blocker
visible. Shared card Details disclose the role's work, training and contribution.
Review shows every missing requirement and the one-day acceptance/renewal cost;
the action retains a focusable cost-disclosure wrapper when disabled. Leaving
requires its own review. Cancel, Not now, Escape and person-sheet Back restore
list scroll, expanded details and the originating control. Confirmed appointments
close the flow, advance one deed day and refresh the contextual Daily Focus.
Freedom terms remain available separately; a household appointment does not free
the family. These screens and behaviors are shared across every distribution.

Service household uses the Work & Enterprises and Governance layouts, not prose
blocks. A Governance-style fact card shows the patron and household officer as
portrait rows, then the appointment, pay, completed working days and status as
label/value rows, with the first blocker as a warning note. Each service path is
a collapsible large-list section with All, Available and Unavailable filters.
Role cards show icon, name, pay, the first blocker or progress, and a state label.
A blocker of the whole household stays in the fact card, and one that every role of a
path shares stands once under the path's heading; the roles do not repeat either. How to
become Lettered is likewise said once under the letters path.
The review sheet repeats the patron portrait, keeps pay, training, Daily Focus
and term Standing as rows, and lists unmet requirements in their own card. Term
rules, duty coverage and role descriptions live in the title Details control.

Service role Details and the review's Appointment fit card show the net trait
adjustment, localized contributing trait names with signed weights, and every
effective skill plus trait fit against its required value. The ±2 cap and the
distinction from ordinary trait stat effects belong in the title Details.
Unmet requirements use the same adjusted totals as acceptance, and stay visible
on the card face and review. Entry jobs with no skill minima omit the fit card.

Service facts show Days in this role separately from Total household service.
Accounts and teaching keep the exact completed-working-day progress toward Lettered
visible on role cards and appointment reviews. Self labels the saved career as
Recorded occupation and the appointment as Work, with a role-day count patched
on live ticks. Career reviews show completed vocational years and their New Year
cadence; learned trainees also show their career literacy threshold in trainee years.
These displays do not convert calendar time into earned service or career experience.

Every character sheet exposes Life history, including the read-only sheets reached
from deceased family-tree portraits. History uses the same identity/portrait and
Chronicle entry styles; Back and Escape retain the sheet and the originating tree
position and branch state. Chronicle also exposes Remembered lives, a paged list
of played and manually preserved biographies. Archived people open from their
detached identity without recreating a character. Collection returns preserve page,
scroll and focus, choosing a nearby surviving row after removal.

Kin also exposes Explore the played family under Family landmarks, alongside
the existing freedom summary. This read-only overview pages every played life
in the existing portrait list, with selected dated recorded landmarks. Each row
opens Life history; Back, Escape and mobile Back retain page, scroll and focus.
The overview labels first rank attainment as first recorded, discloses missing
earlier events and condensation, and does not repeat the complete biography.

Follow life and Preserve this life disclose the 50-life collection capacity,
including dead people, and that only future events can be newly recorded.
Stop following keeps the collected history. Remove preservation is an explicit
inline disclosure with its destructive retention consequence, confirmation and
Cancel; Cancel does not leave the history. Empty/condensed histories explain their
limits without inventing missing events. All editions use the same controls.

Life history keeps the portrait identity card on top, then a Record fact card
showing how the life is kept, when recording began, following state, the number of
accomplishments and preserved places used. Follow, Preserve and Stop/Resume are
full-width action cards whose consequences use the shared Details disclosure. A full
collection keeps a disabled action focusable and shows its warning on the face.
Accomplishments render as Chronicle entries with the year and a category (titles
and office, war, or life). Remembered lives opens with a collection fact card and
lists portrait rows with dates, accomplishment count and a state label. Archive
rules move to the title Details control.

When bounded family freedom history exists, Kin renders **Family landmarks** immediately
after the family-tree button. `data-family-freedom`, `data-family-freedom-first`, and
`data-family-freedom-lawful` distinguish the first route and optional later lawful route.
The presentation adapter resolves historical ids with neutral fallbacks and never exposes
raw ids or saved prose.

The Work picker presents eligible Craft and Trade **Guild paths** beside existing learned
career examinations. Each induction button derives the configured fee and complete rank,
Guild Standing, skill, and technology requirements from the owning career definition;
unmet rows include current values.

For an active learned career, the career sheet presents the whole path rather than hiding
future branches: trainee and license, both permanent specialties, personal skill/year
requirements, and their national technology gates. Currently attemptable examinations are
native buttons showing the live pass chance and training-adjusted fee; unmet requirements
and a failed-attempt cooldown remain visible as explanations. Passing or failing spends a
day and returns to the originating person or Household Plan flow. Landed protagonists see
the preserved path as biography but receive no examination actions.

Only the current protagonist's Equipment sheet also shows **Visit Barber…**. Its nested
full-sheet picker paints a large equipment- and headwear-free bust. The preview, whole-coin
gold quote, and status stay stationary while only the adjacent options pane scrolls.
Desktop offers every ordinary hairstyle as native, minimum-44-pixel choice buttons, with the
styles typical of the character's culture, faith and period listed first and marked (Period
appearance, Barber lists period styles first). Mobile
replaces each full grid with minimum-44-pixel **Previous / current / Next** cycling controls
for hair and, where applicable, facial-hair family and style. Adult men choose among
clean-shaven, stubble, moustache, beard, beard with moustache, goatee, and sideburn families;
the style group immediately filters to valid designs in that family, including six distinct
moustaches. Women and minors do not render those controls. Every choice updates only the preview,
the desktop grid's `aria-pressed` state, and the mobile current-value announcement. Only
**Pay and apply** may mutate the character. Apply re-quotes and revalidates travel, unresolved
events, funds, and a changed appearance, deducts gold once, consumes no day, then returns to
Equipment. The visible Back control and browser Back both return to the same Equipment sheet
without mutation. On narrow screens the stationary preview stacks above the independently
scrolling cycling controls without horizontal overflow. Short phone viewports compact the
preview beside its quote and keep both footer actions on one row so the cycling pane retains
usable height. Styles typical of the character's culture or faith in the current year come first
in each group and carry a **Typical** mark (see Barber lists period styles first under Period
appearance).

Managed minor character sheets — the protagonist, children, and resident unmarried
grandchildren — separate the education-focus picker from the instruction picker.
Every school/tutor row shows the projected full-year directed-learning chance and exact
training-cost-modified seasonal fee; unavailable rank, technology, town, focus, and age
combinations remain visible with their exact reason. A school with annual mortality states
its per-term and four-term danger in the picker. The upbringing summary repeats the current
arrangement, projected chance, fee, paused payment state, and any completed dangerous terms
even after the child switches to another arrangement. From birth, child and grandchild
sheets also expose the same arranged-match picker. Career, guild, religious-standing,
enterprise, and equipment controls use managed household eligibility at both render and
action time, so a stale sheet cannot manage someone who has married out or otherwise left.

Household-office reviews keep the first appointment blocker on each office button and
list all unmet requirements in its shared Details disclosure. Married adult descendants
can open a read-only review explaining why leaving the managed household prevents an
unpaid appointment. Occupied offices name the holder, provide a portrait link, and explain
how to dismiss a paid retainer or relieve an unpaid family holder. Person-sheet Back or
Escape restores the office list's scroll, open disclosures and originating control.
If eligibility changes before confirmation, the review refreshes in place and retains its
disclosures and scroll without spending a day. Retainer dismissal previews −15 Standing,
immediate departure and no deed-day cost; Back and Escape return to the retained
management view and its originating Dismiss control.

Living character sheets also own personal relationship controls. **Cultivate relationship**
and **Stop cultivating** assign or withdraw the one social-attention slot without spending
a day when the character is local; while courting, the suitor holds that slot until the
courtship ends. A distant character instead offers **Travel to cultivate…**, or
**Travel to continue cultivating…** beside Stop for an existing paused assignment.
The review names the person and county, route, days, cost, 90-day minimum stay,
rank-access-adjusted daily rate, and estimated time to +40. Confirming assigns attention and
departs as one operation. The assigned person's sheet repeats their Standing,
access-adjusted daily rate, and estimated active days to the relevant threshold. **Call
friend** remains visibly disabled below the shared +40 threshold; **Propose marriage**
uses the candidate's exact courtship threshold, including culture and faith premiums.
**Offer a gift…** opens a keyboard-focusable cash-and-armory picker. Cash and every exact armory
object show their access-adjusted cost and +Standing value and either readiness or
recipient-specific days remaining
on the shared cash/item gift cooldown. Equipped and pledged objects remain visible but
disabled with the blocking reason. Managed household recipients see cash only and an
explanation that their objects remain under shared-armory management. A cross-sovereign
recipient instead shows the frozen courier days and explains that Standing/cooldown begin
on arrival. While a delivery is outbound or returning, both the character button and
picker show its destination, phase, and remaining ETA and disable another gift.

Guild officer/guildmaster and chartered Council confirmation campaigns use one election
sheet. It always shows the office, weighted electorate, fixed term, candidates, expected
support, campaign closing date, and pending result. One native-button tactic may be chosen;
the final result view records each constituency and the weighted tally. Career and Council
management expose active campaigns and preserve their originating Back route.

After succession, Household Plan and character sheets retain education, instruction,
work, assignment, and equipment controls for inherited resident dependents. Kin marks
inherited siblings as family dependents rather than treating noble birth as an
independent station. Adult cells retain the existing age/career requirements; children
under six may choose a focus but lessons begin at six. Match authority keeps its own
existing eligibility. All routes reuse the existing pickers and modal return state.

An **Education Policy** summary and native management button sit above the Household Plan
ledger. Its keyboard/mobile-safe flow uses a native focus select, instruction checkbox,
and non-negative number input. The same sheet provides a direct Save action and a live
details card: desktop hover or keyboard focus opens the shared tooltip, while compact and
touch layouts use the adjacent touch-sized `?` disclosure. Those details name every
currently affected eligible child and show the proposed focus, instruction, projected
yearly chance, per-child seasonal fee, and any institutional mortality warning. Save stays in the body and Back/Close use the shared navigation footer; there is no intermediate review modal.
It explicitly states that existing choices stay unchanged, the cap is per child, and no
coin is reserved. Education and instruction cells label policy choices, manual overrides,
unrecorded choices, and instruction waiting for a focus. Both detailed pickers retain a
Follow household policy action which clears and reapplies only that picker’s dimension.
Both pickers also expose a whole-student manual-management reservation. Reserved students
are omitted from the education-policy details and application until the reservation is removed;
**Follow household policy** removes it and immediately reapplies that picker’s dimension.

Focused household management is also derived from the shared authority boundary.
`FB.isExternalHouseholdAuthority` suppresses equipment, career, and prospective-retainer
actions for a reigning ruler or local lord even when that character is a spouse or cultivated
contact; the owning mutations revalidate the same exclusion.

## Period appearance

Generated portraits wear the hair, beard and dress of their culture, faith and campaign year,
and items keep the look of the culture and period that made them. Grooming profiles, dated
wardrobes and item art profiles are data: data/looks.js and the regional files
data/looks_<region>.js, data/wardrobes_<region>.js and data/item_art_<region>.js for the West,
East and South. One engine chain resolves all three, and engine code names no culture, faith,
trait, tradition, bookmark or style. New painters for hair styles, beard cuts, garments,
headwear and item art kinds join through a shape registry, and new culture-typical items join
the ordinary catalogue.

Everything is derived when a portrait or item picture is painted: no RNG, no state change and
no save field. The one saved record is the making culture and year of a new item instance
(Items record where and when they were made). Data, conversion, a move to another court and a
new campaign year therefore change a look on the next paint, and the resolved profile and
wardrobe ids join the visual key so cached faces refresh. Authored portrait profiles and saved
player appearance choices still override generated grooming. With no profiles, dresses entries
or registered shapes, every portrait and item paints as the built-in painter does. Technology
impact is none: appearance is presentation and gates nothing, and the new items use the
existing item technology fields. Schema: docs/MODDING.md (Period appearance).

### Shape registry

`FB.portraitShapes` in js/portrait.js holds hair, beard, garment, headwear and item art painters
the built-in painter lacks; js/portrait_styles.js, js/portrait_garments.js and
js/portrait_item_art.js fill it (New hair and beard styles, Garment and headwear shapes for
regional dress, New item art kinds for regional items). The painter consults it only for an id
it does not draw itself: hair back, shadow, sheen and front layers, beard and moustache layers, headwear back
and front layers, the garment's figure detail and bust shoulders, and item art. A registered hair
style or beard cut joins the appearance lists, is kept by saved appearance normalization and
accepted by wardrobe validation; a registered garment or headwear kind may be named by
wardrobes and faith attire. Registered headwear may declare variants, cover the hair and reserve
headroom; registered hair may reserve headroom; a registered beard cut names its barber family and
length. Ids the painter already draws are refused.

### Look resolver and grooming profiles

The portrait descriptor builds one period context per render and passes it through the look
resolver hook after the painter's own grooming and before authored portrait profiles and saved
appearance, which still override. The resolver (FB.periodLooks, js/portrait_looks.js) rewrites
the generated hair style, beard kind and beard cut from grooming profiles in data/looks.js and
the regional look files. It is a pure read: no RNG, no state change, no save field; each draw
uses the identity salt the painter already used for that choice, so a character's look is
stable. Children keep the painter's child styles, and women and youths keep its beard fields.

A profile is dated (yearMin, yearMax) and carries a basis: attested, or an approximation that
names the culture, faith or tradition it follows, a year and a reason. Its fields are weighted
per-sex tables of hair styles, beard kinds and beard cuts, a newer-cut rule and a hair
tendency. For each field the first profile that sets it wins, in order: the subject's culture
at the year, the same culture's nearest dated profile (earlier first on a tie), its lookFrom
cultures in declared order, its parent cultures, its tradition, then the general profile. A
null value stops the search at the general look. A culture's legacy appearance hair tendency
is still read while the culture declaring it has no look record.

Religion generally outweighs culture. The faith layer (the subject's faith and parent faiths)
wins over the culture look for a share of subjects set in data (.85); traits move that share,
so a cynical subject leans back toward the culture look and a zealous one holds to the faith
look. Faith attire beard floors and allowed cuts still apply, as do the role-scoped clergy
rules. Strong tendency: about four in five subjects wear their culture profile's typical
tables; the rest draw from the union of their tradition's profiles for the year, so rows of
portraits stay varied and neighbours' looks appear at the edges. The general look and the faith
look do not vary. Hair and beard always follow the subject's own culture and faith, never a
foreign court.

The general profile reproduces the built-in generator draw for draw, apart from the random
beard roster and hair style sex eligibility below. The nine culture hair tendencies formerly in
culture appearance data are built-in look records (looks.baseCultures) with the same results;
each of those cultures now has a regional record, which replaces its built-in record whole.
The resolved profile ids join the visual key. `FB.periodLooks.explain` reports the source of
each field without changing anything. Mods add looks, lookCultures, lookTraditions and
lookFaiths, validated before anything changes. Schema: docs/MODDING.md (Look resolver and
grooming profiles).

### Random beard roster

The default beards block of data/looks.js sets the random beard roster, the cut a generated man
takes when no culture, tradition or faith profile sets one. It keeps the painter's eight slots,
but the goatee slot takes the full beard and the chops slot a plain moustache, so generated men
in every culture and era no longer wear mutton chops or goatees while every other identity keeps
its cut. No regional grooming table names chops or a goatee either. Both cuts stay renderable:
the barber still offers them, and saved appearance choices
and authored portrait profiles still paint them. Faith attire allowed cuts still apply after the
roster draw.

### Hair style sex eligibility

Each generated hair style carries the sexes that may draw it (looks.hairSex in data/looks.js).
Men draw crop, receding, bald, tonsure, bowl and sweptBack; women braids, bun, shoulderWaves and
crownBraid; both sidePart, curly, longLoose and tiedBack. The resolver checks every draw from a
hair table: an eligible draw is kept, and an ineligible one is drawn again from the same
table's eligible styles with the next identity byte. Regional culture tables already list
only styles each sex may wear. The general profile's newer cuts, which replace about one adult
in five of the subjects who wear that profile, therefore give men bowl, sweptBack or tiedBack
and women shoulderWaves, tiedBack or crownBraid. Everyone whose drawn cut was already eligible
keeps it. Ageing, the tonsure,
hair tendencies, barber choices and authored portraits are unaffected, and a mod widens or
narrows eligibility by replacing the table (docs/MODDING.md, Hair style sex eligibility).
Technology impact is none: grooming is presentation.

### Clergy grooming by faith

The clergy faith rules in data/looks.js bound the beards of men whose career is clerical or
cloistered, by faith ancestry. Latin Christian priests and monks are clean-shaven. Greek-rite
priests and monks, of the Orthodox church and of the Chalcedonian imperial church of the earlier
starts, keep a full or long beard in a full, square, spade or forked cut. A child faith follows
its parent's rule. Laymen are untouched, cloistered men keep the faith attire tonsure, and the
rules are presentation only: they are read when a portrait is painted, join the visual key and
save nothing. Other churches' clergy keep the ordinary beard draw. Mods replace the rule list
(docs/MODDING.md, Clergy grooming by faith).

### Grooming by region

Every culture of the West, East and South has a look record whose dated profiles cover every
year without a gap, so each culture meets a profile of its own at all twelve bookmarks and in
later campaign years. Each profile is marked attested or approximated from a named neighbour
and year with a one-line reason, sets the hair, beard kind and beard cut tables it needs, uses
the period hair styles and beard cuts where they fit, and leaves chops and goatees out.
Start-only child cultures take their parent's look through the chain. The style choices are
game-scale reconstructions from the nearest attested period, not per-county evidence.

- West (data/looks_west.js): records for the 19 Romance, West European, Gothic-parent and
  Celtic cultures. Franks, Anglo-Saxons and Goths mostly wear a moustache over a shaved chin
  with some full beards; Normans from about 950 are mostly clean-shaven with bowl or cropped
  hair; the Norse mostly wear full or braided beards and long or tied hair; Romans before 650
  are cropped and mostly shaven; Latin West courts after 1150 are mostly shaven with a rounded
  or curled bob; Gaelic men wear long hair and forked or flowing beards; Brythonic men cropped
  hair and a moustache; Lombards parted long hair and full beards; Ashkenazi men are always
  bearded.
- East (data/looks_east.js): records for Greek, Armenian, Georgian, Slavic, Rus, Baltic,
  Magyar, Turkic, Khazar, Finnic and Sami cultures, and a steppe tradition record for the
  parentless steppe followings of 476. Greeks are cropped or fringed and mostly shaven up to
  599, then bearded, with pointed, forked and long flowing beards in later periods; Rus men wear
  the shaved head with a forelock and a long drooping moustache up to 999, then full beards;
  Magyars wear steppe braids and shaved heads until the Christian kingdom; Turkic peoples move
  from sparse Hunnic beards through khaganate braids to the Mongol shaved crown with braids.
- South (data/looks_south.js): records for Arabic, Persian, Chorasmian, Syriac, Berber,
  Moorish, Andalusi, Coptic, Nubian and Abyssinian cultures, each with two to four dated
  profiles. Pre-Islamic looks of the Arabs, Persians, Chorasmians, Syriacs, Berbers, Moors and
  Copts, and the earlier Nubian and Aksumite looks, give way to later periods. The Moorish
  record keeps the late antique cropped-hair tendency up to 649 only. The Islamic beard floor
  and cuts come from the
  Muslim faith attire from conversion onward, while Christian, Jewish, Zoroastrian and
  traditional members of the same cultures keep the culture's own cuts.

### Dress follows culture, faith, period and court

Culture, faith and campaign year pick a portrait's dress. The wardrobe selection hook
(FB.periodDress, at the end of js/portrait.js) runs after the era or government wardrobe is
chosen. Wardrobes declare which cultures, traditions and faiths they dress and in which years
(dresses entries, each with a basis). Each wardrobe part (garments with their cloth colors, trim,
fur, headwear including crowns and other regalia, and the neck chain) comes from the first
wardrobe that declares it along the look resolver's chain. The faith layer comes first while the
subject's faith dress holds. Then come the culture, its lookFrom cultures, its parents and its
tradition, each nearest the year. A part no entry supplies comes from the era or government
wardrobe, so a subject no dresses entry reaches wears the wardrobe it wore before. Station
and career role rules stay inside each wardrobe. A government form that names a costume keeps
that costume and skips the chain. The two built-in wardrobes, medieval and late_antique, are
marked default. When neither the era nor the government names a costume, the first default
wardrobe dresses.

Foreign courts. A subject's court is their residence holder's realm. The player's is their liege
or local holder. A ruler is at their own court. When the court ruler's culture differs from the
subject's, the culture side of dress follows the court's culture unless rank lets the subject
keep their own. FBDATA.looks.courtLatitude gives, by station tier from 0 (serf) to 7 (emperor),
the share of subjects free to keep their own dress: .1, .15, .25, .4, .6, .8, 1, 1. An
identity byte under the look-court salt decides who conforms. Commoners and newcomers therefore
mostly fit in, while a foreign-born queen or king consort keeps her own dress. Spouses follow
the same rule by their own rank. Hair and beard never follow the court; they keep the subject's
own culture and faith.

Faith dress always comes from the subject's own faith, whatever the court. This covers the
faith covers, the faith garment swaps, faith wardrobes and conformity for clergy. Careers with a
role in looks.courtDress.keepRoles (clergy and cloister) dress by their own culture at any
court. A conforming subject whose court headwear has no faith cover rule keeps their own
wardrobe's faith cover rules first. Faith dress holds for a share looks.courtDress.faithDress
(1) of subjects, moved by the traitWeights faith weights, so a cynical subject (-.6) keeps it
four times in ten. The roll reuses the grooming faith salt, so a subject whose faith look wins
also keeps the faith dress. A subject whose faith dress lapses sheds the faith's covers,
garment swaps and faith wardrobes, and a lapsed cleric conforms like anyone else. A character
who converts wears the new faith's covers and faith wardrobes at once.

Selection is a pure read with no RNG and no saved state. Residence, conversion and data changes
take effect on the next paint. The visual key gains each part's source wardrobe, the court
culture when it changed a part, and the lapsed faith dress, so cached faces refresh.
FB.periodDress.explain(character, year, state, options) reports the base wardrobe, the faith
dress roll, the court with its latitude and roll, and each part's source.

### Garment and headwear shapes for regional dress

js/portrait_garments.js registers eight garments and four headwear kinds through the shape
registry, so regional wardrobes can dress characters in them with no painter change:

- Garments: `dalmatica` (broad clavi and skirt roundels), `chlamys` (a cloak pinned at the
  right shoulder with a tablion), `loros` (a jeweled collar and front panel), `qaba` (a crossed
  front tied under the arm), `caftan` (a riding coat with turned-back lapels, parted at the foot),
  `durraa` (an open front over an undertunic, buttoned at the breast), `apronDress` (a strap dress
  with oval brooches and beads) and `shamma` (a white wrap with a woven border).
- Headwear: `qalansuwa` (a tall cap wound with a turban, variants wrapped and tall),
  `pointedCap` (a pointed felt cap, brimmed or flapped), `templeRings` (a band with temple
  rings, plain or beaded) and `maphorion` (a mantle veil over head and shoulders, bordered or
  fringed). The qalansuwa and maphorion cover the hair.

Presentation. Each shape draws only from the wearer's wardrobe colors and the identity's fit,
volume, drape and trim knobs, so the same wardrobe and identity paint the same pixels at every
size. A garment paints its detail inside the full figure's gown, under the sleeves, belt and
hands, and on the bust's shoulder band; the icon tier frames the head, so a garment there shows
only its cloth color. Headwear paints at every size, with the maphorion's fall behind the head.
Equipment layering is unchanged: a worn body item hides the shoulder detail, a jack or armor
replaces the figure's garment, and an equipped head item replaces the headwear. Labels are routed
display text. Schema and colors: docs/MODDING.md (Garment and headwear shapes for regional dress).

The shapes are game-scale reconstructions: Byzantine court dress (dalmatica, chlamys with
tablion, loros, maphorion), Arab and Persian coats and caps (qaba, durra'a, qalansuwa), steppe
riding dress (lapel caftan, pointed cap), Norse women's strap dress, Slavic temple rings and the
Ethiopian shamma. Which culture, faith, period and rank wears which shape belongs to the regional
wardrobe data (Dress and item art by region).

### Item art follows culture, faith and period

Item art profiles patch an item's art kind, materials and motifs for one culture, tradition or
faith over a range of years. An item with a saved origin keeps the look of where and when it was
made in any hands; any other item looks like its holder's culture and faith in the current
year, and on a portrait the holder is the portrait's subject. The same resolved art is painted
in item pictures, on the worn figure and in the hand inset, and joins the item's visual key.
The full contract is in docs/designs/items.md (Period appearance).

### Dress and item art by region

Every culture of the West, East and South has dated dresses entries and item art profiles of
its own covering every year without a gap, so each one is dressed and equipped by its own data
at every bookmark. Every wardrobe declares the parts it owns in full, so a part of one period
never carries into another, and every item art profile of one culture patches the same items
and fields for the same reason. Each entry is attested or approximated from a named neighbour
and year with a one-line reason. Bookmark-only and start-only child cultures follow their
parent's entries through the chain. Headwear lists keep the faith cover rules first, so faith
covers still come from the subject's own faith. Item art by region is in docs/designs/items.md
(Item art by region).

- West (data/wardrobes_west.js): nine wardrobes for the 19 West cultures (late Roman; Germanic
  migration period; Romance early and high medieval; Carolingian, Ottonian and Anglo-Saxon;
  Latin West high medieval; Viking-age Norse; Gaelic and Brittonic; Ashkenazi from 1000), each
  declaring all five parts. They use the chlamys for late Roman officials and Roman-style
  kings, the dalmatica for bishops and Romanized women of rank, the apronDress for the Germanic
  peplos and the Norse strap dress, the maphorion for women's mantle veils and the pointedCap
  for the Jewish hat of Ashkenazi men.
- East (data/wardrobes_east.js): fourteen wardrobes for the Byzantine, Caucasian, Slavic,
  steppe and Uralic cultures, declaring garments, trim, fur and headwear; the neck chain stays
  with the era wardrobe. They use the chlamys, loros and maphorion for Byzantine court dress,
  the caftan and qaba for steppe and Iranian coats and the temple rings for Slavic head
  ornaments. Steppe tradition entries dress the parentless steppe followings of 476.
- South (data/wardrobes_south.js): fourteen wardrobes for the Arabic, Persian, Chorasmian,
  Syriac, Berber, Moorish, Andalusi, Coptic, Nubian and Abyssinian cultures, each declaring all
  five parts, from late Roman, Mauri, Arabian, Sasanian and Aksumite dress through Umayyad,
  Abbasid, dihqan, dhimmi, Maghribi, Andalusi, Seljuk, Nubian and Ethiopian dress. Muslims keep
  the turban and veil from their faith, Christian monks and clergy keep their own dress under
  Islam, and Andalusi men from 822 mostly go bareheaded while jurists and scholars keep the
  turban.

### Barber lists period styles first

The barber offers registered hair styles and beard cuts after the built-in ones; a registered
beard cut appears as the style `shape:<id>` in its family and keeps its own label.

`FB.barberOptions` asks the look resolver (`FB.periodLooks.explain`, a pure read) for the
character's typical hair, beard kind and beard cut tables in the current year: the tables
the resolver chose from the culture side (the culture's own profiles, `lookFrom` cultures,
parents and tradition) or, when the faith look wins for this character, from the faith side,
before the strong-tendency mix. A hair style is typical when the hair table names it and the
character's sex may wear it. A facial-hair style is typical when some typical kind and cut
combine into it the way the barber reads a current look (`clean` for a clean-shaven kind),
and a family is typical when one of its styles is. Typical choices are marked
`typical: true` and listed first; each part keeps its built-in order, registered styles
after the built-in ones. A table from the general look marks nothing, so a character no
culture, tradition or faith grooming data reaches keeps the built-in order and sees no mark.
`options.period` names the year, culture and faith and whether the hair and facial-hair lists
follow the culture or the faith look, or is null when nothing is marked.

Every style stays a choice at the same price, mutton chops and goatees included. Ordering
changes neither the current selection,
the paid apply flow, validation nor saved appearance choices, which still override generated
grooming; choosing a family still selects its first listed style, now a typical one when
there is one.

Presentation. Each typical choice button shows its label with a **Typical** mark beneath it
(`data-barber-typical="true"`), and the mobile current value shows the same mark beside the
label, so the mark is text, not color. The Previous and Next cycling controls follow the
listed order. A group with typical choices puts the shared Details on its heading
(`data-barber-period-details` set to `hair`, `beard-family` or `beard-style`, a focusable
card whose details are `#barber-period-<group>`): the hover and focus tooltip on roomy
layouts and the ? disclosure on touch, tablet-width and short layouts. It names the culture,
or the faith when the faith look sets that list, and the year, and says that typical styles
are listed first and that every style stays available at the same price. A group without
typical choices keeps its plain heading. Each group is `data-barber-group` with its key.

### New hair and beard styles

js/portrait_styles.js registers the period hair styles and beard cuts the built-in painter lacks:
twelve hair styles (`shortFringe`, `forelock`, `shavedHead`, `steppeBraids`, `roundBob`,
`longTiedBack`, `curledLocks`, `partedLoose`, `lowBun`, `singlePlait`, `manyBraids`, `earCoils`)
and six beard cuts (`moustacheLong`, `steppeTuft`, `braidedBeard`, `pointedBeard`,
`curledBeard`, `flowingBeard`). They cover short fringes and bobs, shaved heads with or without
a forelock, steppe braids, long hair tied back or loose, curled locks, a veil-ready low bun,
plaits and coiled side braids, a long drooping moustache, a moustache with a chin tuft, and
braided, long pointed, curled and long flowing beards. docs/MODDING.md lists ids, labels and
barber families.

Generated grooming draws one only where data names it: the regional grooming profiles use them
where they fit the period, and culture hair tendencies, faith attire beard cuts, saved
appearance and the barber may name them too. The general profile and the random beard roster
never draw one. A saved choice is stored by id like a built-in one and survives save and load;
an id no longer registered falls back to the generated look.

Presentation: each style is drawn in head units from the face landmarks at icon, bust and figure
size, with strand, braid and curl detail only on renders large enough to carry it. Hair that
headwear covers is not painted; other headwear is drawn over it, and the low bun keeps nothing
above the crown so a veil sits flat. One-sided styles fall on a side fixed by identity. A beard
cut paints its moustache too, its length follows the beard kind, and at stubble a full-beard cut
leaves a shadow in its shape. The barber lists the new styles after the built-in ones under their
routed labels, each beard cut in its family at its own length.

### New item art kinds for regional items

js/portrait_item_art.js registers twelve item art kinds for regional arms, jewellery and
devotional objects (francisca, flanged mace, composite bow, quiver, kite shield, hide shield,
reliquary, prayer beads, menorah, torc, lunula and amulet case). Item definitions and item art
profiles name them like built-in kinds. Drawing and presentation are in docs/designs/items.md
(New item art kinds for regional items).

### Items record where and when they were made

Every new exact item instance saves the culture that made it and the campaign year it was made,
so loot and heirlooms keep their makers' look in a new holder's hands. This is the only saved
record of period appearance; see docs/designs/items.md and docs/designs/state-and-saves.md.

### New items by region

data/items_west.js, data/items_east.js and data/items_south.js add culture-typical arms,
armour, jewellery, devotional and household pieces the catalogue lacked, with homelands, dates
and technology in the ordinary item fields. See docs/designs/items.md (New items by region).

## Figures and garments

The standing figure's body is painted in layers by js/portrait_figure.js, with the legs, gown
outline, sleeves and hands drawn by js/portrait_anatomy.js; js/portrait.js measures the scaffold,
paints the head and the bust, and hands the figure files its drawing helpers. Declared figure
kinds name the garments, armour, cloaks, gloves and footwear wardrobes and items may wear, and
painters for them join through figure registries. The painter files register every shipped
kind; a kind a mod declares draws as its fallback until a painter registers for it, and a
wardrobe layer whose kind has no painter draws nothing. Painting is derived on every paint,
draws no RNG, changes no state and saves nothing. Technology impact is none: figures are presentation and gate nothing. Schema:
docs/MODDING.md (Figures and garments).

### Figure kinds, layers and registries

The reference the figure and garment painters code against: the declared kinds, the layers and
the part object, the registries and kit hooks, the body frame, the pose record, the preview
painter, the slot ids and the lazy boundary.

#### Declared kinds

`FBDATA.figureKinds` (data/figure_kinds.js, and the `figureKinds` mod key) holds one record per
kind: `layer` (under, body, over, cloak, gloves or feet), `slot` (the equipment slot an item of
the kind is worn in, from the slot ids below), `name` (routed display text, read through
`FB.figureKinds.label`), `silhouette` (`length`, `sleeves`, `opening` and `closure`) and
`fallback`. The fallback is what the painter draws until a painter for the kind registers: a
built-in garment that is not armour for under and body kinds, any built-in garment for over
kinds, built-in footwear (`shoes`, `mail_boots` or `plate_boots`) for feet kinds and `none` for
cloaks and gloves. A kind may share its id with a built-in garment only when it falls back to
that garment. The shipped kinds are:

- cloth: undertunic (under), longTunic, robe, robeOfHonour, coat, ridingCoat, wrapCoat, dalmatic,
  paddedJack and gown (body), surcoat and burnous (over);
- armour: mail, scale, lamellar, brigandine and plate (over), mailChausses and sabatons (feet);
- cloaks: pinnedCloak, tablionCloak, semicircularCloak, furMantle, hoodedCloak and cape;
- gloves: gloves, hawkingGlove, mittens, mailMittens and gauntlets.

A wardrobe garments rule or faith garment swap may name a body kind like a garment: the portrait
draws its fallback and keeps the kind as `spec.cloth.figureKind`, which joins the visual key.
Item art may name any declared kind. A worn body item of a body kind, or of an under or over kind
with no registered painter, swaps the figure's garment for the fallback (an armour fallback also
shortens the hem, as worn armour does); a feet item of a feet kind with no painter draws its
fallback footwear; cloak and glove kinds draw nothing until a painter registers (Cloak and glove
painters). The bust keeps today's torso under every body kind. `FB.figureKinds` offers `get`, `ids(layer)`, `fallback`, `label` and the pure validator
`faults(data)`, which wardrobe validation also runs.

#### Wardrobe layers

A wardrobe may list `under`, `over` and `cloak` rules beside its garments: the first rule that
holds names a declared kind of that layer (`kind`) and optionally its cloth `color`, otherwise the
garment's color. The resolved layers are `spec.layers` and join the visual key only when one
resolves. They follow the wardrobe that dresses the body when period dress composes a wardrobe
from several. A layer paints only through a registered painter, so with none registered they
change no pixel.

#### Layer order and the part object

The figure's layers, in the order the figure paints them, are back, legs, feet, under, body,
waist, over, cloak front, sleeves (the outermost sleeved layer), hands or gloves, carried, neck
and insets; the bust's are back, body, over, cloak and neck (Layered figure and bust pipeline,
below). Each stage paints the built-in drawing or the painter registered for the kind worn at
that layer: a body kind's painter replaces the garment detail inside the gown outline (which
keeps the fallback's length), a sleeves painter replaces the sleeve detail, a feet painter
replaces the shoes, and the others add their layer.

A painter receives a part: `layer`, `view` (figure or the bust), `kind`, `id`, `frame` (the body
frame), `pose` (the pose record, none at the bust), `body` (the figure scaffold) or `face` (the
bust's face frame), `cloth` (base, dark, deep, light, trim and fur colors as RGB lists), `item`
(the worn item's defId, ref, slot, quality, rarity, visualSeed, motif, origin and art, or null),
`spec`, `quality` and `kit`. A sleeves or carried part also carries `side` (-1 for the wearer's
right).

#### Registries and kit hooks

`FB.portraitShapes.figure` holds five tables, each empty until a file registers: `bodyKind`
(painters `figure`, `sleeves` and `shoulders` for declared under, body, over and feet kinds),
`cloak` (`back`, `front` and `shoulders` for cloak kinds), `gloves` (`hands` for glove kinds),
`carry` (`paint`, keyed by a hand item's art kind) and `motif` (`paint`, keyed by an item's
motif). `register(table, id, entry)` refuses an unknown table, a malformed id, a kind not
declared for the table, an id already registered, an entry with no painter or with fields
beyond its painters and `label`, and a carry or motif entry without a label function returning
routed text. `get`, `ids`, `label` and `unregister` complete it. js/portrait_body_kinds.js,
js/portrait_armour.js, js/portrait_cloaks.js and js/portrait_carry.js are where the painters
register. The figure consults back (cloak back), feet, under, body, over, cloak front, sleeves,
hands (gloves), carried (carry, once for a shared two-handed item) and the worn body item's
motif on the layer the item is worn at; the bust consults the cloak back before its torso and
the body kind's shoulders, the body item's motif, the over kind and the cloak after it.

The shape kit (`part.kit`, also `FB.portraitShapes.kit`) carries three hooks every painter
calls: `formShade(ctx, part, path)` shades the form inside the outline `path()` traces, and
`variation(part)` and `finish(part)` return a decoration, null or `{ paint(ctx, part) }`, which
the painter draws inside its outline. The empty default of `variation` and `finish` returns null
and that of `formShade` draws nothing. js/portrait.js installs the bust's form shading as
`formShade` at boot, and js/portrait_figure.js, when it loads, replaces it with the figure's form
shading (soft shadow and light, drape and folds; see Shading, drape and folds), which keeps the
same bust shading.
`FB.portraitShapes.figure.setHook(name, fn)` installs a hook and returns the one it replaced;
`setHook(name, null)` restores the empty default.

#### Body frame

At paint start the figure computes `body.frame` from today's proportions, in design pixels:
`neckBase`, `chest`, `waist`, `hip` and, on a woman's frame, `bust`, each with x, y and a half
width, and per side (`right`, the wearer's right and the viewer's left, and `left`) the
`shoulder` joint with its `slope` (how far it drops below the neck base per pixel outward), and
the `knee`, `ankle` and `sole`. The bust's frame has `neckBase`, `chest` and each side's
`shoulder`.

#### Pose records

`FBDATA.figurePoses` (data/figure_poses.js) holds pose records. A record's `arms` give, for the
right and left side, a `wrist` target, an optional `swivel` and `shrug`, and a `hand` form
(relaxed, fist, open, clasped, onBelt, onHilt or holding). A target is `{ at, x, y, z }`: a
frame point (shoulder, neckBase, chest, bust, waist, hip, knee, ankle or sole) and an offset in
head units, x outward from the figure's middle, y downward and z toward the viewer, with
optional `female: { x, y, z }` offsets used on a woman's frame. `swivel` turns the elbow about
the line from shoulder to wrist, in degrees from out to the side (0) toward the back (90).
`shrug: { x, y }` moves the shoulder off its joint. A record may add
`anchor: { side, x, y, angle }`, where a held item sits relative to that side's wrist, in head
units and degrees. When the anchor's hand is empty and the other hand carries an item, the figure
takes the pose's mirror image (`FB.portraitFigure.poseForHands`): the arms trade sides and the
anchor moves to the other hand, so the raised hand is always the one holding the item and the
free hand hangs at the side. A pose with no anchor whose hand would close on an item standing on
the ground with the arm hanging (a spear, staff or long tool grounded at the side; a small item
hanging from the hand, such as a book, stays) gives
that hand the anchored arm and anchor of the record marked `uprightGrip: true`
(`holdingWeapon`, an item grounded beside the foot with the elbow down at the side, the fist on
the shaft just above the wrist so the sleeve's end reaches the bottom of the hand, and the shaft
straight up): the forearm comes forward with the item upright in the fist, so the sleeve's
opening, or a glove's cuff, faces the viewer as the ring of its opening at the bottom of the
fist instead of running down the arm. An item that rests away from the hand (a sword at the hip) leaves the pose alone. The record marked `default: true` is the pose every figure takes: `today`,
the relaxed arm with the wrist beside the hip and a relaxed hand. The descriptor's pose
selection asks js/portrait_poses.js (see Pose records and role rules).

#### Preview painter

`FB.portraitShapes.preview(canvas, options)` paints on a transparent canvas one layer of a
standard figure or bust, or the whole stack. Options: `frame` (figure by default), `layer`
(`stack` by default, or a layer id of the frame), `kind` (a declared kind, worn at its layer, or a
built-in garment), `item` (an item snapshot, worn in its own slot or `slot`), `pose` (a pose id
or record) and `spec` (sex, age, year, era, culture, religion, tier, lightSide and a cloth color).
It is pure: the same options paint the same pixels.

#### Slot ids

The equipment slots the figure is built for are head, neck, cloak, body, waist, gloves, feet,
leftHand, rightHand and ring, in that display order. A kind's `slot` names one of them, and the
equipment screen, Equip Best and succession treat cloak and gloves like the other slots (Cloak
and gloves slots).

#### Lazy boundary

js/portrait_figure.js, js/portrait_anatomy.js, js/portrait_poses.js and js/portrait_carry.js
are figure-only: nothing outside the standing figure calls them, so they may load on the first
figure paint. The painter files that also paint the bust (js/portrait_body_kinds.js,
js/portrait_armour.js, js/portrait_cloaks.js and js/portrait_finish.js) stay eager. The four
figure-only files load on the first figure paint (Lazy figure loading below).

### Layered figure and bust pipeline

js/portrait_figure.js paints the figure's body one stage per layer in the layer order above, and
paintBustBody in js/portrait.js paints the bust's shoulders in the bust order. Each layer is worn
from the wardrobe (the garment and the resolved under, over and cloak layers) or from an
equipped item:

- back: the cloak kind's `back` painter, behind the body;
- legs and feet: the hose and the shoes, or the feet kind's painter;
- under: the under kind's `figure` painter, beneath the garment;
- body: the garment outline in its cloth, shaded through `kit.formShade`, then the body kind's
  `figure` painter or the built-in detail (or a registered garment's figure detail), the
  `variation` and `finish` decorations, the item's motif and the ruler's hem trim;
- waist: the belt or the cord;
- over: the over kind's `figure` painter, over the belt;
- cloak front: the cloak kind's `front` painter;
- sleeves: from the outermost sleeved layer, an over kind with a registered painter whose
  silhouette has sleeves, else the body garment, else, under a sleeveless body kind, a sleeved
  under kind with a painter. Each sleeve is outlined in that layer's cloth and cut as its
  fallback garment, shaded through `kit.formShade`, drawn by the kind's `sleeves` painter or
  the built-in sleeve detail, and decorated through `variation` and `finish`. While the sleeves
  are the wardrobe garment's, a registered garment then paints its `sleeves` layer on each
  side inside the sleeve, so a garment can decorate its sleeves (a tiraz band, say);
- hands or gloves: the glove kind's `hands` painter or the bare hands, then the ring;
- carried: the carry painters.

The neck goes under the garment's neckline and the neck item over the finished body, both from
the head stack, and the inset panels paint last. With no layer named and no painter registered
the figure keeps its look except where the order moves a mark: the belt now lies under the
sleeves and hands, the ruler's hem trim paints with the body, before the sleeves, and the
sleeves take the form shading.

Every painter's `part.cloth` holds its own layer's colors: the worn item's (its first metal,
cloth or leather and first thread, trim or gem), else the wardrobe layer's color, else the
garment's; `part.item` is the item worn at that layer. A body item whose art kind is a declared
under, over or cloak kind with a registered painter is worn at that layer, over the wardrobe
garment, which keeps its cut and color on the figure and the bust, and its motif paints on that
layer. Any other body item replaces the garment, recolored from its art: a declared under, body
or over kind draws its fallback (an armour fallback also shortens the hem), so a body item no
longer collapses to the gambeson; only the legacy jack and chest art kinds, which name no
declared kind, still draw it; any other art kind keeps the garment's cut.

The bust paints the cloak kind's `back` painter; the torso in the garment's cloth or a
replacing body item's, with its turn, folds and `kit.formShade`; the collar, the garment's
shoulder band (hidden by a replacing item) and the body kind's `shoulders` painter; the
`variation` and `finish` decorations and the replacing item's motif; then the over kind's and
the cloak kind's `shoulders` painters, each in its layer's cloth and with its item's motif. The
neck paints after. The pipeline calls the three kit hooks around its own drawing (the figure's
body and sleeves, the bust's torso); a registered painter calls them inside its own outline. A
single preview layer of the bust other than the body still paints through the shared setup's
layer consultation.

### Body, legs, feet and women's shape

`fullBodyFrame` (js/portrait.js) measures the standing body and the body and legs block of
js/portrait_anatomy.js draws its torso outline, legs and feet and computes the body frame from
it. The figure keeps the 6.2 head canon: every height (chest, hip, knee, ankle, sole) stays where
it was in heads and every width is stated in head units, so the head and face paint the same
pixels and only the body below the chin changes. The bust is unchanged.

- Neck and shoulders. The garment meets the sides of the painted neck about .12 of a head below
  the chin (.13 on a woman), a little inside the neck's own edge, so the shoulders rise into the
  neck instead of leaving it on a flat shelf; the front neckline dips toward the collarbone but
  never below the painted neck. From the neck the shoulder line runs down the trapezius slope to
  the shoulder joint (a slope of .31 below the neck base per unit outward on a man, .40 on a
  woman) and rounds over the joint into the arm with no corner. `body.shoulderY` stays the
  neckline level plus 4, the line garment painters draw their necklines from.
- Torso. A man's side runs from the shoulder past the chest to the waist and hip. A woman has
  her own outline: narrower shoulders (the joint at .555 of a head out against .625), a bust
  swelling below the chest line, a defined waist set higher (about .40 of a head against her
  bust's .60 and her hips' .66) and wider hips. A hem at the hip or below flares from the hip
  (1.18 times the hip, 1.62 to the floor); a hem above the hip, a doublet's, ends between the
  waist and the hip.
- Hem lengths. Short (doublet) hems sit above the hip, so the rest wrist (the default pose's
  wrist target at the hip) hangs below them; knee-length hems end .24 of a head above the knee,
  below the fingertips of the hanging hand; floor-length hems reach the feet. The rest wrist is
  never on a hem. Worn armour still sets its own hem at the hip plus .45 of a head in the figure
  pipeline.
- Legs. Each leg tapers from a full thigh through the knee, an outer calf swelling high and an
  inner calf lower, to a narrow ankle with its bone. The thighs overlap above the crotch (.12 of
  a head below the hip line, .10 on a woman), so no gap shows between them under a short garment,
  and the knees sit nearer the middle than the ankles. Hose show a seam down the outer leg and
  the kneecap. A commoner's or a soldier's shins are wound from below the knee to the ankle in
  slanted turns that bow down over the round of the shin, each with the next turn's edge showing
  beneath it.
- Feet. Front on with the toes turned a little out, each foot shows its length running out and
  down from the ankle to the toe. `shoePath(ctx, body, side, kind)` draws the footwear kind it
  is given, or the body's `footwear`: `shoes` close at the ankle, `boots` rise up the shin,
  `mail_boots` keep a blunt round toe and `plate_boots` end in a point; any other kind draws the
  shoe. The armoured feet kinds paint through their own painters (Armour kinds); other worn boots
  draw the shoe with their shaft and pattern over it.

Frame fields (the reference above lists them): `neckBase` is where the garment meets the sides of
the neck; each side's `shoulder` is the joint on the torso outline with its `slope`; `bust` (a
woman's frame only) is the bust's fullest line; `waist` and `hip` are the outline's narrowest and
widest; `knee`, `ankle` and `sole` follow the leg, the sole at the middle of the turned-out foot.
The body also carries `chinY`, `neckY`, `neckHalf`, `necklineY`, `shoulderJointX`,
`shoulderJointY`, `bustY`, `bustHalf`, `crotchY`, `kneeX`, `ankleX`, `legCalf` and `shoeLen`.
`fullBodyFrame` names its child factors (height, limb, girth, hand and foot, all 1 on an adult,
height and hand following maturity as before). `bodyParameters` keeps the sole that stands the
figure on the ground and moves its unpainted 3D anchors to match the frame.

### Arms and hands from pose records

The arms and hands block of js/portrait_anatomy.js draws the sleeves and hands from the
figure's pose record: the selected record, else the default. The arm has two fixed lengths,
measured on the body's own frame from the arm at rest (the elbow 0.8 head units out at the waist
line, 0.74 on a woman's frame, and the wrist 0.79 out, 0.76, just above the hip line), so build,
age and sex scale it with the body and no pose stretches it. The arm is solved in three
dimensions: x outward, y down and z toward the viewer, the drawing plane at z 0. The shoulder
is the frame's joint, moved by the record's `shrug` by at most 0.12 head units, so a pose may
shrug or drop it but never detaches the arm. The wrist goes to the record's target; one out of
reach stops at full reach on the line toward it. The elbow then lies on the circle of points
the upper arm's length from the shoulder and the forearm's length from the wrist, and the
`swivel` picks the point on it. The elbow must clear the torso, whose cross-section is an
ellipse as wide as the frame's chest, waist and hip outline at that height and three quarters
as deep, grown so at most half the elbow's width overlaps it: on the drawing plane that is the
torso's side alone, while an elbow in front of the body clears it sooner. An elbow inside it
takes the nearest swivel, in 10 degree steps either side of the one asked for, that clears it,
or the one that sets it furthest out. The joints are drawn by dropping z, so a forearm that
comes toward the viewer draws shorter. A record without a usable wrist for a side takes the
default record's arm, and a hand form that is missing or unknown draws as `relaxed`
(`FB.portraitAnatomy.armLengths`, `elbowClearance`).

The sleeve is the arm's outline. Its cap starts inside the joint on the frame's shoulder line (the
joint's `slope`), rises a little over the joint and rounds down the outside of the arm. The upper
arm tapers from the shoulder (`armR`) to the elbow (0.84 `armR`). A straight or gently bent arm
is joined along the bend's bisector, so the elbow keeps its width and comes to a point on the
outside. The forearm swells below the elbow and narrows to the wrist (`wristR`). The armhole
seam closes the outline from the armpit back to the cap. A folded arm, bent past about 70
degrees or with its forearm drawn shorter than 0.7 of its length, is drawn as two tubes
instead: the upper arm left open at the elbow, and over it the forearm as a closed tube with a
round cap at the elbow and, where the forearm comes toward the viewer, an elliptical end at the
wrist whose depth follows how far it does (`FB.portraitAnatomy.foreTube` gives that forearm's
outline to the armour half-sleeves). The sleeve detail follows the same joints: plate lines and
a couter turned with the elbow, quilting down both sides of the arm, and the cuff across the
forearm just above the wrist, an ellipse seen end on when the forearm points at the viewer. A
cloth kind's own cuff band does the same: on a forearm pointing at the viewer (more than 0.3 of
its length out of the picture) the band near the wrist is drawn as the ring round the sleeve's
opening, and the buttons up a gown's forearm are left out because they turn out of sight. Such a
sleeve's outline rounds out at the wrist toward the viewer, as a folded forearm's does, and a
glove's cuff on such a forearm is the ring of the cuff round the hand's root, with its shadowed
opening inside, painted under the hand.

Where the hand meets its sleeve (`FB.portraitAnatomy.handInSleeve`, before the hand paints): a
hand on a forearm lying in the picture goes into the sleeve, so the forearm's end is clipped away
under it and the hand's root, however the wrist bends, never shows over the sleeve. A hand on a
forearm seen end on (`FB.portraitAnatomy.endOn`, more than 0.3 of its length out of the picture)
comes out of the opening toward the viewer, and its outline runs back into the opening: from the
cuff its two sides go on along the forearm's drawn direction, as wide as the hand's wrist, to the
inside of the opening's ring, where the outline follows the ring round the far side
(`FB.portraitArms.handShape` reports that ellipse as `opening`). The wrist is one shape with the
hand, so a glove's fill and shading cover both alike, and the sleeve shows inside the ring beside
it. Where the wrist goes in, the ring lies over it: the hand paints clipped away from the far half
of the ring, from the opening out past the sleeve's ring or a wider glove cuff's, so the ring's
line is never crossed by the wrist's outline. A fist over the opening (the opening's centre
inside the front of the grip) is wholly in front of the ring, so nothing of it is clipped.

Each hand form has its own outline and marks, drawn in the hand's own frame from the wrist
toward the fingertips. The drawn hand is 1.04 of the body's hand length (`handLen`) and 1.2 of
its hand width (`handW`), so an adult's relaxed hand reaches about three quarters of the face,
two thirds of the head's height, from the cuff (0.65 on a man's frame, 0.61 on a woman's) and is
about a third as wide as it is long. A child's or youth's hand keeps the body's own smaller
measures, so it stays in proportion. Every outline starts with a short wrist about 0.8 hand widths across
that tapers out of the sleeve before the hand widens. The outline's edge is stroked from the
wrist's outer side round the fingertips to its inner side and left open across the wrist, so no
line crosses the hand where it leaves the cuff. The inner marks are light: a thumb or palm line
and finger seams.

The relaxed, clasped and on-belt hands show their fingers: each fingertip is rounded, with a
notch between it and the next, the middle finger longest and the little finger shortest, and a
seam runs from each notch back toward the knuckles. No line crosses the back of the hand. A mitten keeps the same hand with its fingers in
one smooth edge: each of these forms also has a mitt outline, which `FB.portraitAnatomy.handPath`
and `handEdge` trace when asked for a mitten. Gloves with fingers trace the bare outline.

The wrist bends between the forearm and the hand. The outline starts on the cuff, across the
forearm's direction in the picture, so the hand's base lies on the sleeve's opening and never
crosses the sleeve; only a forearm pointing straight at the viewer uses the hand's own direction.
When the hand points away from the forearm, the hand itself starts past the cuff, along
the forearm, by the inner wrist's half width times the tangent of half the bend (at most a 100
degree bend), so the inner edge of the hand meets the cuff's edge where the bend's crease is, and
the outer side rounds over the joint in an arc. A straight wrist starts the hand on the cuff as
before, and so does a gripping hand, which goes on along the forearm or into its fist. Gloves
follow the same outline (`FB.portraitArms.handShape` reports the cuff as `cuff`:
its point, the forearm's drawn direction and the side the hand turns to).

- `relaxed`: the hand turned in beside the thigh. It shows the back of the hand and the thumb
  on its inner side, hanging beside the forefinger, with the fingers together and curled a
  little toward the palm. No palm faces out.
- `fist`: closed, seen from the thumb side, with the thumb laid across the fingers.
- `open`: the palm faces out with the fingers together, their tips just parted, and the thumb
  out on the outer side. It is the only form that shows a palm.
- `clasped`: both hands meet at the clasp point, the middle of the two clasped wrists and a
  little below them. Each wrist is set 0.62 of the drawn hand from that point on its own side,
  so the fingers of each hand pass the point and overlap the other hand. A hand clasped alone
  meets the figure's middle at its wrist's height. The left hand is drawn over the right.
- `onBelt`: the back of the hand, the wrist a little above the belt and the hand bent down at
  it with the fingers together over the front of the belt. The thumb is tucked behind the belt:
  its base swells out of the wrist on the inner side as part of the hand, with no line between
  them, and goes behind the belt at its top edge (`FB.portraitAnatomy.thumbBase`, painted after
  the hand's edge down to the belt's or cord's top, so the belt shows where the rest of it goes).
  Below the belt the inner side is the forefinger's edge. The finger seams run from the tips about
  halfway up the hand.
- `onHilt` and `holding`: the back of a closed hand around its grip, 0.36 of the drawn hand
  from the wrist. When the record's `anchor` names the hand's side, the hand points at the
  anchor, stretches to between 0.7 and 1.3 of its drawn length and closes on the anchor itself.
  With no anchor on its side, the hand goes on along the forearm, drawn as short as the
  forearm's own share of the picture (at least a quarter of its length), so a forearm coming
  toward the viewer has the fist over its end and the wrist hidden behind the fingers; the item
  lies across the palm, inward of the hand's line by 0.45 hand widths as far as the hand runs
  along the item, so the wrist joins the knuckles' side of the fist. A hand that runs along its
  item's axis (a shaft held upright in a hand hanging at the side) turns its knuckles to the
  viewer: from 0.6 to 0.9 of the way parallel, the back of the hand shortens to a quarter of
  its length and the shift across the palm goes, so one fist hangs under the wrist with the item
  through it instead of the back of the hand reaching past it. The turned fist sits with its top
  where a glove's cuff ends, 0.03 head heights below the wrist, so the wrist and cuff go into the
  top of the fist rather than running on behind it; an anchored hand may then stop
  as short as a quarter of its length to close on the anchor. The other gripping hand of
  a pose with an anchor grips the same item's axis. The closed hand is seen edge on: behind the
  item only the wrist and the back of the hand up to the grip show, and over it the front of
  the grip
  (`FB.portraitAnatomy.gripFront`) is drawn on the held item's axis. That fist is about one
  hand width across and 1.7 tall: the four fingers stack down the item, forefinger on top and
  the little finger shortest, each wrapping across the front of the item from a smooth knuckle
  edge on the outer side to its own rounded tip on the inner side, with a crease between each
  pair. The thumb closes the other way: it rises up the inner side over the forefinger's curled
  tip, which it covers, seen end on with its tip pointing up the item and the nail showing along
  its outer edge. It stands from the crease under the forefinger to the top of the fist, a little
  over the fist's inner edge and well short of the knuckles. The
  carried stage draws the same front again over a gripped item, so the item passes behind the
  fingers instead of over the hand. An item whose carry record sets `grasp` to `pinch` (a book)
  is held by an edge, the fingers across its front and the thumb behind it: both stages draw the
  fingers and leave the thumb out (`body.gripAxes` and the grip carry `pinch`). The fingers lie
  flat across the front at their full length, about one and a half hand widths from where they
  turn over the edge to their tips, stacked one hand width deep, the middle finger longest; a
  mitten draws them as one smooth pocket.
- A hand that closes on a carried item takes the `holding` form unless its pose already names
  a gripping form (`onHilt` or `holding`). Before the hands paint, the figure asks the carry
  records (`FB.portraitCarry.fists`) which hands close on an item and sets `body.gripAxes` by
  side to the item's axis. The hand then grips that axis, and an item placed at the `hand`
  point sits on the hand's own grip, so the closed hand under the item and the front of the
  grip over it are one hand. An empty hand keeps its pose's form.
- An `onHilt` hand rests on a weapon sheathed at its own hip. The carried stage takes that
  hand's sheathed item, or else the other hand's, which then hangs on the hilt hand's side
  (`FB.portraitArms.hiltSide`, `FB.portraitCarry.sheathed`). The fist closes round the
  scabbard's throat under the guard, 0.4 of the hilt's length below the scabbard's mouth, on the
  scabbard's axis, so the arm hangs long with the elbow out at the waist instead of folding up to
  reach the grip:
  `body.gripAxes` carries that point as well as the axis, the hand aims at it, and the wrist
  is set the grip reach from it toward the wrist the pose names. The arm is then solved twice
  more with the wrist the grip reach from the hilt toward the elbow it got, so the hilt lies on
  the forearm's line and the hand goes on straight from the sleeve.

A record's `anchor` is `{ side, x, y, angle }`. `side` is `right` or `left` (or -1 or 1), and x
and y offset the anchor from that side's wrist in head units, x outward. The angle, in degrees,
is the held item's axis: 0 points the item straight up from the grip, and a positive angle leans
its top outward on that side.

The default record, `today`, is the relaxed base pose. Each shoulder is on its joint and the
wrist is the arm's resting wrist, 0.79 head units out (0.76 on a woman's frame) and 0.06 above
the hip line, below a short doublet's hem and well above knee-length, armour and floor-length
hems, so the elbow sits at its resting point 0.8 out at the waist (0.74), a little away from the
body. That gives a slight bend at the elbow, with both hands relaxed and turned in beside the
thighs, outside a knee-length hem. Figures paint this pose until pose selection chooses another
record.

`FB.portraitArms` gives the figure's other painters what the arms do:

- `handForms`: the drawn forms, `relaxed` first.
- `handShape(body, side)`: the hand's form, start, direction, width and drawn length, thumb
  tip, whether the palm faces out, and its clasp point or its grip with the held item's axis.
- `handPoint(hand, u, t)`: a point of that hand, u across it in hand widths and t along it in
  drawn lengths.
- `gripReach(body)`: how far below the wrist a hanging hand closes on an upright item.
- `hiltSide(body)`: the side whose pose rests the hand on a hilt, or 0.
- `poseAnchor(body)`: the anchor's side, point and axis.
- `armGeometry(body, side)`: the sleeve's joints, directions, normals and radii.

`FB.portraitAnatomy.armPoints` also reports each side's hand form and clasp point, and the depth
of the shoulder, elbow and wrist (`shoulderZ`, `elbowZ`, `wristZ`).
`FB.portraitAnatomy` also gives `handPath` (the closed outline, to fill or clip), `handEdge` (the
outline open at the wrist, to stroke), `handMarks`, `paintHand` (a bare hand, as the hands stage
draws it) and `gripFront`. Painting stays pure; the pose record adds no saved state.

### Pose records and role rules

data/figure_poses.js holds seven selectable pose records beside `today`: `relaxed` (the same
arms), `handOnBelt`, `handOnHilt`, `clasped`, `holdingBook`, `holdingTool` and `holdingWeapon`.
The resting arm of `handOnBelt`, `handOnHilt`, `holdingBook`, `holdingTool` and `holdingWeapon`
is the same arm as `today`'s. `handOnBelt` brings the right wrist forward to the front of the
belt. `clasped` keeps both elbows back at the sides and brings the forearms forward to meet in
front below the belt. `holdingBook` holds the book upright against the chest in the left hand,
the hand closed on the book's outer edge with the fingers across its cover (the book's carry
record sets `gripX`, so the book lies inward of the hand on either side, and a book carried at
the side hangs from its edge the same way), the elbow down at the side and the forearm coming
toward the viewer.
`handOnHilt` sets the left elbow out and a little back with the hand on the hilt.
`holdingWeapon` holds the weapon upright with the forearm forward and the elbow back at the
side, and `holdingTool` holds the tool at the right side the same way, its wrist a little lower.
In both the forearm comes toward the viewer, so the wrist is seen end on behind the fist and the
sleeve's opening faces the viewer. Both anchor the shaft straight below the wrist, 0.04 head
heights down, so the fist sits over the sleeve's opening and only the rim of its ring shows round
the fist.
The same table holds the rule rows. A rule row is an entry with `select` naming a pose record,
a `weight` and optional conditions: `tier` and `rank` ranges (the figure's station band and the
character's realm rank), `roles` and `notRoles` (career roles, primary or secondary), `stages`
(child under 13, youth 13 to 15, adult 16 to 54, elder from 55), `sex` and `hand` (the art kinds
of the items in the two hands; one must be listed, so `handOnHilt` needs a sheathed sword, seax
or dagger, `holdingBook` a book and `holdingTool` a work tool: every shipped row whose pose
closes a hand on an item sets `hand`, so a figure with empty hands never grips the air).
`FB.figurePose.select(period)` collects every row whose
conditions hold, in id order, and draws one by weight from the figure's identity hash: no
generator, no state, so the same figure always takes the same pose and a row of figures varies.
A figure no row matches takes `relaxed`. The selection reads only what the descriptor holds:
the spec's tier, age, sex, profession and identity, the character's rank and the equipped hand
items. `holdingTool` names a tool art kind per career role in its `tools` table
(`FB.figurePose.tool`), which the descriptor stores as `spec.poseTool`; no painter reads it, and
the figure draws only the equipped item. The figure's visual key gains `pose=<id>`, and
`poseTool=<kind>` when a tool is given. The
bust has no pose. Presentation: nothing is shown to the player beyond the figure's stance; the
rows are data, so a mod adds a pose record (`figurePoses`) or replaces a rule row by id to change
who takes it. Technology impact: none, since poses gate nothing.

### Shading, drape and folds

The form shading block of js/portrait_figure.js installs `formShade`, which replaces the earlier
flat half-alpha polygon (kept as `FB.portraitFigure.flatFormShade`, a control for tests). The bust
part of the hook, with the soft ramp, blob and crease helpers both sizes share, lives in the eager
js/portrait.js, so a bust is shaded the same before and after the figure files load. The hook
clips to the outline its `path()` traces and shades in soft gradients, so the pixels across a
garment change smoothly:

- Shadow and light: the side away from `spec.lightSide` ramps into the cloth's deep shade through a
  smoothstep, and a light core sits on the lit side. Flipping `lightSide` mirrors the shading.
- Underarm and inner leg: soft dark blobs at the sides of the torso (deeper on the shadow side) and,
  on a garment that reaches below the hip, a dark gap between the legs.
- Bunching: a lit ridge over the belt line, a shadow below it and short creases pinching in above it.
- Folds: soft creases hang from the shoulders into the gathers and fan out from the belt to the
  hem. Each crease is three faint nested strokes with a lift on the lit side, so none has a hard
  edge. Creases are drawn only above icon size.
- Hem: a long garment (hem more than a third of a head below the hip) gets a gently wavy darker
  band at the hem; its phase comes from the item's visual seed, so it is deterministic. A painter
  whose hem is not the body frame's may pass `part.hemY`.
- Sleeves (a part with `side`) take a lighter version: the arm's shadow side, its underside and the
  elbow.
- Bust: the same key shades the shoulders (shadow ramp, light on the near shoulder, darker flanks,
  folds hanging from the collar) for any painter that calls the hook with a bust part.

The hook draws nothing for a part without a body frame (figure) or face scaffold (bust). It uses no
randomness and no state, about a hundred canvas operations on a figure and fewer than seventy on a
bust, and never changes line weights or the palette (every colour is a shade of the part's cloth).
The gown's own fold lines in the figure pipeline are unchanged. tests/e2e/specs/figure-shading.spec.js
proves the smooth columns, the `lightSide` mirror, the belt bunching, the sleeves and bust, and
determinism through the preview painter.

### Cloth body kinds

js/portrait_body_kinds.js registers a painter for every declared cloth kind: `figure` for the
standing figure, `sleeves` for the body kinds and `shoulders` for the bust (all but the
undertunic, since the bust has no under layer). It also registers an item art kind of the same id,
so an item of the kind draws the garment on its item card, flat and inside the item design box.
Technology impact is none: the painters are presentation and gate nothing.

Each painter reads the kind's silhouette record when it paints, so a record a mod replaces paints
at once: `length` sets the hem (floor, ankle, calf, knee, thigh, hip or short; any other length
paints at the knee), `sleeves` sets the sleeve (`wide` ends partway down the forearm in a hanging
edge over the tight sleeve of the layer beneath, `short` above the elbow), and the opening and
closure are drawn by the kind's own construction. Every painter shades its own outline through
the kit's `formShade` and paints the `variation` and `finish` decorations those hooks return.
The cloth is the worn item's (the first of its metals, cloths or leathers lists, one chosen by
the copy's visual seed, with its threads, trims or gems for trim), else the wardrobe layer's that
dresses the kind, else the figure's garment cloth. Painting draws no RNG and changes no state.

On the standing figure a body kind paints inside the garment outline the figure already has (the
wardrobe garment, or the kind's fallback), so where its hem is shorter than that outline the layer
beneath shows below it: the wardrobe's under layer, else linen. Under and over kinds paint their
own outline. Openings show the same layer beneath. On the bust, body kinds draw their collar,
opening and bands over the torso and the robe its drape beyond the shoulders; over kinds paint
their own shape; an undertunic shows only in the opening of an open-fronted garment over it.

#### Presentation

- Undertunic (under): a plain calf-length tunic with a neck slit and a creased hem.
- Long tunic: ankle length with gored skirt panels, bloused over the belt, a banded neck and a
  woven hem border; banded cuffs.
- Robe: floor length and loose, hanging in long folds from a round yoke; wide sleeves.
- Robe of honour: floor length, open down the front over the layer beneath, its front edges
  banded in woven script and tied with a side sash; tiraz bands of script around the upper arms
  and banded cuffs.
- Coat: knee length, buttoned down the front to the belt under a standing collar and split
  below it; deep cuffs.
- Riding coat: knee length, the front lapped across from the left shoulder under a broad woven
  border and a turned lapel, slit at both sides of the skirt; banded cuffs.
- Wrap coat (the deel and the caftan): calf length, the front flap curving from the throat to the
  wearer's right side and closed there with knotted buttons, a standing collar and a broad sash in
  a second cloth; cuffs in the same cloth.
- Surcoat (over): calf length and sleeveless, parted in two cloths, slit for riding, with the
  wearer's house arms on the breast drawn by the house crest painter in its heraldic style. The
  arms are keyed by the portrait's house hue, so members of one house wear the same arms; they
  need not match the crest the house's cards show.
- Burnous (over): a floor-length hooded wrap open down the front, the hood lying in a roll about
  the neck and fastened with a knot.
- Dalmatic: knee length with wide sleeves, clavi from the shoulders to the hem, woven roundels on
  the skirt (and at the shoulders when the item's art has `bands`), a doubled hem band and two
  bands on each sleeve.
- Padded jack: knee length and diamond quilted, the front bound in tape and laced to the waist,
  padded rolls at the collar and the hem; quilted sleeves.
- Gown: floor length with a fitted bodice laced at the side, a brooch at the throat and a skirt in
  fine pleats; a row of buttons along each forearm.

Each item card picture is the kind's flat cut in the item's colors: the wide-sleeved robe and
dalmatic, the open banded robe of honour, the split coat, the lapped riding coat, the side-closing
wrap coat with its sash, the parted surcoat with arms, the hooded burnous, the quilted jack and the
fitted gown.

### Armour kinds

js/portrait_armour.js registers a painter for each declared armour kind. The body armours (mail,
scale, lamellar, brigandine and plate) paint at the over layer, at figure size (`figure` for the
body, `sleeves` for each arm) and at bust size (`shoulders`). The armoured feet (mailChausses and
sabatons) paint at the feet layer, in place of the built-in shoes. Each kind is its own
construction:

- **Mail:** a hauberk with long sleeves and a knee-length skirt split at the front. It has a
  close round neck bound in leather, cut low enough for a coif to sit over it.
- **Scale:** a coat of scales hung in rows, each row lapping the row below. It is bound in
  leather at the neck and hem and has short sleeves.
- **Lamellar:** rows of narrow lames laced across their upper part, with short sleeves. It laces
  shut down the wearer's left side.
- **Brigandine:** cloth over small plates, opening down the front and fastened by three strapped
  buckles. Rows of rivet heads show on the cloth when the item's art sets `studs`, and stitched
  rows otherwise. A preview with no item shows the rivets. It has short sleeves.
- **Plate:** separate plates on the torso, arms and legs:
  - torso: a breastplate with a medial ridge and a rolled neck over a mail standard, then a
    fauld of three hooped lames, two tassets and a mail skirt below;
  - arms: pauldron lames, rerebrace, couter with its wing and vambrace;
  - legs: cuisse, poleyn with its wing and greave.

  The leg plates are drawn only when the wardrobe garment leaves the legs bare. A floor-length
  garment covers them.
- **Mail chausses:** mail on the legs and feet, gartered below the knee and strapped under a
  leather sole.
- **Sabatons:** the foot covered in overlapping lames from the ankle to the pointed toe, with an
  ankle band.

The wardrobe's under layer shows where the period wore it. The figure recolours the garment under
a worn body item in the item's colours. Where an armour kind has a painter, the painter gives
that garment its own wardrobe cloth back and lets it show:

- the collar inside the armour's neck opening;
- the sleeve below a short armour sleeve, and the cuff at the wrist;
- through the split skirt of a hauberk, and below a short hem.

The plate arm shows the arming doublet at the joints. Each armour sleeve ends at a share of the
arm, measured along it, so the cut follows the pose. The hem's reach comes from the kind's
declared `silhouette.length`, and its sleeve from `silhouette.sleeves`. The brigandine declares
short sleeves. Until the layers compose their lengths, the garment keeps its own length under the
armour. A floor-length gown therefore still shows below a hauberk.

Mail rings and scales follow the cached-tile rule. Each mesh is drawn once per mesh, colour and
device pixel size into a small tile canvas, and the figure fills its outline from that tile as a
repeating pattern. No ring or scale is stroked on the figure. The cache holds at most 48 tiles,
drops the oldest first, and clears with `FB.clearPortraitCache`. A cold paint is therefore cold
for the tiles too. `FB.portraitArmour` reads the cache for diagnostics:

| Member | Returns |
| --- | --- |
| `kinds()` | the kinds the file paints |
| `tiles()` | the cached tile canvases |
| `tileKeys()` | the cache keys |
| `tilesBuilt()` | how many tiles have been drawn since load |
| `clearTiles()` | empties the cache |

Every painter calls the kit's `formShade` inside the outline it painted, then `variation` and
`finish`. Colours come only from the item's art and saved seed and from the wardrobe:

- metal from `metals`;
- lacing from `grips`, `leathers` or `cords`;
- brigandine cloth from `cloths` or `leathers`.

At icon size the bust shows the armour's colour without texture. Painting is pure and
deterministic.

The kinds the built-in item picture lacks also register an item picture (`itemArt`): scale,
brigandine, mailChausses and sabatons. Their texture is dropped below about six device pixels per
ten design units, so the outline still reads at small sizes. The brigandine picture shows rivets
when its art sets `studs` and stitched rows otherwise.

### Cloak and gloves slots

Cloak and gloves are equipment slots, the third and sixth of the ten. The figure paints a worn
cloak at its back and front layers and worn gloves in place of the bare hands; the bust paints a
worn cloak and no gloves. A worn cloak joins the figure's and the bust's visual key and worn
gloves join the figure's. An item worn in either slot names a figure kind declared for that slot,
and a cloak kind may also be worn by a body item, which the figure paints at the cloak layer. The
shipped cloaks and mantles (Wool Cloak, Fur Mantle, Armenian Kermes-red Cloak and Berber Burnous)
are cloak items, and a saved body-slot cloak moves to the cloak slot on restore
(docs/designs/state-and-saves.md, Figures and garments). Slot rules, the equipment screen and
technology impact are in docs/designs/items.md (Figures and garments, Cloak and gloves slots).

### Cloak and glove painters

js/portrait_cloaks.js registers a painter for each declared cloak and glove kind. A kind a mod
adds, or one this file does not paint, still draws nothing. Each shipped cloak and glove kind
also registers an item card picture (`itemArt`), so a cloak or gloves item's card shows the
garment instead of the generic emblem; the tablion cloak's panel is sized to show at bust size,
so it differs from the pinned cloak there.

Cloaks (`pinnedCloak`, `tablionCloak`, `semicircularCloak`, `furMantle`, `hoodedCloak`, `cape`)
register `back`, `front` and `shoulders` painters. The back layer is the whole cloak behind the
body, from the neck over the shoulders to the hem, so it shows beside the arms and legs; the front
layer is the drape over the body layers and under the sleeves; the bust's shoulders painter is the
same drawing as the front, so a bust shows the same cut, and its back painter sits behind the
shoulders. The cuts are a table keyed by kind: the rectangular cloak pinned at the right shoulder
(a round brooch; the front covers the chest and the left shoulder and its free edge falls down the
right side, and the tablion kind adds a trim-coloured rectangular panel on that edge), the
semicircular cloak pinned at the chest with a ring brooch, the fur-lined mantle (a fur band along
the free edges and hem, a fur collar and a two-disc clasp with a chain), the hooded cloak (the hood
lies behind the neck and a cowl rings the throat) and the short cape. The length comes from the
declared silhouette. The cloak's cloth is the worn item's `cloths` (else `leathers`), else the
wardrobe cloak rule's colour, else the body cloth; the trim is `trims` or `threads`; the clasp
is drawn in the item's `metals` (else gold), with a `gems` stone where the clasp has a boss. Fur
and mail surfaces are filled from small tiles cached per colour (at most 32), not stroked per
figure.

Gloves (`gloves`, `hawkingGlove`, `mittens`, `mailMittens`, `gauntlets`) register a `hands`
painter that draws both hands, since the layer replaces the bare hands: each hand in the form of
its side of the pose record (relaxed, fist, open, clasped, onBelt, onHilt or holding), with a
cuff at the wrist turned along the forearm. A hawking glove covers only the wearer's left hand
and leaves the right hand bare in the same form, drawn exactly as the bare hands stage draws it.
A gloved or mittened hand takes the hand form's own outline (Arms and hands from pose records),
so the glove never changes the hand's shape. Gloves keep the form's marks in the glove's line
colour; mittens keep only the thumb and palm lines. Plain gloves are leather (`leathers`) with a
short band cuff, mittens are wool (`cloths`) with a ribbed cuff and trim stripes across the
wrist, mail mittens are the same outline filled with a mail tile, and gauntlets are plate
(`metals`) with a flared cuff, lames across the back and rivets. A gripping hand's front is drawn
in the glove's colours and shaded as the gloved hand is, so the fist and the forearm are one
tone; a mitten's fist has one smooth inner edge and no finger creases. Leather and wool gloves
shade with the hand's cloth; mail and plate shade in their own metal, so the steel is not tinted.
The carried stage passes the worn gloves on the carried part (`gloves`),
and `FB.portraitGloves.grip` draws the front of a gloved grip over a carried item for the hands
the gloves cover; an uncovered hand keeps the bare front.

Every painter calls the three kit hooks: `formShade` inside the clipped outline, then
`variation` and `finish` decorations. A figure with no cloak or gloves consults neither
registry, so it paints the same pixels as before. The kit hooks and the hand outlines are the
only shared surface; the painters read the part's frame, body, pose and cloth and never the
engine's garment tables. The spec figure-cloaks-gloves paints every kind, every glove in every
hand form and two imported mods through the preview painter. Technology impact is none.

### Per-copy variation

`kit.variation` (js/portrait_finish.js) draws a copy's pattern, embroidery band, trim width,
collar, clasp and small cut detail from the typed table `FBDATA.itemVariation`
(data/item_variation.js), chosen by the copy's saved `visualSeed` and `motif` with `FB.noise2` and
weighted by its origin culture. The shipped tables cover the jack, paddedJack, robe, longTunic,
coat, dalmatic and gown kinds. A kind with no table adds nothing. Pattern fills come from cached
tiles, fine marks are skipped below fine quality, and the same choice is drawn on item cards
(docs/designs/items.md, Figures and garments). The portrait visual key gains a token only for a
kind with a table. Technology impact is none.

### Quality, rarity and wealth

`kit.finish` (js/portrait_finish.js) reads the typed records of `FBDATA.itemFinish`
(data/item_finish.js). A worn item's quality and rarity select marks (a dye wash, patches and a
frayed hem on plain gear at the lowest ranks; stitched, embroidered, furred and gilded edgings,
stone rows and a rayed medallion as quality and rarity rise), and a wardrobe garment worn with no
item to replace it takes a record by the wearer's rank tier, 0 to 7. The standing figure's body
layer calls the hook for every body item and wardrobe garment and a registered painter calls it
at bust size. The hook skips items carried in the hands. Finish reads only the part and its seed:
it changes no value, effect, eligibility, save or technology gate. Technology impact is none.

### Regional dress

The West, East and South wardrobes dress the whole household with the wardrobe rule keys: women
below royal rank wear a declared gown, robe or regional dress and girls a gown, boys a tunic or a
child's coat, and a newborn heir no longer stands in court dress. Every wardrobe lists `under` and
`cloak` rules by station and an `over` rule where the period shows one, all naming declared kinds
(the undertunic and chemise, the surcoat, the 'aba and the Berber burnous, and the pinned,
semicircular, tablion, hooded, cape and fur-mantle cloaks). A wardrobe rule cannot read marital
status, so age stands in for it: a woman wears a covering from 20 (West and South) or 22 (East),
and a younger woman a fillet, a bare head or, in the royal house, a circlet. Dress with no
declared kind is approximated with the nearest one: the Roman palla and the Norse and Gaelic
women's wraps use the semicircular and pinned cloaks, the Byzantine kamelaukion resolves as
imperial headwear and the skaranikon as a cap or a circlet, the South head-wraps as the kerchief
and the taylasan as the scholar's cape (which also dresses non-monk Christian clergy men in the
Abbasid, Andalusi and Seljuk wardrobes, because a rule cannot exclude a faith), and the litham has
no shape and is not drawn. West wardrobes gain a fallback for rank 3 under the late antique
ladder. Technology impact is none.

### Carried items on the body and larger insets

A hand item is drawn on the standing figure's body as well as in its inset panel.
`FBDATA.itemCarry` (data/item_carry.js) names, per item art kind, where and how it is carried;
js/portrait_carry.js paints it from the body frame fields and the pose anchors. The placements are
hip (sheathed), belt, arm, back, held, grounded and across; a pose that anchors the item's hand
with a gripping hand takes the item out of its rest placement into the hand. A shared two-handed
item is drawn once, a tall gripped item slides through the hand to fit between the ground and the
top of the head, and the ground limit wins for a spear too long for both. The inset boxes are 78
design pixels and scale each picture by its kind's extent. The record, the placements and the
`itemCarry` mod key are in docs/MODDING.md (Carried items on the body and larger insets) and the
presentation in docs/designs/items.md. Technology impact is none.

### Lazy figure loading

The four figure-only files of the lazy boundary (js/portrait_anatomy.js, js/portrait_poses.js,
js/portrait_figure.js and js/portrait_carry.js) are not part of boot and no page request names
them until the first figure paint. index.html keeps one hidden anchor per file
(`a[data-figure-source]`, in that load order) in place of a script tag: the deployment stamp
and the offline precache list read `href="js/..."` attributes, so they stamp and cache the
files exactly as they do js/ui_modals.js, and `file://` and the itch iframe resolve the anchor
to the same absolute URL. The loader is `FB.figureFiles` in js/main.js (`ready()`,
`status()`, `requests()` and `load(callback)`). It appends the scripts one after another so
each finds the one before it, shares one load among every waiting canvas, resumes at the
failed file on a retry, and treats a page that already carries the scripts as ready with no
request.

FB.paintPaperDoll (the paper doll loading region of js/portrait.js) is the only entry. When the
files are not ready it paints a faint silhouette placeholder, marks the canvas
`data-figure-loading="true"` with `aria-busy`, leaves it unstamped and asks the loader; on
arrival it paints the figure into the same canvas, but only if that canvas was not painted
again for something else meanwhile. A failed load marks the canvas `data-figure-loading="failed"`
and the next paint of it asks again. The equipment sheet and the death screen reach it through
FB.paintFaces and their own call, so both show the placeholder and then the figure. Once the
files are ready a paint needs no request, and the figure pixels are the same as when the files
loaded with the page. Callers that need the figure synchronously (the preview painter, tests)
wait for `FB.figureFiles.load` first: until then FB.portraitShapes.preview has only the bust
layers and a figure look or visual key has no pose. No game screen asks for either before a paper
doll paint. The bust never touches the loader and reads nothing the figure files install.
Technology impact: none, since this is loading only.

### Children and infants

Children take their own proportions and infants their own figure; faces and adult figures are
unchanged.

Child proportions. fullBodyFrame (js/portrait.js) names its child factors: childHeight (the
figure's height in heads), childLimb (leg length), childGirth (body and limb widths), childRound
(a fuller waist), childHand and childFoot. They are driven by two things: maturity (the existing
head and neck growth) and kid, how far a character is from grown, which is 1 up to age 2 and falls
smoothly to 0 at age 16. At kid 0 every factor is exactly its adult value, so a character of 16 or
more paints the same figure as before. At kid 1 the figure stands about 13 percent shorter in
heads, so the head is a larger part of the body, with legs 14 percent shorter (the hip sits lower
and the knee follows it), body and limb widths 12 percent narrower, a waist 20 percent fuller so
the torso is rounder, hands 8 percent smaller than the youth scaling already gives and feet 16
percent smaller. Children are never fit-zoomed, so a smaller child stands smaller in the frame.

Infants. A character younger than FB.figureChildren.infantAge (2 years, whole years of age from
the birth year; the same helper, FB.figureChildren.infantOf(state, character), feeds the equipment
sheet) is an infant. The figure frame drops the standing figure: paintFigureBody calls
FB.portraitAnatomy.paintInfant instead of FB.portraitFigure.paint, so no legs, feet, arms, hands,
sleeves, garment layers or belt are drawn, and the hand-item insets are skipped. What is drawn is
one cloth bundle from the base of the neck to the ground line under the head, 3.4 heads tall in
all: swaddled in a pale linen tinted by the wardrobe colour with a crossed wrap and two binding
bands at age 0, in a carrying cloth in the wardrobe colour with a trim band over one shoulder, a
knot and a gathered foot at older infant ages. The bundle takes the form shading hook like any
body. The descriptor loadout for an infant's figure is empty, so worn gear never reaches the
figure or the visual key; the bust is unchanged. The age is already in the visual key.

Presentation. The equipment sheet (equipmentSheetHtml in js/ui_panels.js) shows, for an infant, a
card above the slot grid with the face line "{name} is too young to equip gear." and the standard
? Details disclosure and tooltip carrying the reason and the age at which the slots open
(selector data-equip-infant, the card's button has aria-disabled and no action). All slot buttons,
Equip Best and the barber are disabled, and the generic "Choose a slot" note is omitted.

Limits. The infant age bound is one field (FB.figureChildren.infantAge in js/portrait.js, read by
the painter and the equipment sheet), not a data table or a mod field. Equipping through other routes (the Equip Best action, a direct slot
call) is gated only on the sheet.

### New cloaks, gloves, garments and armour

The West, East and South item files carry a labelled block of worn pieces (27, 25 and 23) that
name declared kinds and the cloak and gloves slots; the regional pieces, their dates and their
technology gates are in docs/designs/items.md (Figures and garments, New worn items by region).

### Figure coverage and the paint budget

The figure gallery spec paints the real pipeline at figure and bust size and checks every declared
kind, the wardrobes of every West, East and South culture at twelve bookmarks for eight personas,
every new regional item, every pose with and without hands and carried items, and the layer order.
It fails on a kind that still draws its fallback, a kind or item that renders like another, a
painter that skips the `formShade`, `variation` or `finish` hook, a layer hidden by one above it, a
hand form detached from its arm and a carried item outside the figure, and attaches contact sheets
for visual review. The under layer has no bust frame, so the gallery skips bust checks for under
kinds, and an under-kind item such as the Slavic embroidered shirt does not show on the bust.

The paint budget is held by tests/e2e/specs/figure-paint-budget.spec.js. Each median (cold
figure paint, cold bust paint, boot to title, boot script time) is divided by the median of a
fixed calibration drawing timed in the same run, which never changes with the game, so a slower
or faster runner moves both and does not decide the result. Fixed millisecond limits failed on
slow runners even for unchanged code. The limits sit at the highest ratio measured across three
runners, plus half again for the figure (room for more figure detail) and a quarter
for the bust and boot (the remaining spread between runners, about six to fifteen percent). The
first recorded medians, before the figures and garments work, were a 3.75 ms figure and a 2.55 ms
bust at pixel ratio 1; the figure now costs about 2.5 times that. The figure-only files load on
the first figure paint (Lazy figure loading).

After the timed rounds the spec also reports a stage diagnostic (figure-stages-dpr1 and
figure-stages-dpr2), held to no limit. It paints each figure one body layer at a time through the
pipeline's single-layer view, makes the canvas finish after each layer, and reports the median
time of the figure state, each layer and the rest of the paint (head, neck, inset panels and the
copy to the target), each stage's share, the same per character, and the canvas calls (save,
clip, fills, strokes, gradients, patterns, path segments) each stage makes. The forced finishes
add work, so the stage times rank the stages rather than add up to a plain paint. It is the
baseline for work on figure paint cost.
