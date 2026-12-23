Preserved ordinary dynastic accounts

A realm's optional publicTreasury:{schema:1} preserves its original treasury through starting ruler adoption while scenario.gold remains private. It changes no government, legal property or liege. Both ordinary boot and explicit-inventory boot conserve one public reserve. The existing player fiscal calculation settles the landed domain into that account once; NPC seasonal settlement does not also settle player. Existing unpaid pre-adoption military accrual is paid once, while subsequent daily host costs and actual provision purchases debit public funds directly. Market ruler dues credit public cash. Household enterprises and their attributed producer adjustments remain private.

Public grants, actual provision-provider receipts, distributions, revaluation, public construction/repairs and fiscal crises use this same account. Private contributions, work payments, personal fees, household necessities and inheritance remain separate. Private credit forecasts exclude public landed receipts, public military costs and public fiscal assignments. Ordinary treasury transfers denote realm endpoints; treasuryTransferPersonal explicitly selects the household endpoint for the opted-in protagonist, and treasuryPayPrivate moves an actual institutional payment into that household. Omitted options preserve the existing unified and elective/delegated behavior. Exact schema, aliases, terminal retirement and strict save rules are in docs/designs/adopted-public-treasury.md.

# Coin & Credit

Targeted enterprise permissions use `treasuryHouseholdPurchase` to preflight a
private purchase price and all named public recipients together. It debits the
combined amount once, credits the original accounts and rejects unavailable or
overflowing accounts before mutation. Operating-law consumers own their saved
once-only permits; opening a review creates no liability or payment. See
[Targeted operating laws](industry-laws.md).

Ruler-issued guild terms reuse those transactions for real consideration,
license payments and court fines. The law owner explicitly passes the optional
`unifiedRuler` argument as `true` to `treasuryPublicAccountSnapshot`, `treasuryCredit`
and `treasuryHouseholdPurchase` when addressing an ordinary landed player's
unified dynastic purse. Default calls still require a separate public account.
The opt-in never substitutes household cash for a separated, missing or retired
public treasury. It creates no account or reserve. A guild grant rejects a payer
and payee that are the same unified purse, preventing a fictitious paid receipt.

Fresh inherited works and opening reserves

Explicit-inventory worlds defer initial population, market and treasury setup until the complete building ledger and ruler adoption are final. treasuryInitialize can include a freshly adopted player crown in its one opening fiscal snapshot, using the same reserve formula, standing upkeep and direct-holder scope as an ordinary AI crown. A dynastic crown's resulting reserve becomes the player's existing treasury purse; an elective public account stays public, and a delegated official keeps their private scenario gold. No inventory transaction credits or debits money, and repeat or restored initialization preserves current balances. Worlds without an explicit inventory retain their existing boot/adoption order and reserve behavior. This is the existing inherited_opening_infrastructure none decision, with no new finance capability or saved accounting field.

Finite household work escrow

Household-track jobs debit the consenting AI payer's active treasury through treasuryTransfer before their first shift. The track owns the finite escrow, pays earned work into the private household purse and records every paid, refunded and still-held amount. A job never draws an anonymous source for wages. Unclaimed money refunds through the original treasury and its canonical retirement recipient; if that recipient is unavailable the saved balance remains held. Repeated choices, changed control, death and restore cannot duplicate or erase a fee. These commitments are independent of recurring household service, public-office budgets and military wages. household_finite_jobs has no discovery prerequisite.

Period currency presentation

An era or geography can declare currency as a label/icon pair or as the existing complete currency presentation definition. FB.currencyDef, FB.currencyLabel and FB.money resolve it at display time using the stamped campaign era and geography, so loading another period does not leave a stale purse. FB.money accepts an optional state in its options; the currency helpers accept state directly. Omitted state uses FB.state, and a missing campaign uses the active bookmark preview.

Priority is an explicit runtime currency mod, geography, era, then the built-in currency. Definitions are atomic rather than merged across these sources. An invalid explicit mod keeps the existing complete built-in fallback and warning. Without an explicit currency mod, the deprecated balance.coinageSymbol still overrides only the icon. A label/icon pair changes the purse label and icon while retaining built-in units; use a complete definition to change compact symbols and singular/plural unit names. All labels and unit names continue through the localization layer. Authored costs, balances, saved gold, conversion rates and economy rules are unchanged. This is presentation only and needs no technology review entry.

The Market lens keeps legend labels inside narrow map columns by wrapping text
beside each price symbol, retaining the shared readable font sizes.

Self-founded trade ventures and return cargo offer a treasury-scaled stake:
the larger of the highest standard stake and floor(current gold * 0.10).
`finance.tradeVenture.treasuryStakeShare` controls the share. Standard stakes remain
available for smaller cargoes and markets with limited stock; duplicate amounts
are omitted. Passing state to `FB.tradeVentureStakes(state)` enables scaling;
the no-state compatibility call returns only the authored standard stakes.
Formation revalidates the amount against current gold. Once funded, the saved stake
and quantity remain fixed through treasury changes, succession and reloads. Payouts
already scale with quantity and live arrival prices (or stake for legacy records).
Route overhead, return lading fees, commodity stock limits, risks and eligibility
remain unchanged. This is numeric stake scaling, with no new technology gate.

## Settlement income and dues (Phase 3)

`settlementTaxBase` splits county development tax by conserved settlement population
shares and keeps each site's village/town/city contribution. Their sum equals the
county tax primitive, including population and local modifiers. Building income and
upkeep follow the direct holder; county policy upkeep and strategic fort maintenance
remain the count's obligations. Territorial Baron no longer supplies flat landless rent.

`settlementFiscalProjection` exposes local base, gross, national bonus, upkeep,
customary dues, net, and the two capacity multipliers. Player tax, forecasts,
settlement sheets, AI accounts, and contribution projections consume this ownership
model. Personal traits, council, and other player offices remain separate additions
in the existing income breakdown. Count receipts contain a delegated baron's dues,
not the site's full income. Received dues receive no further capacity penalty or
recursive liege tax. Customary service uses the existing 20% tax/15% military charter.

NPC barons have saved `settlementLordships.accounts[characterId]` purses, initially
zero. Seasonal settlement credits local income and national bonuses, deducts upkeep
and dues once, and records the settlement period. Construction reserves recurring
upkeep and dues before allowing expenditure, including upkeep for the proposed work.
Inheritance transfers a purse once; yearly real-gold revaluation includes these purses.
Counts receive the matching dues through their ordinary treasury snapshot; the
player's settlement dues are not also mirrored as Parliament aid. Private plots,
enterprises, and manors retain their independent ownership and income.


Named ruler cash transfers pair the payer debit with the recipient credit.
Voluntary peace tribute is capped by available funds; compulsory ransom and imposed
terms retain full liability. County sellers receive payment before retirement.
Courier gifts credit from prepaid cash on successful delivery. Household dowries,
personal gifts, anonymous loot and expenditure sinks retain their existing rules.
See [the Stage 4 audit](../plans/archive/ai-treasury.md#stage-4-payment-audit-and-saved-commitments).
This accounting integration adds no capability or technology gate.

## AI treasury accounting foundation

`js/treasury.js` maintains spendable fiscal accounts for active AI
Count-and-higher realms. One seasonal direct-holder snapshot shares the county
tax primitive, counts standing buildings/fort upkeep, and transfers immediate
charter dues without recursively taxing receipts. Normal play reuses its player
tax breakdown to mirror the liege payment; it does not charge the player twice.
County support/modifier inputs are shared within each county calculation. AI tax
technology applies, but personal household, council, guild, bishopric and domain-cap
modifiers have no AI counterpart. This capability has technology impact `none`.

Food purchases debit available treasury coin immediately; market dues credit the
holder and sovereign accounts. Non-food active-host costs accrue daily through the existing supply pass,
settle once per season, and survive host loss. Accounts allow signed shortfalls;
positive coin revalues once with the existing finance ratio. Observe settles AI
accounts but omits player transfers and advances the annual stamp at ratio 1.
Available funds exclude accrued bills. Annual ordinary construction now also protects
ten seasons of necessary civilian expenses, two seasons of existing host costs
(food and non-food), and one initial food refill. The annual projection scans fiscal
inputs and hosts once; it does not commit military accrual. Each successful building
debits its live canonical realm quote once and reserves its new upkeep. Food remains
able to spend below this optional-spending reserve. Recruitment uses the military
commitment gates described in war.md; fort works retain their existing works budget
but each new tier must fit the recurring civilian balance.
Ruler sheets show available cash, accrued bills, signed balance, latest seasonal
income/expenses, and recovery status without recomputing fiscal projections.
Coin & Credit shows the last settled household producer gain, loss and net adjustment.
This expands the existing
`ai_realm_treasury` accounting capability with technology impact `none`; existing
building technology gates remain in force.
Activation replaces diagnostic balances with the larger
of the fiscal opening reserve and saved provisioning purse, clears diagnostic bills
and pending inheritance, and deletes purses once. Active repairs preserve balances.
Military decision policies index hosts once per phase and lazily quote only realms
requesting approval or replacement funding. Standalone policy calls retain eager
totals; internal callers pass `true` for lazy evaluation. Accepted commitments stay
shared within the phase. Below-minimum musters return before requesting a policy.
Military accrual shares unit rates within a supply pass and basket weights within
each county's existing price snapshot. Live troop counts remain per host; no cache
is saved or retained into the next pass. Profiler counters expose military rate
and basket snapshots separately from host and price reads.
See [the staged plan](../plans/archive/ai-treasury.md#next-steps-and-measurement-checkpoints)
for activation rebasing, producer receipts, affordability, and measurement gates.

Raised hosts pay their provisions component through automatic daily county
purchases, limited to actual available gold. Standing host upkeep excludes its
former food share; camp materials/transport, class non-food costs, mercenary
contracts and replacement drilling remain. Enemy requisition costs no coin, but
damages stocks, production and Popular support. Paid sales return a 10% market due
to county rulers (80% holder, 20% sovereign if distinct). Actual daily cash movements
participate in the existing seasonal net balance. See war.md and markets.md for stock conservation.
The income forecast shows estimated provisions consumption at current local prices
separately from standing upkeep. Filling depleted reserves can cost more; the estimate
does not itself charge gold, and switches off with automatic purchases.

**Gold remains constant-purchasing-power game gold.** `state.economy.price` is the
nominal coin needed to buy one gold of obligations and is distinct from the
county commodity prices in [markets.md](markets.md). Once each spring
`FB.financeYear` evolves a slow, bounded, mean-reverting price index and revalues
only positive liquid coin by `oldPrice / newPrice`. Contracts, hired wages, rewards, and
other real-gold obligations keep their authored values; tangible local purchases
apply their county market quote independently. The annual
revaluation runs after the completed winter ledger, so it appears immediately
as **Coin and prices this year** and is included in the following measured
season net.

Currency mods change only this system's presentation boundary. Faces, stakes,
payouts, purse adjustments, credit limits, and price-index calculations stay
numeric in game gold; the Finance sheet and durable messages pass those numbers to
`FB.money` at display time. `smallestPerGold` rounding is never written back to the
purse or a contract, so affordability and settlement use the original values.

`FB.ensureEconomy` lazily creates JSON-safe price, shock, loan, partnership,
self-founded venture, default, and stable-id state. Old version-3 saves therefore begin at a price
index of 1 on their next annual tick; no past inflation is reconstructed.
The daily finance hook first reads the already-normalized investment list and returns
unless a live self-founded venture is actually due. Full id repair and deterministic
sorting therefore occur on resolution days and seasonal settlement, not on every quiet
day of a fast-forward. Seasonal settlement normalizes once and passes that record through
assigned revenue, loan maturity, and partnership maturity; the immediately following
annual price tick reuses it instead of rescanning the same collections. Coin & Credit
eligibility and offer construction likewise share one normalized record during a Deeds
refresh, including collateral, defaults, assigned income, and capacity checks.
`FB.addPricePressure(state, amount, years, source)` retains deterministic saved
nominal shocks for coinage and compatibility. New lean-harvest, pestilence, and
recovery calls are routed to saved county market shocks; war scarcity is also a
county production/demand/flow effect. Sovereign coinage remains an explicit
monetary shock. Existing nominal shocks in old saves age out normally. Ordinary variation and
investment outcomes use the saved `FB.rng` stream only. `lastYear` and stored investment resolutions
prevent reloads from applying or rolling an outcome twice.

There is no fixed wartime-necessities surcharge. Raised and hostile armies create
food demand, while occupation creates saved production and flow disruption. Their
effects emerge through the local provisions price and fade when the shocks expire.
Serf Toil and farming-year Harvest earnings are harvest returns rather than hired wages:
they partly follow that live provisions quote and also lose yield to immediate local army,
battle, and siege damage.

**A negative purse is a cash shortfall, not an implicit loan.** Mandatory losses,
imposed compensation, already-incurred focus or military costs, and narrative choices
without an affordability gate apply their full authored amount and may take
`player.gold` below zero. Later income first brings that balance back toward zero.
The shortfall has no lender, face value, interest, loan deadline, default, or distraint;
only a signed finance contract creates those creditor rights. Landed households
separately face the fiscal-crisis progression below. It therefore
is not revalued by the annual coin-price step and is not included in outstanding
contract debt. Death dues and forced purse confiscation take positive liquid coin
without forgiving an existing shortfall.

Standalone voluntary purchases, gifts, investments, ransoms, settlement offers,
freedom purchases, manual loan payments, and event options with `goldMin` remain gated
by their full cash price and cannot create or deepen a shortfall. An event option with
an authored negative-gold effect but no affordability requirement is a commitment to
pay the full result, not a free benefit at an empty purse. Locally quoted necessities still consume only available
coin and record any unmet share as market hardship. Household standards still lapse,
retainers may go unpaid, and schooling pauses instead of silently financing those
choices. Raised-host logistics are an incurred obligation and do deepen the shortfall.
The household's first-lapse choice is checked only when liquid coin at maintained
standards settlement cannot cover their live upkeep. It changes one reduction at
most, with the customary order covering any remaining gap. The same ledger charges
remaining standards, including compulsory landed upkeep, and leaves an existing
negative balance intact except for compulsory charges.
Coin & Credit appears for a serf with a negative balance and explains this distinction;
the topbar and resource breakdown render the signed amount in the warning tone.

Technology impact: `negative_household_gold` is `none`. Cash shortage and the
consequences of incurred obligations are baseline household conditions, not an
advanced capability; formal credit keeps its existing per-contract technology gates.

**Contracts state exact terms.** Pledged loans, merchant advances, and loans
against revenues grant base gold now and record a fixed face value. A nominal
face is divided by the current price index when repaid, so inflation eases it
and deflation increases it. A lender faced with repeated defaults or crown
debasement may instead demand a real, weight-denominated contract whose due
value does not move. `FB.reliableGoldIncome` is the shared numeric seasonal net
used by the gold ledger and credit capacity; windfalls, sales, other loans, and
unmatured investments never count. Its recurring costs include resident-family upkeep,
active maintained household standards, retainer contracts, local household scarcity,
the live raised host's base/levy/archer/cavalry/retinue/mercenary logistics, and the disclosed
fees of current schooling arrangements. The same components are itemized by
`FB.incomeBreakdown`, with maintained standards separate from basic household and family
costs, so the gold sheet, Finance net, credit capacity, and prudent building automation
share one result.

A pledged loan may be secured by one unassigned treasure, one eligible permanent
holding, or every family land plot at one settlement. Land is valued as a group at
the base plot price, so an established freehold or manor can support materially more
credit than a small household object. The pledged principal is capped at 70% of that
asset value and 400 gold, while capacity counts 60% of collateral value alongside
reliable income, standing, and existing debt. The exact plot count is frozen when the
contract is signed: later purchases are not silently added to the pledge. Maintained
household standards remain recurring expenses rather than saleable property and cannot
be pledged; productive enterprises retain their separate contract and staffing rules.

Landed income keeps one calculation order in `FB.playerTax` and its displayed mirror.
Each county's tax base (`countyTaxBase`) combines its base development (`dev * taxPerDev`),
its active settlements from `FB.settlementsOf` (Villages 0.75g, Towns 2.0g, Cities 4.5g,
scaled proportionally by the applied tax rate), and the county's demographic multiplier
(`FB.countyPopulationFactor`). Direct demesne rent first takes the domain penalty, then
grouped `estate.rent` trait bonuses are added as localized named ledger lines. Rent-Shrewd
contributes +10%. The enlarged rent participates in the later national-technology, Royal
Council, position, guild-monopoly, and liege-aid arithmetic; vassal dues are never included
in the trait base. The two profitable Rent-Day choices and each extraordinary-tax
collection that actually yields coin add one Rent-Shrewd acquisition point; three award the
reputation.

Loans mature as lump sums at season boundaries. An affordable maturity repays
automatically. The first miss adds the signed 10% face penalty and grants two
seasons; the second enforces the disclosed default. Pledged property is taken
in settlement. If pledged land no longer leaves enough plots beneath the family manor,
the manor is forfeited and a gentry household falls to freeholder. Merchant and landed
defaults assign one quarter of regular revenue until the remaining obligation is cleared.
At most two loans may be
open, no loan may begin during a revenue default, every default closes the
credit market to the household for four seasons, and pledged treasures cannot
be sold or gifted. Death dues are assessed first; mature debt then settles if
possible and every remaining id, face, denomination, deadline, and pledge
passes unchanged to the successor.

Credit forms are discrete technology unlocks. Standardized coinage opens pledged
moneychanging, notarial contracts open merchant advances, exchequer accounts open landed
revenue credit, and sea loans open trade partnerships. Mint assaying is required for
sovereign debasement and recoinage. These gates are checked when offers/actions are
enumerated; an already signed contract remains enforceable if sovereignty later changes.
Self-founded trade ventures are a household action for adult freeholders and gentry and
do not require sea-loans technology.

Technology impact: `expanded_pledged_collateral` is `none`. Land and durable household
property broaden the security accepted by the already-gated pledged-loan form rather
than creating a separately gateable capability; the contract still requires
Standardized Coinage.
Finance and trade scalar technology bonuses are capped by `FBDATA.techCaps`. The finance
bonus multiplies computed credit capacity before outstanding debt is subtracted; the
trade bonus multiplies staffed merchant and craft enterprise yield.

Every default also costs prestige. A crowned ruler loses council authority and
Standing with each councillor; a sworn landed ruler loses Standing with the liege, giving
the existing political institutions a visible hold over failed finance.

**A default left to rot becomes a writ of distraint (tiers 0–2).** Coin & Credit
shows the remaining grace beside an active default and retains a full-balance
settlement action throughout default. The contract confirmation warns of the
court path before signature. Once a defaulted loan is older than
`balance.distraintGraceDays`, the creditor can bring the lord's writ
(`distraint_writ` → `distraint_seizure`): the household may settle, yield an
asset, or stall and be seized. Bailiffs take holdings at cost value, then land plots
at `FB.landPlotCost`, cheapest first, until the book-debt is covered — items are never
distrained, and the take reduces the defaulted loans' faces directly. The event
previews the exact balance, holdings, number of plots, and final station consequence.
If nothing remains and the debt still stands, the last claim is split by current
station: gentry forfeit the manor (`manor_forfeit`), freeholders are bound as serfs
(`bondage_sentence`), and existing serfs receive extraordinary labor service
(`debt_labor_sentence`). Flight preserves the current tier but carries the debt to a
new parish. See [descent.md](descent.md).

**Trade partnerships are real investments, not deposits.** A merchant or
craft household can commit coin for four seasons; established trade houses and
guild rank open larger stakes. At maturity a single stored seeded roll produces
loss, partial recovery, ordinary profit, or exceptional profit. The existing
Caravan event uses the same contract path. The Finance sheet calls the form a
commenda, qirad, or trade partnership as appropriate. There is no passive
interest-bearing savings account. These records are explicitly presented as backing
another merchant and retain their independent three-partnership capacity.

Direct guild advancement shows a congratulations result with the new rank, Guild
Standing and prestige gained, and the enterprise bonus for that rank and opportunities.
The paid fee is omitted. Continue completes the existing one-day career flow;
opening the character sheet retains the result without repeating advancement.
Successful officer and guildmaster elections include congratulations and rank benefits
in their existing recorded result, without a second acknowledgement screen.
This presentation change does not alter eligibility or technology dependencies.

Guild rank above master is political rather than a purchase. Membership and master rank
retain their direct advancement gates, but officer and guildmaster require a vacant office,
an eligible current rank, nomination expense, and a vote defined in
`FBDATA.elections`. The campaign shows each weighted constituency and rival, then permits
one of canvassing, favors, expense, or reputation before the recorded vote. Victory creates
a territorial profession-specific fixed term; defeat creates the rival term and a
candidacy cooldown. Expiry returns the worker to master (or from guildmaster to a still
valid officer term). Guild Standing remains both visible support and, for favor tactics,
a spendable reputation rather than a second currency.

**Bounded market auctions are immediate household choices, not a market simulation.**
**Attend auction…** is available once per configured year in a home town or city with a
valid lot; a rare invitation opens that same flow. `FB.beginAuction` owns the shared
cooldown and revalidates age, captivity, venue, and lot availability, so the deed,
invitation, and direct callers cannot create separate market clocks. Opening saves exactly
one `player.auction` record containing the venue, lot, opening call, fixed increment,
seeded rival maximum, and bid count. The player has at most three bids of one, two, or
three increments. The rival either counters immediately from its saved ceiling or
drops out; only a winner pays, so a loss or withdrawal after any countered round costs
no coin.

Lots are an unowned Fine/Famed item (transferred through the ordinary item API), one
valid neighboring foreign county title right (the existing single fabricated-claim
record, with `source:'auction'`), or an ordinary family enterprise at the exact venue.
Enterprise lots are offered only where Work & Enterprises offers new ones (see holdings.md).
The auction itself and ordinary heirloom lots have no technology gate. Historical military
item lots inherit their production gates. Enterprise lots inherit the
selected enterprise's own `requiresTech`; county title rights require Notarial Contracts,
with ordinary claim fabrication and other war rights as the fallback. Once a lot opens,
it is grandfathered through resolution if allegiance changes its effective technology.
An existing fabricated claim excludes title rights rather than being replaced. A
temporary repeatable item is discarded if the sale is cancelled or becomes invalid;
the normal enterprise acquisition and staffing rules apply to a winning business, so
it can be idle. Lot-family weights and requirements live in `FBDATA.auctionLotTypes`;
opening/increment ratios, rival range, cooldown, and round cap live in `FBDATA.balance`.
There are no bidder purses, stock lists, clocks, or daily auction work.

**Self-founded ventures are separate household investments.** Any adult tier-1/2
protagonist may choose a configured stake, buy one commodity basket, select a reachable
development-4+ market, and pay route overhead separately from the invested capital.
The stake buys `stake / originPrice` units and removes them from origin stock.
Maintained transport may reduce the overhead and route time but never the stake. The
household may have one active self-founded venture by default regardless of its passive
partnership count.

A venture dispatched from home records the commodity, quantity, origin quote,
destination, exact route, cautious/bold strategy, stake, overhead, due turn, outcome bands, and a formation-time modifier
snapshot. Its duration is `max(90, 30 + round-trip route days)`. Stewardship, merchant
or craft guild privilege, a Trading House, national trade knowledge, and destination
development improve its eventual roll; route length adds risk. Positive household
bonuses are capped before the destination and route adjustments. `FB.financeDay`
resolves the record on its exact due day, stores the one seeded roll and payout before
publishing the result, and pays the current household head at the live destination
price. Delivered stock is capped at the purchased quantity even when the monetary
outcome is exceptional. Promotion and succession therefore do not cancel or retarget it.

An accompanied venture is stored inside `player.travel`. Its selected commodity,
quantity, stake, and separate overhead are frozen at departure, while the existing road encounters,
destination stay, cautious return, bold Stewardship bargain, return journey, and
settlement rules remain the travel system’s responsibility. While at the destination market,
the traveler may purchase a return cargo from local market stock using discrete stake brackets
(10, 20, or 50 gold) plus a 10% lading fee, selecting a cautious or bold return strategy.
Upon arriving home, the return cargo is sold in the home county at live market prices, delivering
goods into local inventory and awarding profits based on the chosen strategy and price difference.
The old ten-gold direct `FB.travelStart("trade")` compatibility path remains valid for mods, but the core UI
routes Trade Venture through the stake-and-market setup.

The owned-venture API is `FB.tradeVentureStakes`, `FB.tradeVentureEligible`,
`FB.tradeVentureMarkets`, `FB.tradeVenturePreview`, `FB.tradeVentureCanStart`,
`FB.startTradeVenture`, `FB.activeTradeVentures`, `FB.tradeVentureActive`,
`FB.resolveTradeVenture`, `FB.tradeVentureReturnEligible`, `FB.tradeVentureReturnGoods`,
`FB.tradeVentureReturnPreview`, `FB.tradeVentureCanLoadReturn`, `FB.loadTradeVentureReturn`,
and `FB.resolveReturnTradeVenture`. `FB.financeActivePartnerships` and
`FB.financeActiveTradeVentures` keep the two investment capacities explicit.

Guild monopolies may remain legacy profession-wide records or carry a typed scope.
Craft privileges match one local Workshop basket. Merchant privileges cover local
exchange or one exact saved corridor; a corridor improves matching distribution,
endpoint merchant returns, and exact-route commodity ventures. Numeric fees, taxes,
opinion, authority, and duration remain frozen, and the unchanged exact `contractId`
continues to identify intrigue targets. New corridor grants require `guild_charters`;
ordinary commodity ventures are the visible fallback.

Independent Kings and Emperors may debase the coin once every five years for
seigniorage. The action previews the exact grant and price shock, damages
prestige, popular trust, council relations, and future terms, and never rewrites
signed contracts. A later costly recoinage applies negative price pressure and
restores lender confidence gradually.

Finance tunables live in `FBDATA.balance`; contract and venture terms live in `FBDATA.finance`
(`data/economy.js`) and may be overridden by runtime mods. The Finance sheet is
a no-day-cost deed and keeps the nearest deadline at the top on narrow screens.
Routine checks remain silent; signing, repayment, arrears, default, inheritance,
investment resolution, material price movement, debasement, and recoinage use
durable Chronicle message descriptors. Finance actions and notices use the broadly
supported money-bag icon rather than the unsupported coin glyph.

Serfs with a saved last-season army producer adjustment can also open Finance to
inspect that settlement, including a zero adjustment. This visibility rule does
not change eligibility for loans, investments, coinage or other financial actions.
Army-trade adjustments and household net income use signed money values: green
gains, red losses and neutral zero. The household-means Details tooltip briefly
explains borrowing limits and eligible collateral instead of repeating a paragraph
in the ledger.

Related: [markets.md](markets.md) for local commodities and tangible-price boundaries,
[time.md](time.md) for tick order, [state-and-saves.md](state-and-saves.md)
for persistence, [holdings.md](holdings.md) for pledged property, and
[ui-standard.md](ui-standard.md) for the shared presentation rules; the Finance sheet itself is under Presentation below.

County modifier upkeep is another disclosed recurring cost. It is charged only for
directly held counties and enters seasonal settlement, `FB.reliableGoldIncome`, and
`FB.incomeBreakdown` through the same `FB.modifierUpkeep` source. Great-holy-war
`supplyUse` adjusts the live raised-host logistics total and receives its own ledger
line. See [modifiers.md](modifiers.md).

Historical military equipment extends item lots to Masterwork repeatable gear. Fresh lots inherit the item technology, date, and regional production gates; open lots remain grandfathered. Seasonal shops and peddlers carry Plain and Well-made versions. See [items.md](items.md).

Guild promotion results retain actual money and prestige changes beside the rank
and Guild Standing gain. Acknowledgement and character-sheet returns cannot repeat
the transaction.

Daily finance and political trade counts share a transient investment schedule. It scans retained history once, then checks only live commitments until creation, resolution, list replacement, or explicit `FB.ensureEconomy` repair. Venture deadlines and resolution order are unchanged. Direct edits that reactivate settled historical records must call `FB.ensureEconomy` afterward; no cache metadata is serialized.

## Shared government budgets and public distributions

Landed players (tier 3+) and AI realms use `FB.governmentCostParts` for the same
public-government costs. `FB.playerGovernmentCosts` supplies actual player landed
receipts after liege deductions; AI snapshots use income plus immediate dues received
minus dues paid. Private enterprises, loans, gifts, asset sales and savings are excluded.
Administration costs 35% of those nonnegative receipts plus the lesser of 5% and
0.5 gold per directly governed county/immediate vassal. The official court costs 10%
plus the lesser of 5% and a Baron/Count/Duke/King/Emperor allowance of 1/2/4/8/16 gold.
No sovereign is charged every indirect vassal's territory. Zero revenue means zero
new government expense. Household consumption, maintained standards, retainers,
buildings, fortifications, county modifiers and troops remain separate obligations.
AI county-modifier upkeep now enters its existing upkeep total as player upkeep does.

Seasonal settlement, reliable income, the gold breakdown, credit capacity and prudent
player construction share this quote. AI necessary-expense estimates and opening
reserves include it. Government arithmetic and field-rate changes are balance changes,
not new technology gates. Initial parameters aim for ordinary peacetime saving of
25-40% before optional spending; these are calibration targets, not enforced margins.

AI construction protects ten seasons of civilian expenses (government, existing upkeep
and liege dues), with a minimum seasonal basis of 50% of gross landed receipts, plus
existing two-season field commitments and initial food refill. New construction also
reserves ten seasons of added upkeep. Savings pay for a building, but recurring receipts
must carry it: a building whose upkeep exceeds its own tax, counted at the realm's current
collection rate (settlement and county domain penalties and tax technology), is bought only
while the realm's civilian balance from the annual snapshot (receipts minus dues paid,
upkeep and government) still covers that difference. The balance is reduced by each
purchase in the same pass. Self-financing buildings remain available to any realm that
passes the reserve check. AI fort tiers follow the same rule from the last settled season,
and indebted realms in deficit let forts decay (see development.md). After annual construction, solvent AI realms
outside recovery distribute 10% of uncommitted cash above the target if that exceeds
one season of government costs or 10 gold, whichever is greater. They may distribute
only once in 360 days and must directly govern at least one county. Sustained spending
approaches a reserve-plus-surplus equilibrium; it does not impose a treasury ceiling.
Existing rich accounts spend down gradually. Player savings are never spent automatically.

`FB.publicDistributionQuote` and `FB.publicDistribution` own the shared eligibility,
live price, payment and cooldown. Players choose the minimum, twice or four times it
in Finance, with the same explicitly stated benefit. Money leaves the ruler account
as transfers to unmodeled local households; it neither mints goods nor credits another
ruler. Each directly governed county receives +5 temporary Popular support for 360 days
through `public_distribution`. Extra generosity never increases or stacks the benefit.
The API rechecks funds and current holdings; signed shortfalls cannot fund distributions.
Technology impact `public_distributions` is `none`: baseline local governance.

Finance separates projected seasonal deployment/provisions from non-food military
payments already made. AI ruler sheets show available treasury as a plain amount,
without a treasury tooltip or expandable accounting breakdown. A signed shortfall after
accrued bills appears instead as Treasury debt with the negative amount in the warning tone.


## Seasonal budget subtotals

The gold tooltip and money sheet group the same itemized estimate into Income,
Government, Buildings and forts, Household, Army, and Other costs. Each nonempty
group ends with a subtotal; Estimated net each season is the final budget row.
Groups use semantic ids supplied by the income calculation, never translated-label
matching. Building revenue includes an explicit support/rebellion adjustment and
tax rounding so visible revenue reconciles with the actual tax calculation.
Annual coin adjustment is marked as outside the recurring estimate; the top-bar
badge continues to show the previous season's actual change, including events.
This changes presentation only, without altering charges or balance parameters.


Settlement projection reuse is scoped to synchronous reads. Military muster requests
only levy/specialist amounts from the common settlement formula, skipping tax, toll,
national-income and upkeep calculations; it reuses the holding list already computed
for direct-capacity limits. County support, population factors and levy modifiers,
and actor county penalties, are read once per context. Muster input revisions clear
these records together with quotes/capacity/population shares; each daily pass starts
fresh, so daily development, support, ruler and technology changes are not hidden by
a retained cross-day cache. Recruitment blocking remains live and retries are unchanged.
The seasonal treasury snapshot and subsequent baron credits share full fiscal quotes
before any grant or building changes can occur, then discard their context. Quote and
county-input build/hit counters expose this reuse in the local profiler. No gameplay
eligibility or technology gate changes are introduced.

A context made for accounts (accountsOnly) is the counterpart of the military one: it
skips the levy, its service, the specialists and the levy modifier, and those amounts are
0 in its quotes. The seasonal settlement, the games season and a snapshot asked for
without a context use it. The games season also leaves out the office budget
(skipOffices), so its rows have no publicOffices and cannot set a reserve.
FB.settlementReads holds what one such read has already found out, the realm each person
rules and the settlements each actor holds. A treasury snapshot puts it in its context,
and settlementActor, directSettlements, settlementCapacityProjection and
settlementCountyPenalty take it as an optional last argument. Without it they look again.
It is discarded with the context. Its lists are shared, so readers must not change them.


Annual construction and public distributions can share the full treasury snapshot
when the construction pass buys nothing. The snapshot is created after annual
population, succession and ruler agency. Any successful ordinary-building purchase
clears the handoff before changing buildings/development; public distributions then
rebuild their snapshot, preserving post-construction income, upkeep and reserve rules.
The handoff is local to worldTick, never persisted or shared with seasonal accounting.
Military construction reserves are still read again for the distribution pass.
Profiler counters distinguish annual unchanged-snapshot reuse from a fresh
post-construction snapshot. This is a read-reuse optimization, with no research gate
or change to spending eligibility, building choices, simulation order or RNG.

## Fiscal crises and negotiated recovery

`js/fiscal.js` adds player-only consequences for tiers 3?7. AI treasuries keep
existing recovery rules. A shortfall exceeding two seasons of recurring positive
receipts (minimum basis 10) starts a 90-day warning. Income excludes windfalls;
expenses do not shrink the threshold. The basis freezes through warning and crisis.
The next seasonal review starts pressure at one step, adding one per unresolved
season to four. Each step contributes -10 county Popular support, -5 Standing with
the liege/direct vassals, and -5 effective Crown Authority for kings/emperors.
These are reversible contributions, not permanent repeated deductions.

Nonnegative gold starts recovery immediately. Otherwise, remaining below one
season of the frozen basis for 90 days does so. One pressure step clears each
season. Relapse resumes the episode; succession and loading do not reset it.

Coin & Credit offers funded hereditary county sales and a financial composition.
The composition converts the current negative purse into a fixed obligation,
leaving liquid gold at zero and signed loans untouched. Over 20 seasons it assigns
25% of positive civilian surplus after civilian expenses and existing lender
assignments, before field costs. Collection cannot exceed available coin or the
remaining obligation; missed collection adds neither interest nor a new shortfall.
The remaining obligation is discharged at term end, an explicit gameplay
abstraction of negotiated settlement. Restrictions last the full term even after
early repayment. No new composition is possible for 40 seasons from acceptance.
New shortfalls remain outside it. Recovery continues while those new shortfalls
stay within one season of the frozen basis; deeper renewed spending resumes pressure.

For the term, offensive declarations, extraordinary taxation, voluntary title
revocation and expansion of paid forces are blocked at authoritative boundaries.
Existing wars, defensive levies, military replacements and signed commitments
remain. Kings/emperors also grant the existing enduring office-confirmation
privilege. Finance and the privilege/government sheets disclose the restrictions.
Losing the final landed office settles the crisis and composition without positive
cash; personal loan enforcement remains separate.

Technology reviews `fiscal_crises`, `paid_hereditary_grants` and
`fiscal_settlements` are all **none**: consequences of rule, ordinary paid patronage,
and basic financial recovery must not depend on research.

### Performance contract

After one cold initialization, daily work reads scalar gold, dates and thresholds.
One seasonal civilian-budget projection refreshes the uncommitted income basis or
collects composition payments. Hot county/Standing/Authority queries read the saved
stage and ownership. The military county-cache signature includes fiscal support;
modifier-dependent political projections invalidate only when a stage changes.
No daily world scan, buyer search, growing history, serialized cache or RNG draw is
introduced. Candidate generation computes county eligibility once per county and
buyer funding once per vassal; detailed sale reviews run only on demand.

The local opt-in profiler includes fiscal day/season rows and fiscal projection,
buyer-search and buyer-budget counters. Owner acceptance compares identical saves
and seasons in ordinary play, large wartime realms, crisis and annual-boundary
bursts. Investigate a reproducible median simulation-time regression above 5%; also
check large-realm sale-screen responsiveness. Wall-clock thresholds are not browser
regression assertions; tests assert bounded work and deterministic state instead.


## Federate Revenue (476 Phase 2)

A live federate contract gives its force realm a Revenue basis for the exact
agreed service payment. The seasonal transaction checks that basis, transfers
coin between the existing treasury accounts and stamps its paid-through
period. Repeated settlement in the same period cannot pay again. If funding
fails, the agreement breaches and command ends. Loss of host, recognition
or ruler continuity expires effective service. The contract may promise a
settlement, but the award uses the existing live grant
quote and confirmation rather than crediting land from a fiscal label.
A fiscal-agent office may collect a separately reviewed county render. Its
quote names payer, beneficiary, amount, legal basis and obligation ID; the
transaction rechecks those terms and stores a once-only receipt. It does not
redirect the ordinary county tax ledger. Contractual pay and baseline fiscal
appointments have technology impact `none`.

Tournament funding quotes use recurring civilian seasonal net, excluding focus and temporary military spending. The playerCivilianBudget options.excludeFocus flag leaves ordinary ledgers unchanged. Four bounded recurring samples smooth host quotes; loans, gifts, sales and tournament awards do not enter this history. Funding debits real household, realm or barony accounts and freezes prize/service commitments. Work installments, unused refunds, return reserves and awards settle once under edition-local keys. See tournaments.md.

Late antique purse

The late antique era declares a complete solidus currency definition: Solidi as the purse label, a coin icon, s as the compact unit, and solidus/solidi as the long singular/plural. One internal gold remains one displayed solidus. This is a period presentation unit, not a new exchange system or reconstruction of fifth-century prices. Runtime currency and geography overrides retain their existing precedence; medieval money remains unchanged.

The topbar renders the coin icon as inline SVG shapes so its visibility does not depend on emoji font coverage. Selection follows the resolved currency icon, including overrides, rather than the bookmark id. FB.money still returns plain text, and the purse button retains its localized currency label and long amount for accessibility.

Existing court purse adoption

When an authored court becomes player-controlled, its actual NPC treasury balance moves to player.gold and its accrued military charges move to treasuryAccounting.playerMilitary. The old NPC account is removed. FB.treasuryAvailable(player) quotes the available player purse for authority and contract consumers, consistent with treasuryTransfer's existing player debit and credit path. Starting scenario gold is only the fallback when the source court has no treasury; it never creates a second purse.


Government strategy integration

Government revenue dispatch preserves the canonical player tax lines and realm treasury receipt calculation. County/site bases, subordinate remittances and lender/fiscal assignments use the same strategies at projection and collection. Private income and transfer bookkeeping keep their existing sources. See docs/designs/governments.md.

Assembly public accounts

Community profiles bound local public income, levy contributions and protected reserves. Nomination charges use the candidate’s personal wallet for the protagonist and the polity treasury for NPCs. Outside agreements transfer one reviewed public payment between actual treasury counterparties. Temporary dues require collective assent, have an expiry, cannot overlap active dues and remain within the total public-income ceiling. No mandate permits pledging all households or selling communal land. Direct render quotes cannot invent new community household charges. See docs/designs/assembly-polity.md.

Source-backed public remuneration

Public office remuneration is paid from the same treasury that receives the referenced county receipts through the ordinary fiscal path. Actual salaries/revenue shares debit that payer and credit the officer once per period; projected household income never performs a second credit. Local pay precedes remittance, withholding creates real recoverable arrears, and audit/repayment/confirmation have separate reviewed consequences. Missing/inactive treasuries cannot issue pay. Ended assignments retain real arrears, while private estates and enterprises retain their existing income. See docs/designs/administrative-monarchy.md for source caps, conservation and accounting order.

Aristocratic provincial commitments

Hereditary family assignments use the same county source, publicTerms ledger and payroll. Provincial terms declare retained public receipts and levy commitment separately from private estates and personal governor pay. Aggregate source assignments remain capped at one. Withheld or ineffective local assent reduces the existing public tax base, while private production retains its normal owner. Negotiation debits the actual court treasury after full revalidation; enforcing a legitimate claim costs local popular support. Paid peace tribute and alliance/protection retain their existing, distinct contracts and conserved counterparties. See docs/designs/aristocratic-monarchy.md.

Mobile coalition accounts

Coalition and private household money remain separate. Recruitment costs debit the real coalition treasury. Bilateral access, tribute and protection debit the actual agreed payer and credit the other court once on acceptance. Food trading exchanges real local market stock with real treasury payment; stock movement inside an owned county makes no payment to the same treasury. Local personal service pays the actual household once per day from the coalition treasury and consumes food. A countyless coalition receives no demesne income or phantom county levy.


Elective crown accounts

For a player-controlled elective crown, realm.treasury remains the public account and player.gold remains household money. Public receipts, government costs, distribution and field expense route to the existing crown account; private wages, holdings and household inheritance keep their normal owners. Receiving or relinquishing the crown moves the account with the institution without gifting the previous household or charging daily military expense twice. See elective-monarchy.md.

An elective incumbent's private settlement actor remains distinct from the public realm. Personal estate receipts and ordinary personal religious-office income enter household cash; public taxes do not. Household credit capacity, reliable income and the gold breakdown use the same private income boundary and exclude crown government and field logistics expense. The elective review shows the separate available public treasury. Military costs accrued before accession settle once from that treasury.

Civic treasury and foreign receipts

A civic polity uses its existing realm treasury. Public borrowing transfers real lender funds into that account and repayment debits the quoted outstanding public obligation once. Temporary dues enter its ordinary receipts. Salaries transfer actual funds above the declared protected reserve to living incumbents once per season; income projections perform no second credit. An NPC magistrate's personal wallet is separate from the city account. Limited foreign revenue shares debit and credit matching amounts from one publicly held settlement, with aggregate commitments bounded by that source. Private enterprises and household credit retain their owners. See docs/designs/city-republic.md.

Ecclesiastical public accounts

Ecclesiastical receipts, remittances, military service and expense retain canonical fiscal owners. Vacancy powers and control gate public sources while private settlement production stays private. Reviewed appointment and temporal recognition fees debit only available institutional funds above the declared reserve. No new salary, loan store or treasury is created. See ecclesiastical-principality.md.


Declared trait mechanics

The traitMechanics catalogue supplies the supported literacy, prayer, social, intrigue, justice, religious and AI-policy effects documented in docs/MODDING.md. Consumers read the same effective rules for player previews and AI actors, with no historical trait-id branches. Existing numerical defaults and prerequisite checks are retained. Grouped alternative motives use their maximum contribution; independent yield/support channels use their documented sums. Legacy saved-trait migration and trait-award identities remain separate compatibility concerns. This conversion introduces no technology dependency, saved ledger or additional RNG draw.

Enterprise output and distribution now resolve through enterpriseMechanics and specializationMarketEffects. Household demand resolves through householdStandardDemand. The same staffed production and canonical finance/market operations consume built-in and imported records; no alternate ledger is introduced.


Tenure, freedom bands, bargaining timing and annual rank prestige are validated JSON roots. Candidate imports check effective event, culture, faith and bookmark references before publication. Tenure formation uses the highest-priority matching system-enabled declaration; its single unconditional fallback has no privileged id. Freedom offers continue to freeze their reviewed terms, and cache invalidation occurs only after accepted publication. The harbor-contracts.json and dune-contracts.json subsystem fixtures supply different calendars and service terms.

positionRules.teaches controls retained teachers, while positionRules.localCouncil requests the existing earned-seat check. Bounded position and local ordinance effects remain canonical income/retinue contributions. The new authoring fields do not alter saved contracts or education arrangements.

Explicit expedition contributions

An opted-in command accepts a reviewed public grant or private household contribution through FB.homeAuthority.fundingQuote/fund. Both debit the selected actual account and credit the existing command treasury once, with exact available balances and military accrual reserved. Public-account lookup never falls back to player.gold. The adopted dynastic household therefore cannot label its private money as a public grant. A successful transfer increments one bounded optional fundingRevision; a stale, recalled, expired or unaffordable review changes nothing. Existing treasuryTransfer, upkeep and debt payments retain their commitment semantics. expedition_public_funding and expedition_private_contributions have independent none technology decisions.

Finite supplier payments

Optional production exchange uses current canonical market prices and the existing treasury, household or barony account. Exact real buyer cash and ordinary reserves fund the original supplier account atomically with the material transfer; no anonymous supplier turnover or new purse is generated. Declared demand and budget are finite purchase permission, not a cash source. Owned transfers have no payment. Production receipts hold original payer/recipient identity and exact price arithmetic, while actual cash remains solely with its canonical account owner. Actual enterprise diversion suppresses the corresponding ordinary household and military producer proceeds once. The finite_production_exchange review is none; it grants no mint, issue or monetary authority. See docs/designs/production.md.

Split public purchases

FB.treasuryPurchase(state,payer,recipient,spent,payment) validates two distinct existing public accounts, finite nonnegative costs, the complete available-funds requirement and the seller's finite balance. It debits spent+payment from the payer once and credits payment to the seller. Accrued military bills remain unavailable. No tolerance permits a real shortfall, and rejected purchases change neither account. This is the atomic accounting owner for expedition training plus finite food purchases; existing ordinary transfers retain their strict affordability checks.

## Economy as data

A baron's castellany rent (6 a season, scaled by the home county's tax modifiers), the goods the daily host upkeep quote prices (materials, transport, wares and luxuries) and every host's base basket (materials 0.25, transport 0.2), and the event customs a fiscal settlement or land sale checks (the revocation customs for the purchased-land refund, the hiring customs for the hiring restriction) are balance keys in data/tax_sources.js. FB.playerTaxParts and js/fiscal.js read them with the player's realm as the subject; the host upkeep quote reads its goods and basket once per supply pass for the whole campaign, because a county's quoted baskets serve every realm's hosts there. The fiscal crisis stages keep their fiscalCrisis key, now also read through FB.balanceFor. With today's values revenue, upkeep and crises are unchanged. FB.revenueBalanceFaults checks a mod's values. Keys, ranges and shapes: docs/MODDING.md (Economy as data).

Tax sources. A realm's seasonal tax is the sum of its tax sources (FBDATA.taxSources, joined from data/taxes_west.js, data/taxes_east.js and data/taxes_south.js). Each row assesses a basis (development: the customary settlement assessment; population; a faith or culture community, optionally only where its faith is the same as or other than the realm's; market flow; land; or tribute from direct subjects) at a rate, less a collection cost, and applies to the government forms, cultures, faiths and eras its eligibility lists. js/treasury.js compiles the rows once per catalogue (a mod reload rebuilds it) and caches one table per combination of the identity fields some row reads, so the default row, which reads none, is a single table shared by every realm and each realm's lookup is constant-time. FB.taxSourceRevenue gives a realm's lines and total. The AI fiscal snapshot takes a realm's tax from it and passes the lines to the government realmIncome hook as sources; FB.vassalTaxContribution remits a direct vassal's total; FB.playerTaxParts takes the player's rents from it and keeps the lines as a non-enumerable breakdown (parts.sources). Player and AI totals therefore come from the same rows. A subject owes tribute rows at its liege's rate on its own customary assessment: it is added to an AI subject's dues out and to the player's liege cut (parts.tributeDues when there is any). The default row customary_revenue is the customary assessment at rate 1, and a total starts from its first line, so the default total is exactly the customary tax. The regional files add standing sources for late antiquity, Visigothic Spain in 711, the Umayyad and early caliphal faiths of 634 and 711, and Mongol tribute in 1241 (West: Roman land tax, poll tax, annona, Frankish census and tolls, Gothic land tax; East: Byzantine hearth tax and synone, steppe tribute, Slavic tribute, Mongol tribute; South: Sasanian land and poll tax, Aksumite tribute and dues, caliphal and Umayyad kharaj, ushr, zakat and community jizya). Because tax source eligibility has no date selector, 867 and 1066 keep their customary revenue total and period taxes there appear only as opt-in extraordinary levies. A row's support changes popular support in the collector's directly held counties (a community row by that community's share of each county) and its Standing changes the player's Standing with each direct vassal while the player's realm collects it; both join the fiscal crisis contributions (FB.fiscalSupport, FB.fiscalStanding) only when nonzero.

Extraordinary levies. FBDATA.extraordinaryLevies rows have a duration, a yield, Standing and support costs, consent and eligibility. FB.extraordinaryLevyQuote prices one for a realm: yield times its seasonal tax from its sources, rounded up, with the first blocker (unavailable, no land, already in force, a fiscal settlement, the council's refusal while crown authority is too weak, the Estates' refusal while their vote chance is below extraordinaryLevyEstatesConsent, no receiving treasury, nothing to collect). Council and Estates consent apply to the player only. FB.imposeExtraordinaryLevy applies a reviewed quote: the treasury receives the sum, the player's direct vassals lose its Standing once, and its support cost lasts its days, recorded as state.extraordinaryLevies[realm][levy] = { start, end } and cleared daily by FB.fiscalDay when it ends. The player reaches a levy through a declarative deed whose routine runs the extraordinary_levy operation, and demand_taxes keeps its own transaction. The regional files ship opt-in levies with deeds: West church tithe, census and tolls, heregeld and leidang; East kapnikon, synone requisition, Rus tribute round, Bulgarian tribute and steppe tribute gathering; South wartime advance kharaj, zakat and ushr collection, military iqta, Fatimid iqta and Ethiopian tribute round.

Crisis consequences. What a crisis stage costs is the balance list fiscalCrisisConsequences: entries for popular support, Standing (with the liege and/or direct vassals) and crown authority, each perStage per stage from fromStage, defaulting to the fiscalCrisis steps. The default list reproduces the costs above.

Technology impact: none for the moved keys, typed_tax_sources, extraordinary_levies and the regional tax rows. A realm's taxes follow its government, culture, faith and era, and a levy follows consent, Standing and support; no discovery grants or ends either.

## Presentation

Venture and return-cargo stake pickers expose a larger treasury-scaled amount alongside
standard stakes. The explanation identifies the current percentage, whole-coin rounding,
extra fees and market stock limits. A changed treasury invalidating a reviewed stake
requires returning to the stake picker; it never silently increases the charged amount.

AI ruler cards show one read-only Available treasury line beneath realm muster.
Both lines use a contextual icon and bold accent-colored amounts, with normal-weight labels.
It reports cash after accrued military bills, floored at zero. The full account
ledger, settlement history and recovery policy are not displayed on ruler sheets.
Coin & Credit includes the last season's producer gains, requisition losses and net
adjustment. Essential numbers remain visible; reserve/settlement explanations use
the shared Details hover/focus and compact question-mark disclosure. Both use
existing label/value rows, money formatting and modal Back/Close behavior, with no
new navigation or daily UI work. Reads do not settle, initialize or pay accounts.
Network > Trade & Guild > Finance remains available to serfs with saved army-trade
settlement history. Opening that history does not unlock restricted finance actions.

The gold income breakdown lists the player's tax by source. The first source
keeps the existing **Rents from your lands** (or castellan's stipend) label and
any castellany rent; every further source is its own line under its data
name, and the county and settlement capacity penalties stay separate lines,
scaled by the sources' parts of the customary assessment. With the default
row alone the breakdown is unchanged. An extraordinary levy deed shows the
levy's first blocker on its face, and its Details list what it collects now,
its Standing cost with each direct vassal, its support cost and days, and
the consent it needs. The county sheet's **Fiscal hardship** line includes
tax source and levy support costs.

The Deeds panel offers **Attend auction…** only when a
town/city market can present one valid bounded lot. At title-owning station its description
keeps the exact Notarial Contracts lock for county-title lots visible without disabling
the rest of the auction. The auction sheet shows the exact current call and round, keeps
unaffordable bids visibly disabled,
and offers a deliberate leave control; countered bids replace the same modal view.
Opening and closing it uses the generic modal's normal activating-control restoration.

The gold topbar renders an actual negative balance in the warning tone. Its resource
breakdown explains that future income first clears this cash shortfall and that it is
not a signed loan. Coin & Credit repeats that explanation before formal obligations,
including for a serf whose shortfall is the only reason the sheet is relevant. Amounts
stay signed through `FB.money`; voluntary unaffordable actions remain disabled by their
ordinary price checks.

The no-day-cost **Coin & Credit** deed opens a full-screen-capable Finance sheet. It is
listed for every free station; a serf sees it only once the sheet holds
something actionable for that station — obligations on the book, or collateral
that secures an actual pledge offer (`FB.financeUiRelevant`) — and the Network
panel's **Finance…** shortcut follows the same rule. Active
obligations are ordered by deadline before metrics so the urgent contract remains first on
a narrow phone. The sheet shows purse, price index, last movement and purse adjustment,
reliable net income, credit capacity and defaults, exact loan faces/current values/dates,
pledges, and investment maturities. A revenue default at commoner station keeps a
direct full-balance settlement action and shows the exact days until its writ becomes
eligible; the signing confirmation discloses that unresolved default may expose
holdings, land, and station. The writ event defines distraint as court-authorized
property seizure and lists the live debt, named holdings, plot count, and
station-specific final consequence. Passive partnerships are labeled as backing another
merchant. A separate self-founded venture section shows its destination, strategy, stake,
separately paid overhead, and exact resolution date, and opens the shared stake/market
setup. Borrowing, investment, debasement, and recoinage use a
final confirmation whose first action receives focus; every term and default consequence is
visible above the buttons. The money source sheet also carries a non-recurring **Coin and
prices this year** line.

The sheet is a stack of cards. On a screen wider than 700px the household means fill two
columns inside one card, and the remaining cards pair up: army trade income beside field
army expenses, loans beside the player's own venture. A last unpaired card takes the full
width. Narrower screens use one column. Each label keeps its amount on the same line at
the right edge. When army trade or field expenses are all zero, their card is replaced by
one line under the household means. The backed-venture stakes share a row and one
explanation.

Finance lists government administration and official court expenses separately, with
the distinction from private household costs behind the shared Details control. Its
field-expense card separates current seasonal projections from non-food payments made.
AI ruler treasury Details show recurring settlement components and reserves; seasonal
net explicitly excludes daily purchases and transfers. All amounts use money helpers.
The landed public-distribution preview shows exact payment choices, affected counties,
+5 support for one year, and a 360-day cooldown. Larger payments explicitly provide the
same benefit. Back, Escape and mobile/browser Back restore Finance scroll, disclosures
and trigger focus; successful payment refreshes funds/cooldown and focuses the government
card when its trigger becomes disabled. Payment always revalidates live eligibility.

Fiscal condition appears in Finance and government/privilege reviews. It names the
support and political contributions, next review, recovery progress and continuing
restrictions. Sales and five-year compositions require explicit review; automation
cannot choose either. Back restores parent list position and focus on desktop and
mobile. County support identifies fiscal hardship; the gold breakdown points to
Coin & Credit. The sale review labels normal county-base estimates rather than
presenting them as exact after-tax household income.
