# Fallowborn

## Ruler justice

From Baron upward, open **Governance → Political actions → Justice and prisoners**,
or review arrest/punishment from a character's sheet. A proven offense can justify
an arrest, but you must actually hold the person before punishing them. Failed
arrests can provoke resistance. Regional sentences include fines, prison, exile,
forfeiture, and execution. Unjust or excessive punishment sharply lowers county
support; review the exact consequences before confirming. Judicial prisoners pass
to the next ruler, and captives may escape or serve out their term.

A browser grand-strategy dynasty saga — except you probably start as a **serf**.
Begin in **Spring 867** or **Spring 1066**, then guide one family through the
generations: from mud-floored huts toward
manors, baronies, and — if fortune and cunning allow — crowns.

A bounded **Spring 476** prototype is also available from New Game. Choose the
Federate Soldier and begin at Ravenna, then open **The Western Court, 476** in
Deeds to negotiate service, seek recognition, escort the court, or contest the
city. Its counties are a focused test area rather than a complete period map.

Save compatibility

Existing version-3 campaigns from 867 and 1066 and supported earlier version-4 branch campaigns load through the normal Save/Load and text-file controls. Earlier 476 situation records migrate into their world story and household track without restarting the opening or repeating payments. New saves use the final version-4 format; builds that only support version 3 cannot reopen them. Keep an exported copy from your older build if you may return to it. Loading a campaign leaves its source export unchanged, and reading a slot does not convert its stored bytes.

Modded campaigns require the same mods. Saves exported from the retired CrazyGames edition cannot be loaded. Unknown saved ids, unsupported schema numbers, duplicate authority payments and invalid story records produce a compatibility error before adopting the campaign. IndexedDB, localStorage and portable save files retain their existing storage encodings and recovery behavior.

## Play

Open `index.html` in any modern browser. That's it — no build step, no server, no dependencies.

- On **play.fallowborn.com**, one complete online visit prepares the core game for offline play. Once
  **Game available offline** appears on the title screen, the hosted URL can be refreshed, closed, and
  reopened without connectivity, including in the selected language. Supporting browsers can
  also install it from their address bar or browser menu. Offline availability is not permanent:
  clearing site data removes both cached game files and local saves, and browsers may evict cache
  storage under pressure, so export important lives as text.
- On first load, choose whether to play music. The intro theme is bundled with the core game;
  other Opus tracks stream only when needed and remain cached after a complete download. The
  initial choice, volume, background playback, preferred tracks, and ratings can be changed later
  under **Settings**. Background playback is off by default; turn it on to keep the soundtrack
  playing from the title screen onward when the game loses focus or the screen locks.
  The now-playing title at the bottom of the map opens track controls with **Previous**, **Next**,
  **Hear this more**, and **Repeat**. Ratings are available only on play.fallowborn.com.
- Music needs its own preparation for offline play. On play.fallowborn.com, open
  **Settings → Music → Offline music** while online, then download one or more named banks or the
  complete soundtrack. Offline play selects the closest fully downloaded bank and otherwise uses
  the bank marked as the fallback. With only one bank downloaded, that bank simply loops. itch.io
  does not offer offline music downloads and shuffles all music included in its upload for variety.
- **Desktop (mouse):** drag to pan the map, scroll to zoom (county names appear as you zoom
  in — small counties name themselves only close up; closer still, settlements appear as
  generated emblems — towns, cities, and villages you can click for their sheet), click
  provinces for details. **Settings → Map → Scroll zoom speed** sets how far each scroll zooms.
- **Desktop (keyboard only):** fully playable without a mouse —
  arrows pan · Shift+arrows hop between neighboring provinces · `PgUp`/`PgDn` zoom · `H` center
  home · `Enter` selects the province at screen center · `T` `G` `B` `Y` `N` `U` open the
  Self/Kin/Deeds/Land/Network/Chronicle panels (shown in badges beside the tab titles) · in Deeds,
  `1–6` select Daily Focus and the five deed sections, then `Q W E` / `A S D` / `Z X C`
  activate the first nine entries in that section (and `Shift+Q W E` / `A S D` / `Z X C` for
  items 10–18); section keys leave their section open unless repeat-key toggling is enabled in
  Settings · Network uses `1–6` and the same letter grid for management actions only ·
  digits select UI sections only; section actions and event choices use the same
  letter grid (with Shift for actions 10-18). People, titles, and other list entries
  have no hotkeys: use Tab and Enter/Space. Search and sort fields keep native keyboard
  behavior. `Space`/`E` play/pause the
  flow of days · `+`/`−` change the speed of days · `F` skips to the next happening ·
  `V` opens autoresolve settings · `R` opens the map filter chooser; while it is open
  `Q W E` / `A S D` / `Z X C` pick Realm / Mine / Liege, De jure duchies / De jure kingdoms / War,
  Weather / Resources / Market, `Shift+Q` switches events and `Shift+W` the weather overlay ·
  `[` `]` cycle panels · `Esc` menu/back/close ·
  `Tab` moves between buttons.
- **Mobile / touch:** drag to pan, pinch to zoom, tap provinces. In portrait the map sits
  above a full-width Deeds/Land/Network/Chronicle panel with the time controls fixed at the bottom
  in thumb reach; **tap your portrait in the top bar** to open the Self/Kin sheet. Running
  time pauses while that phone/tablet sheet is open and resumes when it closes; an already
  paused game remains paused. Dialogs
  open as bottom sheets, and tapping an item chip opens its exact card — appearance,
  quality, powers, worth, wearer, and valid actions. The speed of days lives in
  **☰ → Settings**.
- **Equip the household from character sheets.** Use **Equip items…** beneath the current
  head’s portrait or on a household character’s sheet to open their full figure and eight
  keyboard/touch-friendly slots. Choose a slot, then an object from the shared armory.
  Two-handed weapons reserve both hands; changing an outfit costs no day, but cannot be
  done while traveling or resolving an event. Only worn objects grant bonuses.
- **Hover or tap your gold, prestige, or piety** in the top bar for a source-by-source
  breakdown of what each brings in every season — focus, rents, dues, buildings,
  household improvements, maintained standards, resident-family costs, school fees,
  treasures, and upkeep.
  The gold sheet also records this year's
  purchasing-power change from coin prices.
- **Observe mode** (New Game → 👁 Observe): no character at all — the world simulates
  from the bookmark you selected while you watch the map, tap provinces, and read the
  chronicle. Its ☰ →
  Settings can also silence the news toasts or hide the panel for a pure-map view.
- Event-result toasts dismiss without changing panels. **☰ → Settings → Notifications**
  can instead make them open Chronicle Choices when dismissed; the Chronicle record is
  retained either way.
- The game autosaves every spring. Three manual save slots live in the ☰ menu, beside
  **Download save file** / **Load save file** for keeping a `.txt` backup if a browser wipes
  local storage (some iPhones), or moving a life between devices. Copy and paste remains
  available as a fallback.
- **Explore full Chronicle** in the in-game Chronicle opens the complete family history in a
  paginated timeline; Back returns to the live game. **Save Game → Download Chronicle** exports
  that history as readable JSON, and **View Chronicle** on the title screen opens the browser's
  autosave or manual slots as well as downloaded Chronicle JSON and exported `.txt` saves, with
  generation cards, search, and filters. A finished campaign
  offers the same viewer and download before returning to the title screen. **Share your saga**
  builds a copyable summary with the house, duration, generations, highest rank, start seed, and
  play link, followed by direct Community and itch.io rating links.
- **☰ → Community** opens the Fallowborn Discord for dynasty stories, questions, suggestions,
  and help. **☰ → Rate on itch.io** opens the game's direct rating page.
- **☰ → 🐞 Report a bug** builds a ready-made report: your description (bug or suggestion)
  bundled with the game version, start seed, and your current life as save text — copy it and
  paste on [Discord](https://discord.gg/G8E67hY2pj), by email to hello@fallowborn.com, or as a
  [GitHub issue](https://github.com/dli9431/fallowborn/issues).

### Languages

English is the source language. Settings also offers AI-translated Preview catalogs for
French, German, Italian, and Spanish. The selection is saved in this browser and applies
after a reload; changing it during a life autosaves first. Interface text, core events, and
new chronicle messages are localized; proper names, mod-authored text, old prose already
frozen into a save, and the changelog may remain English. Invalid or outdated catalogs
safely fall back to English.

### Resources and reputation

**Money** belongs to the playable household and pays its costs, upkeep, wages, gifts, and
contracts. **Prestige** supports social and political advancement, while **piety** supports
religious acts and offices. **Popular support** measures popular support.

**Standing** always belongs to a particular relationship. A person, realm, lord, Pope,
guild, or institution can each hold a different opinion of the current protagonist. Guild
Standing is part of an active vocational guild record rather than a general household
resource. Hover or tap the top-bar resources for their current sources and seasonal effects.

### The loop

Time passes **day by day** (90-day seasons, 360-day years).

1. Set a **focus** in the *Deeds* tab — it is pursued every day until you change it: work your
   land, drill with the levy, haggle at market, copy manuscripts, or manage your household.
   A serf's Toil name and description reflect the household's saved customary setting —
   such as manorial strips, irrigation, herds, woodland, or coastal service — while its
   pay, risk, training, and daily mechanics remain the same. Those details appear in the
   focus and events where they matter. **Rank & Realm → Review station & freedom** keeps
   **Station & home** to the household's location, current lord, purchase price, petition,
   and any active freedom offer.
   When the local lord or political authority changes, one consolidated review may confirm
   those terms or propose a single named amendment. Standing on the old custom is always
   the safe first response; accepted coin commutation still has a work-it-off choice when
   the household cannot pay.
   The **Ongoing commitments** ledger above the deeds keeps personal and political attention,
   national research policy, active travel, and financial contracts together; compact layouts
   also show the daily focus and link it to the top of the focus list. Select a row to reach
   its existing control, or select the ledger title to collapse it.
2. Act on **deeds** when the moment is right — one-shot acts like desperate measures, scheming, proposing
   marriage, or petitioning your lord. Each spends the day; many need time before repeating.
   **Settings → Deeds → Scroll to ready recurring deeds** can bring a newly available
   recurring deed into view, switch to Deeds, mark its card and pause time from any tab.
   Use Play to continue. **⚙ Automation →
   Automatic recurring deeds** lets you check immediate deeds to repeat while days flow.
   Each automatic use replaces that day's focus and keeps its usual costs, risks and
   cooldown. Deeds that open choices remain manual. Both settings default off and are
   remembered on this browser.
   Households can open **🏠 Better the household…** without spending a day. Five living
   standards and profession-specific work outfits rise through purchased levels with
   seasonal upkeep; the sheet previews the next season before every upgrade. Better food
   and quarters protect the household, wares aid education, luxuries bring prestige,
   transport makes later journeys cheaper or faster, and work outfits improve matching
   paid work and enterprises. If upkeep cannot be met, optional levels lapse in a safe,
   predictable order rather than creating debt. Levels pass to heirs, but a lost or
   voluntarily reduced level must be bought again. Permanent Pack Mules, tools, mail,
   Warhorses, and productive holdings remain a separate buy-once property section.
   **Coin & Credit** is a no-day-cost household ledger: borrow against reliable income or
   named collateral, repay early, and commit merchant coin to four-season trade
   partnerships. Nominal coin prices can raise or lower the purchasing power of idle coin
   and fixed nominal debts. Separately, every county keeps seasonal stocks and local prices
   for provisions, wares, materials, transport, and luxuries; tangible purchases and
   household necessities use those local quotes while wages, taxes, contracts, and service
   fees stay fixed in real gold. Open the **Market** map lens or a county sheet to compare
   price symbols, stocks, historical endowments, disruptions, and your routes. Miss one loan
   deadline and its face grows; miss the extension and the disclosed
   pledge or revenue assignment is enforced. Debt passes to heirs.
   Adult freeholders and gentry can **🧭 Take to the road…** for pilgrimage, trade,
   study, or paid service; barons and higher may travel for pilgrimage or study.
   Choose a marked county from the map/list, then let days
   pass as the traveler crosses each county; maintained transport changes the quoted
   cost and leg duration when departure begins, and that quote stays fixed for the
   whole journey. Their focus and personally staffed
   enterprise pause while the household continues at home. At the destination,
   finish the purpose, stay at least three months, and keep living there for
   as long as you wish. After a year of building a life there, you may make that
   county the household’s permanent home—but only as a freeholder or gentry
   traveler, and each character can relocate only once. Rulers remain temporary
   guests and receive court-residence stories instead of looking for local wages.
   One exception follows a destination wedding: a baron or greater ruler who
   marries the person they came to visit may abdicate and stay there as landless
   gentry, abdicate and continue as their lawful heir while the couple remains
   there, or decide later. The **Stay after marriage…** deed remains available
   until the visit ends; this wedding move skips the one-year wait but still uses
   that character’s single lifetime relocation.
   Named characters remember personal encounters. Assign your one **personal-attention**
   slot to cultivate a local character’s Standing each day alongside your ordinary
   focus. A distant character offers a targeted visit: review the route, cost,
   three-month stay, daily rate, and time to +40, then travel to them. Road days
   pause the relationship; Standing starts changing after arrival, pauses again on the
   return, and a later visit can resume the same assignment. At
   sufficient Standing you may explicitly name an eligible contact as your friend; events that
   call for a friend use that canonical relationship. Friendship belongs to the current life
   rather than the dynasty.
   Anger someone deeply enough and they may
   declare a rivalry of their own. A feud has visible heat, can grow from insults into claims
   and knives, or end through compensation, mediation, a witnessed oath, common cause, or
   satisfaction by duel. Your heir chooses whether an old ruler's quarrel belongs to the house.
3. Press **Space** (or the Play/Pause button) to set time flowing — days pass on their own
   (~3 per second) — and press it again to pause. **F** / the ▶▶ button skips straight to the
   next happening. Events pause the days while they await your choice, then time resumes
   automatically; they land on their own schedule, and your choices in them shape your life.
4. Marry and raise children — but mind your **station**: matches are weighed by rank, and the
   great houses bar their doors to suitors from far beneath them. Marrying up takes long
   courtship, renown, and luck (and pays a dowry to match); marrying down is easy, and noted.
   And should you outlive a grander spouse, their house owes you a settlement — while a child
   of that blood carries a claim worth pressing. Faith writes the marriage law: some grant
   divorce, some let a man keep several wives, and a Christian match can only be unmade by
   the church. The desperate have been known to plot darker exits.
   Choose each child's education focus, then arrange home teaching, charity or merchant
   school, a known tutor, the Noble Academy, or a personal learned master. Better
   instruction raises the yearly learning chance, while schools and masters charge every
   season. Gentry households whose realm knows Scholarly Networks may pay dearly for the
   academy's broad 75% instruction and noble connections, but each completed term adds a
   small fatality risk at New Year—four terms reach 2%. From birth you can also arrange
   a child's match from
   their sheet: three families stand ready to hear an offer — a daughter's dowry is paid when
   the pledge is sealed, a son's bride brings hers to the wedding, and the vows follow once
   both are sixteen. Left alone, grown children find their own (unremarkable) matches —
   and when the nursery is full enough, a 🛑 No more children toggle on your spouse's
   sheet stops further conceptions.
   Realm-ruler sheets show their sons and daughters and the one designated heir. Courting
   one materializes that royal child at the realm capital and uses the same
   targeted visit before courtship begins. Any
   listed child makes a dynastic tie, but only the designated heir's branch can transmit
   the crown: the royal spouse succeeds first, shared descendants follow that branch, and
   the realms join only when the rightful ruler becomes your protagonist. An available
   royal family member's own character sheet can instead propose an arranged match with one of
   your resident children or grandchildren; it shows the court's chance and terms first.
   Once pledged, that control reviews or changes the family marriage, and either person's
   Betrothal row links to the other's character sheet.
   When death comes (it will), continue as your heir — and if
   your heir is still a child, their upbringing is yours to direct from the *Self* tab.
   From age ten onward (depending on the trade), **Work & Enterprises** on a family
   member's sheet can place them in an apprenticeship. Adult spouses and unmarried children
   bring wages home or staff family fields, workshops, stalls, and other enterprises; a
   business left idle earns nothing. Resident spouses and children also add provisions and
   quarters to seasonal household upkeep. Craft and merchant careers can climb the guild from
   ordinary membership to guildmaster, and landing does not erase a person's learned
   occupation. Once the sovereign nation completes **Guild Charters**, a guildmaster with
   60 guild standing and 40 Standing with the grantor can petition the local lord or a landed vassal's direct
   liege for a commodity-specific monopoly. Baron and greater rulers can grant one local
   Craft output, local Trade exchange, or exact trade-corridor monopoly instead. Chartered
   corridors improve distribution and matching venture returns; ordinary commodity ventures
   remain available without one. Incoming and outgoing charters can coexist, matching enterprise
   bonuses add together up to +50%, and **Network → Trade & Guild** shows their terms and
   remaining days. A charter cannot be renewed or revoked early.
   Reading and writing also open three scarce learned careers: Administration, Medicine,
   and Scholarship. Trainees become Lettered through practice, then sit risky paid exams
   for a license and one of two permanent specialties. Their work can produce income and
   Standing, protect the resident household from mortality, contribute national research,
   or create an inherited family treatise. Merchant Guild officers and guildmasters must
   also be Lettered and meet Learning requirements, so literacy supports the wider career
   ladder rather than acting only as a small skill bonus.
   The **Network** tab gathers household, personal, guild, trade, vassal, and foreign ties.
   Its Household, Connections, Trade & Guild, Political Blocs, Realm, and Local folk sections show total
   and needs-attention counts and collapse independently. Large sections add a **Show all**
   route after the first five routine rows; warnings and active commitments stay visible first.
   Local folk are persistent resident households at your current county or arrived destination;
   their character sheets offer meetings through common life, work, worship, or hospitality.
   Its household block also shows active standard icons/levels and their seasonal upkeep.
   Open **Household Plan…** there to scan every living managed family member and retainer
   in one place: education, instruction and fees, work and standing, enterprise or office
   assignments, match eligibility, and equipped-item/slot counts. Select an available cell
   to use the same detailed controls found on character and Work & Enterprises sheets.
   An eligible descendant's Match cell can arrange a first pledge from birth or reopen a living
   betrothal to choose another family or end the pledge; either change forfeits any dowry
   already paid. A resident manageable sibling can end an accepted pledge from the same plan
   or their character sheet, and an inherited pledge can be ended from the *Self* tab.
   **Work & Enterprises** uses the same counted sections and large-list search. Its filters
   separate attention, settled work, staffed or idle enterprises, and unavailable people;
   every enterprise row still opens the exact owned instance.
   The Education Policy above that ledger can fill empty education focuses and choose the
   strongest currently available school, known tutor, or home instruction under a seasonal
   fee cap for each child. It previews every immediate choice before saving, never hires a
   personal master, never replaces an existing manual or policy choice, and does not reserve
   the quoted coin. A later unaffordable fee still pauses that term normally. Use Follow
   household policy in either detailed picker to clear and reconsider only that child’s
   focus or instruction; completed terms and lesson progress remain intact. The policy
   passes to each succeeding household head.
   Established households can hire a limited number of paid retainers as stewards, factors,
   captains, or tutors. Their seasonal contracts pass to an heir, but their personal loyalties
   may not. To fire a paid retainer, open their character sheet, choose **Manage household
   service…**, then **Dismiss from household service…** and confirm. Dismissal is immediate,
   spends no day, and lowers their Standing by 15. For an unpaid family holder, choose
   **Assign a household office… → Relieve them of [office]**; this spends one day.
   Each office has one holder, shared between paid retainers and unpaid family. Married
   children and grandchildren leave the managed household and cannot take an unpaid office;
   their **Review household offices…** screen explains all current blockers.
   The same tab shows every source and modifier behind the current levy instead of
   storing a separate army total.
5. Watch the *Kin* tab fill in: parents, siblings, uncles and aunts, cousins, grandchildren.
   The **🌳 See the family tree** button at the top of that tab draws the whole house as a
   tree, connecting the house founder to the current family through their recorded ancestry
   and following every descendant generation — couples share a box, each brood hangs beneath
   its parents, deep blood relations retain great-grandparent, great-aunt or uncle, great-niece
   or nephew, and precise cousin labels across any recorded depth, and † marks the dead.
   On desktop, drag the open background to move through a wide tree and hover a portrait for
   a character summary. Opening a relative's sheet gives you **Back** to the same tree view.
   On mobile, a fresh tree opens on the character you are currently playing.
   Your kin wed and have children of their own, and when your own line runs out, a sibling,
   nephew, or cousin of the house can carry the name onward.

### The ladder

Serf → Freeholder → Gentry → Baron → Count → Duke → King → Emperor.
A brand-new life finds a dismissible **First steps** checklist atop the *Deeds* tab —
five tiny goals that teach the core loop once — and the tab shows a hint for the
next rung by default; experienced players can disable guide hints in Settings. Wealth
buys freedom outright, or an adult serf with +20 Standing can ask the current lord for
exact saved terms in **Rank & Realm** or **Deeds**. Better Standing lowers the frozen
cash price; at +60 the best terms add 90 days of final service before promotion. Offers
last two seasons, can be reviewed without spending a day, and are rechecked when accepted.
The displayed price covers the living family: 100g for the household head, plus 50g
per living spouse and 25g per living descendant. A saved offer keeps the family quote
agreed when it was made; a direct purchase uses the family alive now. Married descendants
are included because the family's freedom also ends their inherited servile status.
The Kin panel remembers how the family first became free, including flight without a
lawful charter. Freeholders then buy inherited plots settlement by settlement. Land held together grows more
productive. Once a later generation inherits Freeholder standing, five plots in
one settlement plus 150 prestige qualify the family to fund
its 200-gold/100-prestige recognition as gentry through **Rank & Realm**. Standing with a
lord then lets an established gentle house petition there for a paid barony, normally after
the manor has passed to an heir. A founder who rose into the gentry
from below and has already fought and saved the lord may, with Martial 12 and 120 prestige, take command
of a count-or-greater ruler's live field host; leading that host to a real map victory
earns an immediate barony offer. Religious office has its own deliberate advancement ladder;
random marriage, patronage, soldier, and clerical events do not grant rank. Meanwhile
~65 sovereign realms fight their own wars — and their dukes and counts
sometimes break away — so the map redraws itself decade by decade. Their conquests
prefer finishing compact de jure duchies and larger title regions instead of stretching
through whichever weak border county happens to be available.

A barony is a hereditary settlement holding under its county ruler. You receive
its local income and building rights and owe charter dues; private plots and
enterprises remain separate property. Gentry may also fund a new settlement from
**Deeds**, after a later generation inherits Gentry standing. Development unlocks founding space;
construction and investiture take time and resources.

Counts can retain settlements directly or delegate secondary sites to barons.
Direct settlement capacity is separate from county capacity and improves with
administrative technology. Delegation exchanges full local returns for charter
dues and autonomous baron investment. The county seat and strategic forts remain
under county control.

A landed Baron reaches Count through an actual county grant, inheritance or a
county challenge. The road-to-Count review names the grantor or defender. A claim
does not bypass the superior: authorization, unauthorized victory, usurpation and
later recognition have distinct disclosed consequences. Other baronies survive a
county transfer.

#### Rising by your own people's ways

The climb from bondage to a first lordship depends on who you are and when you live. Many
peoples (the Latin West, the Norse, the British Isles, the Slavs and Balts, the steppe,
the Islamic world, Byzantium, Persia and the Caucasus, and North and East Africa) have
their own **rise paths** for some or all dates, with their own rank names and ways up.
Everyone else follows the ordinary ladder above, and every house follows the ordinary
rules from Count upward.

**Rank & Realm → Your climb** shows your four ranks, every route to the next one with
what is still missing, and what your heir would keep. A route may ask for service,
battles, trade, learning, a patron, land or an heir of a later generation. Your own
culture and faith choose the path; your ruler's faith and government decide which routes
are open. Converting, moving or a change of ruler affects only your next step, and the
review shows how before you confirm.

- **Sworn followers.** Some houses rise by the people who follow them. Feasts, gifts,
  guests, battles and raids win them. Feed them each season and keep their loyalty or
  they leave. An heir must hold them.
- **Herds.** Some households live from sheep and goats, cattle, horses or camels in place
  of buying plots. Trade them from the home county's Land tab. Animals breed in spring and
  die in hard winters and droughts, and raiders and bailiffs take them.
- **Ways to freedom.** Besides buying freedom, a people may offer a work contract paid
  over time, a term of service, a gift, release by the lord's will or a brave act. A freed
  household may have a **patron**, who asks small duties and gives help.
- **Heirs.** Depending on the path, a rank stays in the family, is held by keeping the
  followers, or ends with the person who earned it.

#### The religious ladder

The household also has a **religious ladder** under **Work, training & enterprises**.
Catholic and Muslim laypeople can become known for almsgiving, pilgrimage, and patronage;
religious workers instead rise through historically distinct paths. Catholic monks and
clerics move through profession, priory, ordination, and high office. Muslim students earn
scholarly standing and may become teachers, muftis, or judges, while mosque servants may
become muezzins, imams, and khatibs. These are not treated as one interchangeable
priesthood: Islamic learning and judicial appointment form their own path. Every resident
spouse and dependent child can pursue a rank, not only the player.

Catholic **Abbot/Abbess** and **Bishop** are contested appointments rather than ranks bought
from a menu. A qualified Abbot or Archpriest may seek a Bishopric on merit under the realm's
investiture policy, optionally endow the cathedral to improve the chance, or encounter a
rare corrupt offer after a refusal. A Bishop's personal, non-hereditary see has its own
income, household troops, focuses, diocesan powers, and events. It is not a generic barony:
the Bishop keeps homage, the Estates, construction, feasts, and liege service, but does not
gain ordinary baron taxes, court, monopolies, title petitions, private wars, or independence.

Catholic Bishops may petition the Pope for appointment as a **Cardinal** once their age,
Learning, religious standing, and Standing with the Pope qualify. Cardinals belong to a named College and vote
in Papal elections whose rules change with the century; an elected player hands secular
land to the lawful heir while governing the Church through the **Papacy** deed. That screen
also shows Papal authority, investiture policy, sanctions, and—if rival claimants divide
Catholic rulers—the durable obediences of a schism.

#### Ruling a church realm

A bishop, an abbess or the Pope who holds land has a **public treasury** that is separate
from the household's money, and the lands pass to the next office holder, never to your
family. In some dated starts you begin as one: Innocent III at Rome in 1204, Konrad of
Hochstaden at Köln in 1241 or Judenta of Hagenbuch, abbess of Zürich, in 1241 (the
1241 starts need the newer world revision). When you die the office fills by its own rules
and you go on as a relative, with a family and property set out before you begin. The
**Ecclesiastical government** deed leads with what you can do:

- **Lands and protector:** send a steward to a county, lease it for a fixed rent, or farm
  it directly. Take a lay protector, a neighboring lord or captain who defends the lands
  for pay or a share of income. A strong protector may start treating the land as their
  own. You can confirm, replace or sue them, or appeal to a superior.
- **Peace, sanctuary and pilgrims:** from the late tenth century a Catholic ruler can
  proclaim a holy peace, which costs whoever breaks it but never makes land safe from
  attack. You can shelter or turn away someone fleeing a lord or feud, and care for
  pilgrims where the see or a monastery or cathedral gives them a place to come to.
- **Trouble at home:** from the later eleventh century the chapter or convent, the town and
  the local families press you for offices, lower dues, a charter or a say. Ignored groups
  withhold money, shut the gates or drive you out for a time. You keep the office in exile
  and can return by a deal, an ally or force.

Rulers you do not play make one such choice a season, and the legal terms of the office
sit behind a collapsed section on the same screen.

#### Early kings

Early kings of the Franks, Goths, Lombards, Anglo-Saxons and Celtic peoples, up to about
the year 1000, can do things later kings cannot. They are choices with a cost, and a king
who ignores them plays as before. The **Your kingdom** deed gathers them:

- **Warband:** sworn warriors who live at court. Win them with feasts, treasure, weapons
  and land. They cost food, fight with your household men, and leave or back a rival
  relative if they go unpaid, are beaten or are insulted. A new king must win them again.
- **Spoils:** choose who gets plunder and tribute, the warriors, your great men or the
  church, or keep it all and anger the warriors. Unless you choose, your custom decides.
- **Travelling court:** once a season move the court to another county you hold. It feeds
  the court instead of paying tax, and you can settle one local matter there. Set a plan
  for the year and it repeats.
- **Dividing the realm:** among the peoples who did it, chiefly the Franks and Burgundians,
  your realm is shared between your children at your death. You see the shares before
  you choose which heir to continue as, and may set them out in advance, let a grown heir
  rule a share early, or name one heir at a price. The other shares become independent
  kingdoms, whose kings can make pacts, guard a nephew, claim a share, or one day reunite
  the realm.

### The feudal ladder

Every county on the map belongs to someone: a count, who answers to a duke, who answers to
a king, who may answer to an emperor (the Land tab shows the whole chain, and the de jure —
"by ancient right" — duchy/kingdom/empire each county belongs to). Once you hold land of your own you play that
game in both directions. As a **vassal** you can petition your liege for land (you will need
Standing with him — 65 or more — and real standing of your own, 400+ prestige, and each grant costs
both), pay homage at
any court along your chain, appeal over a harsh liege's head to a higher lord, swear fealty
to a different sovereign — or raise your own banner and fight for independence (the
⚑ Declare independence deed, once you have 200+ prestige). A sworn baron, count, or duke
also sits in the realm's **estates** (the 🏛 Estates deed): summoned about once a year, the
assembled lords vote on the terms of service — the liege's aid (his cut of your revenue,
10–40%) and scutage (silver in place of banner service). Their houses form visible Crown,
Mercantile, Magnate, and Independent blocs with influence based on rank, land, and office.
Your own redress or scutage motion costs 15 gold, opens a 90-day campaign, and includes one
attempt to lobby an undecided bloc before you call the influence-weighted vote; Governance
and Network show the same leaders, members, interests, and forecast. As a **liege**
you can grant counties to sworn men, squeeze them for extraordinary taxes, revoke the fiefs
of the disloyal, and weather their petitions, feuds, and revolts. Land qualifies you for a
title, but ordinary elevation is a claim you must choose and fund. The per-rank prices are:
Gentry 200 gold/100 prestige; Baron 500/250; Count 800/400; Duke 1,500/600; King
3,000/1,000/300 piety; Emperor 6,000/1,500/600 piety. A jump pays every crossed rung,
and a lost title pays again when reclaimed. The majority of a duchy's counties qualifies
you to claim Duke (a duchy must span at least two counties and always demands at least
two), the majority of a kingdom qualifies King, and majorities in two kingdoms of one
empire qualify Emperor. A King or Emperor must also stand **independent**. Deeds and
Governance show the exact cumulative price before a confirmation event; withdrawing costs
nothing. Exceptional grants, offices, inheritance, and save repair do not charge this
ordinary-claim price. Empty
wastelands — and any colony you settle on them — belong to no de jure title and count toward
nothing, and a duchy of a single county carries no duke's title. The de jure map filters
(`R`, or the 🗺 button) paint every duchy and kingdom on the map and name your strongest
claim; a tapped county's panel lists exactly how many of its counties you hold and how many
the title still demands.

When a ruler takes a new religion, the court changes over many years: clergy first, then
dues, laws, grants and offices. Both faiths can still rise until the last step, and
nothing already held is lost. Lost wars, revolt or a ruler of the old faith can halt or
reverse it. A ruling player may pay to hurry or slow the present step. A landed vassal
chooses from **Rank & Realm → Court change** to follow, stay quiet or resist. Households
below see events of their own, and **Convert faith…** remains the way to change sides.

Land also partitions each county’s one population total into live Culture and Faith
shares. These are separate: migration carries both identities, faith conversion preserves
culture, and cultural assimilation preserves faith. Select a county to see its counts,
percentages, last annual conversion/assimilation/migration, and any gradual project. A
count or higher may direct a project only in a county held personally; its explicit review
names that county and shows policy resistance and consequences before confirmation. The
Self faith-details sheet remains personal, but offers separate links to the ordinary
character conversion picker and to each named Land county.

Once you are a **count or higher**, your directly held counties can also become the
family's seat. Select one in the **Land** tab and choose **🏰 Move capital here…**.
Moving the capital and permanent household home costs 200 prestige, lowers Popular support
by 15, and lowers Standing with every direct vassal by 15. Each ruler may choose only
once, never while travelling or personally serving in a war; the next protagonist
receives a new choice. Land, titles, buildings, and property stay in their counties.
If war tears away the current seat, a surviving directly held county becomes capital
and home automatically without cost or using the ruler's voluntary move.

As an **independent count or higher**, the **🕊 Foreign policy** deed assigns your limited
political attention to neighboring sovereigns. Counts and dukes can direct two courts,
kings three, and emperors four. **Improve** builds Standing with the court each season;
**Provoke** erodes it and can deliberately invite a more likely defensive war. Diplomacy
strengthens either direction. Friendly courts receive envoys more readily and are less
likely to attack. A two-year pact makes peace certain. Independent kings and emperors can
instead offer one adjacent sovereign an alliance at Standing 60+ for 25 gold, or gain one
through a royal marriage. Allies cannot attack each other; when one is attacked, the other
contributes an abstract defensive levy without joining the war. Alliances end when either
ruler changes. A war suspends that court’s direction until peace, and succession clears
the late ruler’s personal Standing and diplomatic network.

### War

From **baron** upward the *Deeds* tab always shows **⚔ Declare war**, with the exact lock
reason when no neighboring hostile realm can be reached. New county conquests prefer
either a bordering **de jure** right through a duchy, kingdom, or empire you actually
hold, or your single fabricated claim. Counts and higher fabricate one claim through a
targeted plot; it survives
succession and defeat, follows the county when ownership changes, and is consumed only when
that county is captured. Pacts and alliances remain absolute declaration blocks.

Where neither recognized right applies, the picker names the alternative plainly as a
**War of Aggression** and shows its target, siege objective, and political costs before
opening a required confirmation. It costs prestige and Popular support, lowers Standing
with direct vassals and foreign sovereigns, and becomes harsher when the current ruler
has declared other recent aggressive wars. It grants none of the normal automatic
offensive-war prestige. Victory burdens the county for six years with **Conquered Without
Right**, reducing tax and levy while worsening Popular support and unrest; repeated aggression
also makes poorly disposed vassals more likely to break away.

A displaced king or emperor whose intact crowned realm was handed to a usurper keeps one
narrow restoration right. It reaches the usurper’s current capital without adjacency and,
on victory, restores the whole realm and its vassals. Ordinary conquest and realm destruction
create no such right.

Your host musters the moment war begins — tap it on the map, then tap a
province to march it (the ⚙ automation can also command it, defensively or
offensively). Water links use local boats at low throughput. If the host is larger
than the available transport, it waits through repeated crossing cycles before the
whole host arrives; national seafaring and naval-organization technologies raise
transport capacity and crossing speed. You do not raise a separate fleet.
**Land is taken only by siege:** keep your host standing on the prize
and press the siege at each season's war council. An unfortified county takes three
steps. A fort adds one to four steps, pins hostile hosts that enter its county, requires
three times its garrison in uncontested besiegers, and inflicts predictable casualties
each active season; another road may bypass it. Field victories never hand over land by themselves; enough of
them make the enemy sue for peace, and then the choice is yours — take the tribute,
or press on for the walls. Defense cuts the same way against you: keep the enemy's
host out of your lands, because only a completed breach can take a fortified border
county. Fortified works extend the normal eight-season exhaustion limit by their tier.
Wars bleed gold and men throughout.

Holy wars are separate global campaigns with many sovereign hosts on two camps.
Catholic Crusades may be called from late 1095 when Jerusalem is outside Christian rule;
Sunni Jihads may be called from 1105 when Jerusalem, Baghdad, Mecca, or Medina is outside
Muslim rule. An active Pope or Caliph makes the call, then banners gather for 180 days.
Adult freeholders and higher ranks may answer from the Deeds tab. Sovereigns command their
own host; vassals and unlanded volunteers serve through campaign events. Attackers must
occupy every lost holy objective, at least half the frozen target counties, and 60% of
their development within eight years. Battles, occupations, and seasons of service build
dynasty-persistent contribution.

When you answer an attacking call, you promise four, eight, or twelve seasons and name
what you seek: the target crown, sacred custody, an exact objective duchy or county, or
honor. A duchy or county may be promised to a living adult close relative. Service already
given survives succession; the heir may renew it or decline without penalty. Leaving
before the term is fulfilled costs 200 piety and 100 prestige and records a broken vow.
After the promised term, withdrawal costs the ordinary 100 piety and 50 prestige. Staying
enrolled until an earlier campaign resolution also fulfills the vow.

An attacker victory pauses at a non-dismissable settlement council before any occupied
land changes hands. The council weighs contribution alongside the vow, occupation,
existing rights, local culture and faith, and religious standing. You may accept the
leading claim, press your own, endorse a rival, offer vassalage or 50 gold in close cases,
or spend one of two standing points to object. A player religious head may bless one
non-player claim. Local same-faith lords can be confirmed intact when their whole realm
fits inside the award; otherwise a local cadet represents their claim without taking
uncaptured land. A personal land award still ends with an accept-or-decline choice.
Sacred custody pays 2 piety each season while your realm or one of its vassals holds it
and the same sovereign bloc controls at least one named site.

### Starts

Every browser profile begins with Serf as its only character start. Reaching Freeholder
in play permanently unlocks Free Farmer, Craftsman's Apprentice, Novice Monk, and
Man-at-Arms; reaching Gentry unlocks Hedge Knight; reaching Baron unlocks Petty Baron.
Locked beginnings stay visible and name the achievement they require. Observe remains
available without an unlock because it creates no character. These seven scenarios can
begin anywhere on a map spanning Europe, the Middle East, and North Africa. Before choosing
a scenario, choose the authored Spring 867 or Spring 1066 world. The latter begins after
Harold Godwinson's coronation and before the Norwegian and Norman invasions; those invasion
chains are not yet scripted.

For many peoples the Serf start names their own bound rank. Bound beginnings are also
offered in 493, 568 and 634. In 867,
1066, 1096, 1204 and 1241 you can also begin as a young man bought for a Muslim ruler's
guard, alone and far from home, and rise as a soldier.

**Starting quickly:** New Game offers six portrait cards with complete Serf lives: Christian,
pagan, and Muslim choices in both 867 and 1066. Pick one to go straight to the story introduction,
or use **Choose a Starting Date** below them to choose every detail yourself.

**Sharing a start (seeds):** New Game opens this starting-date screen with a fresh seed.
Choose **Use a Seed or Start Code** there to paste a friend's full code and begin
with their exact bookmark, world,
scenario, province, character, family preset, birthplace settlement, and—where a
county has more than one—the chosen culture-and-faith community. Six-part principal
starts keep their compact spelling; optional preset, settlement, and community fields
extend the code to as many as nine parts. The character screen comes pre-filled, so
you can check the details before committing. A shared code cannot bypass a locked
starting station. Old five-part codes still select 867. A
bare word or code preserves the
random world seed but lets you choose the bookmark and other details. Your own start
code waits in the ☰ menu once your story begins —
tap it to copy and share. Codes reproduce exactly only on the same game version and mod
set.

### Stories and goals

Many starts after 867 come with stories. A world story belongs to the date and runs whether
or not you take part: a court on the move, a returning claimant, a campaign. A player story
is your own part in it. Each story shows one card in Deeds with its title and current stage,
in the section that owns its kind of decision; stories that ask nothing of you now gather
under **Affairs of the world**. A card opens the story's sheet, and each choice opens a
review with its terms. If the facts change before you confirm, the review says so and
nothing is spent.

- **Household stories** (📖) follow a commoner household's work, private accounts and home
  life. The great events of the date stay in the background.
- **Opening goals** (🎯) give some starts a few optional goals for their first years, such as
  earning money through work or keeping a reserve. They pay no reward, belong to the opening
  character and can be set aside.
- **Ruler agendas** (👑) give ruler starts a short program of court reviews. Each review
  offers a priority choice that costs nothing and states your stance; orders, payments and
  wars still go through Rank & Realm, Land and the map.

The line above Play shows your current goal: the next First steps step, then an open
opening goal, then the agenda's current step, then your next rank. Tap it to go where that
goal is advanced. Every story sheet has a Guide button that explains its kind of story.

## Modding

The entire world — map, provinces, realms, events, cultures, traits, balance — is plain data in
`data/*.js`, using **real longitude/latitude coordinates** (province shapes are generated
automatically from seed points, so adding a province is three lines of text). Import
third-party JSON mods from the **Mods** menu at runtime without touching any files; bundled
`.js` conversions dropped into `mods/` get an Enable/Disable toggle there too.
See **[MODDING.md](MODDING.md)** for the full reference.

## Credits & license

All art is procedural (canvas-drawn map, generated heraldry) or standard system emoji/fonts —
no external assets are used, so the game folder is fully self-contained.
Written in dependency-free vanilla JavaScript.

Settlement names and locations in `data/settlements_real.js` are derived from the
[GeoNames](https://www.geonames.org/) geographical database (CC BY 4.0), with optional
top-up data from OpenStreetMap (© OpenStreetMap contributors, ODbL). Ancient places in
`data/settlements_ancient.js`, and many 476 county names in `data/county_names_476.js`,
are selected and adapted from
[Pleiades](https://pleiades.stoa.org/), a gazetteer of ancient places
([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/));
the curated historical layer in `data/settlements.js` is original work.

Source available under the [PolyForm Noncommercial License 1.0.0](../LICENSE) — free to
play, mod, and share noncommercially.


### Local commons uprisings

As a count or higher ruler, refusing a commons demand at low Popular support can bring
a final petition involving up to three directly held counties, listed together. Grant the demanded concession, or take
90 days to resolve it or recover Popular support above -10. Privileges & collective
demands shows the remaining time and lets you grant the concession later.

If the warning expires unresolved, each participating county loses 25-100% of tax and levy output for
up to 180 days. The penalty follows current Popular support: 25% at -20,
62.5% at -60, and 100% at -100. Improving support eases the disruption.
Other county bonuses cannot offset a complete shutdown. You may concede, pay 20 gold to negotiate through Diplomacy, pay 20 gold
for a 65% suppression attempt, or endure the disruption. Failed attempts keep the
original expiry. Suppression costs 8 Popular support on success or 12 on failure.
Only one local uprising can be active, followed by a three-year cooldown. It does not
create a war or take the county away.

A single response covers every listed county. Concessions apply separately to each,
while money, prestige, and stored Popular support changes apply once. If a county
leaves your control or receives its concession separately, the remaining counties
keep their own deadlines. Every 30 consecutive days with Popular support at -20 or
lower, active resistance can threaten one neighboring eligible county. Spread includes
vassal counties under your authority, but cannot cross into another realm or a sibling
vassal's territory. Each new county gets its own 90-day warning after you answer its
petition, then up to 180 days of disruption. Support above -10 clears pending warnings;
active disruptions run their course. Settled or expired counties cannot rejoin the same
incident. Connected counties throughout your realm can eventually participate, provided
unrest remains active and support stays low. Disconnected lands cannot be reached.


Local rulers can also negotiate a settlement for their own affected directly held
counties. In Privileges & collective demands, **Negotiate in my counties** costs 20
gold and uses Diplomacy. Success grants the demanded privilege only there; failure
keeps existing deadlines. Each ruler gets one local attempt per incident. These talks
leave stored Popular support and prestige unchanged (the privilege retains its county effects), and the wider revolt continues
in other holders' counties. AI vassals attempt local talks after 30 days of involvement,
using their own ruler's Diplomacy and granting their own concessions. They do not spend
your treasury. The existing wider settlement and suppression options still work.

Mobile coalitions

The Spring 476 bookmark includes a mobile coalition camped near Cherson, and the Pontic Household start places a free local household beside it. Open Mobile coalition in Deeds to review its people, member voices, court, host, supplies and outside agreements. Local service can pay your household. Joining moves actual local people into a following only when its access terms permit recruitment. A leader needs member assent for outside commitments, campaigns and settlement. Seasonal use grants no county. The field host can march while the civilian court remains at camp; reunite them before moving the following. A defeated host can recover from survivors without creating new people or supplies.
