Optional systems

colonate defaults to disabled and is enabled by late_antique. It registers the events, actions and economy module boundaries for Roman land-bound households. FB.tenureEnabled permits either registered tenure system to dispatch the shared scheduler; saved archetypes still check their own membership, so a disabled manorial record cannot become active merely because colonate is enabled. Roman events and the estate review Deed require colonate, while medieval events and their review continue to require manorial_tenure. Scenario availability checks its declarative system requirements before picker, code and direct creation. No system availability is stamped into saves.

Local institutions

church_councils and ruler_conversion also default to disabled and are enabled by late_antique. js/religion.js guards their direct mutations and annual AI hook and requires episcopal_sees in the acting court's context. Disabled saved decisions remain dormant; reads and restore allocate no new decision ledger. The 476 bookmark explicitly disables abbeys alongside its other medieval institutions. Medieval bookmarks keep their prior availability sets, and their courts use the dated rows of rulerConversionTargets instead of this institution ([conversion.md](conversion.md#medieval-courts)). A period or start that switches ruler_conversion off closes those rows too.

civic_institutions and episcopal_sees default to disabled and are enabled by late_antique. They guard site councils, senates, bishoprics and patriarchates, their Deeds sections, active head offices and owning transactions. Disabled records remain dormant. The 867 and 1066 systems layers are unchanged and allocate no local institutional state.

data/systems.js owns the stable optional-institution ids. A definition records id, desc, defaultEnabled and the engine modules responsible for its behavior. The medieval defaults are enabled except papacy, which requires an enabling faith; civic_institutions and episcopal_sees require an enabling campaign layer. Availability is a content rule, separate from an institution's ordinary eligibility and technology requirements.

Resolution

FB.systemEnabled(state, systemId, context) resolves the registry default, campaign era, scoped government form, faith, culture and bookmark, in that order. Parent faiths and cultures count. Each layer can explicitly enable or disable a known id, or inherit the earlier answer by omitting it. Boolean maps and enable/disable lists are equivalent. Faith lists normalize before property inheritance. Unknown ids and malformed layers fail authoring validation.

FBDATA.systemFollows (data/systems.js) says whose faith and culture each system reads: person, ruler (the realm the government rule reads, by its official faith and its ruler's culture) or county (the majority of the home county). A system without an entry reads the person. The person systems are papal, sanction, abbey, holy war and the religious institution, religious case and story event readers. Offices, service charters, scutage, the crown bloc, council, Estates, church councils, ruler conversion, tournaments and the government, authority, federate, mobile, industry-law and works event readers follow the ruler. Tenure, civic institutions, sees, guild elections and the episcopal claim reader follow the county.

Context can identify a character, realm, province, faith or culture; an explicit faith or culture answers for itself. A character supplies their own realm, liege or residence holder for the government rule. Without context the protagonist supplies the scope. Explicit faith:null omits that layer. standing:true asks about an office, charter or contract already made, which a faith or culture can close to new ones but never end; a government form or bookmark that disables a system still makes its records dormant. A bound household keeps its active tenure's systems until freed. localCustom:true leaves out the ruler's government form.

FB.refreshLiveRules is the one step after a conversion, move or new ruler. Each played day and settled event calls it with watch, and it acts only when the household, its ruler or its county changed. Nothing is saved. Technology impact: none, recorded as live_rules in FBDATA.techImpactReviews. While a court changes its religion, a court-following system listed on a step keeps answering by the old faith until that step ends. A campaign uses its stamped era, so passing a date boundary never changes institutional membership. An explicit bookmark override is final and can be answered without evaluating lower layers. The compatibility FB.faithHasSystem query uses this same resolver for the named faith; greatHolyWars bookmark booleans remain a final great_holy_wars override below explicit systems declarations.

Government scoping reads FB.political.governmentFormId without copying rules.
It retains the detached government query's actor, own-row, default and definition
selection. A null result still falls back to the campaign defaultGovernment,
then the era default. The systems layer reads the current authored definition
on every query, including same-turn edits and catalogue replacement; it does not
use government dispatch's strategy validation or retain a derived answer.

FB.systemAvailable is the world-hook query. It checks the unscoped rule, static and generated faiths and living realms for potential availability. A non-Catholic protagonist therefore does not stop the medieval world's papal elections. Personal content and scoped mutations still use FB.systemEnabled. Both queries are read-only and consume no RNG or ids; their answers are never saved.

Availability resolves the campaign world at entry and passes that reference in
fresh contexts to its directly nested enabled checks for this synchronous read.
The unscoped context still uses faith:null and realm:null; faith-only and realm-only
visits retain their existing scope inference, order and short circuits. A missing
world retains the ordinary lookup fallback. Each later public query resolves
again, so same-turn catalogue edits, changed saved revisions, restores and mod
replacement remain visible. No system answer or context survives the call.

Character residence reads saved abbey holders and residents directly through FB.abbeyResidenceHouse. Physical residence remains recorded when abbeys are disabled. This read never asks whether abbeys are available, so government scoping cannot recurse through institution eligibility.

Content and lifecycle

FB.systemContentEnabled checks every requirement in a definition's systems list, or its single system field. Content may also list alsoUnder, one to eight dues systems that open it by local custom without asking the ruler's government form. Disabled Deeds and focuses, events and options, policies, privileges, elections, paths, traits and political blocs are absent from their live projections. Validation covers nested event requirements and action definitions before application. Event filtering happens before context binding and random selection. Shared action and option mutations recheck requirements so a stale UI or saved choice cannot invoke disabled content.

FB.systems.enabledForBookmark resolves the same layer precedence from declared era, form, faith and bookmark data before a state exists. Module requirements can name capabilities that must have an earlier or in-window technology grant with reachable prerequisites. The bookmark gate checks requirement metadata on enabled modules and rejects unknown system membership in careers, buildings, units, items, enterprises, starts and event packs as well as the existing action/event catalogues. These checks are authoring dependencies and do not replace player technology or ordinary eligibility gates.

The scheduler skips disabled daily, seasonal and annual hooks. Initialization and restore likewise skip Papacy, abbey, games and holy-war repair when unavailable. Their saved records do not require a new schema. Disabled tenure and contracts expose inert reads; ordinary hereditary land transfers remain available. A disabled saved holy war cannot block the daily pass, settle its grants or earn service. Saved traits stay recorded but contribute no effects. Disabling scutage removes its entitlement while allowing other enabled assembly business.

The registered boundaries are customary household tenure, feudal service charters, scutage, the crown political bloc, papal institutions, excommunication and absolution, abbey houses, tournaments and scheduled games, great holy wars, guild leadership elections, the Royal Council and the Estates. Each owning module guards direct calls in addition to scheduler gates; optional content uses declarative requirements rather than era-id comparisons.

Authored campaigns

867 and 1066 explicitly retain the eleven nonpapal systems. Papacy remains enabled by Catholic faith properties, preserving its existing faith boundary. Medieval nonpapal religious-head sanctions retain excommunication. The 476 bookmark disables papacy, scutage, manorial_tenure, excommunication, feudal_service, crown_bloc, tournaments and great_holy_wars. Government forms and the late antique era carry their defaults beneath that final campaign layer.

Technology and verification

optional_system_availability has a none technology-impact review. Membership is an authored political and religious condition; enabled content keeps its existing technology gates. tests/e2e/specs/systems-availability.spec.js exercises precedence, pure reads, validation, campaign membership, hidden content, dormant records, scheduler boundaries and restore. tests/e2e/specs/live-rules.spec.js covers the culture layer, whom each system follows and the shared refresh step. The declarative 476 baseline is tests/e2e/fixtures/systems-476.json. The full seeded world parity snapshots use the unchanged owner-controlled capture workflow in docs/TESTS.md.

Papal world-hook availability permits dispatch but does not enable every office. Each papal_election office checks its own faith and holder-realm context before work. Existing saved office models remain untouched while disabled, and explicit disabled office callbacks are rejected.

Data-owned dependent tenure

A system may declare tenure metadata; enabled declarations permit the shared dependent-household scheduler. estatePossessor marks registered estate tenancy and declares blockedCareerRoles, reviewDeedId and releaseRoutes. Each release route names a target careerId and careerRank or an eventId resolved through the existing registry. providesOrdination marks a system that enables local bishop consent. Engine readers select these properties rather than named system, career, event or deed ids. Trusted system validation rejects unknown references and duplicate routes. These internal selectors preserve existing eligibility and saved record shapes.

Presentation

Optional institution visibility

Navigation, map controls, Deeds entries, event options, policy and privilege lists, trait chips and technology unlock descriptions omit content whose system requirements are disabled. Apply FB.systemContentEnabled before building a preview or evaluating eligibility. A disabled institution does not show a locked card with a requirement explanation. Direct modal calls and action mutations recheck availability. In a campaign without feudal service, county and duchy grants use the ordinary hereditary transfer review without service-charter or tenure selectors.
