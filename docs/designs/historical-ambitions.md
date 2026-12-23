# Historical ambitions

Foundation restyling uses `FB.setRealmTitle`: the canonical title kind and region
remain separate from the realm's lexicon-resolved naming record. Roman province
and diocese terminology therefore applies to foundations as well as promotions.

Successful foundations also append one locale-neutral highlight to the founder's
life history when that person is tracked. Failed previews and repeated completion
attempts record nothing; history retention does not alter rewards or eligibility.

Historical ambitions recognize significant regional foundations in an alternate
campaign. They are optional ruler decisions, not accepted quests or dated conquests.
The existing scripted-history scheduler remains separate.

## Cards and resolution

Count-or-higher rulers have one **Historical ambitions…** deed. Its modal lists
geographically relevant cards, including unmet objectives. A card requires a county
held by the ruler or a subordinate vassal in its region; Normandy additionally
requires Norse culture. Superior lieges' unrelated lands never count. Completed
player foundations remain visible after land or culture changes while the player
remains Count or higher; other completed foundations appear when regionally relevant.

Cards show current/required county counts, unmet blockers, recognition costs, title
change, prestige reward, and regional bonus. Descriptions and the full prerequisite
audit use the shared desktop hover/focus tooltip and compact question-mark disclosure.
The title disclosure explains deadlines and bonus scope. Expanded card details survive
completion and acknowledgement alongside scroll and focus.
The disclosure button sits inside the shared `settcard-actions` wrapper so desktop
visibility and compact touch sizing follow the standard card rules.
The named action is disabled until ready. Opening the list is free. Completion is
immediate, consumes no day, and requires a living adult player at home and outside
captivity. All foundations require peace, including the sovereign's wars and holy
wars. The list and success sheet pause time. Continue, Escape, and mobile Back
return from the settled result to the refreshed list, retaining scroll and focus.
Closing the journey restores previously running time subject to the auto-resume
preference. Double activation cannot charge or award twice.

## Initial foundations

| Foundation | Territorial and political requirements | Reward |
| --- | --- | --- |
| Normandy | Norse ruler; Rouen and the existing ducal threshold (at least two counties and half the duchy rounded up); independent or sworn to a king/emperor | Duke if needed; 150 prestige; +10% local county tax for 1,800 days |
| Norway | Independent; 75% of de jure Norway rounded up | King if needed; 250 prestige; +10% local county levy capacity for 1,800 days |
| England | Independent; 75% of de jure England rounded up | King if needed; 250 prestige; +10% local county tax for 1,800 days |
| Sicily | Independent; existing kingdom majority; at least half of the island duchy rounded up; at least one Apulian or Calabrian county | King if needed; 200 prestige; +10% local county tax for 1,800 days |

Recognition reuses ordinary rank restrictions and the full price of crossed ranks.
The regional target is explicit, even if another kingdom or an empire could be
claimed. Already holding the required rank removes the recognition charge; higher
ranks are never reduced. Rewards cannot pay the prerequisite price. Completion
does not grant unheld land, force conversion, or create soldiers.

Each foundation has technology impact **none**, recorded separately as
`historical_normandy`, `historical_norway`, `historical_england`, and
`historical_sicily`: territorial recognition is baseline political progression,
not a researched capability. Ordinary territorial expansion is the route to meeting
these objectives; there is no additional technology eligibility gate.

Normandy draws on the Norse foundation around Rouen; Sicily draws on a crown
uniting island and mainland possessions. These are campaign adaptations, not
precise reenactments or claims that a duchy appeared fully formed in one act.
References: [Normandy](https://en.wikisource.org/wiki/1911_Encyclop%C3%A6dia_Britannica/Normandy)
and [Roger II's kingdom](https://assets.cambridge.org/97805212/62842/excerpt/9780521262842_excerpt.pdf).
The East–West Schism is outside this release: changing religious recognition
requires a separate design, rather than another territorial-reward card.

## Lifetime, scope, and AI

There is no earliest historical year or expiry date for an unfinished ambition.
Each completes once globally per campaign. All four start unfinished in 867; Normandy, Norway, and England start established without rewards in 1066. foundedYear supplies the historical starting default: Normandy 911, Norway 872, England 927 and Sicily 1130. Initialization and old-save repair compare the campaign's start.year, never its current year, so merely passing a historical date does not complete an unfinished foundation. A saved completion record remains authoritative. An explicitly present legacy established list overrides foundedYear, including an empty list; new core foundations use only foundedYear.

Bonuses apply to currently controlled counties in the named region, including
later acquisitions and subordinate vassals. Local tax follows ordinary distribution.
Levy bonuses increase ordinary muster capacity, not existing hosts. Lost counties
stop benefiting; reconquest restores the bonus only before the original deadline.
Succession preserves it; dynastic absorption into the player's realm transfers the
record. Realm dissolution expires its bonuses, so reusing the realm ID cannot
revive an old reward. Conquest does not transfer the foundation reward.

AI checks relevant foundations once per season in authored ambition order and
sorted realm-ID order, including Observe mode. The first eligible ruler completes
the foundation, unless the row declares pursuit terms (see Court life as data).
Territorial, cultural, peace, and liege rules are shared. AI uses
its existing realm rank model and, for a declared cost, its realm treasury; it
keeps no player-style prestige or piety account. It receives the regional bonus and world news, with
no player success interruption. AI levy bonuses feed its ordinary host projection;
AI tax bonuses use the county tax path wherever income is distributed.

## Boundaries

`data/ambitions.js` owns definitions; `js/ambitions.js` owns pure relevance/status
queries, completion, saved defaults, reward scope, and seasonal AI. Full player
eligibility is checked only on modal open/refresh and action activation. No
player readiness badge or periodic player scan exists. County bonus reads only
inspect completed records and never evaluate unfinished ambitions.

`FB.rankElevationStatus` accepts an optional `region`, carried through
`FB.rankElevationContext` and validated at claim time. `FB.claimRankElevation`
accepts `{combinedResult:true}` to omit its separate investiture result when the
ambition success sheet owns acknowledgement. Ordinary title deeds keep their
existing selection, price, and result behavior. The chosen regional primary title
is used only while its normal territorial qualification remains valid.

Save format stays 3. Completion stores semantic IDs and numbers, with durable
localized Chronicle descriptors for the foundation and actual player costs/rewards.
All four foundation announcements snapshot the completing character's name (the
player's full name or the AI ruler's name), preserving attribution after succession.
The legacy message parameter remains compatible with existing catalogs and saves;
older entries containing only a realm name retain their original attribution.
The extractor recognizes `ambition.<id>.name.default` and `.desc.default`; no
catalog regeneration is required to play in English or use English fallback.


Regional foundations use the historicalAmbitions JSON root with complete-record replacement, bounded terms and effective world/title references. Completion and seasonal AI select declarations directly; no historical id whitelist supplies permission or news. Culture, capital and mainland requirement labels reflect the declaration. Publication registers its durable news text under the existing stable message namespace; candidate validation does not touch the message registry. The ordinary rank and county transactions, reward order and baseline announcements remain unchanged.

Optional opening goals

Opening-profile goals are personal scenario objectives exposed through the shared story surface. Their capped work counters, savings thresholds, observed public decisions and fixed named-person links belong to opening_profile records. They do not alter the regional foundation catalogue, its AI, relevance, title recognition or rewards, or managed-family ambitions. Technology impact is none for the separate opening_goals and opening_contacts capabilities; underlying transactions keep their existing gates.

## Court life as data

`data/ambitions_west.js`, `data/ambitions_east.js` and `data/ambitions_south.js` follow
`data/ambitions.js`, append their records to `FBDATA.historicalAmbitions` in order and
reject an id that already exists. Their records use the same schema and checks as
`data/ambitions.js`.

A row may ask for more than territory and may give more than a timed county bonus.
Requirements cover culture and faith with their ancestry, the campaign era, a year
window (`yearMin`, `yearMax`, allowing foundations to expire after a set date),
government forms, a holy site or landmark, a building role, a number of direct vassals
and an available treasury amount. Rewards cover county modifiers, recognition by a
legitimacy source, a technology, a learning tradition and whether the realm is retitled.
Tiers run from count to emperor. Exact fields are in docs/MODDING.md (Court life as
data).

Each reward is written through its owning system (the county modifier ledger, authority
recognitions, the sovereign's knowledge record and traditions), so no ambition keeps a
second copy and the save format is unchanged. Modifier definitions are county scoped;
a realm-wide reward marks every held county.

AI pursuit is declared per row or government form. A realm that could complete the
ambition tries its chance once a season in sorted order, and pays the cost from its
treasury when it founds. A certain or impossible chance draws no random number. Rows
without terms, including `normandy`, `norway`, `england` and `sicily`, keep the default
rule, in which the first eligible realm in sorted order founds the ambition free, and add
no random draws.

A player claim below emperor names the row's region. An emperor claim uses the ordinary
emperor recognition, and the foundation then titles the row's empire. A claim region is
read as a duchy before a kingdom, so where the two share an id (as for `sicily`, `alba`,
`asturias` and `poland`), a player below king cannot yet buy the crown through the
foundation and must already be king.

Regional content adds 41 period ambitions with requirements, rewards and AI chance and
cost across all twelve start dates: twelve in `data/ambitions_west.js` (`gothic_toledo`,
`gothic_italy`, `frankish_reunion`, `english_overlordship`, `lombard_italy`,
`western_empire`, `leon`, `alba`, `irish_high_kingship`, `castile_leon`, `guadalquivir`
and `portugal`), twelve in `data/ambitions_east.js` (`bulgar_khanate`, `iberian_union`,
`armenian_house`, `early_khaganate`, `bulgarian_tsardom`, `kievan_rus`,
`hungarian_crown`, `polish_crown`, `serbian_crown`, `bagratid_georgia`,
`armenia_restored` and `great_khaganate`), and seventeen in `data/ambitions_south.js`
(`aksum_red_sea`, `zagwe_lalibela`, `makuria_dongola`, `himyar_sanaa`,
`moorish_carthage`, `andalus_emirate`, `cordoba_caliphate`, `granada_emirate`,
`aghlabid_ifriqiya`, `idrisid_maghreb`, `almohad_caliphate`, `hafsid_tunis`,
`fatimid_egypt`, `ayyubid_sultanate`, `mamluk_egypt`, `syrian_sultanate` and
`seljuk_sultanate`).

Technology impact is **none** (`historical_ambition_contract`): recognition of what a
ruler holds is political progression. A required building, faith or government keeps its
own gate, and a row's technology reward is a gift of knowledge, not a gate.

The labelled regions in js/ambitions.js (title restyle), js/modifiers.js (where the timed
bonus is summed), js/agency.js (pursuit terms) and js/mods.js (field validation) belong
to this contract.

## Presentation

### Historical ambitions

The Count-or-higher Historical ambitions deed opens a paused card list. Relevant
but unmet foundations remain visible with current/required counts, essential
blockers, exact recognition costs, title changes, and timed rewards beside the
disabled action. Completion opens one settled success sheet. Continue, Escape,
and mobile Back restore list scroll and focus to the completed card. Closing the
list returns to Deeds through the shared modal navigation. Full eligibility is
evaluated only on opening/refresh and activation; no background readiness badge
is maintained. Descriptions and satisfied prerequisite checks use shared card
disclosures; county progress and unmet requirements remain visible. Title details
explain deadline and bonus-scope rules. Expanded disclosures survive completion.
The title and the recognition cost are fact rows on the card, as are the amount paid and
the title on the success sheet. Bonus shares are whole percentages and their length is
given in years.

Declared requirements are ordinary checklist lines: unmet ones stay on the card
and every one is listed in the disclosure. Each further reward is shown on the
card as an "Also grants" line in the same list, before completion. An AI cost
never appears to the player. Tests use `data-ambition-card`,
`data-ambition-complete` and `.ambition-requirements`.
