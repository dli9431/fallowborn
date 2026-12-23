# Marriage & child matches

Compact candidate cards stack the name above Details and Pledge, keeping long
names readable and both touch controls inside the dialog.

## Match assistant age preferences

Searches remain available from birth. The saved `agePreference` selects `close`
(default, including older saves): highest rank within an inclusive five-year age
window; `same`: highest rank of the same current age; `younger`: highest rank
strictly younger; or `youngest`: lowest eligible age, then rank. The existing
expense, prestige, age-distance and stable-order tie breaks resolve remaining ties.
All modes respect ordinary marriage gates and assistant cost/station limits.
No qualifying candidate means no recommendation, with no age-filter fallback.
A newborn has no younger candidate. Recommendations can be betrothals; weddings
retain the existing adulthood rules. These preferences do not guarantee children.

The same persistent three candidates are reused without automatic rerolls. Annual
reviews and policy changes revalidate ages. Policy signatures include the preference,
invalidating stale markers. Manual choices and already accepted pledges remain
unchanged. Technology review `descendant_match_age_preferences` is **none**:
ordinary household preferences require no research.

## Niece and nephew arrangements

Character sheets offer ordinary arranged matches for living nieces and nephews,
including those outside the managed household. `FB.arrangedMatchKind` owns this
authority separately from descendant and household membership. Reigning rulers
and compact royal-family records retain their separate diplomatic routes.
The existing candidate search, pledge, replacement, release, dowry and wedding
transactions apply, including live faith, close-kin, captivity and commitment
checks. Wedding messages identify nieces and nephews rather than calling them
the protagonist's children. This does not grant work or education control, add
collateral kin to the automatic match assistant, or expand royal negotiations.
Technology review `collateral_family_matches` is **none**: ordinary family
arrangements do not depend on research.

Generated match shortlists support 1–4 in displayed order, including a fourth
protagonist prospect when available. Descendant recommendations retain their
displayed ordering and disabled choices keep their number. The shortcut activates
the ordinary Meet/Pledge/Choose control and preserves existing lineage review,
eligibility and time costs; it adds no gameplay capability or technology requirement.

Travel reviews register their source with the shared modal footer. Back restores
the marriage finder's filters, expanded details, scroll position, and originating
control, including when the review opens without a retained history entry.
Standalone marriage terms and culture invitations have no parent: Back is disabled
and Close dismisses them.

The Seek a match choice sheet uses the standard action shortcuts: `Q` seeks
local prospects and, for rulers (Baron or higher), `W` opens the dynastic marriage
finder. Non-rulers have no dynastic option, description or `W` shortcut. Desktop buttons display
their letter badges; candidate lists never receive shortcuts. Back retains the
ordinary modal-history behavior.

Marriage terms appear only when both partners can choose maternal lineage. Otherwise
the proposal proceeds with paternal lineage, or preserves an already accepted contract.
The choice sheet spaces the match, dowry, lineage field, house preview, and proposal
action separately. Maternal rules use the shared title tooltip / compact disclosure;
culture invitations remain available through their separate character action. Back
preserves the parent list position. Eligibility is checked again before confirmation.

## Exceptional sibling courtship

Close-kin prohibition remains the default and the AI rule. Parent/child,
grandparent/grandchild, sibling, and avuncular pairs fail the centralized
`FB.kinshipDegreeSnapshot` / `FB.closeMarriageKinSnapshot` gate in ordinary
courtship, descendant matchmaking, royal offers, and ruler-agency marriages;
cousins remain eligible under the ordinary rule. The sole exception is an
explicit player approach to an adult opposite-sex full or half sibling. It
never authorizes an arranged match or AI choice.

The approach is available only while both characters are alive, unwed,
unbetrothed, able to marry under their offices and vows, co-located, free of
another courtship, and at +40 personal Standing. Player traits must total at
least +1: Lustful +2; Cynical or Deceitful +1; Chaste -2; Honest -1;
Ambitious +1 only when titled succession makes the sibling relevant; Zealous
+1 under an authorizing rite and -2 otherwise; Lettered +1 under the rite.
The target then makes a separate seeded response roll: 5% base, up to 30
percentage points from Standing above +40, and route-sensitive modifiers from
Lustful, Ambitious, Cynical, Deceitful, Zealous, Chaste, Content, and Honest.
Illicit approaches without a receptive target trait cap at 10%. Refusal is
permanent for the pair.

Acceptance creates the ordinary single personal-attention assignment, but
`FB.courtshipStandingThreshold` raises proposal readiness to +80. Proposal is
another target-trait roll capped at 60%. Rejection permanently closes the
pair; a player breakoff applies the ordinary -20 Standing and a five-year
pair cooldown. An illicit accepted courtship makes one exposure check per
season (4-18%, traits and Intrigue included) until exposed. The exposure event
can end, deny, or openly persist in the relationship.

Exact shared faith with `marriage.kinship.siblingRite:'xwedodah'` authorizes a
recognized rite costing 75 piety and 25 gold. Every other route is an
irregular union costing 75 piety, 25 prestige, 15 Popular support, and 20 liege
Standing; both spouses gain the non-inherited `scandalous_union` reputation,
and the relevant faith authority receives a consequence. Neither route pays
a dowry, forms a royal compact, or creates an alliance. Full-sibling children
receive a 20% health-risk roll and half-sibling children 10%; each parent with
recorded close-kin parentage adds five percentage points, capped at 35%.
Outcomes are Frail, Sickly, or one lost health point.

## Royal marriages

AI rulers may initiate a bounded royal-family offer during the annual ruler
agency pass. The proposing ruler must pass the distance/culture/faith relevance
rule in [realms.md](realms.md), and their current aim must favor dynastic security,
peace, or crown consolidation. The candidate on the player's side is drawn only
from managed family, never arbitrary visible kin; both people may be pledged
from birth and must be uncommitted, opposite-sex under the modeled doctrine, exact-faith
compatible, and outside the close-kin gate. Before the proposing court scores a
pair, two hard house-rank gates apply to the royal partner: a match two or more
stations above the player's house or candidate is unreachable, and an otherwise eligible
one-station upward match requires 20 prestige. The proposing court then weighs
realm Standing, additional player prestige and station, the family member's
station and Diplomacy, and the ruler's dynastic aim. The queued context freezes
exact character ids, ruler generation, payer, and dowry; resolution revalidates
every live gate, including current house station and prestige.

Acceptance uses the ordinary bride's-house transfer exactly once and the normal
`FB.doKinWedding` path at majority. Declining cools Standing with the proposing
realm. Player-initiated royal proposals continue to use the ordinary formula;
the target ruler's current aim now modestly favors a dynasty-securing or peaceful
match and resists one while consolidating the crown.

Royal courtship uses the ordinary marriage rules. Ruler sheets in the player's liege
chain show their compact family and ordered succession, and an independent player king
or emperor may also approach an adjacent sovereign royal court. Count and duke children
have station 3; king and emperor children station 4. A royal proposal uses the normal
proposal formula plus Standing with that realm's ruler divided by 400 and clamps at
5-90%. Only the
current protagonist may create a royal compact, and only one such compact may be active
at once; adulthood, sex, kinship, doctrine, courtship, proposal, and spouse capacity
remain the standard gates. The court itself must also be reachable through the ranked
access chain; the ruler sheet leaves an otherwise eligible approach visible with the
missing-intermediary reason.

The household head may also initiate a negotiated royal-family match from a
royal family member's character sheet. The action remains visible with an exact blocked
reason when marriage, another pledge, or the absence of managed descendants prevents
it. When available, that sheet opens a bounded picker containing
only resident, managed children and grandchildren. Both partners may be pledged
from birth, must be opposite-sex under the modeled doctrine, exact-faith compatible, and
outside the close-kin and celibate-office gates. The court must lie anywhere within the
player's sovereign realm (including sibling-vassal and subordinate courts) or be an
adjacent sovereign peer, ordinary rank access must be ready, and the existing
one-station/prestige and bride's-house dowry rules remain
authoritative. The ruler's current aim, realm Standing, house rank and prestige,
and the household head's and descendant's Diplomacy shape the displayed acceptance
chance. Making the proposal spends one day. Acceptance seals the ordinary betrothal
and uses `FB.doKinWedding` at majority; refusal lowers realm Standing and permanently
closes only that exact pair through the royal family member's bounded
`royalMatchRefusals` id list. This match creates royal lineage and succession normally,
but does not create the protagonist's personal royal compact or alliance.
After acceptance, the same royal-family action remains visible as **Review or change this
family marriage** and opens the managed descendant's exact replacement flow. Betrothal
status on either character sheet links directly to the pledged character's sheet.

Every ordinary, matchmade, or royal courtship assigns the player's one
`player.socialAttention` slot to that suitor while leaving the normal work/study focus
alone. A proposal is unavailable until the suitor reaches the shared
`balance.relationshipOpinionThreshold` (+40 by default). A prospective spouse of a
different culture adds `balance.marriageCultureStandingPremium` (+20), and a different
faith adds `balance.marriageFaithStandingPremium` (+30); the two requirements stack, so
personal trust can overcome a mixed match without making every family equally receptive.
After that readiness gate, proposal probability weighs Standing, prestige, station, traits, and
royal-realm Standing.
Starting another suit ends the former one with −20 Standing and records the
same hostile contact as a manual breakoff. Marriage, refusal, breakoff, death, succession,
and permanent-relocation cleanup release the assignment.

Beginning courtship requires county co-location. A remote ordinary or royal
candidate opens the relationship-visit review; departure begins the suit and
attention assignment atomically, road days pause progress, and Standing starts changing at
the target’s residence. Materialized royal children reside at their realm’s
current capital. A ruler can likewise be materialized from their realm sheet and
courted through the same visit, centralized `FB.canCourt` gates, and proposal flow,
so either visit always follows capital movement. Proposals remain deliverable at
distance once Standing reaches the threshold.

Marriage to any listed child forms a dynastic tie, but only the visibly designated heir
currently transmits the crown. The spouse succeeds first. Shared children form that
spouse's branch, and if the spouse dies they retain the branch's place before royal
siblings. A landed royal child may rule the AI realm before the player ever selects
them; the title joins player control only when that rightful character becomes the
protagonist. Divorce, the royal spouse's death, or the protagonist's death ends the
marriage-based military alliance, but already-born descendants keep their succession
position.

A living betrothal remains exclusive when either partner inherits. Accession never
seeds or links a generated consort beside the pledge, so the ordinary age-sixteen
`FB.doKinWedding` path can still complete it. A ruler who inherits before sixteen
receives only a same-age compact future-consort reservation: no character, spouse link,
or generated betrothal exists until both turn sixteen. A real pledge made meanwhile
supersedes that reservation; otherwise the eager court ensure materializes and marries
the pair at majority. Divorce and primary-spouse promotion invalidate the shared family
index in the same operation, so relationship views update within the turn.

A reigning ruler who marries the player does not join the managed household. The ordinary
spouse links, station effects, royal compact, alliance, and children remain, but
`FB.characterResidence` keeps that spouse at the realm’s current capital. They provide no
household work or upkeep and cannot use the family armory. The player and ruler may
conceive only when the player’s physical travel location is the capital; every shared
child is registered beneath the reigning compact member and therefore enters the realm’s
normal succession.

The same managed-household exclusion applies to the generated local lord.
`FB.isExternalHouseholdAuthority` is the shared rule for the active
`state.roles.lord`, a relocated character who retains the `lord` role, and reigning realm
rulers. A wedding preserves ordinary spouse links and station effects, but the local lord
keeps that `lord` identity. The player cannot hire them, direct their career, staff an
enterprise or tutoring post with them, or equip them from the family armory. Unlike a reigning
ruler at a remote capital, the local lord remains physically local.

## Marriage residence and living abdication

When a tier-3+ protagonist marries the exact relationship-visit target in that
character’s county, the completed wedding preserves the destination stay and
opens a non-dismissible residence decision. A reigning-ruler spouse qualifies.
The lawful heir shown in the modal is recomputed from `FB.heirsOf`; both
abdication paths recompute and validate it again at confirmation.

- **Remain the protagonist:** the ruler abdicates, moves the household to the
  wedding county, and continues as tier-2 landless gentry. Counts and greater
  rulers hand their intact player realm to the heir as an AI realm; a barony has
  no realm node and returns to the local count. The protagonist’s royal compact
  and already-created descendant claims remain, but any realm-to-realm alliance
  ends once the protagonist is landless.
- **Continue as the heir:** the playable generation advances through the normal
  successor resets while the former ruler remains alive. The existing title,
  household home, and player realm where one exists stay in place. The former
  ruler and spouse remain married, receive explicit residence in the wedding
  county, and leave the managed household. The former ruler’s compact and
  alliance end, while already-born descendants keep their royal succession
  positions.
- **Decide later:** the ordinary destination stay and eventual return remain
  available. The automatic prompt clears, but **Stay after marriage…** remains
  in Deeds until the journey ends.

This decision bypasses the ordinary year/four-story settlement threshold but
still consumes the protagonist’s one lifetime relocation. The heir path is
disabled while either member of the retiring couple participates in the active
pregnancy record, so a deferred decision can be completed after the birth.
Living abdication never marks the predecessor dead, records a legend, charges
death dues, or clears an unrelated pregnancy.

**Marriage is station-shaped rather than absolutely station-gated.** Characters carry a
social rank `station` 0–4 (`FB.stationOf` in model.js; the player's is their tier capped
at 4). Beginning courtship above ordinary one-rank reach requires the same exact-station
chain of Warm intermediaries as cultivation and gifts (`FB.rankAccessStatus`); close
personal relationships already have access. Once courtship is possible, the `proposal`
named chance still drops per step up (`balance.proposalStationPenalty`), and weddings settle
a station-scaled dowry and prestige swing (`FB.doMarry`). Matchmaking sounds out three core
families at once (`FB.spawnSuitor`): an established house (the protagonist's age to eight years
older, a step up — fatter dowry, harder suit, fewer childbearing years), a peer within five
years, and a young match eight to eighteen years younger and a step down. None has an artificial
upper-age cap, so every profile stays relative to the protagonist instead of every later-life
search collapsing to the same 45/40/30 ages. The ordinary age-fertility curve still makes younger
options more useful for extending the line. Each profile receives a population-weighted
identity from the live county where **Seek a match** is used
(`FB.marriageProspectIdentities` and `FB.pickCountyCommunity`). Only combined pairs with
people currently present may be drawn: 867 Dublin begins with Norse Pagan and Gaelic
Catholic prospects, but matchmaking never invents Norse Catholic or Gaelic Norse Pagan
residents by recombining those axes. A single-community county stays homogeneous.
The picker keeps each prospect's culture, faith, station, age, exact Standing
requirement, and dowry direction visible at a glance. Each candidate is already a
full generated character: the card paints that character's procedural portrait and
shows all five effective skills and every known trait. This presentation is shared
by every distribution. Portraits resolve the candidate's own saved sex and appearance,
independently of the protagonist's gender. Trait buttons use the shared
explanation sheet; Back and Escape retain shortlist scroll, expanded Details and
focus. Meet is a separate full-width action with its one-day cost visible.
Rendering and trait inspection do not reroll candidates or consume simulation RNG.
The selected identity, skills and traits carry into meeting, courtship and marriage; the
existing search/selection cleanup discards unchosen records. No portrait bitmap or
duplicate preview character is stored. This is presentation of existing character
data, with no new gameplay capability or technology requirement. Fertility, station-gap
interpretation, and the prospective child's identity move into the shared card
tooltip on desktop or `?` disclosure on touch and compact layouts. Once the protagonist is forty, a fourth step-down
family offers a very young adult aged sixteen to twenty-four. The available candidates persist on
the player as `suitorIds` until one is chosen in the picker or the next eligible **Seek a match**
replaces the full pool
(`FB.refreshSuitors` → `UI.showSuitorPicker` → `FB.pickSuitor`). Merely reopening
the picker reuses the current records and their saved search county even if the player has
since travelled elsewhere. Searches observe
`balance.marriageProspectRefreshDays` and spend no day or resources, including
when the player closes the picker without choosing; the usual meet-and-court
event flow follows after a choice. Outliving a spouse of higher station queues `widow_settlement` /
`house_claim` (`FB.spouseDied`, called from the mortality tick and `killRole:'spouse'`;
payout fns `dower_*`/`claim_*` in events.js — a won claim can lift a commoner to tier 2).

Technology impact review: `local_marriage_prospect_identity` is `mode:'none'` in
`FBDATA.techImpactReviews`. Drawing courtship prospects from live local culture-faith
communities is baseline social behavior with no credible research dependency.

Household-arranged pledges from birth and exact replacements are recorded as
`descendant_betrothal_replacement` with `mode:'none'`. Explicit release is recorded
separately as `betrothal_release`, also with `mode:'none'`: both are baseline family and
social authority, so no credible technology gate belongs on arranging, correcting, or
ending a descendant's match.

Player-initiated descendant-to-royal arrangements add
`player_initiated_royal_family_matches` with `mode:'none'`. Negotiating an accessible
dynastic marriage is a baseline personal and social action, and the relevant court's
technology is controlled by AI; no credible research gate belongs on the option. Reach
throughout one sovereign realm is part of that same baseline capability rather than a
separately gateable expansion.

`FB.marriageTerms` is the single transfer rule for protagonist and descendant
marriages: the bride's house pays the displayed dowry. A protagonist courtship
freezes `{suitorId,amount,playerPays}` in `player.courtshipTerms`, so proposal
status and confirmation show the exact payer, recipient, and amount that
`FB.doMarry` later settles. The wedding preflights an outgoing payment and moves
the money exactly once. Authored story weddings may use `marry:'informal'` when
the story itself replaces formal family negotiations; those marriages transfer
no dowry.

Faith inheritance sets doctrine (`FB.marriageDoctrine` in model.js). Effective
`properties.marriage.spouseLimit.m` / `.f` grants monogamy, polygyny, or
polyandry;
`properties.marriage.divorce` supplies the kind, direct/petition route, costs, and
cooldown; and `acceptedRelations` says whether another faith is eligible according to
the directional relation graph. Muslim `talaq` and Jewish `get` scale off
`dowryByStation`; pagan `sunder` costs no coin but prestige; Christians petition via
the `annulment_plea` event. `balance.wivesByGroup` is read only as a compatibility
fallback for a legacy faith definition with no inherited marriage property. The family
mechanics remain `FB.spousesOf`/`FB.canWed`/`FB.promoteSpouse`: every eligible spouse
pairing can conceive, and the first holds the spouse role. See
[religions.md](religions.md). The spouse sheet carries a
🛑 No more children toggle (`player.flags.noChildren`) that skips the conception rolls in
`birthTick` — a pregnancy already begun still comes to term, and kin households are
unaffected. Pregnancy follows its recorded parents across succession: a surviving
mother still gives birth after the father dies, and the newborn is linked as the new
protagonist's sibling rather than child. New schemes against a spouse use the shared
Assassination setup and authoritative death path. The hidden `widow_veil` definition
and `plot_spouse_end` remain only so an active version-3 plot can finish.

Beginner guidance treats marriage as establishing a household, not filling every
doctrine-permitted spouse place. **Family & legacy** completes its wedding step at the
first living spouse and explains that further marriages are optional when the effective
limit is greater than one. In that state **Seek a match** remains intentionally available,
but reads **Seek an additional spouse…** and its tooltip reports filled versus available
places. After a prospect is chosen, the **Family & legacy** courtship coachmark quotes the
current `FB.socialAttentionDaysToThreshold` result so the player knows how many days of
personal attention are required before proposing. A refused first proposal instead reads
**Seek another match…**; while the shared
prospect-search cooldown remains, its detail states the rejection and exact days left.
This is doctrine-aware presentation over the existing eligibility rules and has no
technology impact.

The first browser profile's active **Family & legacy** tutorial receives a bounded
first-child safeguard. While its eligible protagonist has married, has no child, and is
still waiting on **Welcome your first child**, the ordinary daily conception roll has a
`balance.tutorialChildChance` seasonal floor. If variance still produces no pregnancy,
conception succeeds once `balance.tutorialConceptionPityDays` have elapsed since the
first wedding made during that protagonist's active family lesson. The anchor is stored
separately from the general latest-wedding timestamp, so taking another permitted spouse
does not restart the tutorial wait. Age, spouse co-location, celibacy/marriage eligibility, and the explicit **No
more children** choice remain authoritative; the safeguard ends as soon as pregnancy
begins or the family chapter completes. This is onboarding pacing, not a global fertility
change, and therefore has no technology impact.

Catholic Bishoprics, Cardinalates, and Papal claims are personally celibate offices.
`FB.canCourt`, `FB.canWed`, `FB.doMarry`, and the queued-wedding path all reject a living
holder while preserving earlier marriages, children, legitimacy, and dynasty links. A
candidate must be unmarried or widowed and not betrothed before episcopal appointment;
a widowed Bishop may later petition for the red hat, but cannot remarry while holding
either office.

The household head arranges descendant matches from birth: an unwed resident child or
grandchild's sheet or actionable Household Plan match cell offers three sounded-out families
(`FB.spawnMatchCandidates`/`FB.sealKinMatch`/`FB.doKinWedding` in events.js, picker in
ui_modals.js; the candidates persist on the descendant as `matchIds`). The
initial search records a lazy `matchSearchTurn`; **Sound out new families** may
replace all three records after `balance.marriageProspectRefreshDays`, without
spending a day, gold, or prestige. A manual replacement restarts that
descendant's clock, while replacing a dead or otherwise unavailable candidate
does not. Existing saves without `matchSearchTurn` may replace an existing pool
immediately, and merely reopening the picker never replaces an eligible pool. A pledge
sets `betrothedId` and the yearly `kinLifeTick` weds the pair once both are 16 —
unpledged kin still auto-wed at `balance.kinMarryChance`. Past
`balance.familyMaxChars` tracked family records the unscripted weddings and kin
births pause — the localStorage-quota backstop (see
[state-and-saves.md](state-and-saves.md)) — while sealed betrothals still wed,
since a pledge is a player promise that joins two existing records. A daughter's dowry is paid at
the pledge, and the same rule applies to a granddaughter; death before the wedding refunds
it through `FB.killChar`. A son's or grandson's bride brings hers to the wedding. All four
relationships swing prestige at half the player's own `marryUpPrestige` rates, and matches
above the player's station gate on prestige (20 per step). Marriage removes that descendant
from the managed household, clears work and equipment assignments, and leaves their outfit
in the shared armory.

A living mutual betrothal under the household head's authority remains actionable until
the wedding. A managed descendant can open it from Household Plan or their character sheet
to sound out alternatives without disturbing the current pledge; choosing an alternative
atomically validates and clears both sides of the former pledge, discards an ordinary
generated former match, and seals the selected replacement. The same picker may instead
end the pledge without choosing a replacement or spending a day. A manageable resident
sibling can end an accepted pledge from Household Plan or their character sheet, and a
protagonist who inherits a live pledge receives that release action on Self as well. Any dowry already paid on the
former pledge is forfeited rather than refunded, and the confirmation states that before
the player commits. Stale, dead, one-sided, married, or non-descendant records remain
read-only instead of granting replacement or release authority.

## Child culture, faith, and house

Marriage candidate rows preview child identity through `FB.childIdentityPreview`, the
same two paths used by birth simulation. A protagonist-line child takes culture, faith,
and house from the recorded playable-line parent. A collateral child takes culture and
faith from the managed family parent while house follows the father (the family son or
the daughter’s spouse). The preview names the source parent for each field; it does not
change the recorded mother/father links.

The optional **Descendant Match Assistant** stores household limits for minimum station,
maximum dowry, maximum immediate gold expense, and maximum prestige requirement. It
reviews the same three persistent `matchIds`, applies their ordinary current-resource,
faith, close-kin, celibacy/doctrine, and royal-compact gates, then ranks qualifying
families by higher station, lower immediate expense, lower prestige requirement, and
nearer age. Saving the policy triggers an immediate review, and each New Year reviews
eligible resident descendants from birth. `matchRecommendation` records only a candidate
id and the policy signature;
it creates a Household Plan marker and one Chronicle notice, not a betrothal. Reviewing
the live policy details, saving, and refreshing a recommendation spend no resources or
days. Replacing a
prospect pool clears its obsolete recommendation and silently reviews the new
three for that descendant. The ordinary picker lists the recommendation first but preserves all manual choices, and only
`FB.sealKinMatch` can make the consequential pledge.
The household head may put an eligible descendant in the `matchCharacter` protection
scope from that same picker. Protected descendants are omitted from immediate and New Year
recommendation passes, and an existing recommendation marker is removed; their persistent
candidate families and manual pledge controls are unchanged. A match sealed from Household
Plan still spends its ordinary day, then returns to the refreshed plan instead of dismissing
the whole management flow.

Related: [characters.md](characters.md) for the rest of the character lifecycle,
[piety-intrigue-diplomacy.md](piety-intrigue-diplomacy.md) for the plot system.

**Marriage actions are presented by the character interaction card but remain
marriage mechanics.** `FB.courtshipStatus` is the explanatory form of the
authoritative `FB.canCourt` gate, and `FB.proposalStatus` adds the active-suit
and Standing-threshold requirements used by `FB.canPropose`. The card shows
travel cost and days before a remote courtship, the one personal-attention
assignment and any abandoned-suit consequence, then routes to the existing
visit, proposal event, breakoff, divorce, annulment, or arranged-match flow.
Rendering never begins a courtship, materializes a royal child, or alters a
marriage. `FB.spouseSnapshot`, `FB.canWedSnapshot`, and
`FB.royalCloseKinSnapshot` let the explanatory gate inspect an old or partial
save without performing spouse cleanup or succession repair; the explicit
courtship action performs those compatibility repairs before revalidating.

Royal children in the bounded displayed court are eager character records; collateral
branches outside it remain compact until accession or an explicit interaction needs
them. The realm card's courtship route reuses or materializes the selected child and
then uses the ordinary courtship and travel gates. A materialized reigning
spouse links between personal and political sheets; the political side retains
succession and ruler gifts while the personal side retains marriage and
residence choices.

**Stepfamily is visible without rewriting blood or succession.** At marriage,
every existing child of either spouse retains their biological parent ids,
dynasty, residence, and any royal succession membership. Royal compact children
of the spouse are materialized and reconciled with the same ordinary
parent-child links used by the family tree. The child records the additive
`stepParentIds` relationship; this places the biological branch in the single family-tree
canvas and powers kin
links, gift access, and the marriage-affinity gate. It does not make the child a
managed descendant, household worker, or heir. The relationship remains family
history after divorce or death, and restore repairs missing current-spouse
links without duplicating an existing one.

**Occupational marriage backgrounds are real state.** The station-flavored match
epithets seed a compatible career on an adult candidate; a child candidate receives that
background on reaching the age-sixteen wedding instead. In particular, a
Guildmaster's son or daughter carries `background.guildmasterFamily`; marriage sponsors
a craft/merchant player into the guild, or otherwise brings ten gold and commercial
contacts. The spouse then joins the managed household workforce and may staff an
enterprise like any other resident adult.

## Marriage discovery

Life & Family deeds, personal match pickers, and managed descendant sheets
link to **Find a marriage...**. The session-only finder selects the protagonist or
a managed child/grandchild, defaults to courts in the player's sovereign realm
and neighboring sovereign realms, and can expand to all courts. Person, house,
realm, age, faith, court rank, heir, and availability filters only affect discovery.
Each fresh general opening resets court scope to realm and neighbors; returning
from a review preserves the chosen scope. Opening a specific court may use all-court
scope to include a distant court, but clearing that court filter restores nearby scope.
Recommended sorting puts actionable pairs first. **Claims (more and higher titles)**
sums the ranks of distinct living hereditary realms where the candidate is the ruler
or appears in the recorded succession order (count 1, duke 2, king 3, emperor 4).
More title prospects break equal scores; consorts, dead records, and elective Papal
offices do not count. These are succession prospects, not immediate land transfers.
**Alliance power (realm levies)** sorts by the candidate court's current musterable
levy from `FB.realmHostAvailability`, largest first. Both explicit sorts use readiness,
name, and stable candidate key to break remaining ties. Blocked pairs retain their
explanation. Sorting remains read-only and the selection survives review returns.

`FB.marriageCandidateQuery` reads existing bounded court-family and ruler snapshots.
It never ensures succession, creates characters, consumes RNG, or spends time or
resources. Compact records show known identity and route through the existing court
opening before exact terms can be reviewed. Personal matches reuse courtship and
read-only travel checks; descendant proposals retain the selected pair and revalidate
through `FB.proposeRoyalKinMatch`. Modal history restores filters, scroll, and focus.
This includes desktop returns from the route chooser, royal match picker, lineage
review, and cultural invitation. Opening a review directly still provides a safe exit
when no previous modal exists.
No search preference or derived bonus is added to saved state.

Technology review `marriage_discovery` is `none`: finding known courts does not
expand existing marriage, household, rank-access, or travel permissions. Completed
ordinary close-family weddings can improve later defensive-alliance negotiations
(see the diplomacy design). They do not grant descendant weddings an automatic alliance.

The finder's routes, cards and return paths are described under Presentation below.

## Agreed marriage lineage

New manual proposals default to paternal terms: children join their father's house,
including a female protagonist's children. Maternal terms require both actual partners'
effective cultures to permit `doctrines.matrilinealMarriage`. Their exact cultures may
differ. The household head's culture alone cannot authorize a managed relative's match.
Autonomous unions prefer maternal terms when both partners permit them. Informal weddings,
generated courts, starting families, and automatic kin weddings also establish terms.

`FB.marriageLineageStatus` is the shared read-only eligibility boundary.
`FB.sealMarriageLineage` writes a separate contract for each couple at accepted pledge or
wedding; subsequent reform, conversion, or accession cannot revoke it. Replacement and
remarriage negotiate afresh. Dowries, residence, biological links, culture/faith inheritance,
and household membership use their existing rules. `FB.childDynastySource` supplies births
and `FB.childIdentityPreview`; conception saves the source parent and dynasty so divorce,
parental death, remarriage, and protagonist succession cannot retarget an unborn child.

A head following maternal permission may separately invite an adult eligible prospect to
adopt the head's exact culture, including all its doctrines. Both prospective partners and
the head must be adults; the prospect must be alive, uncaptured, and physically with the
head. Reigning rulers are excluded. Personal courtship and managed descendant match gates
still apply. Existing practitioners require no conversion. Success changes only the target's
culture and starts the ordinary 730-day personal culture-adoption cooldown. Marriage remains
a separate proposal under its normal rank, faith, Standing, and acceptance rules.

An attempt costs the ordinary 150-prestige personal culture price scaled by cultural
distance, plus one day, regardless of outcome. Standing must reach +60 or the current
courtship requirement if higher. Ordinary acceptance is 25 + 0.5*(Standing-60) +
2*(head Diplomacy-target Diplomacy) percent, bounded to 5-60%. Designated royal heirs need
at least +80 Standing, halve that ordinary chance, and cap at 25%. Refusal costs 10 Standing.
The campaign remembers one attempt per protagonist-target pair across cultural branch
changes, list refreshes, and saves. Confirmation revalidates before spending or rolling.
`FB.marriageCulturePersuasionStatus` is pure; `FB.persuadeMarriageCulture` performs the
transaction and its UI caller completes exactly one day for a resolved attempt, matching
other marriage transactions. Balance knobs use the `marriageCulturePersuasion` prefix.

Technology reviews `matrilineal_marriage` and `marriage_prospect_culture_persuasion` both use
`mode:'none'`: these are cultural agreement and personal persuasion, without credible
research dependencies. Succession order, blood claims, and broad playable-heir eligibility
are unchanged. Missing contracts on existing unions or pledges preserve legacy inheritance;
existing children are never rewritten.

Government ladder and social class

Dynastic match navigation asks mayArrangeDynasticMarriage independently of isLanded. The feudal ladder grants both from band 3. NPC station remains a saved class from 0 to 4 with the legacy lord/notable inference; FB.socialStation resolves gentle/noble eligibility, class gaps and minimum-station policies through the NPC's form and era. Player class comes from its current band mapping, preserving the cardinal/Pope override. Courtship, kinship, doctrine, Standing, dowry and prestige checks remain independent. Ladder changes do not rewrite a pledged marriage or existing NPC station. This is an internal refactor, with no technology change.

A rank a known person holds without land (`FB.station.personalRank`; see [realms](realms.md), *A rank held without land*) is that person's class for marriage while it is above their landed rank. FB.playerStation reads FB.station.personalSubject, so local prospects, proposal station gaps, royal-family offers and court access treat Batu or Koten as a khan, Attila as a king and Aetius or Alexander at rank 5. The Seek a match choice offers Find a dynastic match from the same subject, and proposal chance and royal-match scoring weigh FB.station.personalTier instead of the household's numeric tier. Dowry, Standing, prestige, kinship and doctrine checks are unchanged, and the household's own purse pays as before. Technology impact none.

Early Iranian profiles

The released zoroastrian doctrine and generated descendants retain their marriage settings. The fresh zoroastrian_sasanian_476 court profile inherits its one-spouse capacity, divorce prices and cooldown as simulation settings; xwedodah remains an explicit optional normative rite. Neither the profile's court assignment nor its legal reference generates close-kin households, migrates provincial communities or supplies a complete Sasanian family-law adapter. Detailed historical marriage, divorce and priest-office eligibility remain unresolved.
mesopotamian_traditional explicitly uses one-spouse capacity and direct separation without an enforced clerical celibacy rule. These are operational simulation defaults while local Harranian household and priestly discipline remain unverified. They replace inherited generic pagan polygyny and monastic restrictions, and do not claim an attested local marriage code. No existing union is rewritten.

Locally recognized dissolution

An effective faith may declare marriage.divorce.enabled false to withhold the ordinary marriage-ending action until a locally recognized procedure exists. FB.marriageEndStatus returns a visible blocker before costs or cooldowns can authorize the action. Both the direct and petition interaction routes re-read this status before payment, and the ordinary marriage-end event trigger uses the same gate. Omission retains the existing route; it changes neither legacy marriages nor first-marriage eligibility. A disabled ending is a held procedure, not proof that a tradition forbids divorce.

## Presentation

The Descendant Match Assistant exposes one native age-preference selector:
highest rank within five years either side, youngest eligible candidate, highest
rank of the same age, or highest rank strictly younger. Searches remain available
from birth. Household Plan summarizes the saved preference; live review explains
age-filter rejections. Saving changes recommendations only, never existing pledges.

The character interaction card exposes exceptional sibling courtship only on
an actual full- or half-sibling target. Its disabled state explains the first
failed hard gate or trait score. The approach review shows player trait score,
target response chance, permanent refusal, and illicit exposure versus shared
xwēdōdah recognition before spending a day. The proposal review shows the
60%-capped final chance, exact rite or irregular-union costs, absence of dowry,
compact, and alliance, plus child health-risk bands. The Guide's Family
category preserves the complete rule summary and searchable trait list.

Every live betrothal commitment names the other party as a character-sheet link. A managed
descendant's picker may replace or explicitly end the pledge; a manageable sibling's sheet
and Household Plan row may end an accepted pledge, and an inherited protagonist pledge
exposes the same release on Self. Every release surface confirms that paid dowry is forfeited.
Royal
family sheets keep their family-marriage control visible after a pledge: a pledge to a
managed descendant reopens that descendant's replacement picker, while other commitments
show the exact reason a new arrangement cannot be proposed.

An available person in a ruler's displayed family exposes **Arrange a family marriage…**
on that person's character sheet. Its bounded picker lists only the protagonist's managed
children and grandchildren, with age, station, acceptance chance, dowry direction, and
any exact blocking reason. The proposal spends its day only after one descendant is
chosen; Back returns to the same royal character sheet.

A separate **Descendant Match Assistant** summary and native management button sit above
the same ledger. Its keyboard/mobile-safe policy form exposes an enable checkbox, station
select, and optional non-negative caps for dowry, immediate gold, and required prestige.
Its live shared tooltip/compact `?` details show every currently eligible resident child
or grandchild, the recommended family (or the absence of one), station, age, dowry,
immediate gold, and prestige requirement as fields change. The same sheet saves directly,
without an intermediate review modal, and explicitly states that no pledge, resource
spend, or day advance occurs. Recommended match cells name the candidate and
terms; their ordinary match picker puts that candidate first with a visible marker while
retaining every manual family choice.
An eligible unpledged descendant's match cell explicitly offers to arrange a match. A
living mutual pledge remains an actionable cell: reopening it labels the picker as a
change, keeps the current pledge intact while alternatives are reviewed, and warns that
selecting another family forfeits any dowry already paid before sealing the replacement.
Ordinary candidate rows use a compact portrait, name, station, age, and dowry summary.
Recommendation rationale, eligibility explanations, prestige detail, social consequences,
and child-identity projection live in the shared desktop tooltip or touch/tablet `?`
disclosure instead of filling every row.
The match picker exposes a whole-descendant manual-management reservation. It removes an
existing recommendation and omits that descendant from future assistant passes without
removing their candidates or manual pledge choices.

A tier-3+ courtship-visit review also previews the possible post-wedding
residence choice. If that wedding occurs at the destination, the event flow
immediately opens a non-dismissable three-action generic modal: remain as the
abdicated protagonist, continue as the live lawful heir, or decide later.
Unavailable abdication paths stay visible with localized reasons; the first
enabled native button receives focus and all three choices receive the ordinary
number-key hints and mobile bottom-sheet layout. Deferral leaves **Stay after
marriage…** in Life & Family until the journey ends, so keyboard and touch users
can reopen the same live-validated decision.

### Marriage finder and diplomatic partners

The local Seeking a Match shortlist shows each generated candidate's procedural
portrait, five effective skills and localized trait buttons alongside identity,
Standing requirements and dowry in every distribution. Each portrait uses that
candidate's own saved gender and appearance. When every candidate asks for the same
Standing, the introduction says it once and the cards leave it out. Skills and traits wrap across the card; on compact
screens, trait buttons and action controls retain 44px targets. Meet spans the
available action row and shows its one-day cost; the shared Details control keeps
fertility and family consequences accessible. Opening a trait retains the list DOM,
scroll, expanded Details and originating focus for Back or Escape. Closing and
reopening the shortlist reuses the same candidates, portraits, stats and traits.

**Find a marriage...** appears in rulers' Deeds **Seek a match** route chooser,
and descendant match pickers, and managed descendant character sheets. A descendant
entry preselects that person. The modal uses native labeled search, number, select,
and checkbox controls in the existing scrolling bottom sheet, with full-width
inputs and minimum 44px controls. Search preferences live only in UI session state.
Existing modal history retains filters, scroll, and focus after reviewing a match
or court; proposal execution revalidates the selected pair against live state.

The Deeds **Seek a match** entry offers local prospects to everyone, with **Find a
dynastic match** also available to rulers (Baron or higher). Non-rulers have no
dynastic button, explanatory text or `W` shortcut; `Q` still seeks local prospects.
Choosing the route spends nothing and does not refresh prospects; only
choosing local matchmaking invokes the existing search and cooldown. There is no
separate Deeds finder button. Descendant shortcuts remain available; Kin has no
standalone finder button above the family list.

The finder keeps **Marriage for** visible and groups the other inputs beneath a
native **Filters & sorting** disclosure, collapsed on opening. A labeled native Sort
select offers Recommended, Claims (more and higher titles), and Alliance power
(realm levies); the selection survives nested reviews with the other preferences.
Initial focus stays on the dialog, avoiding the mobile keyboard. Each candidate is one
`SH.foldHtml` row with a procedural portrait, including read-only previews of compact
court members, the name, age, faith, court, rank and one state such as the Standing
still needed, the acceptance chance or the travel days. Rows stand in four groups with
counts, each in the chosen sort order: can propose now, need more Standing first, visit
the court first, and not possible now, whose rows show the reason. The first group stays
when it is empty and says why. Opening a row shows the Standing requirement, travel and
dowry terms, county count and capital, and **Realm levies: current/max men**, above the
actions; rows omit generic courtship/travel instructions. Both values always appear, even at full
strength, using `FB.realmHostAvailability`. Alliance context uses the title details
disclosure. Court territory is not presented as the candidate's personal property, and
marriage never promises an immediate land transfer or unconditional alliance. This is
presentation and navigation only; marriage eligibility is unchanged.

Character and court reviews retain the existing finder DOM through modal history and
restore the list position, filters and opened rows on Back. The primary Review
action spans the opened row; secondary details share a row and stack on the narrowest
screens. Courtship travel review keeps its upfront cost, each-way travel, minimum
stay, estimated Standing readiness, and personal-attention commitment visible before
departure; rate calculations and potential post-wedding residence choices use the
title Details control. Cancelling a finder-origin travel review returns to the
finder, using retained history when available; the fallback route also targets the
finder rather than the character sheet.

Every finder return, including **Not now**, Cancel, visible Back, Escape, and
browser/mobile Back, follows the list-return rules in [ui-standard.md](ui-standard.md),
even when a fallback must rebuild the list. Restore filters and expanded details
first, then originating focus without scrolling, and apply the saved offset after the
source layout and focus are restored. Finder fallback navigation keeps these
values in UI session state, never in the game save. Regression tests cover nonzero
scroll for both retained-history and rebuilt-list returns.

### Marriage lineage reviews

Protagonist, descendant, and negotiated royal proposals open a marriage-terms review with
a labeled native select, paternal default, disabled maternal option when either partner
lacks permission, and a live house preview. Native keyboard selection and the confirmation
button work at compact widths. A separate cultural-invitation review names the target,
exact culture, all-doctrine conversion, price, day cost, percentage, heir resistance,
per-pair attempt limit, refusal Standing loss, cooldown, and unchanged faith/dynasty/family.
Marriage is still a separate proposal. Opening either review performs no writes or rolls.
The Deeds proposal also uses this review; its day and proposal cooldown begin only on
confirmation, preserving the existing wartime suitor event after the terms are chosen.

### Marriage finder realm detail reads

A finder redraw shares the county count, capital and current/maximum host availability across candidates from the same realm. The cache lives only for that redraw, so filter changes and reopened views read current facts. Court and character return tests use the modal Back control, preserving filter disclosure, scroll and focused action. Close continues to exit the modal stack.
