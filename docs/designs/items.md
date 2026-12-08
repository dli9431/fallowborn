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

Ordinary gear can recur through town/city markets, peddlers, raids, plots, and war
spoils. `offer_gear` guarantees an ordinary market offer; `offer_item` uses the full
eligible table, conditioned on the customer by peddler stock bands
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

**The market stall is a small seasonal shop.** The town and city visit events offer a
"Browse the market stalls" / "Walk the great bazaar" option that opens a shop modal over
`FB.shopStock(state, pid, kind)`: one saved `player.shopStock` record holding exact,
materialized ordinary offers (quality pre-rolled from the curated
`balance.shopQualityOdds` table rather than the loot table's 70/25/5), rerolled through
the seeded RNG only when the season, county, or settlement kind changes. Unsold
materialized instances are discarded on reroll exactly like a declined peddler offer, so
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

**Legendary and sacred artifacts are gated, singular, dual-edged, and losable.** A
definition with an `artifact` field (`religionGroups`, `cultures`, `kingdoms`,
`empires`, `eras`, `yearMin`, `yearMax`, `sacred`) is a unique, `eventOnly`,
`rarity:'legendary'` object the rumor event (`data/events_artifacts.js`) can surface only
when the campaign era, the current year, the player's faith (inheritance-aware through
`FB.faithIsA`), culture, and the de jure kingdom or empire of the home county all match.
The shipped rumor events run only in the two medieval eras. Excalibur does not turn up in Egypt. Claiming one stamps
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

Related: [characters.md](characters.md) for wearer-specific skill and health effects,
[ui.md](ui.md) for paper-doll interaction, and [state-and-saves.md](state-and-saves.md)
for version-3 migration.


## Historical military equipment

Fresh production and random acquisition use `FB.itemAvailability`: all `requiresTech`
innovations must be completed by the effective player sovereign, `yearMin` is a hard
historical floor, an optional `yearMax` is the last production year, and `cultures`
matches the market county (including derived cultures). An era may also declare an
equipment window (`military.equipment` in data/eras.js); its campaigns never produce an
item whose own `yearMin`–`yearMax` window lies wholly outside it, and the shop says the
item is not made in this era. Late antique campaigns declare a 375-649 equipment window, retaining existing date and technology gates. The medieval eras keep their prior unrestricted window.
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
medieval campaigns produce them once the sovereign knows the technique. Steppe counties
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
quality-effect scales. Random loot retains its ordinary quality roll. No new auction-wide
gate applies. Cached offers keep exact quality, price, and ownership behavior. The shop's
native disclosure lists every new definition and its exact missing technology, date, or
regional restriction, even when no copy rolled into stock. Technology details discover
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

Optional item eras restrict fresh production and random acquisitions to the stamped campaign era. Falchion, Kite Shield, Dane Axe, Kettle Helm and Cipher Disk keep medieval availability and do not enter new late antique stock. A legendary artifact may carry the same eras, yearMin and yearMax fields inside its artifact gate, which its rumor and search check against the live campaign. Durendal surfaces from 779, after Roncevaux, and the Book of Kells from 800. An artifact already claimed is unaffected. Existing ownership, explicit grants and already materialized offers remain grandfathered. The item presentation validator rejects unknown or repeated eras before bookmark activation or a mod transaction.

Optional artEras maps known eras to partial procedural-art overrides. It changes no saved item identity, price, quality or effects. The portrait, paper doll and inventory item canvas all resolve the same override. Ordinary Nasal Helm paints as a ridge helmet and ordinary Mail Hauberk paints linked rings in late antique campaigns; their medieval artwork remains unchanged. Equipped-art keys include the resolved art so a retained portrait cannot use another era's equipment image.

Technology impact: content_period_membership remains none. Restricting period stock is historical membership, not a research dependency. Existing production technology gates remain independent and owned items are usable in every era.
