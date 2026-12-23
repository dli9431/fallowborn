# County commodity markets

Regional endowment keys use canonical unprefixed duchy slugs, matching the activated county map and title tables. County additions and suppressions compose with that regional base, so Flanders retains grain and wool production and Veneto retains wine and oil alongside each port's local tags. Existing market stocks are preserved; production changes at the next seasonal update.

Large army concentrations add regional provisions pressure at the seasonal market
update. Troops from all banners in a county are summed before applying the 2,500-men
threshold. Reach adds one land-adjacency step per 2,500 men up to 10,000 (four steps).
Above that, distance scale is sqrt(men / 10,000), radius is floor(men / 2,500 /
distance scale), and decay uses distance / distance scale. Thus 60,000 troops reach
nine steps, retaining about 44% of their origin pressure at that outer ring;
120,000 reach thirteen. Pressure starts at men / provisions-men-per-unit
and has a baseline retention of 80% per step. Each camp visits each county once, cannot cross wasteland
or use water-only links, and overlaps with other camps add. Borders do not stop
commercial pressure. There is no fixed ring ceiling: visits are bounded by the
reachable world counties, with one traversal per occupied source county. Growing
radius approximately with the square root of troop count expands the affected area
without making reach grow linearly across the continent. Larger hosts spread
substantial pressure across the region instead of merely adding a negligible fringe.

Historical basis: the study [The Islamic countryside and food supplies to the
Levantine crusader cities](https://www.cambridge.org/core/journals/rural-history/article/islamic-countryside-and-food-supplies-to-the-levantine-crusader-cities-in-the-first-half-of-the-twelfth-century/645279AA1C15309E01ED6FDC3FD8E593)
estimates 288,400 kg of provisions for 15,000 soldiers over two to three weeks,
excluding animal feed and several other supplies, and describes competition for
crops across agricultural districts around Aleppo and Damascus. This supports a
regional burden at 10,000 men, not a precise county radius or universal price rise.
The thresholds and decay are gameplay approximations; this model does not yet
measure occupation duration or independently model baggage animals and fodder.

The larger of actual county withdrawals and regional pressure enters provisions
reserve targets and trade flows. This does not withdraw additional food, credit
suppliers, or create requisition penalties. Existing price smoothing and caps apply;
abundant stocks and imports can soften the effect. Movement and casualties affect
the next seasonal calculation; existing scarcity then recovers through normal trade.
No new gameplay capability or technology gate is introduced: this is a numeric
extension of existing army-driven market pricing. The three `marketArmyPressure*`
balance settings control threshold, regional troop scale, and decay.

Current concentrations also impose a live provisions quote floor, shared by army
purchases, household quotes, the county sheet, and map markers/shading. The floor
is 1 + regional pressure / max(1, civilian seasonal demand, stock / reserve seasons),
capped at the crisis price ceiling and combined with the saved price using max,
not multiplication. It responds immediately to troop movement and losses, while
saved seasonal scarcity persists normally. Pressure traversals are cached against
world, state, troop locations/counts, balance inputs and military revision; map
shading also invalidates for changed food stocks. Quotes do not withdraw stock.
Civilian food consumption is current population / 40 per season, without the old
capped population multiplier. Other baskets retain their existing demand model.
Agricultural output starts from bookmark baseline population / 40, with existing
terrain, development, technology, buildings, and endowments; it does not grow
automatically to feed every extra resident. Player household demand remains an
additional small consumption term.

At each seasonal update, opening food stock loses 5%, plus 20% of the excess above
two seasons of civilian consumption, bounded by available stock. Fresh production
is added afterward. This gives surplus storage diminishing returns without an
instant load-time deletion or hard storage cap. Existing saves retain their exact
stock until a market season passes. Only provisions spoil. The county market
shows current civilian consumption and the latest spoilage amount.

Army food units now feed 30 infantry for a base season instead of 120. Mounted
troops retain their additional mouth-equivalent, and terrain, winter, and supply
technology retain their existing consumption effects. Base unit price changes
from 0.45 to 0.1125 so a normal-price ration has the same gold cost while physical
withdrawals are four times larger. Existing purchases are never replayed.
These are explicit game-balance units, not historical bushels or tonnes.

Cheap, steady, and dear markers and their HTML legend/price labels use matching
teal (#6ee5d3), gold (#f0d170), and coral (#ff9676). County shading retains its
separate intensity scale; symbols continue to distinguish price bands.

## Purpose and scale

Field provisioning withdraws provisions daily through `js/logistics.js`. County
capacity and stocks are shared by all visiting hosts. Paid trade debits available
player coin or the realm's available treasury. Ten percent reaches the
holder/sovereign as market dues; the rest is supplier turnover, not a second full
payment to the ruler. No synthetic AI households are created. Serf Harvest and
commodity ventures respond to local prices, but ordinary enterprise earnings do
not receive general commodity-price adjustments. Food enterprises receive a separate
seasonal army-trade adjustment; physical output uses baseline enterprise yield.
Frozen food-output shares allocate purchases and requisition jointly within county
output capacity. Supplier receipts exclude dues and replace the baseline revenue
for allocated purchases. Gains cap at 25% of baseline food income and attributed
receipts; seizure losses cap at 50%. No daily enterprise scan occurs. New producers
enter the next period; saved snapshots retain earned household claims if an
enterprise disappears. Adjustments settle once with livelihoods before necessities.
At legacy import the first denominator uses civilian demand as an output proxy;
later snapshots use the seasonal production report, floored at household output.
Technology impact `army_producer_receipts` is **none**: local food sales and losses
are baseline activity, not an advanced capability.

Enemy requisition removes real stock without payment. Each intact enemy fort tier
protects 20% of normal reserve and reduces daily loading by 20%, up to 80%.
Occupied or ruined forts no longer protect stores from that host. Actual seizures
lower Popular support and create bounded provisions production/flow shocks. Mere
peaceful foreign presence no longer creates a war shock.

`state.armyLogistics.counties` accumulates bought/taken units, payments and dues
along the entire route. The seasonal market includes these withdrawals in reported
demand and reserve/flow pressure but does not subtract them again. The completed
ledger moves to `last`; only two periods are retained. Normal civilian demand is
cached per county/market season; stock, price and control are live. Daily withdrawals
and save repair preserve fractional provisions until seasonal quantization, avoiding
free tiny purchases or food loss on reload.

The market sheet exposes current-season purchased/requisitioned food, supplier
sales and ruler dues with the shared Details disclosure. Work scales with active
hosts and visited counties; the whole market does not run daily. Technology impact
is documented in war.md: `field_supply_attrition` (soft), `army_requisition` (none).

The market is a deterministic county simulation of five broad baskets:
`provisions`, `wares`, `materials`, `transport`, and `luxuries`. A unit is a
season-sized abstract share, not a bushel, bolt, log, horse, or individual
luxury. The baskets make scarcity legible without turning the game into an
inventory ledger or adding merchant agents.

Every county participates and every rank pays local prices. A serf household's Toil and
farming-year Harvest returns partly follow the local provisions quote, while direct production,
venture choice, and guild agency remain concentrated in the Freeholder/Gentry
Craft and Trade careers. Serfs can inspect supply and feel household hardship,
but cannot use guild charters or self-founded long-distance ventures.

Historical endowments are authored data. They consume no RNG and do not change
between the 867 and 1066 bookmarks. Temporary failed harvests, disease, and war
disruption are saved shocks; the underlying geographic advantage remains.

## Authored data

`data/markets.js` defines five complete tables or overlays:

- `FBDATA.marketGoods` gives each basket its stable id, order, icon, name, and
  description.
- `FBDATA.marketEndowmentTypes` defines ten named advantages. Grain adds 25%
  provisions; pastoral economy adds 15% provisions and 20% transport;
  fisheries add 20% provisions; wine and oil add 10% provisions and 20%
  luxuries; wool and textiles add 25% wares; timber adds 25% materials and 10%
  transport; metalworking adds 25% materials; horse breeding adds 30%
  transport; salt adds 10% provisions and 15% provisions-flow capacity; and a
  luxury entrepôt adds 30% luxury-flow capacity without creating luxuries.
- `FBDATA.marketEndowments.duchies` supplies regional defaults. A county row can
  `add` an exceptional tag or `suppress` a duchy tag. Resolution is stable and
  additive, with production bonuses capped at +40% per basket. Flow bonuses are
  not production and are not included in that cap.
- Core tangible definitions receive `marketBasket` weights after their owning
  data files load. An untagged mod definition deliberately keeps multiplier 1.
- `FBDATA.balance.market*` contains reserve, flow, price, hardship, and charter
  bounds. The simulation nevertheless always performs exactly two flow passes;
  this is an algorithm invariant rather than a balance choice.

Runtime definitions contain only ids, tags, display text, and mechanical
bonuses. The following source ledger records why every regional row was chosen.
These are deliberately broad, durable endowments: a tag describes a county's
geographic or long-lived commercial tendency, not a claim that one short-lived
industry operated uniformly across the whole duchy in both start years.

### Duchy endowment ledger

| Region and runtime ids | Curation rationale | Sources |
| --- | --- | --- |
| Francia and the Low Countries: `d_ile`, `d_normandy`, `d_champagne`, `d_flanders`, `d_brittany`, `d_aquitaine`, `d_burgundy`, `d_provence`, `d_frisia` | Arable basins support grain; Atlantic and Channel coasts support fisheries and pastoral use; Champagne/Aquitaine/Burgundy/Provence retain vine country; Flanders/Frisia receive the durable wool-and-cloth complex. | [1], [2], [3] |
| Central Europe: `d_saxony`, `d_bavaria`, `d_bohemia`, `d_silesia`, `d_transylvania` | Forest and ore zones support timber and metalworking; the Danubian and Bohemian basins retain arable/pastoral supply; Transylvania's long-lived salt geology supports preservation and exchange. | [1], [2], [4] |
| Italy and the large islands: `d_lombardy`, `d_verona`, `d_veneto`, `d_emilia`, `d_tuscany`, `d_apulia`, `d_calabria`, `d_sicily`, `d_sardinia` | The Po basin is treated as grain/pastoral country; the peninsula and islands retain Mediterranean vines and olives; Tuscan/Lombard cloth and Sardinian ore, pastoral, and salt advantages are broad regional endowments. | [2], [5], [6] |
| Britain and Ireland: `d_wessex`, `d_east_anglia`, `d_york`, `d_gwynedd`, `d_alba`, `d_munster` | Southern/eastern arable land supports grain and wool; northern and western uplands support pastoralism, fisheries, and Welsh metal resources. | [1], [2], [3] |
| Scandinavia, Rus, and the western steppe: `d_svealand`, `d_gotaland`, `d_gotland`, `d_jylland`, `d_scania`, `d_novgorod`, `d_kiev`, `d_etelkoz`, `d_itel`, `d_bulgar` | Northern woodland, ores, coasts, lakes, and fur/fish routes support timber, metals, and fisheries; the Dnieper basin supports grain; open steppe supports livestock and horse breeding. | [1], [2], [3], [7] |
| Byzantium and Anatolia: `d_thrace`, `d_hellas`, `d_peloponnese`, `d_crete`, `d_thrakesion`, `d_cappadocia`, `d_cilicia` | Aegean and southern Anatolian agriculture supplies grain, wine, oil, and fish; the central plateau's grazing and remount tradition is represented as pastoral horse country. | [5], [8] |
| Iberia and the Maghreb: `d_sevilla`, `d_granada`, `d_valencia`, `d_tunis`, `d_fes`, `d_sijilmasa` | Durable irrigated/arable pockets, Mediterranean wine/olive cultivation, pastoral interiors, Andalusi horse country, and Sijilmasa's desert salt-and-caravan setting define the mix. | [5], [9] |
| Nile valley: `d_delta`, `d_cairo`, `d_fayyum`, `d_upper_egypt` | Nile agriculture gives a grain default throughout; the Delta also receives fisheries. The abstraction follows the long-lived food supply of the river corridor rather than modern administrative borders. | [5], [8] |
| Syria and Mesopotamia: `d_damascus`, `d_aleppo`, `d_antioch`, `d_mosul`, `d_baghdad`, `d_kufa`, `d_basra` | Irrigated grain, pastoral hinterlands, textile production, Levantine vines/olives, and the fisheries and waterways of lower Mesopotamia are represented as durable regional supply. | [5], [8], [10] |
| Arabia and Oman: `d_hejaz`, `d_najd`, `d_sanaa`, `d_aden`, `d_oman` | Pastoral and horse supply dominates the dry interior; Yemeni highlands add cultivated provisions; Red Sea and Arabian Sea coasts add fisheries and maritime access. | [2], [7], [10] |
| Iran and Central Asia: `d_isfahan`, `d_fars`, `d_kerman`, `d_merv`, `d_herat`, `d_transoxiana`, `d_tabaristan` | Oasis grain and textiles, Iranian pastoral/vine country, Caspian woodland, and the horse-and-wool exchange between steppe and oasis towns give the regional defaults. | [7], [10] |
| Eastern edge: `d_sindh`, `d_axum` | The lower Indus is represented by irrigated grain and textiles; the Ethiopian highlands by mixed grain and pastoral production. These are cautious, broad baskets rather than detailed export claims. | [2], [10] |

### County exception ledger

| Runtime ids | Exception rationale | Sources |
| --- | --- | --- |
| `bruges`, `ghent`, `london`, `york` | Major northern exchange centers gain luxury distribution; Bruges also receives its coastal fishery. | [3], [11] |
| `genoa`, `venezia`, `palermo`, `constantinople`, `thessaloniki` | Mediterranean ports distribute distant luxuries. Genoa also receives fisheries; Venice suppresses the Veneto grain default and adds lagoon salt; Constantinople adds textile production. | [5], [6], [8], [12] |
| `tunis`, `tangier`, `sijilmasa`, `alexandria`, `fustat` | Maghrebi, trans-Saharan, and Nile/Red Sea route junctions gain entrepôt flow; Fustat also receives textiles. | [5], [8], [9] |
| `damascus`, `aleppo`, `antioch`, `baghdad`, `basra`, `mecca`, `aden`, `hormuz` | These cities anchor Levantine, Mesopotamian, pilgrimage, Gulf, and Indian Ocean routes, so they distribute luxuries rather than manufacture free stock. | [8], [10] |
| `novgorod`, `visby`, `bremen` | Northern river and sea exchange nodes gain entrepôt flow for the region's raw-material/manufacture trade. | [3], [11] |
| `salzburg`, `krakow` | Long-lived Alpine salt geology and the medieval Kraków saltworks justify local preservation/flow bonuses. Kraków is a durable geographic endowment even in starts before the thirteenth-century royal mine organization. | [4] |
| `cordoba`, `toledo` | Córdoba adds the Andalusi textile and exchange complex; Toledo adds textiles and metalworking. | [9], [10] |
| `samarkand`, `bukhara`, `merv` | The principal oasis cities on the Khurasan–Transoxiana caravan routes receive luxury distribution, while their duchies retain local wool, horse, and food production. | [7], [13] |

### Historical sources

1. Chris Wickham, *Framing the Early Middle Ages* (Oxford University Press,
   2005), used for broad early-medieval agrarian regionalism.
2. Norman J. G. Pounds, *An Economic History of Medieval Europe*, 2nd ed.
   (Longman, 1994), used for durable European land use and resource geography.
3. Mika Kallioinen, [“Long-Distance Trade in Medieval Europe”](https://academic.oup.com/edited-volume/61801/chapter/546473063),
   *Oxford Research Encyclopedia of Economics and Finance* (2020), especially
   the Flanders/Italy poles and northern exchange of cloth, wine, fish, furs,
   and skins.
4. UNESCO, [Wieliczka and Bochnia Royal Salt Mines](https://whc.unesco.org/en/list/0032/),
   used with general histories of Alpine and Transylvanian salt for the durable
   salt-geology choices.
5. Chris Wickham, [*The Donkey and the Boat: Reinterpreting the Mediterranean
   Economy, 950–1180*](https://academic.oup.com/book/46069) (Oxford University
   Press, 2023), used for Mediterranean regional production and the limits of
   treating long-distance trade as local production.
6. David Abulafia, *The Great Sea* (Oxford University Press, 2011), including
   the [1000–1100 Mediterranean comparison](https://academic.oup.com/book/40877/chapter-abstract/348940181).
7. UNESCO, [“The Samanid State: Domestic and External Trade”](https://en.unesco.org/silkroad/sites/default/files/knowledge-bank-article/vol_IVa%20silk%20road_the%20samanid%20state.pdf),
   used for ninth–tenth-century routes and town production from Merv through
   Bukhara and Samarkand.
8. Metropolitan Museum of Art, [*Byzantium and Islam: Age of
   Transition*](https://www.metmuseum.org/exhibitions/listings/2012/byzantium-and-islam),
   used for Egyptian grain, southern textiles, and the eastern Mediterranean,
   Red Sea, Alexandria, and Constantinople exchange routes.
9. Olivia Remie Constable, *Trade and Traders in Muslim Spain* (Cambridge
   University Press, 1994), used for Andalusi and Maghrebi production and
   exchange.
10. Eliyahu Ashtor, *A Social and Economic History of the Near East in the
    Middle Ages* (University of California Press, 1976), used for the Levant,
    Mesopotamia, Arabia, Iran, and Egypt.
11. M. M. Postan, E. E. Rich, and Edward Miller, eds., [*The Cambridge Economic
    History of Europe*, vol. II](https://www.cambridge.org/core/books/cambridge-economic-history-of-europe-from-the-decline-of-the-roman-empire/trade-of-medieval-europe-the-north/013D037DD5F22CEE68254D7CF3B5BE05),
    used for northern European trade and industry.
12. Metropolitan Museum of Art, [“Venice and the Islamic World,
    828–1797”](https://www.metmuseum.org/it/essays/venice-and-the-islamic-world-828-1797),
    used for Venice's role as a distributor of Near Eastern supplies and
    luxuries.
13. UNESCO, [Cities along the Silk Roads](https://en.unesco.org/silkroad/silk-road-themes/cities-silk-roads)
    and the [Zarafshan–Karakum Corridor](https://whc.unesco.org/en/list/1675/),
    used for the entrepôt status of Samarkand, Bukhara, and Merv.

## Seasonal simulation

`FB.ensureMarket(state)` lazily creates additive save-format-3 state:

```text
state.market = { goods, lastTurn, counties, shocks }
counties[pid] = [stock[], smoothedPrice[], lastNetFlow[]]
```

The saved `goods` order remaps vectors safely when a complete mod table changes.
Unknown old baskets are dropped, new baskets receive a two-season reserve and
price 1, invalid shock references are discarded, and no RNG is consumed.

Once per 90-day season, `FB.marketSeason`:

1. Builds one transient season snapshot of county bases, endowments,
   effective-sovereign trade technology, relevant modifier totals, shocks,
   army demand, staffed-enterprise output/distribution, and active charter
   corridors. These inputs are invariant during settlement and are never
   serialized.
2. Computes county production and demand from terrain, coast, development,
   settlement weight, county population factor (`clamp(sqrt(P / P0), 0.60, 1.60)`), buildings, effective-sovereign trade technology,
   modifiers, endowments, armies, and saved shocks.
3. Adds exact resident-player-household demand and staffed family-enterprise
   output. No synthetic AI households are materialized.
4. Computes each good/edge capacity once from the snapshot, then runs exactly
   two synchronous passes across one cached, sorted adjacency
   list. Each edge proposal is capped by donor surplus, recipient shortage,
   and edge capacity; competing exports are proportionally scaled before any
   application. Strait classes use water distribution bonuses. Flow therefore
   creates or destroys no stock.
5. Quantizes stock to tenths and price to hundredths, stores last net flow, and
   ages shocks.

The target reserve is two seasons of demand. Desired price is
`1 / sqrt(stock / reserve)`, normally clamped to 0.75–1.50. Stock below 25% of
reserve or an explicit severe shock opens the 0.50–2.50 crisis range. A price
moves no more than 20% from its prior value in one season and is additionally
smoothed halfway toward the desired price.

The runtime is `O(goods × (counties + 2 × edges))` once per season, while the
more expensive county inputs and edge capacities are each derived only once
rather than once per endpoint, good, and flow pass. It has no
daily scans, merchant actors, all-pairs searches, flow pathfinding, or serialized
reports. The county report shown in the UI is an in-memory view of the last
season only. The market save target is under 64 KiB. The complete long-campaign save target is under 1.8 MiB, matching the storage specification's full-state budget; the market's own limit remains separate.

Standing non-fort building counts come from the shared transient county building index
rather than rescanning every settlement record during market production. Long campaigns can
therefore accumulate AI and player construction without multiplying the seasonal market pass
by the number of repeated building consumers; construction and ruin invalidate the affected
county before its next read.

## Production, distribution, and shocks

Staffed Farms, Orchards, and Fishing Boats supply provisions. Presses split
output between provisions and luxuries. A Workshop supplies materials for a
smith, transport for a cooper, and wares for a weaver or unspecialized legacy
craft worker. Market Stalls and Trading Houses add distribution capacity rather
than stock. Broker improves local exchange, Caravan Factor overland capacity,
and Maritime Factor strait capacity.

County resources (data/county_resources.js, js/county_resources.js) add a
production bonus to the goods they match. The season snapshot reads
`FB.countyResourceMarketBonus(state, pid)` once per county: each resource adds
its level times its kind's `market` bonus, scaled by the county's weather
that season where the kind names a scale (grain and wine by harvestMult,
wool and horses by the grazing siteCapacity, fish by one less the seaRisk).
The bonus joins the additive production modifier beside endowments,
technology, buildings and modifiers, so market shocks still multiply the
whole and a level-0 override or a county without resources leaves output
unchanged. Shipped bonuses per level are small beside endowments (0.01 to
0.06 per good). The last season's bonus per good is shown in the in-memory
county view as `resources`. Resources only add production: flow passes, the
reserve target and spoilage are unchanged and still create or destroy no
stock. Household enterprise output does not read resources. Their only
military effects are through supply: armies buy provisions from these
markets, and a county's horses ease the provisions of mounted men in hosts
drawing on it (`riders` share per level, js/logistics.js, applied like a
supply tradition's pasture). This is a numeric extension of existing market
production and supply use; it adds no capability or technology gate.

`FB.addMarketShock` accepts a JSON-safe record with stable `id`, optional
`provinceId` and `goodId`, signed `production`, `demand`, and `flow` fractions,
`severe`, and `remaining` seasons. Values and ids are normalized. Re-adding the
same id replaces it, so continuing war does not stack duplicate disruptions.
Lean-harvest, pestilence, and recovery effects use this path. A lean harvest
(source `lean_harvest`) takes hold only in a county whose weather gave it a bad
season: a harvestMult below 1 this season or the season before
(`FB.weatherLeanHarvest`, js/weather.js). The harvest event carries the shock
on both outcomes, so the weather, not the household's roll, decides whether
the county's provisions fall; elsewhere `FB.addMarketShock` declines it and the
event preview omits it. The county's building famine protection
(`FB.countyBuildingFamineProtection`) reduces the shock's production and flow
losses by that share. `FB.leanHarvestShock(state, shock)` gives the shock that
would apply, or null; it reads only and draws nothing. Hostile armies add
local food demand and a saved severe war disruption. Legacy nominal finance
shocks already in a save continue to age out; new material shocks no longer
enter the coinage index.

## Prices and hardship

`FB.marketCostQuote` applies weighted local basket prices only to tangible,
location-specific spending: ordinary household necessities, maintained
standards, holdings and land plots, item offers, enterprise setup, buildings
and fortifications, travel supplies, and non-contract host logistics. One-time
purchases round upward to whole gold; seasonal upkeep retains fractional
precision.

Hired wages, taxes, rents, titles, gifts, dowries, ransoms, fines, political and
service fees, credit, retainer pay, schooling, mercenary contracts, and other
signed obligations remain fixed real-gold agreements. Serf Toil and farming-year Harvest
returns are the exception: they use the live provisions price with partial exposure,
then apply the strongest immediate local army, hostile-host, battle, or siege loss.
This baseline interaction has technology impact `none` (`serf_harvest_conditions`).
`state.economy.price` remains the distinct nominal coinage/debasement layer.

Ordinary seasonal income is credited before household necessities settle. An
unpaid share becomes `player.marketHardship`. Each consecutive provision-short
season adds 0.5 percentage points to yearly mortality for resident household
members, capped at 2 points; a fully funded season resets it. Chronicle entries
announce the start, two bounded escalation milestones, and recovery rather than
repeating each season. Maintained standards retain their existing lapse order.

## Ventures and charters

A new venture chooses stake, commodity, destination, and strategy. Departure
buys `stake / originPrice`, removes that quantity from origin stock, and stores
the good, quantity, route, origin quote, and existing outcome bands. Arrival
pays `quantity × liveDestinationPrice × outcomeMultiplier × charterBonus` and
delivers only `quantity × min(1, outcomeMultiplier)`. Thus a loss destroys
goods and an exceptional return cannot manufacture them. A saved venture with
no `goodId` follows the old fixed-stake payout path.

The existing pre-departure venture review compares cautious/bold dispatch,
personal accompaniment, and leaving the offer with the household at home.
It combines current household capital with the canonical venture preview's
stake, route fees, total payment, actual cargo quantity, origin and current
destination prices, route time and dispatch maturity, and shows remaining
capital or shortfall. Dispatch keeps normal work available. Accompaniment states
the minimum round trip plus the configured destination stay, pauses personal work,
and leaves the household home and property in place. Arrival prices and road
outcomes remain uncertain.
Leaving the offer buys no stock, spends no money and starts no travel cooldown.

Both dispatch strategies use the canonical dispatch gate. Accompaniment retains
the separate personal travel cooldown, completed-market rule and ordinary travel
preflight. If that preflight blocks departure for insufficient funds, the review
distinguishes the requirement from the amount actually charged. Passive partnership
slots neither grant nor consume self-founded venture capacity.
Activation re-reads the displayed terms, payer identity, capital, cargo stock,
route, timing, risks and eligibility. Changed terms replace the review and
require another decision without spending; an accepted choice invokes the
existing dispatch or travel transaction once. Destination market inspection
retains the review's scroll, disclosures and focus through Back or Escape,
including commodity changes inside that inspection.

This is presentation and confirmation of existing capabilities, with no new
technology gate, data schema, saved record or migration. Existing finance,
travel and market definitions (including ordinary JSON overrides) remain the
source of variation; the existing technology-impact decisions still apply.

At an accompanied trade destination, both the return deed and the cargo deed
lead to the same household decision. The household can keep all its current cash
and take the saved road home once the ordinary stay is complete, or review a new
purchase using the fixed and treasury-scaled stakes or a smaller whole-gold
stake. A smaller stake ranges from one gold to one gold below the smallest
configured preset. The picker limits each good further by its local stock and
the largest stake the household can cover after the lading fee is rounded to
cents. A load review compares the actual commodity quantity and current market
prices, the lading fee, total paid now, cash left or shortfall, and estimated
cautious and bold sale proceeds. Back restores the smaller stake and commodity
in the picker. Loading can take place during the stay. Departure remains a
separate action after loading, and the outbound sale has its own accounting.

The purchase rereads the traveler, journey, household funds, saved road, local
stock, current prices and purchase terms at confirmation. Changed terms refresh
the review before any payment. The road retraces the saved outward route through the
current map, with the journey's saved leg clock. Applicable return corridor
charters match that direction. Buying withdraws local stock and charges the
stake and lading once, saving the existing `returnVenture` record. Returning
without buying leaves cash and stock intact. A matching restore keeps a paid
load aboard for one sale at the live home price, without replaying the purchase.

Return cargo remains an ordinary market purchase with technology impact
`none` (`trade_venture_return_cargo`). A smaller amount uses the same ability to
buy and carry ordinary goods. The existing `finance.tradeVenture.stakes` and
`finance.tradeVenture.returnCargo` terms set the limit, lading rate and return
risk for native and ordinary JSON definitions. The same saved record represents
every paid load, and outbound formation and passive partnerships keep their own
stake rules.

Incoming and outgoing guild-monopoly records may add `mode`, `goodId`,
`originId`, `destinationId`, and `route`. A Craft charter matches local Workshop
output. A Trade charter covers either local merchant exchange or one exact
corridor. Corridor charters improve matching edge capacity, merchant-enterprise
returns at their endpoints, and exact-route venture returns. Broad legacy
records remain valid until expiry, numeric terms remain frozen, and exact
`contractId` lookup continues to protect intrigue targets.

The existing petition and ruler-grant dialogs collect commodity, local/craft
or corridor mode, and an exact destination where applicable before committing
the day. They do not add another deed, charter slot, or governance capacity.

Chartered corridors are hard-gated by `guild_charters`; ordinary commodity
ventures remain the visible fallback. The county market itself is a soft
technology interaction: exchange is universal while `urban_markets` and
`trade_houses` improve capacity. Commodity selection on the existing venture
has no separate technology gate. These decisions are recorded in
`FBDATA.techImpactReviews`.

## Public API

The public engine surface is `FB.ensureMarket`, `FB.marketSeason`,
`FB.marketCounty`, `FB.marketPrice`, `FB.marketCostQuote`,
`FB.marketHouseholdDemand`, `FB.marketEnterpriseOutput`,
`FB.marketEndowments`, `FB.addMarketShock`, and `FB.marketRouteLines`.

## Raiding and market shocks

Raiding expeditions extract commodities directly from a victim county based on its local
endowments: provisions from grain/pastoral/fisheries, wares from textiles, materials from
timber/metalworking, and luxuries from entrepôts and fine vineyards. Successful raids inflict a
severe 4-season `market_shock` (`FB.addMarketShock`), reducing local production (−35% on a deep
sack, −20% on a skirmish) and restricting inter-county flows (−25%), resulting in immediate local
scarcity, hardship, and price surges in the victim province.

The seasonal calculation distributes shocks into county/good buckets once, in saved order. County-only, good-only, and global shocks retain the same additive arithmetic and report ordering. These buckets exist only during that seasonal calculation.

### Regional army resupply

Stationary player and AI hosts in their own sovereign realm buy locally first,
then cover any shortfall from markets within two overland county connections.
Every county on the route must belong to the same realm and be free of occupation,
siege, and hostile hosts. Sea crossings and foreign markets do not extend the pool.
Moving hosts retain local provisioning only; resupply destination searches quote
what the host could buy after stopping there.

Purchases deduct actual stock and charge each source market's price. Each source
shares its existing daily loading limit among all hosts and receives its own sales
and dues. The host's total refill rate, consumption, reserve target and purchasing
preference remain unchanged. Tooltips explain regional deliveries and shortages.
Technology impact `regional_army_resupply` is **none**: basic recovery remains
available without research; existing supply innovations still improve loading
and consumption through `field_supply_attrition`.

### Forced provisions

The player may enable **Force supplies without payment** in army automation.
It defaults off and persists with automation preferences. While enabled, player
hosts requisition real food in their current county, including friendly and neutral
land, instead of paying; debt and disabled purchases do not block seizure. There
are no remote seizures. Reserve, loading, stock and enemy-fort limits still apply.
Every actual seizure uses existing requisition support loss and market disruption.
The county's direct holder (not its sovereign) also loses player-relative Standing:
the first seizure lowers it to at most -25, and subsequent seizures subtract the
same amount as county support loss. Player-held counties have no self-opinion loss.
Empty or blocked withdrawals cause no penalties. Hostile Standing does not itself
declare war. Ordinary AI purchases and enemy requisition remain unchanged.
Technology impact `forced_army_provisions` is **none**: coercive emergency food
collection needs no research; paid provisioning remains the ordinary alternative.

marketRaidYields declares the strongest local endowment bonus per raid basket, including coin. Existing raid strength, fortification, casualty and victory arithmetic still applies. Production and flow remain marketEndowmentTypes fields. New endowment ids can participate without a raid-specific engine edit.

Typed material exchanges and producer diversion

Optional production exchange profiles quote actual source market prices for already-existing exact material lots, with explicit finite source ownership, buyer demand/budget and actual cash. One county or one existing adjacent market edge is supported; intercounty exchange blocks while either realm is at war. The transaction never fills lots from the broad commodity baskets. At the actual seasonal market boundary, declared typed output from an actually staffed household enterprise can be diverted to its existing lawful production asset. marketEnterpriseOutput excludes that exact physical share, ordinary household income excludes its corresponding proceeds, and armyProducerSnapshot excludes the same income base. All other output, price, army allocation, wages and broad county stocks retain their canonical owners. Receipts and typed inventory live solely in state.production. finite_production_exchange is none because ordinary exchange and allocation need no discovery; recipe gates remain separate. See docs/designs/production.md for the exact accounting equations and independent ordinary JSON examples.

## Economy as data

The terrain output table (with hills as the fallback row and 0.1 for a good a row omits), the demand ratios (wares 0.28, materials 0.22, transport 0.18, luxuries 0.045 plus development times 0.006 up to 0.075 more, 0.1 for other goods), the building, trade technology, coastal and development production terms (0.012 per building, 0.35, 0.08 food and 0.05 transport on the coast, 0.86 plus development times 0.025), the war disruption shock (-0.25 production, +0.12 demand, -0.35 flow for 2 seasons), the crisis ratio (0.25) and the seasonal price smoothing (0.5) are balance keys in data/market_profiles.js. js/market.js reads them through FB.balanceFor with the county's owner as the subject; a market season compiles one profile per realm, so the county loops stay constant time. With today's values stocks, prices and flows are unchanged. FB.marketProfileBalanceFaults checks a mod's values. The settlement weights of the county base are not part of this move.

Typed rows in data/market_profiles.js, open to JSON mods, extend those keys. With only the default rows they change nothing; the authored rows below also reach 867 and 1066.

- Terrain rows (marketTerrainOutput) override single goods of the balance table for a terrain.
- Good roles on marketGoods rows replace the fixed provisions and transport cases. A food good follows population demand and output, spoils, takes the coastal food bonus and county food modifiers and keeps unrounded stock; the first food good in order is the staple that households eat and armies draw on and bid up. A carriage good takes the coastal transport bonus. foodShare splits a diet between food goods.
- Demand profiles (marketDemandProfiles) multiply civilian demand by culture and faith, optionally in named calendar seasons. Multipliers are compiled once per culture and faith pair and weighted by the county's live community counts whenever its demand is read. The default row customary_demand multiplies by 1. The household's own demand is not scaled.
- Declared shocks (marketShocks) are dated, seasonal or climate-zone rows with places, goods and a duration. They add to saved shocks in the season that reads them, are derived from the date and never saved, and do not count as settlement devastation or move population.
- Endowment tables (marketEndowmentWorlds) replace the duchy and county entries of data/markets.js they name in one bookmark world.

FB.marketContentFaults checks the rows. The content block ships demand profiles by faith and culture, harvest failures, plague windows and fair seasons by county, and county endowments for the 451 to 711 worlds. Fields and ranges: docs/MODDING.md (Market profiles). Technology impact: none (market_profiles).

## Laying in provisions

Weather forecast actions let a household buy ahead of a forecast bad season. The deed weather_lay_in_provisions
runs the weather_action operation with a provisions record (docs/MODDING.md, What the player can do about the weather).
It is offered only while next season's forecast at the home county is a bad season (harvest below 1 or hardship for
hosts) and reads the current provisions stock and quoted price through FB.marketProvisionSnapshot, so a review
initializes nothing. Doing it takes the units from the county's stock with FB.marketTakeStock and pays units times
unitCost times the local price, rounded up, from the household purse: stock and gold are both conserved and the lower
stock raises the next price. It adds the weather_provisions_laid_in county modifier, whose famine effect, with the
county's building famine protection and any relief or prayers, softens a lean harvest shock (FB.leanHarvestShock). No
random draw is made and nothing new is saved; the modifier, the purse and the market stock are the existing records.
The same family of deeds gives or asks for relief through the public distribution (finance.md) and points at the
granary role buildings. Only a person with a lord asks for relief: a ruler, the head of a church state and the leader
of a following answer for their own people and are not offered it. Technology impact weather_player_actions is none: ordinary money, stock and buildings answer a
forecast, and no discovery gate is credible. The presentation is the shared Deeds list and Details, with the first
blocker shown as the deed's disabled reason.

## Presentation

### Market lens and sheet

The Market lens is the Market view of the Map filters panel (`R`, then `C`). Choosing it closes
the panel and opens the lens controls in its place; choosing any other view closes the lens.
It has one styled native basket selector. On narrow screens its
label stacks above the selector and Market action; that action row stays paired
when space permits and wraps into two full-width rows before either label clips.
The county Market sheet always stacks its label over a full-width disclosure menu.
Its keyboard-navigable option list overlays the sheet without changing modal size,
but remains locked to the trigger and clipped by the modal viewport rather than using
a browser popup that can escape the window. The lens's
centered legend and the map use the same high-contrast teal `▼ cheap`, gold
`● steady`, and coral
`▲ dear` language; county shading strengthens the same three bands without
making price depend on color alone. Patterned lines are bounded to four active
player ventures/charters and never expose the full simulation graph. All
controls remain native keyboard-focusable buttons/selects with the repository's
44-pixel mobile target floor.

The fixed desktop side panels can leave the center map column narrow before the
mobile layout applies. At compact desktop widths the lens uses the same stacked
label, action row, and legend structure, caps itself to the map column minus the
right HUD lane, and never overlays the Land tabs or panel.

The county Market sheet is reachable from the lens, the Market card inside the
Land panel's Development section, venture review, and Network → Trade & Guild.
Settlement sheets do not repeat the county-wide shortcut. The sheet's selector uses
the same dark parchment field and dropdown styling as the lens, stacking below its
label on mobile.
The sheet shows endowments and their effects, stock, price/trend, last-season
production/demand/import/export,
player household/enterprise contributions, shocks, ventures, charters, and
hardship. Before the first seasonal report, transient fields say when they will
update.

### Provisions and accessibility

County provisions sheets show current civilian food consumption per season and
food spoiled in the latest seasonal report; uncomputed spoilage uses the existing
Updates next season placeholder. These numeric rows remain visible for every food
good.

A declared shock appears in the county sheet's disruption list beside saved
shocks, under its authored name, with its effects and the seasons left.

The Market sheet's selector, textual trend, stock and seasonal report, named endowments, disruptions,
ventures, charters, and hardship duplicate every canvas meaning for keyboard, touch,
screen-reader, and color-vision access.
