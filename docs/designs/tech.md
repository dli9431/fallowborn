# National technology

Existing-court adoption

Adopting an existing ruler moves that court's technology record to the player
key with its actual completions, exposure, projects, priorities and reserve. It
marks the existing historical seed as complete through historicalSeeded, the
same marker used by ordinary player nations. Matching restoration therefore
does not seed the adopted court again or add later historical knowledge. No
knowledge is granted by adoption, and the saved record and envelope keep their
existing format. The combined 634 ruler/start and restoration cases cover both
adopted courts and ordinary household controls.

Composed catalogue

The catalogue retains its 187 original technology ids and their 37 corrections across the foundation, learning, civic/military, maritime, wind and transmission supplements. Feltmaking and Regularized Bookhands bring the total to 189. The original entries keep their costs, scalar effects and capability grants; their regional adoption pairs are unchanged except for the five transmission changes and earlier foundation emergence described below. National caps remain unchanged. Source maps retain one correction owner per id; JSON uses the ordinary tech root. Fresh historical knowledge closes the effective graph, while matching saves retain completion, exposure and partial projects without reseeding. The composition and its independent construction/property boundaries are documented in docs/research/technology-and-buildings.md.

Material and bookhand refinements

data/technology_early_refinements.js adds feltmaking and bookhand_standardization through the existing literal supplement format. Feltmaking costs 20, has no prerequisite and contributes -0.005 to the ordinary additive enterprise cost modifier; the enterprise cost factor still has a 0.55 floor. Regularized Bookhands costs 50, requires scriptoria and classical_grammar and adds 0.005 education within the existing 0.20 national cap. Neither adds a building, research slot, capability grant or prerequisite on another technology.

Each refinement has its own soft technology-impact review. Ordinary crafts, shelter and enterprise setup remain available without feltmaking. Ordinary literacy, copying, education and Scriptoria remain available without bookhand_standardization. The writing refinement describes specialist practice within different scripts rather than a universal alphabet. Evidence bounds, regional simulation schedules and source limits are recorded in docs/research/early-refinements.md.

Fresh historical seeding includes the two additions under the unchanged adoption and prerequisite rules. At 867 Feltmaking completes for eight named traditions plus the default schedule; Regularized Bookhands completes for none. At 1066 Feltmaking completes for all ten named traditions and the default schedule; Regularized Bookhands completes for six named traditions. Existing campaigns retain their actual knowledge, exposed entries, projects, progress and property; loading never adds these completions by historical date. Both remain ordinary research choices. Independent refinements-felting.json and refinements-bookhands.json imports exercise different prerequisites, prices, windows and effects through the existing Mods flow and exact saved-content checks.

Paper and royal-order transmission

data/technology_transmission.js supplies the sole complete supplemental paper_making definition. Its Persianate emergence/widespread pair is 650/800 and its Islamic pair is 750/950. The existing learning correction owns paper_scholarship's Islamic and Persianate pairs, both 800/1000; the existing civic/military correction owns capitularies' Latin pair, 700/800. All other fields and adoption pairs retain their previous values. These are broad simulation schedules, separate from attestation and physical manufacturing permission. Mixed traditions retain the earliest-emergence whole-pair selector, with widespread adoption breaking equal-emergence ties.

Fresh 867 knowledge can additionally complete paper_making for a Persianate sovereign and capitularies for a Latin sovereign, subject to existing exceptions and prerequisite closure. Their existing research 0.1 and levy 0.01 effects retain the national caps. No other existing id gains or loses completion at 867 or 1066 under single-tradition historical seeding. Matching saves retain partial research and property without historical reseeding. Adoption timing alone introduces no separately gateable capability or technology-impact entry. Source ownership, alternative JSON schedules and evidence limits are documented in docs/research/knowledge-transmission.md.

Wind-powered milling

data/technology_wind.js preserves the windmill id, water_power prerequisite, cost 100, effects, unlocks, capabilities and every inherited adoption pair. Wind-Powered Milling distinguishes eastern vertical-axis mechanisms from later western post mills; the attestation envelope is 900-1200, a rounded evidence bound rather than an invention year. The building's independent inclusive 1150 construction permission does not prevent earlier knowledge or remove saved completions and projects. Fresh historical knowledge still uses the ordinary graph and adoption policy; restore does not reseed it. Source limits are in docs/research/windmills.md.

The existing building_windmill review remains soft with windmill, with ordinary grinding and watermills as baseline alternatives. The physical date boundary has impact none under the existing construction_applicability review, and adds no discovery. This changes no capability grant or national cap.

Manuscript learning and care

data/technology_learning.js preserves six ids, costs and effects, while separating manuscript learning from paper. Its two Paper Scholarship adoption changes are described above. Scriptoria unlocks Library; Paper Scholarship remains an independent efficiency refinement. Universities requires scholarly_networks and scriptoria, Advanced Legal Studies requires scholarly_networks and written_law, and Scholastic Method requires scholarly_networks and translation_schools. Translation Networks asserts no single academy. Canon law retains legal_studies/scriptoria requirements. Fresh historical seeding closes the effective graph and honors omissions; restore retains completed knowledge without reseeding or retroactive prerequisite awards. No technology, research slot or capability grant is added.

Technology impact manuscript_library_access is soft with scriptoria: an optional paid physical library supplies capacity while ordinary learning and copying remain available. charitable_guesthouse is none: authority, funding, upkeep and shared county capacity govern modest hospitality. building_hospital keeps its soft hospitals interaction with ordinary care and a modest guesthouse as baseline; care_foundation uses the existing construction_group_limits conservation rule. building_cathedral retains hard ribbed_vaulting for optional monumental vaulting, with temple and ordinary worship as fallbacks. No building grants an institutional office or qualification. Evidence and retained numerical values are in docs/research/learning-and-care.md.

Commercial and siege catalogue corrections

data/technology_civic_military.js supplies complete literal replacements after the base catalogue. annual_fairs requires urban_markets, without a mandatory merchant-guild prerequisite. siege_engineering requires geometry, without completing torsion_artillery merely to express generic engineering competence. Costs, attestation windows, effects, unlocks and grants remain unchanged. Adoption pairs retain their inherited values except for the Latin capitulary transmission correction described above. The castle, relay, capitulary, assay and care descriptions distinguish organized refinements from first inventions, operating institutions and public rights. The source discussion and limits are in docs/research/technology-civic-military.md.

Fresh campaigns apply the current graph through the ordinary historical policy and complete/expose/omit closure. Omission of a genuine prerequisite still blocks its descendants. cultures/notCultures restrict project selection, independently of historical seeding and prerequisite completion. Existing completed knowledge, partial projects and property retain their saved identities, with no reseeding for this catalogue correction. No independently gateable capability or new grant is introduced, so the graph and description cleanup adds no technology-impact ledger entry. The separate equipment, fort, construction and political authority gates remain in force.

Maritime consumer corrections

data/technology_maritime.js retains all eight maritime records' costs, prerequisite graphs, numeric histories, ten-tradition adoption pairs, effects and capability grants. Clinker construction remains a specialized hull practice; its mortise_tenon_shipbuilding prerequisite is retained pending specialist evidence. Celestial navigation and written sailing directions describe optional refinements rather than requirements for every voyage. Discovery moves enterprise:fishing_boat_business from knarrs to coastal_piloting, and building:arsenal from dry_docks to harbor_works. No transport capacity, fleet, route or physical installation is granted by these moves.

Technology impact building_arsenal remains hard, now with harbor_works and ordinary boat work, maintenance and travel as fallback. commercial_fishing is soft with coastal_piloting: the optional paid enterprise expands commercial capacity while ordinary household fishing remains available. decked_fishing_capacity is hard with harbor_works, retaining the unupgraded boat as fallback; fishing_flotilla_organization is hard with naval_levies, retaining the decked boat. These last two separately review the fishing levels formerly included in enterprise_upgrades; that general review retains the other expansion requirements. Costs, qualified staffing, ordinary authority and upkeep still apply, and completed property and upgrade levels remain grandfathered. Source limits and simulation choices are in docs/research/technology-maritime.md.

Religious catalogue eligibility

faith_catalogue_availability has technology impact none. Dated religious identity and eligibility for community, household, ruler and institutional consumers are social authoring conditions, independent of discovery. Existing communities and projects retain their identities when their authoring window ends. The declaration adds no research unlock, institutional capacity, population transfer or advancement reward; see docs/designs/religions.md.

Household estate, commercial, military and learned service each have a **none**
impact review. Useful personal work and promotion depend on experience, skills,
Standing and (for senior literate offices) Lettered. These social appointments
remain available without national research. They confer neither a professional
license nor an independent army; existing career and military gates still apply.

## County progression (Phase 6)

county_investiture, county_challenges and county_recognition each have a **none**
review. Land, claim/authorization, ordinary military victory and political costs
govern these independently available capabilities. Fabricating a local claim is
extended to landed barons without a new gate. Revocation/restoration extends the
existing **none** settlement_lordship review. No research blocks recovery.

## Settlement founding (Phase 5)

`settlement_founding` is reviewed as **none**. Ordinary Gentry chartering has no
research prerequisite; it requires an unused development-unlocked slot, construction
funding, time and investiture resources. Soft settlement-administration capacity
and individual building gates continue to govern the resulting holding.

Phase 4 extends the existing settlement_lordship none review to concrete
petitions, voluntary grants of personally held baronies even under another count,
and military land rewards. These are ordinary
political rights. Autonomous delegation and baron development apply the same
rights, administrative capacity and existing per-building technology gates;
there is no new research prerequisite for granting land or routine development.


## Settlement administration (Phase 3)

`settlement_administration` has a **soft** impact review. Direct settlement capacity
is two plus one per five Stewardship plus existing national `domain` technology
bonuses. Professional Bailiffs and Royal Chancery expand both direct-county and
direct-settlement capacity, disclosed together in technology effects. Player and
AI holders retain all holdings above capacity; each excess settlement multiplies
personal territorial income and troops by 0.85. County capacity penalties are
separate; incoming vassal contributions are exempt from both. There is no hard
research gate on baseline ownership or recovery from overextension.

Physical library/university research is included once in sovereign seasonal research,
including delegated sites. It is no longer also credited in the player's seasonal
building loop. Library construction uses scriptoria rather than paper scholarship; each physical asset still contributes research only once.


Hereditary ownership and county authority remain baseline political relationships
under the `settlement_lordship` **none** review. Capacity is the separate soft
interaction above; founding remains pending Phase 5.

Knightly equipment uses matching production gates across Head, Body, and Feet:
Mail Coif, Knightly Mail Hauberk, and Mail Chausses require `mail_hauberks` and 1200;
Knightly Bascinet, Knight's Plate Armor, and Plate Sabatons require `plate_armor` and
1400. The three added definitions each have a hard technology-impact review, with
Turnshoe Boots and Nasal Helm as ungated alternatives. Production dates are separate
from technology research windows. Existing possessions and materialized offers remain
usable. See [items.md](items.md) for shared regional restrictions and balance.

Technology belongs to sovereign nations, not dynasties. It models durable knowledge and
institutional practice from inherited late-antique foundations through the medieval
diffusions of 375–1300. The campaign remains playable after 1300: projects do not acquire
hard calendar locks, exposure continues, and the historical cost curve becomes a catch-up
discount rather than stopping.

The live catalogue is FBDATA.tech, composed from data/technology.js and its supplemental files. It contains 189 entries in a directed prerequisite graph across seven built-in domains:

- agriculture and animal power;
- crafts, materials, and industry;
- commerce, transport, and infrastructure;
- learning, medicine, and natural knowledge;
- governance, law, and institutions;
- warfare and fortification;
- seafaring and navigation.

Every core definition has `domain`, `cost`, all-of `req`, optional any-of `reqAny`,
`history.attested`, `history.adoption`, a localized `desc`, `unlocks`, and `fx`. The
research catalogue and bibliography are in
[../research/medieval-technology-catalogue.md](../research/medieval-technology-catalogue.md).
The validator rejects unknown domains or traditions, malformed or reversed dates, missing
prerequisites, cycles, invalid effects or unlock references, and bad bookmark seed
overrides.

Agricultural foundations and machinery

data/technology_foundations.js supplies nine complete replacements after the base catalogue. Seed Selection and Stored Hay use [1,900] evidence ranges, and Water-Powered Stone Sawing uses [200,1100]. These rounded bounds acknowledge ancient testimony without dating invention, local continuity or a standing installation. Their explicit base costs stay 50; every inherited regional adoption pair remains unchanged. See docs/research/technology-foundations.md for the evidence and limitations.

Water Power includes direct rotary drive and geared applications. Expanded Powered Milling represents a later application and organization refinement. Organized Legume Rotation retains its three_field dependency for that coordinated program; ordinary legume cultivation is older. Heavy Plough, Improved Husbandry and Selective Stockbreeding describe optional systematic improvements rather than permission for basic farming or animal care. All nine retain their prerequisites, numerical effects, unlocks and capability lists. This catalogue correction adds no separately gateable capability and therefore no technology-impact ledger entry.

The earlier evidence changes the existing soft research-cost curve before regional emergence. It does not automatically complete knowledge: fresh historical seeding still follows adoption dates, explicit realm exceptions and prerequisite closure. The nine corrections preserve released starting-knowledge closure because none of those inputs changes. Saved completed ids, progress and property retain their existing meanings, and restore does not seed from current evidence dates. Culture selection restrictions apply to starting research, independently of historical seeding; a realm with several technology traditions still uses the earliest complete adoption pair.

Runtime mods may add or replace `techDomains`, `techTraditions`, and `tech` entries by id.
Domain `order` is authoritative for catalogue grouping; domain and tradition names use
structured-data localization with authored-English fallback. `techCaps` is also moddable:
scalar entries merge directly, while `costFloor`, `units`, and `aiUnits` merge by their
members so focused overrides preserve unrelated caps. All cap values are finite and
non-negative.

## National records and sovereignty

Every realm may retain a dormant record in `state.realmTech[realmId]`:

```js
{
  completed:[],
  exposed:[],
  active:[],
  progress:{},
  reserve:0,
  priorities:{}
}
```

All lookups resolve through `FB.techRealmId`/`FB.topRealm`, so vassals use their
sovereign's knowledge and contribute research to that national pool. Changing fealty
changes the knowledge currently available to a vassal without erasing either sovereign
record. When the player's landed realm is first formed, its dormant record receives one
regional historical seed and records `historicalSeeded:1`; this happens even while the
realm is a vassal, so later independence resumes a valid baseline rather than an empty
technology record. Restore applies the same one-time repair to affected saves. A restored
or newly independent realm then resumes its dormant record.

Absorption and secession merge completed and exposed sets by union, partial progress and
reserve by maximum, and compatible active projects up to the surviving realm's slot
count. The maximum rule prevents research once shared by two polities from being
duplicated by separation and reunion.

Knowledge and exposure are permanent. `FB.hasTech`, `FB.techExposed`,
`FB.techRequirementMet`, and `FB.hasTechUnlock` are the normal gameplay queries.

The Land tab summarizes the effective sovereign's completed knowledge as a
0–10 **Technological development** rating: completed entries still present in
the loaded `FBDATA.tech` catalogue divided by the total loaded catalogue,
multiplied by 10 and rounded to the nearest integer. Exposed and active but
incomplete entries do not count. This is a compact comparison display only;
technology's gameplay effects continue to come from its individual unlocks and
`fx`.

## Traditions and bookmark seeding

Technology traditions describe overlapping routes of transmission, not mutually
exclusive civilization levels. The built-ins are Latin West, Byzantine, Islamic
Mediterranean, Persianate, Slavic, Nordic, Steppe, Baltic-Finnic, Caucasian, and Northeast
African. A realm may have more than one.

Built-in culture membership follows the culture catalogue: Norman, Occitan, and Lombard
join Latin West; Rus joins Slavic; Khazar joins Steppe; Finnic and Sámi join
Baltic-Finnic; Syriac joins Byzantine; and Coptic joins Northeast African. These are
knowledge-transmission defaults, independent of the culture-affinity traditions used by
conversion. Bookmark realms may still author overlaps when a court crossed several
routes of transmission.

`techTraditions` and `techSeed:{complete,expose,omit}` may be authored on a bookmark realm.
Otherwise traditions derive from the capital/ruler culture and religion. A campaign-created
culture's changed learning doctrine is not treated as nationally established from its ruler
alone: it replaces the inherited route only when the branch is dominant in a baron's exact
home settlement or in a higher ruler's capital county. On a fresh
bookmark, `FB.seedRealmTechnologies`:

1. completes entries whose regional widespread-adoption date has passed;
2. exposes entries whose regional emergence date has passed;
3. applies authored complete/expose/omit exceptions; and
4. closes completed entries over all required prerequisites.

This produces distinct 867 and 1066 starting knowledge for Byzantine, Islamic, Latin,
Nordic, Slavic, Steppe, and other realms without treating a single calendar as universal.

Steps 1 and 2 are the era's starting-knowledge policy. Each era's `technology` slot
(data/eras.js) names the years its technology content supports (`from`, `to`) and a
`startingKnowledge` policy registered in `FB.techStartingKnowledge`; seeding asks the
campaign's stamped era (`FB.eraTechnology`), and the authored exceptions and the
prerequisite closure apply after the policy. The one registered policy, `historical`,
is the regional-adoption rule above; all three shipped eras use it, and at 476 it yields
the inherited late-antique foundations, whose regional adoption precedes that year.
The shipped windows are 476–649 (late_antique), 650–999 (early_medieval) and 1000–1300
(high_medieval).

`FBDATA.techCoverage` (375–1300) records the years the catalogue's attested and
regional windows are authored for. Bookmark validation rejects, with a named error, a
start year outside that coverage or outside its era's technology window, and a realm
`techTraditions` entry or `techSeed` reference the catalogue does not know. A start
before 375 or after 1300 therefore needs its technologies authored first rather than
being seeded from windows nobody wrote; this also applies to an older mod bookmark
without a declared era. Era data validation requires each technology window to lie
inside its era and inside the coverage, and the policy to be registered. Eras and the
coverage are engine tables, not runtime-mod roots.

Earlier catalogue coverage

The shared catalogue supports historical seeding from 375. The existing era
technology windows remain separate validation requirements; coverage alone does
not register or activate a bookmark. Seven retained foundations have earlier
regional emergence: quern_stones, surgical_instruments, census_records,
land_registers, tax_assessment, bureaucratic_offices and torsion_artillery.
Their 50 changed pairs retain every widespread date and the relative ordering
used to choose a whole pair for mixed traditions. Consequently all fresh 476
and later completion, exposure and empty project records remain identical.
Earlier contact exposes research rather than granting a facility, office,
equipment or completion. Existing national caps, base costs and cost floors stand.

The normal prerequisite closure and complete/expose/omit exceptions apply at
375–475. Matching current-content campaigns retain their actual knowledge and
partial projects without reseeding, including through repeated save/load.
This is historical timing data, with no new independently gateable capability
or technology-impact decision. The exact pairs, retained windows, consumer
audit and evidence qualifications are in
[technology before 476](../research/technology-before-476.md).

## Soft historical cost

Prerequisites are hard. Dates are not. `FB.techCostBreakdown` starts from the authored
base cost and applies the sovereign's regional historical window. Core default base costs
rise by first-attestation era: 20 before 476, 50 for 476–799, 100 for 800–999,
150 for 1000–1149, and 200 from 1150 onward. The full curve keeps even a dedicated
scholarly realm's remaining catalogue a multi-generation undertaking, while historical
and exposure discounts still let lagging nations catch up.

```text
before first attestation:
  4× + 1× per additional 50 years early, capped at 8×

attestation → regional emergence:
  linear 4× → 2×

regional emergence → widespread adoption:
  linear 2× → 1×

after widespread adoption:
  linear 1× → 0.7× across 300 years, then a 0.7× floor

permanent exposure:
  multiply the resulting cost by 0.65
```

The main catalogue groups entries by domain and leaves dates off the scanning view.
Each technology's data icon supplies the catalogue, active-project strip, detail title, and
Guide. Coinage, mint assay, tax assessment, scutage, stone sawing, iron-tired carts,
anatomy texts, siege engineering, trebuchets, vegetable tanning, and legume rotation
use older money, tool, gear, book, artillery, ox, and plant symbols in place of
newer emoji that can render as missing-glyph boxes
on older system fonts. This is presentation only, with no technology-impact entry.

Each detail sheet displays the attestation and regional-adoption windows alongside the
effective research cost, exposure discount, and remaining progress. The historical and
exposure multipliers remain engine inputs rather than UI arithmetic. A far-ahead project
is therefore possible but expensive. Eligible and active projects also estimate completion
seasons from remaining progress, current research rate, the active-project share, and any
reserve the project would receive on the next seasonal distribution. The estimate does not
include time spent completing missing prerequisites and may shorten when another active
project completes.

The detail sheet's compact **Research details** disclosure identifies the sovereign
nation and vassal-wide scope, effective research setup cost, occupied slot while active,
concrete effects and unlocks, allegiance-based access rule, and permanent completion.
Roomy desktop layouts present that seven-field audit as a hover/focus tooltip; touch,
tablet-width, and short layouts expose the same content through the card's inline `?`
button. Historical dates, exposure, progress, and clickable prerequisites remain visible
as separate supporting rows.

Catalogue discovery is generated from the same definitions as the detail sheet.
The text index includes localized names and descriptions, domain names, concrete
scalar-effect labels, reverse `requiresTech` consumers, and typed unlock labels.
Thus a content search such as **Workshop** resolves to **Horizontal Loom** without a
second hand-authored lookup table. Catalogue rows expose the matching effects and
unlocks and label `req` as **Requires all** and `reqAny` as **Requires any one**.
Locked enterprises and deeds remain visible in their contextual pickers and open
the missing technology directly.

Career discovery includes both levels of learned practice. Manuscript Codex, Herbals,
and Bureaucratic Offices unlock Scholarship, Medicine, and Administration respectively.
Reverse discovery also scans each learned career's `specializations` table, so Notarial
Contracts, Professional Bailiffs, Court Physicians, Compound Pharmacology, Scriptoria,
and the Astrolabe detail which specialty examination they make available.
It also scans every enterprise definition's `upgrades` array. An expansion therefore
appears as a reverse unlock on the exact technology that gates it, while the owned baseline
enterprise continues operating at its completed level. The prospective-impact ledger
records enterprise upgrades as hard-gated and local enterprise hiring as an ungated
baseline labor contract.

## Research slots, reserve, and completion

A sovereign begins with one slot. `scholarly_networks` unlocks the second and
`universities` the third. Display names can use religion-sensitive variants such as
universities, madrasas, and colleges without changing the saved id.

There is one national research pool. Each season `FB.techSeason` calculates:

```text
2 + min(4, realm development × 0.04) + completed research bonuses
  + active household research establishments
```

The total, including reserve, is divided evenly among active projects. Each project's
share is applied independently; completion overflow returns to reserve. If fewer slots
are occupied, unused research remains reserve. Direct `research` effects, building
research, and Patronize Scholars enter the same pool.
The effective national realm also receives the active ruler household's flat `research`
effect. A vassal ruler therefore supports the sovereign research pool they use, while a
demoted scholarly household contributes nothing. Once purchased, a ruler-grade level is
grandfathered if the household later joins a realm that lacks its purchase technology.
Patronize Scholars contributes `2 + min(3, Learning / 10)` research per season, capped at
5, in exchange for its continuing focus and gold cost. It accelerates a national project
without overwhelming the passive realm rate or the historical cost curve.

Only a sovereign player chooses projects. Player automation may select the cheapest
eligible technologies or prioritize one domain. A domain preference fills from that
domain first and falls back to the cheapest eligible projects elsewhere, so cross-domain
prerequisites cannot leave slots idle. It fills open slots immediately and after each
completion, deterministically and without consuming random rolls.
The sovereign may pause an active project without losing its accumulated progress. If every
slot is occupied, choosing another eligible technology opens a switch picker for the project
to pause. With automatic research enabled, a separately paused project is protected from
immediate reselection and the resulting open slot is filled according to the selected
automation mode; an explicit switch replaces the chosen project directly.
An incomplete inactive technology may be placed in the `researchTech` protection scope
from its detail sheet. Player automation omits protected entries in either selection mode;
AI selection and vassal advocacy do not consult the player household preference. The
technology remains visible and manually selectable, and an explicit manual start clears its
protection before the project is added to a slot.

Dedicated technology UI follows `FB.techUiRelevant`: Freeholders, Gentry, and landed rulers
receive the catalogue, Land rating, Guide catalogue, contextual
detail links, and direct modal routes. Freeholders and Gentry may read their sovereign
nation's projects, completed knowledge, effects, and requirements; they receive no
research, advocacy, or research-automation controls. Serfs do not receive these routes.
The Ongoing commitments research row appears only for independent rulers who control
their national projects and policy. Common households and vassals retain their other
technology routes, including existing vassal advocacy, without this commitment row.
This is presentation of existing national knowledge, with no gameplay eligibility
or research change, so the technology-impact ledger's presentation exemption applies.
When opened from a contextual requirement or tooltip
(such as a settlement fort upgrade requirement), `UI.showTechDetail` preserves the caller's
return context so that the **Back** button and project completion return directly to the
originating modal rather than falling back to the national technology catalogue. All households
still receive the exact technology name in a locked household requirement, since national knowledge
continues to govern careers, education, standards, and enterprises even though the
household has no research authority.

AI sovereigns fill every slot and use saved RNG to choose from a weighted score. Exposure,
affordability, historical currency, ruler traits, contextual military/economic needs,
and useful unlocks raise that score; projects still at 4× or more receive a strong
penalty. A seasonal pass builds each AI realm's eligible-project and scoring context once;
additional open slots reuse that context because selecting a project does not change
completed knowledge, research rate, or historical cost.

## Exposure and diffusion

On the first day of each year, every sovereign can gain permanent exposure to knowledge
it has not completed. Exposure may precede the prerequisites needed to research it;
`FB.techDiffusionChance` combines:

- 12% when an adjacent or strait-connected sovereign knows the entry;
- 15% when an ally knows it;
- 20% from a wartime opponent for warfare/fortification entries, 5% otherwise;
- 4% when another sovereign sharing a technology tradition knows it;
- 3% through the broader same-faith scholarly and commercial network.

The combined annual chance is capped at 50%, and all rolls use the saved game RNG.
Exposure is not completion: it is a durable contact record and the 0.65 cost multiplier.
The annual pass snapshots sovereign records and contact networks once, then preserves the
realm/technology iteration and RNG-roll order while evaluating diffusion from those
snapshots.

## Vassal advocacy

A tier-3+ vassal with at least 40 Standing with the liege may advocate one currently
prerequisite-valid technology per year. Advocacy costs 20 gold and lowers Standing by 15. The
priority lasts four years or until the liege selects or completes the entry, multiplies
the AI selection weight by six, and never interrupts an active project.

## Gameplay effects and caps

### Prospective technology-impact review

The completed post-revamp audit ends at `v1.127.1`. `FBDATA.techImpactReviews` is the
forward-only authoring ledger: each independently gateable capability added or materially
expanded afterward records `mode:'hard'|'soft'|'none'` and a rationale. Hard and soft
entries name valid technology ids; hard entries also name a meaningful fallback. None
entries name no technology. `FB.validateTechnologyData` validates this structure and its
references. Runtime mods may add review entries under `techImpactReviews.features`, but
arbitrary mod code is not required to classify itself. The ledger documents the decision;
the owning definition's `requiresTech` or consumed `fx` remains runtime authority.

Technology should change how the player acts more often than whether they can act. Across
future additions, roughly 15â€“25% hard, 35â€“45% soft, and the remainder none is a review
target rather than a validation quota. A hard gate is appropriate only for a specific,
historically legible dependency with an optional capability, a worthwhile baseline
alternative, reasonable player influence through research or advocacy, a visible exact
lock, and grandfathering. Core progression, recovery, and personal/social play should
normally be soft or none. Prefer an existing underused innovation before adding a node;
every new node must immediately expose a consumed effect or unlock.

Pure fixes, numeric tuning, localization, presentation, accessibility, tooling, and
refactors need no ledger entry unless eligibility changes. An expansion updates the same
entry or adds one for a separately gateable option. This procedural rule catches omissions;
the validator can verify a declaration but cannot infer that arbitrary JavaScript introduced
a semantic feature.

AI consolidation-first conquest planning is recorded as
`ai_dejure_expansion_planning` with mode `none`. Coherent world expansion is baseline
strategic behavior, and gating it on each simulated realm's research would make border
quality arbitrary rather than create a meaningful player-facing fallback.

Player-initiated descendant-to-royal marriage negotiation is recorded as
`player_initiated_royal_family_matches` with mode `none`. It is baseline dynastic and
social play from birth onward, while the counterpart court's research is AI-controlled,
so no credible technology gate belongs on access to the proposal.

Household-initiated matches from birth and exact betrothal replacement are recorded as
`descendant_betrothal_replacement` with mode `none`. Explicitly ending a living mutual
pledge is separately recorded as `betrothal_release`, also with mode `none`. Both exercise
baseline family and social authority; research should neither delay the first arrangement
nor prevent correcting or ending a managed pledge.

Most entries expose a discrete practice, rule, building, enterprise, career, unit access,
or research slot through `unlocks`. Data definitions use `requiresTech` for buildings,
schooling, household standards, careers, career specialties, enterprises, auction lot
families, credit, trade partnerships, Estates policies, privileges, feudal-service charters,
and event options.
`FB.techRequirementStatus` is the shared all-of projection and exposes exact required and
missing ids. Technology detail reverse discovery scans every one of those consumers.
Warfare technologies alter the baseline levy/archer/cavalry/retinue classes, overland
movement, quality, siege progress, and composition — and, since the warfare overhaul's
unit-class phase, they also gate genuinely new classes in `FBDATA.unitClasses`
(`data/units.js`): `crossbows` unlocks the `crossbow` class, `infantry_polearms` the
`pike`, and `cataphract_armor` the `cataphract` (which additionally requires a Greek or
Armenian realm). The unit class's own `requiresTech` is the live gate; the technology's
`unlocks:['unit:<id>']` entry is the discoverable record of it, validated against the
unit-class table (with `FBDATA.unitClassAliases` covering the pre-table targets
`unit:archers`/`unit:cavalry`/`unit:retinue`). An unlocked class converts its `share` of
the mustered levy; hosts already fielded keep their composition after any technology
loss. The `new_unit_classes` ledger entry records this as a hard gate with the baseline
five classes as fallback; `culture_unit_classes` (horse archers, huscarls, camel riders)
is `none` — a people's traditional arm is culture-gated, not research-gated. An authored
culture starts with that arm established; a campaign-created branch converts only the
share supplied by settlements or directly held counties that actually follow it.
Seafaring and naval-organization technologies provide two army effects without adding
fleets: additive `fx.seaMovement` shortens water-crossing cycles (capped at 0.40), while
positive-integer `fx.seaTransport` is max-valued rather than summed. The best completed
transport tier of the effective sovereign replaces the 250-man base capacity; vassal
hosts therefore gain and lose access with allegiance, just like other national effects.
`FB.techSeaTransportCapacity` is the authoritative national lookup, and
`FB.armySeaTransportCapacity` is the future fleet seam used by army quotes.

The in-game detail sheet reports only effects that gameplay consumes: numeric `fx`,
concrete typed unlocks, and content or contracts gated by `requiresTech`. Every technology
used as a prerequisite for another technology also provides a modest direct benefit; early
foundations keep smaller bonuses than the later entries they enable so inherited 867
knowledge does not overwhelm the starting balance. Historical `practice:*` and `rule:*`
catalogue tags are documentation metadata and are not presented as mechanics; `unit:*`
tags name real unit classes and the detail sheet reports them as host unlocks.
Per-entry confidence and source references remain in the research catalogue rather than
the play UI.

Guild Charters is a consumed `rule:*` exception with a concrete deed surface: it unlocks
Craft/Trade guildmaster petitions and the baron+ local-monopoly grant picker. Eligibility
always follows the effective sovereign nation's completed record, so a vassal gains or
loses access with the sovereign technology relationship; an already issued charter keeps
its frozen numeric terms until expiry or scope invalidation. Both deeds declare
`requiresTech:'guild_charters'`; the generic deed-status and UI paths therefore enforce
and explain the same gate before their more specific eligibility checks.

The first prospective review set gates Scutage policy and compact (`scutage`), formal
Market Charters (`urban_markets` plus `authenticated_seals`), written Confirmation of
Custom (`customary_law`), Consent of the Estates and Confirmation of Great Offices
(`representative_estates`), the direct-vassal Charter of Liberties (`customary_law` plus
`authenticated_seals`), and tournament jousting (`cavalry_lances`). Ordinary Estates
redress remains available without Recorded Customary Law; only its additional written
county confirmation depends on that technology. Existing terms, privileges, modifiers,
contracts, and already-started political commitments remain in force after allegiance or
technology changes.

The Guild Paths and Bounded Auctions review keeps the activity surfaces broad. Smith and
Broker add no gate beyond their parent careers; Weaver, Cooper, Caravan Factor, and
Maritime Factor use Horizontal Loom, Cooperage, Trade Houses, and Coastal Piloting while
the baseline sibling path remains available. Auctions, item lots, and their rare
invitation route are ungated; enterprise lots inherit the enterprise definition, and only
auctioned county title rights require Notarial Contracts. Formal Market Charter outcomes
in guild stories reuse the existing Urban Markets plus Authenticated Seals decision instead
of creating a parallel unlock.

County commodity markets add three prospective decisions. `county_goods_markets` is
soft: ordinary exchange and scarcity apply everywhere, while the existing Urban Markets
and Trade Houses knowledge improves distribution. `commodity_ventures` is none because
choosing the carried basket expands the existing venture without creating a separately
advanced action. `chartered_trade_corridors` is hard on Guild Charters: exact-route
protection is a formal privilege, while ordinary commodity ventures remain visible and
available. Already issued typed or legacy charters keep their frozen terms if the
effective sovereign later loses the innovation. See [markets.md](markets.md).

County population and demographics adds `county_population_demographics` as soft: baseline
population simulation, carrying capacity, natural growth, and migration operate without technology,
while agricultural innovations (`crop_rotation`, `heavy_plough`, `three_field`, etc., up to +35% capacity),
medical innovations (`herbals`, `hospitals`, `medical_canons`, up to +10% crisis protection),
and transport innovations (`road_surveys`, `paved_causeways`, up to +3 migration attraction) improve demographic performance.

Fortifications add four hard prospective reviews, one per independently gateable tier.
`fort_construction` uses Ringworks and leaves an unfortified settlement as the fallback;
`towered_stronghold_upgrade` uses Flanking Castle Towers and leaves the Ringwork;
`stone_castle_upgrade` uses Stone Castles and leaves the Towered Stronghold; and
`concentric_fortress_upgrade` requires both Concentric Defenses and Advanced Gate
Defenses while leaving the Stone Castle. The settlement sheet exposes every next tier,
opens the exact missing technology, and never disables an existing fort or in-flight
project when allegiance later changes. Technology detail reverse discovery scans
`FBDATA.fortLevels` alongside ordinary content consumers.

Raiding expeditions add four technology reviews. `overseas_raiding` is hard on `longships`
for cultures without an established long-range seafaring tradition: deep trans-oceanic and
upriver inland raids into distant water basins otherwise require shallow-draft longships,
while baseline overland and coastal border reaving operates with basic transport.
`mounted_raiding` is soft on `mounted_archery` and `cavalry_lances`: cavalry innovations expand
overland raiding range, speed, and carry payload. `raiding_navigation` is soft on
`celestial_navigation`, `naval_logbooks`, and `mariners_compass`: navigational arts extend
maximum raid range across sea zones and reduce expedition hazards. `raiding_party_scale` is soft
on `shield_walls`, `martial_drill`, `professional_retinues`, and `logistics_magazines`: martial
and logistics innovations improve raiding host discipline against garrisons and increase plunder
carry capacity. See [war.md](war.md).

Scalar effects resolve through `FB.techBonus`. Signed costs use
`FB.techCostModifier`/`FB.techCostFactor`; unit additions use `FB.techUnits`, and AI
composition uses `FB.techAIUnits` — both keyed by `FBDATA.unitClasses` (`fx.units`
accepts any mustered class id, `fx.aiUnits` any but the levy remainder). `FBDATA.techCaps` limits tax, levy, battle, health,
research, domain, siege, overland movement, sea-crossing movement, education, finance,
trade, cost reductions, and unit
additions. Inherited foundations deliberately carry almost no scalar bonuses, so normal
867 income, health, development, and military power remain the baseline.

AI scoring retains its ordinary domain preference, then gives a candidate that raises
current sea-transport capacity a further ×1.25 weight for a coastal sovereign or ×0.5
for a landlocked one. Technology details label overland and sea-crossing speed separately
and show the concrete men-per-cycle capacity supplied by a transport tier.

For mod compatibility, flat `build`, `retinue`, and `archers` effects remain aliases for a
building-cost discount and the household and missile roles' default classes.

### Capabilities and effect caps

Technology does two different things, kept in two tables. `FBDATA.techCaps` caps the
numeric effect domains (tax, levy, battle, unit additions and so on) summed from `fx`.
`FBDATA.capabilities` names features a realm may use. Each technology lists the
capabilities it grants in `capabilities`; engine features ask `FB.hasCapability(state,
capability, realmId)`, never a technology id, so a regional technology that grants an
existing capability unlocks the same feature. A capability marked `stacks:true` has a
level (`FB.capabilityLevel`) equal to the number of known technologies granting it;
any other capability is present or absent. The shipped capabilities are
`seafaring_raids` (Longships), `oceanic_navigation` (Celestial Navigation, Sailing
Directions, Mariner's Compass; stacking raid sea reach), `mounted_reach` (Mounted
Archery, Couched Cavalry Lance; stacking overland raid reach), `couched_lance`
(tournament jousting), `chartered_guilds` (Guild Charters), `assayed_coinage` (Mint
Assaying), `customary_law_courts` (Recorded Customary Law), `permanent_markets` (Urban
Markets) and `sealed_documents` (Authenticated Seals; market charters need both), and
`parallel_research` (Scholarly Networks and Universities; one research slot each).
Capability ids never equal technology ids; nothing is saved, since the answer derives
from completed records.

## Saves and legacy definitions

Save format remains 3. `realmTechMigration:2` marks the one-time graph migration.
`FB.ensureRealmTech` converts a legacy active string to an array, preserves every known
completed id, progress value, and reserve, historically backfills every living sovereign
through the current year and derived traditions, and then unions the legacy state. Old
`state.tech` and `player.research` are still imported into the effective player
sovereign. After that one-time migration, records normalize lazily at their individual
access boundary and are remembered outside serialized state for the lifetime of that
loaded record; ordinary technology lookups neither rescan every sovereign record nor
renormalize an unchanged record on every bonus query.

The serialized version-3 wire form keeps `completed` and `exposed` disjoint to avoid
writing every completed technology id twice. Restore unions `completed` back into
`exposed` before technology repair, preserving the explicit runtime invariant that
completed knowledge is also exposed and leaving old uncompressed saves valid.

Runtime mods are normalized before validation: `branch` becomes `domain`, scalar or array
`req` is accepted, and `yearMin` becomes an inferred soft history window rather than a
lock. Existing `cultures` and `notCultures` restrictions remain supported.

Declarative mod deeds and focuses record separate `data_defined_deeds` and
`data_defined_focuses` reviews as `none`. Exposing either bounded authoring facility is not
an in-world capability and has no credible research dependency. Each definition may
nevertheless declare `requiresTech`; that explicit content gate remains visible and uses
the effective sovereign's ordinary technology record. Phase 4E expands those same reviews:
resource-choice options may carry their own visible technology gate, and deterministic
focus fallback is still authoring behavior rather than research available to the dynasty.

Related: [state-and-saves.md](state-and-saves.md), [development.md](development.md),
[war.md](war.md), [finance.md](finance.md), [markets.md](markets.md), [time.md](time.md),
[ui-standard.md](ui-standard.md), and [mods.md](mods.md).

Learning-doctrine tooltips compare authored widespread-adoption dates with the
current cultural tradition, using the attestation and emergence floors from the
research-cost model. Examples show both earlier and later adoption where present.
The explanation distinguishes cultural timing from the sovereign realm?s effective
traditions, preserves completed research, and identifies the local-adoption condition.

Historical equipment adds one hard review per item (`equipment_<id>`). Item requirements are validated and reverse-discovered in technology details. See the historical military equipment table in [items.md](items.md) for gates, regional/date floors, ungated fallbacks, and grandfathering.

Scalar technology effects and sea-transport capacity share a transient combined
projection per completed-tech array. A list signature detects additions, removals
and same-length replacements; caps remain live. Replacing the definition table
invalidates automatically, and runtime mod application calls `FB.invalidateTechBonuses`
for in-place technology edits. Custom code that edits nested technology effects must
call that same API. Summation order, caps, effective-sovereign selection and seeded
research outcomes are unchanged. This internal optimization adds no technology gate.


County-ruler founding: Counts and higher may use Found a settlement in Deeds and
choose a directly ruled county. Sovereign ownership alone does not authorize
founding in a vassal's county. Existing costs, duration, one-household-project limit,
capacity and conserved-population requirements apply. These projects save additive
`rulerFounded: true`; completion requires retained direct county control but not
household residence there. Completion adds an undelegated direct holding without
changing rank or the household seat. Lost control pauses completion, retaining the
funded project. Legacy/Gentry charters keep their existing hereditary-seat behavior.
The review names direct-holding benefits, no baronial dues, and capacity consequences;
its county selector uses native keyboard/mobile controls and the existing modal
history. The settlement_founding technology review remains none, expanded to cover
ordinary county-ruler founding; administrative capacity retains its soft role.

## 476 capability review

The [spring 476 prototype](situation-476.md) uses the existing period-seeded technology graph. Court escort, claimant recognition and city settlement each have a separate `none` entry in `FBDATA.techImpactReviews`: routes and hosts, living issuers and authority continuity, and civic consent plus an existing site grant are political or physical conditions, not inventions. Existing career and unit technology gates remain unchanged.


Scheduled games, circuit travel, regional open games, event sponsorship and festival livelihoods each have a none impact decision in FBDATA.techImpactReviews. Formal jousting retains the hard cavalry_lances gate under the venue sovereign; accepted entries are grandfathered. Melee, archery, wrestling, work, performance and company remain alternatives. Existing specialist career and equipment-production requirements are unchanged. See tournaments.md.

Optional system availability is reviewed as none in FBDATA.techImpactReviews. Institution membership follows the authored era, government, faith and bookmark rather than research. Existing technology requirements still gate content when its institution is enabled; disabled content is omitted from reverse unlock descriptions.

Bookmark authoring capability coverage

FB.capabilityInEraWindow(capabilityId, eraId) is a pure authoring dependency query. A required capability needs at least one granting technology whose earliest attested year is no later than the era technology window's end and whose hard prerequisites and at least one alternative prerequisite chain are reachable there. Earlier inherited grants qualify. Unknown ids, late prerequisites, incompatible era membership and cycles cannot satisfy a declaration. The query normalizes detached technology copies and consumes no RNG. FB.validateBookmark uses it for requirements metadata; research, historical adoption, soft effects and reverse unlock discovery retain their existing rules. This internal validation boundary introduces no new player capability or technology-impact review.

FB.validateTechnologyData(true) checks detached normalized definitions, including prerequisite cycles, so bookmark inspection and rejected activation cannot install legacy defaults into the live catalogue. Accepted activation normalizes the live definitions before campaign generation without repeating the full validation pass. The omitted argument retains the existing normalizing validator API for direct technology callers; gameplay requirements and saved technology records are unchanged.

Public service capability reviews

public_service_appointments, public_fiscal_assignments, public_military_obligations and public_sovereign_recognition each have impact none. Baseline appointment, assessment, assignment, remittance, audit, service and sovereign recognition are constrained by living participants, public authority, jurisdiction and actual resources, with no credible technology prerequisite. Existing equipment and advanced army gates remain effective. See docs/designs/administrative-monarchy.md.

aristocratic_royal_recognition, aristocratic_hereditary_jurisdiction, aristocratic_provincial_bargains and aristocratic_government_conversion each have impact none. Their eligibility comes from real descent, surviving rights, consent, resources and lawful political transition. Provincial dues grant no automatic later taxation or military reform. Existing technology effects continue through the ordinary fiscal and army projections. See docs/designs/aristocratic-monarchy.md.

Ecclesiastical capability review

Office binding, vacancy administration, local canonical appointment, explicit institutional conversion and household service progression each have technology impact none. They depend on existing institutions, qualification, current consent and actual funds. Ordinary military and economic technology gates remain unchanged.

Religious institution adapters

religious_institution_household_paths, religious_institution_ai and religious_institution_constitutional_binding record technology impact none. Role qualification, household promises, canonical incumbents, declared consent and actual payer budgets determine their availability. Membership grants no discovery, economic multiplier or military capability; existing career requirements still apply. See docs/designs/religious-institutions.md.

Finite production gates

conserved_production_batches is none: conserved stock accounting and ordinary paid work require no discovery. Optional productionRecipes declare requiresTech and an exact existing hard techImpactReviews feature with the same required ids and a meaningful visible fallback, while ordinary recipes use a none feature. Missing knowledge prevents a new optional recipe commitment and remains visible in the recipe card and reverse technology consumers. Funded pending batches retain their original gates; knowledge loss creates no replacement, output or new stock. No national research or passive building effect is awarded by production. The standalone iron example's optional tool recipe has its own imported hard review for existing bloomery_iron, with ordinary preparation/purchased goods remaining available.

Construction profile discovery

building_profile_selection has technology impact none for typed authoring and selection. Profiles with additional machinery technologies require a separate exact hard or soft review, retain base construction gates and show the missing technology while the ordinary alternative stays available. The technology sheet discovers each real buildingProfile consumer using its profile name and owning base building, without a synthetic building id or research reward. Existing assets and funded projects keep their saved identity; construction eligibility does not reassign it. See docs/designs/building-profiles.md.

Inherited profile identity

building_profile_inheritance is none because retaining the identity of property is accounting. No research is inferred or required to keep or repair an inherited asset. Current operation still needs its real input and permission owners, and optional new machinery construction retains its exact hard or soft requirement and ungated fallback.

Fort material eligibility

fort_material_identity has impact none: material identity, inherited property and paid-project continuity do not require discovery. An optional material's independently declared new-construction requirements require an exact hard review with ordinary fortification as fallback. Each level map replaces only its selected canonical level construction requirement; ordinary paths and numbers remain unchanged. Exact missing knowledge and level-specific reverse consumers remain visible. Funded work and inherited repair retain their profile after chronology or knowledge changes. See docs/designs/fort-profiles.md.

Engineered water knowledge

aqueduct_maintenance, qanat_construction and cistern_engineering are optional hard construction gates, each recorded separately in techImpactReviews. Their costs are 50, 50 and 20 research, with no passive national effects or grants. The graph uses lime_mortar plus geometry, irrigation_channels plus geometry, and lime_mortar alone respectively. Ordinary wells, water carriage, channels, domestic collection and inherited repairs remain available. Literal adoption pairs model transmission rather than faith membership or measured installation dates.

Fresh campaigns may complete these discoveries under the historical policy; retained campaigns and partial projects are never reseeded. Earlier Latin aqueduct completion can close geometry early and therefore includes its existing 0.1 research effect, even though the new discoveries themselves have empty fx. At 867/1066 existing prerequisites are already complete, so the added knowledge supplies no extra national scalar there. Physical works need separate lawful sources, funded service and property. See docs/research/engineered-waterworks.md for exact schedules, evidence boundaries and accounting.

Horizontal milling technology decision

horizontal_milling is hard on water_power for the optional horizontal_mill profile of mill. Hand and animal grinding remain available without organized powered machinery. requiresTechMode:replace gives this simpler alternative its reviewed requirement while the ordinary undershot Watermill retains its original gate and values. Missing Water Power remains visible in the shared profile review and the technology sheet discovers the actual profile consumer. Existing property, funded service receipts and repair retain their identity after knowledge loss; real water, site compatibility, permission and funded operation still control current benefits. No discovery or national research scalar is added.

Baseline fish preservation

baseline_fish_drying is none. Actual fish, suitable local weather, paid work and finite local reservation govern the optional Fish Drying Station. No stockfish discovery or new research effect is added; ordinary household fishing and preservation remain available. The existing commercial fishing enterprise retains its separate soft review and all paid staffing and upgrade gates. The typed diversion adapter allocates actual output and suppresses the matching market and ordinary-income share once.

Early worship technology decisions

building_monastic_house is none: lawful funded premises at an already endowed functioning house need no discovery. building_episcopal_complex and building_congregational_mosque are separate hard lime_mortar decisions for optional masonry temple profiles. Ordinary worship and modest institutional premises remain available, with no new office, belief, membership or research reward. Exact missing mortar remains visible through the existing profile and reverse technology consumers. Existing property and paid repairs retain the original profile without new-construction knowledge or date checks. See docs/designs/development.md for exact replacement values, scope, institution and payer requirements.

Masonry circuit knowledge

data/technology_masonry_circuits.js adds masonry_circuits, a warfare choice costing 50 with lime_mortar and fortified_camps prerequisites, attestation envelope 200-600, no scalar effect, unlock string or capability grant. It changes no older requirement or default fort value. masonry_circuit_construction records hard optional new urban_circuit work, with ordinary fort progression, timber defenses and inherited repair as fallbacks. Exact missing knowledge and the actual profiled walls consumer use the existing shared sheets. Construction does not grant stock, people or defensive effects beyond the paid canonical level.

Regional simulation schedules complete this addition at both 867 and 1066 for Latin, Byzantine, Islamic, Persianate, Caucasian and Northeast African traditions. Other named traditions expose it without completion at those dates; default completes at 1050. At early Latin starts 476, 493 and 568, prerequisite closure additionally completes fortified_camps and its existing movement 0.005, with spear_shield_drill already complete. The node itself has no movement effect. At 711 and later Latin starts the camp prerequisite is already complete. Omissions suppress the dependent completion, mixed traditions retain the ordinary earliest complete pair, and saved knowledge and partial projects are not reseeded. Full parameters and evidence limits are in docs/research/masonry-circuits.md.

Bath heating and engineered diversion

data/technology_baths_headworks.js adds Hypocaust Heating (crafts, cost 20, lime_mortar) and Diversion Headworks (agriculture, cost 50, irrigation_channels and lime_mortar). Both have empty effects and capability grants. Heating has no fabricated building unlock: the ordinary reverse-consumer projection discovers the actual hypocaust_bath construction profile. Diversion unlocks building:diversion_headworks. No existing technology definition, national cap or baseline research rule changes. The literal regional schedules and separate evidence envelopes are recorded in docs/research/baths-and-headworks.md.

heated_bathing is hard with hypocaust_heating for the optional heated profile; unheated public investment, domestic bathing, hearths and inherited repairs remain available. engineered_headworks is hard with diversion_dams for new optional engineered river works; ordinary earth banks, channels and inherited repairs remain available. public_bathing_facility separately reviews the base optional masonry premises as hard with lime_mortar, preserving modest domestic bathing. Real water, local fuel, work, authority, property and reserves are independent gates. No technology creates health, a water right, institution or free source. Fresh knowledge uses the existing whole-pair adoption and prerequisite/omission rules, while matching campaigns retain completed knowledge and partial projects without reseeding.

Industrial production consumers

Paper Workshop and workshop_papermaking discoverably consume the existing paper_making requirement through the shared reverse-consumer projection. Bloomery and Smithy, bloomery_smelting and smithy_forging similarly consume bloomery_iron. Existing technology definitions, unlock corrections, adoption windows, effects and caps remain unchanged. The source of supplied iron does not establish ore extraction. Fresh knowledge creates no local facility or material, and matching saves gain no completion.

paper_batch_manufacture is hard with paper_making; household learning, manuscript copying and purchased writing materials remain available. bloomery_batch_smelting and smithy_batch_forging are independent hard bloomery_iron decisions, with ordinary hand work and purchased finished iron goods or tools as their respective fallbacks. These decisions cover the optional physical plant and its independently gateable recipes. Exact missing technology remains visible in shared batch review, and funded original work is grandfathered. Construction/date/accounting and finite exchange keep their existing none decisions. Paper Scholarship's national research effect is neither required nor credited by physical paper production.
AI sovereign scoring and slot choice consume aiResearchPolicy, with typed multipliers and optional domainWeights documented in docs/designs/ai-decisions.md. Neutral score arithmetic and weighted draw order retain the prior algorithm. Policy preferences do not complete knowledge, bypass prerequisites, create slots or change player automation selection. This internal preference conversion creates no separately gated technology capability.

## Presentation

Technology detail sheets use the same convention for a concise national-research
summary: gameplay effect first, then affected realms, research commitment, and the
lasting allegiance rule. Historical dates, exposure, progress, prerequisites, and
controls remain on the sheet face.

The catalogue opens with one research card, then the search and filters, then one
fold per group with its count: being researched, can be researched now, prerequisites
needed and completed. The last two start folded. A blocked entry names only the
prerequisites still missing. A search or a status filter opens every group that has a
match; the player's own opening and closing lasts until a filter changes and survives
opening an entry and going Back.

Rank & Realm keeps the no-day-cost **Technology…** deed for Freeholders, Gentry,
and landed rulers. Commoners can read national knowledge without research controls;
sovereigns direct projects and vassals may advocate them. `FB.techUiRelevant` gates
the deed, Land rating, Guide category and generated entries, contextual detail links,
and modal entry points at tier 1. The Ongoing commitments research row additionally
requires the player to control the effective sovereign's research. Serfs do not
receive these dedicated technology routes. A common household
still sees the exact named national prerequisite where it gates one of its
careers, standards, schools, or enterprises, because that text explains the
household choice without presenting an authority surface it cannot use. Its
mobile-safe full sheet names the effective sovereign nation and traditions, seasonal
rate, reserve, occupied slots, and active projects. The catalogue supports domain,
status, and text filters; Active/Available/Exposed/Completed/All views; and stable domain
sections rather than historical-era headings. Entries open keyboard-focusable details
with clickable prerequisite chips, attestation and
regional-adoption windows, historical context, effects, unlocks, exposure, and an exact
effective research cost and progress. The modal title is the sole icon/name heading;
exposure is presented as its percentage discount. Eligible and active projects put an
estimated number of research seasons beside the cost. The effects section names only concrete
gameplay changes—numeric modifiers and content actually gated by the technology—and is
omitted when there are none; historical practice/rule tags and per-entry bibliography stay
in the design/research documentation. Sovereigns receive start controls for free slots;
a successful start returns to the catalogue so its active-project strip and updated status
are immediately visible. The catalogue's Automatic research button selects manual,
cheapest-first, or a preferred domain and fills open slots as soon as an automatic mode
is chosen; the general Automation sheet exposes the same linked setting. An incomplete
inactive technology's detail sheet can reserve it from both automatic modes while retaining
the manual start action; reserved entries are marked in the catalogue. Eligible tier-3+
vassals receive advocacy controls. Foreign ruler sheets show the same nation's
completed/exposed totals and active projects read-only.
