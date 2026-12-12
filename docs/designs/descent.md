# Descent — the way down

## County challenges and settlement restoration

Losing a county challenge uses ordinary campaign defeat/capture/peace; it does
not automatically erase the family, its barony or unrelated property. Unclaimed
county usurpation leaves a restoration claim for the displaced ruler and dynasty.
Later superior recognition does not extinguish it. A claimant who holds a barony
in that county can use the claim in a county challenge; superior opposition still
applies. Normal realm inheritance and settlement succession are retained.

A count can explicitly revoke a delegated barony from its settlement review.
The saved hereditary record becomes a restoration right; private property and
buildings remain. Revocation costs up to 40 Standing with the holder and records
political mistreatment. It does not pretend to be ordinary county conquest.
An unassigned settlement can be restored to the living dispossessed holder or
eligible heir, preserving founder, dynasty and charter obligations. A later
third-party grant must be revoked separately before restoration; restoration
never silently dispossesses another baron.

## Judicial punishment and custody

Ruler justice uses actual imprisonment before any sentence, including execution,
forfeiture, and exile. It shares ordinary death, succession, and land-loss paths.
Failed arrests of landed subjects can start ordinary independence resistance;
there is no second civil-war simulator. Imprisonment expires or permits seasonal
escape, and judicial prisoners pass to a lawful successor. War peace and old
ransom offers cannot clear judicial custody. See [justice](justice.md) for player
responses and unjust-punishment costs.

The ladder goes both ways. Alongside every promotion path the game carries
descent mechanics, each grounded in a real medieval process and each driven
by a **player decision or a sustained pattern of neglect** — never a bare
dice roll. The shared template is the `df_*` downfall chain: flag-staged
escalation, a paid or skill escape at every stage, and the fall arriving
**one rung at a time** where the ladder allows it. `FB.setPlayerTier` is
fully bidirectional and revalidates career, travel, focus, and monopolies on
the way down, exactly as on the way up. `state.peakTier` is never lowered,
restoration rights and re-promotion keep working: a fall is a chapter, not
an ending. Returning through an ordinary rank claim pays that rung's full recognition
cost again; the old title is remembered, but investiture is not permanently prepaid.
All knobs live in `FBDATA.balance`; all ruinous custom handlers
carry deep-negative entries in `CUSTOM_FX_SCORE` (`js/ui_modals.js`) so
automation endures, pays, or resists — it never sells the family down.
The extraordinary captive-raid chain is the deliberate exception to the
one-rung pacing: only repeated failed escape choices reach its final scene,
where bondage is the certain survival option and death is disclosed before a
last voluntary gamble.

## The hollow crown (tiers 5–7): the title lapse

Ransom, submission tribute, bought peace and attainder fines credit the named enemy
or liege through the treasury transfer boundary. Existing affordability checks and
compulsory shortfalls are preserved; releasing the prisoner or ending the war owns
the once-only payment boundary.

A dignity above count rests on substance: the duke's duchy majority, the
king's kingdom majority **and his independence**, the emperor's two kingdoms
— the exact rules `FB.checkTierPromotions` promotes by. The same function
now checks the other direction with hysteresis: below the requirement it
stamps `player.titleLapse {tier, since}`; after `titleLapseWarnDays` (180)
it queues the `hc_hollow_crown` warning event once (`warned`); after
`titleLapseDemoteDays` (540) the style falls **one** rung
(`titleLapsePrestigeCost` 40, news `news.world.title_lapsed`, realm restyled
by `FB.foundPlayerRealm`). Meeting the requirement again at any point clears
the stamp. The warning's escapes — a paid show of force or a risky progress
(`hc_defy`) — restart the window. Because kingship and empire require
independence, a crowned head who swears fealty (or kneels in war, below)
lapses to duke within the window.

On demotion, vassal realms whose rank is no longer below the player's new
rank (`tier−3`) cannot kneel to a peer: they reattach to the player's own
liege, or go independent with a notice (`news.world.vassal_loosed`) when the
player bows to no one. Below tier 5 there is no lapse: a count's rank *is*
his county, and losing that has its own paths (war, attainder, downfall).

A rank a known person holds without land (`player.landlessRank`, read by
`FB.station.personalRank`; see `docs/designs/realms.md`, *A rank held without
land*) never lapses. The hollow crown reads only the landed rank, so a khan
or prince who rules nothing keeps the style however long the campaign runs,
and no warning event is queued for it. The rank is kept for life, also after
the person loses the following. At succession an heir who takes over the
following the record names has the rank again; any other heir is landless
gentry, and a rank without a following ends with its holder.

AI crowns get the complementary rule: not a timed lapse, but **recognition**
— an AI king keeps the royal style while he holds any county in his de jure
kingdom (rival kings may coexist), and the world restyles his house at its
true dignity the moment he holds none (`FB.checkCrownRecognition`; see
`docs/designs/realms.md` — *Crown recognition*).

## The loser's homage (war, tiers 4–7): submission

A defender whose enemy outranks him and outweighs him
(`FB.realmStrength` ≥ `submissionStrengthRatio` 1.5×) and whose war is all
but lost (enemy siege clock at 2, or one defeat from breaking) is offered
`war_submission_offer`, once per war (`FB.maybeOfferSubmission`, called from
the seasonal war tick and `FB.warOutcome`). **Bend the knee**
(`war_submit`): the war ends, every acre stays in hand, and the victor
becomes the liege — the historical homage of beaten kings. **Buy the peace**
(`war_submission_tribute`, priced `submissionTributePerRank` × enemy rank).
**Fight on**: the war continues under the standing rules. The offer dies
with its war (`contextValidator: war_submission_valid`).

## Felony & attainder (vassals, tiers 3–5)

Defying the liege leaves a mark: ignoring the banner call
(`liege_summons`) or flatly refusing the estates' aid demand
(`parliament_aid_hike`) sets `felony_mark`. While Standing with the liege
runs at or below `attainderStandingGate` (−30) the mark is prosecuted
(`attainder_risk`): the two-stage `attainder_summons` → `attainder_sentence`
chain. Mercy costs `attainderFineByTier` (`attainder_pay` — clears the mark,
repairs Standing); the customs can be pled (skill chance); defiance advances
to the sentence. At the sentence: **yield** (`attainder_yield`) and the
fiefs escheat to the liege through `FB.loseAllLand`'s existing vassal branch
— a baron simply loses his place — or **resist** (`attainder_resist`), which
raises the player's banner in a defensive independence war against the old
sovereign. A truce between the player and the liege's crown suspends the
prosecution: `attainder_risk` is false and `attainder_resist` raises no war
while it lasts, leaving the marks in place. The marks live in `player.flags`,
so succession buries a pending attainder exactly like a `df_*` slide.

## Capture & ransom (war, tiers 3+)

A beaten leader of tier 3 or more may be taken in the rout
(`FB.maybeCapturePlayer`, called from `FB.fns.war_loss`): base odds
`captureChanceBase` (0.35), softened by Martial and Intrigue (great captains
slip the noose). Capture sets the long-dormant `in_prison` flag — which
already blocks travel, retirement, and trade ventures — and queues
`prison_ransom`. The captor's price is `ransomByTier`; the options are to
**pay** (`prison_pay`), to **sign over a border county** (`prison_cede_land`
— and the last county casts the family down to landless gentry through the
same tail as `FB.warLoseProvince`), or to **rot a while**. A prisoner leads
from a cell: the seasonal war tick queues no war council while the flag
stands — the war drifts without orders — while health bleeds (never below
1), crown authority decays, and each season offers a release chance
(`ransomSeasonReleaseChance` 0.2, plus Intrigue). Peace opens the cell too:
`FB.endPlayerWar` frees the prisoner with a notice. Commoners are robbed,
not ransomed — the mechanic stays tier ≥3, as it was in the chronicles.
These are the terms of the default captivity profile; the captor court's law
may set others ([Captivity profiles](#captivity-profiles)).

## Distraint & debt bondage (commoners, tiers 0–2)

The old road into serfdom runs through debt. A loan in `default` status
shows its remaining grace in Coin & Credit and may still be settled there in
full. Once it is older than `distraintGraceDays` (90), the creditor may open
the writ (`finance_in_default`):
`distraint_writ` offers to **pay** (`distraint_settle`), to **yield goods**
(`distraint_yield_one` — one asset quietly against the balance), or to
**stall**, which serves the writ (`distraint_seizure`). The bailiffs
(`distraint_seize`) take holdings at their cost value, then any
[family herds](holdings.md#family-herds), then land plots at
`FB.landPlotCost`, cheapest first, until the book-debt is covered — items
are never distrained, matching `loseAllLand`'s rule that personal treasures
stay sacred. The writ scene defines distraint in plain language and lists the
live debt, holdings, plots, and station consequence before the player chooses.

If nothing remains to take and the debt still stands, one station-specific
last claim follows. **The Manor Forfeit** (`manor_forfeit`) clears a gentry
house's debt, removes its manor (`p.manor` nulled), and casts it down to
freeholder. **Bound to the Land** (`bondage_sentence`) clears a freeholder's
debt and makes the family serfs. **Labor for the Debt**
(`debt_labor_sentence`) clears a serf's debt through extraordinary demesne
labor and a prestige cost without inventing another status beneath serf.
Each scene also permits **flight** (`bondage_flee`), which preserves the
current tier but carries the debt and default to a new parish. Submission in
all three scenes resolves through `bondage_submit`. `gentryGeneration`
survives the fall: the house stays *established*, so the climb back is
shorter than the first.

## Raid capture & forced settlement (non-rulers, tiers 0–2)

The rare `historic_raid` chain models people as plunder rather than treating
commoner capture like a noble's ransom interlude. Its pure context selector
freezes a culture/faith-based raider profile and captor county, while two
successive scenes give the player clean or property-sacrificing escapes. Only
a failed pursuit reaches the captive column. Submission there invokes
`raid_enslave`: loose coin and immovable household property are stripped, the
whole playable household is moved to the recorded captor county, and any
gentry or freeholder station falls directly to tier 0. Culture, faith, family,
portable armory items, and the house's remembered peak remain intact, leaving
a severe new beginning rather than a disguised game over. The alternative is
an explicitly lethal final escape attempt; its success still pays
`raid_plunder`, and its failure records raid death provenance. Plunder can take
animals from [family herds](holdings.md#family-herds), and captivity takes them all.

A captive who fits a rise path's `captives` rule has a third choice: to be sold into
that path. The bundled case is the [slave soldier](realms.md#slave-soldiers): a man of
16 to 24 who is not a Muslim, taken by northern, Saxon, steppe or Rus raiders, from 833,
with no spouse or living children. He loses his property, moves to the capital of the
nearest Muslim ruler of duchy rank or higher and serves in the barracks. Relatives who
live with him follow the ordinary capture rule, and the choice says so. The events
define `captive_sale_open` and `captive_sold`. Nothing lets the player buy or sell
people.

## Devastation & the protection bargain (war, commoners, tiers 0–2)

A hostile host standing in a commoner's **home province** — checked through
`FB.armiesHostile` against the home county's sovereign
(`FB.hostileHostAtHome`) — burns the season's peace at
`devastationChance` (0.4) per season (`FB.devastationSeason`, called from
the seasonal tick). `devastation_raiders`: pay to cart the goods into the
woods, or trust to luck and risk a holding (`devastation_lose_holding`).
Two burnings (`home_burned` → `home_burned2`, fading one step per safe
season) bring the local lord's offer (`devastation_protection`), freeholders
only: **commend the family** (`devastation_commend`) — tier 1→0, safety for
freedom, and `lord_protection` suppresses further burnings — or stay free
and exposed. The chevauchée and the commendation wave, as one mechanic.

## The descent ladder

| From → To | Paths |
|---|---|
| 7→6, 6→5 | Hollow crown (majority or independence lost), submission, fealty while crowned |
| 5→4 | Hollow crown (duchy majority lost) |
| 4→2 | Attainder yield, defensive war, ransom cession of the last county, `df_*` |
| 3→2 | Attainder yield, bishop release (existing) |
| 2→1 | Debt bondage (manor lost) |
| 2→0 | Capture and forced settlement after a slave raid |
| 1→0 | Debt bondage, the protection bargain, capture and forced settlement |
| any→2 | `df_*` catastrophes (existing), `FB.loseAllLand` (existing) |
| 3→2, 3→1, 2→1 at succession | A [rise path's heir rule](characters.md#succession-and-inheritance): too few followers stay (one rank), or the rank was personal (to free commoner) |

The mechanics interlock into organic spirals rather than isolated checks:
capture → ransom → debt → distraint; devastation → poverty → debt →
bondage; defiance → felony → forfeiture; over-extension → lost provinces →
hollow crown. Succession wipes the flag-borne slides (`player.flags`) but
not `titleLapse`, which belongs to the house's substance, not the person.

Related: [realms.md](realms.md) (tiers and the hierarchy),
[war.md](war.md) (the war systems), [finance.md](finance.md) (loans and
defaults), [holdings.md](holdings.md) (commoner property),
[events.md](events.md) (the chain template).

Final downfall aftermaths briefly distinguish retaining rule, fleeing after defeat, and surviving an attack while losing the seat; exact land and station losses remain in the outcome chips.

## Revolts and descent as data

The falls above and capture and ransom are being moved into typed tables beside
the revolt tables of [war.md](war.md#revolts-and-descent-as-data), which also
gives the shared rules (load order, compiled indexes, saved ids, protected
default ids). `data/descent_paths.js` (`FBDATA.descentPaths`) loads empty and
nothing reads it yet: every descent step still behaves as described above.
`data/captivity_profiles.js` (`FBDATA.captivityProfiles`) holds the default
captivity profile, read by the capture and ransom rules. Their labelled regions
are js/wars.js (the descent steps and captivity of js/world.js, reached through
the exported functions named below) and js/economy.js (distraint). Descent
stays player-only, but no record assumes the player.

### Descent paths

`FBDATA.descentPaths` is keyed by permanent path id; each row serves one step.
A record:

- `step`: `lapse`, `submission`, `attainder`, `distraint`, `devastation` or
  `land_loss`.
- `match`: `governments` (form ids), `legalTraditions`, `cultures` and `eras`;
  a default row has none.
- `trigger`: the step's entry condition (for example the strength ratio and
  siege or defeat state of a submission, or the Standing gate of attainder).
- `ladder`: the fall, `{rankDown:n}`, `{station:id}` or `{risePathStep:id}`.
- `events`: event ids by moment.
- `consequences`: `prestigeMultiplier`, `seizureOrder` (for example holdings,
  herds, plots) and `flags` set or cleared.
- `alternative`: null, or another fall in place of the feudal one:
  `clientage` or `tribute` instead of homage, `tax_farm_forfeiture`,
  `colonate_bondage` or `exile` to another court.

The default rows reproduce today: `default_lapse` (one rung after
`titleLapseDemoteDays`), `default_submission` (`war_submission_offer` once the
enemy is `submissionStrengthRatio` times stronger and its siege clock reaches 2
or the defender is one defeat from breaking), `default_attainder`
(`felony_mark`, `attainderStandingGate`, `attainder_summons` and
`attainder_sentence`), `default_distraint` (holdings, family herds, then land
plots, cheapest first; the last claim `manor_forfeit`, `bondage_sentence` or
`debt_labor_sentence` by station), `default_devastation` (`devastationChance`,
`home_burned`, `home_burned2` and `lord_protection`) and `default_land_loss`
(`FB.loseAllLand`: tier 2, prestige times 0.4, or 0.6 after flight, and the
`df_*` slide cleared).

`FB.descentPathFor(state, step, charId)` returns the most specific row of that
step matching the character's government form, legal tradition, culture and
era, or the step's default row. The descent code of js/world.js
(`FB.checkTierPromotions` for the lapse, `FB.maybeOfferSubmission`, the
`attainder_*` handlers, `FB.devastationSeason`, `FB.loseAllLand`) and
`FB.fns.distraint_seize` in js/economy.js read it.

### Captivity profiles

`FBDATA.captivityProfiles` is keyed by legal tradition id, with the global
default under `default`. A row keyed by any other id is a culture default and
lists its `cultures`. A record:

- `cultures`: optional culture ids for which the profile is the culture default.
- `capture`: `base` and `encircled` odds.
- `escape`: `cap`, `divisor` and `floor` of the (Martial + Intrigue) escape.
- `ransomByTier`: the captor's price by the prisoner's tier; a missing or zero
  price is 30.
- `release`: `seasonChance`, `intrigueDivisor` and `cap` of the seasonal release.
- `health` (`chance`, `loss`, `floor`) and `authorityLoss`, each season.
- `hostageAge`: the youngest age a child may be given as a hostage.
- `settlement`: ransom forms offered, from `coin`, `land` and `hostages`.
- `treatments`: `{id, event, chance, raidProfile?}` rows (`custody`, `cloister`,
  `mutilation` where a tradition practised it, or `sale` through the existing
  captive sale).
- `events`: event ids by moment, `ransom` (at capture) and optionally `release`
  (after a seasonal escape).

A row's omitted fields take the default row's; `capture`, `escape`, `release`,
`health` and `events` are merged field by field.

The `default` profile reproduces today: capture `captureChanceBase` (0.35) or
`captureChanceEncircled` (0.6), escape (Martial + Intrigue) / 200 capped at 0.3
with odds never below 0.05, `ransomByTier`, release
`ransomSeasonReleaseChance` (0.2) plus Intrigue / 200 capped at 0.5, a 0.3
chance of losing 1 health (never below 1) and 2 crown authority each season,
ransom paid in coin or a border county, no treatment, and `prison_ransom`. It
leaves the capture odds, the prices and the release chance out, so those stay
the balance keys, read through `FB.balanceFor` for the captor's realm.

`FB.captivityProfileFor(state, captorRealmId, captiveCharId)` returns the row of
the captor court's legal tradition, else the first row whose `cultures` lists
the captor ruler's culture, else `default`, with every field resolved. The
tradition is `FB.justiceTradition` for a ruler who exists as a person. For any
other court it is read from the realm's faith, government and legal identity, so
asking creates nobody and draws no number. A row for the tradition therefore
always wins over a culture default.

js/wars.js replaces `FB.maybeCapturePlayer`, `FB.warCaptivityTick` and the
`prison_*` handlers of js/world.js with rules that read the row. The row is
fixed at capture: `player.captivityProfileId` is saved only when it is not the
default, and a missing or unknown id reads the default row. Without treatments
the draws are the same as before.

After a capture the treatments are tried in order, each by its `chance`, and the
first that succeeds queues its event. A treatment's consequences are the event's
options. The handlers an event may use are:

| Condition | Effect | Result |
| --- | --- | --- |
| `prison_can_pay` | `prison_pay` | Pay the row's price (needs `coin`). |
| `prison_can_cede` | `prison_cede_land` | Sign over a county (needs `land`). |
| `prison_can_hostage` | `prison_give_hostage` | Go free; the youngest living child of `hostageAge` or more stays as an intrigue captive until the captor dies or is succeeded (needs `hostages`). |
| (context only) | `prison_release` | Go free without a ransom. |
| `prison_sale_open` | `prison_sell` | Lose every holding and be taken by the existing captive sale, under the treatment's `raidProfile`. |

A sale treatment is tried only while that sale would take the protagonist.

### Presentation

Captivity is presented by its events. Each settlement or treatment option shows
its consequence before it is taken: the exact ransom, the hostage's name, the
county of a sale, or freedom without payment. An option whose form the row does
not offer is unavailable. There is no separate screen.

The submission trigger is still a literal in js/world.js, and the loss of all
land multipliers and tier are literals in `FB.loseAllLand`; the descent path
contract moves them into its default rows.

## Breaking the sovereign peace

An unlawful vassal campaign costs 20 Standing with the enforcing liege and creates
one demand to stop within 90 days. Compliance ends only that campaign. Refusal
permits an enforcement war: occupying the defiant ruler's seat ends the offending
campaign and costs the offender 50 prestige, without automatic forfeiture. When
the underlying campaign ends, enforcement loses its cause. This capability has
technology impact none. Captivity now carries `player.captiveWarId`; unrelated
peace cannot release that campaign's prisoner. Older saves bind captivity to their
existing player campaign without consuming randomness. Health, authority, and
escape checks run once per season, regardless of the number of concurrent wars.
See [war.md](war.md).

## County support and revolt spread

Commons demands select the least supportive directly held county. Refusal starts
one local warning, rather than inventing warnings in other held counties. Each
county uses its own support for warning recovery and tax/levy resistance. Active
resistance keeps its existing expiry, but spreads only from a county at or below
-20 support to an adjacent realm county also at or below -20. Every newly joined
county retains its separate petition, warning, and expiry. Healthy neighbors
interrupt spread without erasing unrest elsewhere.


## Armed county revolts and scaled settlements

A victorious connected revolt component may be accepted by an attached world's generic foundRevolt story hook, which establishes a data-declared historical court on the actually won component. The hook runs after the existing complete-occupation and surviving-host checks; it does not start a revolt or change siege, muster, support or response rules. Components with no eligible foundation retain their ordinary generated independent realm. Expired, failed or divergent foundation stories leave ordinary revolt outcomes intact. The independent political foundation capability is reviewed as conditional_polity_foundation with technology mode none.

At -50 support or worse after the 90-day warning, a county musters half its
potential population levy; the fraction rises linearly to the whole potential
levy at -100. Potential levy excludes support and occupation penalties so
complete refusal cannot make the rebel muster zero. Buildings supplying levies
are included. Each county raises once per uprising, with no passive replacements.

AI counties discover grievances at -20 monthly and receive the same warning.
Each holder attempts local talks after 30 days; failed talks leave the warning
running. At severe support, the warning becomes an armed rebellion. AI rulers
can also attempt a costly response to an armed uprising. No player event choices
or player funds are consumed for an unrelated AI realm. Player-subject revolts
appear in the player's existing grievance sheet. The player's own subtree is a
response jurisdiction even when the player serves a higher sovereign; other AI
counties group by sovereign. Sovereigns and direct holders muster to defend.

Unarmed resistance still has its ordinary expiry. Armed revolts persist until
settlement, military defeat, or independence. Hosts share a faction within their
uprising, merge when stationary together, and are hostile to all other factions.
They ignore supply drain and receive no passive reinforcement. The shared fort
siege checks and garrison casualties apply on 30-day pulses. Rebel home counties
are the first targets; an occupied county opens adjacent negative-support
counties in the same jurisdiction as additional targets. Those counties join the
territorial uprising, but cannot raise their own host until a 90-day warning has
elapsed and support is at most -50. Occupied counties contribute no tax or levy.
Other armies can recover occupations using the same siege checks.

When every joined county is occupied, each connected component becomes an
independent realm under a newly generated ruler: one county is a count, multiple
counties a duke. Existing transfer helpers handle titles, lost player land,
capitals, and technology inheritance. When the last rebel host is destroyed,
occupation ends and affected counties receive a two-year revolt cooldown.
Support does not change from military defeat; unjust-war debt remains.

Response severity is summed over affected counties: 1 unit at -20, 3 at -60,
5 at -100, continuing above 5 for deeper resentment. Concessions cost 180 gold
per unit, talks 120, and suppression 150, plus 20% of current gold and 10% of
current positive prestige once per response. Costs remain spent on failure.
Talks use Diplomacy with a five-percentage-point penalty per average severity
unit above one. Suppression starts at 65% with the same severity penalty; both
have a 10% floor. Successful suppression lowers each county's support by 20;
failure lowers it by 30. A battlefield victory has no such additional penalty.

Settlements preserve the demanded privilege and impose five years of -25% tax,
-25% levy, and +10 support in every affected county. They do not erase unjust-war
debt. Partial local talks cannot dissolve a merged armed uprising; military peace
must cover its complete roster. AI fiscal responses, since AI has no treasury,
apply -35% county tax and -15% levy for one severity-year per county (1.5 for a
concession), capped at ten years, in addition to settlement concessions.

Technology impact: `local_commons_uprisings` remains **none**. Armed resistance,
AI participation, and political independence are baseline consequences of rule;
research does not prevent warning, revolt, or settlement. Existing privileges
retain their approved terms. `local_commons_settlements` remains ungated.

County modifier queries repair only their requested list; full-store repair stays
at load and modifier-tick boundaries. Expiry and annual unjust-war recovery remain
live reads. Boolean privilege eligibility scans active records directly without
building or sorting the display summary, so expiration and revocation take effect
immediately during revolt discovery.

## Fiscal pressure and popular resistance

Sustained insolvency feeds the existing county support and noble Standing readers.
It introduces no automatic demotion or independent revolt simulator. Only directly
held counties take the fiscal support contribution; subject populations do not
inherit it merely because their sovereign owes money. Extra taxation during a
crisis adds `fiscal_extraction` (-10 support, 360 days, refresh without stacking)
to the taxed vassals' directly held counties.

Existing petitions, 90-day warnings, armed revolt, occupation, independence and
rank-loss rules remain responsible for defeat. Financial recovery gradually
removes only its own penalty and never dissolves armed rebellions. Final loss of
landed office during a crisis settles the failed government's shortfall and fiscal
composition, without positive cash or forgiveness of signed household loans.
Technology impact `fiscal_crises` is **none**, a baseline consequence of rule.
