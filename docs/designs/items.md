# Items, instances, and equipment

Item-chip tooltips, including Self possessions, fit their measured wrapped size
inside the viewport and scroll internally when necessary. Placement does not assume
a fixed text height or inherit sizing from previously inspected tooltip types.
They stay clear of their source chip: use space above or beside it when a tooltip
does not fit below, or constrain scrolling to the larger vertical gap when neither
side fits. The chip remains clickable and the tooltip remains scrollable by pointer.

## Exiled household members

An NPC serving a judicial exile remains a living relative but is excluded from
managed-household membership until the ban expires. Their residence follows the
exile record, so equipment and household management cannot silently bring them
back into the ruler's power. See [justice](justice.md).

**The family owns an armory; characters wear loadouts.** `player.items` is the shared
list of exact item references. `player.loadouts[characterId]` maps Head, Neck, Body,
Waist, Feet, Left hand, Right hand, and Ring to those references. The managed wearers
are the current head, living spouses, paid retainers, and resident unmarried children
and grandchildren, plus resident family dependents retained through succession.
They remain eligible during succession's loadout reconciliation; ordinary automatic
successor outfitting still respects item reservations. A reigning ruler or local
lord who marries the player keeps
a separate political household and never becomes a managed wearer. An object can
appear in only one loadout, and a two-handed object writes the same reference into both
hand slots. Marriage out, divorce, departure, and non-player death clear the assignment
but leave the object in the armory.

`js/items.js` owns all item mutations. Call `FB.resolveItem`, `FB.grantItem`,
`FB.transferItem`, `FB.equipItem`, `FB.unequipItem`, `FB.pledgeItem`, `FB.sellItem`,
`FB.giveItem`, `FB.giveRulerItemGift`, or `FB.destroyItem`; callers must never splice
ownership arrays directly.
`FB.itemGiftStatus` is the read-only gate shared by interaction cards, gift previews,
and both item-gift mutations. It reports ownership, assignment, collateral, household,
recipient cooldown, courier, and route failures without repairing save records.
`FB.resolveItemReadOnly`, `FB.itemNameReadOnly`, `FB.loadoutReadOnly`, and
`FB.itemBonusReadOnly` likewise let sheets, skill projections, and procedural
portrait/item renderers inspect saved armory, recipient, and loadout records without
invoking item normalization.
Selling, gifting, and pledging require the object to be unequipped. Pledged objects
remain in the armory but cannot be equipped. Changes of outfit cost no game day and are
blocked while traveling or while an event awaits resolution.

**Definitions and exact instances are separate.** Authored unique heirlooms use their
definition id as a stable implicit reference. Repeatable ordinary definitions set
`unique:false`; acquiring one creates
`state.itemInstances[ref] = {defId, quality, visualSeed, motif?}`. Quality is Plain 70%,
Well-made 25%, or Masterwork 5%. It multiplies value by 1/2/4 and adds `qualityFx` zero,
one, or two times to the base `fx`. Appearance is derived only from the saved
`visualSeed` and the definition's `art` ranges, never from gameplay RNG during drawing.
Definitions may also set `slot`, two-handed `grip:2`, and `ageMin`. Legacy and mod items
with none of these fields remain compatible as unique, one-handed objects with generic
procedural art.

The ordinary common catalogue includes a low-status work-and-household suite grounded in
the recurring serf-tenure duties: reaping sickle, irrigation spade, shepherd’s crook,
woodland billhook, boat hook, hand quern, oven peel, tally stick, and gathering basket.
These are modest wearable hand objects rather than event-only trophies, so markets,
peddlers, and the existing ordinary-loot paths can turn field, woodland, pastoral, shore,
mill, oven, weekwork, and gathering flavor into possessions a family actually keeps.
They use the existing item, acquisition, quality, and effect contracts. Technology impact:
this catalogue expansion adds content and procedural presentation to those established
capabilities, not a separately gateable capability, so it requires no new
`FBDATA.techImpactReviews` entry.

`eventOnly:true` reserves a definition for an explicit grant path. It is excluded from
ordinary gear, full peddler stock, loot, plots, finds, raids, and war-spoil pools, but may
still be created by `FB.grantItem` or a specific `giveItem` effect. Author specialties use
this with four `unique:false` family treatises, so each qualified Author receives a single
quality-rolled exact instance without flooding the world's random book stock. The same
contract covers the other life-path works: the physician's Book of Remedies and the
astronomer's Star Tables (declarative once-per-life `giveItem` effects), further
commissioned treatises (`lifepath_author_work`), the expedition's Travel Journal, and
the mercenary Company Standard (both granted once per protagonist life by their owning
travel handlers).

The Author reward no longer owns a catalogue in economy code. Its four baseline
definitions live in the ordered `FBDATA.itemPools.authoredWorks` acquisition pool.
Runtime mods merge `itemPools` by pool id and validation requires every ordered entry to
resolve after same-mod item additions. The economy still performs one seeded `FB.pick`
and one ordinary `FB.grantItem`, so the baseline RNG draw count, exact-instance shape,
quality roll, and save format are unchanged.

**Only worn objects grant power.** Skill and health effects apply to the wearer:
`FB.skillOf` reads their equipped skill bonuses and yearly NPC mortality reads their
health protection. Battle, gold, prestige, and piety effects count only when worn by the
current head. Unequipped wealth is mechanically inert. Base clothing shown by the paper
doll is rank/profession/culture dress and never occupies an armory slot.
Household membership establishes a spouse, retainer, inherited-family or descendant link before consulting political authority. Unrelated world characters therefore avoid authority scans. Every qualifying non-player link still excludes independent lords and rulers, and the existing death, exile and marriage rules remain authoritative.

The annual mortality sweep resolves health effects only for character ids that actually
have a loadout. Its household-residency checks reuse the sweep's reverse-family-link
snapshot, including reverse-only spouse records, instead of rescanning every character for
each child or grandchild; deaths during the sweep are still read from the live records.
Equipped footwear replaces the cosmetic shoes: the shoe construction takes the item's
leather palette and rises over the ankle as a boot shaft. Hand objects are not glued to
the hands: the card shows weapons, shields, tools, and books as framed inset panels in
the bottom corners below the figure — the right hand's object in the viewer-left box,
the left hand's in the viewer-right box, and a single viewer-left panel for a two-handed
object shared by both hands. Drawn last, the panels overlay a wide hem rather than
reserving space from the figure.

The Court Illustration v2 figure is a single 192×360 render shared by the equipment and
death surfaces. Head and body are drawn from the same normalized descriptor as compact
busts. Worn gear integrates into the drawing rather than pasting an icon over it: crown
and helm art renders through the wardrobe constructions with the item's metal, gems,
quality, and visual seed (a helm also hides covered hair); jack and chest body art
recolors the garment and quilts it; a belt recolors the belt construction and its
buckle; pendants and relics hang at the throat, and an unequipped figure of rank or of
the Christian clergy wears its generated chain or cross there (busts carry nothing at
the neck - the crop has no chest); a ring is a band and stone on the ring finger. A one-entry figure MRU is keyed by all visible slots, including
reference/snapshot id, art kind and palette, quality, `visualSeed`, motif, and grip. It
never grows with the household.

Ordinary gear can recur through town/city markets, peddlers, plunder, plots, and war
spoils. `offer_gear` guarantees an ordinary market offer; `offer_item` uses the full
table for the visited county, conditioned on the customer by peddler stock bands
(`balance.peddlerStockBands`, keyed by societal role): the offer first rolls a rarity
class from the band, then picks inside the class, so a serf sees mostly common gear and
a crowned house mostly heirlooms. Each `balance.peddlerWealthShift` purse threshold
crossed shops one band higher. Class odds ignore how many unique definitions remain
uncollected, so a nearly complete collection does not collapse the stock into ordinary
gear until the class is truly exhausted. The rare offer above the band's home class is
the aspirational piece, labeled `offerClass:'aspirational'` in the queued `item_offer`
context so its text can say the thing was not made for your station. `loot_item`,
`find_artifact`, `plot_loot`, and `giveItem` all issue exact
references. Unique objects already owned are removed from random pools rather than
duplicated. The Man-at-Arms starts in a Plain Ash Spear and Padded Jack; the Hedge Knight
starts with a Well-made Broad Sword and Plain Round Shield.

**Random acquisitions follow the place.** War spoils come from what the county of the
battle just won makes. `loot_item` uses the event's county, else the county of the
player's war host, else where the player is. A peddler's full table holds what the
visited county makes and what trade brings a town there; an imported offer costs
`balance.itemTradeMarkup` more for each county step and saves its source county in
`player.itemOffer.from`. Item auction lots are made in the venue's county or reach its
town or city by trade, and carry no trade markup. Buried (`find_artifact`) and chest
(`plot_loot`) finds may be past `yearMax`, but `yearMin`, technology, era and place still
apply. `offer_gear` stays local.

**The market stall is a small seasonal shop.** The town and city visit events offer a
"Browse the market stalls" / "Walk the great bazaar" option that opens a shop modal over
`FB.shopStock(state, pid, kind)`, holding exact, materialized ordinary offers (quality
pre-rolled from the curated `balance.shopQualityOdds` table rather than the loot table's
70/25/5). Stock is saved for each county and settlement kind opened in the season:
`player.shopStock` is the last opened record and `player.shopStockHeld` keeps the others.
A record rolls through the seeded RNG only when it is first opened in a season, so looking
at another market, or saving and loading, never rerolls one. Unsold materialized
instances of an earlier season are discarded exactly like a declined peddler offer, so
the shop never leaks orphaned registry entries. Prices pass the quality-adjusted value
through the county market quote and `balance.shopPriceRatio` (the always-available
convenience premium over peddler scarcity). The `urban_markets` technology widens the
stock (`balance.shopStockTechBonus`) and shifts quality upward
(`balance.shopQualityOddsTech`) — a soft technology interaction (recorded as `item_shop`
in `FBDATA.techImpactReviews`): the stall works everywhere without research. Buying and selling inside the modal cost no extra day; the
settlement visit already spent it. The sell counter lists the unpledged, unequipped
armory objects from `FB.shopSellables` and runs them through the ordinary
`FB.sellItem` flat ratio. The modal lays its buy and sell panes side by side on wide
layouts; on mobile/tablet widths (`.shop-split` in `style.css`) a Buy/Sell tab pair
above the list toggles the visible pane, and the modal re-renders after each
transaction without flipping the player's current pane.

The same shop serves a destination stay in a county with a town or city (see
[travel.md](travel.md)), with that county's goods and prices. A stall visited on a journey
is marked `away` in its record and stays closed to purchases once the player has left,
unless that county has become home.

**Trade brings goods from elsewhere.** When a town or city shop restocks, goods made in
other counties within reach may join the local ones. Reach counts county borders and
crossings and comes from `balance.itemTradeReach`: a base for the settlement kind, a bonus
for a coastal county, and a bonus for each listed technology known to the realm that holds
the county. The shipped town reach is 1, plus 1 on the coast, 1 with `urban_markets` and 1
with `trade_houses`; the city reach is 2, plus 1, 1 and 2. `FB.itemImports` runs one bounded
outward search and changes nothing. Imports fill at most `balance.itemTradeShare` (0.34) of
the stock, measured against locally made goods, so a county that makes nothing for its
stalls gets no imports. Each county step adds `balance.itemTradeMarkup` (0.10) to the
price, and the offer saves its origin in `from`. Counties on the other side of a war send
nothing, and a stock already set out keeps its imports until the next restock. An item may
set `trade:'none'` or its own reach from 1 to 12 steps. Shop cards name an imported
offer's county of origin, and the shop's regional arms list says when traders may bring a
missing piece. The soft technology impact is recorded as `item_trade_reach`. The shop
record fields `from`, `away` and `player.shopStockHeld` are optional and may be missing.

**Regional treasures.** A unique item may carry `treasure`, one applicability scope. Only a
city inside it sells or auctions the item, finds turn it up only inside it, and peddlers
and trade never carry it. A new city stock shows at most one such object, in one of its
slots, with odds `balance.itemTreasureChance` (0.35) each season, and never on two stalls
in the same season. It leaves a stall once the family owns it. The item's own date,
technology and making rules still apply. Ownership, sale and loss follow the ordinary
unique item rules, so a treasure that is sold or lost can be offered again. The shipped
Damascene Blade belongs to Syria and the Cipher Disk to Italy. Technology impact:
`regional_treasures` is `none`.

**Goods of the world** lists the shop goods and treasures a household knows: those made
within trade reach of home, of places the head has stayed or studied in, and of trade
venture destinations, those trade brings to the home market, and those it owns. The list
is worked out from existing records (`FB.knownGoods`) and saves nothing. Succession clears
the travel history, so an heir does not inherit what only the previous head's journeys
taught. For each good it shows the slot, the effects, whether the market here sells it and
why not, and where it is made or which region a treasure belongs to. It opens from the
shop, the equipment sheet and the travel purposes; Back from an item returns to the same
row and scroll position. From an item the player can start a buying journey to one of the
nearest markets that sell it. An ordinary good the journey came for is always in a stock
rolled during its stay. A treasure still appears only in some seasons; when a city shows
one, it is the one the journey came for if that one is eligible. Technology impact:
`buying_journeys` is `none`.

**Legendary and sacred artifacts are gated, singular, dual-edged, and losable.** A
definition with an `artifact` field (`religionGroups`, `cultures`, `kingdoms`,
`empires`, `eras`, `yearMin`, `yearMax`, `site`, `sacred`) is a unique, `eventOnly`,
`rarity:'legendary'` object that the rumor events (`data/events_artifacts.js`) can surface
only when the campaign era, the current year, the player's faith (inheritance-aware
through `FB.faithIsA`) and culture all match. The rumor events run in all three eras. The
home rumor also needs the home county to lie in the artifact's `site` or in its de jure
kingdoms or empires; an artifact with none of these is near everyone. Households that live
in the region search from home, including serfs.

An artifact's optional `site` names the counties or region where it is searched for. A
fitting household that lives elsewhere, is free to travel and follows no other rumor can
hear of it from afar, with odds that halve every `balance.artifactRumorHalfLegs` (10)
county legs. Following the rumor saves the household's one quest in
`player.artifactQuest` and opens a sheet with the place, cost, days and deadline; the same
sheet opens from the travel purposes and Goods of the world. The pay, fight, pray or walk
away trial happens on arrival. The household must set out within
`balance.artifactQuestDays` (720); the ordinary travel cooldown can use up part of that
time. Finding the artifact, failing, walking away, giving up, turning back, settling
elsewhere, captivity, a lost road, death, succession, expiry before departure or no longer
fitting the artifact's rules clears the quest. A household that moves into the region
before setting out searches from home instead. The quest field is optional and absent
without a quest. Technology impact: `artifact_quests` is `none`.

Excalibur does not turn up in Egypt. Claiming one stamps
`state.artifacts[id]` once per save, a stamp that survives succession (unlike `once`,
flags, and cooldowns, which reset per life); loss is derived from `FB.itemOwner` rather
than a second stamp, so an artifact that leaves the family by any door — sale, gift,
raid, seizure, loan default — never re-enters any pool. Every artifact carries a
double-edged `fx` profile (negative values are supported end to end and render in the
item card), and the generic `artifact_coveted` event periodically pressures a holder to
yield a legend or risk having it taken. Selling or gifting away a `sacred` artifact of
the player's own faith additionally costs piety and Popular support through
`FB.artifactDeparted`, wired into the deliberate exit doors rather than
`FB.transferItem` (which also serves intra-household moves). Technology impact:
`legendary_artifacts` is recorded `none` in `FBDATA.techImpactReviews` — mythic and
religious provenance admits no credible research dependency.

An item's authored value remains its stable real-gold base. A purchased market offer
passes that base through the item's optional `marketBasket` and the current county quote,
then rounds upward to whole gold. Loot, gifts, transfers, sale values, collateral, and
other contracts do not use local commodity scarcity. Untagged mod items retain a market
multiplier of one.

Item cards render the exact object and show actual quality-adjusted effects, value,
wearer, and legal actions. Their shared asset/effect row distinguishes armory or
character ownership, equip-slot scope, no recurring cost, worn-only power,
current transfer restrictions, and indefinite lifetime. Ordinary
Plain/Well-made/Masterwork gifts and authored
common/fine/famed heirlooms both use `balance.socialItemGiftOpinion` (+4/+8/+12 by
default) and apply that amount through the typed Standing facade. A materialized ruler
therefore receives the same realm-backed score whether gifted from the character sheet,
realm sheet, or Council. An explicit item gift shares the recipient's
`balance.socialGiftCooldownDays` clock with an explicit cash gift. Character recipients
use `player.socialGiftTurns`; lightweight rulers use the generation-stamped
`player.realmGiftTurns`, shared by their sheet and the Royal Council. A character recipient
owns the transferred object. A ruler recipient has no simulated inventory, so the object
permanently leaves family ownership. Chronicle messages store a semantic item snapshot
(`$item`) so a generated name stays localizable after either transfer. Wedding and authored
event gifts do not use these explicit-recipient clocks. The equipment sheet totals the
powers that mechanically apply to its wearer and shows them beneath the full-body figure;
head-only battle and seasonal-resource powers are omitted when another household member is
shown. Roomy fine-pointer layouts show the exact current object's localized description,
quality, effects, value, two-handed and automatic-protection state when applicable, plus
slot-selection guidance when a slot is hovered or keyboard-focused. Touch, tablet-width,
and short layouts instead place an enabled minimum-44-pixel `?` beside every slot,
including disabled and empty slots, to toggle those same details inline.

Each managed character’s equipment sheet also offers **Equip Best**. It uses the same
deterministic optimizer as succession: mechanical effects outrank value, hand equipment is
considered as either the best one-handed pair or one two-handed object, and age-gated or
pledged gear is excluded. Activating the button computes the current plan and immediately
revalidates and applies it without opening another sheet or asking for confirmation. The
same equipment modal refreshes with the resulting outfit and a completion toast. Applying
costs no day, does not consume RNG, and affects only the selected character. Manual slot
choices remain available, and acquiring loot never invokes the optimizer.

An owned item may be placed in the `equipmentItem` protection scope from its item card.
Both **Equip Best** and succession omit a protected armory item and preserve a protected
assignment on the selected wearer when that wearer remains in the managed household. The
two hand slots are one coupled choice: protecting either held object freezes the complete
current hand arrangement so grip rules cannot displace its companion indirectly. If a
protected wearer leaves the new household during succession, the object stays in the family
armory instead of being reassigned. Manual equip and unequip remain authoritative. Selling,
gifting, destroying, or otherwise transferring an object out of the armory clears its
protection so exact generated references cannot leave stale reservations behind.

Cross-sovereign gifts are not transferred at dispatch. The exact reference is removed from
usable armory ownership and held by a `player.giftDeliveries` record; `FB.itemOwner`
reports `{kind:'delivery'}` so the object cannot be sold, equipped, duplicated, or
regenerated while in transit. A successful character delivery transfers that reference to
the recipient; a successful ruler delivery leaves family ownership permanently. A failed
delivery retains the same reference through its return journey and restores it to the
armory only when the courier reaches the household’s then-current permanent home.

At death, the legend freezes the head's loadout and optional battle/event provenance.
The succession dialog resolves those explicit snapshots through `FB.resolveItemSnapshot`
for both its final figure and “Worn at death” list; it never falls back to the dead head's
cleared loadout or the successor's live equipment. This release
does not remove, damage, loot, or steal any object: succession clears the dead wearer and
any former-household assignments that do not belong to the new head's household, whose
membership is recomputed through children and grandchildren without double-counting. The
successor then automatically takes the strongest age-valid, unpledged gear from the shared
armory in every slot. Mechanical effects outrank value, and the two hand slots compare the
best one-handed pair against every two-handed object without consuming RNG.

Related: [travel.md](travel.md) for market visits, buying journeys and legend searches,
[characters.md](characters.md) for wearer-specific skill and health effects,
Presentation below for paper-doll interaction, and [state-and-saves.md](state-and-saves.md)
for version-3 migration.


## Historical military equipment

Fresh production and random acquisition use `FB.itemAvailability`: all `requiresTech`
innovations must be completed by the sovereign over the realm that holds the county,
`yearMin` is a hard historical floor, an optional `yearMax` is the last production year
(buried and chest finds ignore it), and `cultures` matches the county (including derived
cultures). Dates follow the current year, so a campaign that began in late antiquity makes
later goods once their year comes. A county that no living realm holds knows no
technology. An optional `madeIn` list gives an item a homeland and lets other counties
make it once their realm learns the technology. The shop names the nearest places that
make a missing piece. Technology impact `item_production_places` is `none`, because each
item keeps its own technology requirements.
This is a regional production rule, not an ethnic restriction on the wearer. Explicit
story grants, existing possessions, and already materialized shop/peddler/auction offers
are grandfathered. Relocation never prevents wearing, inheriting, gifting, or selling gear.
Baseline Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain ungated. In late antique display their labels include Padded tunic, Iron helmet and Spatha; ordinary mail displays as Mail shirt.

Lamellar Cuirass has one catalogue definition. Its regional production gates, lamellar artwork, and 0.5% quality steps apply to both fresh copies and existing references; an older ungated definition must not overwrite it under the same id.


Each row has its own `equipment_<id>` hard technology-impact review:

| Item | Technology | Earliest year | Production area |
| --- | --- | --- | --- |
| Knightly Mail Hauberk | Mail Hauberks | 1200 | Latin West and Nordic counties |
| Lamellar Cuirass | Scale and Lamellar Armor | None | Byzantine, Caucasian, Iranian, Rus and steppe counties |
| Knight's Plate Armor | Plate Armor | 1400 | Latin West and Nordic counties |
| Mail Coif | Mail Hauberks | 1200 | Latin West and Nordic counties |
| Mail Chausses | Mail Hauberks | 1200 | Latin West and Nordic counties |
| Knightly Bascinet | Plate Armor | 1400 | Latin West and Nordic counties |
| Plate Sabatons | Plate Armor | 1400 | Latin West and Nordic counties |
| Knightly Lance | Couched Cavalry Lance | 1050 | Latin West and Nordic counties |
| Steppe Composite Bow | Composite Bow | None | Steppe and Iranian counties |
| Crucible-steel Sword | Crucible Steel | None | Iranian, Arabic and Turkic counties |
| Pattern-welded Sword | Pattern-Welded Blades | None | Norse, Frankish, German, English and Gothic counties |

The four rows without a year follow their technology alone, so late antique and early
medieval campaigns produce them once the county's sovereign knows the technique. Steppe counties
include the Hunnic, Oghuric and central steppe cultures, and Gothic counties include the Vandal,
Burgundian, Suevic, Rugian and Gepid cultures derived from them.
Pattern-Welded Blades gates the composite forging technique of the northern sword;
the ordinary Broad Sword remains its fallback.
The dates are conservative catalogue availability floors, not claims of first invention.
The complete knightly mail set shares a 1200 floor, including the hauberk and coif
previously stocked earlier; mail itself is much older. The plate set shares a 1400
floor. Every head/body/feet piece within a set has identical technology, county cultures,
minimum wearer age, and military-market quality rules. Existing equipment and opened
offers are grandfathered through the date rebalance. Mail Chausses and Plate Sabatons
occupy `feet`; the Knightly Bascinet occupies `head`. Their individual hard reviews
use ordinary Turnshoe Boots and Nasal Helm as ungated fallbacks.
Early knights wear mail; complete plate is a fifteenth-century harness with a separately
equipped helmet. Historical basis: [Met, European armor 1300-1400](https://www.metmuseum.org/essays/fashion-in-european-armor-1300-1400)
and [Regia Anglorum, Byzantine lamellar](https://regia.org/research/warfare/lamellar.htm).

`militaryMarket:true` routes Plain and Well-made production to ordinary seasonal shops
and peddlers, and Masterwork production to auctions, using the existing 1/2/4 value and
quality-effect scales. Random loot retains its ordinary quality roll.
Cached offers keep exact quality, price, and ownership behavior. The shop's
native disclosure lists every `militaryMarket` definition and its exact missing technology,
date, or regional restriction, even when no copy rolled into stock. Technology details discover
item requirements, and technology validation checks the item table.

Procedural `mail`, `lamellar`, `plate`, and `coif` art uses saved palettes and visual seeds.
Worn body armor replaces garment detailing with rings, overlapping plates, or breastplate
and articulated waist bands; the coif frames the face with mail. Rendering uses no RNG.
`mail_boots` draws ring-covered leggings and feet; `plate_boots` draws overlapping
foot plates. `bascinet` draws a pointed steel helmet with a visor and breathing holes.

### Era and slot balance

Military stat values are gameplay abstractions, not measured historical effectiveness.
Body protection establishes the largest tier difference; head and feet contribute less.
Mail and lamellar are equal regional alternatives. A coif trades the nasal helmet's
rigid protection for coverage rather than being a straight upgrade merely because its
catalogue date is later. Plate's greater protection applies in all three matching slots.

| Armor | Plain battle bonus | Per quality step |
| --- | --- | --- |
| Padded Jack | 2% | 0.5% |
| Knightly Mail / Lamellar Cuirass | 5% | 0.5% |
| Knight's Plate Armor | 8% | 1% |
| Nasal Helm / Mail Coif | 2% | 0.5% |
| Knightly Bascinet | 4% | 0.5% |
| Mail Chausses | 1.5% | 0.5% |
| Plate Sabatons | 3% | 0.5% |

Masterwork padding stays below Plain mail; Masterwork mail stays below Plain plate.
Armor adds no generic health or martial-training bonus. Civilian footwear retains its
health or prestige role. Weapon steel traditions receive modest premiums rather than
a universal later-year multiplier: Pattern-welded Sword gives 2% battle and Crucible-steel
Sword 2.5%, both with +1 martial and +0.5% per quality step. The Knightly Lance gives
3%, +1 martial, and +0.5% per step. Broad Sword, Bearded Axe, and Round Shield retain
their base effects but gain only +0.5% battle per step. Two-handed Ash Spear gives
3% battle and Steppe Composite Bow 5%, both with +1 martial and +1% battle per step;
their two occupied slots count once. These changes apply through definitions to existing
instances without changing their saved quality or visual seed. Authored legendary powers
and nonmilitary household tools are outside this equipment balance pass.

Historical context: [The Met, Arms and Armor in Medieval Europe](https://www.metmuseum.org/ja/essays/arms-and-armor-in-medieval-europe)
places widespread mounted-warrior chausses by 1200; [Royal Collection, sabatons](https://www.rct.uk/collection/stories/european-armour-in-the-royal-collection/sabatons-from-the-armour-garniture-of-henry-viii-for-the-field-and-tilt-rcin-72834l-and-m)
describes fifteenth-century pointed plate footwear. The common set floors are a catalogue
consistency choice, not first-invention dates for each component.

The current protagonist can edit their personal name using the small pencil beside
the equipment heading name. The shared personal-name editor returns to that same
equipment sheet and scroll position. This is cosmetic, free and advances no time;
its technology decision is the shared `family_personal_names: none` entry.

Late antique item presentation and stock

Optional item eras restrict fresh production and random acquisitions to the stamped campaign era. Shipped items use years and homelands instead of eras: Falchion from 1200, War Hammer from 1350, Kite Shield 975-1250, Kettle Helm from 1175, Dane Axe 975-1300, Book of Hours from 1240, Spangenhelm until 700, Noble's Torc until 1100 and Cipher Disk from 1467. Falchion, War Hammer, Kite Shield, Kettle Helm, Dane Axe, Book of Hours, Brass Astrolabe and Silk Sash are made only in their home counties. A legendary artifact may carry the same eras, yearMin and yearMax fields inside its artifact gate, which its rumor and search check against the live campaign. Excalibur surfaces from 540, the Holy Lance and True Cross from 614, the Derafsh Kaviani from 636, Zulfiqar from 661, Durendal from 779, the Book of Kells from 800 and the Crown of Thorns from 1204 to 1238. An artifact already claimed is unaffected. Existing ownership, explicit grants and already materialized offers remain grandfathered. The item presentation validator rejects unknown or repeated eras before bookmark activation or a mod transaction.

Optional artEras maps known eras to partial procedural-art overrides. It changes no saved item identity, price, quality or effects. The portrait, paper doll and inventory item canvas all resolve the same override. Ordinary Nasal Helm paints as a ridge helmet and ordinary Mail Hauberk paints linked rings in late antique campaigns; their medieval artwork remains unchanged. Equipped-art keys include the resolved art so a retained portrait cannot use another era's equipment image.

Technology impact: content_period_membership remains none. Restricting period stock is historical membership, not a research dependency. Existing production technology gates remain independent and owned items are usable in every era.

## Items by place and period

Core definitions live in `data/map_data.js`. Period additions live in
`data/items_late_antique.js`, `data/items_early_medieval.js` and
`data/items_high_medieval.js`, which join `FBDATA.items` before `data/markets.js` assigns
market baskets and refuse an id that already exists. Item ids are permanent, and owned
pieces stay usable, wearable and sellable whatever the rules for fresh stock say. Years,
technology and place fields limit fresh copies; the campaign era is not used as a date,
because it never changes after the start. Common items without `militaryMarket` are the
everyday gear: every equipment slot keeps at least one such piece available in every
county of every start. Years and county lists are game limits, not claims about the first
or last use of a type.

**Fifth century.** The late antique file adds eleven dated pieces for Roman, Germanic and
steppe households, four of them regional treasures. Courts that rule mostly Roman counties
are named by county. Last years of making keep the pieces out of medieval stock, though
buried finds may still turn them up.

**493 and 568.** Eagle brooches are made at the Ostrogothic royal seats from 489 to 553.
Langobard S-brooches are made in Pannonia from 510 to 568 and in Lombard Italy from 569 to
650, where gold foil crosses are also made from 569. Avar belt sets are made in the
Carpathian Basin from 568, silk tunics in Greek counties from 553, and bracteates and
crested helmets among northern peoples. Three books and one cross are city treasures
with their own years and counties.

**Seventh century.** Persian counties make silver plates and riding coats, Arabian counties
a straight sword, Egypt a woven tunic, the English kingdoms a garnet pendant and the
Visigothic kingdom a belt buckle. The David Plates, the Cup of Khosrow, a masked helmet
and a Visigothic votive crown are regional treasures. None of these is made after 700.

**Eighth and ninth centuries.** These goods are all fine rarity: Ulfberht Sword, Winged
Spear and Frankish Riding Spurs (Frankish and German), Khazar Belt Set, Irish Ring Brooch
(Gaelic), Córdoban Leather Shoes (Andalusi), Abbasid Lustre Dish (Basra and Baghdad) and
Paper Notebook (Arabic and Persian from 795, Andalusi from 1150). The treasures are the
Lindisfarne Gospels, Tara Brooch, Tassilo Chalice, Godescalc Evangelistary,
Al-Khwarizmi’s Star Tables and Al-Kindi’s Treatise on Deciphering.

**Ninth and tenth centuries.** Further fine goods serve Norse, English, Moravian, steppe,
Magyar, Byzantine and Andalusi counties, limited by year and county culture, faith or
kingdom. The Alfred Jewel, the Pyxis of al-Mughira, the Paris Psalter, the Hiddensee Gold
and Saint Wenceslas’s Helmet are treasures, each with its own year and home.

**Eleventh and twelfth centuries.** High medieval items are limited by year, county
culture, faith or de jure region. The Toledo Astrolabe, a Fatimid rock crystal ewer, the
Crown of Monomachos, the Lewis Chessmen and Tizona are regional treasures.

**Thirteenth century.** Western, Byzantine, Ayyubid, Rus and Mongol-ruled counties gain
their own goods and treasures. The Crossbow is made in any county from 1100 whose
sovereign knows `crossbows`. The Crown of Thorns is a legendary artifact, searched for at
Constantinople from 1204 to 1238.

**Campaigns past the last start.** Rivet Spectacles and the Portolan Chart are made from
1290, the Rondel Dagger from 1350, the Brigandine and Hand Gun from 1390, the Chamber
Clock from 1400, and the Printed Book from 1455 in German counties, 1465 in Italian and
Lombard ones and 1470 among the other listed western peoples. All but the dagger need a
technology in the making county; the book uses `paper_making` because printing is not
modelled. The brigandine matches mail at 5% battle and stays below plate. These pieces
record their own `equipment_<id>` technology reviews in `data/items_high_medieval.js`.

**Period art.** Items are drawn in code. The period pieces add the `brooch`, `whip`,
`vessel`, `horn`, `ewer`, `crossbow`, `spectacles` and `handgun` kinds, and optional detail
flags that change the drawing of a kind. The flags are listed in
[MODDING.md](../MODDING.md); they change no effect, price or saved identity.

## Presentation

The equipment paper doll renders Mail Chausses as ring-covered leggings and footwear,
Plate Sabatons as steel foot plates, and the Knightly Bascinet as a visored helmet.
The existing Feet and Head controls equip them with the standard keyboard and touch flow.

**Managed household sheets keep compact bust portraits and open equipment separately.**
The Self sheet and the sheets for living spouses, resident unmarried children and
grandchildren, and paid retainers each offer an **Equip items…** button. It opens a
dedicated modal with one deterministic 192×360 full-body
figure and ten native slot buttons in a two-column grid. Bust and figure are two frames
of the same normalized identity and one-pass Canvas painter; the figure does not compose a
second temporary face canvas. Only the most recently rendered opaque figure is retained,
so reopening an unchanged sheet is one MRU blit rather than another cold illustration.
The modal is centered on desktop
and becomes a scrolling full-screen sheet with a bottom-pinned close control on mobile.
Its compact heading explicitly centers its flex content and stacks the character's full
name above **Equipment**, keeping both lines visually centered on tablet and mobile layouts.

Every slot button is at least 44 px high, participates in ordinary Tab/Enter/Space
navigation, and opens a keyboard-focusable compatible-armory list over the still-visible equipment
sheet; no drag-and-drop path is required. On roomy fine-pointer layouts, hovering or
keyboard-focusing a slot shows its current exact object, description, quality, effects,
value, two-handed or automatic-protection state when applicable, and selection guidance;
empty slots disclose that state and the same guidance. Touch, tablet-width, and short
layouts suppress that hover/focus side tooltip and expose an enabled 44 px `?` beside
every slot, including disabled and empty slots, to toggle those same details inline.
Slot cards retain two equal grid columns at every supported width. Each wrapped action
fills its complete cell and reserves the same two-line item-name height, keeping every
closed row even without clipping the slot label. On compact layouts the `?` keeps its
44 px hit target but has no visible box: its glyph floats vertically centered at the
trailing edge of a fixed-height slot face. The expandable detail is a sibling below that
face, never the icon's positioning container, so opening either card in a two-column row
cannot move its own glyph or the paired card's glyph into the detail area.
Choosing an object applies the equipment change immediately; displaced objects return to
the armory without a second confirmation. Equipment controls disable during travel or an
unresolved event.
The same sheet’s **Equip Best…** button computes the deterministic current plan, immediately
revalidates and applies it, then refreshes that equipment sheet with a completion toast.
It opens no review or confirmation modal, costs no day, and consumes no RNG. Manual slot
buttons remain the primary fine-grained control.

Each owned item card has a **Protect from automatic equipment changes** checkbox. Protected
armory items are omitted from Equip Best and succession, protected worn items keep their
assignment when possible, and the hand pair is preserved together if either hand is
protected. Manual equipment controls remain available.
The mechanically active totals from worn items appear beneath the figure, including an
explicit empty state. On narrow phones the figure and bonus summary stack above the same
two-column grid.

The figure shows what is worn. Each slot paints at its own layer: a cloak behind and over the
body, gloves in place of the bare hands, armour over the wardrobe garment and a body garment in
its own cut and colours, shaded, and finished by the copy's quality and rarity and the wearer's
rank (Figures and garments). The pose follows the character's station, role, age and hand items.
A hand item is drawn on the body (a sword sheathed at the hip, a shield on the forearm, a bow on
the back, a spear grounded at the side) as well as in a 78 pixel inset in the bottom corner of its
side. Equipment controls and the inset panels are unchanged in behaviour. The figure's painter
files load on the first paint, so the sheet and the death screen show a faint silhouette for a
moment before the figure. For a child under two the sheet shows a card above the grid with the
face line “{name} is too young to equip gear.” and the standard `?` Details disclosure; every slot
button, **Equip Best…** and the barber are disabled, and the figure is a swaddled bundle with no
gear. Owner visual acceptance of the figure is pending.

The item card reuses the isolated procedural object renderer and reports exact quality,
quality-adjusted effects, value, current wearer, pledge state, and valid equip/unequip,
gift, and sale actions. Family/event/topbar cards retain compact bust portraits, with only
readable equipment cues such as a helmet, pendant, crown, or armor edge. The succession
modal is the other full-body surface: it paints the frozen final loadout beside the
“Worn at death” list before any heir may be selected. That render passes the explicit
snapshot map to the descriptor and never consults the successor's live loadout.

The shop exposes a keyboard-accessible native Regional arms and armor disclosure listing equipment and exact technology, historical date, or region locks. Technology sheets include item production unlocks. Equipped mail, lamellar, plate, and coifs have distinct procedural details; appearance still requires owner visual review.

## Period appearance

Items keep the look of the culture and period that made them. New exact instances record their
making culture and year; item art profiles turn culture, faith and year into art kind,
materials and motifs; new art kinds draw regional objects the built-in painter lacked; and
regional item files add culture-typical pieces to the catalogue. The look is presentation only:
it changes no effect, value, price, availability or eligibility. Portrait grooming and dress are
in docs/designs/characters.md (Period appearance); exact fields are in docs/MODDING.md (Period
appearance).

### Item art follows culture, faith and period

Item pictures follow the culture, faith and period that shaped them. Item art profiles
(`FBDATA.itemArtProfiles`, from data/item_art_<region>.js and the `itemArtProfiles` mod key)
patch an item's art kind, materials and motifs for one culture, tradition or faith over a range
of years, by item definition or by art kind. The selection hook at the end of js/portrait.js
(`FB.periodItemArt`) applies them after `artEras`, for `FB.paintItem` and for items worn on
portraits and figures.

An item that saved an origin `{ culture, year }` keeps the look of where and when it was made, in
any hands. Any other item (a unique item, or one saved before origins) looks like its holder's
culture and faith in the current campaign year; the holder is the character wearing it, else the
one carrying it, else the household head, and on a portrait the portrait's subject. Each art
field comes from the first profile along the look resolver's chain: the culture's profile for
the year, its nearest earlier or later profile, its `lookFrom` cultures, its parent cultures and
its tradition; within one profile an item entry comes before an art kind entry, and the item's
own art is the default. The holder's faith profiles win where they set a field unless the
holder's faith weight from data/looks.js (cynical and zealous trait weights) falls below one
half. An origin item takes no faith layer, because the origin records only culture and year.

Resolution reads data only: no RNG, no state change. With no profiles, every item paints exactly
as its definition says. The worn item's visual key includes its resolved art, so a figure
repaints when data, an origin or a new holder changes it. `FB.periodItemArt.explain` reports
which profiles set each field without changing anything. Exact fields are in docs/MODDING.md
(Period appearance, Item art follows culture, faith and period).

Presentation: the same resolved art is drawn in the inventory picture, on the worn figure and in
the hand inset, so one item never shows two looks at once.

### Item art by region

Every culture of the West, East and South has dated item art profiles covering every year
without a gap, so its gear looks like its own at every bookmark. Every profile of one owner
patches the same items and fields, so a value set for one period never carries into another.
Each profile is attested or approximated from a named neighbour and year with a one-line reason.
Start-only child cultures follow their parent's profiles, and named treasures keep their own art.

- West (data/item_art_west.js): eight tradition profiles for the Romance, West European and
  Celtic traditions by period cover the shared everyday gear (broad sword, round and kite
  shields, nasal helm, bearded axe, ash spear and torc), and dated profiles for each of the 19
  West cultures set a few distinctive pieces. The early Franks and English throw the francisca,
  kite shields appear from 1000, the noble's torc is drawn as a torc and the Ashkenazi
  devotional pendant as an amulet case.
- East (data/item_art_east.js): dated profiles for the Byzantine, Caucasian, Slavic, steppe and
  Uralic cultures, and steppe tradition profiles for the parentless steppe followings of 476,
  patch only everyday gear whose look varied by people and period, such as Greek belt fittings,
  composite bows and the later kite shield.
- South (data/item_art_south.js): dated profiles for the Arabic, Persian, Chorasmian, Syriac,
  Berber, Moorish, Andalusi, Coptic, Nubian and Abyssinian cultures patch plain gear by item id
  (swords, shields, bows, spears, helmets, the mace, the belt, plain rings and the padded jack),
  using the hide shield, composite bow and flanged mace kinds where they fit. A holder outside
  the South takes no South profile.

### New item art kinds for regional items

An item's `art.kind` or `artEras` entry, or an item art profile patch, may name an item art kind
registered in `FB.portraitShapes.itemArt`. The item painter draws its own kinds first; any other
kind with a registered painter is drawn by that painter on the item's coloured ground, in icons,
worn figures and the equipment view alike, and an unregistered kind keeps the generic emblem.

js/portrait_item_art.js registers twelve kinds for the regional arms, jewellery and devotional
objects the built-in drawings lack: `francisca` (the Frankish throwing axe), `flangedMace`,
`compositeBow` (the strung recurved bow of the steppe, Persia, Arabia and Byzantium),
`quiver` (a steppe quiver with arrows point up), `kiteShield`, `hideShield` (a small round
convex hide shield with bosses), `reliquary` (a house-shaped shrine), `prayerBeads`,
`menorah`, `torc`, `lunula` (a crescent pendant hung horns down) and `amuletCase` (a cylinder
case worn on a cord). Straight and curved swords, the seax, lamellar, oval and penannular
brooches, pectoral crosses and Thor's hammers stay with the built-in `sword`, `seax`,
`lamellar`, `brooch` and `pendant` kinds and their flags. The new kinds are presentation
only: which items use them, and where and when, is item and item art data.

Presentation. Each kind draws in the item design space from the item's seeded metal, base
and accent colours, with quality-dependent highlights, and takes no flags, so the item
picture, the worn figure and the hand inset show the same object. Where a picture has less
than about 0.6 screen pixels per design unit (54-pixel item rows, and on an ordinary screen
the figure's hand insets and worn neck items) the kind draws a heavier outline and fewer,
larger details so its silhouette survives; item cards and high-density screens get the full
drawing. Hand items show in the figure's inset panels and neck items are worn at the throat;
the figure draws head items of these kinds at the crown without hiding hair and keeps its own
garment, belt, shoe and ring drawings, in the item's colours, for body, waist, feet and ring
items, so the kinds are drawn for hand and neck items. Each kind has a routed label for authoring and future pickers.

### Items record where and when they were made

Every new exact instance records `origin: {culture, year}`: the culture that made it and the
whole campaign year it was made. `FB.createItemInstance` writes it from the creating context
passed as `opts.origin`, so every path that creates an instance, including `FB.grantItem`,
records one:

| Creation path | Origin culture |
| --- | --- |
| Market stall stock, peddler offer | The stall's or peddler's county, or the county a traded good comes from (the offer's `from`) |
| Guild auction lot | The venue county; a good the venue does not make itself comes from the county trade brings it from |
| Loot, battle spoils, finds | The county the find comes from: the named county, the battle just won, or where the household is |
| Authored works, travel journal | The maker's culture |
| Starting kit, event gifts, other grants | The item's homeland, then the county the household is in |

The homeland comes from the definition's own fields: its `cultures`, then each `madeIn`
scope in order, then its `treasure` scope, with cultures before counties; a culture or county
missing from the running world is skipped. When nothing else applies, the household head's
culture is used. A context may also name a person (`charId`, a maker or giver) or give an
explicit `culture` and whole `year`.

Recording reads only: it draws no RNG and changes nothing else, so stocks, finds and
qualities roll exactly as before. The origin never changes afterwards. Giving, inheriting or
otherwise transferring an instance keeps its origin, so loot and heirlooms keep the look of
their makers in a new holder's hands.

`FB.resolveItem`, `FB.itemSnapshot` and `FB.resolveItemSnapshot` carry a well-formed origin
(a nonempty culture string and a whole year) as a fresh copy. Chronicle item parameters and
frozen loadouts therefore keep the origin they had when frozen. A unique item has no instance
and records no origin. A legacy implicit instance, or one from a save made before origins,
has none. A malformed saved value is left as it is and ignored, so the item resolves without
an origin. Item art reads the origin (Item art follows culture, faith and period); nothing
else does. The record is presentation only: it changes no effect, value, price, availability
or eligibility, and it gates nothing. Save details are in docs/designs/state-and-saves.md
(Period appearance).

### New items by region

Three regional files add culture-typical gear and objects the period item files lacked. Each
declares one table and joins it into `FBDATA.items` after the period item files and before
market baskets are assigned; a duplicate item id is an error. The definitions follow the items
by place and period contract above: homelands (`cultures`, `madeIn`, faith limits, `treasure`),
first and last years and technology use the existing fields, effects stay in the existing
ranges, and ids are permanent. Years and places limit fresh copies only, so an owned piece stays
usable, wearable and sellable anywhere. No new piece is everyday gear, so every everyday slot
keeps its plain item in every county of every start. Many are drawn with the new art kinds.

- West (data/items_west.js): twenty repeatable fine arms, armour, jewellery, devotional and
  household pieces for Frankish, German, English, Norse, Gaelic, Brythonic, Iberian, Basque,
  Italian and Ashkenazi homelands, such as the angon, the long seax, the spectacle helmet, a
  house-shaped shrine, paternoster beads and a Jewish wedding ring, with first years and, for the
  early pieces, last years.
- East (data/items_east.js): sixteen pieces for Byzantine, Armenian, Georgian, Slavic, Rus,
  steppe, Baltic and Finnic homelands, among them a Byzantine marriage ring, iron mace and
  composite bow (the bow needs its technology), silver temple rings and a lunnitsa, a Rus
  pointed helmet, a Khazar battle axe, a birch-bark quiver, Magyar hair braid discs and a
  twisted bronze neck-ring. The common pieces are military gear only. Two are named treasures:
  the Etchmiadzin Gospels and the Khakhuli Triptych.
- South (data/items_south.js): eleven repeatable fine pieces of the Middle Eastern, North
  African and African peoples: a Yemeni sword, Maghrebi and highland hide shields, a tiraz robe,
  a burnous, prayer beads, a Fatimid crescent pendant, a bronze neck cross, a lion incense
  burner, an inscribed Nishapur bowl and a painted Nubian bowl. A culture limit also covers its
  child cultures, so Berber pieces reach the Moors and Persian ones the Chorasmians.

## Figures and garments

An item's `art.kind` may name a declared figure kind (data/figure_kinds.js; docs/designs/characters.md,
Figures and garments). On the standing figure a worn body item of a declared body kind, or of
an under or over kind with no registered painter, draws the kind's fallback garment, and a feet
item of a declared feet kind with no painter draws its fallback footwear; cloak and gloves kinds
draw only through their painters (Cloak and glove painters). The bust keeps its torso, and the
item card picture keeps the generic emblem for a kind no item art painter draws. Shipped items
that name a declared kind are described in the subsections below; the items that already existed
keep their ids, effects and saved copies, so every loadout and save is unchanged. Figure painters read an item's defId, ref,
slot, quality, rarity, visualSeed, motif, origin and art; they add no item field and gate
nothing.

### Cloth body kinds

Seven shipped body items name a cloth kind as their art kind: silk_tunic (longTunic),
persian_riding_coat (ridingCoat), coptic_tunic (dalmatic), tiraz_robe (robeOfHonour),
armorial_surcoat (surcoat), mongol_deel (wrapCoat) and quilted_gambeson (paddedJack). Their ids,
slots, effects, homelands, market and period rules and saved copies are unchanged. Worn, each
draws its kind on the standing figure and the bust, in the item's own cloths and threads, and its
item card draws the garment instead of the quilted jack picture. The art's `bands` flag adds
roundels at the dalmatic's shoulders; the riding coat always laps across and the robe of honour
always carries its bands. padded_jack keeps the `jack` art kind and draws the quilted gambeson.

### Armour kinds

A body item whose art kind is one of the armour kinds (mail, scale, lamellar, brigandine or
plate) is worn at the over layer. A feet item whose art kind is mailChausses or sabatons is worn
in place of the shoes. Each kind paints its own construction over the wardrobe garment, as
docs/designs/characters.md (Figures and garments, Armour kinds) describes. Item ids, slots,
values and effects are unchanged; only the art kind decides the picture.

These base items already name armour kinds: Knightly Mail Hauberk (mail), Lamellar Cuirass and
Mongol Lamellar Coat (lamellar) and Knight's Plate Armor (plate). Mail Hauberk names mail in its
late antique era art. Brigandine names the brigandine kind. Its `studs` art flag chooses rivet heads, or stitched rows when it is off. The
art reads these colours:

- metal from `metals`;
- lacing from `grips`, `leathers` or `cords`;
- covering cloth from `cloths`.

The pack picture of an item uses the built-in pictures for mail, lamellar and plate. For scale,
brigandine, mailChausses and sabatons it uses the pictures js/portrait_armour.js registers. A mod
item may name any of these kinds in its `art.kind`.

### Cloak and gloves slots

Cloak and gloves are equipment slots. The ten slots, in display order, are head, neck,
cloak, body, waist, gloves, feet, left hand, right hand and ring (`FB.ITEM_SLOTS`). Slot
normalization, loadout repair, item snapshots, **Equip Best**, succession outfitting and the
managed-household auto-equip (`FB.autoEquipBest`) treat both like every other worn slot: one
item each, chosen by mechanical effects and then value, with age limits, pledges and
protection applied as before. An item worn in either slot names a figure kind declared for
that slot as its `art.kind`, and so does every `artEras` entry that names a kind. A declared
gloves kind is worn only in the gloves slot; a declared cloak kind is worn in the cloak slot or
by a body item, which the figure paints at the cloak layer. `FB.itemSlotFault(def)` is the pure check;
`FB.validateItemPresentation` reports it for the catalogue and the mod validator rejects a mod
that breaks it. New cloak and glove items use the existing item technology fields.

The shipped cloaks and mantles are worn in the cloak slot: Wool Cloak and Armenian
Kermes-red Cloak name the pinnedCloak kind, Fur Mantle names furMantle and Berber Burnous
names hoodedCloak. Their effects, values, sources and dates are unchanged, so a character can
wear one over body gear, and Equip Best and household outfitting choose it for the cloak slot.
The West, East and South worn-garment blocks add cloaks and gloves of their own (New worn items
by region). A saved character wearing one of these cloaks
in the body slot wears it in the cloak slot after loading, or keeps it in the armory when the
cloak slot is taken (docs/designs/state-and-saves.md, Figures and garments).

Technology impact: `equipment_cloak_gloves_slots` is `none`. The two slots gate nothing; each
cloak or glove keeps its own technology requirements, and owned gear stays usable.

Presentation: the equipment sheet shows ten slot cards in its two-column grid at every
width, labelled **Cloak** and **Gloves** for the new slots (`[data-equip-slot="cloak"]`,
`[data-equip-slot="gloves"]`), with the same picker, unequip, tooltip and `?` disclosure as the
other slots. The death screen's “Worn at death” list, the slot picker title and the item card
name the new slots the same way, and the death snapshot records both. A worn cloak joins the
figure's and the bust's visual key and worn gloves join the figure's; the bust shows no
gloves. A worn cloak paints on the figure and the bust, and worn gloves on the figure (Cloak
and glove painters). Each shipped cloak and gloves kind registers an item card picture, so the
card of a cloak or a pair of gloves shows the garment; a kind a mod declares keeps the generic
emblem.

### Cloak and glove painters

The shipped cloaks and mantles name cloak kinds and the regional gloves name gloves kinds (Cloak
and gloves slots, New worn items by region). An item whose `art.kind` is a declared cloak
or gloves kind paints on the figure through js/portrait_cloaks.js: the item's `cloths` or
`leathers` colour a cloak, `trims` or `threads` its trim, `metals` its clasp and `gems` its
brooch stone, and glove kinds take `leathers`, `cloths` or `metals` by material. A cloak item is
worn in the cloak slot, or in the body slot, and paints at the cloak layer. Gloves and
cloaks gate nothing, so technology impact is none.

### Per-copy variation

Copies of one worn kind differ by their saved seed. `FBDATA.itemVariation` holds a table per
kind (a declared figure kind or an item art kind) of pattern, embroidery band position, trim
width, collar, clasp and small cut options, each with a weight and an optional per-culture
multiplier read from the copy's origin culture (Items record where and when they were made). The shared `kit.variation` hook in
js/portrait_finish.js draws a copy's choices from `visualSeed` and `motif` with `FB.noise2`
(never gameplay RNG), so a copy paints the same every time and after a save and restore;
the pattern fill comes from a cached tile per pattern, tone, colour, size and resolution,
and tiles and fine marks are skipped below fine quality. The same choice is drawn on the
item card in the `FB.paintItem` variation region, clipped to the garment silhouette and
skipped for icons under 96 pixels. A kind with no table, or a part with no item, paints as
before. The portrait visual key gains a token (table content and origin culture) only for a
kind with a table. Presentation only: no saved state and no technology gate.

Technology impact: none. This is presentation of existing equipment, not an independently
gateable gameplay capability.

Presentation: no UI control. The item card and the equipment figure show the variation.
Assumptions: the cuff and upper sleeve bands are drawn at the shoulder joint and an
estimated wrist position and show only where the painter's clip reaches the sleeve.

### Quality, rarity and wealth

No item field changes. How a copy's quality and rarity, and a wearer's rank, show on worn gear is a
presentation table, `FBDATA.itemFinish` (data/item_finish.js), read through `kit.finish(part)`
(js/portrait_finish.js). The shipped records give a plain copy held at the lowest two ranks a muted
dye, a stitched patch and a frayed hem; a well made copy a stitched collar and hem; a masterwork copy
embroidered collar and hem bands and a gold-thread front line; a famed item a fur collar edging, a
gilded hem and a row of stones; and a legendary item a gilded front band, blue stones and a rayed
medallion. A wardrobe garment worn with no item to replace it takes a record by the wearer's rank
tier (lowborn: faded and patched; freeholder: a stitched collar; gentry: embroidered collar; noble:
embroidered collar and hem and a fur edge; the high ranks: gilded front and hem, stones and wider fur
and trim; royal: widest). The standing figure's body layer calls the hook for every body item and
wardrobe garment; the bust draws finish through the body painter, which calls the hook as every
painter does. The hook skips items carried in the hands. Finish reads only the part (quality, rarity, visual seed, tier and colours)
and draws: it changes no value, effect, eligibility, save or technology gate, and a copy paints the
same every time. Mods replace or add records by id through the `itemFinish` key (docs/MODDING.md).

### Carried items on the body and larger insets

A hand item is drawn on the standing figure's body as well as in its inset
panel. data/item_carry.js (`FBDATA.itemCarry`) names, per item art kind, where
and how it is carried; js/portrait_carry.js paints it from the body frame fields
and the pose anchors. It changes no effect, price, availability or save, and an
empty hand draws as before. Presentation only, so it needs no technology impact
decision.

**Placements.** `hip`: a sword or seax is sheathed on the belt of its own hand's
side, a scabbard with a locket and chape hanging below the hilt (crossguard,
grip and pommel in the item's colours) with the blade hidden. `belt`: an axe, mace, sickle or billhook is tucked into the belt
at the hip, head up. `arm`: a shield rides on the forearm. `back`: a bow,
composite bow and quiver are slung and painted in the figure's back layer, so
the body covers them and only the limbs and arrow ends show. `held`: a book,
prayer beads, horn, relic, reliquary, picks or tally stick is closed in the
hand. `grounded`: a spear, staff and the long work tools (spade, crook, peel,
hook) stand upright at the side, the foot on the ground and a fist on the
shaft. `across`: a crossbow or handgun (and a two-handed sword) lies across the
body between both hands. A pose that anchors the item's hand with a gripping
hand takes the item out of its rest placement into the hand at the anchor, and
a hand on a hilt or belt leaves it sheathed. A shared two-handed item is drawn
once. Painting is pure and deterministic; a closed fist takes the figure's skin
colour, and the variation and finish kit hooks run on the object as on every
figure layer. A kind with no record, such as a cup or jug, stays in the
inset alone.

**Insets.** The two inset boxes grow from 66 to 78 design pixels (a larger
bottom corner on each side), and the item picture is scaled by the kind's
extent (its `top`, `bottom` and `half`) so its longer side fills 84 percent of
the box, centred on its middle; a kind with no record is scaled as a 100 unit
picture.

**Data.** A JSON mod adds or replaces a kind's record through the `itemCarry`
key (docs/MODDING.md, Carried items on the body and larger insets); a kind it
adds needs no registration, because the figure paints a kind with a record and
no registered painter from the record alone.

### New worn items by region

Each regional item file ends with a labelled block of worn pieces that name declared figure kinds
and the cloak and gloves slots. They are ordinary item definitions: repeatable `fine` goods (the
East also adds common soldiers' gear in the existing militaryMarket class), effects in today's
ranges (cloaks mostly prestige, gloves small martial or stewardship effects, armour battle at
most 0.05), homelands, cultures and years through the existing fields, and no change to the plain
everyday gear every start carries. Their dates are game-scale limits that rest on attested types
rather than exact finds, and their descriptions are worded to match.

- West (data/items_west.js, 27): nine cloaks and mantles, six gloves and gauntlets, eight
  garments (a robe of honour, three women's gowns, a caftan, a houppelande, a pourpoint and a
  jupon) and four armour pieces (late Roman scale, a short byrnie, a coat of plates and a plate
  cuirass), with first years from 1000 (liturgical gloves) to 1380 (the houppelande and the plate
  cuirass). None needs a technology, so the armour is limited by date and culture alone.
- East (data/items_east.js, 25): seven cloaks (a tablion chlamys, the sagion, a Georgian court
  mantle, the Rus korzno, steppe felt, fur-lined and Baltic bronze-spiral mantles), three gloves
  (the manikellia, a steppe falconer's glove and sheepskin mittens), eight garments (the
  skaramangion, the divitision, steppe, Khazar and Rus kaftans, an embroidered shirt, a Georgian
  court gown and a Finnic wool dress) and seven armour pieces (the kavadion, lorikion and
  klibanion, a Caucasian mail coat, a steppe lamellar coat, a Slavic scale shirt and a Rus mail
  shirt). The lorikion, the Caucasian mail coat and the Rus mail shirt are a hard gate on
  `mail_hauberks`, and the klibanion, the steppe lamellar coat, the Slavic scale shirt and the
  manikellia on `scale_lamellar`, each with an `equipment_<id>` review in
  `FBDATA.techImpactReviews` that keeps the padded jack and the plain arms as the fallback and
  keeps owned pieces and opened offers usable. `equipment_east_worn_garments` is a `none` review
  for the rest.
- South (data/items_south.js, 23): seven cloaks (the Yemeni burd, the tailasan shawl, the Abbasid
  black mantle, a Coptic hooded mantle, a Syriac monastic cowl, a Nubian court cape and a
  Khwarazmian fur mantle), two gloves (a Persian hawking glove and Cordoban leather gloves), ten
  garments (among them the Abbasid black khila, the Fatimid white robe, the qaba, Sasanian and
  Seljuk riding coats, a Coptic clavi tunic and the Sufi khirqa) and four armour pieces (a
  Sasanian scale corselet, a dir mail shirt, a jawshan cuirass and a kazaghand padded coat). They
  need no technology and are limited by culture, faith, kingdom and years. Only two gloves ship
  because attestation for South mail mittens and gauntlets was too thin.

Item art: the West and East pieces carry their own art, because two art profiles of one owner may
not overlap and every culture already owns gapless profiles; the South block adds three
tradition-owned art profiles (Middle Eastern early, Middle Eastern high and African) that patch
only the new ids, and each Middle Eastern period names every piece it recolours, since the
resolver takes an unnamed item from the nearest period that names it. The new pieces change
shop, peddler and loot stock in every start, as the item plan allows.
