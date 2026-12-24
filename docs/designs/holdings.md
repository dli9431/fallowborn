Institutional estate reads

Direct settlement and local holding queries use the government institutionalProperty capability for every public institution, including civic magistracies. A current officeholder's private estate does not become a public holding through the ruler alias. Capacity and county-penalty previews read Stewardship through FB.skillSnapshot, so inspecting public finances does not initialize or repair household inventory.

Colonate tenancy

The colonate system is disabled by default and enabled by late_antique. The events module shares its dependent-household scheduler, tenure presentation, paid freedom, final service and family history with manorial_tenure. Each saved archetype retains its own system membership; disabled records remain dormant. The medieval catalogue, timing, obligations and freedom routes are unchanged.

Roman estate, Gallic Roman estate and African Roman estate definitions live in data/economy.js. The regional packages name current county cells; the Roman estate package also supplies the late antique provincial fallback. They record dwelling and cultivation use, annual crop shares and rent accounts, without assigning owned plots or county powers. Data/events_peasant.js owns separate Roman duty and flight events. No medieval tithe, marriage leave, manorial facility dues, Old Custom chain or town freedom rule is enabled by colonate.

The tenure's landownerId identifies a generated living possessor separate from the public county ruler. New formation creates that person once. Ordinary tenure days replace a dead possessor with a generated estate representative and increment the tenure revision; reads and restore create nobody. This is a household estate abstraction, not a historical proprietor or a transfer of private holdings. Public conquest and ruler succession do not amend its dues or confer the possessor's consent. Stale owner, protagonist, home, family and revision reviews are rejected.

Purchase and negotiated manumission use the existing family-share quote and frozen final-service agreement, with the possessor as counterparty. Additional parents and siblings can be included through paid release. Military release requires adult male eligibility, Martial 4, +20 Standing with the living possessor and the existing soldier training requirement; acceptance frees the covered household and enters the ordinary soldier career without command or land. Ordination requires adult male eligibility, Learning 3, 25 piety, +20 Standing and a living local bishop of the head's faith; acceptance enters ordinary clerical service without creating a church office. Service release covers spouses and descendants, while collateral kin remain bound. These negotiated household releases are gameplay abstractions, not universal exemptions from late Roman law.

Flight queues a separate reviewed event with a saved once-only attempt stamp. Escape has a 55% seeded chance, costs 3 on success, moves the household and records unlawful freedom. Capture costs 2 health, 10 prestige and 20 possessor Standing; the tenure and its dues remain active. Another attempt waits 360 days, including after choosing to stay. No year-and-a-day charter is granted. All release routes close personal obligations without conveying estate land. Late antique band zero now uses the freedom route instead of ordinary station recognition; starting clerical or military work and religious promotion cannot bypass active dependency.

Technology impact is none in colonate_tenure, colonate_military_release, colonate_ordination_release and colonate_flight. Legal status, consent, personal fitness, worship and escape require no discovery. Ordinary soldier training retains its existing spear_shield_drill gate; paid release and flight remain available independently of that career requirement.

# Holdings (commoner property)

Market stalls can acquire optional council-approved operating obligations.
Their purchase total includes due permission fees; existing property retains a
lawful transition and explicit pause, closure and payment choices in its manager.
Income, physical output and upgrade benefits all share the permission projection.
See [Targeted operating laws](industry-laws.md) for scope, succession and accounts.

Applying a household staffing plan keeps Enterprise Plan open with refreshed figures
and a confirmation. Back retains the original Household Plan or livelihoods return.
On compact screens, enterprise purchase Details sits below the name and cost,
while the Household Plan entry gives Details a separate column beside its action.
The compact purchase disclosure paints after the overlapping action without a raised z-index, so it stays reachable and remains beneath the sticky modal footer.

## Moving to a founded seat

The first committed freehold-plot acquisition and the first committed enterprise
acquisition in the recorded played line appear in Family landmarks and the
buyer's Life history. These retain the actual settlement and enterprise type;
starting or inherited property is not assigned a fabricated purchase date.
Further purchases do not create additional acquisition landmarks. Moving home
to a founded seat uses the same first-per-played-head permanent-move highlight
as travel settlement and capital relocation. Property itself stays in place.

Ordinary manor recognition requires a later generation to inherit Freeholder
standing, in addition to the existing plots, prestige and investiture costs.
Buying freedom and buying plots remain available in the founding generation.
New Freeholder starts record that first generation; Gentry starts already have
the necessary freehold history. Sibling succession does not satisfy the gate.
The separate Gentry-to-Baron generation gate applies to both ordinary petitions
and new barony charters. Military rewards, religious offices and actual title
inheritance keep their existing exceptional rules. Technology remains `none`
under `rank_elevation_investiture`; establishment is a family requirement.

A funded settlement charter moves only `player.homeSettlement` when established.
Private manor, plots, enterprises and other household property remain in their
original settlements. Funding and cancellation do not change property or rank.
An heir inherits the funded charter separately from existing private property.

Settlement grants convey hereditary government and local public works. They do not
move or confiscate household plots, manors, enterprises or other private property.
A manor grants preference for that settlement only while the count can lawfully
grant it; a manor at the county seat never makes the seat eligible. Grant reviews
state the distinction before the player transfers control.


**Commoners play tall through holdings and maintained standards.** `FBDATA.holdings`
(map_data.js) is family property for tiers 0–2, bought with gold through the
permanent-property section of the household deed
(`FB.buyHolding`/`FB.holdingAvailable` in actions.js). `player.holdings` persists across
generations; bonuses via `FB.holdingBonus` (gold/prestige/piety per season, battle, edu,
health). Events gate on `holdings`/`notHoldings` and use `holding`/`loseHolding` effects.
Definitions marked `eventOnly` are excluded from the purchase picker. Rights of Common
are such a holding: the Old Custom landmark chain can secure the family's heritable
pasture, fuel, and water rights, and those rights then pass to later generations.
Succession snapshots the family's holding ids before personal and office cleanup and
restores them after those hooks, so ordinary death, retirement, and papal custody cannot
turn an owned holding back into a purchase.

**Customary Serf Tenure is distinct from owned property.** Tier 0 serf households do not
own their land; they hold customary strips and dwelling use under an active tenure archetype
(`latin_manorial`, `irrigated_fellah`, `pagan_household_service`, `dependent_farming`).
Regional packages also include `pastoral_steppe`, `woodland_dependence`, and
`norse_coastal_service`.
This tenure records recognized rights (such as post-harvest gleaning or irrigation turns)
and recurring customary service obligations (week-work, boon harvests, multure, tithes,
cartage). Customary tenure is held by custom rather than bought as property, and lawful
freedom ends all personal service obligations.

A change of local or political authority does not reselect the household's regional
tenure. It can review at most one named term: preserve everything, add one bounded
archetype-authored service, commute an eligible labor duty to a saved coin due, challenge
one current right, or restore one historically challenged right. Amendments are recorded
as semantic tenure history rather than property, modifiers, or hidden ownership changes.

Station & home reads the current county holder and its reigning ruler through the shared political role projection. A former lord retained in the role cache does not override that ruler. The read never synchronizes cached roles, creates a character or changes tenure; compact rulers retain their known name until ordinary materialization supplies a character link.

Tier-0 Toil is harvest and customary household return rather than a fixed hired wage. Its
player-facing label is Work the fields, with plain regional alternatives for herding,
irrigation, woodland and household service. The focus tooltip explains harvest income,
the absence of skill training, and that other focuses do not cancel customary duties.
Its
daily credit and expected seasonal income, plus both outcomes of the farming-year Harvest
event, use the home county's live provisions price at 75% exposure
(`1 + (price - 1) * 0.75`). The strongest immediate local disruption then applies: any
army quartered there leaves 90% yield, a hostile host 65%, opposing hosts joined for battle
50%, and an active siege or occupation 40%. The market price already carries seasonal army
demand and saved war shocks; the direct factor represents trampled fields, lost work,
seizure, and danger now, so scarcity does not erase the damage. These values are balance
knobs rather than save state.

Technology impact: `serf_harvest_conditions` is `none`. Local prices and damage to an
ordinary dependent household's work are baseline economic conditions, not an optional
capability unlocked by sovereign research.

Freedom does not convert customary strips into owned plots. Purchase, negotiated
manumission, or an Old Custom victory closes the personal tenure and raises the household
to freeholder; flight closes it without a lawful charter. In every case, ordinary
freehold land must still be acquired through the existing plot system.
Paid freedom covers the living family: the head pays the base share, living spouses add
a half share each, and every living descendant adds a quarter share, even after marriage
or departure into another household. Negotiated terms freeze the covered family and its
price when offered.

`FBDATA.householdStandards` (`data/economy.js`) is deliberately different from
property. Board, wares, quarters, luxuries, transport, and profession-specific work
outfits advance one purchased level at a time. Each level has its own setup cost,
seasonal upkeep, rank gate, and complete current-level effect. Levels pass through
succession in `player.householdStandards`, but cannot be sold, pledged, or used as
event holdings. Level one is generally open to serfs, level two to freeholders, and
level three to gentry; transport starts at freeholder rank. The five general categories
also have Baron-grade and King-grade levels with substantially larger setup and upkeep
costs. Their effects remain household-facing: health, education and research, retainer
space, prestige, and faster travel.

Three `kind:'ruler'` establishments form a separate ruler catalogue. The household guard
adds flat levy, men-at-arms, and field-battle power; the scholarly household adds flat
national research; and the household chancery adds domain capacity. Each has Baron,
Duke, and Emperor levels gated by the military, learning, or governance technology it
represents. These are discretionary gold sinks and never add income. They have no title
floor, remain saved but dormant below Baron rank, and return without a second setup cost
if the dynasty regains landed authority. This expansion is hard-gated in the prospective
technology ledger (`ruler_household_establishments`), with the existing household
catalogue as its ungated fallback.

`FB.ensureHouseholdStandards` lazily creates and clamps the JSON-safe saved map, so old
format-3 saves begin at level zero. `FB.householdStandardEffects` supplies mortality,
education, retainer-capacity, prestige, travel, research, domain, levy, men-at-arms,
battle-power, and profession-output modifiers.
`FB.householdStandardsUpkeepParts` and `FB.householdStandardsUpkeep` expose only active
upkeep. Work outfits are dormant without an eligible resident worker (or a retainer
staffing a matching enterprise). Living standards and eligible work outfits remain active
after the dynasty becomes landed, so their benefits and upkeep continue at ruler ranks.
General standards gain a title floor when reduced: level 1 for a Baron, level 2 for a
Count, level 3 for a Duke, level 4 for a King, and level 5 for an Emperor. Work outfits
may still be reduced to baseline because vocational tools do not express title dignity.
This ruler-rank expansion has technology impact **none**
(`landed_household_standards`): rank does not add a second technology lock, while every
standard level continues to enforce its existing authored `requiresTech` requirement.

At a season boundary, ordinary household and livelihood income settles first.
`FB.householdStandardsSeason` then pays maintained standards before retainers,
schooling, and finance. When the purse cannot cover the total, reducible levels lapse.
The customary order is luxuries, wares, transport, quarters, board, then other
non-work standards in definition order, and finally active work outfits. Work outfits
lose the highest active level first, with definition order breaking ties. A landed ruler's
remaining title-floor upkeep is compulsory and may leave a cash shortfall. A lost or
voluntarily reduced level gives no refund and must be bought again at full setup cost.
Every purchase and lapse writes a locale-neutral durable Chronicle descriptor.

Better the Household lets the head designate one active, reducible standard whose
next reduction saves upkeep, or restore the customary order. The review shows the
current market-quoted saving per season, remaining upkeep, lost level, and resulting
benefit or dormancy. Setting the order costs nothing and changes no maintained level.
The optional `player.householdShortfallFirst` stores the standard id with the
household. Saves without it use the customary order. Funded settlements leave the
choice in place. At the next actual standards shortfall, settlement clears the
choice and tries one level of that standard. If its rank floor, activity, maintained
level, or price makes it ineligible, settlement proceeds in the customary order.
That order also covers any gap after the first reduction. Children can restore a
stale inherited choice through the same sheet.

Technology impact is **none** (`household_shortfall_priority`). Choosing which
expense to give up uses ordinary household authority and the existing catalogue.
Bundled and JSON-authored standards use the same live eligibility, pricing, and
reduction rules, including each level's authored technology gates.

The household sheet is a compact catalogue rather than a stack of complete
asset ledgers. Each maintained living standard or work outfit is one three-part
stepper: a minus button on the left, a read-only current-state card in the
middle, and a plus button on the right. The card keeps the icon, name, current
level, current or next effect, next setup price, and live upkeep visible in the
same scan pattern as the technology catalogue; it is no longer a large
navigation action. Ruler establishments use the same control in their own section, so
their realm effects and rank or technology blockers remain visible before purchase.
Self's read-only active-standards summary wraps each icon-and-level pair as one
indivisible item, keeping dense established households legible in the narrow panel.

Hovering or focusing the plus button shows the complete next-level ownership,
scope, transfer, expiry, affordability, and projected-finance terms in the
shared tooltip. Activating it purchases one level immediately after engine
revalidation and refreshes the same household sheet. A blocked plus remains
focusable with `aria-disabled` so its exact reason is still disclosed. Hovering
or focusing the minus button shows the level that will be lost, the no-refund
rule, the resulting effect and upkeep, and the projected finances; activating
it gives up one level immediately. The minus button is disabled at baseline.
After succession to a minor, Better the Household remains available whenever at least one
inherited standard can be reduced. A child household head may give up those inherited
levels to control upkeep, but cannot buy a higher standard or permanent holding until age
16; the engine revalidates both spending paths. Landed rulers use the same reduction
control subject to the title floor above. This recovery control has technology impact
**none** (`minor_household_standard_reduction`): abandoning an expense within the limits
of household station needs no innovation.
On touch, tablet-width, and short layouts, button hover tooltips are suppressed
and one visible 48 px `?` control on the current-state card toggles both adjustment
breakdowns inline; roomy pointer layouts hide that disclosure control. There are
no separate standard-detail or confirmation sheets. Permanent property
continues to use its distinct compact purchase and owned rows. The stepper uses the
authoritative level map, purchase eligibility, and no-refund reduction rules.

Profession outfits multiply positive vocational focus resources, resident-family wages
or clerical yield, and matching staffed-enterprise output. Soldier outfits affect paid
work only. Permanent Pack Mule, Fine Tools, Good Mail, Warhorse, and other holding/item
effects remain separate productive or combat property.

**Every free rank may assemble private family land.** Repeatable plots live in
`player.landPlots` as `{provinceId, settlement}` and pass to heirs. The Buy Freehold Land
deed places each purchase in one of the home county's stable derived settlements. A
completed frontier homestead (the *Withdraw into the wastes* journey — see
[travel.md](travel.md)) grants its starter plots through exactly this table at the
materialized county's head settlement: `balance.frontierSettlementPlots` records, no
gold spent, no manor progress implied beyond the plots themselves. Every
plot supplies seasonal produce through `FB.landYield`; plots consolidated in the same
settlement receive `balance.landConsolidationBonus` for each additional plot in that
holding. A settlement is capped by `balance.landPlotMaxSettlement`.

At current balance, one plot earns 1 gold per season before consolidation. Five plots in one settlement earn 7 gold per season, compared with 5 gold for five separate plots.

`FB.manorSite` requires `balance.manorPlotRequirement` plots in one settlement. Once the
family also has `balance.manorPrestige`, Declare a Manor's always-enabled Freeholder
launcher opens the ordinary on-demand rank review. Its confirmation is greyed until the
land, age, prestige, and 200-gold/100-prestige recognition terms are met. A successful
confirmation records that site on `player.manor` and raises the player from Freeholder to
Gentry; opening, cancelling, or losing eligibility spends nothing. The five plots still
cost 120 gold each, so the direct
property-and-recognition route now asks 800 gold in total rather than ending at the land
purchase alone. The Free Farmer start owns its promised first plot. Legacy `has_farm`
saves become one plot lazily, and legacy tier-2 saves built around the old assumed manor
receive a complete holding unless their station came from the abbot/qadi path.

Declaring the first manor or taking landed rank does not close the family land market.
Every free rank, from Freeholder through Emperor, may continue buying private family
plots one at a time in the home county up to each settlement's ordinary cap. These
plots retain the same live prices, produce, consolidation bonus and inheritance;
they grant no public jurisdiction or county title. The Buy a plot of land deed opens
even when the purse is short or every settlement is full; the individual purchase
rows disclose and enforce those limits. Serfs still need freedom before buying.
Manor declaration remains a one-time Freeholder claim. Its recognition cost represents the
estate consolidation, gifts, hospitality, and public standing by which a prosperous family
could be treated as gentle; it is a playable synthesis, not a universal legal tariff. The
technology impact is **none** (`gentry_freehold_expansion` and
`rank_elevation_investiture`): ordinary local private land purchases at every free
rank and social recognition need no credible research gate. Existing plots and
in-flight recognition retain their records without a migration.

Successful freehold purchases refresh the land market in place, preserving list scroll
and focus on the purchased settlement, including when it becomes full or unaffordable.

The land market keeps each settlement purchase compact: its action face shows the
settlement and plot progress plus only the live cost and before/after seasonal yield.
The full dynastic ownership, exact site, affordability, upkeep, inheritance, and
permanence terms move to the shared desktop hover/focus tooltip. Unaffordable and
complete single-plot actions remain focusable for that disclosure but expose
`aria-disabled` and revalidate without purchasing when activated. Permanent holdings
and enterprises retain their separate pledge and staffing rules.
Each activation buys exactly one plot and refreshes the same market immediately. The
market has no batch-purchase action or intermediate confirmation sheet, keeping every
permanent land acquisition explicit and consistent.

Land clearing and tangible holding purchases use their authored `marketBasket` at the
home county's live commodity quote and round upward to whole gold. The manor threshold,
inheritance, income, and collateral value remain real quantities rather than being
repriced. Untagged mod holdings retain a market multiplier of one.

Related: [development.md](development.md) for the tier-3+ equivalent (buildings),
[realms.md](realms.md) for tiers.

**Productive property is an enterprise, not a unique improvement.**
`FBDATA.enterprises` (`data/economy.js`) defines repeatable family businesses. Instances
live in `player.enterprises` as
`{uid,type,provinceId,settlement,workerId,workerIds?,workerLocked?,level?,devAppliedLevel?}`
and pass to heirs. `workerId` remains the first assignment for compatibility;
`workerIds` is present only when more than one person is assigned. Missing `level` means
the baseline enterprise.
Acquisition order remains array order and authored `cost` is the stable base-value sort
key; neither needs a new save field. Work & Enterprises derives localized name, exact
settlement, live yield, and staffing state when sorting or grouping instances. These are
session UI choices. Household Plan reuses the selected sort for assignment labels, so
drilling between the screens cannot imply a different enterprise order.
data/economy_maritime.js changes only the Fishing Boat requirements: coastal_piloting for purchase, harbor_works for Decked Fishing Boat at upgrade index 0, and naval_levies for Fishing Flotilla at index 1. The stable enterprise id, display/localization owners, cost 40, seasonal base yield 2.5, laborPay 1.25, upgrade costs 140/420, staffing 2/3 and every population, levy and once-only development effect remain unchanged. Ordinary paid and staffed transactions own production; an unstaffed expansion supplies no yield or upgrade effects. Existing boats and completed levels keep operating without the new research requirements, and restore does not reseed knowledge or replay development. Technology impact commercial_fishing is soft with ordinary household fishing as baseline; decked_fishing_capacity and fishing_flotilla_organization are separately hard with the preceding paid boat as fallback. No northern cargo hull, sternpost rudder, graving basin, fleet or free recruitment is implied. See docs/research/technology-maritime.md.

A player without land who leads a people on the move is not offered Better the household or Work & Enterprises unless the household already maintains a standard or owns an enterprise. See Leaders and commoner deeds in mobile-confederation.md.

Enterprise income is meant for households below county rule. A player who rules a county or more (the rulesRealm station permission), or who began as a known person of a court such as Aetius or Alexander, is not offered Work & Enterprises unless the household already owns an enterprise. An owner keeps the sheet, staffing, local hires and upgrades, but the sheet lists no settlement catalogues and auctions offer no enterprise lots. FB.enterprisesOffered reads this from the deed's visibility in data/actions.js. An enterprise bought with a maritime work invoice keeps its own rules, and an auction lot already open is honored. Careers and apprenticeships of the family stay in Household Plan. Technology impact is none: rank decides the offer, and no discovery changes it.

The Work & Enterprises deed otherwise remains available to adult protagonists, barons included:
landed lords cannot resume a personal calling, but they can still manage family workers,
owned businesses, and qualified local hires. Local hiring is a baseline labor contract;
individual enterprise acquisition and upgrade requirements retain their authored technology
gates.

The enterprise purchase catalogue has a scrolling content region above its separate Back and Close footer. Compact Details stays inset from each purchase action's bottom edge, and scrolling reserves space around its full touch target. Bottom content padding lets the final disclosure clear the footer. Requirements review returns to the retained catalogue position, focus and disclosure state; successful purchases restore the same content region's position after the one deed day.
The `enterprise_child_labor` technology-impact decision is `none`: a child who
has reached the matching calling's apprenticeship age may perform ordinary
family labor without national research, while the enterprise and its upgrades
retain their own authored technology requirements.
`workerLocked:true` preserves all current worker-enterprise pairings from batch
staffing; a missing field means unlocked, so the addition remains compatible with
save format 3. One copy of a type may stand in each derived settlement, so a family may
own several workshops or stalls; further copies grow dearer by
`balance.enterpriseRepeatCostGrowth`. An enterprise earns nothing unless every staffing
position required by its current level is filled.
`FB.enterpriseWorkersFor` limits staffing to resident family, a paid retainer,
or a manageable resident unwed sibling (`FB.manageableKinKind`; see
[characters.md](characters.md)) in the matching career (and, where required,
guild rank) whose `FB.characterResidence` is the enterprise's province. A
worker under sixteen must have a chosen matching apprenticeship and supplies
half a staffing position, so two child workers replace one adult worker. A
single child may remain assigned to an otherwise empty position, but the
enterprise stays inactive until its adult-equivalent staffing requirement is
met. Once that child turns sixteen, lazy normalization counts them as one adult
and releases any now-excess assignment without changing the save shape. A
manageable sibling contributes labor only — never household membership, upkeep,
or wages — and a sibling who weds, takes vows, gains land or a crown, or moves
away drops out of the pool; the shared wedding paths strip their enterprise
assignment and loadout, and lazy normalization clears any assignment whose
worker is no longer eligible. A resident sibling has no saved residence and
follows the household home by fallback, so a permanent household move carries
their labor along instead of orphaning assignments. A retained factor or
steward is still paid through the household contract ledger; staffing an
enterprise does not turn that person into family or grant a second wage. A
separate local hire uses `player.enterpriseLabor` and creates a named, qualified worker
tied to one enterprise. The first wage is paid on hiring and the same wage recurs each
season. These contracts use no retainer or household-office capacity, cannot be moved by
the staffing assistant, and end on dismissal, death, loss of the enterprise, or after two
unpaid seasons. A
permanent household move preserves remote enterprise ownership but immediately
clears its worker and lock; an additional yield guard keeps such property idle
even before normalization. Relocation confirmation derives the exact affected
enterprise/worker pairs through `FB.enterpriseRelocationImpact`, and the Work
surface names the remote site and explains why it is idle. Legacy Orchard,
Press, Shop, Stall, and Trading House holdings migrate lazily to equivalent
enterprise instances; household rights, equipment, and cultural capital remain
unique holdings.
The staffing picker uses the shared person-assignment card to preview each eligible
worker's live yield, occupation, Standing, present enterprise, and the staffing consequence
of adding or removing that person. Manual reassignment or unassignment may override a lock
and clears every affected lock. Lazy enterprise normalization also clears an assignment
and its lock when the worker dies, leaves the managed household, becomes career/guild
ineligible, or can no longer work personally after a rank change. Valid locks survive
save/restore and succession.

Successful hiring or household-worker assignment returns automatically to the refreshed
Work & Enterprises list, preserving its view state, scroll, and originating focus.
Managers opened from Household Plan or the staffing preview return to that source instead.
Failed actions and worker removal keep the enterprise manager open.

Enterprise Plan for a household without an enterprise shows one line and the same
Open an enterprise buttons as Work & Enterprises, whose Back returns to the plan. A
position that opens no new enterprises gets the line alone. Otherwise
Enterprise Plan uses three cards: Household plan, Local workers, and Upgrades.
The two staffing cards contain their action, idle enterprise count before/after (including
partial crews), upfront payment, new seasonal wages, and extra seasonal income.
Local extra income deducts new wages and is explicitly estimated: the shared yield
formula uses a skill-4, trait-free journeyman at the required guild rank, or the
existing lead worker for partial crews, against current production chains. No people
are generated and no RNG is consumed. Actual hires may earn more or less.
The free plan is recommended when it fills every crew or matches/exceeds the local
net gain; otherwise affordable, positive local net gain is highlighted. Disabled
options explain no improvement, no whole vacancy, or insufficient gold. Neither
option is recommended as profitable when its projected gain is negative.
Standard Back/Close navigation remains available. The shared header tooltip/touch
disclosure explains eligibility, locks, reservations, and estimate assumptions.
Mobile uses the shared full-screen sheet. Individual assignments and hiring remain
in each enterprise's manager, reached from Work & Enterprises.

**Exchange family assignments** in Enterprise Plan reviews one named worker from
each of two owned enterprises. The picker offers exchanges that fit both crews and
honor the existing occupation, guild, residence and work-availability rules.
Traveling workers, unfree or captive workers, paid retainers, contracted local hires,
reserved workers and staff on locked enterprises cannot be exchanged. Other workers
keep their places, including the lead worker when that person is outside the exchange.
The review shows both assignments, current and proposed adult-equivalent labor,
gross seasonal yield, any affected household production chains and existing wages.
An exchange can leave a crew too short to produce. It spends no money or time and
leaves paid contracts in place. Leave assignments in place returns to the picker.

The exchange reviews both crews on detached state using ordinary staffing and yield
readers. Confirmation recomputes the review and writes both crews together only if
the terms still match. Existing assignment fields carry both crews through save and
restore. Ordinary `enterprises` definitions supply staffing levels, career and guild
requirements, production chains, yields and payroll. Technology impact is **none**
(`enterprise_staff_exchange`). Voluntary reassignment needs no separate research.

Upgrades provides a settlement selector and a type selector, each with one batch
button. Each click buys one next level for every eligible enterprise in that scope,
including remote properties for a type. Fully upgraded and technology-blocked
enterprises are skipped; Details names missing technologies and itemizes prices.
The full total must be affordable. Confirmation revalidates the quoted identities,
levels, blockers and costs before calling the existing upgrade operation. Upgrades
spend no day and may increase staffing needs. Selection and scroll survive redraws.
Enterprise Plan remains accessible when every enterprise is staffed. Technology
review `enterprise_batch_upgrades` is **none**: a management shortcut adds no gate;
individual upgrades retain their authored requirements.
On compact screens, upgrade actions wrap beside an always-visible Details button;
expanding the inline disclosure does not move the button outside its card.

The owned-enterprise manager is deliberately terse. Its permanent face contains section
titles, worker states, and action labels only. Enterprise description, staffing status and
guidance, owner/scope/cost/effect/transfer terms, upgrade details and blockers, staffing-lock
behavior, hire wages, and removal consequences all use the standard desktop hover/focus
tooltip or compact-layout `?` disclosure. This is presentation only; all staffing,
contract, upgrade, and inheritance rules remain unchanged.

The opt-in staffing assistant is a no-day, preview-first batch operation.
`FB.enterpriseStaffingPlan` fixes every valid locked pairing and paid enterprise-labor
contract, then considers all
remaining enterprises and eligible household workers, including workers on unlocked
enterprises. It assigns adults first, then uses two available child apprentices for
each missing adult position, and maximizes `FB.enterpriseYield` rounded to
thousandths of seasonal currency. Equal totals preserve the most current assignments,
then resolve by stable enterprise UID and character ID; no RNG is consumed. Locale-neutral
rows record the current/proposed ids and yields, lock/status state, and one of
`no_eligible_worker`, `eligible_workers_locked`, or `allocated_higher_yield` for each
unresolved enterprise. `FB.applyEnterpriseStaffingPlan` rejects a stale signature for
another review, clears only unlocked assignments, and reapplies the reviewed mapping
through `FB.setEnterpriseWorker`.
The separate `staffingWorker` protection scope reserves a person from the assistant rather
than one enterprise pairing. A protected assigned worker and that current enterprise are
fixed in the preview even when `workerLocked` is false; a protected idle worker is not a
candidate. Protection is included in the review signature and status rows. Manual assign,
replace, and unassign controls remain authoritative, and the reservation follows the person
to a new manual assignment until removed.

Enterprise yield consumes the shared computed benefits shown in Network: guild rank,
the legacy guild-member work benefit, and position/retainer enterprise modifiers. These
are not copied into enterprise instances, so a lost office, departed retainer, or changed
guild rank affects the next calculation without migrating property state.

Every core enterprise has two authored upgrades. Construction is deliberately expensive
and never raises the enterprise's seasonal gold yield. Instead, a completed tier increases
the number of required adult-equivalent staffing positions and supplies ancillary power
only while fully staffed:
county population capacity, famine or population-crisis protection, migration attraction,
levy or men-at-arms support, retainer capacity, seasonal prestige, and a one-time county
development gain. `FB.enterpriseUpgradeStatus` keeps a locked tier visible with its exact
technology or money blocker. `FB.upgradeEnterprise` pays the quoted construction price and
records only the new level. `devAppliedLevel` prevents a development grant from repeating
after the first fully staffed season. Downgrading is not supported.

A consumer enterprise may name an input type in `def.chainFrom`. While at least
one household enterprise of the input type is producing (positive yield under the
ordinary staffing and residence rules) in the same province, the consumer earns
`balance.enterpriseChainBonus` more. The farming chain uses this: the Orchard is
the farmer's ungated early capital enterprise — fruit trees predate seed
science — while the Press House keeps its Lever Oil Press gate, because press
work for the neighbors' harvests neither postdates nor requires owning trees.
The staffing assistant evaluates chains against current assignments, so its
preview can lag a plan that would newly staff an input enterprise; the seasonal
settlement always uses live assignments.

Active guild monopoly charters add another live multiplier only to staffed enterprises
whose career matches the charter's Craft or Trade profession. One incoming and one
outgoing charter may apply at once; their enterprise percentages add and are capped at
+50%. Charter records freeze their percentages when granted, but no bonus is copied into
the enterprise instance. The institutional rights pass through succession with the
household.

Each charter also carries a stable `contractId`. The named **Unpick a Guild Monopoly**
plot records that exact contract, so renewal or replacement cannot silently retarget the
scheme. Exposing the grant ends the recorded monopoly and applies the ordinary
exposed-contract consequences; taking compensation or defending the charter preserves
that same contract.

Optional ruler-granted operating terms instead link that charter to one canonical
industry law. Guild members, qualifying households and explicitly named existing
businesses can be exempt; other operators need the declared license or must stop.
The business manager retains ordinary payment, petitions, pause, resumption and
deliberate-violation choices. Court closure or suspension stops only operation,
retaining property and worker contracts. These grants create no tax or profit
bonus. See [industry-laws.md](industry-laws.md#paid-ruler-grants).

Enterprises remain distinct from tier-3+ buildings. An enterprise belongs to the family
even if it moves or rises in station; a building belongs to its county and follows
political conquest.

Eligible purchased holdings, unassigned carried items, and a complete group of family
land plots at one settlement may secure a pledged loan. Event-only property such as
Rights of Common is never offered as collateral. A pledge is reserved until repayment
or default; a pledged treasure cannot be sold or gifted, and a pledged land group cannot
secure a second loan. Default removes the named asset or the signed number of plots in
settlement. If the remaining land can no longer support its manor, the manor and gentry
station are lost. Every future obligation and pledge passes to an heir. Productive
enterprises and maintained household standards are not seized by the generic pledge
contract. Trading Houses instead open larger active trade-partnership stakes in the
Finance sheet.

Holdings and land plots are not indestructible. A defaulted loan left past
`balance.distraintGraceDays` exposes them to the lord's writ of distraint (see
[finance.md](finance.md) and [descent.md](descent.md)): bailiffs take holdings at
cost, then plots at `FB.landPlotCost`, until the debt is covered; a wartime host
standing in the home province can also burn a holding in the `devastation_raiders`
event. Items remain sacred in both paths — only `loseAllLand`'s rule applies to them
everywhere: the family always keeps its treasures.

Related: [finance.md](finance.md) for credit, default, and trade partnerships.

Enterprise staffing candidate cards show Available when unassigned, or Working at
{enterprise} in {settlement}, {county} in the shared danger color when already assigned, including to the viewed
enterprise. The location uses the existing settlement/county label. Selection and
reassignment eligibility remain independent of this visible work status.

On mobile, Work & Enterprises uses the shared full-screen sheet with safe-area padding
and pinned navigation. Card help opens inline; its controls scroll beneath the footer.
Desktop retains the centered list dialog.

The owned enterprise list shows every business by default, including staffed ones;
the shared five-routine-row preview cap does not apply to enterprise rows. Explicit
search and staffing filters still apply, including in category and settlement groups.

Buying an enterprise keeps the settlement catalogue open with refreshed prices and
availability, retained scroll, and focus on the purchased entry. The purchase still
spends its normal day. Only explicit Back returns to Work or the Household Plan.

Work separates owned businesses under Family enterprises from settlement purchase
links under New enterprises. The staffing assistant action sits above the owned
section, outside its disclosure, including when the list is grouped.

Enterprise list normalization, income breakdowns, individual production queries and
staffing previews use a synchronous read batch. Contract normalization and its
character index, profession candidates and per-enterprise eligibility are reused
within that calculation, including recursive production-chain reads. The batch
ends in a finally block; nothing persists between hiring, death, relocation,
assignment, load or subsequent calculations. Candidate arrays are returned as
copies, and production-chain cycle guards retain their existing behavior.

Annual population growth builds one detached enterprise-upgrade snapshot grouped by
county. Enterprise normalization and staffing reads share one synchronous batch;
capacity and migration attraction reuse the snapshot, including explicit zero
bonuses in counties without enterprises. Other callers keep live upgrade queries.
The next annual pass rebuilds the snapshot, so staffing, death, upgrades and relocation
are observed. Profiling exposes this cost as enterprise upgrade snapshot rather than
charging repeated enterprise scans to each county's capacity and attraction.

Enterprise staffing preview offers **Staff all local** beside Apply staffing plan.
It shows the worker count and total wages due now and each season, and requires
enough gold for the entire batch. It fills whole vacant positions through the existing
local-hire API, keeping existing assignments and leaving half positions open.
Changed quotes require another review. This is a shortcut for existing ungated local
hiring, with no new technology requirement or day cost. The preview remembers its
scroll position across redraws, management visits, and closing/reopening in the same
loaded game; loading another state resets this transient position.

The Network Household section body forms one bordered card below the section
toggle. It contains counts, costs, active standards, Household Plan, Hire a retainer
when available, character cards and Show all. The generic introductory sentence
is omitted. Collapsing the section hides the entire card.

## Family herds

A [rise path](realms.md#rise-paths) may let its households keep herds (js/rise_herds.js;
`FBDATA.herdKinds` and `herdPerils` in data/economy.js). Unless the path also keeps land
plots (`landPlots`), a herding household buys no new plots while its next rank does not
need a manor; plots it owns stay and still earn.

- Sheep and goats, cattle, horses and camels are bought, sold and earn at home-county
  market prices. Free households buy animals up to the path's limit and any owner may
  sell, at `balance.herdSaleShare` (0.75) of the price. Trading needs an adult head at
  home.
- Animals breed in spring.
- Bad seasons of the county's climate (hard winter, drought) kill a stated share of each
  kind, rounded up.
- Raids on the home county and plunder take a share, bailiffs seize animals before plots,
  and captivity takes all.
- Herds are family property. They need no settlement, move with the household and pass to
  heirs.
- A household that leaves the path keeps its animals, which earn and suffer but do not
  breed.

Herds can be a route requirement. A household with no herd path keeps plot purchases,
earns the same and draws no weather rolls. Technology impact: none (`family_herds`).

## Permanent abbey endowments

A Catholic patron can donate 100 family gold or the complete reviewed group of
freehold plots at one settlement to an existing abbey. Revalidation requires
the same plot count and no active collateral pledge. The family loses those
plots, their income and any manor at that site; the institution receives the
plots and their existing consolidated yield. This never transfers county or
settlement lordship, holdings, enterprises or another person's property. Gifts
remain with the religious community through dynasty succession. Cash enlarges
the permanent endowment rather than the spendable treasury. See [abbeys.md](abbeys.md).

Customary tenure availability

The manorial_tenure system guards dependent household tenure templates, duty scheduling, tenure review events and the associated Deed. When disabled, existing tenure records are inactive and no duties are created or collected. Ordinary household property and station rules continue to apply. Abbey donations and office effects use the abbeys system and the existing faith eligibility. See docs/designs/systems.md.

Private opening estate evidence

bookmarkSetup.estates records a declared county share, named character beneficiary, dynasty, tenure/possession/judgment basis and stable evidence id. FB.privateEstates returns detached records for character context. These records represent private property evidence, with no sovereign ownership, public jurisdiction, settlement lordship, automatic revenue or independent economic subsystem. On a holder's death, ordinary daily dispatch prefers living direct children in the same dynasty, then the oldest living member, with stable id ordering for ties. With no eligible kin the estate becomes unclaimed. Inheritance preserves county ownership, public rights and population. Opening claims separately retain demanded status and no contract; a one-third demand never initializes a grant. Technology impact private_family_estates is none because property evidence and family inheritance are baseline social relationships.

Elective crown private property

For elective crowns, a ruler's character actor and public realm actor retain separate settlement ownership and fiscal projections. Accession does not transfer the previous household's lordships or fold the elected person's estate receipts into public taxes. NPC private settlement accounts and the protagonist's personal purse continue through their existing owners; public service dues still use the declared ordinary obligations. Household inheritance remains separate from selection of the sovereign. See elective-monarchy.md.

Civic office and private property

Civic membership, magistracy, public treasury and foreign rights are separate from household land, enterprises and inheritance. Selection, office expiry, resignation, recall and death confer or end a public mandate without confiscating private property. A reviewed sovereign county grant retains private settlement holders and enterprises. Deliberate adoption of a civic constitution preserves existing household loans and property, rather than awarding the fresh bookmark's concessions. See docs/designs/city-republic.md.

Institutional property boundary

An episcopal civil rent composition changes only the existing tax remittance of
its exact delegated settlement for a finite future term. It never transfers the
private grant, buildings or military service. Accepted terms follow inheritance
of that same grant; a replacement grant or charter cannot acquire them. One-time
compensation leaves the actual possessor's household or barony account and enters
the institutional see's public treasury. See episcopal-claims.md.

A civic or ecclesiastical officeholder remains a private settlement actor distinct from the public realm. Personal settlement inheritance follows the existing heir; public counties and spiritual offices remain institutional. Current control and vacancy rules may limit public receipts without redirecting private property.

Owned material and enterprise output

Optional production exchange retains original stamped physical assets and actual holder/account authority. Purchase moves existing unreserved lots between their exact owners; it neither grants property nor changes residence or staffing. Declared enterprise-output shares use existing operational household workers and wages at the real seasonal boundary, never a second workday. The same share leaves ordinary market output and enterprise proceeds once. Actual private household production cannot be diverted to an independent public treasury's asset without payment. Source lots and receipts remain inside the production owner, and capture, ruin or changed rights suspend new transactions without replacing owners or reseeding stock. See docs/designs/production.md.

Owned maritime work on enterprise invoices

The optional maintained boat-work review can reserve actual owned paid production output and substitute its conservative value for at most ten percent of a specific ordinary fishing-enterprise purchase or next upgrade. acquireEnterprise and upgradeEnterprise remain the payment, technology, physical-site, level and staffing owners. Full-price investment remains available and existing enterprises acquire no automatic contribution. Completion can leave an enterprise idle until ordinary staffing is met. Public facilities cannot subsidize a private household invoice without a real transfer; this owner offers no such transfer. Original identity, current launching permission, finite term, cancellation and matching-save boundaries are in docs/designs/maritime-work.md. maintained_maritime_work has technology mode none; advanced enterprise stages retain their existing requirements.

## Presentation

Buy a plot of land opens the existing Buy Freehold Land sheet at every free rank,
including rulers, regardless of funds or settlement capacity. Exact affordability
and complete holdings belong to its existing focusable purchase rows and Details;
opening the deed spends no day or money. Serfs still need freedom before the deed
appears. The underlying purchase keeps the same local price, settlement cap and
family-property rules at every eligible rank.

The enterprise catalogue shows every known enterprise for the selected settlement rather
than hiding geography-, development-, ownership-, technology-, or money-blocked choices.
Purchasable rows come first, and both group headings carry their count. Every row keeps its
setup cost and base seasonal yield on the face. An unavailable row uses the shared closed
look and adds its first blocker. A purchase that would stand idle says so in amber on its
row, or once above the rows when that is true of everything on offer. The description,
primary explanation, affected place, effect, cost, and inheritance terms use the shared tooltip or
touch disclosure. An unavailable row remains a native,
keyboard- and touch-activatable button whose action is to open a compact requirements
sheet; it never attempts a purchase. That sheet lists every simultaneous blocker with
current and required values, links to missing technology when the player's role can inspect
it, and returns to the exact live catalogue view. A ready row still buys directly, while a
no-worker warning remains non-blocking and states that the property will produce nothing
until staffed. Where new enterprises are offered, the Work sheet exposes each household
settlement's catalogue entry, including when every enterprise there is unavailable. Otherwise
one line says that the household opens no new ones.

The owned-enterprise manager keeps
only section titles, worker states, and action labels on its permanent face. Its description,
active/idle explanation, affected place and stakes summary, upgrade tier and terms, staffing guidance,
lock behavior, local-hire wage, and removal consequences use the shared desktop tooltip or
compact `?` disclosure. Open positions offer both eligible household workers and **Hire a
local worker**; paid workers have an explicit dismissal control. Each enterprise with assignments
has a saved **Lock this staff to this enterprise** checkbox; locked pairings are marked in both this sheet and Household
Plan. Whenever an owned enterprise is idle, **Staff all idle enterprises…** opens a
no-day review of the maximum-yield result across all unlocked assignments. The modal's
scope explanation uses title details, while current/proposed totals and pairings remain on
the face. Each row's counts, yields, kept/changed state, eligibility, lock-contention,
higher-yield-allocation reason, and local-hire terms use the shared desktop tooltip or
touch disclosure. An idle row can open its exact enterprise manager to assign household
workers, with Back returning to the refreshed preview, or hire a qualified local directly.
Hiring pays the first wage immediately, assigns the worker through the owning enterprise
API, and replaces the current preview with a freshly derived plan.
Owned enterprise rows and management sheets consume `FB.enterpriseStaffingStatus`: their
compact text and detail view therefore agree on remote residence, missing vocation,
missing guild rank, and reassignment availability. A management sheet with no candidate
shows an explicit empty state and the next useful step instead of an unexplained blank
list.
The enterprise and retainer managers also expose a person-level **Keep out of automatic
staffing** reservation. Reserved workers are visibly marked in candidate cards; an assigned
one stays where they are in the batch review, while an idle one is omitted.
Apply is enabled only for a changed plan, revalidates stale reviews, and never spends
time or money. Back remains available in the sticky footer; applying from Household Plan
returns to its refreshed overview. When none is idle, the entry point is replaced by an
all-staffed hint.

The **Better the household…** deed remains available at every station and opens the full-screen-capable Household
standards & property sheet. It shows active standards upkeep, reliable seasonal net, and
the projected purse after one season in a compact three-cell summary before listing five
general standards, relevant profession outfits, and permanent holdings as separate
catalogue sections. Each section's explanatory copy lives on its title through the shared
desktop hover/focus tooltip and compact `?` disclosure instead of occupying permanent ledger
space. The catalogue follows Technology's dense scan rhythm: one row shows
the icon, name, level/status, current or next effect, next setup price, and current upkeep.
Owned property uses the same compact row treatment and a distinct completed state. Each
standard remains a native button and opens the complete asset/effect detail view. Upgrade
confirmation states setup cost, complete new upkeep, benefit, seasonal net, and projected
purse; a negative projection warns without disabling an otherwise affordable purchase.
Reduction applies one level at a time after engine revalidation, with its detail view
naming the lost level and no-refund/re-purchase rule. `UI.showHoldings` remains an alias to this sheet for older
deeds and mods. Landed households retain a title-scaled floor for general standards:
Barons cannot reduce below level 1, Counts below level 2, and Dukes or greater rulers
below level 3. Those standards keep their effects and upkeep at landed rank, and any
title-floor upkeep that remains after reducible levels lapse is compulsory.
Profession-specific work outfits have no title floor and remain active for eligible workers.

Maintained transport and outfits are explicitly described as expenses rather than
productive or combat property. The permanent section keeps Pack Mule, Fine Tools, Good
Mail, Warhorse, and other existing assets under their old one-time ownership rules.
The sheet uses ordinary keyboard-focusable action buttons, nested same-document history, a sticky
footer, and the `fullsheet-modal` narrow/mobile layout.

Household-standard adjustments are tighter
still: the target level and effect lead, cost and upkeep follow, and one
**Next season** line pairs projected purse with projected net. Invariant
succession and scope rules do not repeat on every plus/minus tooltip. Callers
supply live values from their own APIs; the shared renderer escapes them and
preserves the affordability cue without creating a common asset record or
mutation path.

Its full sheet separates Living standards, Ruler establishments, and Work outfits. Ruler
rows remain visible before Baron rank so the exact rank and technology path is legible;
owned entries show as dormant when landed authority is lost.
