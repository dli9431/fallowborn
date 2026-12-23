/* Fallowborn — boot, scenarios, turn loop, life & death */
window.FB = window.FB || {};

(function () {
  'use strict';

  const G = {};
  FB.game = G;
  FB.state = null;
  G.bootReady = false;
  G.contentReady = false;

  /* version & changelog — numbering and entry rules: docs/VERSIONS.md */
FB.VERSION = '1.194.8';
FB.CHANGELOG = [
  { v: '1.194.8', date: '2026-11-11', changes: [
    'Saves no longer appear missing after a slow start on phones, and the game asks the browser to keep saves when the device runs low on space.'
  ] },
  { v: '1.194.7', date: '2026-10-31', changes: [
    'Fix bookmark loading when the hidden 634 opening includes a nonterritorial court.'
  ] },
  { v: '1.194.6', date: '2026-10-30', changes: [
    'The complete 634 opening is prepared with ordinary households and remains hidden from new-campaign selection.'
  ] },
  { v: '1.194.5', date: '2026-10-30', changes: [
    'Eastern and southern regional inputs for the 634 opening are prepared; existing beginnings retain their worlds.'
  ] },
  { v: '1.194.4', date: '2026-10-30', changes: [
    'Northern and imperial regional inputs for the 634 opening are prepared; existing beginnings retain their worlds.'
  ] },
  { v: '1.194.3', date: '2026-10-30', changes: [
    'Italian and British regional inputs for the 634 opening are prepared; existing beginnings retain their worlds.'
  ] },
  { v: '1.194.2', date: '2026-10-30', changes: [
    'Western regional inputs for the 634 opening are prepared; existing beginnings retain their worlds.'
  ] },
  { v: '1.194.1', date: '2026-10-30', changes: [
    'Faith definitions for the 634 opening are prepared; existing beginnings retain their faith rules.'
  ] },
  { v: '1.194.0', date: '2026-10-30', changes: [
    '568 offers Justin II and Khosrow I as rulers while retaining the Frankish courts and their families.'
  ] },
  { v: '1.193.0', date: '2026-10-30', changes: [
    '800 offers Charlemagne and Louis as rulers with personal court priorities to review.'
  ] },
  { v: '1.192.1', date: '2026-10-30', changes: [
    'Personally held baronies under other counts can be granted, and family land plots earn more.',
    'Childhood life histories record causes, local council alerts pause time, and intrigue recruitment follows current limits.'
  ] },
  { v: '1.192.0', date: '2026-10-30', changes: [
    '568 offers Sigebert, Chilperic and Guntram as rulers with court priorities to review.'
  ] },
  { v: '1.191.0', date: '2026-10-30', changes: [
    '711 offers Roderic and Tariq as ruler starts with court priorities to review.'
  ] },
  { v: '1.190.0', date: '2026-10-30', changes: [
    'Player rulers can manage dynastic settlements using their living family, succession and regional authority.'
  ] },
  { v: '1.189.14', date: '2026-10-30', changes: [
    'Personally held baronies under other counts can be granted from Grant Land, settlement sheets and character sheets.'
  ] },
  { v: '1.189.12', date: '2026-10-30', changes: [
    'Family land plots earn more seasonal gold, with larger holdings benefiting from consolidation.'
  ] },
  { v: '1.189.11', date: '2026-10-30', changes: [
    'Childhood deaths now record a historical cause in the Chronicle and family life history.'
  ] },
  { v: '1.189.10', date: '2026-10-30', changes: [
    'Ready deed alerts pause time when a local council motion can be brought again.'
  ] },
  { v: '1.189.9', date: '2026-10-30', changes: [
    'Intrigue accomplice offers exclude reigning rulers and require personal hostility to recruit close family for assassination.'
  ] },
  { v: '1.189.8', date: '2026-10-16', changes: [
    'Preparation for side-by-side test builds. Your saves, settings and mods are unchanged.'
  ] },
  { v: '1.189.7', date: '2026-10-09', changes: [
    'Player-family rulers no longer gain invented children on accession. Court family portraits show existing spouses and their recorded parent relationships.'
  ] },
  { v: '1.189.6', date: '2026-10-07', changes: [
    'Resident family dependents keep their education and work controls after succession. Older saves recover the inherited household on load.'
  ] },
  { v: '1.189.5', date: '2026-10-06', changes: [
    'Enterprise purchase Details buttons stay clear of scroll edges and the modal footer.'
  ] },
  { v: '1.189.4', date: '2026-10-05', changes: [
    'Rulers can buy freehold plots, and Buy a plot of land opens even when funds are short.',
    'Service and career reviews show experience and literacy progress. Household referrals explain their neutral outcome.',
    'Network shows unpaid family officers and their contributions.',
    'Games use renamed settlement names, and hosting forms keep labels above responsive fields.'
  ] },
  { v: '1.189.3', date: '2026-10-04', changes: [
    'Households can move to an existing realm capital when their home is elsewhere. Land distinguishes the capital from the household home.',
    'Royal character sheets retain court family links and return navigation, and relationship labels identify whose consort or relative is shown.',
    'Go into town lets you return to the settlement list before choosing an activity and spending the day.',
    'Ongoing commitments shows national research only for independent rulers who control it.'
  ] },
  { v: '1.189.2', date: '2026-10-04', changes: [
    'Household office reviews explain unmet requirements and how to replace current holders. Ready recurring deeds can bring you to Deeds, highlight their button and pause time.'
  ] },
  { v: '1.189.1', date: '2026-10-04', changes: [
    'Sibling heirs keep their family relationships after succession. Minor rulers no longer gain invented children, and affected generated heirs are repaired on load.'
  ] },
  { v: '1.189.0', date: '2026-10-04', changes: [
    'Automation can repeat selected recurring deeds, and Settings can highlight and scroll to deeds when they become ready.',
    'Technology uses symbols supported by older system fonts. Renaming your house leaves unrelated families with the same name unchanged.'
  ] },
  { v: '1.188.5', date: '2026-10-04', changes: [
    'Freeholders and Gentry can now read Technology from Deeds. Adopted foundlings inherit their adopter’s status, and saved foundlings with missing status are repaired on load.'
  ] },
  { v: '1.188.4', date: '2026-10-03', changes: [
    'Friend events now respect the friend’s station and keep pending choices tied to the original person.',
    'Fort upgrade actions stay visible, target the selected settlement, and preserve the settlement view when returning.'
  ] },
  { v: '1.188.3', date: '2026-10-02', changes: [
    'Ruined settlement buildings and forts can now be repaired from their settlement sheets. Serfs need stronger relationships to befriend rulers, and local rulers no longer appear as defendants in Standing Surety.'
  ] },
  { v: '1.188.2', date: '2026-10-01', changes: [
    'Rebellion peace now settles rebellion charges, and truces prevent renewed arrests or breakaways. Uncontested player uprisings keep their independence, and AI resistance wars can reach peace.'
  ] },
  { v: '1.188.1', date: '2026-09-29', changes: [
    'Games sheets now stay current after entering, travelling or funding, and show injury risk, portraits and blockers up front. The Events map button shows when it is active.'
  ] },
  { v: '1.188.0', date: '2026-09-29', changes: [
    'Host scheduled regional games or travel the circuit to compete, perform, trade, and work. Find gatherings in the Events calendar and map overlay; war interrupts bookings and sends travellers home.'
  ] },
  { v: '1.187.0', date: '2026-09-28', changes: [
    'Catholic women can govern endowed abbeys, host noble residents, and seek royal and papal privileges. Find abbey elections, patronage, and estate management in Work, Self, and Deeds.'
  ] },
  { v: '1.186.5', date: '2026-09-28', changes: [
    'CrazyGames health guidance now follows the Daily Focus and saving lesson.'
  ] },
  { v: '1.186.4', date: '2026-09-28', changes: [
    'Startup guidance now warns once about low health and points adults to Rest and mend.'
  ] },
  { v: '1.186.3', date: '2026-09-28', changes: [
    'Seeking a Match shows each prospect’s portrait, skills and traits in every edition. CrazyGames courtship guidance points to Play once personal attention is assigned.'
  ] },
  { v: '1.186.2', date: '2026-09-28', changes: [
    'Seek a match now offers dynastic searches only to rulers of Baron rank or higher.'
  ] },
  { v: '1.186.1', date: '2026-09-28', changes: [
    'Daily Focus animations show work on the Play button, and household service appointments account for role-specific traits.',
    'CrazyGames prepares the opening world from the title, adds business reviews, live household goals and Continue previews, and resumes time after events by default for new preferences.'
  ] },
  { v: '1.186.0', date: '2026-09-27', changes: [
    'Campaigns can now end by negotiation: propose white peace, demand tribute or recognition, cede objectives, or submit, guided by a visible war balance. Withdrawing or buying peace now costs much more.',
    'Failed rebellions return you to the lord you renounced, and decision screens across the game show terms, costs and people more clearly.'
  ] },
  { v: '1.185.1', date: '2026-09-27', changes: [
    'Household service and life history screens now use clear fact cards, portraits and role cards instead of long text.'
  ] },
  { v: '1.185.0', date: '2026-09-27', changes: [
    'Character sheets and the family tree now show life histories, with selected lives preserved across generations.',
    'Commoners can seek household service through Deeds and earn appointments, pay and advancement in their lord’s household.'
  ] },
  { v: '1.184.7', date: '2026-09-27', changes: [
    'CrazyGames now guides new households through marriage, an enterprise, freedom, and land. The first character courts faster and eligible marriage proposals are always accepted.'
  ] },
  { v: '1.184.6', date: '2026-09-26', changes: [
    'The suggested first deed is now Go into town, so a new life begins with a choice of where to go and what to do there.'
  ] },
  { v: '1.184.5', date: '2026-09-26', changes: [
    'New players start with a suggested first deed, and the map tips now follow the first event. Deed tips keep pointing at the right button when Deeds are regrouped.'
  ] },
  { v: '1.184.4', date: '2026-09-25', changes: [
    'CrazyGames saves handle compact data correctly and keep a smaller backup when leaving the game. Browser saving works without a platform connection, and unreadable saves have recovery controls.'
  ] },
  { v: '1.184.3', date: '2026-09-25', changes: [
    'CrazyGames loads in English with fewer files and no language picker.'
  ] },
  { v: '1.184.2', date: '2026-09-25', changes: [
    'CrazyGames browser saves take less space and continue to load older campaigns.'
  ] },
  { v: '1.184.1', date: '2026-09-25', changes: [
    'CrazyGames opens Osric in one click, guides the first deed, and saves to browser storage for Automatic Progress Save. Other editions keep their existing flow.'
  ] },
  { v: '1.184.0', date: '2026-09-23', changes: [
    'Brazilian Portuguese is available as a Preview language in Settings. Settlement grant lists explain county seats, other barons’ holdings, and reserved settlements.'
  ] },
  { v: '1.183.2', date: '2026-09-22', changes: [
    'Land host controls now include De-muster beneath Split the host. Guild, religious and ruling ranks grant yearly prestige bonuses, shown in the prestige breakdown.'
  ] },
  { v: '1.183.1', date: '2026-09-21', changes: [
    'CrazyGames builds use adapted events and nonlethal court sentences, with CrazyGames account saves and menu-only support links. Standard editions retain their existing content.'
  ] },
  { v: '1.183.0', date: '2026-09-18', changes: [
    'Sustained debt causes fiscal crises, with paid land sales and financial settlements available in Coin & Credit. Grant Land adds settlement reservations and excess-holding grants, grant reviews return to their originating screen, and item tooltips stay clear of their buttons.'
  ] },
  { v: '1.182.2', date: '2026-09-18', changes: [
    'Family management adds match-age preferences, clearer relationships and settlement grants through Grant Land; Enterprise Plan adds batch upgrades and trade ventures offer larger treasury-based stakes. Progression requires inherited standing, AI campaign levies retain their territorial scale, and equipment tooltips stay on screen.'
  ] },
  { v: '1.182.1', date: '2026-09-17', changes: [
    'County rulers can found settlements, and direct holders can rename them. Charter, building, muster, war-law and Network screens are clearer, muster plans save automatically, and saved rebellion notices display correctly.'
  ] },
  { v: '1.182.0', date: '2026-09-17', changes: [
    'Found and grant settlements, rule landed baronies, and pursue county titles through claims and recognition. Settlement management, wartime fast-forward, and annual treasury calculations do less repeated work.'
  ] },
  { v: '1.181.8', date: '2026-09-16', changes: [
    'Enterprise staffing compares household assignments and local hiring in two cards, showing costs, idle businesses, and estimated income gains. The preview fills the mobile screen.'
  ] },
  { v: '1.181.7', date: '2026-09-16', changes: [
    'Work & Enterprises fills the mobile screen, and card help buttons stay beneath the footer when scrolling.'
  ] },
  { v: '1.181.6', date: '2026-09-16', changes: [
    'Browsers without Ogg Opus support skip the music prompt from the first title-screen paint.'
  ] },
  { v: '1.181.5', date: '2026-09-16', changes: [
    'Siege panels show every campaign objective and what remains to win. Completed occupations hide the siege countdown, and peace summaries align their terms.'
  ] },
  { v: '1.181.4', date: '2026-09-16', changes: [
    'County construction and demolition require direct control of the county. Becoming a baron no longer unlocks building works throughout the home county.'
  ] },
  { v: '1.181.3', date: '2026-09-15', changes: [
    'Muster remaining available troops while other hosts are already in the field, including armies inherited through succession.'
  ] },
  { v: '1.181.2', date: '2026-09-15', changes: [
    'Barony petitions recognize established houses through maternal descent and recorded child links, including in existing saves.'
  ] },
  { v: '1.181.1', date: '2026-09-15', changes: [
    'Barony petitions show the required prestige and Standing with your lord separately from the investiture cost.'
  ] },
  { v: '1.181.0', date: '2026-09-15', changes: [
    'Plan county muster sizes and rally points, draw supplies from nearby realm markets, or force provisions at a cost to local support and relations. Budget subtotals, local staffing controls, and marriage shortcuts make household management easier.'
  ] },
  { v: '1.180.3', date: '2026-09-15', changes: [
    'Army controls have clearer names and tooltips, and your hosts display your heraldic crest. Court letters require Baron rank, while serf activities and building limits explain their benefits and requirements.'
  ] },
  { v: '1.180.2', date: '2026-09-15', changes: [
    'Justice groups prisoners and noble households, adds clearer arrest notices, and separates judgment review from sentencing results. Number keys select sections, while action shortcuts use letters and character lists have no hotkeys.'
  ] },
  { v: '1.180.1', date: '2026-09-14', changes: [
    'Justice uses compact sentence cards, clearer confirmations and outcomes, and reliable Back navigation. Unjust punishment lowers vassal and liege standing, and grandchildren can be renamed from their character sheets.'
  ] },
  { v: '1.180.0', date: '2026-09-14', changes: [
    'Barons and higher rulers can arrest local characters and sentence prisoners through Justice and prisoners. Regional punishments require custody, and unjust sentences cost popular support.'
  ] },
  { v: '1.179.12', date: '2026-09-14', changes: [
    'Edit your name from equipment and your spouse or children’s names from their character sheets without changing their portraits. Back from the skills Guide restores the original sheet.'
  ] },
  { v: '1.179.11', date: '2026-09-14', changes: [
    'Automated offensive detachments gather and march together while remaining separate hosts. Hostile route forts can be besieged to open passage, neutral forts allow transit, and siege readouts show campaign progress.'
  ] },
  { v: '1.179.10', date: '2026-09-14', changes: [
    'Large armies raise regional food prices, provisions spoil, and civilian and army consumption use revised quantities.',
    'County hosts and holy-war coalitions have sortable lists, clearer summaries, and combatant details, with siege and battle links to the map.'
  ] },
  { v: '1.179.9', date: '2026-09-13', changes: [
    'Army orders, campaign automation, and resupply handle blocked routes and interrupted marches. War choices distinguish provisions refills from combat modifiers, with instructions in tooltips.',
    'Settled wastelands survive reloading. County support, rank prices, and court cultivation show their effects more clearly.'
  ] },
  { v: '1.179.8', date: '2026-09-11', changes: [
    'Rulers pay government and campaign costs, reserve funds for construction, and can distribute surplus wealth. Crusade settlements record their terms in the Chronicle, and news settings control popups only.',
    'Deleted autosaves stay deleted while paused, staffing lists retain their position, and rebel hosts survive unrelated peace settlements.'
  ] },
  { v: '1.179.7', date: '2026-09-11', changes: [
    'Later AI holy wars weigh target strength and recent defeats, postponing campaigns with poor prospects. The first historical target is unchanged.'
  ] },
  { v: '1.179.6', date: '2026-09-11', changes: [
    'Gifts and political payments use ruler treasuries. Ruler cards show available funds, and Finance shows household army-trade gains and losses.'
  ] },
  { v: '1.179.5', date: '2026-09-11', changes: [
    'Modal footers separate Back from Close, enterprise staffing returns to the management list, and local rebels are no longer treated as encircled within their uprising counties.'
  ] },
  { v: '1.179.4', date: '2026-09-10', changes: [
    'Preview translations cover recent campaign, enterprise, and county support changes.'
  ] },
  { v: '1.179.3', date: '2026-09-10', changes: [
    'Popular support belongs to counties, affects taxes and levies, and guides local revolt spread. Unjust wars impose stacking penalties that recover annually.',
    'Fast-forward reuses army calculations, family trees avoid duplicate branches, and ruler sheets separate concurrent campaigns.'
  ] },
  { v: '1.179.2', date: '2026-09-09', changes: [
    'Fast-forward and conquest previews reuse calculations, and modifier receipts use shorter chips. War declarations and peace demands identify the correct campaign, and peace outcomes show the imposed terms.'
  ] },
  { v: '1.179.1', date: '2026-09-09', changes: [
    'Fast-forward reuses campaign and army hostility lookups instead of repeatedly scanning war records.'
  ] },
  { v: '1.179.0', date: '2026-09-09', changes: [
    'Fight concurrent campaigns, combine territorial claims in the map and list pickers, and govern vassal warfare through realm laws and permissions. Campaign and law sheets show compact terms with details on demand.'
  ] },
  { v: '1.178.3', date: '2026-09-09', changes: [
    'Commons events use shorter text and compact tooltip chips. Appointment and promotion results close their parent menus, and result chips stay in Details disclosures.'
  ] },
  { v: '1.178.2', date: '2026-09-09', changes: [
    'Historical ambition detail buttons follow the shared desktop and mobile card layout.'
  ] },
  { v: '1.178.1', date: '2026-09-09', changes: [
    'Promotion and uprising results retain actual costs and gains and guard against accidental dismissal. Historical ambitions move background rules into tooltips and compact details.'
  ] },
  { v: '1.178.0', date: '2026-09-09', changes: [
    'Historical ambitions let rulers establish Normandy, Norway, England, and Sicily from the Deeds tab, with rewards and Chronicle announcements naming their founders.',
    'Wartime Deeds and marriage terms have clearer spacing. Marriage terms appear only when lineage can be chosen, and truce deadlines show dates without turn numbers.'
  ] },
  { v: '1.177.3', date: '2026-09-08', changes: [
    'Religious, guild, and career promotions show clearer results, and higher-dignity investitures appear immediately. The Self tab links the Pope by name, and Bishopric petitions no longer need a second confirmation.'
  ] },
  { v: '1.177.2', date: '2026-09-08', changes: [
    'Commons uprisings can spread into neighboring counties under your authority, each with its own warning. Local negotiations let you and your vassals settle grievances in directly held counties.'
  ] },
  { v: '1.177.1', date: '2026-09-08', changes: [
    'Local commons uprisings can involve up to three directly held counties with one shared warning and response. Counties that leave your control or receive concessions separately drop out while the remaining uprising continues.'
  ] },
  { v: '1.177.0', date: '2026-09-08', changes: [
    'Refused commons demands can lead to local uprisings after a final warning. Popular support determines the county tax and levy disruption, with concessions, negotiation, and suppression available to resolve it.'
  ] },
  { v: '1.176.11', date: '2026-09-08', changes: [
    'Popular support now names the stat measuring how ordinary people view you. Labels, event text, and help use the clearer wording.'
  ] },
  { v: '1.176.10', date: '2026-09-08', changes: [
    'Dynastic marriage searches can sort by title prospects or realm levy strength. Your chosen sorting stays in place when you return from a review.'
  ] },
  { v: '1.176.9', date: '2026-09-08', changes: [
    'Self skill names stay on one line in the sidebar. The Network shortcut now reads Open political blocs.'
  ] },
  { v: '1.176.8', date: '2026-09-08', changes: [
    'Panels and dialogs share consistent labels, readable stats, and simpler collapsible sections. Self, Network, Land, and royal policy cards have clearer alignment and details.'
  ] },
  { v: '1.176.7', date: '2026-09-07', changes: [
    'Significant outcomes keep their toasts and use shorter result text. Freedom purchases earn family gratitude, with clearer portraits and guidance to local intermediaries.'
  ] },
  { v: '1.176.6', date: '2026-09-07', changes: [
    'Station and freedom brings lawful release into one deed with shorter terms and outcomes. Osric joins Quick Start with a distinctive portrait.'
  ] },
  { v: '1.176.5', date: '2026-09-07', changes: [
    'Significant decisions now show their outcomes with character portraits and clear consequences. Freedom, war endings, and other lasting milestones remain visible until acknowledged.'
  ] },
  { v: '1.176.4', date: '2026-09-07', changes: [
    'Dismissing an event leaves time paused by default. Automatically resume after events remains available in Settings, and saved preferences are preserved.'
  ] },
  { v: '1.176.3', date: '2026-09-07', changes: [
    'Holy-war armies cross coalition and neutral forts and keep their campaign objectives. Campaign leadership updates after withdrawal, and the campaign sheet wraps cleanly on narrow screens.'
  ] },
  { v: '1.176.2', date: '2026-09-07', changes: [
    'Dynastic marriage searches start with your realm and neighbors. Returning from a review keeps your chosen filters.'
  ] },
  { v: '1.176.1', date: '2026-09-07', changes: [
    'Fast-forward avoids repeated identity and recruitment lookups. Desktop dialogs keep their place on Back, and Kin no longer has an extra marriage-search button.'
  ] },
  { v: '1.176.0', date: '2026-09-06', changes: [
    'Peace agreements bring mutual truces, and personal campaigns stay separate from your liege’s wars. Peace choices require confirmation, with clearer siege and supply feedback and recruitment limited by blockades.'
  ] },
  { v: '1.175.0', date: '2026-09-06', changes: [
    'Marriage proposals let families agree to maternal lineage where both cultures permit it. Eligible prospects can be invited to adopt your culture before a separate proposal.'
  ] },
  { v: '1.174.1', date: '2026-09-06', changes: [
    'Seek a match now offers local prospects or a dynastic search, with clearer marriage cards and travel reviews. Lists keep your place when you return, and inputs share a consistent style.'
  ] },
  { v: '1.174.0', date: '2026-09-06', changes: [
    'Find marriage candidates across known courts from Kin and Deeds. Family marriages can strengthen alliance negotiations, with a shared overview of alliances and pacts.'
  ] },
  { v: '1.173.1', date: '2026-09-06', changes: [
    'Knightly equipment gains matching helmets and armored footwear, with consistent set availability and rebalanced military stats.',
    'Settings lets you keep time paused after closing an event.'
  ] },
  { v: '1.173.0', date: '2026-09-06', changes: [
    'Historical armor and weapons appear in regional markets as their technologies become available. Shops carry everyday equipment, while auctions offer masterworks.'
  ] },
  { v: '1.172.5', date: '2026-09-06', changes: [
    'Doctrine reforms draw on encountered traditions, carry escalating costs and backlash, and offer new household benefits with clearer tooltips. Faith and culture sheets clarify local adoption and returning to a parent tradition.'
  ] },
  { v: '1.172.4', date: '2026-09-06', changes: [
    'De jure map filters show title borders and zoom-aware names, stay open while panning, and reuse border and marker work. Raid origins now match their previews, and doctrine reform notices support language changes.'
  ] },
  { v: '1.172.3', date: '2026-09-06', changes: [
    'Map filters now open as a direct chooser, with unavailable Liege and War views explained in place.'
  ] },
  { v: '1.172.2', date: '2026-09-06', changes: [
    'Settlement conversion projects now stop immediately, and returning to a parent doctrine no longer erases communities that adopted the reformed branch.'
  ] },
  { v: '1.172.1', date: '2026-09-06', changes: [
    'Reformed doctrines now spread through settlement communities over time, with territorial benefits following local believers and full reversions restoring the parent identity.'
  ] },
  { v: '1.172.0', date: '2026-09-06', changes: [
    'Faith and Culture sheets now expose gameplay doctrines and let players spend piety or prestige to form increasingly divergent branches.'
  ] },
  { v: '1.171.9', date: '2026-09-06', changes: [
    'Faith and Culture sheets now keep territorial projects in Land, while each retains its personal conversion action.'
  ] },
  { v: '1.171.8', date: '2026-09-06', changes: [
    'The Self Culture sheet now presents regional and naming traditions without conversion or county actions.'
  ] },
  { v: '1.171.7', date: '2026-09-06', changes: [
    'Self now opens a Culture sheet with the current tradition, adoption choices, and direct routes to county assimilation.'
  ] },
  { v: '1.171.6', date: '2026-09-06', changes: [
    'Land now summarizes and expands vassal levy contributors, while Governance adds readable details, sortable totals, and contribution shares.'
  ] },
  { v: '1.171.5', date: '2026-09-06', changes: [
    'AI realms now expand through compact de jure duchies and realms instead of reaching along scattered border counties.',
    'Dynastic marriage proposals now reach fellow and subordinate courts anywhere within the player’s sovereign realm.'
  ] },
  { v: '1.171.4', date: '2026-09-05', changes: [
    'Betrothals can now be arranged from birth and ended before the wedding through family management or an inherited pledge.'
  ] },
  { v: '1.171.3', date: '2026-09-05', changes: [
    'Card details now stay accessible when the layout narrows, without an old tooltip covering their controls.'
  ] },
  { v: '1.171.2', date: '2026-09-05', changes: [
    'Community conversion now keeps ruler projects sparse and avoids population slowdowns during seasonal markets and yearly simulation.'
  ] },
  { v: '1.171.1', date: '2026-09-05', changes: [
    'Land ruler cards now keep names and political relationships readable in narrow side panels.'
  ] },
  { v: '1.171.0', date: '2026-09-05', changes: [
    'Community events and sparse ruler policy can now shape local conversion, migration, resettlement, and resistance over generations.'
  ] },
  { v: '1.170.3', date: '2026-09-05', changes: [
    'Settlement sheets now keep conversion-project summaries concise and place supporting detail behind accessible help.'
  ] },
  { v: '1.170.2', date: '2026-09-05', changes: [
    'Settlement conversion pickers are shorter, keep policy detail behind accessible help, and begin local projects directly from the policy choice.'
  ] },
  { v: '1.170.1', date: '2026-09-05', changes: [
    'Community breakdowns now remain readable in narrow Land panels, and settlement-project penalties scale to the settlement instead of applying a full county modifier.'
  ] },
  { v: '1.170.0', date: '2026-09-05', changes: [
    'Settlements now preserve their own live culture and faith shares, support local conversion projects, and show those communities on each settlement sheet.'
  ] },
  { v: '1.169.0', date: '2026-09-05', changes: [
    'Land now shows live county culture and faith shares, explains gradual community change, and gives Counts direct control of county conversion projects.'
  ] },
  { v: '1.168.17', date: '2026-09-05', changes: [
    'Land and ruler sheets now agree on realm host strength, distinguish gross county levies, and show a baron’s available force.'
  ] },
  { v: '1.168.16', date: '2026-09-05', changes: [
    'County rulers and stories can now sustain gradual, saved faith-conversion and culture-assimilation projects without changing county population.'
  ] },
  { v: '1.168.15', date: '2026-09-05', changes: [
    'Live county communities now shape local characters, travel, events, religious policy, holy-war support, and Land presentation.'
  ] },
  { v: '1.168.14', date: '2026-09-05', changes: [
    'County growth, losses, migration, and settled captives now preserve each culture-faith community.'
  ] },
  { v: '1.168.13', date: '2026-09-05', changes: [
    'County culture and faith communities now begin with reviewed population shares and persist as exact saved partitions.'
  ] },
  { v: '1.168.12', date: '2026-09-04', changes: [
    'Settlement sheets now hide the People here section when no local residents are available.'
  ] },
  { v: '1.168.11', date: '2026-09-04', changes: [
    'Population capacity checks now remain stable while partial world state is initialized.'
  ] },
  { v: '1.168.10', date: '2026-09-04', changes: [
    'Winter-to-spring fast-forward now avoids repeated annual simulation work that could freeze the interface.',
    'Legacy random knighting, clerical, inheritance, independence, and patronage events no longer grant household rank.'
  ] },
  { v: '1.168.9', date: '2026-09-04', changes: [
    'Rank advancement now opens an on-demand investiture review with live requirements, costs, and benefits.',
    'War targets can now be selected directly on the map before reviewing the declaration.',
    'Local-file playback and split UI helpers now avoid browser-origin errors during play.'
  ] },
  { v: '1.168.8', date: '2026-09-04', changes: [
    'Opening Network or settlement people lists no longer changes local residents\' saved career records.',
    'Settlement people cards now show gender, age, occupation, and relationship status.'
  ] },
  { v: '1.168.7', date: '2026-09-03', changes: [
    'Local residents\' character sheets now label family relationships and present settlement meetings as standard actions with details.'
  ] },
  { v: '1.168.6', date: '2026-09-03', changes: [
    'Local residents\' character sheets now show their household as a navigable portrait strip.'
  ] },
  { v: '1.168.5', date: '2026-09-03', changes: [
    'Character portraits and text now line up correctly in settlement sheets and Network on compact screens.'
  ] },
  { v: '1.168.4', date: '2026-09-03', changes: [
    'The map\'s Home control now returns characters below Count rank to their exact home settlement at a visible zoom.'
  ] },
  { v: '1.168.3', date: '2026-09-03', changes: [
    'Quick Start cards now name their exact home settlement, and each curated life carries that birthplace into the campaign.'
  ] },
  { v: '1.168.2', date: '2026-09-03', changes: [
    'Settlement sheets now tuck development guidance into details and show county buildings and fortifications only to the county\'s landed holder.'
  ] },
  { v: '1.168.1', date: '2026-09-03', changes: [
    'The Family Tree now joins maternal, paternal, collateral, and stepfamily branches beneath one visible root.'
  ] },
  { v: '1.168.0', date: '2026-09-03', changes: [
    'Settlements now host persistent local households you can meet through shared work, worship, hospitality, and everyday life, with familiar residents carried into Network.',
    'Succession now preserves real family links in one tree, serf elevation frees spouses and descendants, direct rulers can build in empty settlements, and settlement sheets no longer repeat county Market access.'
  ] },
  { v: '1.167.3', date: '2026-09-02', changes: [
    'Every educated child now receives a formative story each year, with sibling stories spaced across the calendar.'
  ] },
  { v: '1.167.2', date: '2026-09-02', changes: [
    'Compact Estates controls now stay clear of side tooltips and the sticky Back footer.'
  ] },
  { v: '1.167.1', date: '2026-09-02', changes: [
    'The Estates now show a responsive hemicycle forecast, clearer bloc positions, and ruler age and territorial economic interests.',
    'Family rosters update during play, frontier settlement stays hidden away from wasteland, and formative education stories appear reliably with a safer third response.'
  ] },
  { v: '1.167.0', date: '2026-09-02', changes: [
    'Children’s completed education terms now inspire formative household stories shaped by their studies.'
  ] },
  { v: '1.166.10', date: '2026-09-02', changes: [
    'The Self panel’s work summary now opens Work & Enterprises directly.'
  ] },
  { v: '1.166.9', date: '2026-09-02', changes: [
    'The in-game menu now links to the Discord community and itch.io ratings, and completed campaigns can copy and share a saga summary.'
  ] },
  { v: '1.166.8', date: '2026-09-02', changes: [
    'Children old enough for an apprenticeship can now staff matching family enterprises, with two child workers contributing as much labor as one adult.'
  ] },
  { v: '1.166.7', date: '2026-09-02', changes: [
    'Serf Toil and Harvest earnings now follow local provisions prices and fall when armies, battles, sieges, or occupations disrupt the home county.',
    'Settlement sheets no longer let commoners demolish county buildings.'
  ] },
  { v: '1.166.6', date: '2026-09-02', changes: [
    'Serf poaching is now Desperate measures, offering several escalating illicit acts with greater rewards and harsher consequences.'
  ] },
  { v: '1.166.5', date: '2026-09-02', changes: [
    'Station & Home now focuses on a commoner’s home, local authority, and actionable freedom options, leaving customary work and obligations to the events where they matter.'
  ] },
  { v: '1.166.4', date: '2026-09-02', changes: [
    'Campaign analytics now preserve Quick Start origins across saves and record first actions, hour-long sessions, and quieter checkpoints.'
  ] },
  { v: '1.166.3', date: '2026-09-02', changes: [
    'Pledged loans now accept family land and more valuable property, with land defaults able to cost a supporting manor and gentry station.',
    'Serf freedom is rarer and costlier; family trees retain founder kin after succession, soldier work choices reflect professional training, and frontier settlement requires bordering empty land.'
  ] },
  { v: '1.166.2', date: '2026-09-01', changes: [
    'Events now resume time after their final choice, and the Old Custom remains a once-per-household landmark across succession.',
    'Pestilence mortality now follows character residence, sparing relatives outside the affected county.'
  ] },
  { v: '1.166.1', date: '2026-08-31', changes: [
    'Mobile Chronicle filters can collapse, Chronicle downloads stay with the history, long duty descriptions wrap, and time controls close the Self/Kin drawer.',
    'Serf flight becomes harder for each spouse or descendant escaping with the household.'
  ] },
  { v: '1.166.0', date: '2026-08-31', changes: [
    'Chronicle archives now preserve the complete family history, with in-game and title-screen browsing plus JSON downloads.',
    'Land purchasing and Chronicle presentation are streamlined, and exceptional promotions out of serfdom occur less often.'
  ] },
  { v: '1.165.16', date: '2026-08-31', changes: [
    'Succession and Hand over the house now reach the full recorded family tree, including distant cousins and their descendants.'
  ] },
  { v: '1.165.15', date: '2026-08-31', changes: [
    'House succession now preserves permanent property and lets you continue as any living family relative, including cousins, at death or through Hand over the house.'
  ] },
  { v: '1.165.14', date: '2026-08-29', changes: [
      'Find location now selects exact counties and settlements as pending birthplaces during custom starts.'
    ] },
    { v: '1.165.13', date: '2026-08-28', changes: [
      'Deeds now become available on their exact cooldown day, while expensive target catalogues wait to calculate until their picker opens.'
    ] },
    { v: '1.165.12', date: '2026-08-28', changes: [
      'Ruler sheets now let you grant a direct vassal one county or every county still in your hand within one of their de jure duchies. Counts who already control a full duchy are recognized at duke tier too.'
    ] },
    { v: '1.165.11', date: '2026-08-28', changes: [
      'Automated wartime hosts now resume their stance during fast-forward after leaving manual command.'
    ] },
    { v: '1.165.10', date: '2026-08-28', changes: [
      'Late-game building summaries now avoid a redundant fort scan when calculating settlement visibility.'
    ] },
    { v: '1.165.9', date: '2026-08-28', changes: [
      'Self and Kin now keep ages, health, skills, portraits, adulthood deeds, household standards, and succession wording current; closing Automation restores the Space play/pause shortcut.',
      'Raiding target selection opens faster with large target lists, preserves exact previews, and sorts value by displayed estimated spoils.'
    ] },
    { v: '1.165.8', date: '2026-08-28', changes: [
      'Large realms now reuse settlement and building summaries during late-game simulation and management.',
      'Grant Land now lists eligible adult relatives across social stations, and their fiefs pass safely through succession.'
    ] },
    { v: '1.165.7', date: '2026-08-28', changes: [
      'Sovereigns can now pause active technology research or switch an occupied slot without losing progress.'
    ] },
    { v: '1.165.6', date: '2026-08-28', changes: [
      'Swear Fealty now only permits neighboring sovereigns with a higher title. Modded deeds may choose their optional action-type group.'
    ] },
    { v: '1.165.5', date: '2026-08-27', changes: [
      'Deeds can now be grouped by action type from Settings, separating direct deeds, personal decisions, and ruler decisions.'
    ] },
    { v: '1.165.4', date: '2026-08-27', changes: [
      'Phone and tablet map sizing now remains unchanged when opening and closing ruler sheets.',
      'Manual host command now prevents war events from issuing movement orders.',
      'Automated hosts can now return to friendly territory and refit when supplies run low.'
    ] },
    { v: '1.165.3', date: '2026-08-27', changes: [
      'Household Plan actions now remain visibly button-like on phone and tablet layouts.',
      'Education and schooling sheets opened from Self now return directly to the Self drawer.'
    ] },
    { v: '1.165.2', date: '2026-08-27', changes: [
      'Household Plan now restores compact scroll position, moves supporting text into details, and keeps enterprise staffing controls inside the sheet.',
      'Enterprise staffing previews now support assigning existing workers or hiring local workers for idle businesses.'
    ] },
    { v: '1.165.1', date: '2026-08-27', changes: [
      'Household Plan and royal-family sheets now arrange, review, and replace descendant betrothals, with linked partners and clearer match terms.',
      'Rival Papal sponsorships treat dismissal as refusal, household standards remain readable in Network, and fast-forward reaches its next interruption sooner.'
    ] },
    { v: '1.165.0', date: '2026-08-27', changes: [
      'Enterprise management is now easier to scan, with supporting rules and terms available through details.',
      'Event-result toasts now dismiss without changing panels by default, with their Chronicle shortcut available in Settings.',
      'Phone and tablet Self/Kin sheets now pause running time until closed and keep map toasts behind the sheet.',
      'Independent raiding now requires a landed ruler with a personal raiding tradition.',
      'Royal family character sheets can now arrange marriages with managed children and grandchildren.'
    ] },
    { v: '1.164.3', date: '2026-08-27', changes: [
      'Household and building ledgers now keep compact controls aligned and place section guidance behind details.',
      'Work & Enterprises remains available at every adult rank, and county-title petitions now require a real titled holder.'
    ] },
    { v: '1.164.2', date: '2026-08-27', changes: [
      'Preview translations no longer mistake internal interface code for player-facing text.'
    ] },
    { v: '1.164.1', date: '2026-08-27', changes: [
      'Bound relatives now use their faith- and sex-appropriate rank in family trees and character details, such as Serf, Thrall, Fellah, or Fellaha.'
    ] },
    { v: '1.164.0', date: '2026-08-27', changes: [
      'The game now starts normally, compact Deeds and scheduled-duty details open at their intended size, and a new founder\u2019s family tree includes their generated kin.',
      'The Old Custom now begins one-fifth as often for a serf, while an active case keeps its existing pace.',
      'Freedom now belongs to the relatives named in its charter. Parents and siblings may be added to the original terms or manumitted later from their character sheets, while an unfreed collateral heir returns the household to serfdom.'
    ] },
    { v: '1.163.3', date: '2026-08-26', changes: [
      'The title-screen heraldry now redraws whenever the menu returns and recovers safely if its canvas context is discarded.'
    ] },
    { v: '1.163.2', date: '2026-08-26', changes: [
      'Continue now skips isolated legacy-record repair failures so an otherwise readable saved life can resume, while unrecoverable saves show the failed stage and error.'
    ] },
    { v: '1.163.1', date: '2026-08-26', changes: [
      'Continue now repairs malformed enterprise records and returns a recovery message instead of freezing after world creation when a save cannot be restored.'
    ] },
    { v: '1.163.0', date: '2026-08-26', changes: [
      'Better the Household now offers ruler-grade living standards and paid guard, scholarly, and chancery establishments for military, research, and domain power.'
    ] },
    { v: '1.162.0', date: '2026-08-26', changes: [
      'Family enterprises can now be expanded into larger, multi-worker businesses with non-gold household and county benefits, including paid local staffing.'
    ] },
    { v: '1.161.2', date: '2026-08-26', changes: [
      'Household living standards and eligible work outfits now keep their benefits and upkeep at landed rank.'
    ] },
    { v: '1.161.1', date: '2026-08-26', changes: [
      'Losing a salvage auction or leaving a bounded auction before the hammer falls now keeps the household’s gold.',
      'Ruler sheets now show one clear cultivation journey action.',
      'Mobile modal detail buttons now align with the action controls beside them.',
      'Locked guild-monopoly deeds now keep their Guild Charters prerequisite inside Deed details.',
      'Better the Household remains available to rulers, with title-appropriate limits on reducing living standards.',
      'Household education and descendant-match planners now show live effects in details and save directly.'
    ] },
    { v: '1.161.0', date: '2026-08-26', changes: [
      'New Game now offers six one-click Serf starts across 867 and 1066, with portraits and distinct Christian, pagan, and Muslim homelands.'
    ] },
    { v: '1.160.2', date: '2026-08-26', changes: [
      'Serf life now has clearer duty encounters, more fitting work and equipment details, and easier access to lieges and family status history.',
      'Game speed now starts fastest and persists locally, while compact tooltips keep event choices and participants in view.'
    ] },
    { v: '1.160.1', date: '2026-08-26', changes: [
      'The serf opening now links its tenure guidance, scheduled duties, freedom terms, and family history through one accessible household story.'
    ] },
    { v: '1.160.0', date: '2026-08-25', changes: [
      'Serf households now review customary duties and rights when their local or political authority changes.'
    ] },
    { v: '1.159.0', date: '2026-08-25', changes: [
      'Serf households now reflect pastoral steppe, woodland, and Norse coastal customary tenure through regional work, duties, rights, and event language.'
    ] },
    { v: '1.158.0', date: '2026-08-25', changes: [
      'Freedom purchases now account for the living family being released, and saved offers preserve that household price.',
      'Deeds hotkeys keep their selected section unless repeat-to-toggle is enabled in Settings, and fast-forward now safely starts a fresh paused game.'
    ] },
    { v: '1.157.0', date: '2026-08-25', changes: [
      'Serf manor and village events now reuse named local people across recurring stories, and trusted stewards or priests can support a household’s freedom petition.'
    ] },
    { v: '1.156.0', date: '2026-08-25', changes: [
      'Serf households can now pursue freedom through purchase, negotiated manumission, the Old Custom, or flight, with completed routes preserved in family history.'
    ] },
    { v: '1.155.2', date: '2026-08-25', changes: [
      'Losses and incurred commitments can now push household gold below zero; future income clears the shortfall while cash-priced deeds and purchases remain affordability-gated.'
    ] },
    { v: '1.155.1', date: '2026-08-25', changes: [
      'Child heirs keep their Deeds catalogue visible and can reduce inherited household standards, while adult purchases remain unavailable until age 16.'
    ] },
    { v: '1.155.0', date: '2026-08-25', changes: [
      'Serf households now live under persistent customary tenure, with culture- and faith-aware service cycles, recognized customary rights, and obligation details in Station & home.'
    ] },
    { v: '1.154.1', date: '2026-08-24', changes: [
      'The Self panel now keeps Age, Health, and Popular support current while time is flowing or fast-forwarding.',
      'Fast-forward yields more often and reuses unchanged army supply routes to keep the interface responsive.',
      'Wedding and marriage-ending outcomes retain the named partner after relationship state changes.',
      'Household standards now use inline −/+ controls, with desktop tooltips and compact ? disclosures replacing separate sheets.',
      'Equipment slots use even rows and desktop or compact details; Equip Best now applies immediately from the same centered sheet.',
      'Freehold-land choices now keep cost and seasonal yield on the row and move their complete terms into tooltips.',
      'Holy war progress now appears in Deeds only when your character has joined that campaign.',
      'Gentry households can continue buying available freehold plots after declaring their first manor.'
    ] },
    { v: '1.154.0', date: '2026-08-24', changes: [
      'Chronicle war, battle, and raid notices now open compact saved result reports; wartime map orders show enemy movement and resolve battles only when hostile hosts share a county.',
      'Dense Governance, Council, Papacy, conquest, and privilege sheets now use consistent controls, navigation, and tooltips.'
    ] },
    { v: '1.153.4', date: '2026-08-23', changes: [
      'Raiding expeditions now offer target sorting, last-target reuse, repeat-raiding and summary preferences, with compact header guidance.',
      'Deed cooldowns stay current during flowing time and fast-forward, and modal exits now use consistent Close, Back, and Cancel labels.'
    ] },
    { v: '1.153.3', date: '2026-08-23', changes: [
      'Manual field command now lets you select, halt, and march the entrusted host without its orders reverting to AI control.'
    ] },
    { v: '1.153.2', date: '2026-08-23', changes: [
      'Network and dense dialog details now use hover or tap tooltips, leaving their primary choices easier to scan.',
      'Fast-forwarding stays more responsive by retaining unchanged event, political, army, and interface state between days.'
    ] },
    { v: '1.153.1', date: '2026-08-23', changes: [
      'Preview French, German, Italian, and Spanish translations have been refreshed for recent game and modding updates.'
    ] },
    { v: '1.153.0', date: '2026-08-23', changes: [
      'Runtime mods can now offer safe choice-backed deeds and opt-in deterministic fallback focuses.'
    ] },
    { v: '1.152.0', date: '2026-08-22', changes: [
      'Runtime mods can now add safe daily focuses with exact effect previews, explicit contexts, and deterministic skill training.'
    ] },
    { v: '1.151.0', date: '2026-08-22', changes: [
      'Runtime mods can now add safe manual deeds with exact resource previews, fixed cooldowns, static eligibility, or a queued story.'
    ] },
    { v: '1.150.0', date: '2026-08-22', changes: [
      'Runtime mods can now customize existing focuses and deeds while their protected behavior and save identities remain intact.'
    ] },
    { v: '1.149.1', date: '2026-08-22', changes: [
      'Focuses and deeds now use validated data catalogues while keeping their existing behavior and save identities.'
    ] },
    { v: '1.149.0', date: '2026-08-22', changes: [
      'Royal Council offices are now data-driven, letting mods add validated seats, bonuses, activation ranks, and schemer traits while existing special offices keep their identities.'
    ] },
    { v: '1.148.0', date: '2026-08-22', changes: [
      'Religious progression paths and rank names are now data-driven, letting mods add validated faith and vocation ladders without changing existing saves.'
    ] },
    { v: '1.147.1', date: '2026-08-22', changes: [
      'Plot-only runtime mods now validate their intrigue method references correctly.'
    ] },
    { v: '1.147.0', date: '2026-08-22', changes: [
      'Starting scenarios and family presets are now data-driven, letting mods add validated beginnings, resources, equipment, careers, and household shapes.'
    ] },
    { v: '1.146.1', date: '2026-08-22', changes: [
      'Preview translations now stay active while new or changed records temporarily fall back to English.'
    ] },
    { v: '1.146.0', date: '2026-08-22', changes: [
      'Runtime mods can now configure intrigue, raiding traditions, authored-work pools, and generated ruler traits, with invalid definitions rejected before play.'
    ] },
    { v: '1.145.2', date: '2026-08-22', changes: [
      'Save Game now downloads a text file, and Load Game accepts that file while keeping pasted saves compatible.'
    ] },
    { v: '1.145.1', date: '2026-08-22', changes: [
      'The title appears sooner, campaign creation gives immediate feedback, and map travel interactions stay responsive.'
    ] },
    { v: '1.145.0', date: '2026-08-22', changes: [
      'Cultures are now fully data-driven, with new regional identities and historically grounded paired communities across the 867 and 1066 worlds.'
    ] },
    { v: '1.144.7', date: '2026-08-21', changes: [
      'The family tree now marks the house founder, opens on the current character, and keeps its guidance in an info tooltip. Portrait play has a draggable balanced map and panel split whose controls and notices realign with the map.'
    ] },
    { v: '1.144.6', date: '2026-08-21', changes: [
      'New games now open directly on starting date selection, with shared seeds behind a separate option. Starting roles and birthplace selection are clearer and more compact.'
    ] },
    { v: '1.144.5', date: '2026-08-21', changes: [
      'Panel tabs, especially Deeds, now switch faster by retaining unchanged content and avoiding work for unopened deed groups.'
    ] },
    { v: '1.144.4', date: '2026-08-21', changes: [
      'The family tree now connects the house founder through recorded ancestry, labels distant kin, and opens on the current character on mobile. Desktop trees fill the available screen, pan by dragging, preview characters on hover, and return from character sheets with Back.'
    ] },
    { v: '1.144.3', date: '2026-08-21', changes: [
      'Panels and Network now provide clearer keyboard navigation, responsive action details, ruler previews, and more legible map labels across desktop and mobile. Ruler sheets show each side’s war goals, and starting a war makes the opposing ruler Hostile.'
    ] },
    { v: '1.144.2', date: '2026-08-21', changes: [
      'Family & legacy guidance now shows how many days of personal attention a courtship needs before a marriage proposal.'
    ] },
    { v: '1.144.1', date: '2026-08-21', changes: [
      'New-player guidance now leads through the first story result, poaching, and the Family & legacy checklist. Army feedback and markers, match pickers, shortcuts, and long-life saves now remain reliable across supported layouts and reloads.'
    ] },
    { v: '1.144.0', date: '2026-08-20', changes: [
      'New games now begin with only the Serf start; reaching Freeholder, Gentry, and Baron across your lives permanently unlocks their starting scenarios in this browser.'
    ] },
    { v: '1.143.2', date: '2026-08-20', changes: [
      'Seek a match now draws prospects from the cultures and faiths of the local county, with mixed matches requiring more Standing.'
    ] },
    { v: '1.143.1', date: '2026-08-19', changes: [
      'Apostasy previews in the faith conversion picker now read the Church’s saved state directly instead of re-checking the whole world for every candidate faith.'
    ] },
    { v: '1.143.0', date: '2026-08-19', changes: [
      'War councils now issue real map orders — hunt the enemy host, refit, or seek terms — while a host standing on the war target presses the siege on its own each season. Campaign condition, field leadership, rest, and blessings now shape every real battle.',
      'Press R to cycle new map filters: Realm, Mine, Liege, the de jure duchies and kingdoms, and a War view that outlines your enemy in red.',
      'Long deed and focus lists now offer Shift+letter shortcuts beyond the first nine items, and pressing a modal’s hotkey again closes it.',
      'The map and the Deeds and Land tabs stay smoother while time flows and while panning across the wider world.'
    ] },
    { v: '1.142.1', date: '2026-08-19', changes: [
      'Completing a mercenary contract now smoothly transitions to the journey home, and wartime battle records track win/loss tallies consistently.'
    ] },
    { v: '1.142.0', date: '2026-08-19', changes: [
      'Field armies are now made up of distinct unit classes — beyond the baseline levy, archers, cavalry, men-at-arms, and mercenaries, crossbow and pike companies unlock through innovations while horse-archer, huscarl, camel-rider, and cataphract companies muster from the cultures that field them, each with its own counters and terrain strengths.',
      'Realms can now field several hosts at once: split a halted army or merge co-located ones from the Land tab, march and fight with supply that refills on friendly land and starves abroad, and read the ground — terrain now shapes marches and battles.',
      'Kings and emperors can proclaim royal policies on religious tolerance and frontier settlement from the council.',
      'New life paths let you command soldiers, practice as a physician, pursue scholarship, compose works for patrons, serve mercenary contracts, and join foreign expeditions — each leaving durable accomplishments.',
      'Freeholders and gentry can now withdraw into the wastes to found a frontier county of their own.'
    ] },
    { v: '1.141.1', date: '2026-08-18', changes: [
      'The Deeds tab now supports two-stage keyboard navigation across category groups, and culture and faith conversion options are now soft-gated to traditions you have encountered with clearer highlighted costs.'
    ] },
    { v: '1.141.0', date: '2026-08-18', changes: [
      'The Deeds tab now offers deliberate conversion: adopt a new culture or convert to a new faith for yourself, your household, or your whole realm — paid in prestige or piety, with real penalties from those you leave behind.'
    ] },
    { v: '1.140.3', date: '2026-08-18', changes: [
      'Building ledger digit hotkeys work again even when the county protection checkbox has focus, and loading a life no longer leaves reattached vassals missing from your vassal lists.'
    ] },
    { v: '1.140.2', date: '2026-08-18', changes: [
      'Settlement sheets now feature top-aligned building actions, interactive fortification tooltips with inline requirements, and contextual Back navigation.'
    ] },
    { v: '1.140.1', date: '2026-08-17', changes: [
      'The market gear stall now shows buying and selling side by side on wide screens, with a Buy/Sell toggle above the list on phones and tablets.'
    ] },
    { v: '1.140.0', date: '2026-08-17', changes: [
      'Town and city visits now offer a market gear stall where you can buy and sell equipment from a seasonal stock that improves with urban market innovations.',
      'Eleven legendary artifacts — from Excalibur to the Holy Lance — can now be sought through rumor events by the faithful and cultures that claim them, though each prize carries a dangerous edge and can be lost forever.'
    ] },
    { v: '1.139.3', date: '2026-08-17', changes: [
      'Fast-forward now reuses each season’s settled finance and papal records instead of rescanning loans, investments, and church courts on every skipped day.'
    ] },
    { v: '1.139.2', date: '2026-08-17', changes: [
      'The raiding expedition modal now features standardized toolbar styles with custom strategy dropdowns, search inputs, and instant clear controls.',
      'Fast-forward now stays responsive and avoids rebuilding unchanged world, market, institution, and save data on every skipped day.'
    ] },
    { v: '1.139.1', date: '2026-08-17', changes: [
      'Raid target evaluation and spoils calculation now handle market endowments correctly, and naval navigation and cavalry raid reach are tuned to period innovations.'
    ] },
    { v: '1.139.0', date: '2026-08-17', changes: [
      'Eligible cultures and pagan faiths can now launch peacetime raiding expeditions from the Deeds tab to plunder target provinces and seize captives.'
    ] },
    { v: '1.138.4', date: '2026-08-17', changes: [
      'AI rulers now respect social station when offering marriages, preventing royal proposals to distant commoner households.'
    ] },
    { v: '1.138.3', date: '2026-08-17', changes: [
      'The Land tab now summarizes starting development directly in settlement growth and simplifies county population details.'
    ] },
    { v: '1.138.2', date: '2026-08-17', changes: [
      'Music boot now avoids unsupported persistent-cache access on local hosted copies.'
    ] },
    { v: '1.138.1', date: '2026-08-17', changes: [
      'Character creation now keeps family choices concise, hides redundant community choices, and leaves the final card focused on the shareable world seed.',
      'Title music controls now yield the corner to Back on phone-sized birthplace and character screens.'
    ] },
    { v: '1.138.0', date: '2026-08-17', changes: [
      'Beginner lessons now appear as coachmarks that point at the control they teach and wait for you, with Back and Next paging through the tour.'
    ] },
    { v: '1.137.0', date: '2026-08-17', changes: [
      'First-time tips introduce the interface and key milestones to brand-new players, with controls under Settings.',
      'AI rulers no longer build over player-held holdings.'
    ] },
    { v: '1.136.2', date: '2026-08-16', changes: [
      'Save compaction keeps long campaigns within browser storage limits.'
    ] },
    { v: '1.136.1', date: '2026-08-16', changes: [
      'Sovereign realm checks now tolerate partially initialized player state, preventing setup-time errors.'
    ] },
    { v: '1.136.0', date: '2026-08-16', changes: [
      'Added 8 late-medieval settlement buildings and 6 historical technologies, expanding high-development cities with universities, cathedrals, guildhalls, arsenals, and foundries.'
    ] },
    { v: '1.135.1', date: '2026-08-16', changes: [
      'Accompanied trade ventures can now purchase return cargo at destination markets to bring home and sell at live local prices.'
    ] },
    { v: '1.135.0', date: '2026-08-16', changes: [
      'Counties now simulate population growth, carrying capacity, and land migration, scaling tax yields, levies, and market demand.',
      'Land rents and feudal tier progression scale with active settlements, while peaceful AI rulers construct buildings based on technology.'
    ] },
    { v: '1.134.1', date: '2026-08-16', changes: [
      'Directly held counties now gain economic development from productive buildings and lose it to demolition or completed sieges, while AI-governed counties retain yearly drift.',
      'Older saves restore directly held development once from bookmark values and standing buildings.'
    ] },
    { v: '1.134.0', date: '2026-08-16', changes: [
      'Added a map search overlay to quickly find and jump to any settlement, county, duchy, or kingdom.',
      'Map controls now fit compact viewports, and ruler gift sheets return directly to their source.'
    ] },
    { v: '1.133.16', date: '2026-08-16', changes: [
      'The mobile music overlay has been refined to fit comfortably in shallow map views without overlapping active notifications.'
    ] },
    { v: '1.133.15', date: '2026-08-16', changes: [
      'De jure title promotion progress notes in the Land panel now only appear for titles where you hold an active stake.'
    ] },
    { v: '1.133.14', date: '2026-08-16', changes: [
      'Added Basque culture and expanded Mozarab, Berber, and Basque starting communities across Spain in both bookmarks.'
    ] },
    { v: '1.133.13', date: '2026-08-15', changes: [
      'Guard tab rendering when no active life is loaded.'
    ] },
    { v: '1.133.12', date: '2026-08-15', changes: [
      'A settlement holding your buildings, enterprises, or home no longer vanishes from the map when county development declines.',
      'A development decline in your own counties is now reported in the Chronicle.'
    ] },
    { v: '1.133.11', date: '2026-08-15', changes: [
      'Rank details for serfs and commoners now present their home settlement, local ruler, and station context.'
    ] },
    { v: '1.133.10', date: '2026-08-15', changes: [
      'Event toasts on mobile now expand to use available screen width alongside map controls.'
    ] },
    { v: '1.133.9', date: '2026-08-15', changes: [
      'The Work & Enterprises modal has been decluttered by removing redundant explanatory text blocks.'
    ] },
    { v: '1.133.8', date: '2026-08-15', changes: [
      'The map HUD music overlay is now compact and scroll-free on mobile devices.'
    ] },
    { v: '1.133.7', date: '2026-08-15', changes: [
      'The map HUD now features a dedicated music overlay with quick access to soundtrack controls.',
      'The Work & Enterprises view is streamlined with a collapsible filters and sorting section.'
    ] },
    { v: '1.133.6', date: '2026-08-15', changes: [
      'Ruler sheets now combine realm and personal dealings, with linked war notices and each realm’s muster.',
      'Settlement sites stay clear of coasts, and legacy mods retain their named settlement slots.'
    ] },
    { v: '1.133.5', date: '2026-08-15', changes: [
      'Religious offices now respect their historical holder requirements, while secular succession remains distinct.'
    ] },
    { v: '1.133.4', date: '2026-08-15', changes: [
      'Realm ruler sheets now use linked family portraits, courtesy titles, and map-centering character portraits.',
      'Unavailable actions now show their blocking reason without repeated helper text.'
    ] },
    { v: '1.133.3', date: '2026-08-15', changes: [
      'Interface text is larger and clearer, with shorter status messages and Guide links in key management sheets.'
    ] },
    { v: '1.133.2', date: '2026-08-15', changes: [
      'Modal controls and Work selectors now use a more compact, consistent presentation.'
    ] },
    { v: '1.133.1', date: '2026-08-15', changes: [
      'Enterprise catalogues now show exact availability requirements, while idle family businesses explain their staffing problems.'
    ] },
    { v: '1.133.0', date: '2026-08-15', changes: [
      'Settings → Accessibility now offers separate colors for main and helper text, with brighter defaults throughout the interface.',
      'Market controls, side panels, and the mobile map HUD now stay clear and readable across compact layouts.'
    ] },
    { v: '1.132.0', date: '2026-08-14', changes: [
      'Counties can now contain multiple cultural and religious communities, with a local identity chosen for the starting family during character creation.'
    ] },
    { v: '1.131.0', date: '2026-08-14', changes: [
      'County commodity markets now connect local scarcity, historical endowments, trade ventures, and guild charters through the Market lens.'
    ] },
    { v: '1.130.2', date: '2026-08-14', changes: [
      'The barber sheet now keeps its controls usable on short phone screens.'
    ] },
    { v: '1.130.1', date: '2026-08-14', changes: [
      'Royal marriage offers now respect the householdâ€™s station and prestige, preventing implausible matches far above its standing.'
    ] },
    { v: '1.130.0', date: '2026-08-14', changes: [
      'Fortifications now act as strategic strongpoints: build and upgrade them at settlements to block hostile passage and force invading hosts into sieges.'
    ] },
    { v: '1.129.0', date: '2026-08-14', changes: [
      'Craft and Trade guildmasters can now choose permanent specialty paths, with advanced paths shaped by national technology.',
      'Households can now attend bounded market auctions for items, enterprises, and documented county title rights.'
    ] },
    { v: '1.128.0', date: '2026-08-14', changes: [
      'Technology now governs select advanced institutional, charter, and tournament choices while preserving ordinary alternatives.'
    ] },
    { v: '1.127.1', date: '2026-08-14', changes: [
      'Local-government dialogs now show clearer selections and keep confirmation and Back controls in consistent sticky footers.'
    ] },
    { v: '1.127.0', date: '2026-08-14', changes: [
      'Local government now brings town-council motions and appointed Castellan tenures.',
      'Land grants now combine a chosen recipient with a service charter and hereditary, life, or fixed-term tenure.'
    ] },
    { v: '1.126.1', date: '2026-08-14', changes: [
      'Barber controls now keep the portrait fixed, use compact mobile selectors, and separate facial-hair families from their styles.',
      'Beard and moustache designs now have clearer, better-aligned silhouettes.'
    ] },
    { v: '1.126.0', date: '2026-08-14', changes: [
      'Manual land grants can now install eligible adult relatives as county or duchy vassals.'
    ] },
    { v: '1.125.0', date: '2026-08-14', changes: [
      'Visit the barber from Equipment to customize the protagonist’s hair and facial hair.'
    ] },
    { v: '1.124.1', date: '2026-08-13', changes: [
      'Title-screen music controls now sit in the lower-left, with a next button for cycling through all three themes.'
    ] },
    { v: '1.124.0', date: '2026-08-13', changes: [
      'Play now announces when a newer version is ready and offers to save and reload without interrupting the current session.',
      'Event result notices now remain anchored while they fade into the map.'
    ] },
    { v: '1.123.0', date: '2026-08-13', changes: [
      'Social access now follows rank: warm intermediaries can open higher courts, while distant contacts make cultivation, gifts, courtship, and bought intrigue less effective and more costly.'
    ] },
    { v: '1.122.2', date: '2026-08-13', changes: [
      'Marriage searches now offer age-relative prospects, with a fourth young-adult option for protagonists aged forty or older.'
    ] },
    { v: '1.122.1', date: '2026-08-13', changes: [
      'Event result notices now stay anchored inside the map when tutorial notices stack.'
    ] },
    { v: '1.122.0', date: '2026-08-13', changes: [
      'Serf and other commoner lives now face new customary burdens and rare culture-specific slave raids with plunder, captivity, and forced settlement.',
      'Event result notices now appear above the map’s bottom-left edge instead of covering action controls.'
    ] },
    { v: '1.121.1', date: '2026-08-12', changes: [
      'Music now switches immediately from the title theme into gameplay, with compact mobile controls that stay clear of map notices.',
      'Guide hints can now be disabled in Settings.',
      'Chronicle choices and event consequence details now use clearer spacing and omit internal or empty outcome labels.'
    ] },
    { v: '1.121.0', date: '2026-08-12', changes: [
      'Battle-proven founders can now command a patron’s wartime host and earn their first barony through a field victory.'
    ] },
    { v: '1.120.1', date: '2026-08-12', changes: [
      'Marriage searches can now sound out new families every 30 days for the protagonist and each eligible descendant.'
    ] },
    { v: '1.120.0', date: '2026-08-12', changes: [
      'Rival AI kings now keep their crown while they hold land in its kingdom, then fall to their true rank once driven out.'
    ] },
    { v: '1.119.1', date: '2026-08-12', changes: [
      'Event stakes now use side tooltips on desktop and question-mark details on touch and tablet layouts.'
    ] },
    { v: '1.119.0', date: '2026-08-12', changes: [
      'Events now preview their stakes and record exact results in a filterable Chronicle, with touch-friendly details.'
    ] },
    { v: '1.118.3', date: '2026-08-12', changes: [
      'Local lords now keep their own households through friendship and marriage and cannot be hired or directed into household careers.'
    ] },
    { v: '1.118.2', date: '2026-08-12', changes: [
      'Settlement fill now uses more medieval place names and skips modern-only towns across the map.'
    ] },
    { v: '1.118.1', date: '2026-08-12', changes: [
      'The title screen now chooses among Christian, Muslim, and pagan themes, and each theme joins its faith’s in-game soundtrack.'
    ] },
    { v: '1.118.0', date: '2026-08-11', changes: [
      'Hostile intrigue now brings targeted assassination, abduction, blackmail, fabricated charges, and sabotage to Deeds, with accomplices, captives, and evidence hearings.'
    ] },
    { v: '1.117.16', date: '2026-08-11', changes: [
      'Guide More info links now land on the exact documentation section for each topic.'
    ] },
    { v: '1.117.15', date: '2026-08-11', changes: [
      'Every in-game Guide topic now links to the matching GitHub documentation for deeper detail.'
    ] },
    { v: '1.117.14', date: '2026-08-11', changes: [
      'Long-running lives now spend less time on daily simulation, army route planning, autosaves, and Chronicle refreshes.'
    ] },
    { v: '1.117.13', date: '2026-08-11', changes: [
      'A newly gentle house must pass to a true next-generation heir — a child, nephew, or adopted heir — before it can petition for a barony; a sibling who inherits no longer counts.'
    ] },
    { v: '1.117.12', date: '2026-08-10', changes: [
      'The title screen plays its new intro theme again — the soundtrack catalog still pointed at the retired file.'
    ] },
    { v: '1.117.11', date: '2026-08-10', changes: [
      'Background soundtrack now prepares the next song before the current one ends, so locked Android sessions continue across tracks.'
    ] },
    { v: '1.117.10', date: '2026-08-10', changes: [
      'Background music now stays active through Android screen locks and loop boundaries, with lock-screen controls and playback recovery.'
    ] },
    { v: '1.117.9', date: '2026-08-10', changes: [
      'A new Music setting can keep the soundtrack, including the title theme, playing when the game loses focus instead of pausing it.'
    ] },
    { v: '1.117.8', date: '2026-08-10', changes: [
      'County borders no longer stretch across straits and seas — Tangier keeps no Spanish shore, Mecca no Nubian coast, and counties everywhere hold to their own side of the water. A few settlements moved to the county they really belong to.'
    ] },
    { v: '1.117.7', date: '2026-08-10', changes: [
      'The Papacy & College deed now appears only for those who deal with the Church — landed rulers, monks and priests, bishops, and cardinals — instead of every Catholic serf.'
    ] },
    { v: '1.117.6', date: '2026-08-10', changes: [
      'New games let you choose the exact settlement you were born in: pick a county and the map zooms in so you can tap a town or village — or take the county seat. Shared start codes remember the choice.'
    ] },
    { v: '1.117.5', date: '2026-08-10', changes: [
      'Settlements whose real-world names are modern now go by their older names instead — Jaffa for Tel Aviv, Constantinople-era names across Anatolia, Königsberg and Memel on the Baltic, and over a hundred more.'
    ] },
    { v: '1.117.4', date: '2026-08-10', changes: [
      'Coastal settlements no longer hang over the waterline at close zoom, and Venice now sits on its own lagoon island.',
      'Sovereign capitals stand out: a gold star rides beside the capital county’s name on the map, and the Land tab tells you when a county is its realm’s capital.',
      'Real settlement names that carried modern district numbers now use their historical names instead.'
    ] },
    { v: '1.117.3', date: '2026-08-09', changes: [
      'Settlements now use real place names and locations — nearly three thousand towns and villages from the GeoNames database fill every county, alongside the curated historical sites.'
    ] },
    { v: '1.117.2', date: '2026-08-09', changes: [
      'Counties grow more settlements as they develop — six or seven in the most developed lands — and generated villages now spread across the county instead of clustering around its head.'
    ] },
    { v: '1.117.1', date: '2026-08-09', changes: [
      'Settlements are easier to read on the map: names sit beneath clearer house, town, and city emblems at close zoom, county land and borders render smoothly, and the map zooms much further in. Settlement names in the Land tab now open that settlement and center the map on its county.',
      'The Guide gains a Back button when opened from another dialog, and Close simply dismisses it.',
      'Music downloads now show their progress anywhere, and a finished download posts a toast instead of reopening the downloads window over the game.'
    ] },
    { v: '1.117.0', date: '2026-08-08', changes: [
      'Towns, castles, abbeys, and other settlements now appear as shape-coded markers on the map at close zoom — tap one to inspect the site and its holders. Around 140 historical settlements are authored across the 867 and 1066 starts.'
    ] },
    { v: '1.116.4', date: '2026-08-08', changes: [
      'Realm map color and fill opacity now live in Settings, and modal content keeps clear of its scrollbars.'
    ] },
    { v: '1.116.3', date: '2026-08-08', changes: [
      'Realm and map-filter selections now preserve political colors, with customizable outlines and a realm-and-demesne summary on the Self tab.'
    ] },
    { v: '1.116.2', date: '2026-08-08', changes: [
      'Trade guild officers once again require Lettered and Learning 6.'
    ] },
    { v: '1.116.1', date: '2026-08-08', changes: [
      'The itch build now ships the complete soundtrack and follows the same contextual folk, court, and war selection as hosted play.'
    ] },
    { v: '1.116.0', date: '2026-08-08', changes: [
      'Added dedicated Muslim and pagan folk, court, and war soundtrack banks, with a tighter Christian track selection.'
    ] },
    { v: '1.115.1', date: '2026-08-07', changes: [
      'The Land tab now groups realm, county, and development details into responsive cards, with long explanations stacked for easier reading on desktop and mobile.'
    ] },
    { v: '1.115.0', date: '2026-08-07', changes: [
      'The soundtrack now includes dedicated court and war music, follows wars involving the player’s realm without interrupting the current song, and pauses while the game is unfocused. Quick playback controls are available beside the song title and inside its details.',
      'Main-menu actions now have distinct icons.'
    ] },
    { v: '1.114.0', date: '2026-08-07', changes: [
      'Added an optional contextual soundtrack with remembered title controls, cached Opus playback, and downloadable offline music banks. Compact Settings now hides desktop keyboard controls.'
    ] },
    { v: '1.113.4', date: '2026-08-07', changes: [
      'Council dismissals and punishments now leave the intended office vacant instead of immediately moving the removed magnate into another seat.'
    ] },
    { v: '1.113.3', date: '2026-08-07', changes: [
      'Faith details now recount each branch’s origin, lineage, doctrine, and authority, while newly founded faiths no longer inherit a Pope or Caliph unless they explicitly retain the office. Election, privilege, debt, family, and exceptional-courtship dialogs now use consistent exits and safer confirmation focus.'
    ] },
    { v: '1.113.2', date: '2026-08-06', changes: [
      'Submitting a shared start code with Enter no longer reopens New Game over character creation.'
    ] },
    { v: '1.113.1', date: '2026-08-06', changes: [
      'Faith relationships now shape Standing: shared and related faiths begin warmer, foreign faiths guarded, and explicitly hostile faiths sharply opposed.'
    ] },
    { v: '1.113.0', date: '2026-08-06', changes: [
      'Guild officers and guildmasters now win fixed-term elections, while charters can require confirmation of great Council offices and organized groups can demand durable privileges.'
    ] },
    { v: '1.112.0', date: '2026-08-06', changes: [
      'AI rulers now pursue long-term aims, maintain political relationships, and make bounded approaches, while managed relatives develop ambitions and can hold family offices.'
    ] },
    { v: '1.111.0', date: '2026-08-06', changes: [
      'Faiths can now fracture into new reform movements that spread through families and realms, reshape diplomacy and war, and persist in saves and mods.'
    ] },
    { v: '1.110.6', date: '2026-08-06', changes: [
      'Hosted play analytics now use clearer campaign and active-play events, with one campaign resume counted per page.'
    ] },
    { v: '1.110.5', date: '2026-08-06', changes: [
      'Rome is reserved for the Pope and can no longer be granted as a personal Bishopric.'
    ] },
    { v: '1.110.4', date: '2026-08-05', changes: [
      'First-party play analytics now distinguish starts, returns, engagement, succession, and completed sagas without sending names, seeds, or save contents.'
    ] },
    { v: '1.110.3', date: '2026-08-05', changes: [
      'Technology and realm automation controls now appear only for roles that can use them, while locked household choices still name their national prerequisite.'
    ] },
    { v: '1.110.2', date: '2026-08-05', changes: [
      'Defaults now show their path to distraint, can be settled directly, and end in station-specific manor forfeiture, serfdom, or labor service.'
    ] },
    { v: '1.110.1', date: '2026-08-04', changes: [
      'Practitioners now provide their intended household protection, and Bailiffs gain Standing with the local authority even without a direct liege.'
    ] },
    { v: '1.110.0', date: '2026-08-04', changes: [
      'Literacy now opens Administration, Medicine, and Scholarship career trees with professional examinations, specialist work, and family treatises. Advanced Trade guild leadership also requires letters.'
    ] },
    { v: '1.109.1', date: '2026-08-04', changes: [
      'Governance vassal rows are more compact, and county autobuild now handles a fully reserved domain cleanly.'
    ] },
    { v: '1.109.0', date: '2026-08-04', changes: [
      'Management screens now keep their place after nested actions, with reservations that protect land, people, items, and projects from automatic or batch choices. Governance also offers a reviewed domain-cleanup proposal when holdings exceed the limit.'
    ] },
    { v: '1.108.0', date: '2026-08-03', changes: [
      'The First steps checklist grows into a full tutorial for a new life: staged tracks now walk through the daily loop, making a living, and starting a family, joined by short scripted story events, tab nudges, and first-look intro sheets on the Land, Network, and Kin tabs.'
    ] },
    { v: '1.107.2', date: '2026-08-03', changes: [
      'Petitioning your liege for title now grants land inside the realm — never your liege’s seat or his last county — and only a king or emperor can raise you to duke: a duke’s man who gathers a duchy’s lands keeps them as a claim until he answers to the crown or stands alone.'
    ] },
    { v: '1.107.1', date: '2026-08-03', changes: [
      'The First steps checklist now disappears as soon as its final task is completed.'
    ] },
    { v: '1.107.0', date: '2026-08-03', changes: [
      'A new life now opens with a dismissible First steps checklist atop the Deeds tab that walks through the daily loop once, plus one-line hints the first time their moment arrives.',
      'Reaching a new rank or vocation now briefs you on a small focused sheet with a link into the Guide, instead of opening the whole Guide.'
    ] },
    { v: '1.106.1', date: '2026-08-03', changes: [
      'The Deeds tab now hides what your station cannot use: serfs no longer see Coin & Credit (unless the family holds debts or pawnable goods) or the ongoing-commitments ledger, and Technology appears only at landed rank.'
    ] },
    { v: '1.106.0', date: '2026-08-03', changes: [
      'Rank can now be lost as well as won: a dignity that outlives its lands slowly lapses, a beaten ruler may kneel to the victor or be captured for ransom, and a defiant vassal can be attainted and lose his fief.',
      'Debt now has teeth: a common family that cannot pay can be distrained of its goods and bound back to the land, and raiders burning your home parish may drive you to trade freedom for a lord’s protection.'
    ] },
    { v: '1.105.2', date: '2026-08-02', changes: [
      'A peddler’s stock now matches your station and your purse — a serf is shown mostly common gear and a wealthy house finer wares, with the rare glimpse of a piece plainly not made for your station.'
    ] },
    { v: '1.105.1', date: '2026-08-01', changes: [
      'Standing figures on the equipment and death screens stand taller with truer proportions, staged against a darker backdrop that lets faces and cloth stand out.'
    ] },
    { v: '1.105.0', date: '2026-08-01', changes: [
      'The Estates now debate a whole catalog of policies — subsidies, scutage, levy relief, market charters, confirmations of custom, and wartime authorizations — with each political bloc lobbying and voting its own posture.'
    ] },
    { v: '1.104.4', date: '2026-08-01', changes: [
      'Orchards no longer require Seed Selection, and a Press House now earns half again as much when your household also runs an Orchard in the same province.'
    ] },
    { v: '1.104.3', date: '2026-08-01', changes: [
      'Portraits now paint at your screen’s full resolution, so faces and full-figure dolls look sharp on phones and high-DPI displays.'
    ] },
    { v: '1.104.2', date: '2026-08-01', changes: [
      'Internal reorganization of the interface code into four files. Nothing changes in play.'
    ] },
    { v: '1.104.1', date: '2026-08-01', changes: [
      'The Guide now opens on the selected topic reliably and its search also matches what each skill affects, war catalogue filters properly hide filtered targets, and collapsing a family tree branch hides that branch again.'
    ] },
    { v: '1.104.0', date: '2026-08-01', changes: [
      'An aging family head can now retire and hand the house to an adult heir, unwed siblings at home can be put to work in careers and enterprises, new games offer a choice of starting family ages, and the house can be renamed from the family screen.'
    ] },
    { v: '1.103.0', date: '2026-08-01', changes: [
      'Gentry and landed lords now receive invitations to jousting tournaments in the dry seasons — ride in the joust or melee, wager on the champion, or simply attend as the host’s guest.'
    ] },
    { v: '1.102.0', date: '2026-07-31', changes: [
      'Portraits are redrawn in the illustrated Court style: every character is a unique painted face with real hair, beards, headwear, and marks of age and health, and the equipment screen shows gear worn on the full figure with hand weapons in side panels.'
    ] },
    { v: '1.101.4', date: '2026-07-31', changes: [
      'Female rulers across the map now use proper female titles — Sultana, Emira, Duchess, Khatun, and the like — instead of male forms like Sultan or Emir.'
    ] },
    { v: '1.101.3', date: '2026-07-31', changes: [
      'Families past a safe record size pause new kin weddings and births so saving keeps working, and extreme fertility can no longer make every kin birth a certainty.'
    ] },
    { v: '1.101.2', date: '2026-07-31', changes: [
      'Character, technology, enterprise, building, and item details now list their terms as compact rows instead of boxed tables.'
    ] },
    { v: '1.101.1', date: '2026-07-31', changes: [
      'The Guide now keeps search results, full topic explanations, and role orientations together in one expandable screen.'
    ] },
    { v: '1.101.0', date: '2026-07-31', changes: [
      'Wars now track recent battles, troop losses, campaign effects, and live logistics, with new personal, host, and whole-war events.'
    ] },
    { v: '1.100.0', date: '2026-07-31', changes: [
      'Settings now offers configurable action shortcuts, while family trees, conquest targets, and enterprise lists gain navigation, filtering, grouping, and sorting tools.'
    ] },
    { v: '1.99.0', date: '2026-07-31', changes: [
      'Mods can now customize technology domains, traditions, caps, and the default bookmark.'
    ] },
    { v: '1.98.1', date: '2026-07-31', changes: [
      'The Guide now explains wars, claims, aggression, and sieges, with a direct link from the conquest picker.'
    ] },
    { v: '1.98.0', date: '2026-07-31', changes: [
      'Independent rulers can now declare Wars of Aggression without a claim after reviewing the political costs and unrest their conquest will cause.'
    ] },
    { v: '1.97.0', date: '2026-07-31', changes: [
      'A new searchable Guide explains skills, roles, family and inheritance, settlements, and technology from the screens where those rules matter.',
      'One-time role orientations now introduce newly unlocked responsibilities and useful first steps.'
    ] },
    { v: '1.96.5', date: '2026-07-31', changes: [
      'Save files now store realm courts more compactly while restoring the same characters, families, and national knowledge.'
    ] },
    { v: '1.96.4', date: '2026-07-31', changes: [
      'Realm courts now recover missing household members when opened and continue past malformed heirs instead of leaving a throne stalled.'
    ] },
    { v: '1.96.3', date: '2026-07-31', changes: [
      'Court houses with qualifying Crown or Mercantile commitments now keep those allegiances ahead of broader Magnate affinities.'
    ] },
    { v: '1.96.2', date: '2026-07-31', changes: [
      'Realm courts now preserve thrones, pledges, and child accessions correctly, while Papal households and yearly family cleanup stay bounded.'
    ] },
    { v: '1.96.1', date: '2026-07-30', changes: [
      'The Land tab’s Notable folk list now shows each ruler’s portrait instead of their realm crest.',
      'Political court ordering and narrow-screen Estates lobbying controls now stay consistent.'
    ] },
    { v: '1.96.0', date: '2026-07-30', changes: [
      'Reigning dynasties now keep their ruler, consort, and heirs as full characters, with portraits, character sheets, and identity preserved through succession.',
      'Baronial county modifiers and Estates sessions begun while travelling now apply to the correct home seat.'
    ] },
    { v: '1.95.0', date: '2026-07-30', changes: [
      'Political blocs now reveal court alliances, influence, and vote forecasts in Governance and Network. Estates motions now use bloc campaigning and influence-weighted votes.'
    ] },
    { v: '1.94.0', date: '2026-07-30', changes: [
      'Field armies now cross water according to national transport capacity and seafaring technology, with route and crossing details shown when orders are issued.'
    ] },
    { v: '1.93.6', date: '2026-07-30', changes: [
      'Family names, marriage terms, stepchildren, career histories, Guild Standing, and enterprise staffing now follow consistent household rules. Large-list returns and building previews no longer disturb focus or play state.'
    ] },
    { v: '1.93.5', date: '2026-07-30', changes: [
      'Ongoing commitments no longer repeats the daily focus on desktop, while its mobile focus shortcut now opens the top of the focus list.'
    ] },
    { v: '1.93.4', date: '2026-07-30', changes: [
      'The Deeds panel now keeps daily focuses together, collapses ongoing commitments from their heading, and lets players hide beginner path hints.'
    ] },
    { v: '1.93.3', date: '2026-07-30', changes: [
      'Governance now uses compact section tabs and a denser vassal ledger on desktop and mobile.'
    ] },
    { v: '1.93.2', date: '2026-07-29', changes: [
      'Work & Enterprises now returns to the exact managed enterprise, while list browsing and fresh-game intrigue state remain stable.'
    ] },
    { v: '1.93.1', date: '2026-07-29', changes: [
      'Household standard details now present the current state and next upgrade in a shorter, clearer layout.'
    ] },
    { v: '1.93.0', date: '2026-07-29', changes: [
      'Council and Estates stories now leave visible county consequences through trade, service, roads, custom, and local grievances.'
    ] },
    { v: '1.92.0', date: '2026-07-29', changes: [
      'Intrigue gains five political plots, while foreign-policy directions, pacts, alliances, and ruler succession now produce new diplomatic events.'
    ] },
    { v: '1.91.0', date: '2026-07-29', changes: [
      'Work & Enterprises and Network now use counted, collapsible sections with attention filters and search for large lists.'
    ] },
    { v: '1.90.2', date: '2026-07-29', changes: [
      'Household standards, work outfits, and permanent property now use a compact catalogue with full details available from each row.'
    ] },
    { v: '1.90.1', date: '2026-07-29', changes: [
      'Standing stays synchronized for reigning rulers, and Governance remains stable on narrow screens and older saves.'
    ] },
    { v: '1.90.0', date: '2026-07-29', changes: [
      'Character and ruler sheets now use consistent interaction cards that group available actions, commitments, costs, consequences, and blocked reasons.'
    ] },
    { v: '1.89.0', date: '2026-07-29', changes: [
      'play.fallowborn.com now prepares a complete offline copy after one online visit and can be installed from supported browsers.'
    ] },
    { v: '1.88.0', date: '2026-07-29', changes: [
      'Territorial rulers now have a Governance sheet for realm structure, demesne, vassals, military service, and their Council or Estates.'
    ] },
    { v: '1.87.0', date: '2026-07-29', changes: [
      'Personal, feudal, and diplomatic relationships now use one Standing score and consistent terminology across character, ruler, Council, Estates, and event surfaces.'
    ] },
    { v: '1.86.0', date: '2026-07-29', changes: [
      'Household Plan now offers an optional descendant match assistant that recommends families within saved station and expense limits without making a pledge.'
    ] },
    { v: '1.85.0', date: '2026-07-29', changes: [
      'Each managed character’s Equipment sheet can now preview and apply the strongest available outfit.'
    ] },
    { v: '1.84.2', date: '2026-07-29', changes: [
      'Freeholders can now buy every remaining plot needed for a manor in one reviewed purchase from the land market.'
    ] },
    { v: '1.84.1', date: '2026-07-29', changes: [
      'The Deeds panel’s commitments ledger can now be hidden in Settings, and its Daily focus shortcut places focus choices at the top of the panel.'
    ] },
    { v: '1.84.0', date: '2026-07-29', changes: [
      'Counts and higher rulers can now move their capital and household home once per lifetime from the Land panel.'
    ] },
    { v: '1.83.1', date: '2026-07-29', changes: [
      'Dialogs now keep keyboard focus contained and return it reliably after closing.'
    ] },
    { v: '1.83.0', date: '2026-07-28', changes: [
      'The Deeds panel now gathers ongoing commitments into one responsive ledger with direct links to manage each one.'
    ] },
    { v: '1.82.1', date: '2026-07-28', changes: [
      'Building works now keep county selection visible on mobile so rulers can raise buildings throughout their lands.'
    ] },
    { v: '1.82.0', date: '2026-07-28', changes: [
      'Family enterprises now offer a staffing preview that maximizes seasonal yield while preserving locked assignments.'
    ] },
    { v: '1.81.0', date: '2026-07-28', changes: [
      'Household education policies can now fill empty study focuses and choose the strongest affordable instruction without replacing existing choices.'
    ] },
    { v: '1.80.4', date: '2026-07-28', changes: [
      'Pregnancies now continue across succession, preserving the newborn’s recorded parents and family line.'
    ] },
    { v: '1.80.3', date: '2026-07-28', changes: [
      'Assets and lasting effects now share clear summaries of their costs, benefits, scope, duration, and transfer rules throughout the game.'
    ] },
    { v: '1.80.2', date: '2026-07-28', changes: [
      'Settings can now keep all daily focuses together above the categorized deeds.'
    ] },
    { v: '1.80.1', date: '2026-07-28', changes: [
      'Tutor, enterprise, retainer, and council pickers now show consistent candidate cards with benefits, costs, assignments, and replacement consequences.'
    ] },
    { v: '1.80.0', date: '2026-07-28', changes: [
      'The Network tab now opens a Household Plan ledger for reviewing and managing every living family member and retainer.'
    ] },
    { v: '1.79.0', date: '2026-07-28', changes: [
      'Lay and vocational religious standing now remain visible together, with only the stronger piety yield applied.',
      'Catholic abbots and bishops now receive contested appointments, and bishops govern personal non-hereditary sees with their own income, household, powers, and events.'
    ] },
    { v: '1.78.0', date: '2026-07-28', changes: [
      'Catholic bishops can now become Cardinals, elect Popes under changing historical rules, govern Papal authority and investiture, and confront rival obediences during a schism.'
    ] },
    { v: '1.77.0', date: '2026-07-27', changes: [
      'Raised hosts can now de-muster during ordinary wars, with surviving troops depending on where they stand.',
      'Sunni kings and emperors can now contest a sitting Caliph in an office-only succession war.'
    ] },
    { v: '1.76.0', date: '2026-07-27', changes: [
      'Holy war leaders can now reinforce a live field host with pilgrims, mercenaries, landless cavalry, or adventurers through wartime events.'
    ] },
    { v: '1.75.1', date: '2026-07-27', changes: [
      'Holy war settlement text, temporary modifier labels, and Roadwise guidance now read more clearly.'
    ] },
    { v: '1.75.0', date: '2026-07-27', changes: [
      'Character traits are now grouped as dispositions, formations, reputations, and conditions, with five new traits earned through votes, journeys, war service, rents, and family choices.'
    ] },
    { v: '1.74.0', date: '2026-07-27', changes: [
      'Holy wars now end in settlement councils where vows, service, occupation, rights, and local support shape claims to captured land and sacred-site custody.'
    ] },
    { v: '1.73.0', date: '2026-07-27', changes: [
      'Temporary county and campaign modifiers now make relief, charters, vows, and military conditions visible until their effects expire.'
    ] },
    { v: '1.72.2', date: '2026-07-27', changes: [
      'Rulers who marry during a courtship visit can now abdicate and settle with their spouse or continue as their lawful heir, or defer the choice until the journey ends.'
    ] },
    { v: '1.72.1', date: '2026-07-27', changes: [
      'A generated ruler\'s heraldry and identity card now opens their full character sheet.'
    ] },
    { v: '1.72.0', date: '2026-07-27', changes: [
      'Living rulers can now be cultivated through capital visits, and gifts sent beyond the household’s realm travel by courier with visible delivery or return times.',
      'Gift choices remain readable in narrow dialogs.'
    ] },
    { v: '1.71.1', date: '2026-07-27', changes: [
      'Travel destination and trade venture screens now calculate large route lists faster, while relationship visits and ruler standing labels stay consistent as circumstances change.'
    ] },
    { v: '1.71.0', date: '2026-07-26', changes: [
      'Relationship cultivation and courtship now follow character residence, with personal visits to distant contacts and royal courts.'
    ] },
    { v: '1.70.0', date: '2026-07-26', changes: [
      'Guildmasters can now petition for time-limited monopolies, while barons and higher rulers can grant local charters with enterprise and tax effects.'
    ] },
    { v: '1.69.0', date: '2026-07-26', changes: [
      'Adult freeholders and gentry can now found trade ventures, choose a market, stake, and strategy, then dispatch the venture or accompany it on the road.'
    ] },
    { v: '1.68.0', date: '2026-07-26', changes: [
      'Gentry households can now send young family members to a Noble Academy for advanced lessons, noble connections, and new school events.'
    ] },
    { v: '1.67.0', date: '2026-07-26', changes: [
      'Unmarried grandchildren now join the managed household, with the same education, work, equipment, upkeep, and arranged-marriage controls as children.'
    ] },
    { v: '1.66.0', date: '2026-07-26', changes: [
      'Character and ruler sheets now offer cash and armory gifts, with recipient cooldowns and rank-based ruler prices.'
    ] },
    { v: '1.65.8', date: '2026-07-26', changes: [
      'The Land tab’s Notable folk list now shows the county holder, direct vassals, and liege chain.'
    ] },
    { v: '1.65.7', date: '2026-07-26', changes: [
      'Drawer and dialog exit controls now share consistent bottom-centered footers.',
      'Birthplace selection now advances without a redundant Next step, and fully zoomed-out mobile map dragging stays stable.'
    ] },
    { v: '1.65.6', date: '2026-07-26', changes: [
      'Equipment sheets now center their headings and split character names from the Equipment label on mobile.'
    ] },
    { v: '1.65.5', date: '2026-07-26', changes: [
      'Generic dialogs no longer show a shared Back button in their headers on embedded mobile layouts.'
    ] },
    { v: '1.65.4', date: '2026-07-26', changes: [
      'The Land tab now shows county economic development and its sovereign’s technological development.'
    ] },
    { v: '1.65.3', date: '2026-07-26', changes: [
      'Mobile dialogs and pickers now show complete bottom frames above device safe areas.',
      'Mobile tabs now use full labels without desktop keycap styling.'
    ] },
    { v: '1.65.2', date: '2026-07-26', changes: [
      'National technology research now takes longer across every historical era.'
    ] },
    { v: '1.65.1', date: '2026-07-26', changes: [
      'Desktop panel tabs now fold their keyboard shortcuts into compact keycap labels.'
    ] },
    { v: '1.65.0', date: '2026-07-26', changes: [
      'Technology research now offers automatic cheapest or domain-priority project selection, clearer project details, and faster realm processing.',
      'Later innovations and Patronize Scholars now follow a longer historical research curve.'
    ] },
    { v: '1.64.1', date: '2026-07-26', changes: [
      'Technology screens now open reliably from saved games and restore the correct menu when closed.',
      'Technology details now name concrete gameplay effects, and every prerequisite technology grants a modest direct benefit.'
    ] },
    { v: '1.64.0', date: '2026-07-26', changes: [
      'Technology now follows historical regional adoption and spreads through neighboring realms, alliances, wars, shared traditions, and faith networks.'
    ] },
    { v: '1.63.0', date: '2026-07-26', changes: [
      'Technology now belongs to sovereign nations, with shared research projects and military, economic, and administrative branches.'
    ] },
    { v: '1.62.0', date: '2026-07-26', changes: [
      'Wars now raise household necessity costs and charge seasonal logistics based on the live host’s composition.'
    ] },
    { v: '1.61.0', date: '2026-07-26', changes: [
      'Commoner households can now choose a living standard that shapes their daily expenses, provisions, comfort, health, and standing.'
    ] },
    { v: '1.60.2', date: '2026-07-25', changes: [
      'Holy wars now announce the religious head’s call and the assembled armies’ march through wartime events.'
    ] },
    { v: '1.60.1', date: '2026-07-25', changes: [
      'Mobile Back now returns through previously selected Deeds, Land, Network, and Chronicle panels before leaving the game.'
    ] },
    { v: '1.60.0', date: '2026-07-25', changes: [
      'Crusades and Jihads now gather sovereign camps for field battles and objective sieges, with contribution deciding the territorial partition.'
    ] },
    { v: '1.59.1', date: '2026-07-25', changes: [
      'Wealthier households now protect children from mortality and may improve their health, while childhood fevers offer three paid tiers of care.'
    ] },
    { v: '1.59.0', date: '2026-07-25', changes: [
      'Events, tasks, and livelihoods now follow societal role, with new stories for gentry, lords, and crowned rulers.'
    ] },
    { v: '1.58.0', date: '2026-07-25', changes: [
      'Character sheets now let you cultivate one personal relationship alongside daily work, with deliberate friendship and courtship thresholds and shared gift cooldowns.'
    ] },
    { v: '1.57.0', date: '2026-07-25', changes: [
      'Religious heads can now fall vacant and recover. Faith & Community now offers Papal restoration, Caliphate claims, and absolution after sacrilegious wars.'
    ] },
    { v: '1.56.3', date: '2026-07-25', changes: [
      'Island counties now remain on their own landmasses, restoring Man and removing disconnected coastal fragments.'
    ] },
    { v: '1.56.2', date: '2026-07-25', changes: [
      'Skills can now rise beyond 40, with sharply diminishing advancement after mastery.'
    ] },
    { v: '1.56.1', date: '2026-07-25', changes: [
      'Embedded phone play now shows an in-game Back control for dismissible dialogs, keeping itch fullscreen active.'
    ] },
    { v: '1.56.0', date: '2026-07-25', changes: [
      'Two authored starting dates now let a dynasty begin in Spring 867 or Spring 1066, with historical rulers and bookmark-aware starts, saves, and Observe mode.'
    ] },
    { v: '1.55.0', date: '2026-07-25', changes: [
      'The new Network tab gathers household, personal, guild, vassal, and levy relationships, with paid retainers and continuing office perks.'
    ] },
    { v: '1.54.8', date: '2026-07-25', changes: [
      'Catholicism and Sunni Islam now have centralized heads, styling the rulers of the Papacy as Pope and the Abbasid Caliphate as Caliph.'
    ] },
    { v: '1.54.7', date: '2026-07-25', changes: [
      'Starting county development now reflects the economic landscape of 867, with stronger Abbasid and Nile heartlands and less later-era weight on famous western cities.'
    ] },
    { v: '1.54.6', date: '2026-07-25', changes: [
      'The Work & Enterprises guild ladder now distinguishes Master from Guildmaster.'
    ] },
    { v: '1.54.5', date: '2026-07-25', changes: [
      'Mobile browser Back now steps through drawers, dialogs, and equipment views without undoing game decisions.'
    ] },
    { v: '1.54.4', date: '2026-07-25', changes: [
      'The title screen now keeps its name visible in narrow embedded views.',
      'The Self panel now groups identity details compactly, opens equipment from the portrait, and collapses titles and possessions.'
    ] },
    { v: '1.54.3', date: '2026-07-25', changes: [
      'Desktop scrollbars now use slim bronze styling throughout the game.',
      'The title screen now compacts itself to fit common browser and itch iframe heights without unnecessary scrolling.'
    ] },
    { v: '1.54.2', date: '2026-07-25', changes: [
      'Equipment figures now align boots with legs and place hands around one- and two-handed weapon grips.',
      'Equipment slot pickers now open over the equipment sheet and apply selections without a second confirmation.'
    ] },
    { v: '1.54.1', date: '2026-07-25', changes: [
      'Settlement names in province Land tabs now stay on one line and wrap cleanly between places.',
      'Finance, council, and estates displays now use the broadly supported money icon.'
    ] },
    { v: '1.54.0', date: '2026-07-25', changes: [
      'Journeys now include destination stays with local work, a three-month return gate, and one permanent household move per character life.',
      'A succeeding heir now equips the strongest usable items from the family armory.'
    ] },
    { v: '1.53.2', date: '2026-07-25', changes: [
      'Equipment sheets now list worn bonuses beneath the full figure, and Coin & Credit uses a broadly supported icon.'
    ] },
    { v: '1.53.1', date: '2026-07-25', changes: [
      'Character sheets use compact portraits again, with the full equipment figure opening from an Equip items button on desktop and mobile.'
    ] },
    { v: '1.53.0', date: '2026-07-24', changes: [
      'Household members now wear procedural full-body equipment from a shared family armory, with repeatable quality gear and wearer-specific powers. Death sheets remember the final outfit and battlefield provenance.'
    ] },
    { v: '1.52.0', date: '2026-07-24', changes: [
      'Currency mods can now define single or compound denominations used throughout prices, events, ledgers, and the household purse.'
    ] },
    { v: '1.51.5', date: '2026-07-24', changes: [
      'On touch, event choices accept deliberate taps sooner while still rejecting instant repeated taps.'
    ] },
    { v: '1.51.4', date: '2026-07-24', changes: [
      'Journeys now depart, return, settle, and cancel without province lookup errors.'
    ] },
    { v: '1.51.3', date: '2026-07-24', changes: [
      'Journey departure and cancellation now restore a clock that was running before destination selection.'
    ] },
    { v: '1.51.2', date: '2026-07-24', changes: [
      'Wars now keep every sovereign to one conflict, travel selection stays paused, titles render reliably, and army markers redraw only when their visible state changes.'
    ] },
    { v: '1.51.0', date: '2026-07-24', changes: [
      'A new 🧭 Take to the road deed lets freeholders and gentry set out on a journey — pilgrimage, trade, study, or paid service — traveling county by county across the map over game time, meeting events on the road, before turning back home or settling where they arrive.'
    ] },
    { v: '1.50.0', date: '2026-07-24', changes: [
      'Catholic and Muslim household members can now climb a religious ladder beside their livelihood — a lay path of almsgiving and pilgrimage, or a monk’s or priest’s vocation — and rising to high office (abbot, qadi, bishop, chief qadi) lifts standing and can open the clerical route into gentry and baron.'
    ] },
    { v: '1.49.0', date: '2026-07-24', changes: [
      'Keeping a household now costs coin — resident spouses and children add to seasonal upkeep — and children’s schooling gains paid options (home lessons, charity or merchant schools, personal tutors), each with its own fees and yearly learning odds.'
    ] },
    { v: '1.48.0', date: '2026-07-24', changes: [
      'Dynastic alliances and casus belli: marry into a realm’s ruling house to forge ties and claims — the designated heir’s line can carry a crown to your house — and fabricate claims to justify wars of conquest.'
    ] },
    { v: '1.47.0', date: '2026-07-24', changes: [
      'Petitioning for a barony now needs an established gentle house — an heir must inherit your gentry standing before a lord will grant one.'
    ] },
    { v: '1.46.0', date: '2026-07-24', changes: [
      'Freeholders now buy inherited land plot by plot, earn more from consolidated holdings, and may declare five plots in one settlement a manor.'
    ] },
    { v: '1.45.2', date: '2026-07-24', changes: [
      'Daily focuses now train skills more slowly.'
    ] },
    { v: '1.45.0', date: '2026-07-24', changes: [
      'Rivalries come alive: anger someone enough and they may declare a feud, whose heat escalates toward claims and knives until it is settled — by mediation, oaths, common cause, or a duel — or dies with an heir.'
    ] },
    { v: '1.44.0', date: '2026-07-24', changes: [
      'Coin, credit, and prices arrive: a yearly price index nudges the value of loose coin, and the 💰 Finance sheet lets you take loans, pledge collateral, and back trade ventures. Debt can be inherited, and a king may debase the coin.'
    ] },
    { v: '1.43.0', date: '2026-07-24', changes: [
      'Independent rulers can steer foreign policy — the 🕊 Foreign policy deed sets whether neighboring sovereigns warm to you or sour, within a limited span of attention.'
    ] },
    { v: '1.42.0', date: '2026-07-24', changes: [
      'Livelihoods for the whole household: choose work, apprentice your children, and run fields, workshops, and trading houses with guild rank that opens the grander trades. The Deeds panel is now sorted into collapsible sections.'
    ] },
    { v: '1.41.0', date: '2026-07-24', changes: [
      'A liege’s generosity now runs dry within a lifetime — each grant makes the next far less likely, and a new heir starts fresh.'
    ] },
    { v: '1.40.1', date: '2026-07-24', changes: [
      'Italia now contains the kingdoms of Italy and Sicily, making its imperial crown attainable.'
    ] },
    { v: '1.40.0', date: '2026-07-24', changes: [
      'Barracks and Archery Butts now cost seasonal upkeep too — a barracks’ paid men-at-arms are the dearest of all to keep.'
    ] },
    { v: '1.39.0', date: '2026-07-24', changes: [
      'Several buildings now cost seasonal upkeep, some are limited or can be demolished into ruins, and Raise Next streamlines repeated construction.'
    ] },
    { v: '1.38.0', date: '2026-07-24', changes: [
      'The Estates: vassals sworn to a liege now meet in assembly to vote the terms of service — the liege’s aid and scutage. The 🏛 Estates deed shows your terms and lets you put your own motion before the lords.'
    ] },
    { v: '1.37.0', date: '2026-07-24', changes: [
      'Random treasure keeps its rarity odds however full your hoard grows, and an offered barony can now be declined graciously.'
    ] },
    { v: '1.36.0', date: '2026-07-24', changes: [
      'The Royal Council: crowned rulers govern through five great officers raised from their vassals, each lending real strength. Manage crown authority, schemers, and flatterers from the 🏛 Royal Council deed.'
    ] },
    { v: '1.35.0', date: '2026-07-24', changes: [
      'Armies are a composition now, not a headcount — peasant levy, archers, mercenaries, and a hard core of men-at-arms who punch above their weight. New 🛡 Barracks and 🏹 Archery Butts recruit them, and the Land tab shows what your host is made of.'
    ] },
    { v: '1.34.0', date: '2026-07-24', changes: [
      'A new story for a low-born woman who cuts her hair and follows the man she loves into the war levy in disguise — a year of chapters that teach real martial skill and end on her own terms. Adds humble new armor, the Padded Jack.'
    ] },
    { v: '1.33.0', date: '2026-07-24', changes: [
      'Buildings now rise settlement by settlement within a county, and repeatable capstone innovations arrive. Arms training becomes a man’s road — women instead keep the household or cultivate the court — plus assorted war and revolt fixes.'
    ] },
    { v: '1.32.0', date: '2026-07-24', changes: [
      '💍 Seek a match now offers three families at once — an established house, a peer your own age, and a younger match — and they wait until you choose.'
    ] },
    { v: '1.31.0', date: '2026-07-23', changes: [
      'Every event choice now carries a short hint, new ways to spend piety appear at the temple (including a 🕯 Give alms deed), and the mobile event dialog no longer clips at the bottom.'
    ] },
    { v: '1.30.0', date: '2026-07-23', changes: [
      'Rivals are now your choice — a ⚡ Declare rival button appears when someone’s regard sinks low enough. Plus twice as many names per culture, deeper map zoom with county labels, clearer war guidance, and a 🛑 No more children toggle.'
    ] },
    { v: '1.29.0', date: '2026-07-23', changes: [
      'Tap a settlement in your own county (Land tab) to see the buildings standing there and what each provides, with a button to raise new works.'
    ] },
    { v: '1.28.0', date: '2026-07-23', changes: [
      'Vassals now send a share of their levy to your host, not just taxes, so granting land no longer weakens your army. A new domain limit drains income from counties held over your cap — 🎁 Grant land to vassals to relieve it and still rise in rank.'
    ] },
    { v: '1.27.0', date: '2026-07-23', changes: [
      'Hover or tap your gold, prestige, or piety in the top bar to see what each brings in every season, source by source.'
    ] },
    { v: '1.26.2', date: '2026-07-23', changes: [
      'A very long name no longer breaks the top bar on mobile — it now trims with an ellipsis.'
    ] },
    { v: '1.26.1', date: '2026-07-23', changes: [
      'On mobile, menus and end-of-life screens now fill the screen with a button pinned to the bottom, and the date sits on its own line above your resources.'
    ] },
    { v: '1.26.0', date: '2026-07-23', changes: [
      '⚙ Automation is now four clear choices, your host musters itself the moment war is declared, and you can command it in war — Defensive or Offensive.'
    ] },
    { v: '1.25.3', date: '2026-07-23', changes: [
      'On mobile, the top bar now shows the full date, including the year, beside your name.'
    ] },
    { v: '1.25.2', date: '2026-07-23', changes: [
      'On touch, event choices ignore taps for a moment after the dialog appears, so a stray tap can no longer pick an outcome by accident.'
    ] },
    { v: '1.25.1', date: '2026-07-23', changes: [
      'Fixed the skip and automation time buttons stacking onto two lines in the mobile bar.'
    ] },
    { v: '1.25.0', date: '2026-07-23', changes: [
      'New de jure map filters: the 🗺 button / R key now also paints duchies and kingdoms, and a county panel shows your progress toward its duke, king, and emperor.'
    ] },
    { v: '1.24.0', date: '2026-07-23', changes: [
      'Three field victories no longer force a war to end in tribute — the beaten enemy sends envoys, and you choose to take the silver or press on to the siege.'
    ] },
    { v: '1.23.2', date: '2026-07-23', changes: [
      'Fixed garbled characters on the title-screen menu when the game is served with a non-UTF-8 charset, as on itch.io.'
    ] },
    { v: '1.23.1', date: '2026-07-23', changes: [
      'Report a bug dialog reordered: describe the bug or idea first, then 📋 Copy report, with the links below.'
    ] },
    { v: '1.23.0', date: '2026-07-23', changes: [
      'New ☰ menu button, 🐞 Report a bug: describe the problem and copy a ready-made report to paste on Discord, in an email, or as a GitHub issue.'
    ] },
    { v: '1.22.0', date: '2026-07-23', changes: [
      '📤 Export a life as text and 📥 import it back — a copied save survives storage wipes and moves between devices, and the game now warns when saving is blocked.'
    ] },
    { v: '1.21.1', date: '2026-07-23', changes: [
      'Browser tabs and iOS home-screen shortcuts now show a Fallowborn icon.'
    ] },
    { v: '1.21.0', date: '2026-07-23', changes: [
      'Settings can now switch the game to French, German, Italian, or Spanish — marked AI Preview, with proper names and old saved prose staying English.'
    ] },
    { v: '1.20.2', date: '2026-07-23', changes: [
      'The Play/Pause button now flips to ▶ Play when the game pauses itself, instead of showing a stale Pause.'
    ] },
    { v: '1.20.1', date: '2026-07-23', changes: [
      'On phones the game pauses and autosaves the moment the page loses focus — switching apps no longer lets days run on unseen.'
    ] },
    { v: '1.20.0', date: '2026-07-22', changes: [
      'Low-born lives gain a five-part struggle over common rights, more short stories, and everyday incidents — winning the Old Custom can secure heritable rights or a serf’s freedom.'
    ] },
    { v: '1.19.3', date: '2026-07-22', changes: [
      'The ☰ menu button stays pinned to the top right on portrait phones.'
    ] },
    { v: '1.19.2', date: '2026-07-22', changes: [
      'On portrait phones the four resources move to their own row so gold no longer clips off the edge.'
    ] },
    { v: '1.19.1', date: '2026-07-22', changes: [
      'The Settings dialog picks the speed of days with a single slider instead of five buttons.'
    ] },
    { v: '1.19.0', date: '2026-07-22', changes: [
      'New Game now takes a start seed — paste a friend’s code for their exact world and character, and your own seed shows in the ☰ menu to copy and share.'
    ] },
    { v: '1.18.0', date: '2026-07-22', changes: [
      'New deeds to expand by land: petition for a neighbor’s fief, buy out a weak count, or settle the wasteland — and heirless neighboring counties can now fall to you if your standing wins the scramble.'
    ] },
    { v: '1.17.2', date: '2026-07-22', changes: [
      'Hold F to fast-forward repeatedly, instead of one skip per press.'
    ] },
    { v: '1.17.1', date: '2026-07-22', changes: [
      'On phones the Changelog now sits as a framed panel with a Close button pinned to the bottom.'
    ] },
    { v: '1.17.0', date: '2026-07-22', changes: [
      'Wounds and sicknesses now have names, listed on your character sheet and drawn on your portrait as bandages, cuts, bruises, and a haggard face.'
    ] },
    { v: '1.16.4', date: '2026-07-22', changes: [
      'A large batch of fixes and performance work — real defensive wars against breakaway vassals, more reliable autosaving, steadier touch input on the map, and faster fast-forward among many others.'
    ] },
    { v: '1.16.3', date: '2026-07-22', changes: [
      'Death no longer flashes by at speed: a fatal event is always shown, and the succession screen waits for a deliberate choice.'
    ] },
    { v: '1.16.2', date: '2026-07-22', changes: [
      'Fixed a baron left sworn to a lord who lost his home county — he now answers to the county’s new holder.'
    ] },
    { v: '1.16.1', date: '2026-07-22', changes: [
      'Older saves now name your late parents, instead of “Unrecorded”, above your siblings.'
    ] },
    { v: '1.16.0', date: '2026-07-22', changes: [
      'Name your newborn children: the birth event shows a name field you can edit or reroll.'
    ] },
    { v: '1.15.1', date: '2026-07-22', changes: [
      'Fixed the panels and map bouncing while time runs, and kept the date a fixed width.'
    ] },
    { v: '1.15.0', date: '2026-07-22', changes: [
      'While observing, ☰ → Settings can silence the world-news toasts and hide the Land & Chronicle panel — the map alone on stage.'
    ] },
    { v: '1.14.4', date: '2026-07-22', changes: [
      'Long dialogs — the Changelog and How to Play — now open at the top instead of jumping down to the Close button.'
    ] },
    { v: '1.14.3', date: '2026-07-22', changes: [
      'Your host always marches under a green banner, your war enemy’s under red.'
    ] },
    { v: '1.14.2', date: '2026-07-22', changes: [
      'Hosts stand on a disc of their realm’s color, and a clash shows a ⚔ for the day — battles read at a glance on the map.'
    ] },
    { v: '1.14.1', date: '2026-07-22', changes: [
      'Hosts on the map are drawn on the province they stand in, not mid-road — no more floating in the Channel.'
    ] },
    { v: '1.14.0', date: '2026-07-22', changes: [
      'New Game offers an 👁 Observe mode: no character, no events — watch the centuries flow as realms war, fall, and redraw the map, with the chronicle reporting the whole world.'
    ] },
    { v: '1.13.0', date: '2026-07-22', changes: [
      'The menu gains a Settings dialog with a tap-friendly speed chooser, and the help no longer mislabels −/+ as zoom keys.'
    ] },
    { v: '1.12.0', date: '2026-07-22', changes: [
      'The menu gains a Changelog button and shows the game version at its foot.'
    ] },
    { v: '1.11.1', date: '2026-07-22', changes: [
      'Hosts on the map are easier to tap and re-task, hunting an enemy host tracks it day by day, and fast-forward is quicker.'
    ] },
    { v: '1.11.0', date: '2026-07-22', changes: [
      'New deed: ⚑ Declare independence — a sworn lord or baron with enough prestige can renounce his liege, seize his home county, and fight for his own banner.'
    ] },
    { v: '1.10.0', date: '2026-07-22', changes: [
      'Wars now take the field: realms raise hosts on the map that march province to province and fight where they meet. Muster your own (🚩), march it, and take a county by siege.'
    ] },
    { v: '1.9.0', date: '2026-07-21', changes: [
      'Events now show a card for every character they name — face, house arms, home, allegiance, skills, and traits — so a rival never arrives as a bare name.'
    ] },
    { v: '1.8.0', date: '2026-07-21', changes: [
      'The end screen rolls the dynasty’s dead: every life you played, with years, title, and a parting line from the chronicler.'
    ] },
    { v: '1.7.0', date: '2026-07-21', changes: [
      'Great houses can fall: ignore a rising, a rival’s claim, or a murder plot through three warnings and you lose every acre, dropping to landless gentry.'
    ] },
    { v: '1.6.1', date: '2026-07-20', changes: [
      'A child’s Study focus trains more slowly, and childhood lesson events recur less often.'
    ] },
    { v: '1.6.0', date: '2026-07-20', changes: [
      'The climb is steeper — freedom, manors, baronies, and liege grants all cost more, and lieges grant land more grudgingly. Every culture’s name pool roughly tripled.'
    ] },
    { v: '1.5.0', date: '2026-07-20', changes: [
      'Only gentle households may send a child to be educated by the lord, and a baron raised to a county now answers to the granting lord’s own liege.'
    ] },
    { v: '1.4.0', date: '2026-07-20', changes: [
      'Clicking the dead in the family tree opens their sheet — birth and death years, skills, and traits.'
    ] },
    { v: '1.3.0', date: '2026-07-20', changes: [
      'Clicking your own province now highlights your own realm, and a new map filter (🗺 button or R key) cycles Realm → Mine → Liege.'
    ] },
    { v: '1.2.0', date: '2026-07-20', changes: [
      'The liege’s name in the Deeds banner opens his sheet.'
    ] },
    { v: '1.1.0', date: '2026-07-20', changes: [
      'The title screen shows the game version, and the Changelog opens from it.'
    ] },
    { v: '1.0.0', date: '2026-07-20', changes: [
      'First release.'
    ] }
  ];

  /* Anonymous gameplay events are a progressive enhancement on the official
     play origin only. index.html owns the exact-origin gate and Umami queue;
     this layer owns the small, low-cardinality gameplay vocabulary. */
  const TELEMETRY_MILESTONES = [
    { seconds:60, name:'active-play-reached-1-minute' },
    { seconds:300, name:'active-play-reached-5-minutes' },
    { seconds:900, name:'active-play-reached-15-minutes' },
    { seconds:1800, name:'active-play-reached-30-minutes' },
    { seconds:3600, name:'active-play-reached-60-minutes' }
  ];
  const TELEMETRY_CHECKPOINT_MIN_SECONDS = 60;
  /* Schema 3 adds the play entry id and the system reach counters. */
  const TELEMETRY_SCHEMA = 3;
  /* A periodic checkpoint every five foreground minutes, so an entry whose
     page-hide event is lost still reports its time and counters. */
  const TELEMETRY_PERIODIC_SECONDS = 300;
  /* System reach: one counter per system the player deliberately used in
     this play entry. The key list is fixed, so the payload stays bounded
     and data (including mods) cannot add keys. A use counts only within a
     short window after the player's own pointer or key input, so sheets
     and tabs the game opens by itself are not counted. */
  const TELEMETRY_INPUT_WINDOW_MS = 2000;
  const TELEMETRY_REACH_CAP = 999;
  const TELEMETRY_REACH_KEYS = [
    'use_deeds', 'use_self', 'use_kin', 'use_network', 'use_land', 'use_chronicle',
    'act_realm', 'act_life', 'act_war', 'act_faith', 'act_work', 'act_other',
    'use_finance', 'use_market', 'use_household', 'use_marriage', 'use_intrigue',
    'use_justice', 'use_council', 'use_parliament', 'use_tech', 'use_buildings',
    'use_story', 'use_guide', 'map_army', 'map_place', 'ev_hand', 'ev_auto',
    // new-player guidance (docs/designs/guidance.md)
    'use_goal', 'nudge_seen', 'nudge_used', 'guide_read'
  ];
  const TELEMETRY_TAB_KEYS = {
    actions:'use_deeds', char:'use_self', family:'use_kin',
    network:'use_network', prov:'use_land', log:'use_chronicle'
  };
  const TELEMETRY_DEED_SECTIONS = {
    realm:'act_realm', offices:'act_realm', cities:'act_realm',
    administration:'act_realm', local_kingship:'act_realm', elective_crown:'act_realm',
    life:'act_life', war:'act_war', faith:'act_faith', church_dealings:'act_faith',
    work:'act_work'
  };
  let telemetryInputAt = 0;
  let telemetrySession = null;
  let telemetryTimer = null;
  let telemetryResumeReported = false;
  let newGameTelemetrySeen = null;
  // The deed the player last started in this play entry (G.noteDeedUse).
  let lastStartedDeedId = null;

  const NEW_GAME_TELEMETRY_EVENTS = {
    'starting-date':'new-game-starting-date-viewed',
    'seed-dialog':'new-game-seed-dialog-viewed',
    'beginning':'new-game-beginning-viewed',
    'birthplace':'new-game-birthplace-viewed',
    'character':'new-game-character-viewed'
  };

  function telemetryEnabled() {
    return !!(FB.telemetry &&
      typeof FB.telemetry.enabled === 'function' &&
      FB.telemetry.enabled());
  }

  /* Quick Start ids that once shipped and were later replaced. A campaign
     that began from one keeps that saved origin, so loading it must not
     rewrite the record to unknown. Retired ids are never offered again. */
  const RETIRED_QUICK_START_TELEMETRY = [
    'aed_867', 'freydis_867', 'kahina_867',
    'gormlaith_1066', 'biera_1066', 'ahmad_1066'
  ];

  function normalizedQuickStartTelemetry(value) {
    if (value === 'custom' || value === 'unknown') return value;
    if (RETIRED_QUICK_START_TELEMETRY.indexOf(value) >= 0) return value;
    const definitions = FBDATA.quickStarts || [];
    for (let i = 0; i < definitions.length; i++) {
      if (definitions[i] && definitions[i].id === value) return value;
    }
    return 'unknown';
  }

  /* This compact saved record keeps campaign-origin comparisons valid after
     a reload. Old saves cannot prove how they began, and their first day and
     first event have already happened, so grandfather them without inventing
     activation events. */
  function ensureCampaignTelemetry(s, freshQuickStart) {
    if (!s || !s.player) return null;
    const fresh = typeof freshQuickStart === 'string';
    let record = s.telemetry;
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      record = {
        version:1,
        quickStart:normalizedQuickStartTelemetry(
          fresh ? freshQuickStart : 'unknown'),
        firstDayAdvanced:fresh ? 0 : 1,
        firstEventResolved:fresh ? 0 : 1,
        firstDeedDone:fresh ? 0 : 1,
        firstFocusSet:fresh ? 0 : 1,
        firstPlayPressed:fresh ? 0 : 1
      };
      s.telemetry = record;
    }
    record.version = 1;
    record.quickStart = normalizedQuickStartTelemetry(record.quickStart);
    if (record.firstDayAdvanced !== 0 && record.firstDayAdvanced !== 1) {
      record.firstDayAdvanced = 1;
    }
    if (record.firstEventResolved !== 0 && record.firstEventResolved !== 1) {
      record.firstEventResolved = 1;
    }
    /* Records saved before the first-deed marker existed belong to lives
       whose first deed cannot be dated, so they count it as done. */
    if (record.firstDeedDone !== 0 && record.firstDeedDone !== 1) {
      record.firstDeedDone = 1;
    }
    /* Likewise the first focus and first Play markers (the time loop). */
    if (record.firstFocusSet !== 0 && record.firstFocusSet !== 1) {
      record.firstFocusSet = 1;
    }
    if (record.firstPlayPressed !== 0 && record.firstPlayPressed !== 1) {
      record.firstPlayPressed = 1;
    }
    /* Start codes retain original choices across moves, conversions and heirs.
       They cannot prove whether the player clicked a curated card. Copy only
       bounded setup IDs, never the seed or character name. */
    if (!record.startingLocation && typeof s.seed === 'string') {
      const origin = parseSeedInput(s.seed);
      if (!origin.error && origin.provinceId &&
          (!s.start || !s.start.id || origin.bookmarkId === String(s.start.id))) {
        record.startingLocation = origin.provinceId;
        record.startingCulture = origin.culture;
        record.startingReligion = origin.religion;
        record.scenario = origin.scenario.id;
        record.familyPreset = origin.familyPreset;
      }
    }
    return record;
  }

  function telemetryData(extra) {
    const s = FB.state;
    const data = {
      telemetry_schema:TELEMETRY_SCHEMA,
      game_version:FB.VERSION,
      locale:FB.locale || 'en'
    };
    if (FB.music && FB.music.telemetryState) {
      data.sound_state = FB.music.telemetryState();
    }
    if (s && s.player) {
      data.player_tier = Number(s.player.tier) || 0;
      data.dynasty_generation = Number(s.generation) || 1;
      if (s.telemetry && typeof s.telemetry === 'object') {
        data.quick_start = normalizedQuickStartTelemetry(
          s.telemetry.quickStart);
        const originFields = {
          starting_location:'startingLocation', starting_culture:'startingCulture',
          starting_religion:'startingReligion', scenario:'scenario',
          family_preset:'familyPreset'
        };
        for (const key in originFields) {
          const value = s.telemetry[originFields[key]];
          if (typeof value === 'string' && /^[a-z0-9_]{1,64}$/.test(value)) {
            data[key] = value;
          }
        }
      }
    }
    if (extra) {
      for (const key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) {
          data[key] = extra[key];
        }
      }
    }
    /* Every event inside a play entry names it, so the entry's start,
       milestones, checkpoints and ending join exactly. */
    if (telemetrySession && data.entry_id === undefined) {
      data.entry_id = telemetrySession.id;
    }
    /* Campaign context wins over event-specific fields so every active event
       that names its bookmark also reports the matching current game year.
       Pre-campaign setup events have no state yet and remain intentionally
       bookmark-only. */
    if (s && s.start && s.start.id) {
      data.start_bookmark = String(s.start.id);
      if (s.date && Number.isFinite(Number(s.date.year))) {
        data.game_year = Number(s.date.year);
      } else if (Number.isFinite(Number(s.start.year))) {
        data.game_year = Number(s.start.year);
      }
    }
    return data;
  }

  function trackTelemetry(name, extra) {
    if (!telemetryEnabled() ||
        typeof FB.telemetry.track !== 'function') return false;
    return FB.telemetry.track(name, telemetryData(extra));
  }
  FB.trackTelemetry = trackTelemetry;

  function trackNewGameScreen(screen, extra) {
    const eventName = NEW_GAME_TELEMETRY_EVENTS[screen];
    if (!eventName || !newGameTelemetrySeen || newGameTelemetrySeen[screen]) return;
    newGameTelemetrySeen[screen] = true;
    trackTelemetry(eventName, extra);
  }

  function clearTelemetryTimer() {
    if (telemetryTimer) clearInterval(telemetryTimer);
    telemetryTimer = null;
  }

  function telemetryPulse(now) {
    if (!telemetrySession) return 0;
    const at = typeof now === 'number' ? now : Date.now();
    const elapsed = Math.max(0, Math.min(30000, at - telemetrySession.lastAt));
    telemetrySession.lastAt = at;
    if (!document.hidden && FB.state && FB.state.player &&
        !FB.state.player.dead) {
      telemetrySession.activeMs += elapsed;
    }
    while (telemetrySession.nextMilestone < TELEMETRY_MILESTONES.length &&
        telemetrySession.activeMs >=
          TELEMETRY_MILESTONES[telemetrySession.nextMilestone].seconds * 1000) {
      const milestone = TELEMETRY_MILESTONES[telemetrySession.nextMilestone++];
      trackTelemetry(milestone.name, {
        entry_type:telemetrySession.entryType,
        active_seconds:milestone.seconds
      });
    }
    return Math.floor(telemetrySession.activeMs / 1000);
  }

  function beginTelemetrySession(entryType) {
    /* Re-reading a save inside one uninterrupted resumed session is still
       the same foreground play entry. Preserve its active clock so the one
       campaign-resumed denominator continues to match its milestones. */
    if (entryType === 'resumed-campaign' && telemetryResumeReported &&
        telemetrySession && telemetrySession.entryType === entryType) {
      telemetrySession.lastAt = Date.now();
      return false;
    }
    clearTelemetryTimer();
    telemetrySession = null;
    lastStartedDeedId = null;
    if (!telemetryEnabled()) return false;
    attachTelemetryInput();
    telemetrySession = {
      id:newTelemetryEntryId(),
      entryType:entryType,
      activeMs:0,
      lastAt:Date.now(),
      nextMilestone:0,
      lastCheckpointSeconds:0,
      reach:{},
      lastSheet:'',
      guideRead:{},
      guideReadCount:0
    };
    telemetryResumeReported = entryType === 'resumed-campaign';
    telemetryTimer = setInterval(function () {
      if (G.dayOpen()) return; // the next tick counts this time as well
      const seconds = telemetryPulse();
      if (telemetrySession && seconds - telemetrySession.lastCheckpointSeconds >=
          TELEMETRY_PERIODIC_SECONDS) {
        telemetryCheckpoint('periodic');
      }
    }, 15000);
    return true;
  }

  /* The play entry id: sixteen hex digits, opaque and short-lived. It names
     one entry only, is never saved and is never reused, and it carries no
     seed, name or game state. It comes from the browser's crypto source,
     not the game's seeded random stream, so telemetry cannot change play. */
  function newTelemetryEntryId() {
    const bytes = [];
    const source = window.crypto || window.msCrypto;
    if (source && typeof source.getRandomValues === 'function') {
      const values = new Uint8Array(8);
      source.getRandomValues(values);
      for (let i = 0; i < values.length; i++) bytes.push(values[i]);
    } else {
      /* No crypto source: mix the clocks. Best effort only; the id is
         never game state. */
      let mix = (Date.now() ^ Math.floor((window.performance && performance.now ?
        performance.now() : 0) * 1000)) >>> 0;
      for (let i = 0; i < 8; i++) {
        mix = (Math.imul(mix, 1103515245) + 12345) >>> 0;
        bytes.push(mix >>> 24);
      }
    }
    return bytes.map(function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }

  /* Copies the entry's non-zero reach counters onto an outgoing event. */
  function addReachCounters(target) {
    if (!telemetrySession) return target;
    const reach = telemetrySession.reach;
    TELEMETRY_REACH_KEYS.forEach(function (key) {
      if (reach[key] > 0) target[key] = reach[key];
    });
    /* The guidance the player sees now, read from state: the current goal's
       source and how many opening goals are done. */
    const s = FB.state;
    if (s && s.player && !G.observe) {
      if (FB.ui && FB.ui.currentGoalKind) target.goal_kind = FB.ui.currentGoalKind(s);
      if (FB.openingGoals && FB.openingGoals.completed) target.goals_done = FB.openingGoals.completed(s);
    }
    return target;
  }

  function noteTelemetryInput() { telemetryInputAt = Date.now(); }
  /* The input listeners exist only where telemetry runs: they are attached
     once, by the first play entry that passes the telemetry gate, so other
     origins (itch, file://, test hosts) never carry them. */
  let telemetryInputAttached = false;
  function attachTelemetryInput() {
    if (telemetryInputAttached) return;
    telemetryInputAttached = true;
    ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (type) {
      document.addEventListener(type, noteTelemetryInput, { capture:true, passive:true });
    });
  }

  /* Counts one deliberate use of a system in the current play entry.
     unprompted marks a use the game makes on the player's behalf
     (automated event resolution), which needs no recent input. */
  function noteSystemUse(key, unprompted) {
    if (!telemetrySession || G.observe) return false;
    if (TELEMETRY_REACH_KEYS.indexOf(key) < 0) return false;
    if (!unprompted && Date.now() - telemetryInputAt > TELEMETRY_INPUT_WINDOW_MS) return false;
    const reach = telemetrySession.reach;
    reach[key] = Math.min(TELEMETRY_REACH_CAP, (reach[key] || 0) + 1);
    return true;
  }
  G.noteSystemUse = function (key) { return noteSystemUse(key, false); };
  G.noteEventResolution = function (automated) {
    return noteSystemUse(automated ? 'ev_auto' : 'ev_hand', !!automated);
  };
  G.noteTabUse = function (name) {
    return Object.prototype.hasOwnProperty.call(TELEMETRY_TAB_KEYS, name) &&
      noteSystemUse(TELEMETRY_TAB_KEYS[name], false);
  };
  /* A sheet counts when it opens, not when it redraws: while a modal stays
     open, moving within the same system's sheets counts once. */
  G.noteSheetUse = function (key) {
    if (!telemetrySession) return false;
    const modal = document.getElementById('genmodal');
    const open = !!modal && !modal.classList.contains('hidden');
    if (open && telemetrySession.lastSheet === key) return false;
    if (!noteSystemUse(key, false)) return false;
    telemetrySession.lastSheet = key;
    return true;
  };
  /* A what-now nudge appearing is the game's doing, so it counts without
     recent input; following one is the player's. */
  G.noteNudgeShown = function () { return noteSystemUse('nudge_seen', true); };
  G.noteNudgeUsed = function () { return noteSystemUse('nudge_used', false); };
  /* A Guide entry the player opened: each entry once per play entry, at
     most TELEMETRY_GUIDE_READ_CAP entries, only after the player's own
     input. source is link (a sheet's Guide button or another in-game
     link), search (expanded while a search was typed) or browse. An id or
     category that is not a plain slug (possible only from a mod) is sent
     as unlisted. */
  const TELEMETRY_GUIDE_READ_CAP = 20;
  const TELEMETRY_GUIDE_SOURCES = ['link', 'search', 'browse'];
  function telemetrySlug(value) {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value) ?
      value : 'unlisted';
  }
  G.noteGuideEntry = function (id, category, source) {
    if (!telemetrySession || G.observe || typeof id !== 'string' || !id) return false;
    const read = telemetrySession.guideRead;
    if (Object.prototype.hasOwnProperty.call(read, id) ||
        telemetrySession.guideReadCount >= TELEMETRY_GUIDE_READ_CAP) return false;
    if (!noteSystemUse('guide_read', false)) return false;
    read[id] = 1;
    telemetrySession.guideReadCount++;
    trackTelemetry('guide-entry-opened', {
      entry_type:telemetrySession.entryType,
      active_seconds:telemetryPulse(),
      guide_entry:telemetrySlug(id),
      guide_category:telemetrySlug(category),
      guide_source:TELEMETRY_GUIDE_SOURCES.indexOf(source) >= 0 ? source : 'browse'
    });
    return true;
  };
  /* A deed or focus the player starts counts under its theme section;
     a section outside the fixed list (a new or modded one) is act_other.
     It also restarts the what-now nudge's count of days without one, and
     a deed (not a focus) is remembered for FB.noteDeedCompleted. */
  G.noteDeedUse = function (action) {
    if (FB.ui && FB.ui.noteDeedActivity) FB.ui.noteDeedActivity();
    if (action && typeof action.id === 'string' && FB.deeds &&
        FB.deeds.action(action.id) === action) lastStartedDeedId = action.id;
    const defaults = FBDATA.deedSectionDefaults || {};
    const section = action && (action.section || action.group) || defaults.theme;
    const key = Object.prototype.hasOwnProperty.call(TELEMETRY_DEED_SECTIONS, section) ?
      TELEMETRY_DEED_SECTIONS[section] : 'act_other';
    return noteSystemUse(key, false);
  };

  function telemetryCheckpoint(reason) {
    if (!telemetrySession) return;
    const activeSeconds = telemetryPulse();
    if (activeSeconds <= telemetrySession.lastCheckpointSeconds) return;
    if (reason !== 'page-hide' && telemetrySession.lastCheckpointSeconds > 0 &&
        activeSeconds - telemetrySession.lastCheckpointSeconds <
          TELEMETRY_CHECKPOINT_MIN_SECONDS) return;
    telemetrySession.lastCheckpointSeconds = activeSeconds;
    const extra = {
      entry_type:telemetrySession.entryType,
      active_seconds:activeSeconds,
      checkpoint_reason:reason
    };
    if (FB.state && FB.state.date) extra.game_year = FB.state.date.year;
    trackTelemetry('active-play-checkpoint', addReachCounters(extra));
  }

  /* The ending summary carries the entry id and its counters, since the
     session is gone by the time the ending event is sent. */
  function endTelemetrySession() {
    if (!telemetrySession) return null;
    const summary = addReachCounters({
      entry_type:telemetrySession.entryType,
      active_seconds:telemetryPulse(),
      entry_id:telemetrySession.id
    });
    clearTelemetryTimer();
    telemetrySession = null;
    return summary;
  }

  function noteCampaignActivation(field, eventName, extra) {
    const s = FB.state;
    if (!s || !s.player || G.observe) return false;
    const record = ensureCampaignTelemetry(s);
    if (!record || record[field]) return false;
    record[field] = 1;
    const data = {
      entry_type:telemetrySession ? telemetrySession.entryType : 'unknown',
      active_seconds:telemetryPulse()
    };
    if (extra) {
      for (const key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) {
          data[key] = extra[key];
        }
      }
    }
    trackTelemetry(eventName, data);
    return true;
  }

  G.noteFirstEventResolved = function (automated) {
    return noteCampaignActivation(
      'firstEventResolved', 'first-event-resolved', {
        resolution_mode:automated ? 'automated' : 'manual'
      });
  };

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) telemetryCheckpoint('page-hidden');
    else telemetryPulse();
  });
  window.addEventListener('pagehide', function () {
    telemetryCheckpoint('page-hide');
  });

  function refreshOfflineStatus() {
    const note = document.getElementById('offline-status');
    let ready = false;
    try {
      ready = FB.platform.isPlay && 'serviceWorker' in navigator &&
        !!navigator.serviceWorker.controller;
    } catch (error) {
      ready = false;
    }
    if (!note) return;
    note.classList.toggle('hidden', !ready);
    if (ready) note.textContent = FB.T('Game available offline');
  }

  const HOSTED_UPDATE_CHECK_MS = 5 * 60 * 1000;
  const HOSTED_UPDATE_MIN_GAP_MS = 60 * 1000;
  let hostedWorkerRegistration = null;
  let hostedWorkerController = null;
  let hostedUpdateAvailable = false;
  let hostedUpdateLastCheck = 0;

  function loadedHostedBuildKey() {
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].getAttribute('src') || '';
      if (!/(^|\/)js\/main\.js(?:[?#]|$)/.test(src)) continue;
      const version = /[?&]v=([^&#]+)/.exec(src);
      if (!version) return FB.VERSION;
      try { return decodeURIComponent(version[1]); } catch (error) { return version[1]; }
    }
    return FB.VERSION;
  }
  const hostedPageBuildKey = loadedHostedBuildKey();

  function noteHostedBuild(buildKey) {
    if (!FB.platform.isPlay || !buildKey ||
        String(buildKey) === hostedPageBuildKey || hostedUpdateAvailable) return false;
    const banner = document.getElementById('update-banner');
    if (!banner) return false;
    hostedUpdateAvailable = true;
    banner.classList.remove('hidden');
    return true;
  }
  G.noteHostedBuild = noteHostedBuild;

  function saveAndReloadHostedUpdate() {
    const button = document.getElementById('update-reload');
    if (button) button.disabled = true;
    if (FB.state && FB.state.player && !FB.state.player.dead && !G.observe) {
      /* An older deferred autosave must land before the current synchronous
         snapshot, or pagehide could overwrite the newer state during reload. */
      if (FB.save.flushPending) FB.save.flushPending();
      FB.save.toSlot('auto', function (ok) {
        if (ok) window.location.reload();
        else if (button) button.disabled = false;
      });
      return true;
    }
    window.location.reload();
    return true;
  }

  const hostedReloadButton = document.getElementById('update-reload');
  if (hostedReloadButton) {
    hostedReloadButton.addEventListener('click', saveAndReloadHostedUpdate);
  }

  function requestHostedBuildKey(worker) {
    if (!worker || typeof worker.postMessage !== 'function') return;
    try { worker.postMessage({ type:'fallowborn-build-key-request' }); } catch (error) {}
  }

  function hostedControllerChanged() {
    const current = navigator.serviceWorker.controller;
    refreshOfflineStatus();
    if (hostedWorkerController && current && current !== hostedWorkerController) {
      requestHostedBuildKey(current);
    }
    if (current) hostedWorkerController = current;
  }

  function checkHostedUpdate() {
    if (!hostedWorkerRegistration || hostedUpdateAvailable || document.hidden ||
        typeof hostedWorkerRegistration.update !== 'function') return;
    const now = Date.now();
    if (now - hostedUpdateLastCheck < HOSTED_UPDATE_MIN_GAP_MS) return;
    hostedUpdateLastCheck = now;
    hostedWorkerRegistration.update().catch(function () {
      /* Being offline is ordinary; the current complete shell keeps running. */
    });
  }

  /* Offline refresh belongs only to the first-party hosted surface. A failed
     registration is progressive-enhancement failure and must not stop boot. */
  if (FB.platform.isPlay && 'serviceWorker' in navigator) {
    try {
      hostedWorkerController = navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('message', function (event) {
        const data = event.data;
        if (!data || data.type !== 'fallowborn-build-key-response') return;
        noteHostedBuild(data.buildKey);
      });
      navigator.serviceWorker.addEventListener('controllerchange', hostedControllerChanged);
      navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none'
      }).then(function (registration) {
        hostedWorkerRegistration = registration;
        hostedControllerChanged();
        checkHostedUpdate();
        setInterval(checkHostedUpdate, HOSTED_UPDATE_CHECK_MS);
      }).catch(function () {
        /* Ordinary online play remains available without the offline shell. */
      });
      window.addEventListener('focus', checkHostedUpdate);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) checkHostedUpdate();
      });
    } catch (error) {
      /* Older or restricted browsers may reject registration synchronously. */
    }
  }
  refreshOfflineStatus();

  function $(id) { return document.getElementById(id); }

  /* ================= scenarios ================= */
  /* Compatibility aliases for console helpers and older integrations. The
     public authored source and runtime-mod surface are the FBDATA tables. */
  G.SCENARIOS = FBDATA.startScenarios;
  G.FAMILY_PRESETS = FBDATA.familyPresets;

  const START_TIER_NAMES = ['{Term:serf}', 'Freeholder', 'Gentry', '{Term:baron}'];

  /* A scenario is offered where its data allows: an optional bookmarkIds
     list and an optional eras list, matched against the bookmark's era. */
  function scenarioOffered(scenario, bookmarkId) {
    if (!scenario || scenario.hidden && !FBDATA.reviewOpenStarts || !FB.bookmarkAvailable(bookmarkId)) return false;
    const bookmark = FB.bookmark(bookmarkId);
    return !!bookmark && FB.startRuntimeReport(scenario, bookmark).available;
  }

  function scenarioUnlocked(scenario, bookmarkId) {
    if (!scenario) return false;
    const selected = bookmarkId || FB.activeBookmarkId || FBDATA.defaultBookmark;
    if (!scenarioOffered(scenario, selected)) return false;
    if (scenario.alwaysUnlocked || FBDATA.reviewOpenStarts) return true;
    return !FB.startProgression ||
      FB.startProgression.isTierUnlocked(scenario.tier);
  }

  /* A scenario may limit and relabel its family shapes: familyPresets maps
     the allowed preset ids, in picker order, to optional authored name,
     diff and desc labels. The first allowed shape is the default. */
  function scenarioFamilyPresets(scenario) {
    const limited = scenario && scenario.familyPresets;
    if (!limited) return FBDATA.familyPresets;
    return Object.keys(limited).map(familyPresetById).filter(Boolean);
  }

  function familyPresetLabel(scenario, preset, field) {
    const authored = scenario && scenario.familyPresets &&
      scenario.familyPresets[preset.id];
    return authored && authored[field]
      ? FB.dataText(null, null, 'scenario', scenario.id, scenario,
        'familyPresets.' + preset.id + '.' + field, {})
      : FB.dataText(null, null, 'familyPreset', preset.id, preset, field, {});
  }

  function scenarioUnlockText(scenario, startCode) {
    const station = FB.T(START_TIER_NAMES[Math.min(3, scenario.tier)] || '{Term:baron}');
    if (startCode) {
      return FB.T(
        'That beginning is locked. Reach {station} in any life to use this start code.',
        { station:station });
    }
    return FB.T('Reach {station} in any life to unlock this beginning.', {
      station:station
    });
  }

  /* Starting-family presets: a small authored set of age/household shapes,
     picked on the character screen and carried in the start code's optional
     seventh part. 'standard' must stay exactly the historical start, so every
     extra RNG draw a richer preset needs runs only for that preset, in a
     fixed order after the shared parents/siblings. Ages are authored fields,
     never player-edited; every preset keeps the protagonist an adult (>= 16)
     and leaves siblings and/or children behind as heirs. */
  function familyPresetById(id) {
    return FBDATA.familyPresets.filter(function (p) { return p.id === id; })[0] || null;
  }

  /* ================= seeds =================
     A start is reproducible because G.start re-seeds the RNG from the seed
     string before initPolitics and character generation draw on it — see
     docs/designs/seeds.md. Two shareable forms:
     - world seed: any text normalized to A-Z0-9 (fresh ones are base36)
     - start code: SEED-BOOKMARK-SCENARIO-PROVINCE-SEX-NAME[-FAMILYPRESET[-SETTLEMENT[-CULTURE.RELIGION]]]
       (a birthplace settlement slot rides as an eighth part, always behind an
       explicit preset part; a non-principal community rides as a ninth part)
       (legacy five-part codes imply bookmark 867; the family preset part is
       omitted for the standard start) */

  // a fresh seed is one-time seed initialization — the legitimate Math.random use
  function freshSeed() {
    return ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0).toString(36).toUpperCase();
  }

  /* The peoples this start may belong to: its own origins, or the county's. */
  function startCommunities(province) {
    return FB.startOrigins(G.pending && G.pending.scenario, province.id) || FB.provinceCommunities(province);
  }

  function provinceCommunity(province, cultureId, religionId) {
    const communities = startCommunities(province);
    for (const community of communities) {
      if (community.culture === cultureId && community.religion === religionId) {
        return community;
      }
    }
    return communities[0] || null;
  }

  function communityLabel(community) {
    const culture = FB.cultureOf(community.culture);
    const religion = FB.religionOf(community.religion);
    return FB.renderKey('culture.' + community.culture + '.name.default',
      { text:culture.name }, {}) + ' · ' +
      FB.renderKey('religion.' + community.religion + '.name.default',
        { text:religion.name }, {});
  }

  function startCodeName(name) {
    return (name || '').replace(/-/g, '').replace(/\s+/g, '_');
  }

  function seedCode(seed, bookmarkId, scenId, provId, sex, name, presetId,
      settlementIdx, cultureId, religionId, province) {
    const n = startCodeName(name);
    const code = seed + '-' + bookmarkId + '-' + scenId + '-' + provId + '-' + sex + '-' + n;
    const nonPrincipal = province &&
      (cultureId !== province.culture || religionId !== province.religion);
    if (nonPrincipal) {
      return code + '-' + (presetId && presetId !== 'standard' ? presetId : 'standard') +
        '-' + (settlementIdx > 0 ? settlementIdx : 0) + '-' +
        cultureId + '.' + religionId;
    }
    /* a chosen birthplace beyond the county seat adds an eighth part — the
       settlement slot — and always spells the preset part before it so the
       split stays aligned. The standard family start at the county seat takes
       no extra parts, so old five/six/seven-part codes keep spelling — and
       reproducing — the exact same start */
    if (settlementIdx > 0) {
      return code + '-' + (presetId && presetId !== 'standard' ? presetId : 'standard') +
        '-' + settlementIdx;
    }
    return presetId && presetId !== 'standard' ? code + '-' + presetId : code;
  }

  /* parse what a player pasted: a full start code, a bare world seed, or an
     error to show inline. Five- through nine-part shapes must validate as
     codes — silently falling back to a bare seed would hand them another
     world. */
  function parseSeedInput(raw) {
    const txt = (raw || '').trim();
    if (!txt) return { error: 'Paste a start code or world seed first.' };
    const parts = txt.split('-');
    if (parts.length >= 5) {
      const bad = 'That start code doesn’t parse — check it was copied whole.';
      if (parts.length < 5 || parts.length > 9) return { error: bad };
      const seed = parts[0].toUpperCase().replace(/[^A-Z0-9]/g, '');
      const legacy = parts.length === 5;
      const bookmarkId = legacy ? '867' : parts[1].toLowerCase();
      let bookmark;
      try { bookmark = FB.bookmark(bookmarkId); }
      catch (error) { return {error:FB.bookmarkUnavailableReason(bookmarkId)}; }
      if (bookmark && !FB.bookmarkAvailable(bookmarkId)) {
        return { error: FB.bookmarkUnavailableReason(bookmarkId) };
      }
      const scenarioPart = legacy ? 1 : 2;
      const provincePart = legacy ? 2 : 3;
      const sexPart = legacy ? 3 : 4;
      const namePart = legacy ? 4 : 5;
      const scen = FBDATA.startScenarios.map(function (row) { return FB.startIdentity(row,bookmark); }).filter(function (s) {
        return s && s.id === parts[scenarioPart].toLowerCase() &&
          scenarioOffered(s, bookmarkId) &&
          (!s.fixedProvinceId || s.fixedProvinceId === parts[provincePart].toLowerCase());
      })[0];
      const prov = bookmark && bookmark.provinces.filter(function (p) {
        return p.id === parts[provincePart].toLowerCase();
      })[0];
      const sex = parts[sexPart].toLowerCase();
      const name = parts[namePart].replace(/_/g, ' ').trim();
      if (!seed || !scen || !prov || !FB.startProvinceAllowed(scen, bookmark, prov.id) || (sex !== 'm' && sex !== 'f') ||
          !name || (!scen.characterName && name.length > (scen.mobilePrincipal ? 40 : 20)) ||
          scen.characterName && name !== startCodeName(scen.characterName).replace(/_/g, ' ')) return { error: bad };
      if (scen.sex && sex !== scen.sex) {
        return { error: 'That start code pairs a scenario and a sex that don’t go together.' };
      }
      /* an optional seventh part names a starting-family preset; an eighth
         (which always carries an explicit preset part before it) is the
         birthplace settlement slot. A ninth names one exact authored county
         community. The slot is validated as a number here and clamped to the
         county's visible settlements once the bookmark is active. */
      let familyPreset = 'standard';
      if (!legacy && parts.length >= 7) {
        familyPreset = parts[6].toLowerCase();
        if (scenarioFamilyPresets(scen).indexOf(familyPresetById(familyPreset)) < 0) {
          return { error: bad };
        }
      }
      let settlementIdx = FB.startSettlementIndex(scen, bookmark);
      if (!legacy && parts.length >= 8) {
        if (!/^\d+$/.test(parts[7])) return { error: bad };
        settlementIdx = parseInt(parts[7], 10);
      }
      let cultureId = (scen.rulerRealmId || scen.existingPerson || scen.originalPrincipal || scen.mobilePrincipal) ? scen.startCulture : prov.culture;
      let religionId = (scen.rulerRealmId || scen.existingPerson || scen.originalPrincipal || scen.mobilePrincipal) ? scen.startReligion : prov.religion;
      const origins = FB.startOrigins(scen, prov.id);
      if (origins) { cultureId = origins[0].culture; religionId = origins[0].religion; }
      if (!legacy && parts.length === 9) {
        const identity = parts[8].toLowerCase().split('.');
        if (identity.length !== 2 || !identity[0] || !identity[1]) return { error: bad };
        /* A ruler start keeps its court identity, which need not be a resident
           community; seedCode spells it whenever it differs from the county's. */
        const courtIdentity = (scen.rulerRealmId || scen.existingPerson || scen.originalPrincipal || scen.mobilePrincipal) &&
          identity[0] === scen.startCulture && identity[1] === scen.startReligion;
        if (!courtIdentity && !origins && !Array.isArray(prov.communities)) return { error: bad };
        const authored = courtIdentity ? { culture:identity[0], religion:identity[1] } :
          (origins || prov.communities).filter(function (community) {
            return community.culture === identity[0] &&
              community.religion === identity[1];
          })[0];
        if (!authored) return { error: bad };
        cultureId = authored.culture;
        religionId = authored.religion;
      }
      if ((scen.rulerRealmId || scen.existingPerson || scen.originalPrincipal || scen.mobilePrincipal) && (cultureId !== scen.startCulture || religionId !== scen.startReligion || settlementIdx !== FB.startSettlementIndex(scen, bookmark))) return { error:bad };
      return {
        seed:seed, bookmarkId:bookmarkId, scenario:scen,
        provinceId:prov.id, sex:sex, name:scen.characterName || name, familyPreset:familyPreset,
        settlementIdx:settlementIdx, culture:cultureId, religion:religionId
      };
    }
    const bare = txt.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!bare) return { error: 'That seed has no usable letters or digits.' };
    return { seed: bare };
  }

  /* ================= boot ================= */
  // Local diagnostics only. The URL flag includes navigation in the first
  // report; console enablement measures subsequent actions in this page.
  const loadTiming = G.loadTiming = FB.loadTiming = (function () {
    var enabled = localTimingAllowed() && (window.FB_LOAD_TIMING === true || /(?:^|[?&])loadTiming=1(?:&|$)/.test(window.location.search));
    var active = null, painting = null, history = [], serial = 0;
    function now() { return window.performance.now(); }
    function copy(value) { return JSON.parse(JSON.stringify(value)); }
    function measure(label, work, receiver, args) {
      var session = active || painting;
      if (!session) return work.apply(receiver,args || []);
      var entry = {started:now(),children:0};
      session.stack.push(entry);
      try { return work.apply(receiver,args || []); }
      finally {
        var elapsed = now() - entry.started;
        session.stack.pop();
        if (session.stack.length) session.stack[session.stack.length - 1].children += elapsed;
        else session.workMs += elapsed;
        var row = session.rows[label] || (session.rows[label] = {label:label,calls:0,totalMs:0,selfMs:0,maxMs:0});
        row.calls++; row.totalMs += elapsed; row.selfMs += Math.max(0,elapsed - entry.children);
        row.maxMs = Math.max(row.maxMs,elapsed);
      }
    }
    function wrap(object, key, label, completes, ticket) {
      if (!object || typeof object[key] !== 'function') return;
      var original = object[key], session = active;
      function wrapped() {
        if (active !== session) return original.apply(this,arguments);
        var name = typeof label === 'function' ? label(arguments) : label, value, failure;
        try {
          value = measure(name,original,this,arguments);
          if (ticket && value && typeof value.publish === 'function') wrap(value,'publish','Publish ' + name);
          return value;
        } catch (error) { failure = error; throw error; }
        finally {
          if (completes) finish(failure ? 'error' : value === false ? 'rejected' : 'ready',failure);
        }
      }
      object[key] = wrapped;
      session.restore.push(function () { if (object[key] === wrapped) object[key] = original; });
    }
    function install() {
      function source(prefix) { return function (args) { return prefix + (args[0] && args[0].bookmark && args[0].bookmark.id || 'shared'); }; }
      wrap(FB.bookmarkCompositions,'reviewSource',source('Review source '),false,true);
      wrap(FB.bookmarkCompositions,'prepareSource',source('Prepare source '),false,true);
      wrap(FB.bookmarkSources,'prepareSetup','Prepare selected bookmark');
      [
        [FB.mods,'prepareComposition','Composition validation'],[FB.mods,'applyStored','Mods and baseline snapshot'],
        [FB.mods,'sig','Mod signature'],[FB.mods,'prepareUnmodded','Configure unmodded campaign'],[FB.stories,'compile','Compile story catalogue'],
        [FB.stories,'load','Load stories'],[FB.stories,'seal','Seal stories'],[FB.stories,'start','Initialize campaign stories'],
        [FB,'validateBookmarkWorld','Validate world'],[FB,'validateBookmark','Validate bookmark and revisions'],
        [FB,'startRequirementReports','Batched start requirements'],[FB,'startRuntimeReport','Start eligibility'],
        [FB.mods,'startDefinitionFaults','Start schema'],[FB.titleIds,'normalizeMod','Normalize mod titles'],
        [FB.titleIds,'normalizeBookmark','Normalize world titles'],[FB,'validateTechnologyData','Validate technologies'],
        [FB,'configureReligions','Configure faiths'],[FB,'configureCultures','Configure cultures'],
        [FB,'finalizeLocale','Finalize locale'],[FB,'indexEventMessages','Index event messages'],
        [FB,'initPolitics','Initialize politics'],[FB,'initializeOpeningInfrastructure','Initialize opening infrastructure'],
        [FB,'ensurePopulationState','Initialize population'],[FB,'ensureMarket','Initialize markets'],
        [FB,'treasuryInitialize','Initialize treasuries'],[FB,'mobileInitialize','Initialize mobile realms'],
        [FB,'ensureSettlementLordships','Initialize settlement lordships'],[FB,'ensureLocalInstitutions','Initialize local institutions'],
        [FB.production,'initialize','Initialize production'],[FB.ui,'refresh','Refresh interface'],
        [FB.ui,'showGame','Show game interface'],[FB.ui,'wire','Wire interface'],[FB.map,'init','Initialize map canvas'],
        [FB.map,'fitView','Fit map view'],[FB.map,'centerOn','Center map view'],
        [FB.save,'autosave','Request autosave'],[FB.save,'restore','Restore saved state'],[FB.save.v4,'migrate','Save preflight']
      ].forEach(function (row) { wrap(row[0],row[1],row[2]); });
      wrap(G,'start','Create campaign',true);
      wrap(G,'startObserve','Create observer world',true);
    }
    function initialScriptResources() {
      var scripts = Object.create(null), count = 0;
      Array.prototype.forEach.call(document.scripts,function (script) {
        if (!script.src) return;
        scripts[script.src] = script.getAttribute('src').split(/[?#]/)[0]; count++;
      });
      var resources = window.performance.getEntriesByType ? window.performance.getEntriesByType('resource') : [];
      var rows = resources.filter(function (row) { return scripts[row.name]; }).map(function (row) {
        return {path:scripts[row.name],durationMs:row.duration,startMs:row.startTime,responseEndMs:row.responseEnd};
      });
      return {scriptCount:count,resourceCount:rows.length,
        latestResponseEndMs:rows.reduce(function (last,row) { return Math.max(last,row.responseEndMs); },0),
        slowestResources:rows.sort(function (a,b) { return b.durationMs - a.durationMs; }).slice(0,10)};
    }
    function begin(kind, details, navigation) {
      if (!enabled || !localTimingAllowed() || active) return false;
      var started = now();
      var bookmarkId = details && details.bookmarkId || FB.state && FB.state.start.id || FB.activeBookmarkId;
      active = {id:++serial,kind:kind,details:Object.assign({contentReadyAtStart:!!G.contentReady || !!(G.campaignReady && G.campaignReady(bookmarkId)),
        allCataloguesReadyAtStart:!!G.contentReady},details),started:navigation ? 0 : started,
        rows:Object.create(null),stack:[],workMs:0,phases:[],restore:[]};
      if (navigation) {
        active.phases.push({label:'Navigation and initial scripts',started:0,ended:started});
        var startup = FB.bookmarkSources && FB.bookmarkSources.takeStartupTiming && FB.bookmarkSources.takeStartupTiming();
        if (startup) { active.rows = startup.rows; active.workMs = startup.workMs; }
        // Resource durations include fetch/queue/cache time, not script CPU.
        // Concurrent downloads overlap; do not add their durations together.
        active.initialScripts = initialScriptResources();
      }
      install();
      function failed(event) { finish('error',event.error || new Error(event.message || 'Load failed.')); }
      window.addEventListener('error',failed);
      active.restore.push(function () { window.removeEventListener('error',failed); });
      return true;
    }
    function phase(label) {
      if (!active) return null;
      var entry = {label:label,started:now(),ended:null};
      active.phases.push(entry);
      return entry;
    }
    function endPhase(entry) { if (entry && entry.ended === null) entry.ended = now(); }
    function finish(status, error) {
      if (!active) return;
      var session = active, ready = now(); active = null;
      session.restore.reverse().forEach(function (restore) { restore(); });
      // Queued drawing and autosave work runs after constructor readiness.
      // Keep its explicit hooks separate from preparation and restore all
      // temporary wrappers now, as before.
      var paint = {rows:Object.create(null),stack:[],workMs:0};
      if (status === 'ready') painting = paint;
      function rows(bucket) {
        return Object.keys(bucket.rows).map(function (key) { return bucket.rows[key]; })
          .sort(function (a,b) { return b.selfMs - a.selfMs; });
      }
      function publish() {
        var ended = now(), readyMs = ready - session.started;
        if (painting === paint) painting = null;
        var report = {id:session.id,kind:session.kind,details:session.details,status:status,
          elapsedMs:ended - session.started,readyMs:readyMs,paintWaitMs:ended - ready,
          measuredWorkMs:session.workMs,unattributedMs:Math.max(0,readyMs - session.workMs),
          operations:rows(session),paintOperations:rows(paint),measuredPaintWorkMs:paint.workMs,
          unattributedPaintMs:Math.max(0,ended - ready - paint.workMs),
          phases:session.phases.map(function (row) { return {label:row.label,elapsedMs:(row.ended === null ? ready : row.ended) - row.started,incomplete:row.ended === null}; })};
        if (session.initialScripts) report.initialScripts = session.initialScripts;
        if (error) report.error = String(error.message || error);
        history.push(report);
        history.sort(function (a,b) { return a.id - b.id; });
        if (history.length > 20) history.shift();
        try {
          console.groupCollapsed('[Fallowborn load] ' + report.kind + ': ' + Math.round(report.elapsedMs) + ' ms (' + status + ')');
          console.log(copy(report));
          console.table(report.operations);
          if (report.initialScripts) console.table(report.initialScripts.slowestResources);
          if (report.paintOperations.length) console.table(report.paintOperations);
          console.table(report.phases);
          console.groupEnd();
        } catch (ignored) { /* Diagnostics must never affect loading. */ }
      }
      if (status === 'ready') requestAnimationFrame(function () { setTimeout(publish,0); });
      else publish();
    }
    return {begin:begin,finish:finish,measure:measure,phase:phase,endPhase:endPhase,
      isEnabled:function () { return enabled && localTimingAllowed(); },
      enable:function (value) { if (active) return false; enabled = value === true && localTimingAllowed(); return enabled; },
      reports:function () { return copy(history); },
      current:function () { return active ? {kind:active.kind,details:copy(active.details),elapsedMs:now() - active.started} : null; }};
  })();
  var contentPreparing = false, contentError = null, contentWaiters = [], contentLocaleLoaded = false;
  var campaignContentId = null, campaignContentData = null, campaignPreparing = false;
  G.campaignReady = function (id) {
    return G.contentReady || !!(id && campaignContentId === id && campaignContentData === FBDATA &&
      FB.bookmarkSources.setupId() === id && !FB.mods.count());
  };
  function mapViewCheckpoint() {
    return {zoom:FB.map.zoom,viewX:FB.map.viewX,viewY:FB.map.viewY,selected:FB.map.selected,playerProv:FB.map.playerProv};
  }
  function restoreCampaignView(view) {
    Object.assign(FB.map,view);
    FB.ui.mapDirty(); FB.ui.refresh(); FB.map.request();
  }
  function contentCheckpoint() {
    const data = FBDATA, state = FB.state, world = FB.world, bookmark = FB.activeBookmark;
    const geography = FB.activeGeography, geographyId = FB.activeGeographyId, era = FB.activeEra;
    const bookmarkId = FB.activeBookmarkId, diagnostics = FB.activeBookmarkDiagnostics;
    const restoreSources = FB.bookmarkSources.checkpoint(), english = Object.assign({},FB.englishMessages());
    const ready = G.contentReady, selected = campaignContentId, selectedData = campaignContentData;
    const paused = G.paused, observing = G.observe, rng = FB.getRngState(), uid = FB.getUidCounter();
    const mapView = mapViewCheckpoint();
    return function () {
      FB.balanceLayers.activate(null,null);
      window.FBDATA = data; restoreSources();
      FB.activeBookmark = bookmark; FB.activeBookmarkId = bookmarkId; FB.activeEra = era;
      FB.activeGeography = geography; FB.activeGeographyId = geographyId;
      FB.activeBookmarkDiagnostics = diagnostics; FB.world = world;
      G.SCENARIOS = data.startScenarios;
      FB.invalidateCultureData(); FB.invalidateReligionData(); FB.lexicon.reset(); FB.governments.invalidate();
      FB.stories.publish(FB.stories.compile(data.storyInstances || {}),[]);
      const messages = FB.englishMessages();
      Object.keys(messages).forEach(function (key) { if (!Object.prototype.hasOwnProperty.call(english,key)) delete messages[key]; });
      Object.assign(messages,english);
      FB.balanceLayers.activate(era,bookmark);
      if (bookmark) {
        if (FB.compileEventContent) FB.compileEventContent(era);
        FB.configureReligions(); FB.configureCultures();
        if (FB.indexEventMessages) FB.indexEventMessages();
      }
      if (FB.resetWorldDataCaches) FB.resetWorldDataCaches();
      if (FB.invalidateRealmCache) FB.invalidateRealmCache();
      if (geography) FB.initProjection(geography.gridWidth,geography.bounds);
      if (world && FB.map && FB.map.useWorld) FB.map.useWorld();
      FB.state = state; G.paused = paused; G.contentReady = ready;
      FB.placeNames.adopt(state);
      G.observe = observing; document.body.classList.toggle('observing',!!observing);
      campaignContentId = selected; campaignContentData = selectedData;
      FB.setRngState(rng); FB.setUidCounter(uid);
      if (state) restoreCampaignView(mapView);
    };
  }
  function preparationProgress(fraction, message) {
    $('loadbar').style.width = Math.round(fraction * 100) + '%';
    // This is dynamic status now; locale finalization must not replace it
    // with the loading screen's static initial message.
    $('loadmsg').removeAttribute('data-i18n');
    if (message) $('loadmsg').textContent = message;
  }
  function sourcePreparationMessage(status) {
    if (!status) return FB.T('Loading bookmarks…');
    if (status.stage === 'review') return FB.T('Checking bookmark {bookmark}…', {bookmark:status.bookmarkId});
    if (status.stage === 'publish') return FB.T('Loading bookmark {bookmark}…', {bookmark:status.bookmarkId});
    if (status.stage === 'shared-review') return FB.T('Checking shared content…');
    if (status.stage === 'shared-publish') return FB.T('Loading shared content…');
    if (status.stage === 'finalize' || status.stage === 'complete') return FB.T('Finishing bookmark setup…');
    return FB.T('Preparing bookmarks…');
  }
  function afterPreparationPaint(work) {
    requestAnimationFrame(function () { setTimeout(work,0); });
  }
  function withCampaignLoading(work, fallbackScreen) {
    FB.ui.showScreen('loading');
    preparationProgress(0,FB.T('Creating campaign…'));
    afterPreparationPaint(function () {
      try { work(); }
      catch (error) { loadTiming.finish('error',error); throw error; }
      finally {
        // A rejected constructor may leave its caller's screen in place.
        // Keep the loading screen from trapping that player.
        if (!$('loading').classList.contains('hidden')) FB.ui.showScreen(fallbackScreen);
      }
    });
  }
  function titlePreparationMessage(message) {
    $('title-boot-status').removeAttribute('data-i18n');
    $('title-boot-status').textContent = message;
  }
  function preparationSteps(steps, from, to, done) {
    var index = 0;
    function next() {
      preparationProgress(from + (to - from) * index / steps.length,index < steps.length ? steps[index].message : null);
      if (index === steps.length) { done(null); return; }
      afterPreparationPaint(function () {
        try { steps[index++].work(); }
        catch (error) { done(error); return; }
        next();
      });
    }
    next();
  }
  /* Dated sources outside the eager title set load on demand (see
     data/bookmark_manifest.js). Loaded dates continue synchronously. A
     failed file reports which data could not load and stays retryable. */
  function loadBookmarkDates(ids, done) {
    const sources = FB.bookmarkSources;
    if (!sources || !sources.loadDates || sources.datesLoaded(ids)) { done(null); return; }
    preparationProgress(0,FB.T('Loading bookmark data…'));
    const phase = loadTiming.phase('Load bookmark data');
    sources.loadDates(ids,function (error) {
      loadTiming.endPhase(phase);
      done(error);
    },function (fraction) { preparationProgress(fraction,FB.T('Loading bookmark data…')); });
  }
  G.prepareContent = function (done) {
    if (G.contentReady || contentError) { done(contentError); return; }
    if (campaignPreparing) { done(new Error(FB.T('Content preparation is already in progress.'))); return; }
    contentWaiters.push(done);
    if (contentPreparing) return;
    G.finishOpenDay();
    contentPreparing = true;
    const priorState = FB.state, priorPaused = G.paused;
    const priorMapView = priorState ? mapViewCheckpoint() : null;
    const rollback = priorState ? contentCheckpoint() : null;
    if (priorState) { FB.state = null; G.paused = true; }
    const contentPhase = loadTiming.phase('Complete content preparation');
    function finish(error) {
      if (!error && priorState && !FB.state) {
        FB.activateBookmark(priorState.start.id,function () {},function (activationError) {
          if (activationError) { finish(activationError); return; }
          FB.state = priorState; G.paused = priorPaused;
          FB.placeNames.adopt(priorState);
          restoreCampaignView(priorMapView);
          finish(null);
        },{revision:priorState.start.revision || 'baseline',geography:priorState.start.geography});
        return;
      }
      if (error && rollback) rollback();
      loadTiming.endPhase(contentPhase);
      // A source file that failed to download can be requested again.
      contentError = error && !error.retryable ? error : null;
      G.contentReady = !error;
      if (!error) { campaignContentId = null; campaignContentData = null; }
      contentPreparing = false;
      var callbacks = contentWaiters; contentWaiters = [];
      callbacks.forEach(function (callback) { callback(error || null); });
    }
    preparationProgress(0,FB.T('Preparing bookmarks…'));
    afterPreparationPaint(function () {
      // Mods, authoring and complete publication review every date.
      try { loadBookmarkDates(null,publishAll); }
      catch (error) { finish(error); }
    });
    function publishAll(loadError) {
      if (loadError) { finish(loadError); return; }
      try {
        const sourcesPhase = loadTiming.phase('Publish all source catalogues');
        FB.bookmarkCompositions.publishPending(function (fraction,status) {
          preparationProgress(fraction * 0.8,sourcePreparationMessage(status));
        },function (error) {
          loadTiming.endPhase(sourcesPhase);
          if (error) { finish(error); return; }
          preparationSteps([
            {message:FB.T('Loading stories…'),work:function () { FB.stories.load(); }},
            {message:FB.T('Applying mods…'),work:function () { FB.mods.applyStored(); }},
            {message:FB.T('Preparing stories…'),work:function () { FB.stories.seal(); }},
            {message:FB.T('Preparing faiths and cultures…'),work:function () {
              if (FB.configureReligions) FB.configureReligions();
              if (FB.configureCultures) FB.configureCultures();
              if (FB.indexEventMessages) FB.indexEventMessages();
            }},
            {message:FB.T('Preparing interface…'),work:function () { FB.finalizeLocale(contentLocaleLoaded); }}
          ],0.8,1,finish);
        });
      } catch (error) { finish(error); }
    }
  };
  G.withContent = function (next, screen) {
    if (G.contentReady) { next(); return; }
    FB.ui.closeModal();
    FB.ui.showScreen('loading');
    preparationProgress(0,FB.T('Preparing bookmarks…'));
    G.prepareContent(function (error) {
      if (error) {
        FB.ui.showScreen(FB.state ? null : 'title');
        FB.ui.openModal('Bookmark unavailable', '<div class="gm-body-text"><p>' + FB.esc(error.message) + '</p></div>');
        loadTiming.finish('error',error);
        return;
      }
      // A running campaign returns to the game view, which is showScreen(null).
      if (screen !== undefined) FB.ui.showScreen(screen === 'game' ? null : screen);
      next();
    });
  };
  function prepareCampaignContent(id, done) {
    if (G.campaignReady(id)) { done(null,null); return; }
    if (FB.mods.count() || FB.bookmarkSources.hasPublished()) { G.prepareContent(done); return; }
    if (campaignPreparing || contentPreparing) { done(new Error(FB.T('Content preparation is already in progress.'))); return; }
    G.finishOpenDay();
    const rollback = contentCheckpoint(), phase = loadTiming.phase('Prepare campaign content ' + id);
    campaignPreparing = true;
    // Keep a running life intact in the rollback closure while a different
    // saved date is prepared. No simulation or autosave observes partial data.
    FB.state = null; G.paused = true;
    loadBookmarkDates([id],function (loadError) {
      if (loadError) {
        campaignPreparing = false; loadTiming.endPhase(phase);
        rollback(); done(loadError,rollback);
        return;
      }
      prepareLoadedCampaignContent(id,phase,rollback,done);
    });
  }
  function prepareLoadedCampaignContent(id, phase, rollback, done) {
    preparationSteps([
      {message:FB.T('Checking bookmark {bookmark}…',{bookmark:id}),work:function () { FB.bookmarkSources.prepareSetup(id); }},
      {message:FB.T('Loading stories…'),work:function () { FB.stories.load(); }},
      {message:FB.T('Preparing shared content…'),work:function () { FB.mods.prepareUnmodded(); }},
      {message:FB.T('Preparing stories…'),work:function () { FB.stories.seal(); }},
      {message:FB.T('Preparing faiths and cultures…'),work:function () {
        FB.configureReligions(); FB.configureCultures(); FB.indexEventMessages();
      }},
      {message:FB.T('Preparing interface…'),work:function () { FB.finalizeLocale(contentLocaleLoaded); }}
    ],0,1,function (error) {
      campaignPreparing = false; loadTiming.endPhase(phase);
      if (error) rollback();
      else { campaignContentId = id; campaignContentData = FBDATA; }
      done(error,rollback);
    });
  }
  function withCampaignContent(id, next, failed) {
    FB.ui.closeModal(); FB.ui.showScreen('loading');
    prepareCampaignContent(id,function (error,rollback) {
      if (error) {
        if (failed) failed(error);
        FB.ui.showScreen(FB.state ? null : 'title');
        FB.ui.openModal('Bookmark unavailable','<div class="gm-body-text"><p>' + FB.esc(error.message) + '</p></div>');
        loadTiming.finish('error',error);
        return;
      }
      next(rollback);
    });
  }
  function withBookmarkSetup(id, next) {
    const sources = FB.bookmarkSources;
    if (G.contentReady || sources && sources.setupId && sources.setupId() === id) { next(); return; }
    // Imports may replace shared catalogues and several worlds at once. Their
    // whole-stack gate still precedes setup; bundled dates can review locally.
    if (!sources || !sources.prepareSetup || sources.hasPublished() || FB.mods.count()) { G.withContent(next); return; }
    FB.ui.closeModal();
    FB.ui.showScreen('loading');
    function failed(error) {
      showBookmarks(true);
      FB.ui.openModal('Bookmark unavailable', '<div class="gm-body-text"><p>' + FB.esc(error.message) + '</p></div>');
      loadTiming.finish('error',error);
    }
    loadBookmarkDates([id],function (loadError) {
      if (loadError) { failed(loadError); return; }
      preparationSteps([
        {message:FB.T('Checking bookmark {bookmark}…', {bookmark:id}),work:function () { sources.prepareSetup(id); }},
        {message:FB.T('Preparing faiths and cultures…'),work:function () { FB.configureReligions(); FB.configureCultures(); }},
        {message:FB.T('Preparing interface…'),work:function () { FB.finalizeLocale(contentLocaleLoaded); }}
      ],0,1,function (error) {
        if (error) { failed(error); return; }
        next();
      });
    });
  }
  function prepareCampaignStart(next, screen) {
    const id = G.pending && G.pending.bookmarkId || FB.activeBookmarkId;
    withCampaignContent(id,function () {
      if (FB.activeBookmarkId === id && FB.world) { FB.ui.showScreen(screen); next(); return; }
      activatePendingBookmark(id,function () { FB.ui.showScreen(screen); next(); });
    });
  }
  function loadDeferredUi(done) {
    if (FB.ui && FB.ui.showMenu) { done(null); return; }
    const source = $('ui-modals-source');
    const script = document.createElement('script');
    script.src = source && source.href ? source.href : 'js/ui_modals.js';
    script.setAttribute('data-deferred-ui', 'modals');
    script.onload = function () { done(null); };
    script.onerror = function () {
      done(new Error(FB.T('The interface could not be prepared. Reload to try again.')));
    };
    document.head.appendChild(script);
  }

  /* ===== Figures and garments: figure files loader =====
     The figure-only scripts of docs/designs/characters.md (the lazy
     boundary) are not part of boot. Their index.html anchors only name
     them, so the deployment stamp and the offline precache list reach them
     as they reach js/ui_modals.js. FB.paintPaperDoll asks for them on the
     first figure paint: they load one after another in this order, from
     file:// and from any origin, and a later paint finds them ready. */
  const FIGURE_FILES = ['portrait_anatomy', 'portrait_poses', 'portrait_figure', 'portrait_carry'];
  const figureLoad = { status:'idle', next:0, waiting:[], requests:0 };
  function figureFilesReady() {
    // Present without a request: a page that carries the scripts itself.
    return !!(FB.portraitFigure && FB.portraitAnatomy && FB.figurePose &&
      (!figureLoad.requests || figureLoad.next >= FIGURE_FILES.length));
  }
  function figureFileUrl(name) {
    const anchors = document.querySelectorAll('a[data-figure-source]');
    for (let i = 0; i < anchors.length; i++) {
      if (anchors[i].getAttribute('data-figure-source') === name && anchors[i].href) return anchors[i].href;
    }
    return 'js/' + name + '.js';
  }
  function finishFigureLoad(error) {
    const waiting = figureLoad.waiting;
    figureLoad.waiting = [];
    figureLoad.status = error ? 'failed' : 'ready';
    waiting.forEach(function (callback) { callback(error); });
  }
  function loadFigureFile(index) {
    if (index >= FIGURE_FILES.length) { finishFigureLoad(null); return; }
    const script = document.createElement('script');
    script.src = figureFileUrl(FIGURE_FILES[index]);
    script.setAttribute('data-deferred-figure', FIGURE_FILES[index]);
    script.onload = function () { figureLoad.next = index + 1; loadFigureFile(index + 1); };
    script.onerror = function () {
      if (script.parentNode) script.parentNode.removeChild(script);
      finishFigureLoad(new Error('The figure files could not be loaded.'));
    };
    figureLoad.requests++;
    document.head.appendChild(script);
  }
  FB.figureFiles = {
    ready:function () { return figureFilesReady(); },
    status:function () { return figureFilesReady() ? 'ready' : figureLoad.status; },
    requests:function () { return figureLoad.requests; },
    load:function (done) {
      const callback = typeof done === 'function' ? done : function () {};
      if (figureFilesReady()) { callback(null); return; }
      figureLoad.waiting.push(callback);
      if (figureLoad.status === 'loading') return;
      figureLoad.status = 'loading';
      loadFigureFile(figureLoad.next);
    }
  };
  /* ===== end figure files loader ===== */

  function waitForFullStyles(done) {
    const link = $('full-stylesheet');
    if (!link || link.getAttribute('data-ready') === 'true') { done(null); return; }
    if (link.getAttribute('data-error') === 'true') {
      done(new Error(FB.T('The interface styles could not be loaded. Reload to try again.')));
      return;
    }
    function finish(error) {
      link.removeEventListener('load', loaded);
      link.removeEventListener('error', failed);
      done(error);
    }
    function loaded() { finish(null); }
    function failed() {
      finish(new Error(FB.T('The interface styles could not be loaded. Reload to try again.')));
    }
    link.addEventListener('load', loaded);
    link.addEventListener('error', failed);
  }

  function resolveMusicChoiceShell() {
    const root = document.documentElement;
    root.classList.remove('music-choice-pending');
    root.classList.add('music-choice-resolved');
    const choice = $('music-choice');
    if (choice) {
      choice.classList.add('hidden');
      choice.querySelectorAll('button').forEach(function (button) {
        button.disabled = true;
      });
    }
  }

  function finishTitleBoot() {
    refreshTitle();
    FB.ui.showScreen('title');
    resolveMusicChoiceShell();
    if (FB.music) FB.music.showTitle();
  }

  function readyTitleShell() {
    initializeReturningPlayerOnboarding();
    FB.map.init($('map'));
    FB.ui.wire();
    wireMenus();
    refreshTitle();
    // Saves that finish loading after the title opened must still offer Continue.
    FB.save.onLateStorage = function () { if (!FB.state) refreshTitle(); };
    FB.ui.showScreen('title');
    document.documentElement.classList.remove('boot-loading');
    $('title').setAttribute('aria-busy', 'false');
    $('title-boot-status').classList.add('hidden');
    document.querySelectorAll('#title button[disabled]').forEach(function (button) {
      button.disabled = false;
    });
    G.bootReady = true;
    loadTiming.finish('ready');
    if (FB.music && FB.music.offerBootChoice(finishTitleBoot)) return;
    finishTitleBoot();
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadTiming.begin('main-menu',{},true);
    // the one legitimate Math.random(): seed the game RNG once at boot, so
    // pre-game draws (random province, name suggestions) differ per visit;
    // loading a save overwrites the state from the file
    FB.seedRng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
    if (FB.music) FB.music.init();
    titlePreparationMessage(FB.T('Loading language…'));
    const localePhase = loadTiming.phase('Load selected locale');
    FB.loadSelectedLocale(function (loaded) {
      loadTiming.endPhase(localePhase);
      // The title needs chrome only. Re-finalize after deferred mods establish
      // their effective English source and the accepted story messages.
      FB.sealChancePolicies();
      FB.stories.sealTypes();
      contentLocaleLoaded = loaded;
      FB.finalizeLocale(loaded);
      titlePreparationMessage(FB.T('Loading interface…'));
      refreshOfflineStatus();
      /* Let the static title shell paint before parsing the large modal sheet.
         New Game and save loading already activate their selected bookmark,
         so the title no longer constructs an unused default world. */
      setTimeout(function () {
        const uiPhase = loadTiming.phase('Load deferred interface script');
        loadDeferredUi(function (error) {
          loadTiming.endPhase(uiPhase);
          if (error) {
            $('title-boot-status').textContent = error.message;
            loadTiming.finish('error',error);
            return;
          }
          titlePreparationMessage(FB.T('Loading interface styles…'));
          const stylePhase = loadTiming.phase('Wait for full stylesheet');
          waitForFullStyles(function (styleError) {
            loadTiming.endPhase(stylePhase);
            if (styleError) {
              $('title-boot-status').textContent = styleError.message;
              loadTiming.finish('error',styleError);
              return;
            }
            titlePreparationMessage(FB.T('Opening saved games…'));
            const storagePhase = loadTiming.phase('Initialize save storage');
            FB.save.initStorage(function () {
              loadTiming.endPhase(storagePhase);
              readyTitleShell();
            });
          });
        });
      }, 0);
    });
  });

  /* the title screen must say which world it will spawn: with mods active
     (bundled or stored), new lives and the map behind the menu are modded ones */
  function refreshTitle() {
    $('title-version').textContent = 'v' + FB.VERSION + (FB.buildLabel ? ' · ' + FB.buildLabel : '');
    const saved = FB.save.read('auto');
    $('btn-continue').classList.toggle('hidden', !saved);
    const note = $('title-mods');
    if (!note) return;
    const names = FB.mods.bundled()
      .filter(function (m) { return FB.mods.isEnabled(m.id); })
      .map(function (m) { return m.name; });
    FB.mods.list().forEach(function (m) { names.push(m.name); });
    if (names.length) {
      note.textContent = FB.T(names.length > 1
        ? '🧩 Mods active: {names}'
        : '🧩 Mod active: {names}', { names: names.join(' · ') });
      note.classList.remove('hidden');
    } else {
      note.classList.add('hidden');
    }
  }

  function wireMenus() {
    $('btn-newgame').addEventListener('click', function () { showNewGame(); });
    $('btn-continue').addEventListener('click', function () { G.loadSlot('auto'); });
    $('btn-load').addEventListener('click', function () { FB.ui.showSaveLoad(false); });
    $('btn-chronicle').addEventListener('click', function () { FB.ui.showChronicleLibrary(); });
    $('btn-mods').addEventListener('click', function () { FB.ui.showMods(); });
    $('btn-settings').addEventListener('click', function () { FB.ui.showSettings(); });
    $('btn-help').addEventListener('click', function () { FB.ui.showHelp(); });
    $('btn-changelog').addEventListener('click', function () { FB.ui.showChangelog(); });
    $('btn-bm-back').addEventListener('click', function () { FB.ui.showScreen('title'); });
    $('btn-bm-seed').addEventListener('click', function () { showSeedInput(); });
    $('btn-ng-back').addEventListener('click', function () { showBookmarks(true); });
    $('btn-pick-back').addEventListener('click', function () {
      /* with a county chosen, Back steps from the settlement stage to the
         province stage instead of leaving the picker. A story start opened
         on its county already, so Back returns to the beginnings. */
      if (G.pickStage === 'settlement' && G.pending && G.pending.provinceId &&
          !storyPlaceIds(G.pending.scenario).length) {
        G.pending.provinceId = null;
        G.pending.settlementIdx = 0;
        G.pickStage = 'province';
        FB.map.select(null);
        FB.map.fitView();
        updatePickInfo();
        return;
      }
      G.pickMode = false;
      G.pickStage = 'province';
      document.body.classList.remove('picking');
      FB.ui.showScreen('newgame', setupRestore('newgame'));
    });
    $('btn-pick-random').addEventListener('click', function () {
      /* settlement stage: the primary button commits the dropdown choice */
      if (G.pickStage === 'settlement' && G.pending && G.pending.provinceId) {
        G.pickSettlement({
          pid:G.pending.provinceId,
          index:G.pending.settlementIdx || 0
        });
        return;
      }
      const cands = FB.world.provs.filter(function (p) {
        return FB.startProvinceAllowed(G.pending && G.pending.scenario, FB.activeBookmark, p.id);
      });
      if (!cands.length) return;
      G.pickProvince(FB.pick(cands));
    });
    $('cg-reroll').addEventListener('click', function () {
      const sex = document.querySelector('input[name=cg-sex]:checked').value;
      $('cg-name').value = FB.randomName(G.pending.culture, sex, null, undefined, G.pending.religion);
    });
    document.querySelectorAll('input[name=cg-sex]').forEach(function (r) {
      r.addEventListener('change', function () {
        $('cg-name').value = FB.randomName(G.pending.culture, r.value, null, undefined, G.pending.religion);
        updateCgStation();
      });
    });
    $('btn-cg-back').addEventListener('click', function () {
      if (existingRulerStart(G.pending && G.pending.scenario))
        showScenarios(true);
      else showPickProv();
    });
    $('btn-cg-start').addEventListener('click', function () { beginCampaignStart(); });
  }

  /* The ordinary path starts at the first real choice. A fresh seed is ready
     before the player chooses a date; shared starts stay available as a
     secondary action on that screen. */
  function showNewGame() {
    newGameTelemetrySeen = {};
    G.pending = { seed:freshSeed() };
    setupReturn = { bookmarks:null, newgame:null };
    showBookmarks();
  }

  /* Back to a setup list returns to the card that was chosen: its scroll
     position and keyboard focus. The lists rebuild on return, so cards are
     found again by their stable bookmark or scenario id. */
  let setupReturn = { bookmarks:null, newgame:null };
  function rememberSetupCard(screen, key) {
    setupReturn[screen] = { scrollTop:$(screen).scrollTop, key:key };
  }
  function setupRestore(screen) {
    const saved = setupReturn[screen];
    if (!saved) return undefined;
    const attr = screen === 'bookmarks' ? 'data-bookmark' : 'data-scenario';
    const focus = [].filter.call($(screen).querySelectorAll('[' + attr + ']'), function (el) {
      return el.getAttribute(attr) === saved.key;
    })[0] || null;
    return { scrollTop:saved.scrollTop, focus:focus };
  }

  /* Shared starts are an advanced path behind the starting-date screen, so
     they do not add a decision to every ordinary new game. Errors show inline
     because toasts live on the hidden game screen. */
  function showSeedInput() {
    trackNewGameScreen('seed-dialog');
    let h = '<div class="gm-body-text"><p>' + FB.esc(FB.T(
      'Paste a shared start code to recreate every choice, or enter a world seed and choose the rest yourself.')) +
      '</p></div>' +
      '<input id="ng-seed" type="text" maxlength="128" placeholder="' +
      FB.esc(FB.T('Paste a start code or world seed')) + '">' +
      '<div id="ng-seed-err" class="hint"></div>' +
      '<div class="gm-list">' +
      '<button class="actionbtn" id="ng-seed-go">🔑 Use this seed</button>' +
      '</div>' +
      '<button class="btn" id="ng-cancel">Cancel</button>';
    FB.ui.openModal('Use a Seed or Start Code', h);
    $('ng-cancel').addEventListener('click', FB.ui.closeModal);
    function useSeed() {
      const value = $('ng-seed').value;
      if (value.trim().split('-').length >= 5) loadTiming.begin('bookmark',{entry:'shared-start-code'});
      const parts = value.trim().split('-'), codeBookmark = parts.length === 5 ? '867' : parts[1] && parts[1].toLowerCase();
      if (!G.contentReady && parts.length >= 5 && parts.length <= 9 &&
          FB.bookmarkSources.setupId() !== codeBookmark &&
          FB.bookmarkSources.menuData(FB.mods.menuDeclarations()).bookmarks.some(function (row) { return row.id === codeBookmark; })) {
        withBookmarkSetup(codeBookmark,function () {
          FB.ui.showScreen('bookmarks');
          showSeedInput(); $('ng-seed').value = value; $('ng-seed-go').click();
        });
        return;
      }
      const r = parseSeedInput($('ng-seed').value);
      if (r.error) { $('ng-seed-err').textContent = FB.T(r.error); loadTiming.finish('rejected'); return; }
      if (r.scenario && !scenarioUnlocked(r.scenario, r.bookmarkId)) {
        $('ng-seed-err').textContent = scenarioUnlockText(r.scenario, true);
        loadTiming.finish('rejected');
        return;
      }
      FB.ui.closeModal();
      if (r.scenario) { // a full start code: straight to the pre-filled details
        G.pending = {
          seed:r.seed, bookmarkId:r.bookmarkId, scenario:r.scenario,
          provinceId:r.provinceId, sex:r.sex, name:r.name,
          familyPreset:r.familyPreset, settlementIdx:r.settlementIdx,
          culture:r.culture, religion:r.religion,
          communityProvinceId:r.provinceId
        };
        activatePendingBookmark(r.bookmarkId, function () {
          G.pending.settlementIdx = clampSettlementIdx(r.provinceId, r.settlementIdx);
          loadTiming.measure('Render character setup',showChargen);
          loadTiming.finish('ready');
        });
      } else {
        G.pending = { seed: r.seed };
        showBookmarks();
      }
    }
    $('ng-seed-go').addEventListener('click', useSeed);
    $('ng-seed').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        /* closeModal restores the title-screen trigger's focus. Consume this
           key before that happens, or the same Enter can activate New Game
           again and reopen its dialog over character creation. */
        e.preventDefault();
        e.stopPropagation();
        useSeed();
      }
    });
  }

  function activatePendingBookmark(id, next) {
    if (!G.contentReady && !(FB.bookmarkSources && FB.bookmarkSources.setupId && FB.bookmarkSources.setupId() === id)) {
      withBookmarkSetup(id,function () { activatePendingBookmark(id,next); });
      return true;
    }
    if (!FB.bookmarkAvailable(id)) {
      showBookmarks(true);
      FB.ui.openModal('Bookmark unavailable', '<div class="gm-body-text"><p>' + FB.esc(FB.bookmarkUnavailableReason(id)) + '</p></div>');
      loadTiming.finish('rejected');
      return false;
    }
    FB.ui.showScreen('loading');
    preparationProgress(0,FB.T('Drawing the known world…'));
    const worldPhase = loadTiming.phase('Activate bookmark ' + id);
    FB.activateBookmark(id, function (frac, msg) {
      preparationProgress(frac,FB.T(msg));
    }, function (error, bookmark) {
      loadTiming.endPhase(worldPhase);
      if (error) {
        FB.ui.showScreen('title');
        FB.ui.openModal('Bookmark unavailable',
          '<div class="gm-body-text"><p>' + FB.esc(error.message) + '</p></div>');
        loadTiming.finish('error',error);
        return;
      }
      G.pending = G.pending || {};
      G.pending.bookmarkId = bookmark.id;
      next();
    });
  }

  function showBookmarks(back) {
    trackNewGameScreen('starting-date');
    const menu = !G.contentReady && FB.bookmarkSources && FB.bookmarkSources.menuData
      ? FB.bookmarkSources.menuData(FB.mods.menuDeclarations()) : null;
    renderQuickStarts(menu);
    const box = $('bookmarklist');
    box.innerHTML = '';
    const bookmarks = menu ? menu.bookmarks : FB.bookmarks(false);
    for (const bookmark of bookmarks) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'scencard bookmark-card';
      el.setAttribute('data-bookmark', bookmark.id);
      /* A date tile is the year, its season and the bookmark's name: the
         first screen after New Game stays scannable. The bookmark's
         description introduces the beginning screen after selection. */
      const season = FB.seasonName(bookmark.date.season);
      const name = FB.L(bookmark.name || bookmark.id);
      el.setAttribute('aria-label', FB.T('{season} {year}: {name}', {
        season:season, year:bookmark.date.year, name:name
      }));
      el.innerHTML = '<span class="bookmark-year">' + FB.esc(String(bookmark.date.year)) +
        '</span><span class="bookmark-season">' + FB.esc(season) +
        '</span><span class="bookmark-name">' + FB.esc(name) + '</span>';
      (function (selected) {
        el.addEventListener('click', function () {
          loadTiming.begin('bookmark',{bookmarkId:selected.id});
          rememberSetupCard('bookmarks', selected.id);
          activatePendingBookmark(selected.id, function () {
            try { loadTiming.measure('Render start picker',showScenarios); }
            catch (error) { loadTiming.finish('error',error); throw error; }
            loadTiming.finish('ready');
          });
        });
      })(bookmark);
      box.appendChild(el);
    }
    const note = $('bookmark-note');
    const warning = FB.mods && FB.mods.bookmarkWarning ? FB.mods.bookmarkWarning() : '';
    note.textContent = warning ? FB.T(warning) : '';
    note.classList.toggle('hidden', !warning);
    FB.ui.showScreen('bookmarks', back ? setupRestore('bookmarks') : undefined);
  }

  /* The setup line naming where a start begins. A chosen birthplace, or a
     known person's own (bornHere:true), reads as Birthplace; a ruler, or a
     mobile principal who leads the opening coalition, rules from it; any
     other known person only starts there. */
  FB.startPlaceText = function (scenario, bookmark, place) {
    const sc = scenario || {}, p = { place:place };
    if (sc.broughtFrom) return FB.T('You were brought to: {place}', p);
    const fixed = sc.rulerRealmId || sc.existingPerson || sc.originalPrincipal || sc.mobilePrincipal;
    if (!fixed || sc.bornHere === true) return FB.T('Birthplace: {place}', p);
    const leads = sc.mobilePrincipal && FB.mobile && bookmark && FB.mobile.startRole(sc, bookmark);
    return sc.rulerRealmId || leads ? FB.T('Ruling from: {place}', p) : FB.T('Starting in: {place}', p);
  };

  FB.quickStartOf = function (id) {
    return (FBDATA.quickStarts || []).filter(function (definition) { return definition.id === id; })[0] || null;
  };

  function quickStartDetails(definition) {
    if (!definition || !definition.id || !definition.bookmarkId ||
        !definition.provinceId || !definition.settlementSite ||
        !definition.characterName ||
        (definition.sex !== 'm' && definition.sex !== 'f')) return null;
    if (!FB.bookmarkAvailable(definition.bookmarkId)) return null;
    const bookmark = FB.bookmark(definition.bookmarkId);
    const worldFaults = FB.validateBookmarkWorld(bookmark);
    FB.recordBookmarkRuntimeFaults('world_definition', bookmark, null, worldFaults);
    if (worldFaults.length) return null;
    const scenario = FB.startIdentity(FBDATA.startScenarios.find(function (row) { return row && row.id === definition.scenarioId; }),bookmark);
    const preset = familyPresetById(definition.familyPreset);
    if (!bookmark || !scenario || !preset || !scenarioUnlocked(scenario, definition.bookmarkId) ||
        !FB.startProvinceAllowed(scenario, bookmark, definition.provinceId) ||
        scenarioFamilyPresets(scenario).indexOf(preset) < 0) return null;
    const province = bookmark.provinces.filter(function (candidate) {
      return candidate.id === definition.provinceId && !candidate.wasteland;
    })[0];
    if (!province) return null;
    const communities = FB.provinceCommunities(province);
    const community = communities.filter(function (candidate) {
      return candidate.culture === definition.culture &&
        candidate.religion === definition.religion;
    })[0];
    const settlements = FB.bookmarkProvinceSettlements(bookmark, province);
    let settlementIdx = -1;
    for (let i = 0; i < settlements.length; i++) {
      if (settlements[i].site === definition.settlementSite) {
        settlementIdx = i;
        break;
      }
    }
    if (!community || settlementIdx < 0) return null;
    return {
      bookmark:bookmark,
      scenario:scenario, preset:preset,
      province:province,
      community:community,
      settlement:settlements[settlementIdx],
      settlementIdx:settlementIdx
    };
  }

  /* Quick Start cards stretch the canvas to the card, which lays out at
     about 180 to 205 CSS pixels; a 150 backing was upscaled into
     softness. 200x227 is drawn at a fixed size so every render of a card
     has identical pixels, and the browser only ever shrinks it. */
  function paintQuickStartPortrait(canvas, definition, details) {
    const ratio = FB.portraitDpr || 1;
    canvas.width = Math.round(200 * ratio);
    canvas.height = Math.round(227 * ratio);
    FB.paintPortrait(canvas, {
      id:'quick-start-' + definition.id,
      portraitProfile:definition.portraitProfile,
      name:definition.characterName,
      sex:definition.sex,
      culture:details.community.culture,
      /* A date that has not loaded dresses its preview from a loaded
         ancestor faith named by the manifest preview. */
      religion:details.portraitReligion || details.community.religion,
      born:details.bookmark.date.year - (details.scenario.startAge || details.preset.age || FBDATA.balance.startAge),
      station:details.scenario.tier,
      role:details.scenario.profession,
      health:8,
      traits:[],
      era:FB.bookmarkEra(details.bookmark)
    }, details.bookmark.date.year, {
      state:null, tier:details.scenario.tier, profession:details.scenario.profession, suppressEquipment:true
    });
  }

  function beginQuickStart(definition, details) {
    loadTiming.begin('game',{entry:'quick-start',bookmarkId:definition && definition.bookmarkId});
    /* A card drawn from a manifest preview carries no live settlement slot;
       a prepared date resolves it from the canonical world first. */
    if (details && details.settlementIdx < 0 && G.campaignReady(definition && definition.bookmarkId))
      details = quickStartDetails(definition);
    if (!G.campaignReady(definition && definition.bookmarkId) || !details) {
      const id = definition && definition.id;
      withCampaignContent(definition && definition.bookmarkId,function () {
        const current = FB.quickStartOf(id), ready = quickStartDetails(current);
        if (!ready) {
          showBookmarks(true);
          const bookmarkId = current ? current.bookmarkId : definition && definition.bookmarkId;
          const reason = bookmarkId && !FB.bookmarkAvailable(bookmarkId)
            ? FB.bookmarkUnavailableReason(bookmarkId)
            : FB.T('This Quick Start is unavailable. Choose another beginning.');
          FB.ui.openModal('Quick Start', '<div class="gm-body-text"><p>' + FB.esc(reason) + '</p></div>');
          loadTiming.finish('rejected');
          return;
        }
        beginQuickStart(current,ready);
      });
      return;
    }
    const scenario = FBDATA.startScenarios.map(function (row) { return FB.startIdentity(row,FB.bookmark(definition.bookmarkId)); }).filter(function (candidate) {
      return candidate && candidate.id === definition.scenarioId;
    })[0];
    if (!scenario || !scenarioUnlocked(scenario, definition.bookmarkId)) { loadTiming.finish('rejected'); return; }
    const seed = G.pending && G.pending.seed || freshSeed();
    G.pending = {
      seed:seed,
      bookmarkId:definition.bookmarkId,
      scenario:scenario,
      provinceId:definition.provinceId,
      sex:definition.sex,
      name:definition.characterName,
      familyPreset:definition.familyPreset,
      settlementIdx:details.settlementIdx,
      culture:details.community.culture,
      religion:details.community.religion,
      communityProvinceId:definition.provinceId,
      quickStartId:definition.id
    };
    activatePendingBookmark(definition.bookmarkId, function () {
      G.pending.settlementIdx = clampSettlementIdx(
        definition.provinceId, details.settlementIdx);
      /* Build the existing character controls off-screen, then consume them
         immediately. Quick Start remains the ordinary campaign constructor
         and produces the same shareable code as a manually chosen life. */
      withCampaignLoading(function () {
        loadTiming.measure('Prepare Quick Start controls',showChargen,null,[{quickStart:true}]);
        G.start();
      },'newgame');
    });
  }

  /* An unfree beginning keeps its own short role name (Serf, Colonus); a
     free or higher beginning names its station band (Freeholder...). The
     menu asks the station ladder without any loaded campaign state. */
  function quickStartStation(scenario) {
    if (scenario && FB.station.isSerf(scenario, null) &&
        typeof scenario.name === 'string' && scenario.name)
      return FB.dataText(null, null, 'scenario', scenario.id, scenario, 'name', {});
    return FB.T(START_TIER_NAMES[Math.min(3, scenario && scenario.tier || 0)]);
  }

  function renderQuickStarts(menu) {
    const section = $('quickstart-section');
    const divider = $('quickstart-divider');
    const box = $('quickstartlist');
    box.innerHTML = '';
    const definitions = menu ? menu.quickStarts.map(function (row) { return row.definition; }) : FBDATA.quickStarts || [];
    for (const definition of definitions) {
      const details = menu ? menu.quickStarts.find(function (row) { return row.definition.id === definition.id; }).details : quickStartDetails(definition);
      if (!details) continue;
      const culture = details.culture || FB.cultureOf(details.community.culture);
      const religion = details.religion || FB.religionOf(details.community.religion);
      const location = FB.T('{settlement}, {province}', {
        settlement:details.settlement.name,
        province:FB.L(details.province.name)
      });
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quickstart-card';
      button.setAttribute('data-quick-start', definition.id);
      const station = quickStartStation(details.scenario);
      button.setAttribute('aria-label', FB.T(
        'Quick Start as {name}, {title} in {location}, {culture} and {religion}, {season} {year} AD', {
          name:definition.characterName,
          title:station,
          location:location,
          culture:FB.renderKey(
            'culture.' + details.community.culture + '.name.default',
            { text:culture.name }, {}),
          religion:FB.renderKey(
            'religion.' + details.community.religion + '.name.default',
            { text:religion.name }, {}),
          season:FB.seasonName(details.bookmark.date.season),
          year:details.bookmark.date.year
        }));
      const canvas = document.createElement('canvas');
      canvas.className = 'quickstart-portrait';
      canvas.setAttribute('aria-hidden', 'true');
      button.appendChild(canvas);
      function meta(className, value) {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = value;
        button.appendChild(span);
      }
      /* One life per headline date: the year leads, then the name, station
         and home settlement. County, culture, faith and season stay in the
         accessible name above rather than as more lines per card. */
      meta('quickstart-year', String(details.bookmark.date.year));
      meta('quickstart-name', definition.characterName);
      meta('quickstart-meta quickstart-station', station);
      meta('quickstart-meta quickstart-place', details.settlement.name);
      (function (start, resolved) {
        button.addEventListener('click', function () {
          beginQuickStart(start, resolved);
        });
      })(definition, details);
      box.appendChild(button);
      paintQuickStartPortrait(canvas, definition, details);
    }
    const empty = !box.children.length;
    section.classList.toggle('hidden', empty);
    divider.classList.toggle('hidden', empty);
  }

  /* Existing courts and offices are historical starts. Story starts have
     a storyline at their fixed birthplace or in named story counties;
     an open role elsewhere begins without that location-bound track. */
  function existingRulerStart(sc) {
    return !!(sc && sc.fixedProvinceId && sc.rulerRealmId);
  }
  function fixedPlaceStart(sc) {
    return !!(sc && sc.fixedProvinceId && !sc.rulerRealmId);
  }
  function storyPlaceIds(sc) {
    const bookmark = FB.activeBookmark, selected = FB.startTrackSet(sc, bookmark);
    if (fixedPlaceStart(sc)) return FB.startStoryTracks(sc, sc.fixedProvinceId, null, bookmark).length ? [sc.fixedProvinceId] : [];
    const ids = [];
    (selected.tracks || []).forEach(function (track) {
      const places = selected.trackLocations && selected.trackLocations[track];
      (Array.isArray(places) ? places : []).forEach(function (id) {
        if (FB.startStoryTracks(sc, id, null, bookmark).indexOf(track) < 0) return;
        if (ids.indexOf(id) < 0) ids.push(id);
      });
    });
    return ids;
  }
  function storyPlaceNames(sc) {
    const bookmark = FB.activeBookmark || {};
    return storyPlaceIds(sc).map(function (id) {
      const province = FB.world && FB.world.byId && FB.world.byId[id] ||
        (bookmark.provinces || []).filter(function (row) { return row.id === id; })[0];
      return province && typeof province.name === 'string' ? FB.L(province.name) : id;
    }).join(', ');
  }

  /* Historical start cards show only what the date's data authors before
     the campaign exists: realm, seat, culture, faith, age, the authored
     martial value and signature trait. Other skills and traits are rolled
     when the campaign is created, so the picker never displays them. */
  function historicalStartFacts(sc, bookmark) {
    function find(rows) {
      return (Array.isArray(rows) ? rows : []).filter(function (row) { return row && row.id === sc.rulerRealmId; })[0];
    }
    const realm = find(FBDATA.realms) || find(bookmark.realms);
    if (!realm) return null;
    const ruler = realm.ruler || {};
    const facts = [];
    const seatId = sc.fixedProvinceId || realm.capital;
    const seat = seatId && (FB.world && FB.world.byId && FB.world.byId[seatId] ||
      (bookmark.provinces || []).filter(function (row) { return row.id === seatId; })[0]);
    const realmName = typeof realm.name === 'string' && realm.name ? FB.L(realm.name) : '';
    const seatName = seat && typeof seat.name === 'string' ? FB.L(seat.name) : '';
    if (realmName && seatName) facts.push(FB.T('{realm} · {seat}', { realm:realmName, seat:seatName }));
    else if (realmName || seatName) facts.push(realmName || seatName);
    const cultureId = sc.startCulture || ruler.culture, religionId = sc.startReligion || realm.religion;
    const identity = [];
    if (cultureId && FB.cultureOf(cultureId)) identity.push(FB.renderKey('culture.' + cultureId + '.name.default',
      { text:FB.cultureOf(cultureId).name }, {}));
    if (religionId && FB.faithExists(religionId)) identity.push(FB.renderKey('religion.' + religionId + '.name.default',
      { text:FB.religionOf(religionId).name }, {}));
    if (typeof ruler.born === 'number' && isFinite(ruler.born))
      identity.push(FB.T('age {age}', { age:bookmark.date.year - ruler.born }));
    if (identity.length) facts.push(identity.join(' · '));
    const authored = [];
    if (typeof ruler.mar === 'number' && isFinite(ruler.mar))
      authored.push(FB.T('{skill} {value}', { skill:FB.T(FB.SKILL_NAMES.mar), value:ruler.mar }));
    if (ruler.trait && FBDATA.traits && FBDATA.traits[ruler.trait])
      authored.push(FB.dataText(null, null, 'trait', ruler.trait, FBDATA.traits[ruler.trait], 'name', {}));
    if (authored.length) facts.push(authored.join(' · '));
    return { realm:realm, ruler:ruler, culture:cultureId, religion:religionId, facts:facts };
  }

  function paintHistoricalPortrait(canvas, sc, facts, bookmark) {
    if (!canvas) return;
    const ratio = FB.portraitDpr || 1;
    canvas.width = Math.round(150 * ratio);
    canvas.height = Math.round(170 * ratio);
    const ruler = facts.ruler;
    FB.paintPortrait(canvas, {
      id:'historical-start-' + sc.id,
      name:sc.characterName || ruler.name || '',
      sex:sc.sex || ruler.sex || 'm',
      culture:facts.culture,
      religion:facts.religion,
      born:typeof ruler.born === 'number' ? ruler.born : bookmark.date.year - (sc.startAge || 40),
      station:sc.tier,
      role:sc.profession,
      health:8,
      traits:ruler.trait ? [ruler.trait] : [],
      era:FB.bookmarkEra(bookmark)
    }, bookmark.date.year, {
      state:null, tier:sc.tier, profession:sc.profession, suppressEquipment:true
    });
  }

  function showScenarios(back) {
    if (!back) setupReturn.newgame = null;
    const bookmark = FB.activeBookmark;
    trackNewGameScreen('beginning', { start_bookmark:bookmark.id });
    $('ng-heading').textContent = FB.T('Choose Your Beginning in {year} AD', {
      year:bookmark.date.year
    });
    /* The date tiles carry only year and name, so the chosen bookmark's
       description introduces its beginnings here. */
    const intro = $('ng-intro');
    const introText = FB.L(bookmark.desc || '');
    intro.innerHTML = '<span class="ng-intro-name">' + FB.esc(FB.L(bookmark.name || bookmark.id)) +
      '</span>' + (introText ? '<span class="ng-intro-desc">' + FB.esc(introText) + '</span>' : '');
    const box = $('scenariolist');
    box.innerHTML = '';
    /* Existing courts and offices are historical starts. A story start
       has a storyline at its fixed birthplace or named story counties;
       every other role is an open start chosen on the map. Validation
       rejects fixed households without a storyline at home. Headings appear
       only when a date offers more than one kind. */
    const offered = FBDATA.startScenarios.map(function (row) { return FB.startIdentity(row,bookmark); }).filter(function (sc) {
      return scenarioOffered(sc, bookmark.id);
    });
    const historical = offered.filter(function (sc) { return !!sc.rulerRealmId; });
    const story = offered.filter(function (sc) {
      return historical.indexOf(sc) < 0 && storyPlaceIds(sc).length > 0;
    });
    const open = offered.filter(function (sc) {
      return historical.indexOf(sc) < 0 && story.indexOf(sc) < 0;
    });
    const kinds = [historical, story, open].filter(function (list) { return list.length; }).length;
    function groupHeading(text) {
      if (kinds < 2) return;
      const heading = document.createElement('h3');
      heading.className = 'scen-group';
      heading.textContent = text;
      box.appendChild(heading);
    }
    let lockNoted = false;
    for (const sc of historical.concat(story, open)) {
      if (sc === historical[0]) groupHeading(FB.T('Historical starts'));
      if (sc === story[0]) groupHeading(FB.T('Story starts'));
      if (sc === open[0]) groupHeading(FB.T('Open starts'));
      const el = document.createElement('button');
      const locked = !scenarioUnlocked(sc);
      /* One note before the first locked card says why some beginnings are
         open on every date and others wait for an earned station. */
      if (locked && !lockNoted) {
        lockNoted = true;
        const note = document.createElement('p');
        note.className = 'hint scen-note';
        note.textContent = FB.T('Locked beginnings open when any of your lives reaches their station. Beginnings written for a specific date are always open.');
        box.appendChild(note);
      }
      el.type = 'button';
      el.className = 'scencard' + (locked ? ' locked' : '');
      el.setAttribute('data-scenario', sc.id);
      if (locked) el.setAttribute('aria-disabled', 'true');
      const places = storyPlaceNames(sc);
      const heading = '<h3>' + (locked ? '🔒 ' : '') +
        FB.esc(FB.dataText(null, null, 'scenario', sc.id, sc, 'name', {})) + '</h3>';
      const ruler = sc.rulerRealmId ? historicalStartFacts(sc, bookmark) : null;
      // A rank the start's person holds without land (FB.startLandlessRankTitle).
      const rankTitle = FB.startLandlessRankTitle(sc);
      const rankLine = rankTitle ? FB.T('Rank: {rank}', { rank:rankTitle }) : '';
      if (ruler) el.classList.add('historical-card');
      el.innerHTML = (ruler
        ? '<span class="historical-head"><canvas class="historical-portrait" aria-hidden="true"></canvas>' +
          '<span class="historical-id">' + heading + ruler.facts.map(function (line) {
            return '<span class="historical-fact">' + FB.esc(line) + '</span>';
          }).join('') + (rankLine ? '<span class="historical-fact" data-start-rank>' + FB.esc(rankLine) + '</span>' : '') +
          '</span></span>'
        : heading + (rankLine ? '<p class="scenario-rank" data-start-rank>' + FB.esc(rankLine) + '</p>' : '')) + '<p>' +
        FB.esc(FB.dataText(null, null, 'scenario', sc.id, sc, 'desc', {})) +
        '</p>' + (places
          ? '<p class="scenario-story">' + FB.esc(FB.T('Story start: begins in {places}.', { places:places })) + '</p>'
          : '') + (locked
          ? '<p class="scenario-lock">' + FB.esc(scenarioUnlockText(sc, false)) + '</p>'
          : '');
      if (ruler) paintHistoricalPortrait(el.querySelector('.historical-portrait'), sc, ruler, bookmark);
      if (!locked) {
        (function (scenario) {
          el.addEventListener('click', function () {
            rememberSetupCard('newgame', scenario.id);
            G.pending = {
              seed:G.pending && G.pending.seed,
              bookmarkId:bookmark.id,
              scenario:scenario,
              provinceId:null
            };
            if (existingRulerStart(scenario) || scenario.existingPerson || scenario.originalPrincipal || scenario.mobilePrincipal) {
              G.pending.provinceId = scenario.fixedProvinceId;
              G.pending.culture = scenario.startCulture;
              G.pending.religion = scenario.startReligion;
              G.pending.settlementIdx = FB.startSettlementIndex(scenario, bookmark);
              showChargen();
            } else showPickProv();
          });
        })(sc);
      }
      box.appendChild(el);
    }
    // observe mode: no province, no character — just a world to watch
    const obs = document.createElement('button');
    obs.className = 'scencard';
    obs.innerHTML = '<h3>' + FB.esc(FB.T('👁 Observe')) + '</h3><p>' +
      FB.esc(FB.T('Watch the world without a playable character or personal events.')) +
      '</p>';
    obs.addEventListener('click', function () {
      loadTiming.begin('game',{entry:'observe',bookmarkId:FB.activeBookmarkId});
      function beginObserve() { withCampaignLoading(G.startObserve,'newgame'); }
      if (!G.campaignReady(FB.activeBookmarkId)) prepareCampaignStart(beginObserve,'newgame');
      else beginObserve();
    });
    box.appendChild(obs);
    FB.ui.showScreen('newgame', back ? setupRestore('newgame') : undefined);
  }

  /* birthplace picking is two stages on the same map screen: first a county,
     then — zoomed close enough that its settlements draw with emblems and
     name labels (SITE_Z_DETAIL in js/mapview.js is 12) — the settlement
     itself. Markers render from the compiled bookmark data, so no game state
     is needed for either stage. */
  const PICK_SETTLEMENT_ZOOM = 14;
  /* explicit stage: G.pending.provinceId survives into a started game, so it
     cannot speak for the picker on its own */
  G.pickStage = 'province';

  function showPickProv() {
    trackNewGameScreen('birthplace', {
      start_bookmark:G.pending && G.pending.bookmarkId,
      scenario:G.pending && G.pending.scenario && G.pending.scenario.id
    });
    FB.ui.showScreen('pickprov');
    $('pickprov').classList.add('asbar');
    $('game').classList.remove('hidden');
    G.pickMode = true;
    document.body.classList.add('picking'); // mobile: hides the fixed time bar
    // paint the selected bookmark from static data (no game state yet)
    const realmById = {};
    for (const r of FBDATA.realms) realmById[r.id] = r;
    function topOf(rid) { // resolve authored vassal realms to their sovereign
      let cur = rid, g = 0;
      while (cur && realmById[cur] && realmById[cur].liege && g++ < 10) cur = realmById[cur].liege;
      return cur || rid;
    }
    /* A beginning limited to certain counties (an estate role, council
       cities, federate camps, a fixed household) keeps only those in color. */
    const pickScenario = G.pending && G.pending.scenario;
    const offeredCounties = {};
    let limited = false;
    for (const pr of FB.world.provs) {
      if (pr.wasteland) continue;
      if (FB.startProvinceAllowed(pickScenario, FB.activeBookmark, pr.id)) offeredCounties[pr.id] = true;
      else limited = true;
    }
    G.pickLimited = limited;
    FB.map.setOwnerFns(
      function (pid) { const pr = FB.world.byId[pid]; return pr ? topOf(pr.realm0) : null; },
      function (rid) { return realmById[rid] ? realmById[rid].color : '#777777'; },
      FBDATA.realms.filter(function (r) { return !r.liege; }).map(function (r) { return r.capital; }),
      null, null,
      limited ? function (pid) { return !offeredCounties[pid]; } : null
    );
    FB.map.resize();
    FB.map.buildBase();
    FB.map.playerProv = null;
    /* returning via Back from character creation keeps the chosen county and
       resumes on the settlement stage, zoomed in on it */
    const chosen = G.pending && G.pending.provinceId
      ? FB.world.byId[G.pending.provinceId] : null;
    G.pickStage = chosen ? 'settlement' : 'province';
    if (chosen) {
      FB.map.select(chosen.id);
      FB.map.centerOn(chosen.id, PICK_SETTLEMENT_ZOOM);
    } else {
      FB.map.fitView();
      FB.map.select(null);
    }
    updatePickInfo();
    /* A story start opens on its county, already chosen. A role bound to
       story counties may still tap any other allowed county; a fixed-place
       household chooses only a settlement there. */
    if (!chosen) {
      const scenario = G.pending && G.pending.scenario;
      const storyCounty = storyPlaceIds(scenario).map(function (id) {
        return FB.world.byId[id];
      }).filter(function (pr) {
        return pr && !pr.wasteland && FB.startProvinceAllowed(scenario, FB.activeBookmark, pr.id);
      })[0];
      if (storyCounty) G.pickProvince(storyCounty);
    }
  }

  G.pickProvince = function (pr) {
    if (!pr) return false;
    if (pr.wasteland) {
      FB.ui.toast('No one is born in {province}. Pick a settled land.', { province: pr.name });
      return false;
    }
    if (!FB.startProvinceAllowed(G.pending && G.pending.scenario, FB.activeBookmark, pr.id)) {
      FB.ui.toast('This beginning is unavailable in {province}. Choose another county.', {province:pr.name});
      return false;
    }
    const sameCommunityCounty = G.pending.communityProvinceId === pr.id;
    G.pending.provinceId = pr.id;
    const preserved = sameCommunityCounty
      ? provinceCommunity(pr, G.pending.culture, G.pending.religion) : null;
    /* A role's declared identity is preselected where that community lives;
       elsewhere the county's principal community applies. */
    const scenario = G.pending.scenario;
    const declared = !preserved && scenario && scenario.startCulture ?
      FB.provinceCommunities(pr).filter(function (community) {
        return community.culture === scenario.startCulture &&
          community.religion === scenario.startReligion;
      })[0] : null;
    const origins = FB.startOrigins(scenario, pr.id);
    const chosen = preserved || declared || origins && origins[0];
    G.pending.culture = chosen ? chosen.culture : pr.culture;
    G.pending.religion = chosen ? chosen.religion : pr.religion;
    G.pending.communityProvinceId = pr.id;
    G.pending.settlementIdx = 0; // a new county restarts the birthplace pick
    G.pickStage = 'settlement';
    FB.map.select(pr.id);
    FB.map.centerOn(pr.id, PICK_SETTLEMENT_ZOOM);
    updatePickInfo();
    return true;
  };

  /* The shared map finder is also available before a campaign exists. An
     exact county result enters the ordinary settlement stage; an exact
     settlement result additionally carries its stable slot into the native
     birthplace picker so the player's search becomes the pending start. */
  G.pickFoundLocation = function (provId, settlementIdx) {
    const pr = FB.world && FB.world.byId ? FB.world.byId[provId] : null;
    if (!G.pickMode || !G.pickProvince(pr)) return false;
    if (settlementIdx !== undefined && settlementIdx !== null) {
      G.pending.settlementIdx = clampSettlementIdx(pr.id, settlementIdx);
      updatePickInfo();
    }
    return true;
  };

  /* A settlement tap settles the birthplace only once its county is the chosen
     one; anything else falls through to pickProvince (so tapping a marker in
     another county just switches counties). Also the click target of the
     fallback settlement buttons in the pick info bar. */
  G.pickSettlement = function (site) {
    if (!G.pickMode || G.pickStage !== 'settlement') return false;
    if (!G.pending || !G.pending.provinceId) return false;
    if (!site || site.pid !== G.pending.provinceId) return false;
    G.pending.settlementIdx = site.index;
    G.pickMode = false;
    G.pickStage = 'province';
    document.body.classList.remove('picking');
    showChargen();
    return true;
  };

  /* Settlement slots never renumber, but a hand-typed start code can still
     overshoot what a county shows at its starting development — clamp rather
     than reject, so a generous code never becomes a different world. */
  function clampSettlementIdx(pid, idx) {
    const n = FB.settlementVisibleCount(null, pid);
    idx = idx | 0;
    return n > 0 ? FB.clamp(idx, 0, n - 1) : 0;
  }

  function pickStoryLine(text) {
    const line = document.createElement('div');
    line.className = 'pick-story';
    line.textContent = text;
    return line;
  }

  function updatePickInfo() {
    const el = $('pickinfo');
    const scenario = G.pending && G.pending.scenario;
    const storyPlaces = storyPlaceNames(scenario);
    if (!G.pending || !G.pending.provinceId) {
      el.textContent = FB.T('No province chosen yet. Tap the map or use Random Province.');
      if (G.pickLimited && !fixedPlaceStart(scenario)) {
        const limit = pickStoryLine(FB.T('Only the counties in color offer this beginning.'));
        limit.className = 'pick-limit';
        el.appendChild(limit);
      }
      if (storyPlaces) el.appendChild(pickStoryLine(fixedPlaceStart(scenario)
        ? FB.T('Story start: choose {places}.', { places:storyPlaces })
        : FB.T('Story start: choose {places}. Elsewhere this role begins as an ordinary household.',
          { places:storyPlaces })));
      $('btn-pick-random').textContent = FB.T('Random Province');
      return;
    }
    const pr = FB.world.byId[G.pending.provinceId];
    const realm = FBDATA.realms.filter(function (r) { return r.id === pr.realm0; })[0];
    const communities = FB.provinceCommunities(pr);
    el.innerHTML = '<div class="pick-location-title">' +
      FB.esc(FB.L(pr.name)) + '</div>' +
      '<div class="pick-location-meta">' +
      FB.esc(realm ? FB.L(realm.name) : FB.T('independent')) + ' · ' +
      FB.esc(FB.terrainName(pr.terrain)) + '</div>' +
      '<div class="pick-community">' + FB.esc(FB.T('Communities: {communities}', {
        communities:communities.map(communityLabel).join(' → ')
      })) + '</div>';
    if (storyPlaces) {
      el.appendChild(pickStoryLine(storyPlaceIds(scenario).indexOf(pr.id) >= 0
        ? FB.T('Story start: this birthplace begins the role’s story.')
        : FB.T('This birthplace begins an ordinary household. The story starts in {places}.',
          { places:storyPlaces })));
    }
    /* One compact native picker replaces the settlement button row. The
       county seat is index 0 and every newly selected county resets to it. */
    const kindName = FB.ui._shared.settlementKindName;
    const setts = FB.settlementsOf(null, pr.id);
    const field = document.createElement('label');
    field.className = 'picksett-field';
    const label = document.createElement('span');
    label.textContent = FB.T('Birthplace');
    const select = document.createElement('select');
    select.id = 'pick-settlement';
    setts.forEach(function (st, i) {
      const option = document.createElement('option');
      option.value = String(i);
      option.textContent = st.name + ' (' + kindName(st.kind) + ')' +
        (i === 0 ? ' · ' + FB.T('County seat') : '');
      select.appendChild(option);
    });
    G.pending.settlementIdx = clampSettlementIdx(pr.id, G.pending.settlementIdx);
    select.value = String(G.pending.settlementIdx);
    select.addEventListener('change', function () {
      G.pending.settlementIdx = clampSettlementIdx(pr.id, parseInt(select.value, 10));
    });
    field.appendChild(label);
    field.appendChild(select);
    el.appendChild(field);
    $('btn-pick-random').textContent = FB.T('Continue');
  }

  function showChargen(options) {
    options = options || {};
    if (!options.quickStart) {
      trackNewGameScreen('character', {
        start_bookmark:G.pending && G.pending.bookmarkId,
        scenario:G.pending && G.pending.scenario && G.pending.scenario.id
      });
    }
    /* a sex-locked scenario (Man-at-Arms is male-only) pins the matching radio
       and disables the other; any other scenario leaves both free */
    const fixedIdentity = G.pending.scenario && (G.pending.scenario.rulerRealmId || G.pending.scenario.existingPerson || G.pending.scenario.originalPrincipal || G.pending.scenario.mobilePrincipal);
    const scenSex = G.pending.scenario && G.pending.scenario.sex;
    $('cg-name').readOnly = !!fixedIdentity;
    $('cg-reroll').disabled = !!fixedIdentity;
    document.querySelectorAll('input[name=cg-sex]').forEach(function (r) {
      r.disabled = !!(scenSex && r.value !== scenSex);
      if (scenSex) r.checked = r.value === scenSex;
    });
    // a shared start code arrives with its hero chosen — pre-fill instead of suggesting
    if (G.pending.sex) {
      document.querySelector('input[name=cg-sex][value="' + G.pending.sex + '"]').checked = true;
    }
    const sex = document.querySelector('input[name=cg-sex]:checked').value;
    $('cg-name').value = G.pending.scenario.characterName || (G.pending.scenario.mobilePrincipal
      ? FB.T('Your place in the following') : G.pending.name || FB.randomName(G.pending.culture, sex, null, undefined, G.pending.religion));
    /* An existing court or office fixes who you are, so its name and sex
       read as a summary instead of controls that cannot change. */
    $('cg-name-field').classList.toggle('hidden', !!fixedIdentity);
    $('cg-reroll').classList.toggle('hidden', !!fixedIdentity);
    $('cg-sex-row').classList.toggle('hidden', !!fixedIdentity);
    const fixedBox = $('cg-fixed');
    fixedBox.classList.toggle('hidden', !fixedIdentity);
    /* A rank the person holds without land comes first; a following they
       head is the line under it, never a trade. */
    const startRank = fixedIdentity ? FB.startLandlessRankTitle(G.pending.scenario) : '';
    fixedBox.innerHTML = fixedIdentity
      ? '<div class="pick-location-title">' + FB.esc($('cg-name').value) + '</div>' +
        '<div class="pick-location-meta">' + FB.esc(FB.T(sex === 'f' ? 'Woman' : 'Man')) + '</div>' +
        (startRank ? '<div class="pick-location-meta" data-start-rank>' + FB.esc(startRank) + '</div>' : '')
      : '';
    const startRole = fixedIdentity && FB.mobile && FB.activeBookmark
      ? FB.mobile.startRole(G.pending.scenario, FB.activeBookmark) : null;
    if (startRole) fixedBox.innerHTML += '<div class="pick-location-meta" data-start-role="' +
      FB.esc(startRole.kind) + '">' + FB.esc(FB.mobile.roleText(startRole)) + '</div>';
    if (G.pending.scenario.mobilePrincipal) fixedBox.innerHTML +=
      '<div class="hint">' + FB.esc(FB.T('Your private purse stays separate from the coalition treasury. Leadership requires the members’ current selection; it does not pass automatically to your heir.')) + '</div>';
    if (G.pending.scenario.originalPrincipal) fixedBox.innerHTML +=
      '<div class="hint">' + FB.esc(FB.T('Protective guard keeps command and personal travel unavailable. Release requires the hosting authority.')) + '</div>';
    /* Culture and faith are chosen as one authored county community. The
       pending pair survives a trip back to the same county; pickProvince
       restores the principal pair when the county actually changes. */
    const pr = FB.world.byId[G.pending.provinceId];
    const communities = startCommunities(pr);
    const currentCommunity = fixedIdentity ? { culture:G.pending.scenario.startCulture,
      religion:G.pending.scenario.startReligion } : provinceCommunity(
      pr, G.pending.culture, G.pending.religion);
    G.pending.culture = currentCommunity.culture;
    G.pending.religion = currentCommunity.religion;
    /* Fixed-place starts skip the map, so every start names its place;
       FB.startPlaceText decides whether that place is a birthplace. */
    const birthSite = FB.settlementsOf(null, pr.id)[G.pending.settlementIdx || 0];
    const provinceName = FB.L(pr.name);
    $('cg-place').textContent = FB.startPlaceText(G.pending.scenario, FB.activeBookmark,
      birthSite && birthSite.name && birthSite.name !== provinceName
        ? FB.T('{settlement}, {province}', { settlement:birthSite.name, province:provinceName })
        : provinceName);
    const communityBox = $('cg-community');
    /* the community choice only exists when the county actually holds more
       than one — a single-community county has nothing to ask */
    communityBox.classList.toggle('hidden', !!fixedIdentity || communities.length < 2);
    if (!fixedIdentity && communities.length > 1) {
      communityBox.setAttribute('role', 'radiogroup');
      communityBox.setAttribute('aria-label', FB.T('Choose your community'));
      communityBox.innerHTML = '<div class="hint">' +
        FB.esc(FB.T('Choose your community')) + '</div>';
      communities.forEach(function (community, index) {
        const label = document.createElement('label');
        label.className = 'radio cgfamily-card';
        label.innerHTML = '<input type="radio" name="cg-community" value="' + index + '">' +
          '<span><b>' + FB.esc(communityLabel(community)) + '</b></span>';
        communityBox.appendChild(label);
      });
      let wantedCommunity = 0;
      for (let ci = 0; ci < communities.length; ci++) {
        if (communities[ci].culture === currentCommunity.culture &&
            communities[ci].religion === currentCommunity.religion) {
          wantedCommunity = ci;
          break;
        }
      }
      communityBox.querySelector(
        'input[name=cg-community][value="' + wantedCommunity + '"]').checked = true;
      communityBox.querySelectorAll('input[name=cg-community]').forEach(function (radio) {
        radio.addEventListener('change', function () {
          const selected = communities[parseInt(radio.value, 10)] || communities[0];
          G.pending.culture = selected.culture;
          G.pending.religion = selected.religion;
          const selectedSex = document.querySelector('input[name=cg-sex]:checked').value;
          $('cg-name').value = FB.randomName(selected.culture, selectedSex, null, undefined, selected.religion);
          G.pending.name = null;
          updateCgSummary();
        });
      });
    } else {
      communityBox.innerHTML = '';
    }
    /* the starting-family preset picker, rebuilt per visit so a shared start
       code's preset (or a pick made before stepping Back) survives */
    const famBox = $('cg-family');
    famBox.innerHTML = '';
    const familyChoices = scenarioFamilyPresets(G.pending.scenario);
    for (const fp of familyChoices) {
      const label = document.createElement('label');
      label.className = 'radio cgfamily-card';
      label.innerHTML = '<input type="radio" name="cg-family" value="' + fp.id + '">' +
        '<span><b>' + FB.esc(familyPresetLabel(G.pending.scenario, fp, 'name')) +
        '</b> — ' + FB.esc(familyPresetLabel(G.pending.scenario, fp, 'diff')) +
        '<br><span class="hint">' +
        FB.esc(familyPresetLabel(G.pending.scenario, fp, 'desc')) +
        '</span></span>';
      famBox.appendChild(label);
    }
    const wantedPreset = familyChoices.indexOf(familyPresetById(G.pending.familyPreset)) >= 0
      ? G.pending.familyPreset : familyChoices[0].id;
    document.querySelector('input[name=cg-family][value="' + wantedPreset + '"]').checked = true;
    famBox.querySelectorAll('input[name=cg-family]').forEach(function (r) {
      r.addEventListener('change', function () {
        G.pending.familyPreset = r.value;
        updateCgSummary();
      });
    });
    updateCgSummary();
    if (!options.quickStart) {
      FB.ui.showScreen('chargen', fixedIdentity ? { focus:$('btn-cg-start') } : undefined);
    }
  }

  function selectedFamilyPreset() {
    const r = document.querySelector('input[name=cg-family]:checked');
    return (r && familyPresetById(r.value)) || familyPresetById('standard');
  }

  function selectedCommunity() {
    const pr = FB.world.byId[G.pending.provinceId];
    const communities = startCommunities(pr);
    const radio = document.querySelector('input[name=cg-community]:checked');
    const index = radio ? parseInt(radio.value, 10) : -1;
    return communities[index] ||
      provinceCommunity(pr, G.pending.culture, G.pending.religion);
  }

  /* A bound start with its own words for each rise path names the bound rank
     of the chosen community before the life begins. */
  function updateCgStation() {
    let line = $('cg-station');
    if (!line) {
      line = document.createElement('div');
      line.id = 'cg-station';
      line.className = 'cg-place hidden';
      $('cg-family').parentNode.insertBefore(line, $('cg-family'));
    }
    const scenario = G.pending.scenario;
    const pathId = scenario.pathIntros
      ? FB.startPathId(scenario, FB.activeBookmark, selectedCommunity()) : null;
    const sex = document.querySelector('input[name=cg-sex]:checked').value;
    line.classList.toggle('hidden', !pathId);
    line.textContent = pathId ? FB.T('You begin as: {rank}', {
      rank:FB.dataText(null, null, 'risePath', pathId, FBDATA.risePaths[pathId], 'rank.' + sex + '.0', {})
    }) : '';
  }

  function updateCgSummary() {
    updateCgStation();
    /* the bottom card holds only the start seed — the scenario, birthplace,
       and community already say themselves on the cards above */
    $('cg-summary').innerHTML = FB.esc(FB.T('🔑 World seed:')) + ' <b>' +
      FB.esc(G.pending.seed || '') + '</b> — ' +
      FB.esc(FB.T('once your story begins, the ☰ menu holds the full start code to share.'));
  }

  /* ================= new game ================= */
  let campaignStartPending = false;
  function lockCampaignStart(locked) {
    const screen = $('chargen');
    if (!screen) return;
    campaignStartPending = locked;
    screen.classList.toggle('start-pending', locked);
    screen.setAttribute('aria-busy', locked ? 'true' : 'false');
    screen.querySelectorAll('button, input, select').forEach(function (control) {
      if (locked) {
        if (!control.disabled) {
          control.disabled = true;
          control.setAttribute('data-start-lock', 'true');
        }
      } else if (control.getAttribute('data-start-lock') === 'true') {
        control.disabled = false;
        control.removeAttribute('data-start-lock');
      }
    });
  }

  /* The click must produce a paint before deterministic campaign creation and
     first-map setup occupy the main thread. G.start itself stays synchronous
     and requires the selected campaign's content; the player gesture finishes
     that preparation before taking this painted handoff. */
  function beginCampaignStart() {
    if (campaignStartPending) return;
    loadTiming.begin('game',{entry:'new-campaign',bookmarkId:G.pending && G.pending.bookmarkId || FB.activeBookmarkId});
    if (!G.campaignReady(G.pending && G.pending.bookmarkId || FB.activeBookmarkId)) { prepareCampaignStart(beginCampaignStart,'chargen'); return; }
    lockCampaignStart(true);
    withCampaignLoading(function () {
      try { G.start(); }
      finally { lockCampaignStart(false); }
    },'chargen');
  }

  function startFlags(effects) {
    const out = {};
    for (const key in ((effects && effects.flags) || {})) {
      if (Object.prototype.hasOwnProperty.call(effects.flags, key)) {
        out[key] = effects.flags[key];
      }
    }
    return out;
  }

  function startLandPlots(effects, provinceId, settlementIdx) {
    const out = [];
    const count = effects && effects.landPlots ? effects.landPlots : 0;
    for (let i = 0; i < count; i++) {
      out.push({ provinceId:provinceId, settlement:settlementIdx });
    }
    return out;
  }

  function grantStartingItems(state, character, effects) {
    const entries = (effects && effects.items) || [];
    for (const entry of entries) {
      const pool = entry.pool && FBDATA.itemPools[entry.pool];
      const defId = entry.item || (pool && pool.length ? FB.pick(pool) : null);
      if (!defId) continue;
      const ref = FB.grantItem(state, defId,
        entry.quality ? { quality:entry.quality } : undefined);
      if (ref && entry.equip) FB.equipItem(state, character.id, entry.equip, ref);
    }
  }

  /* Recheck the selected revision and installed world before touching
     Observe mode, campaign state, RNG, uid or the generated household. */
  function runtimeWorldReady() {
    const active = FB.activeBookmark;
    let current, faults;
    try {
      current = FB.bookmark(active.id, active.revision);
      faults = FB.validateBookmarkWorld(current);
      if (!faults.length && current !== active) faults = FB.validateBookmarkWorld(active);
    } catch (error) { faults = [error.message]; }
    FB.recordBookmarkRuntimeFaults('world_definition', current || active, null, faults);
    if (!faults.length) return true;
    FB.ui.openModal('Bookmark unavailable',
      '<div class="gm-body-text"><p>' + FB.esc(faults.join('\n')) + '</p></div>');
    return false;
  }

  /* One creation step, on a private stream keyed by the world seed, the
     bookmark and the step. A step that draws more or less than before, because
     a court, camp or other content was declared, therefore moves nothing in
     any other step, and the shared stream reaches the first day exactly where
     the seed put it. See docs/designs/seeds.md. */
  function creationSteps(seed, start) {
    const world = { seed:seed, start:start };
    return function (key, fn) { return FB.withSeed(FB.creationScope(world, key), fn); };
  }
  function initializeWorldResources(state, step, treasuryOptions) {
    if (FB.ensurePapacyState && FB.systemAvailable(state, 'papacy'))
      step('papacy', function () { FB.ensurePapacyState(state); });
    if (FB.ecclesiasticalGovernment)
      step('church-government', function () { FB.ecclesiasticalGovernment.initialize(state, FBDATA.realms); });
    if (FB.ensurePopulationState) step('population', function () { FB.ensurePopulationState(state); });
    if (FB.ensureMarket) step('market', function () { FB.ensureMarket(state); });
    if (FB.treasuryInitialize) step('treasury', function () { FB.treasuryInitialize(state, treasuryOptions); });
    if (FB.mobileInitialize) step('followings', function () { FB.mobileInitialize(state, FBDATA.realms); });
  }

  /* Registered at load so a restored chronicle reads before any new start. */
  FB.msg('news.life.chronicle_begins_named', '📖 The chronicle of {name} begins in {province}, {year} AD.');
  FB.msg('news.life.chronicle_begins_house', '📖 The chronicle of the House of {place} begins in {province}, {year} AD.');

  G.start = function () {
    if (!G.campaignReady(FB.activeBookmarkId)) return false;
    if (!FB.activeBookmark || !FB.bookmarkAvailable(FB.activeBookmark.id) ||
        G.pending && G.pending.bookmarkId && G.pending.bookmarkId !== FB.activeBookmark.id) {
      FB.ui.toast(FB.bookmarkUnavailableReason(G.pending && G.pending.bookmarkId || FB.activeBookmarkId));
      return false;
    }
    if (!runtimeWorldReady()) return false;
    const previousState = FB.state, previousRng = FB.getRngState(), previousUid = FB.getUidCounter();
    const pendingScenario = G.pending && G.pending.scenario;
    const authoredScenario = pendingScenario && FBDATA.startScenarios.find(function (row) {
      return row && row.id === pendingScenario.id;
    });
    const sc = FB.startIdentity(authoredScenario,FB.activeBookmark);
    if (!FB.startRuntimeReport(authoredScenario, FB.activeBookmark).available || !scenarioUnlocked(sc) ||
        !FB.startProvinceAllowed(sc, FB.activeBookmark, G.pending.provinceId) ||
        sc.existingPerson && (!FB.existingPersonStartProfile(sc, FB.activeBookmark) ||
          (G.pending.settlementIdx || 0) !== 0) ||
        sc.mobilePrincipal !== undefined && (!FB.mobilePrincipalStartProfile(sc, FB.activeBookmark) ||
          (G.pending.settlementIdx || 0) !== 0) ||
        sc.originalPrincipal !== undefined && (!FB.originalPrincipalStartProfile(sc, FB.activeBookmark) ||
          (G.pending.settlementIdx || 0) !== FB.startSettlementIndex(sc, FB.activeBookmark))) {
      showScenarios();
      return false;
    }
    G.pending.scenario = sc;
    G.observe = false;
    document.body.classList.remove('observing');
    const startEffects = sc.startEffects || {};
    // re-seed before politics and characters draw on the RNG, so anyone holding
    // the same seed and making the same picks gets this exact start
    const seedStr = (G.pending && G.pending.seed) || freshSeed();
    const quickStartId = G.pending && G.pending.quickStartId || 'custom';
    FB.seedRng(FB.hashSeed(seedStr));
    // Each creation step below then draws on its own stream (creationSteps).
    // Identities belong to this new campaign, just like its seeded stream.
    FB.setUidCounter(1);
    const bookmark = FB.activeBookmark;
    const start = {
      id:bookmark.id, scenarioId:sc.id, year:bookmark.date.year,
      season:bookmark.date.season, day:bookmark.date.day
    };
    const step = creationSteps(seedStr, start);
    // The household's own draws also answer to the scenario it began from.
    const householdStep = function (key, fn) { return step('household|' + sc.id + '|' + key, fn); };
    const provId = G.pending.provinceId;
    const pr = FB.world.byId[provId];
    const settIdx = clampSettlementIdx(provId, G.pending.settlementIdx);
    const community = (sc.rulerRealmId || sc.existingPerson || sc.originalPrincipal || sc.mobilePrincipal) ? { culture:sc.startCulture, religion:sc.startReligion } : selectedCommunity();
    const cultureId = community.culture;
    const religionId = community.religion;
    const sex = sc.sex || document.querySelector('input[name=cg-sex]:checked').value;
    const name = sc.characterName || (sc.mobilePrincipal ? '' : ($('cg-name').value || '').trim() ||
      householdStep('name', function () { return FB.randomName(cultureId, sex, null, undefined, religionId); }));
    const preset = selectedFamilyPreset();
    G.pending.name = null; G.pending.sex = null; // a shared code's pre-fill is spent
    G.pending.familyPreset = null;
    G.pending.settlementIdx = null;

    const state = {
      v: 2,
      seed: seedCode(seedStr, bookmark.id, sc.id, provId, sex, name, preset.id,
        settIdx, cultureId, religionId, pr),
      telemetry: {
        version:1, quickStart:normalizedQuickStartTelemetry(quickStartId),
        startingLocation:provId, startingCulture:cultureId,
        startingReligion:religionId, scenario:sc.id, familyPreset:preset.id,
        firstDayAdvanced:0, firstEventResolved:0, firstDeedDone:0,
        firstFocusSet:0, firstPlayPressed:0
      },
      start: start,
      date: { year:start.year, season:start.season, day:start.day },
      turn: 0, generation: 1, slotDays: [],
      chars: {}, roles: {}, eventQueue: [], log: [], legends: [], flags: {}, buildings: {},
      localFolk: {},
      realmTech: {}, realmTechMigration: 2, techSeeded:0,
      itemInstances: {}, itemNextId: 1,
      armies: [], armyDown: {}, armyDownSurvival: {}, armyDetachmentDown: {},
      armyCohorts: {},
      alliances: [], truces: {},
      faiths: {}, faithRelations: {}, faithNextId: 1,
      cultures: {}, cultureNextId: 1,
      religiousHeads: {},
      religiousHeadVacancies: {},
      papacy: null,
      greatHolyWar: null,
      greatHolyWarHistory: {},
      modifiers: { county:{} },
      siblingCourtships: {},
      politics: null,
      player: {
        charId: null, houseFounderId:null, inheritedHouseholdIds:[],
        tier: sc.tier, profession: sc.profession, professionBack: null,
        gold: sc.gold, prestige: sc.prestige, piety: sc.piety,
        provinceId: provId, homeSettlement: settIdx, liege: null, liegeOp: 0, liegeOps: {},
        familyParentMigration:1, ducalRankMigration:1,
        faithStandingMigration:0, realmStandingFaithBases:{},
        foreignPolicy: {},
        warService: startEffects.warService || 0,
        liegeGrants: 0, gentryGeneration: FB.station.isGentle(sc, { start:start }) ? 0 : null,
        freeholderGeneration: FB.station.isGentle(sc, { start:start }) ? 0 : (FB.station.isFreeholder(sc, { start:start }) ? 1 : null),
        developmentBaselineMigration: 1,
        militaryCommand:null,
        lineDepth: 1,
        traitProgress: {},
        flags: startFlags(startEffects), cooldowns: {}, fired: {}, courtingId: null,
        courtshipTerms: null, suitorIds: null,
        socialAttention: {}, friendContacts: {}, socialGiftTurns: {}, realmGiftTurns: {},
        localActivityTurns: {},
        giftDeliveries: [],
        rivalContacts: {}, rivalPeace: {}, rivalry: null,
        provs: [], war: null, greatHolyWar: null, plot: null,
        travel:null, travelSettlement:null, travelHistory:[],
        aggressiveWars: [],
        focus: null, dead: false,
        localCouncil:null, castellany:null,
        capitalRelocation: null,
        protections: {},
        holdings: (startEffects.holdings || []).slice(),
        enterprises: [], enterpriseLabor: [], retainers: [], householdStandards: {},
        educationPolicy: { focus:null, instructionMode:'manual', feeCap:0 },
        matchPolicy: {
          enabled:false, agePreference:'close', minStation:0, maxDowry:null,
          maxGold:null, maxPrestige:null
        },
        guildMonopolies: { incoming:null, outgoing:null },
        items: [], loadouts: {}, itemMigration: 1,
        landPlots: startLandPlots(startEffects, provId, settIdx),
        landPlotMigration: 1, manor: null, fabricatedClaim: null, auction: null, royalCompact: null
      },
      pregnant: null, peakTier: sc.tier, peakTitleData: null,
      economy: {
        price:1, lastRate:0, pressure:0, lastAdjustment:0,
        shocks:[], loans:[], investments:[], nextId:1, defaults:0,
        debasements:0, recoinages:0
      },
      seasonMark: { gold: sc.gold, prestige: sc.prestige, piety: sc.piety }, seasonNet: null
    };
    if (FB.ensureHistoricalAmbitions) FB.ensureHistoricalAmbitions(state);
    FB.state = state;
    step('politics', function () { FB.initPolitics(state); });
    const explicitInfrastructure = bookmark.openingInfrastructure !== undefined;
    if (FB.ensureWars) step('wars', function () { FB.ensureWars(state); });
    if (!explicitInfrastructure && FB.repairForts) step('forts', function () { FB.repairForts(state); });
    if (!explicitInfrastructure) step('scripted', function () { FB.scriptedTick(state); });
    step('slots', function () { scheduleSlots(state); });

    const commandStart = !!sc.rulerRealmId &&
      !!FB.governments.forRealm(state, sc.rulerRealmId).use.succession.commandLeadership;
    /* The inherited opening world: declared works, then the landmarks that
       already stood. Both refuse a world that already has people, a market
       or treasury accounts, so each start places them once, before the
       first step that seeds settlement communities. */
    let openingWorldPlaced = false;
    function placeOpeningWorld() {
      if (openingWorldPlaced) return;
      openingWorldPlaced = true;
      if (explicitInfrastructure) {
        step('infrastructure', function () { FB.initializeOpeningInfrastructure(state); });
        if (FB.repairForts) step('forts', function () { FB.repairForts(state); });
      }
      // Landmarks that already stood join the ordinary ledger before any projection.
      if (FB.initializeOpeningLandmarks) step('landmarks', function () { FB.initializeOpeningLandmarks(state); });
    }
    function initializeStartResources() {
      placeOpeningWorld();
      initializeWorldResources(state, step,
        { adoptedPlayer:explicitInfrastructure && !!sc.rulerRealmId && !!state.realms.player });
    }
    /* A church office holder is the office's own incumbent, so the office
       and its institutions exist before the player becomes that person. */
    const officeStart = !!sc.rulerRealmId && FB.startOfficeBound(sc);
    /* A mobile principal, an original principal and a command protagonist
       are prepared from the bookmark opening's actors, which seeds its
       settlement communities, so their opening world is placed first. */
    if (sc.mobilePrincipal || sc.originalPrincipal || commandStart && !sc.existingPerson) placeOpeningWorld();
    if (sc.mobilePrincipal || officeStart) {
      if (sc.mobilePrincipal && !step('opening', function () { return FB.prepareStartingMobileActors(state, sc); }))
        throw new Error(FB.T('Starting household has no matching authored person.'));
      initializeStartResources();
      if (sc.mobilePrincipal && FB.mobileInitializeAuthored)
        step('authored-followings', function () { FB.mobileInitializeAuthored(state, FBDATA.realms); });
    }
    const me = householdStep('person', function () { return sc.mobilePrincipal ? FB.startingMobilePrincipal(state, sc) :
      sc.originalPrincipal ? FB.prepareStartingPrincipalActor(state, sc) :
      sc.existingPerson ? FB.adoptStartingPerson(state, sc) :
      commandStart ? FB.prepareStartingCommandActor(state, sc) :
      officeStart ? FB.prepareStartingOfficeHolder(state, sc) :
      sc.rulerRealmId ? FB.ensureRealmCourt(state, sc.rulerRealmId) : FB.makeCharacter(state, {
      name: name, sex: sex, culture: cultureId, religion: religionId,
      born: start.year - (sc.startAge || preset.age || FBDATA.balance.startAge),
      quality: FB.station.isGentle(sc, state) ? 2 : 0, traitsN: 2,
      station:FB.station.socialClass(sc, state), unfree:FB.station.isSerf(sc, state)
    }); });
    if ((sc.existingPerson || sc.originalPrincipal || sc.mobilePrincipal) && !me) throw new Error(FB.T('Starting household has no matching authored person.'));
    if (commandStart && !me) throw new Error(FB.T('Starting command has no authored principal.'));
    if (officeStart && !me) throw new Error(FB.T('Starting church office has no matching holder.'));
    if (sc.rulerRealmId && !commandStart && !officeStart) {
      FB.materializeRealmConsort(state, sc.rulerRealmId);
      for (const member of FB.realmFamily(state, sc.rulerRealmId)) {
        if (member.alive !== false && member.role !== 'consort' && member.charId !== me.id)
          FB.materializeRoyalChild(state, sc.rulerRealmId, member.id);
      }
      // A declared court opens on the ruler's whole genealogy, the dead included.
      FB.materializeStartingCourtGenealogy(state, sc.rulerRealmId);
    }
    // Command, principal and church office starts declare their family on the start.
    if (sc.family !== undefined && !FB.adoptStartFamily(state, sc, me))
      throw new Error(FB.T('Starting household has no matching authored person.'));
    if (!sc.rulerRealmId && !sc.existingPerson && !sc.originalPrincipal && !sc.mobilePrincipal) me.health = 8;
    /* Match ordinary start-code choices too, so replay preserves the face
       without introducing a second code format or touching the seeded stream. */
    for (const definition of (FBDATA.quickStarts || [])) {
      if (definition.portraitProfile && definition.bookmarkId === bookmark.id &&
          sc.id === definition.scenarioId && preset.id === definition.familyPreset &&
          definition.provinceId === provId && definition.characterName === name &&
          definition.sex === sex && definition.culture === cultureId &&
          definition.religion === religionId &&
          pr.settlements && pr.settlements[settIdx] &&
          pr.settlements[settIdx].site === definition.settlementSite) {
        me.portraitProfile = definition.portraitProfile;
        break;
      }
    }
    if (!sc.rulerRealmId && !sc.existingPerson && !sc.originalPrincipal && !sc.mobilePrincipal) me.dyn =
      householdStep('house', function () { return FB.dynastyName(cultureId, me.name, pr.name, me.sex, state); });
    for (const skill in (startEffects.skills || {})) {
      if (Object.prototype.hasOwnProperty.call(startEffects.skills, skill)) {
        me.skills[skill] = Math.max(0, me.skills[skill] + startEffects.skills[skill]);
      }
    }
    state.player.charId = me.id;
    // A historical start may declare an ancestor as the founder of its house.
    state.player.houseFounderId = FB.startHouseFounderId(state, sc, me);
    if (sc.mobilePrincipal) state.seed = seedCode(seedStr, bookmark.id, sc.id, provId, me.sex, me.name,
      preset.id, settIdx, cultureId, religionId, pr);
    if (sc.mobilePrincipal && !FB.adoptStartingMobilePrincipal(state, sc))
      throw new Error(FB.T('Starting household has no matching authored person.'));
    const careerStarted = householdStep('career', function () {
      return FB.setCareer(state, me, sc.profession, startEffects.careerRank || 'journeyman');
    });
    // Apply the authored initial rank to new households after career admission.
    if (careerStarted && startEffects.careerRank && !sc.rulerRealmId &&
        !sc.existingPerson && !sc.originalPrincipal && !sc.mobilePrincipal) {
      me.career.rank = startEffects.careerRank;
    }
    if (me.career && startEffects.careerExperience !== undefined) {
      me.career.experience = startEffects.careerExperience;
    }

    /* Issued kit is ordinary exact-instance gear. Exact definitions consume
       the historical item draws; a named pool adds one deliberate seeded pick. */
    householdStep('items', function () { grantStartingItems(state, me, startEffects); });

    if (!sc.rulerRealmId && !sc.existingPerson && !sc.originalPrincipal && !sc.mobilePrincipal && !sc.broughtFrom) {
      // parents, the first rung of the kin tree
      const dad = householdStep('father', function () { return FB.makeCharacter(state, {
        sex: 'm', culture: cultureId, religion: religionId,
        born: me.born - FB.ri(20, 40), role: 'parent', quality: 1, dyn: me.dyn,
        station:FB.station.socialClass(sc, state), unfree:FB.station.isSerf(sc, state)
      }); });
      const mom = householdStep('mother', function () { return FB.makeCharacter(state, {
        sex: 'f', culture: cultureId, religion: religionId,
        born: me.born - FB.ri(20, 34), role: 'parent',
        station:FB.station.socialClass(sc, state), unfree:FB.station.isSerf(sc, state)
      }); });
      dad.health = 8; mom.health = 8;
      if (FB.permitsMatrilinealMarriage(state, cultureId)) mom.dyn = me.dyn;
      dad.spouseId = mom.id; mom.spouseId = dad.id;
      FB.sealMarriageLineage(state, dad, mom, FB.preferredMarriageLineage(state, dad, mom));
      dad.childrenIds.push(me.id); mom.childrenIds.push(me.id);
      me.fatherId = dad.id; me.motherId = mom.id;

      /* Patronymic starts record the father whose name each byname actually
         carries. The house id remains stable even though personal bynames vary. */
      if (FB.cultureOf(cultureId).dyn === 'patronym') {
        const granddad = householdStep('grandfather', function () { return FB.makeCharacter(state, {
          sex:'m', culture:cultureId, religion:religionId,
          born:dad.born - FB.ri(20, 40), role:'grandparent',
          quality:1, dyn:me.dyn, byname:'', station:FB.station.socialClass(sc, state),
          unfree:FB.station.isSerf(sc, state)
        }); });
        const grandmom = householdStep('grandmother', function () { return FB.makeCharacter(state, {
          sex:'f', culture:cultureId, religion:religionId,
          born:dad.born - FB.ri(18, 34), role:'grandparent',
          station:FB.station.socialClass(sc, state), unfree:FB.station.isSerf(sc, state)
        }); });
        granddad.health = 8; grandmom.health = 8;
        if (FB.permitsMatrilinealMarriage(state, cultureId)) grandmom.dyn = dad.dyn;
        granddad.spouseId = grandmom.id; grandmom.spouseId = granddad.id;
        FB.sealMarriageLineage(state, granddad, grandmom, FB.preferredMarriageLineage(state, granddad, grandmom));
        granddad.childrenIds.push(dad.id); grandmom.childrenIds.push(dad.id);
        dad.fatherId = granddad.id; dad.motherId = grandmom.id;
        dad.byname = FB.patronym(granddad.name, dad.sex);
        me.byname = FB.patronym(dad.name, me.sex);
      }

      // siblings — a safety net of heirs
      const nSib = householdStep('siblings', function () { return FB.ri(1, 2); });
      for (let i = 0; i < nSib; i++) {
        const sib = householdStep('sibling' + i, function () { return FB.makeCharacter(state, {
          culture: cultureId, religion: religionId,
          born: me.born + (FB.ri(-6, 6) || 2), // never a same-year twin
          role: 'sibling', dyn: me.dyn,
          fatherId:dad.id, motherId:mom.id,
          station:FB.station.socialClass(sc, state), unfree:FB.station.isSerf(sc, state)
        }); });
        sib.health = 8;
        sib.fatherId = dad.id; sib.motherId = mom.id;
        dad.childrenIds.push(sib.id); mom.childrenIds.push(sib.id);
      }

      /* A preset with a spouse shape adds its family here. Every person draws
         alone, so the added family never moves the shared kin above. */
      if (preset.spouseAge) {
        const spouse = householdStep('spouse', function () { return FB.makeCharacter(state, {
          sex: me.sex === 'm' ? 'f' : 'm',
          culture: cultureId, religion: religionId,
          born: me.born - FB.ri(preset.spouseAge[0], preset.spouseAge[1]),
          role: 'spouse', station:FB.station.socialClass(sc, state),
          unfree:FB.station.isSerf(sc, state)
        }); });
        spouse.health = 8;
        me.spouseId = spouse.id; spouse.spouseId = me.id;
        FB.sealMarriageLineage(state, me, spouse, FB.preferredMarriageLineage(state, me, spouse));
        state.roles.spouse = spouse.id;
        /* no child predates either parent turning sixteen */
        const oldestChild = Math.max(1,
          Math.min(preset.age, start.year - spouse.born) - 16);
        const nKids = householdStep('children', function () {
          return FB.ri(preset.children[0], preset.children[1]);
        });
        for (let k = 0; k < nKids; k++) {
          const minChildAge = k === 0 ? Math.min(preset.eldestMin, oldestChild) : 1;
          const child = householdStep('child' + k, function () { return FB.makeCharacter(state, {
            culture: cultureId, religion: religionId,
            born: start.year - FB.ri(minChildAge, oldestChild),
            dyn: FB.childDynastySource(state, me, spouse, true).dyn,
            fatherId: me.sex === 'm' ? me.id : spouse.id,
            motherId: me.sex === 'm' ? spouse.id : me.id,
            station:FB.station.socialClass(sc, state), unfree:FB.station.isSerf(sc, state)
          }); });
          child.health = 8;
          me.childrenIds.push(child.id); spouse.childrenIds.push(child.id);
        }
      }

    } // ordinary generated household
    if (officeStart && !householdStep('office-family', function () { return FB.prepareStartingOfficeFamily(state, sc, me); }))
      throw new Error(FB.T('Starting church office has no matching holder.'));
    // An authored ruler adopts the realm first; its works follow in placeOpeningWorld.
    if (explicitInfrastructure && !sc.mobilePrincipal && !officeStart && sc.rulerRealmId && !commandStart) {
      if (!step('opening', function () { return FB.prepareStartingLandedHome(state,sc); }) && FB.stories)
        step('stories', function () { FB.stories.start(state, {}); });
      if (!step('adoption', function () { return FB.adoptStartingRealm(state, sc, { deferSetup:true }); }))
        throw new Error('Starting ruler could not adopt the authored realm.');
    }
    if (!sc.mobilePrincipal && !officeStart) initializeStartResources();
    if (sc.originalPrincipal) {
      if (FB.stories) step('stories', function () { FB.stories.start(state, {}); });
      if (!step('adoption', function () { return FB.adoptStartingPrincipal(state, sc); }))
        throw new Error(FB.T('Starting household has no matching authored person.'));
    }
    if (commandStart || officeStart) {
      if (FB.stories) step('stories', function () { FB.stories.start(state, {}); });
      if (!step('adoption', function () { return FB.adoptStartingRealm(state, sc, { deferSetup:true }); }))
        throw new Error('Starting ruler could not adopt the authored realm.');
      // A sitting pope holds the office as an elected one would.
      if (officeStart && FB.papacyOpenPlayerOffice)
        step('office', function () { FB.papacyOpenPlayerOffice(state); });
    }
    if (FB.localFolkArrive) step('local-folk', function () { FB.localFolkArrive(state, provId); });
    if (FB.ensureSettlementLordships)
      step('lordships', function () { FB.ensureSettlementLordships(state, { fresh:true }); });
    if (FB.station.isBaron(sc, state) &&
        !householdStep('barony', function () { return FB.initializeBaronyStart(state); })) {
      FB.state = previousState;
      FB.setRngState(previousRng);
      FB.setUidCounter(previousUid);
      FB.invalidateSettlementLordships(previousState);
      FB.ui.toast('This county has no settlement available for a {term:baron}. Choose another starting rank or county.');
      showScenarios();
      return false;
    }
    if (FB.station.isSerf(sc, state)) {
      /* The integrated tenure sheet and lawful-freedom routes name the exact
         home authority from the first playable frame. Establish the bounded
         local lord/steward cast before tenure snapshots that authority. */
      householdStep('tenure', function () {
        if (FB.getRole) FB.getRole(state, 'lord', true);
        if (FB.ensureSerfTenure && FB.tenureEnabled(state)) FB.ensureSerfTenure(state, 'new_game');
      });
    }

    if (!sc.rulerRealmId && FB.station.isLanded(sc, state)) {
      state.player.liege = (state.holder && state.holder[provId]) || state.owner[provId];
      state.player.liegeOp = 10;
    }
    if (FB.ensureFaithStandingBaselines) {
      FB.ensureFaithStandingBaselines(state);
    }
    if (FB.ensureAgency) step('agency', function () { FB.ensureAgency(state); });
    if (FB.ensureIntrigue) step('intrigue', function () { FB.ensureIntrigue(state); });
    if (FB.ensurePolitics) step('political-mood', function () { FB.ensurePolitics(state); });
    if (explicitInfrastructure) step('scripted', function () { FB.scriptedTick(state); });
    if (sc.rulerRealmId && !explicitInfrastructure && !commandStart && !officeStart) {
      if (FB.stories) step('stories', function () { FB.stories.start(state, {}); });
      if (!step('adoption', function () { return FB.adoptStartingRealm(state, sc); }))
        throw new Error('Starting ruler could not adopt the authored realm.');
    }
    if (FB.stories) step('story-tracks', function () {
      FB.stories.start(state, { tracks:FB.startTracks(sc, provId, FB.campaignBookmark(state)), sealAttachments:true });
    });
    state.seasonMark.gold = state.player.gold;
    // A new campaign is fresh: fresh-only institutions join its opening roster.
    if (FB.ensureLocalInstitutions)
      step('local-institutions', function () { FB.ensureLocalInstitutions(state, null, { fresh:true }); });
    if (FB.churchLands) step('church-lands', function () { FB.churchLands.open(state, FBDATA.realms); });
    if (FB.ensureInstitutions) step('institutions', function () { FB.ensureInstitutions(state, { silent:true }); });
    // Adoption and opening stories establish the final vassal roster. Give
    // fresh campaigns the same canonical local records as matching restores.
    if (FB.ensureLocalGovernment) step('local-government', function () { FB.ensureLocalGovernment(state, true); });
    // Adopted people and opening households must already have the same
    // stepfamily links that restore derives, without advancing the RNG stream.
    if (FB.ensureStepRelations) {
      const stepfamilyRng = FB.getRngState();
      try {
        FB.ensureStepRelations(state);
      } finally {
        FB.setRngState(stepfamilyRng);
      }
    }
    if (FB.production) step('production', function () { FB.production.initialize(state); });
    if (FB.openingGoals) householdStep('goals', function () { FB.openingGoals.start(state); });
    // Restore ensures the games ledger; a new campaign starts in that same shape.
    if (FB.tournaments) step('tournaments', function () { FB.tournaments.ensure(state); });
    state.player.focus = startEffects.focus || FB.defaultFocus(state);
    const firstPlayerOnboarding = !G.uiPrefs.tipsGrandfathered &&
      !G.uiPrefs.onboardingStarted;
    if (firstPlayerOnboarding) {
      G.uiPrefs.onboardingStarted = true;
      G.saveUiPrefs();
      state.player.flags.tutorial = 1; // offered once per browser profile
    }
    /* A rank this known person holds without land, kept for life. It names
       the following the person heads, if any, so an heir who takes it over
       keeps the rank (FB.station.personalRank). */
    if (sc.landlessRank !== undefined && !FB.startLandlessRankFault(sc)) {
      state.player.landlessRank = { version:1, tier:sc.landlessRank.tier, charId:state.player.charId,
        realmId:FB.mobile && FB.mobile.headedFollowing ? FB.mobile.headedFollowing(state) || null : null };
    }
    state.peakTitleData = FB.playerStatusTitleSnapshot
      ? FB.playerStatusTitleSnapshot(state) : FB.titleSnapshot(state);
    if (FB.notePlayerStatus) FB.notePlayerStatus(state, state.peakTitleData);
    if (FB.ensureLifeHistories) FB.ensureLifeHistories(state);
    G.paused = true;

    FB.ui.mapDirty();
    FB.map.playerProv = provId;
    FB.ui.showGame();
    FB.map.centerOn(provId, 2.0);
    FB.ui.refresh();
    /* A person without a family name, and a family named after a place, each
       get their own whole sentence. */
    const housePlace = FB.housePlace(me.dyn);
    FB.news(state, housePlace ? FB.message('news.life.chronicle_begins_house',
      { place: housePlace, province: pr.name, year: state.date.year }) :
      me.dyn ? FB.msg('news.life.chronicle_begins',
      '📖 The chronicle of {dynasty} begins in {province}, {year} AD.',
      { dynasty: me.dyn, province: pr.name, year: state.date.year }) :
      FB.message('news.life.chronicle_begins_named',
        { name: me.name, province: pr.name, year: state.date.year }));
    const intro = FB.faithValue(state, religionId, 'intro').value || { path:'intro_other' };
    let introPath = 'intro';
    if (intro.path && sc[intro.path]) introPath = intro.path;
    else if (intro.female && sex === 'f' && sc.intro_f) introPath = 'intro_f';
    /* A rise path's own words replace these. Quick Starts keep their text. */
    const risePath = sc.pathIntros && quickStartId === 'custom' ? FB.risePaths.idFor(state, me) : null;
    if (risePath && Object.prototype.hasOwnProperty.call(sc.pathIntros, risePath)) {
      introPath = 'pathIntros.' + risePath;
    }
    const introHint = !firstPlayerOnboarding ||
      (G.uiPrefs && G.uiPrefs.hideBeginnerHints)
      ? FB.T('The Deeds tab lists your daily focus and one-shot deeds.')
      : sc.onboarding === 'ruler'
        ? FB.T('Watch the Deeds tab: your Ruling a court checklist is listed there.')
        : FB.T('Watch the Deeds tab: your First steps are listed there.');
    const serfIntroPointer = FB.activeSerfTenure &&
      FB.activeSerfTenure(state)
      ? '<p class="hint" data-serf-start-pointer>' + FB.esc(FB.colonateTenure(state) ? FB.T(
        'Review estate & freedom in Deeds shows your tenancy and release routes. First steps remain in Deeds.') : FB.T(
        'Your station and routes to freedom are in Rank & Realm. First steps remain in Deeds.')) + '</p>'
      : '';
    FB.ui.openModal('Your Story Begins', '<div class="gm-body-text"><p>' +
      FB.esc(FB.dataText(state, state.player.charId, 'scenario', sc.id, sc, introPath, {})) +
      '</p><p class="hint">' +
      FB.esc(introHint) +
      '</p>' + serfIntroPointer +
      '</div><button class="btn primary" id="gm-go">' + FB.esc(FB.T('Begin')) + '</button>');
    $('gm-go').addEventListener('click', function () {
      FB.ui.closeModal();
      if (firstPlayerOnboarding && FB.ui.resumeFirstPlayerTip) {
        FB.ui.resumeFirstPlayerTip();
      }
    });
    FB.save.autosave();
    FB.save.warnIfBlocked();
    beginTelemetrySession('new-campaign');
    trackTelemetry('campaign-started', {
      entry_type:'new-campaign',
      scenario:sc.id,
      family_preset:preset.id,
      starting_location:provId,
      starting_culture:me.culture,
      starting_religion:me.religion
    });
  };

  /* ================= observe mode =================
     New Game → 👁 Observe: a world without a protagonist. The player object
     exists so every system that reads it keeps working, but nothing personal
     ever ticks — passDay only turns the calendar and runs the world. Nothing
     is autosaved: an afternoon of watching must not bury a real life. */
  G.startObserve = function () {
    if (!G.campaignReady(FB.activeBookmarkId)) return false;
    if (!FB.activeBookmark || !FB.bookmarkAvailable(FB.activeBookmark.id) ||
        G.pending && G.pending.bookmarkId && G.pending.bookmarkId !== FB.activeBookmark.id) {
      FB.ui.toast(FB.bookmarkUnavailableReason(G.pending && G.pending.bookmarkId || FB.activeBookmarkId));
      return false;
    }
    if (!runtimeWorldReady()) return false;
    G.observe = false; // startObserve sets it below; clear any stale state first
    document.body.classList.remove('observing');
    // watchers share worlds too: a bare seed re-seeds the home pick and politics
    const seedStr = (G.pending && G.pending.seed) || freshSeed();
    FB.seedRng(FB.hashSeed(seedStr));
    const bookmark = FB.activeBookmark;
    const start = {
      id:bookmark.id, year:bookmark.date.year,
      season:bookmark.date.season, day:bookmark.date.day
    };
    const step = creationSteps(seedStr, start);
    const home = step('observer|home', function () {
      return FB.pick(FB.world.provs.filter(function (p) { return !p.wasteland; }));
    });
    const state = {
      v: 2,
      seed: seedStr,
      start:start,
      date: { year:start.year, season:start.season, day:start.day },
      turn: 0, generation: 1, slotDays: [],
      chars: {}, roles: {}, eventQueue: [], log: [], legends: [], flags: {}, buildings: {},
      realmTech: {}, realmTechMigration: 2, techSeeded:0,
      itemInstances: {}, itemNextId: 1,
      armies: [], armyDown: {}, armyDownSurvival: {}, armyDetachmentDown: {},
      armyCohorts: {},
      alliances: [], truces: {},
      faiths: {}, faithRelations: {}, faithNextId: 1,
      cultures: {}, cultureNextId: 1,
      religiousHeads: {},
      religiousHeadVacancies: {},
      papacy: null,
      greatHolyWar: null,
      greatHolyWarHistory: {},
      modifiers: { county:{} },
      siblingCourtships: {},
      politics: null,
      player: {
        charId: null, houseFounderId:null, inheritedHouseholdIds:[], familyParentMigration:1,
        tier: 0, profession: FB.roleCareer('labor'), professionBack: null,
        gold: 0, prestige: 0, piety: 0,
        provinceId: home.id, liege: null, liegeOp: 0, liegeOps: {},
        faithStandingMigration:0, realmStandingFaithBases:{},
        warService: 0, liegeGrants: 0, gentryGeneration: null,
        freeholderGeneration: null,
        developmentBaselineMigration: 1, ducalRankMigration: 1,
        militaryCommand:null,
        lineDepth: 1,
        traitProgress: {},
        flags: {}, cooldowns: {}, fired: {}, courtingId: null,
        courtshipTerms: null, suitorIds: null,
        socialAttention: {}, friendContacts: {}, socialGiftTurns: {}, realmGiftTurns: {},
        giftDeliveries: [],
        rivalContacts: {}, rivalPeace: {}, rivalry: null,
        provs: [], war: null, greatHolyWar: null, plot: null,
        travel:null, travelSettlement:null, travelHistory:[],
        aggressiveWars: [],
        focus: null, dead: false, holdings: [], retainers: [],
        localCouncil:null, castellany:null,
        capitalRelocation: null,
        protections: {},
        householdStandards: {},
        educationPolicy: { focus:null, instructionMode:'manual', feeCap:0 },
        matchPolicy: {
          enabled:false, agePreference:'close', minStation:0, maxDowry:null,
          maxGold:null, maxPrestige:null
        },
        guildMonopolies: { incoming:null, outgoing:null },
        items: [], loadouts: {}, itemMigration: 1,
        landPlots: [], landPlotMigration:1, manor:null, fabricatedClaim: null, auction: null, royalCompact: null
      },
      pregnant: null, peakTier: 0, peakTitleData: null,
      seasonMark: { gold: 0, prestige: 0, piety: 0 }, seasonNet: null
    };
    if (FB.ensureHistoricalAmbitions) FB.ensureHistoricalAmbitions(state);
    FB.state = state;
    step('politics', function () { FB.initPolitics(state); });
    if (FB.ensureWars) step('wars', function () { FB.ensureWars(state); });
    if (bookmark.openingInfrastructure === undefined && FB.repairForts)
      step('forts', function () { FB.repairForts(state); });
    if (bookmark.openingInfrastructure === undefined) step('scripted', function () { FB.scriptedTick(state); });
    // a placeholder soul, never shown — some panels dereference it blindly
    const me = step('observer|person', function () { return FB.makeCharacter(state, {
      name: FB.randomName(home.culture, 'm', null, undefined, home.religion), sex: 'm',
      culture: home.culture, religion: home.religion,
      born: start.year - 30, quality: 0, traitsN: 0, station:0, unfree:true
    }); });
    state.player.charId = me.id;
    state.player.houseFounderId = me.id;
    if (bookmark.openingInfrastructure !== undefined) {
      step('infrastructure', function () { FB.initializeOpeningInfrastructure(state); });
      if (FB.repairForts) step('forts', function () { FB.repairForts(state); });
    }
    if (FB.initializeOpeningLandmarks) step('landmarks', function () { FB.initializeOpeningLandmarks(state); });
    initializeWorldResources(state, step);
    if (FB.ensureSettlementLordships)
      step('lordships', function () { FB.ensureSettlementLordships(state, { fresh:true }); });
    if (FB.ensureFaithStandingBaselines) {
      FB.ensureFaithStandingBaselines(state);
    }

    if (bookmark.openingInfrastructure !== undefined) step('scripted', function () { FB.scriptedTick(state); });
    // A watcher has no scenario, so only the bookmark's world stories attach.
    if (FB.stories) step('stories', function () { FB.stories.start(state, { sealAttachments:true }); });
    if (FB.ensureLocalInstitutions)
      step('local-institutions', function () { FB.ensureLocalInstitutions(state, null, { fresh:true }); });
    if (FB.churchLands) step('church-lands', function () { FB.churchLands.open(state, FBDATA.realms); });
    if (FB.tournaments) step('tournaments', function () { FB.tournaments.ensure(state); });
    if (FB.production) step('production', function () { FB.production.initialize(state); });
    G.observe = true;
    G.paused = false;
    document.body.classList.add('observing');
    document.body.classList.toggle('obshidepanel', G.obsBare); // a returning watcher's preference
    FB.ui.mapDirty();
    FB.map.playerProv = null;
    FB.ui.showGame();
    FB.map.fitView();
    FB.map.select(null);
    FB.ui.showTab('log', { history:false });
    FB.ui.refresh();
    FB.news(state, FB.msg('news.life.observe_begins',
      '👁 You settle in to watch the realms go about their centuries.', {}));
    FB.ui.toast('☰ → Settings sets the speed of days.');
    beginTelemetrySession('observer-mode');
    trackTelemetry('observer-mode-started', { entry_type:'observer-mode' });
  };

  /* Local, opt-in diagnostics. No storage, telemetry, timers or wrapped functions
     are added until explicitly enabled in this page's developer console. */
  function localTimingAllowed() {
    const host = window.location.hostname;
    return window.location.protocol === 'file:' ||
      ((window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
        (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1'));
  }
  let timingEnabled = false;
  G.fastForwardTiming = {
    last:null,
    enable:function (enabled) {
      if (G.fastForwarding) return false;
      timingEnabled = enabled === true && localTimingAllowed();
      return timingEnabled;
    },
    isEnabled:function () { return timingEnabled && localTimingAllowed(); }
  };
  // Only called at the edges of an enabled profiling burst. No repairing readers.
  function timingWorkload(state) {
    state = state || {};
    const out = { turn:state.turn, date:Object.assign({}, state.date),
      armies:0, holyWarArmies:0, marchingArmies:0, starvingArmies:0, soldiers:0,
      treasuryAccounts:0, treasuryGold:0, militaryAccrued:0, activeWars:0,
      provisionsStock:0, marketTurn:state.market ? state.market.lastTurn : null };
    for (const army of state.armies || []) {
      out.armies++; out.soldiers += Number(army.men) || 0;
      if (army.warId === 'holy') out.holyWarArmies++;
      if (army.moveLeft > 0 || (army.path && army.path.length)) out.marchingArmies++;
      if (army.supply !== undefined && army.supply <= 0) out.starvingArmies++;
    }
    for (const rid of Object.keys(state.realms || {})) {
      const realm = state.realms[rid], account = realm && realm.treasury;
      if (!realm || !realm.alive || !account || account.retired) continue;
      out.treasuryAccounts++;
      out.treasuryGold += Number(account.gold) || 0;
      out.militaryAccrued += Number(account.militaryAccrued) || 0;
    }
    for (const id of Object.keys(state.wars || {})) {
      if (state.wars[id] && state.wars[id].status === 'active') out.activeWars++;
    }
    const market = state.market, good = market && market.goods ? market.goods.indexOf('provisions') : -1;
    if (good >= 0) for (const pid of Object.keys(market.counties || {})) {
      const row = market.counties[pid];
      out.provisionsStock += Number(row && row[0] && row[0][good]) || 0;
    }
    const lordships = state.settlementLordships || {}, counties = lordships.counties || {};
    out.settlements = { recordedCounties:0, established:0, delegated:0,
      baronAccounts:Object.keys(lordships.accounts || {}).length,
      foundingProjects:Object.keys(lordships.founding || {}).length };
    Object.keys(counties).forEach(function (pid) {
      const county = counties[pid];
      if (!county) return;
      out.settlements.recordedCounties++;
      out.settlements.established += Number(county.established) || 0;
      out.settlements.delegated += Object.keys(county.lordships || {}).length;
    });
    const holy = state.greatHolyWar;
    out.holyWar = holy ? { id:holy.id, phase:holy.phase, resolve:holy.resolve,
      attackers:(holy.participants && holy.participants.attackers || []).length,
      defenders:(holy.participants && holy.participants.defenders || []).length } : null;
    return out;
  }
  function beginFastForwardTiming() {
    if (!G.fastForwardTiming.isEnabled()) return null;
    const now = function () { return window.performance.now(); };
    const started = now(), startTurn = FB.state.turn;
    const workloadStart = timingWorkload(FB.state);
    const rows = Object.create(null), counters = Object.create(null), restore = [], stack = [];
    let waitingSince = started, waitingMs = 0, batches = 0, done = false;
    function enter(label) {
      const entry = { label:label, started:now(), children:0 };
      stack.push(entry);
      return entry;
    }
    function leave(entry) {
      const elapsed = now() - entry.started;
      stack.pop();
      if (stack.length) stack[stack.length - 1].children += elapsed;
      const row = rows[entry.label] || (rows[entry.label] = { calls:0, totalMs:0, selfMs:0, maxMs:0 });
      row.calls++; row.totalMs += elapsed; row.selfMs += elapsed - entry.children;
      row.maxMs = Math.max(row.maxMs, elapsed);
    }
    let repeatTurn = null, repeatKeys = Object.create(null);
    G._fastForwardTiming = { enter:enter, leave:leave,
      repeat:function (label, key, turn) {
        if (repeatTurn !== turn) { repeatTurn = turn; repeatKeys = Object.create(null); }
        const group = repeatKeys[label] || (repeatKeys[label] = Object.create(null));
        const suffix = group[key] ? ' repeated same day' : ' distinct same day';
        group[key] = true;
        counters[label + suffix] = (counters[label + suffix] || 0) + 1;
      },
      count:function (label, amount) {
        counters[label] = (counters[label] || 0) + (amount === undefined ? 1 : amount);
      }
    };
    restore.push(function () { delete G._fastForwardTiming; });
    function wrap(owner, key, label, annualOnly) {
      if (!owner || typeof owner[key] !== 'function') return;
      const original = owner[key];
      const wrapper = function () {
        if (annualOnly && !stack.some(function (entry) {
          return typeof annualOnly === 'string' ? entry.label.indexOf(annualOnly) === 0 : entry.label === 'worldTick';
        })) return original.apply(this, arguments);
        const entry = enter(label);
        try { return original.apply(this, arguments); }
        finally { leave(entry); }
      };
      // Instrumentation must preserve the cache contract of canonical readers.
      if (original.militaryCacheSafe !== undefined) wrapper.militaryCacheSafe = original.militaryCacheSafe;
      owner[key] = wrapper;
      restore.push(function () { if (owner[key] === wrapper) owner[key] = original; });
    }
    wrap(G, 'passDay', 'Simulation (all days)');
    wrap(FB, 'armyTick', 'Armies');
    // Arrival helpers only: do not time every pending courier's daily check.
    ['giftDeliveryEnsure', 'adjustStanding', 'noteRulerGift', 'noteSocialGift',
      'realmGiftTurns', 'chronicleNoteHead',
      'rulerGiftUsesFavor', 'treasuryTransfer', 'msg', 'news'].forEach(function (key) {
      wrap(FB, key, 'Gift input: ' + key, 'giftDeliveryTick');
    });
    ['tickFocus', 'tickSocialAttention', 'localGovernmentDay', 'scriptedTick',
      'fortificationDay', 'religiousHeadRecoveryTick', 'papacyDay', 'guildMonopolyTick',
      'modifierTick', 'intrigueDay', 'politicsDay', 'institutionsDay', 'financeDay',
      'greatHolyWarTick', 'travelTick', 'giftDeliveryTick', 'freedomDay', 'tenureDay',
      'educationStoryDay', 'pickDailyEvents'].forEach(function (key) { wrap(FB, key, key); });
    ['historicalAmbitionsSeason', 'intrigueSeason', 'marketSeason', 'livelihoodSeason',
      'enterpriseUpgradeSeason', 'marketSettleHouseholdNecessities', 'papacySeason',
      'householdStandardsSeason', 'retainerSeason', 'enterpriseLaborSeason', 'educationSeason',
      'realmPolicySeason', 'techSeason', 'playerWarTick', 'devastationSeason',
      'greatHolyWarSeason', 'sacredCustodySeason', 'tickForeignPolicy', 'financeSeason', 'fiscalSeason', 'fiscalDay',
      'tickRivalry', 'financeYear', 'worldTick'].forEach(function (key) { wrap(FB, key, key); });
    ['ensureWars', 'campaignDaily', 'assignCampaignHosts', 'armiesEnsure',
      'recruitmentTerritory', 'aiBaseHost', 'alliedReinforcement', 'fortGarrisonBurden', 'orderArmy', 'armyRegroupGoal',
      'armyCanPursue', 'rebellionsAfterArmies', 'maybeQueuePlayerSiegeEvent',
      'fortSiegeStatus'].forEach(function (key) { wrap(FB, key, 'Army operation: ' + key); });
    ['ensureReligiousHeads', 'religionIds', 'canRestoreReligiousHead',
      'canClaimReligiousHead', 'restoreReligiousHead', 'claimReligiousHead',
      'ensureGreatHolyWar', 'greatHolyWarTargets'].forEach(function (key) {
      wrap(FB, key, 'Religious operation: ' + key);
    });
    ['armyProvisionQuote', 'armySupplyGoal', 'marketProvisionSource',
      'marketWithdrawProvisions', 'armyMarketDemand', 'armyProvisionSeason',
      'armyProducerSnapshot', 'armyProducerSettle'].forEach(function (key) {
      wrap(FB, key, 'Logistics operation: ' + key);
    });
    ['countyTaxBase', 'countySettlementTax', 'countyPopulationFactor',
      'countyModifierSnapshot', 'countyPopularSupport', 'modBonus', 'techBonus'].forEach(function (key) {
      wrap(FB, key, 'Treasury input: ' + key, 'Treasury:');
    });
    ['armyProvisionUse', 'techBonus', 'armiesHostile', 'fortAt', 'fortBlocksArmy'].forEach(function (key) {
      wrap(FB, key, 'Provisioning input: ' + key, 'Logistics operation:');
    });
    ['ensureDynasticState', 'checkAllCrownRecognition', 'fortAIYear', 'populationYear',
      'papacyYearly', 'greatHolyWarYearly', 'familyLinksSnapshot', 'ensureRealmSuccession',
      'refreshRealmSuccession', 'advanceRealmSuccession', 'killChar', 'compactCourtRecord',
      'aiRaidTick', 'vassalBreakawayChance', 'realmsAdjacent', 'formAlliance',
      'rulerAgencyYearly', 'aiBuildingsYear'].forEach(function (key) {
      wrap(FB, key, 'World annual operation: ' + key, true);
    });
    ['ensurePopulationState', 'enterpriseUpgradeEffectsByCounty', 'countyPopulationCapacity', 'countyMigrationAttraction'].forEach(function (key) {
      wrap(FB, key, 'Population annual operation: ' + key, true);
    });
    ['settlementFoundingDay', 'settlementLordshipSeason', 'settleBaronyAccounts',
      'directSettlements', 'holdsSettlementInCounty', 'settlementCapacityProjection', 'settlementActorFiscal',
      'settlementFiscalProjection', 'settlementCountyPenalty', 'settlementPopulationShares',
      'settlementGrantRecipient', 'ensureSettlementLordships'].forEach(function (key) {
      wrap(FB, key, 'Settlement operation: ' + key);
    });
    ['realmIdForRulerCharacter', 'realmRulerCharacterSnapshot', 'realmHeldCounties',
      'settlementPopulations', 'buildingBonusAt', 'kinOf'].forEach(function (key) {
      wrap(FB, key, 'Settlement input: ' + key, 'Settlement operation:');
    });
    wrap(FB, 'recruitmentCountyBlocked', 'Army operation: recruitmentCountyBlocked');
    wrap(FB.save, 'autosave', 'Autosave scheduling');
    wrap(FB.save, 'serialize', 'Save serialization');
    wrap(FB.ui, 'runEvents', 'Event UI');
    wrap(FB.ui, 'fastForwardFinished', 'Final UI refresh');
    return {
      batch:function () { waitingMs += now() - waitingSince; batches++; },
      wait:function () { waitingSince = now(); },
      finish:function (reason) {
        if (done) return;
        done = true;
        let workloadEnd;
        try { workloadEnd = timingWorkload(FB.state); }
        finally { restore.forEach(function (undo) { undo(); }); }
        const elapsed = now() - started;
        const report = {
          reason:reason, days:FB.state.turn - startTurn, batches:batches,
          elapsedMs:elapsed, betweenBatchesMs:waitingMs,
          simulationMs:rows['Simulation (all days)'] ? rows['Simulation (all days)'].totalMs : 0,
          version:FB.VERSION, observe:!!G.observe,
          workload:{ start:workloadStart, end:workloadEnd },
          rows:rows, counters:counters,
          note:'Rows are inclusive totals; selfMs excludes timed children. Simulation calls count the pieces of days done in one go, not days; the rest of a day that an input or a save finishes is not in that row. Workload snapshots run only at burst boundaries. Host-days count daily supply-pass visits. Waiting includes browser work. Deferred paint and IndexedDB completion are not measured.'
        };
        G.fastForwardTiming.last = report;
        if (window.console) {
          console.log('Fast-forward timing', report);
          if (console.table) { console.table(rows); console.table(counters); }
        }
      }
    };
  }

  /* ================= daily loop ================= */
  function scheduleSlots(s) {
    // 1-2 random event days this season, mirroring the old per-season pacing;
    // war is busier — a personal war guarantees an extra happening
    s.slotDays = [FB.ri(3, 88)];
    if (FB.chance(0.3)) s.slotDays.push(FB.ri(3, 88));
    if (FB.atWarPersonally(s)) s.slotDays.push(FB.ri(3, 88));
  }
  G.scheduleSlots = scheduleSlots;

  /* Advance one day. opts.skipFocus: an instant deed filled this day instead;
     opts.liveTick: the natural clock may leave heavy panel DOM mounted;
     opts.deferUi: an active fast-forward owns the completion refresh.
     Returns 'event' | 'dead' | 'season' | 'day' (or undefined if blocked).
     pauseDay: asked after each phase, and after each piece of a phase that is
     done in several, while more may follow. When it says true
     the day stays open and the result is 'open'; the next such call goes on
     with that day. Without pauseDay the whole day is done at once. */
  G.passDay = function (opts, pauseDay) {
    const helpers = {
      noteCampaignActivation:noteCampaignActivation, scheduleSlots:scheduleSlots,
      yearlyLife:yearlyLife, birthTick:birthTick
    };
    if (!pauseDay || openDayRunning) {
      G.finishOpenDay();
      return FB.dayPhases.run(opts, helpers);
    }
    if (dayHolds) return 'open';
    if (openDay && openDay.state !== FB.state) openDay = null;
    if (!openDay) openDay = FB.dayPhases.start(opts, helpers, true);
    // A day that something else finished still owes its result to this caller.
    const result = openDay.done ? openDay.context.result : runOpenDay(pauseDay);
    if (result !== 'open') openDay = null;
    return result;
  };

  /* ---------- a day left open between two frames ----------
     Nothing outside may see or change half a day. Whatever acts on the
     campaign or stores it finishes the open day first, in one go; a reader
     that runs on a timer or a frame waits while G.dayOpen() is true, because
     a lookup made in the middle of a day could fill a cache of that turn. */
  let openDay = null;
  let openDayRunning = false; // one of its phases is running now
  let dayHolds = 0; // inputs whose own zero-delay timers have not run yet
  function runOpenDay(pauseDay) {
    const day = openDay;
    openDayRunning = true;
    try {
      while (FB.dayPhases.step(day)) {
        if (pauseDay && pauseDay(day)) return 'open';
      }
      return day.context.result;
    } catch (error) {
      // A day whose phase failed cannot go on, and no other may follow by itself.
      openDay = null;
      G.paused = true;
      throw error;
    } finally { openDayRunning = false; }
  }
  G.dayOpen = function () {
    return !!openDay && !openDay.done && !openDayRunning && openDay.state === FB.state;
  };
  G.finishOpenDay = function () {
    if (G.dayOpen()) runOpenDay();
  };
  /* Input reaches this listener before any control. The day it interrupts is
     finished, and no new one opens until the timers its handlers start have
     run: those reopen sheets and read the campaign too. */
  function finishDayForInput(event) {
    if (!G.fastForwarding && !G.dayOpen()) return;
    // Holding F down only asks for the skip that is already running.
    if (event.type === 'keydown' && event.repeat && (event.key === 'f' || event.key === 'F')) return;
    G.finishOpenDay();
    dayHolds++;
    setTimeout(function () {
      setTimeout(function () { dayHolds--; }, 0);
    }, 0);
  }
  ['pointerdown', 'pointerup', 'click', 'keydown', 'input', 'change',
    'popstate', 'visibilitychange'].forEach(function (type) {
    window.addEventListener(type, finishDayForInput, { capture:true, passive:true });
  });

  /* Fast-forward until something happens: an event, a new season, or death.
     The simulation remains one authoritative day at a time, but neither a whole
     autoresolved season nor the last day of one may monopolize the browser's
     main thread, so a day can go on in the next frame after any of its phases. */
  /* Milliseconds of work before the page gets a frame, looked at between two
     phases. Some phases take 30 or more in one go, so none begins later. */
  const FAST_FORWARD_FRAME_BUDGET = 12;
  /* The same inside a phase done in pieces, in a frame that began with seasonal
     or yearly work. Every frame given away costs the skip some waiting, and
     that work is many times an ordinary day. */
  const FAST_FORWARD_SEASON_BUDGET = 40;
  /* The time budget is the primary responsiveness guard. A two-day cap added
     a 45-frame floor to a quiet season, so retain a modest coarse-timer cap
     without forcing cheap days to wait for dozens of paints. */
  const FAST_FORWARD_MAX_DAYS_PER_FRAME = 6;
  G.fastForwarding = false;

  /* The first start of time in this life (Play, Space or fast-forward) is
     First steps' "let the days flow". In a fresh campaign it is also the
     first-play-pressed telemetry step, which records whether a focus had
     been chosen and a deed done first, to show whether players learn the
     focus-then-Play loop. A life whose time already flowed changes nothing. */
  function notePlayerTimeStarted(fastForward) {
    const s = FB.state;
    if (!s || !s.player || !s.player.flags || G.observe) return;
    const first = !s.player.flags.tut_unpause;
    s.player.flags.tut_unpause = 1;
    const record = first ? ensureCampaignTelemetry(s) : null;
    if (!record) return;
    noteCampaignActivation('firstPlayPressed', 'first-play-pressed', {
      fast_forward:fastForward ? 1 : 0,
      focus_chosen:record.firstFocusSet ? 1 : 0,
      deed_done:record.firstDeedDone ? 1 : 0
    });
  }

  G.skipAhead = function () {
    if (G.fastForwarding ||
        (FB.ui && FB.ui.coachmarkOpen && FB.ui.coachmarkOpen())) return;
    // An uncollected result of an earlier skip would end this one at once.
    G.finishOpenDay();
    openDay = null;
    /* The button and F pause the ordinary ticker before entering this
       burst. Clear only that existing pause so a new pause raised
       by a coachmark remains distinguishable and can still stop the skip. */
    G.fastForwarding = true;
    G.paused = false;
    notePlayerTimeStarted(true);

    const timing = beginFastForwardTiming();
    let daysLeft = 92;
    let ending = null; // the season has turned and only the refresh is left
    function finishFastForward(reason) {
      try {
        G.fastForwarding = false;
        /* The burst already deferred every intermediate refresh. Ending it with
           setPaused() promoted that work into an exact panel rebuild, so a
           large data-driven Deeds catalogue could monopolize the first usable
           frame after the simulation had actually finished. The live refresh
           below updates the date, resources, controls, and Chronicle while
           retaining the same panel trees ordinary flowing time retains. */
        G.paused = true;
        if (FB.ui && FB.ui.fastForwardFinished) {
          FB.ui.fastForwardFinished({ liveTick:true });
        } else {
          if (FB.ui && FB.ui.refresh) FB.ui.refresh({ liveTick:true });
          if (FB.map && FB.map.request) FB.map.request();
        }
      } finally { if (timing) timing.finish(reason || 'stopped'); }
    }
    function runFastForwardChunk() {
      if (timing) timing.batch();
      try {
        if (ending) {
          finishFastForward(ending);
          return;
        }
        /* A day this skip left open is done to its end, and one that something
           else finished meanwhile still owes its result, before a pause or a
           death counts: a whole day in one go ended the same way. */
        const owed = !!openDay && openDay.state === FB.state;
        if (!owed && (G.paused || !FB.state || FB.state.player.dead)) {
          finishFastForward();
          return;
        }
        const now = window.performance && window.performance.now
          ? function () { return window.performance.now(); }
          : function () { return Date.now(); };
        const started = now();
        /* Seasonal work starts only in a frame of its own. Its pieces may use the
           longer budget, but the next phase does not begin on what is left of it. */
        const seasonal = owed && FB.dayPhases.seasonalNext(openDay);
        const pauseDay = function (day) {
          const budget = seasonal && day.context.unfinished
            ? FAST_FORWARD_SEASON_BUDGET : FAST_FORWARD_FRAME_BUDGET;
          return now() - started >= budget || (!seasonal && FB.dayPhases.seasonalNext(day));
        };
        let daysThisFrame = 0;
        while (daysLeft > 0) {
          const r = G.passDay({ liveTick:true, deferUi:true }, pauseDay);
          // Unfinished, or held back while an input is handled: not a day yet.
          if (r === 'open') break;
          daysLeft--;
          daysThisFrame++;
          const spent = now() - started >= FAST_FORWARD_FRAME_BUDGET;
          if (r === 'season' && !G.paused && spent) {
            ending = r; // the refresh is long work too and waits for the next frame
            break;
          }
          if (r !== 'day' || G.paused) {
            finishFastForward(r || 'blocked');
            return;
          }
          if (daysThisFrame >= FAST_FORWARD_MAX_DAYS_PER_FRAME || spent) break;
        }
        if (daysLeft <= 0 && !ending) {
          finishFastForward();
          return;
        }
        if (timing) timing.wait();
        requestAnimationFrame(runFastForwardChunk);
      } catch (error) {
        if (timing) timing.finish('error');
        G.fastForwarding = false;
        G.paused = true;
        throw error;
      }
    }
    requestAnimationFrame(runFastForwardChunk);
  };

  /* ---------- the flow of days: auto-tick with pause/unpause ----------
     Speed is adjustable (+/- keys or menu → Settings), persists as a
     browser-local UI preference, and defaults to the fastest step. */
  G.SPEEDS = [700, 500, 350, 230, 140]; // ms per day, slowest → fastest
  G.speedIdx = G.SPEEDS.length - 1;
  G.paused = true;
  G.observe = false; // New Game → 👁 Observe: watch a character-less world
  G.obsQuiet = false; //   …silence the world-news toasts while watching
  G.obsBare = false;  //   …hide the Land & Chronicle panel while watching
  G.ACTION_SHORTCUT_DEFAULTS = { q:'action:livelihoods' };
  G.MAIN_TEXT_COLOR_DEFAULT = '#f2eadb';
  G.HELPER_TEXT_COLOR_DEFAULT = '#c9b991';
  G.uiPrefs = {
    speedIdx:G.speedIdx,
    commitmentsCollapsed:false,
    workFiltersCollapsed:true,
    hideBeginnerHints:false,
    hideTips:false,
    eventToastOpensChronicle:false,
    newsFamily:true, newsRealm:true, newsAll:false,
    autoResumeAfterEvents:false,
    tipsSeen:{},
    tipsGrandfathered:false,
    onboardingStarted:false,
    mainTextColor:G.MAIN_TEXT_COLOR_DEFAULT,
    helperTextColor:G.HELPER_TEXT_COLOR_DEFAULT,
    realmHighlightColor:'#e8dec4',
    realmHighlightOpacity:1,
    mapDetail:null, // 'full' or 'simple' once chosen; null follows FBDATA.mapDetail
    scrollZoomSpeed:1, // how far a scroll zooms the map, against the normal step
    textScale:1, // size of all text, on the map too, against the normal one
    mapLabelsLight:false, // light letters with a dark outline instead of the reverse
    musicChoice:null,
    musicVolume:0.55,
    musicBackgroundPlayback:false,
    musicPreferred:{},
    musicRatings:{},
    musicOfflineBanks:{},
    musicOfflineFallback:null,
    musicOfflineAll:false,
    groupDeedsByActionType:false,
    highlightReadyDeeds:false,
    weatherOverlay:true,
    weatherMotion:true, // the weather icons move, where nothing else holds them still
    repeatDeedSectionHotkeys:false,
    actionBindings:{ q:'action:livelihoods' }
  };
  let storedTipsLayer = false;
  let storedOnboardingLayer = false;
  try {
    const storedUiPrefs = JSON.parse(localStorage.getItem(FB.storageKey('fb_ui')) || 'null');
    if (storedUiPrefs && typeof storedUiPrefs === 'object') {
      if (typeof storedUiPrefs.speedIdx === 'number' &&
          isFinite(storedUiPrefs.speedIdx) &&
          Math.floor(storedUiPrefs.speedIdx) === storedUiPrefs.speedIdx &&
          storedUiPrefs.speedIdx >= 0 &&
          storedUiPrefs.speedIdx < G.SPEEDS.length) {
        G.speedIdx = storedUiPrefs.speedIdx;
        G.uiPrefs.speedIdx = storedUiPrefs.speedIdx;
      }
      G.uiPrefs.commitmentsCollapsed =
        Object.prototype.hasOwnProperty.call(
          storedUiPrefs, 'commitmentsCollapsed')
          ? !!storedUiPrefs.commitmentsCollapsed
          : !!storedUiPrefs.hideOngoingCommitments;
      G.uiPrefs.workFiltersCollapsed =
        Object.prototype.hasOwnProperty.call(
          storedUiPrefs, 'workFiltersCollapsed')
          ? !!storedUiPrefs.workFiltersCollapsed
          : true;
      G.uiPrefs.hideBeginnerHints = !!storedUiPrefs.hideBeginnerHints;
      G.uiPrefs.hideTips = !!storedUiPrefs.hideTips;
      G.uiPrefs.eventToastOpensChronicle =
        !!storedUiPrefs.eventToastOpensChronicle;
      G.uiPrefs.newsFamily = storedUiPrefs.newsFamily !== false;
      G.uiPrefs.newsRealm = storedUiPrefs.newsRealm !== false;
      G.uiPrefs.newsAll = storedUiPrefs.newsAll === true;
      if (typeof storedUiPrefs.autoResumeAfterEvents === 'boolean') {
        G.uiPrefs.autoResumeAfterEvents = storedUiPrefs.autoResumeAfterEvents;
      }
      if (storedUiPrefs.tipsSeen && typeof storedUiPrefs.tipsSeen === 'object') {
        G.uiPrefs.tipsSeen = storedUiPrefs.tipsSeen;
      }
      G.uiPrefs.tipsGrandfathered = !!storedUiPrefs.tipsGrandfathered;
      G.uiPrefs.onboardingStarted = !!storedUiPrefs.onboardingStarted;
      storedOnboardingLayer = Object.prototype.hasOwnProperty.call(
        storedUiPrefs, 'onboardingStarted');
      storedTipsLayer = Object.prototype.hasOwnProperty.call(
        storedUiPrefs, 'tipsSeen') ||
        Object.prototype.hasOwnProperty.call(storedUiPrefs, 'tipsGrandfathered');
      if (typeof storedUiPrefs.mainTextColor === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(storedUiPrefs.mainTextColor)) {
        G.uiPrefs.mainTextColor = storedUiPrefs.mainTextColor.toLowerCase();
      }
      if (typeof storedUiPrefs.helperTextColor === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(storedUiPrefs.helperTextColor)) {
        G.uiPrefs.helperTextColor = storedUiPrefs.helperTextColor.toLowerCase();
      }
      if (typeof storedUiPrefs.realmHighlightColor === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(storedUiPrefs.realmHighlightColor)) {
        G.uiPrefs.realmHighlightColor =
          storedUiPrefs.realmHighlightColor.toLowerCase();
      }
      if (typeof storedUiPrefs.realmHighlightOpacity === 'number' &&
          isFinite(storedUiPrefs.realmHighlightOpacity)) {
        G.uiPrefs.realmHighlightOpacity =
          FB.clamp(storedUiPrefs.realmHighlightOpacity, 0, 1);
      }
      G.uiPrefs.mapDetail = storedUiPrefs.mapDetail === 'full' ||
        storedUiPrefs.mapDetail === 'simple' ? storedUiPrefs.mapDetail : null;
      if (typeof storedUiPrefs.scrollZoomSpeed === 'number' &&
          isFinite(storedUiPrefs.scrollZoomSpeed)) {
        // FB.map.scrollZoomSpeed keeps it within the limits
        G.uiPrefs.scrollZoomSpeed = storedUiPrefs.scrollZoomSpeed;
      }
      if (typeof storedUiPrefs.textScale === 'number' &&
          isFinite(storedUiPrefs.textScale)) {
        // G.textScale keeps it within the limits
        G.uiPrefs.textScale = storedUiPrefs.textScale;
      }
      G.uiPrefs.mapLabelsLight = storedUiPrefs.mapLabelsLight === true;
      G.uiPrefs.musicChoice = storedUiPrefs.musicChoice === 'on' ||
        storedUiPrefs.musicChoice === 'off' ? storedUiPrefs.musicChoice : null;
      if (typeof storedUiPrefs.musicVolume === 'number') {
        G.uiPrefs.musicVolume = FB.clamp(storedUiPrefs.musicVolume, 0, 1);
      }
      G.uiPrefs.musicBackgroundPlayback =
        !!storedUiPrefs.musicBackgroundPlayback;
      if (storedUiPrefs.musicPreferred &&
          typeof storedUiPrefs.musicPreferred === 'object') {
        G.uiPrefs.musicPreferred = storedUiPrefs.musicPreferred;
      }
      if (storedUiPrefs.musicRatings &&
          typeof storedUiPrefs.musicRatings === 'object') {
        G.uiPrefs.musicRatings = storedUiPrefs.musicRatings;
      }
      if (storedUiPrefs.musicOfflineBanks &&
          typeof storedUiPrefs.musicOfflineBanks === 'object') {
        G.uiPrefs.musicOfflineBanks = storedUiPrefs.musicOfflineBanks;
      }
      if (typeof storedUiPrefs.musicOfflineFallback === 'string') {
        G.uiPrefs.musicOfflineFallback = storedUiPrefs.musicOfflineFallback;
      }
      G.uiPrefs.musicOfflineAll = !!storedUiPrefs.musicOfflineAll;
      G.uiPrefs.groupDeedsByActionType =
        !!storedUiPrefs.groupDeedsByActionType;
      G.uiPrefs.highlightReadyDeeds = storedUiPrefs.highlightReadyDeeds === true;
      G.uiPrefs.weatherOverlay = storedUiPrefs.weatherOverlay !== false;
      G.uiPrefs.weatherMotion = storedUiPrefs.weatherMotion !== false;
      G.uiPrefs.repeatDeedSectionHotkeys =
        !!storedUiPrefs.repeatDeedSectionHotkeys;
      if (storedUiPrefs.actionBindings &&
          typeof storedUiPrefs.actionBindings === 'object') {
        G.uiPrefs.actionBindings = {};
        for (const key in storedUiPrefs.actionBindings) {
          const target = storedUiPrefs.actionBindings[key];
          if (/^[abgijopqtuwxyz]$/.test(key) &&
              typeof target === 'string' && target) {
            G.uiPrefs.actionBindings[key] = target;
          }
        }
      }
    }
  } catch (e) { /* keep defaults */ }
  /* First-time tips belong to first-time players: an install that already
     holds a save when the tips layer first initializes (an upgrade, not a
     fresh player) never starts the lessons. Once decided either way the
     stored tipsSeen/tipsGrandfathered keys keep this from re-deciding. */
  G.saveUiPrefs = function () {
    try { localStorage.setItem(FB.storageKey('fb_ui'), JSON.stringify(G.uiPrefs)); } catch (e) { /* private mode */ }
  };
  function initializeReturningPlayerOnboarding() {
    // IndexedDB slots must be loaded before deciding whether this is an upgrade.
    if (!storedTipsLayer && !G.uiPrefs.tipsGrandfathered) {
      try {
        if (FB.save && FB.save.hasAnySave && FB.save.hasAnySave()) {
          G.uiPrefs.tipsGrandfathered = true;
          G.uiPrefs.onboardingStarted = true;
        }
      } catch (e2) { /* storage probe failed: leave tips on */ }
    }
    if (!storedOnboardingLayer && !G.uiPrefs.onboardingStarted) {
      try {
        if (FB.save && FB.save.hasAnySave && FB.save.hasAnySave()) {
          G.uiPrefs.onboardingStarted = true;
        }
      } catch (e3) { /* storage probe failed: leave onboarding available */ }
    }
    if ((!storedTipsLayer && G.uiPrefs.tipsGrandfathered) ||
        (!storedOnboardingLayer && G.uiPrefs.onboardingStarted)) {
      G.saveUiPrefs();
    }
  }
  G.applyMainTextColor = function (color) {
    if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      color = G.MAIN_TEXT_COLOR_DEFAULT;
    }
    color = color.toLowerCase();
    document.documentElement.style.setProperty('--main-text-color', color);
    return color;
  };
  G.setMainTextColor = function (color) {
    G.uiPrefs.mainTextColor = G.applyMainTextColor(color);
    G.saveUiPrefs();
    return G.uiPrefs.mainTextColor;
  };
  G.applyHelperTextColor = function (color) {
    if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      color = G.HELPER_TEXT_COLOR_DEFAULT;
    }
    color = color.toLowerCase();
    document.documentElement.style.setProperty('--helper-text-color', color);
    return color;
  };
  G.setHelperTextColor = function (color) {
    G.uiPrefs.helperTextColor = G.applyHelperTextColor(color);
    G.saveUiPrefs();
    return G.uiPrefs.helperTextColor;
  };
  /* The player's text size (Settings, Text size), 1 for the normal one. The
     stylesheet multiplies its text sizes by --text-scale, the map asks
     FB.map.labelScale. Form fields on touch layouts take --text-scale-fields,
     which never shrinks them: iOS zooms the page to a field below 16px. */
  G.TEXT_SCALE_MIN = 0.8; G.TEXT_SCALE_MAX = 1.5;
  G.textScale = function () {
    const scale = G.uiPrefs.textScale;
    return typeof scale === 'number' && isFinite(scale) ? FB.clamp(scale, G.TEXT_SCALE_MIN, G.TEXT_SCALE_MAX) : 1;
  };
  G.applyTextScale = function () {
    const scale = G.textScale(), style = document.documentElement.style;
    style.setProperty('--text-scale', String(scale));
    style.setProperty('--text-scale-fields', String(Math.max(1, scale)));
  };
  G.setTextScale = function (scale) {
    G.uiPrefs.textScale = scale;
    G.uiPrefs.textScale = G.textScale();
    G.saveUiPrefs();
    G.applyTextScale();
    if (FB.map && FB.map.relabel) FB.map.relabel();
    // whatever is fitted to its room is fitted again, as after a new window size
    window.dispatchEvent(new Event('resize'));
    return G.uiPrefs.textScale;
  };
  G.applyTextScale();
  G.uiPrefs.mainTextColor = G.applyMainTextColor(G.uiPrefs.mainTextColor);
  G.uiPrefs.helperTextColor = G.applyHelperTextColor(G.uiPrefs.helperTextColor);

  /* ---------- Tutorial: staged checklist tracks that teach the game ----------
     Offered only to the first campaign begun by a fresh browser profile
     (player.flags.tutorial is stamped at game start and follows an unfinished
     checklist through succession). Tracks run in order;
     the first eligible unfinished track shows in the Deeds tab. Steps flip
     from ordinary play — some read live state, some read one-time flags
     written at the action's choke point. FB.tutorialCheck runs from the
     coalesced UI refresh: pure state reads, no RNG, and each completion
     toasts once. Completing a track writes a chronicle line and queues the
     matching chapter of the scripted tutorial chain (data/events_tutorial.js);
     completing every eligible track retires the tutorial for this life. */
  const TUTORIAL_TRACKS = [
    { id:'first_steps', icon:'🌱', event:null,
      when:function (s) { return !s.start || s.start.onboarding !== 'ruler'; },
      title:function () { return FB.T('First steps'); },
      note:function (s) {
        return FB.activeSerfTenure && FB.activeSerfTenure(s)
          ? FB.T('Home & freedom: Review your station and routes to freedom in Rank & Realm.')
          : '';
      },
      link:function (s) {
        return FB.activeSerfTenure && FB.activeSerfTenure(s)
          ? 'serf-tenure' : '';
      },
      /* The time loop is part of the checklist: a deed, then the Daily
         Focus that repeats each day, then Play (docs/designs/guidance.md). */
      steps:[
        { id:'deed',    label:function () {
          return FB.T('Complete a one-time deed (not a Daily Focus)');
        } },
        { id:'choose_focus', label:function () { return FB.T('Choose your Daily Focus'); } },
        { id:'unpause', label:function () { return FB.T('Press Play to let the days flow'); } },
        { id:'event',   label:function () { return FB.T('Answer an event'); } }
      ] },
    { id:'ruler_play', icon:'🏛', event:null,
      when:function (s) { return s.start && s.start.onboarding === 'ruler'; },
      title:function () { return FB.T('Ruling a court'); },
      note:function (s) {
        // A church office points to the powers that come with it.
        const scenario = FB.campaignStart(s), E = FB.ecclesiasticalGovernment;
        const office = FB.startOfficeBound(scenario) && E.profile(s, scenario.rulerRealmId);
        if (office) return office.source === 'papal_election'
          ? FB.T('Your office is not inherited. Begin with Papacy & College in Deeds, where the pope’s powers are.')
          : FB.T('Your office is not inherited. Begin with Ecclesiastical government in Deeds: Lands and protector, then Trouble at home.');
        return FB.stories.cards(s).length
          ? FB.T('Review Governance, Offices & Legitimacy and your current story in Deeds. An office or contract grants only its named powers; territory follows actual possession.')
          : FB.T('Review Governance and Offices & Legitimacy in Deeds. An office or contract grants only its named powers; territory follows actual possession.');
      },
      steps:[
        { id:'ruler_story', when:function (s) { return !!s.player.flags.tut_ruler_story || FB.stories.cards(s).length > 0; },
          label:function () { return FB.T('Review a court story in Deeds'); } },
        { id:'ruler_governance', label:function () { return FB.T('Review Rank & Realm'); } },
        { id:'unpause', label:function () { return FB.T('Let the days flow'); } }
      ] },
    { id:'family_legacy', icon:'👪', event:'tut_legacy',
      title:function () { return FB.T('Family & legacy'); },
      note:function (s) {
        const p = s.player;
        const flags = p.flags || {};
        const me = s.chars[p.charId];
        const spouses = me && FB.spousesSnapshot
          ? FB.spousesSnapshot(s, me) : (me && me.spouseId ? [me.spouseId] : []);
        if (me && spouses.length && FB.marriageDoctrine) {
          const doctrine = FB.marriageDoctrine(me.religion, s);
          const limit = doctrine.spouseLimit[me.sex === 'f' ? 'f' : 'm'];
          if (limit > 1) {
            return FB.T(
              'Your faith permits up to {count} spouses. Your first marriage completes this lesson; additional marriages are optional.', {
                count:limit
              });
          }
        }
        if (flags.match_refused) {
          const status = FB.instantStatus
            ? FB.instantStatus(s, 'seek_match') : null;
          if (status && status.shown && !status.can && status.reason) {
            return FB.translateKnown(status.reason);
          }
          return FB.T(
            'That proposal was refused. Seek another match when you are ready.');
        }
        return '';
      },
      steps:[
        { id:'kin_tab', label:function () { return FB.T('Meet your household in the Kin tab'); } },
        { id:'wed',     label:function () { return FB.T('Wed your first spouse'); } },
        { id:'heir',    label:function () { return FB.T('Welcome your first child'); } }
      ] },
    { id:'making_a_living', icon:'🌾', event:'tut_livelihood',
      title:function () { return FB.T('Making a living'); },
      // livelihoods and enterprises belong to the lower stations — landed
      // rulers (tier 3+) and leaders of a people on the move finish with the
      // family track instead
      when:function (s) { return !FB.station.isLanded(s.player, s) && FB.deeds.fits(s, 'livelihoods'); },
      note:function (s) {
        const flags = s.player.flags || {};
        if (!flags.tut_successor_child && !flags.tut_successor_relative) {
          return '';
        }
        const me = s.chars[s.player.charId];
        const minor = me && FB.ageOf(me, s.date.year) < 16;
        if (flags.tut_successor_child) {
          return minor
            ? FB.T('You now play as the previous head’s child. Household progress carries over; adult deeds unlock at age 16.')
            : FB.T('You now play as the previous head’s child. Continue the household’s unfinished work.');
        }
        return minor
          ? FB.T('You now play as a young relative. Household progress carries over; adult deeds unlock at age 16.')
          : FB.T('You now play as a relative. Continue the household’s unfinished work.');
      },
      steps:[
        { id:'livelihood', label:function (s) {
          const flags = s.player.flags || {};
          const successor = flags.tut_successor_child ||
            flags.tut_successor_relative;
          const me = s.chars[s.player.charId];
          if (successor && me && FB.ageOf(me, s.date.year) < 16) {
            return FB.T('Come of age and take up a livelihood');
          }
          return successor
            ? FB.T('Continue or take up a livelihood')
            : FB.T('Take up a livelihood');
        } },
        { id:'enterprise', label:function (s) {
          const flags = s.player.flags || {};
          const successor = flags.tut_successor_child ||
            flags.tut_successor_relative;
          const me = s.chars[s.player.charId];
          if (successor && !(s.player.enterprises || []).length && me &&
              FB.ageOf(me, s.date.year) < 16) {
            return FB.T('Come of age and start an enterprise');
          }
          return successor
            ? FB.T('Start or continue a household enterprise')
            : FB.T('Start an enterprise');
        } },
        { id:'land', label:function (s) {
          const flags = s.player.flags || {};
          const successor = flags.tut_successor_child ||
            flags.tut_successor_relative;
          const me = s.chars[s.player.charId];
          const minor = successor && me && FB.ageOf(me, s.date.year) < 16;
          if (FB.station.isSerf(s.player, s)) {
            return minor
              ? FB.T('Come of age, petition or buy freedom, then acquire land')
              : FB.T('Petition or buy freedom, then acquire your first land plot');
          }
          return minor
            ? FB.T('Come of age, then buy your first land plot')
            : FB.T('Buy your first land plot');
        } }
      ] }
  ];
  function tutorialStepDone(s, id) {
    const p = s.player, flags = p.flags || {};
    if (flags.tut_family_established &&
        (id === 'kin_tab' || id === 'wed' || id === 'heir')) return true;
    if (id === 'ruler_story') return !!flags.tut_ruler_story;
    if (id === 'ruler_governance') return !!flags.tut_ruler_governance;
    if (id === 'focus') return !!p.focus;
    /* Choosing the focus is the lesson, even when the player keeps the
       default one. A life that has already let days flow and answered an
       event has learned the loop, so the step never holds the checklist
       (and older tutorial saves) back. */
    if (id === 'choose_focus') {
      return !!flags.tut_focus || (!!flags.tut_unpause && !!flags.tut_event);
    }
    if (id === 'unpause') return !!flags.tut_unpause;
    if (id === 'deed') {
      if (flags.tut_deed) return true;
      /* Repair tutorial lives created while modal-backed deeds spent their
         day without stamping tut_deed. A retained authored deed cooldown is
         durable evidence that the action was taken; keep this a pure read so
         tutorial status remains deterministic. */
      const cooldowns = p.cooldowns || {};
      for (const action of FB.instants || []) {
        if (Object.prototype.hasOwnProperty.call(cooldowns, action.id)) {
          return true;
        }
      }
      /* Some affected modal actions leave no authored cooldown. Do not strand
         a first-life checklist when every other outcome of the opening loop
         is already complete; at that point the lesson has done its job. */
      return p.startGold !== undefined && !!flags.tut_unpause &&
        !!flags.tut_event && p.gold > p.startGold;
    }
    if (id === 'event') return !!flags.tut_event;
    if (id === 'livelihood') {
      const me = s.chars[p.charId];
      const successor = flags.tut_successor_child ||
        flags.tut_successor_relative;
      if (successor && me && FB.ageOf(me, s.date.year) < 16) return false;
      return !!p.profession;
    }
    if (id === 'enterprise') return (p.enterprises || []).length > 0;
    if (id === 'land') return FB.landPlots(s).length > 0;
    if (id === 'kin_tab') return !!flags.tut_kin_tab;
    if (id === 'wed' || id === 'heir') {
      const me = s.chars[p.charId];
      if (!me) return false;
      const spouses = FB.spousesSnapshot
        ? FB.spousesSnapshot(s, me) : (me.spouseId ? [me.spouseId] : []);
      return id === 'wed' ? spouses.length > 0
        : !!(me.childrenIds && me.childrenIds.length);
    }
    return false;
  }
  FB.tutorialActive = function (s) {
    return !!(s && s.player && s.player.flags && s.player.flags.tutorial &&
      !s.player.flags.tutorial_done);
  };
  /* a "tutorial life" is one the checklist was offered to, finished or not —
     the wider beginner-guidance layer (panel intros, tab nudges) keys off it */
  FB.tutorialLife = function (s) {
    return !!(s && s.player && s.player.flags &&
      (s.player.flags.tutorial || s.player.flags.tutorial_done));
  };
  FB.serfOnboardingState = function (s) {
    s = s || FB.state;
    const flags = s && s.player && s.player.flags || {};
    return {
      active:!!(s && FB.activeSerfTenure && FB.activeSerfTenure(s)),
      tutorial:!!(s && FB.tutorialActive && FB.tutorialActive(s)),
      firstStepsDone:!!flags.tut_track_first_steps,
      rankRealmSeen:!!flags.hint_serf_tenure,
      freedomRoutesSeen:!!flags.hint_serf_freedom_routes,
      firstDutySeen:!!flags.hint_serf_first_duty,
      offerTermsSeen:!!flags.hint_serf_offer_terms,
      lawfulFreedomSeen:!!flags.hint_serf_freed
    };
  };
  FB.noteDeedCompleted = function (s, id) {
    if (G.observe) return false;
    /* Time to the first one-time deed of a campaign, in every life: the
       measure of whether a new player found something to do. */
    if (s === FB.state) {
      /* A completion that names no deed (a choice sheet or a day's deed
         phase) belongs to the deed the player last started. */
      const deed = typeof id === 'string' ? id : lastStartedDeedId;
      noteCampaignActivation('firstDeedDone', 'first-deed-done',
        typeof deed === 'string' && /^[a-z0-9_]{1,64}$/.test(deed) ? { deed:deed } : null);
    }
    if (!FB.tutorialLife(s)) return false;
    s.player.flags = s.player.flags || {};
    s.player.flags.tut_deed = 1;
    if (id === 'poach') s.player.flags.tut_poach = 1;
    return true;
  };
  /* A Daily Focus the player chose (FB.setFocus), the current one included:
     First steps' focus step in a tutorial life and, once per fresh
     campaign, the first-focus-set telemetry step (time to first focus). */
  FB.noteFocusChosen = function (s, id) {
    if (G.observe || !s || !s.player) return false;
    if (s === FB.state) {
      noteCampaignActivation('firstFocusSet', 'first-focus-set',
        typeof id === 'string' && /^[a-z0-9_]{1,64}$/.test(id) ? { focus:id } : null);
    }
    if (!FB.tutorialLife(s)) return false;
    s.player.flags = s.player.flags || {};
    s.player.flags.tut_focus = 1;
    return true;
  };
  function tutorialTrackStatus(s, track) {
    const steps = [];
    let done = 0;
    for (const step of track.steps) {
      if (step.when && !step.when(s)) continue;
      const isDone = tutorialStepDone(s, step.id);
      if (isDone) done++;
      steps.push({ id:step.id, label:step.label(s), done:isDone });
    }
    return { track:{ id:track.id, icon:track.icon, title:track.title(),
        note:track.note ? track.note(s) : '',
        link:track.link ? track.link(s) : '' },
      steps:steps, done:done, total:steps.length };
  }
  FB.tutorialStatus = function (s) {
    const flags = (s.player && s.player.flags) || {};
    for (const track of TUTORIAL_TRACKS) {
      if (track.when && !track.when(s)) continue;
      if (flags['tut_track_' + track.id]) continue;
      const status = tutorialTrackStatus(s, track);
      if (status.done < status.total) return status;
    }
    return null; // every eligible track is finished
  };
  FB.tutorialCheck = function (s) {
    if (!FB.tutorialActive(s)) return;
    const hidden = !!(G.uiPrefs && G.uiPrefs.hideBeginnerHints);
    const flags = s.player.flags;
    // chapter one of the scripted chain, a couple of days into the life
    if ((!s.start || s.start.onboarding !== 'ruler') && !flags.tut_ev_welcome && s.turn >= 2) {
      flags.tut_ev_welcome = 1;
      if (!hidden) FB.queueEvent(s, 'tut_welcome', {});
    }
    let allDone = true;
    for (const track of TUTORIAL_TRACKS) {
      if (track.when && !track.when(s)) continue;
      // Each track waits for the preceding chapter.
      if (track.id === 'family_legacy' &&
          !flags.tut_track_first_steps && !flags.tut_track_ruler_play) {
        allDone = false;
        continue;
      }
      if (track.id === 'making_a_living' && !flags.tut_track_family_legacy) {
        allDone = false;
        continue;
      }
      /* A completed chapter belongs to the household's tutorial history.
         Do not reopen Family & legacy when its child later becomes the
         unmarried protagonist, or repeat any earlier completion feedback. */
      if (flags['tut_track_' + track.id]) continue;
      if (track.id === 'family_legacy' && (flags.tut_track_first_steps || flags.tut_track_ruler_play) &&
          !flags.tut_track_family_legacy &&
          !flags.tut_family_guidance_started &&
          !flags.tut_family_established) {
        const me = s.chars[s.player.charId];
        const spouses = me && FB.spousesSnapshot
          ? FB.spousesSnapshot(s, me) : (me && me.spouseId ? [me.spouseId] : []);
        if (me && spouses.length) {
          /* A household already established before this track becomes active
             needs no courtship tutorial. Complete the whole chapter without
             inventing a child record or flashing three synthetic toasts. */
          flags.tut_family_established = 1;
          flags.tut_kin_tab = 1;
          flags.tut_seen_kin_tab = 1;
          flags.tut_seen_wed = 1;
          flags.tut_seen_heir = 1;
        } else {
          flags.tut_family_guidance_started = 1;
        }
      }
      const status = tutorialTrackStatus(s, track);
      for (const step of status.steps) {
        if (!step.done || flags['tut_seen_' + step.id]) continue;
        flags['tut_seen_' + step.id] = 1; // seen marks survive a hints-off phase
        if (!hidden && FB.ui && FB.ui.toast) {
          FB.ui.toast('{track} {done}/{total}: {label}', {
            track:status.track.title, done:status.done,
            total:status.total, label:step.label
          });
        }
        if (step.id === 'enterprise' && FB.ui &&
            FB.ui.resumeMakingLivingTips) {
          FB.ui.resumeMakingLivingTips();
        }
      }
      if (status.done < status.total) { allDone = false; continue; }
      flags['tut_track_' + track.id] = 1;
      if (track.id === 'first_steps' && FB.ui &&
          FB.ui.resumePostFirstStepsTips) {
        FB.ui.resumePostFirstStepsTips();
      }
      if (track.id === 'family_legacy' && FB.ui &&
          FB.ui.resumeMakingLivingTips) {
        FB.ui.resumeMakingLivingTips();
      }
      const autoCompletedFamily = track.id === 'family_legacy' &&
        !!flags.tut_family_established;
      if (track.event && !hidden && !autoCompletedFamily) {
        FB.queueEvent(s, track.event, {}); // scripted chain chapter
      }
      if (!hidden && !autoCompletedFamily) {
        FB.news(s, FB.msg('news.tutorial.track_done',
          '{icon} {track} — the lessons take root.', {
            icon:track.icon, track:track.title()
          }));
      }
    }
    if (FB.ui && FB.ui.resumeFamilyLegacyTips) {
      FB.ui.resumeFamilyLegacyTips();
    }
    if (!allDone) return;
    flags.tutorial_done = 1;
    delete flags.tutorial;
    if (hidden) return;
    // the news line both toasts (via FB.fx) and lands in the chronicle
    FB.news(s, FB.msg('news.tutorial.all_done',
      '🌱 The first lessons are behind you — the chronicle is yours to write.', {}));
  };

  G.setPaused = function (v, options) {
    if (v) G.finishOpenDay();
    G.paused = !!v;
    if (!v) notePlayerTimeStarted(); // First steps: let the days flow
    if (FB.state && FB.ui && FB.ui.refresh) FB.ui.refresh(options);
  };
  G.togglePause = function () { G.setPaused(!G.paused); };

  let tickTimer = null;
  function startTicker() {
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      if (G.paused || G.fastForwarding || !FB.state ||
          FB.state.player.dead || G.pickMode) return;
      if (FB.ui.eventsBusy()) return; // an event awaits your choice
      if (!$('genmodal').classList.contains('hidden')) return; // a dialog is open
      if (document.hidden) return;
      G.passDay({ liveTick:true });
    }, G.SPEEDS[G.speedIdx]);
  }
  G.setSpeed = function (d) {
    G.speedIdx = FB.clamp(G.speedIdx + d, 0, G.SPEEDS.length - 1);
    G.uiPrefs.speedIdx = G.speedIdx;
    G.saveUiPrefs();
    startTicker();
    if (FB.ui && FB.ui.toast) {
      FB.ui.toast('⏱ Speed {current}/{total}',
        { current: G.speedIdx + 1, total: G.SPEEDS.length });
    }
  };
  startTicker();

  /* ---------- autoresolve (the Z button) ----------
     While days flow or fast-forward, selected event categories resolve
     themselves (see autoResolve in ui.js); outcomes go to the chronicle. */
  G.auto = {
    minor:false, major:false, war:false, all:false, style:'safe',
    hosts:'manual', hostResupply:true, buySupplies:true, forceSupplies:false, supplyTarget:75,
    build:false, research:false, researchMode:'cheapest', recurringDeeds:{}
  };
  /* NOTE: the settings once shared a key with the AUTOSAVE SLOT (save.js)
     and each overwrote the other; they now live under their own key. */
  try {
    const storedAuto = JSON.parse(localStorage.getItem(FB.storageKey('fb_automation')) || 'null');
    if (storedAuto && typeof storedAuto === 'object') {
      for (const ak in G.auto) if (storedAuto[ak] !== undefined) G.auto[ak] = storedAuto[ak];
      // pre-1.25 the master switch `on` governed everyday events — now `minor`
      if (storedAuto.on !== undefined && storedAuto.minor === undefined) G.auto.minor = !!storedAuto.on;
    }
  } catch (e) { /* keep defaults */ }
  const storedRecurringDeeds = G.auto.recurringDeeds;
  G.auto.recurringDeeds = {};
  if (storedRecurringDeeds && typeof storedRecurringDeeds === 'object' &&
      !Array.isArray(storedRecurringDeeds)) {
    // Only deeds whose handler declares automatic recurrence are accepted.
    for (const action of FB.instants || []) {
      const id = action.id;
      if (action.automatableRecurring === true &&
          Object.prototype.hasOwnProperty.call(storedRecurringDeeds, id) &&
          storedRecurringDeeds[id] === true) G.auto.recurringDeeds[id] = true;
    }
  }
  if (typeof G.auto.researchMode !== 'string') G.auto.researchMode = 'cheapest';
  G.auto.hostResupply = G.auto.hostResupply !== false;
  G.auto.buySupplies = G.auto.buySupplies !== false;
  G.auto.forceSupplies = G.auto.forceSupplies === true;
  G.auto.supplyTarget = FB.clamp(isFinite(Number(G.auto.supplyTarget)) ? Number(G.auto.supplyTarget) : 75, 25, 100);
  G.saveAuto = function () {
    try { localStorage.setItem(FB.storageKey('fb_automation'), JSON.stringify(G.auto)); } catch (e) { /* private mode */ }
  };

  function pauseForBackground() {
    G.setPaused(true); // setPaused, not a bare flag: the button must flip to ▶ Play
    // a backgrounded mobile tab may never come back — keep what was played
    // (flush: autosave's storage write is deferred now, and this page may
    // never run another timer)
    FB.save.autosave({ background:true });
    if (FB.save.flushPending) FB.save.flushPending();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseForBackground();
  });
  /* phones: switching apps, the app drawer, or a call overlay can blur the
     page without firing visibilitychange — pause so days don't run unseen */
  window.addEventListener('blur', function () {
    if (FB.isSmallScreen()) pauseForBackground();
  });

  let promotionCheckState = null;
  let promotionCheckRealmRevision = -1;
  let promotionCheckSignature = '';

  function promotionSignature(s) {
    const p = s.player, ladder = FB.station.context(p, s);
    return [p.charId, p.tier, p.liege || '', p.provinceId || '', FB.liveRulesRevision(),
      ladder.era || '', ladder.formId || '', (p.provs || []).join('|')].join(':');
  }

  function titleLapseDeadlineDue(s) {
    const lapse = s.player.titleLapse;
    if (!lapse) return false;
    if (!isFinite(Number(lapse.since))) return true;
    // The house's lapse descent path may set its own window.
    const limits = FB.descentLapseWindow(s);
    const days = s.turn - lapse.since;
    if (days >= limits.demoteDays) return true;
    return !lapse.warned && days >= limits.warnDays;
  }

  function checkPromotionsWhenChanged(s, force) {
    const revision = FB.realmStateRevision
      ? FB.realmStateRevision() : s.turn;
    const signature = promotionSignature(s);
    if (!force && !titleLapseDeadlineDue(s) && promotionCheckState === s &&
        promotionCheckRealmRevision === revision &&
        promotionCheckSignature === signature) return;
    FB.checkTierPromotions(s);
    promotionCheckState = s;
    promotionCheckRealmRevision = FB.realmStateRevision
      ? FB.realmStateRevision() : s.turn;
    promotionCheckSignature = promotionSignature(s);
  }

  G.afterEvents = function (options) {
    const s = FB.state;
    if (!s || s.player.dead) return;
    options = options || {};
    if (options.syncRulers && FB.syncMaterializedRealmRulers) {
      FB.syncMaterializedRealmRulers(s);
    }
    const me = s.chars[s.player.charId];
    if (me.health <= 0) {
      const provenance = s.player.pendingDeathProvenance || null;
      delete s.player.pendingDeathProvenance;
      G.die(FB.msg('legend.death.wounds',
        'Wounds and sickness prove too much. {name} does not see another season.',
        { name: me.name }), provenance);
      return;
    }
    FB.refreshLiveRules(s, true);
    FB.riseFollowers.notice(s);
    FB.courtTravel.notice(s);
    if (FB.ui && FB.ui.showPendingMarriageResidence &&
        FB.ui.showPendingMarriageResidence()) {
      return;
    }
    checkPromotionsWhenChanged(s, !!options.forcePromotionCheck);
    if (!options.deferUi) {
      FB.ui.refresh(options.liveTick ? { liveTick:true } : undefined);
    }
  };

  /* A childhood mortality roll gets an in-world account. Derive the ordinary
     cause from the child and year without consuming the campaign RNG; a death
     notice must not change who lives through the rest of the annual sweep. */
  const childDeathNews = FB.msg('news.life.child_died_cause', {
    forms: { select:'value', param:'cause', cases: {
      fever:'🕯 Your child {name} died of fever, aged {age}.',
      flux:'🕯 Your child {name} died of the flux, aged {age}.',
      chest:'🕯 Your child {name} died of a chest sickness, aged {age}.',
      accident:'🕯 Your child {name} died after an accident, aged {age}.',
      pestilence:'🕯 Your child {name} died of pestilence, aged {age}.',
      hunger:'🕯 Your child {name} died after a season of hunger, aged {age}.',
      other:'🕯 Your child {name} died, aged {age}.'
    } }
  }, {});
  function childDeathCause(s, c, residentHere, hardshipHere) {
    if (s.player.flags.plague_here && residentHere) return 'pestilence';
    if (hardshipHere) return 'hunger';
    return ['fever', 'flux', 'chest', 'accident'][
      FB.hashSeed(c.id + ':' + s.date.year) % 4];
  }

  /* ---------- yearly aging, mortality, coming of age ----------
     yearlyLife(s, annualContext) does all of it at once. With a third argument,
     an empty object the caller keeps, it does one piece a call: life.open stays
     true until the last piece. Nothing outside may act on the campaign in between. */
  function yearlyLife(s, annualContext, life) {
    const whole = !life;
    if (whole) life = {};
    if (!life.work) life.work = yearOfLife(s, annualContext);
    do {
      life.open = !life.work.next().done;
    } while (whole && life.open);
  }
  /* Each yield is a place where the year may wait for the next frame. The family
     links and the mortality inputs are read once, before the first death. */
  function* yearOfLife(s, annualContext) {
    const p = s.player;
    const me = s.chars[p.charId];
    const year = s.date.year;

    // completed-term risks resolve now; surviving story candidates wait through mortality
    const schoolingAnnual = FB.schoolingYear ? FB.schoolingYear(s) : null;
    if (schoolingAnnual === false) return;

    // resident family dependents: schooling, then coming of age
    educationTick(s);
    FB.livelihoodYearly(s);
    for (const c of FB.householdMembers(s)) {
      if (FB.isHouseholdDependent(s, c.id) && FB.ageOf(c, year) === 16) {
        if (c.edu && c.edu.focus) {
          FB.gainSkill(c, c.edu.focus, 2);
          if (c.edu.focus === 'lea') FB.addTrait(c, 'literate');
          FB.queueLifecycleEvents(s, 'child_education', { childId:c.id });
        } else {
          FB.queueLifecycleEvents(s, 'child_adulthood', { childId:c.id });
        }
      }
    }

    // the player, when still a child, comes of age the same way
    if (FB.ageOf(me, year) === 16) {
      if (me.edu && me.edu.focus) {
        FB.gainSkill(me, me.edu.focus, 2);
        if (me.edu.focus === 'lea') FB.addTrait(me, 'literate');
        FB.queueLifecycleEvents(s, 'player_education', {});
      } else {
        FB.queueLifecycleEvents(s, 'player_adulthood', {});
      }
    }

    // an heir who succeeded while pledged honors the match their parent made:
    // once both are of age the wedding follows through the ordinary door
    if (me.betrothedId && !FB.spouseOf(s, me) &&
        !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, me.id))) {
      const b = s.chars[me.betrothedId];
      if (!b || b.dead) { me.betrothedId = null; }
      else if (FB.ageOf(me, year) >= 16 && FB.ageOf(b, year) >= 16 &&
          !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, b.id))) {
        delete b.dowryAsk; delete b.dowryDue; // settled between the houses long ago
        p.courtingId = b.id;
        FB.doMarry(s, { settleDowry:false });
        FB.news(s, FB.msg('news.life.pledged_wedding',
          '💒 You wed {name}, as your late parent pledged.', { name: b.name }));
      }
    }

    // the assistant may sound out eligible descendants, but never pledges them
    if (FB.recommendDescendantMatches) FB.recommendDescendantMatches(s);

    // the wider family weds, bears children, and is mourned
    kinLifeTick(s);
    yield;
    const familyLinks = FB.familyLinksSnapshot
      ? FB.familyLinksSnapshot(s) : null;
    const kinRel = familyLinks ? familyLinks.kinById : FB.kinOf(s).byId;
    const marketMortality = FB.marketMortalityPressure
      ? FB.marketMortalityPressure(s) : 0;
    const loadouts = p.loadouts || {};
    const courtMortalityHandled = annualContext &&
      annualContext.courtMortalityHandled;

    // player mortality (curve scaled by the balance knob, 0.012 = as-authored)
    const mortScale = (FBDATA.balance.mortalityBase == null ? 0.012 : FBDATA.balance.mortalityBase) / 0.012;
    const standardMortality = FB.householdStandardEffect ?
      FB.householdStandardEffect(s, 'mortality') : 0;
    const medicalProtection = FB.householdMedicalProtection ?
      FB.householdMedicalProtection(s) : 0;
    const age = FB.ageOf(me, year);
    const station = FB.playerStation(s);
    let q = (age < 30 ? 0.008 : age < 45 ? 0.012 : age < 60 ? 0.03 : age < 70 ? 0.07 : age < 80 ? 0.14 : 0.28) * mortScale;
    // a child ruler or rich merchant's heir is better fed than a serf's child
    if (age < 16) q *= 1 - station * (FBDATA.balance.richChildMortalityBonus || 0);
    if (me.health <= 2) q += 0.12; else if (me.health <= 5) q += 0.03;
    if (p.flags.ill) q += 0.05;
    if (p.flags.plague_here) q += 0.06;
    q -= FB.traitAgg(me).health;
    q -= FB.techBonus(s, 'health') + FB.holdingBonus(s, 'health') + FB.itemBonus(s, 'health'); // physicians, hearth gardens, remedies
    q -= standardMortality;
    if (!s.player.travel) q -= medicalProtection;
    if (!s.player.travel) q += marketMortality;
    q = mortScale > 0 ? FB.clamp(q, 0.002, 0.6) : 0;
    if ((mortScale > 0 && age > 90) || FB.chance(q)) {
      G.die(FB.msg('legend.death.age', {
        forms: {
          select: 'value', param: 'cause', cases: {
            old: '{name} dies in {year} AD, aged {age} — full of years.',
            sickness: '{name} dies in {year} AD, aged {age} — taken by sickness.',
            early: '{name} dies in {year} AD, aged {age} — before their time.',
            other: '{name} dies in {year} AD, aged {age}.'
          }
        }
      }, {
        cause: age > 60 ? 'old' : (p.flags.ill || p.flags.plague_here ? 'sickness' : 'early'),
        name: me.name, year: year, age: age
      }));
      return;
    }
    const healthChance = 0.35 + (age < 16 ? station * (FBDATA.balance.richChildHealthChance || 0) : 0);
    if (FB.chance(FB.clamp(healthChance, 0, 1)) && me.health < 8 && !p.flags.ill) me.health++;
    if (!p.flags.ill && me.health >= 7) FB.cureAilments(me, 'wound', 1); // one old wound knits each year

    // everyone else ages & sometimes dies
    const maintainedHousehold = {};
    if (standardMortality && FB.householdMembers) {
      for (const member of FB.householdMembers(s)) maintainedHousehold[member.id] = 1;
    }
    for (const id in s.chars) {
      const c = s.chars[id];
      if (c.dead || id === p.charId) continue;
      /* The compact realm yearly roll is authoritative for a reigning ruler,
         including a materialized ruler married to the player. */
      if (FB.isReigningRealmRuler && FB.isReigningRealmRuler(s, c)) continue;
      /* The same exemption covers the rest of a court. A consort or heir the
         player has no tie to is aged and killed by tickRoyalFamily, which also
         compacts the record; one the player can reach stays here, where the
         death is reported. The two conditions are exact complements, so no
         court character is rolled twice and none is immortal. */
      if (FB.isCourtCharacter && FB.isCourtCharacter(s, c)) {
        if (courtMortalityHandled && courtMortalityHandled[c.id]) continue;
        if (!FB.courtRecordRetained(s, c, kinRel, familyLinks)) continue;
      }
      const a = FB.ageOf(c, year);
      let cq = (a < 5 ? 0.03 : a < 16 ? 0.006 : a < 50 ? 0.008 : a < 65 ? 0.03 : a < 80 ? 0.1 : 0.25) * mortScale;
      const dependent = a < 16 && (FB.playerDescendantKind(s, c.id) ||
        FB.isInheritedHouseholdMember(s, c.id, familyLinks));
      const householdCharacter = dependent || medicalProtection || marketMortality
        ? FB.isHouseholdCharacter(s, c.id, familyLinks) : false;
      /* the house's resident dependents share its table: each station above serf means
         better food and water — slightly fewer child deaths and slightly
         hardier children (rulers and rich merchants alike) */
      if (dependent && householdCharacter) {
        cq *= 1 - station * (FBDATA.balance.richChildMortalityBonus || 0);
        if (c.health < 8 && FB.chance(station * (FBDATA.balance.richChildHealthChance || 0))) c.health++;
      }
      /* plague_here describes the player's home county, not a family-wide
         condition. Independent kin and retained courtiers use their
         authoritative residence so a pestilence cannot follow them across
         the map merely because their character record remains reachable. */
      let residentHere;
      if (p.flags.plague_here) {
        residentHere = !FB.characterResidence ||
          FB.characterResidence(s, c) === p.provinceId;
        if (residentHere) cq += 0.05;
      }
      const itemHealth = loadouts[c.id] && FB.itemBonusReadOnly
        ? FB.itemBonusReadOnly(s, 'health', c.id)
        : (loadouts[c.id] ? FB.itemBonus(s, 'health', c.id) : 0);
      cq -= FB.traitAgg(c).health + itemHealth;
      if (maintainedHousehold[c.id]) cq -= standardMortality;
      if (medicalProtection && householdCharacter) {
        cq -= medicalProtection;
      }
      const hardshipHere = marketMortality && householdCharacter &&
        (residentHere !== undefined ? residentHere :
          (!FB.characterResidence ||
            FB.characterResidence(s, c) === p.provinceId));
      if (hardshipHere) {
        cq += marketMortality;
      }
      if (FB.chance(mortScale > 0 ? FB.clamp(cq, 0.002, 0.6) : 0)) {
        const wasSpouse = c.id === me.spouseId || c.spouseId === me.id;
        const wasChild = me.childrenIds.indexOf(c.id) >= 0;
        const wasLord = s.roles.lord === c.id;
        const wasCourted = s.player.courtingId === c.id;
        const pledgedChild = c.betrothedId &&
          FB.playerDescendantKind(s, c.betrothedId) ?
          s.chars[c.betrothedId] : null;
        const pledgedKind = pledgedChild ?
          FB.playerDescendantKind(s, pledgedChild.id) : null;
        const refund = pledgedChild && c.dowryAsk ? c.dowryAsk : 0;
        /* A royal whose realm has since died reaches this loop rather than
           tickRoyalFamily, so the record compacts from here. Read retention
           BEFORE the death: FB.killChar severs the very links the predicate
           consults, and a spouse checked afterwards reads as a stranger. */
        const compactRoyal = !!(c.royalLine && FB.courtRecordRetained &&
          !FB.courtRecordRetained(s, c, kinRel, familyLinks));
        const deathCause = wasChild && a < 16
          ? childDeathCause(s, c, residentHere, hardshipHere)
          : null;
        FB.killChar(s, c, { familyLinks:familyLinks, deathCause:deathCause });
        if (compactRoyal && FB.compactRoyalRecordOnDeath) {
          FB.compactRoyalRecordOnDeath(s, c, {
            retentionChecked:true,
            kinById:kinRel
          });
        }
        if (wasSpouse) {
          FB.news(s, FB.msg('news.life.spouse_died',
            '🕯 Your spouse {name} has died. The house is quieter, and colder.', { name: c.name }));
          FB.spouseDied(s, c); // a grand house owes its widow(er) a reckoning
          FB.promoteSpouse(s); // under polygamy, the next wife steps up
        }
        else if (wasChild) FB.news(s, deathCause
          ? FB.message(childDeathNews.key, { cause:deathCause, name:c.name, age:a })
          : FB.msg('news.life.child_died',
            '🕯 Your child {name} has died, aged {age}.', { name:c.name, age:a }));
        else if (wasCourted) FB.news(s, FB.msg('news.life.courted_died',
          '🕯 {name}, whom you courted, has died before any wedding.', { name: c.name }));
        else if (pledgedChild) {
          const pledgeCase = (pledgedChild.sex === 'f' ? 'daughter' : 'son') +
            (refund ? '_refund' : '');
          if (pledgedKind === 'grandchild') {
            FB.news(s, FB.msg('news.life.grandchild_betrothed_died', {
              forms: {
                select: 'value', param: 'case', cases: {
                  daughter: '🕯 {name}, betrothed to your granddaughter {child}, has died before the wedding.',
                  daughter_refund: '🕯 {name}, betrothed to your granddaughter {child}, has died before the wedding. The dowry returns to your coffers.',
                  son: '🕯 {name}, betrothed to your grandson {child}, has died before the wedding.',
                  son_refund: '🕯 {name}, betrothed to your grandson {child}, has died before the wedding. The dowry returns to your coffers.',
                  other: '🕯 {name}, betrothed to your grandchild {child}, has died before the wedding.'
                }
              }
            }, { case:pledgeCase, name:c.name, child:pledgedChild.name }));
          } else {
            FB.news(s, FB.msg('news.life.betrothed_died', {
              forms: {
                select: 'value', param: 'case', cases: {
                  daughter: '🕯 {name}, betrothed to your daughter {child}, has died before the wedding.',
                  daughter_refund: '🕯 {name}, betrothed to your daughter {child}, has died before the wedding. The dowry returns to your coffers.',
                  son: '🕯 {name}, betrothed to your son {child}, has died before the wedding.',
                  son_refund: '🕯 {name}, betrothed to your son {child}, has died before the wedding. The dowry returns to your coffers.',
                  other: '🕯 {name}, betrothed to your child {child}, has died before the wedding.'
                }
              }
            }, { case:pledgeCase, name:c.name, child:pledgedChild.name }));
          }
        }
        else if (wasLord) FB.news(s, FB.msg('news.life.lord_died',
          '🕯 The lord {name} is dead. Another will take his seat.', { name: c.name }));
        else if (kinRel[c.id]) FB.news(s, FB.msg('news.life.kin_died', {
          forms: {
            select: 'value', param: 'relation', cases: {
              father: '🕯 Your father {name} has died, aged {age}.',
              mother: '🕯 Your mother {name} has died, aged {age}.',
              grandfather: '🕯 Your grandfather {name} has died, aged {age}.',
              grandmother: '🕯 Your grandmother {name} has died, aged {age}.',
              brother: '🕯 Your brother {name} has died, aged {age}.',
              sister: '🕯 Your sister {name} has died, aged {age}.',
              son: '🕯 Your son {name} has died, aged {age}.',
              daughter: '🕯 Your daughter {name} has died, aged {age}.',
              grandson: '🕯 Your grandson {name} has died, aged {age}.',
              granddaughter: '🕯 Your granddaughter {name} has died, aged {age}.',
              nephew: '🕯 Your nephew {name} has died, aged {age}.',
              niece: '🕯 Your niece {name} has died, aged {age}.',
              uncle: '🕯 Your uncle {name} has died, aged {age}.',
              aunt: '🕯 Your aunt {name} has died, aged {age}.',
              cousin: '🕯 Your cousin {name} has died, aged {age}.',
              other: '🕯 Your kinsman {name} has died, aged {age}.'
            }
          }
        }, { relation: kinRel[c.id].toLowerCase(), name: c.name, age: a }));
        yield; // a death settles recognitions and offices, by far the longest work here
      }
    }
    yield;

    if (FB.localFolkYear) FB.localFolkYear(s);
    if (FB.schoolingYearEvents) FB.schoolingYearEvents(s, schoolingAnnual);

    // popular opinion drifts toward 0
    FB.countySupportYear(s);
    const standingRealms = p.liegeOps ? Object.keys(p.liegeOps) : [];
    if (p.liege && standingRealms.indexOf(p.liege) < 0) {
      standingRealms.push(p.liege);
    }
    for (const rid of standingRealms) {
      const standing = FB.standingOf(s, { kind:'realm', id:rid });
      const settled = Math.round(standing * 0.9);
      FB.adjustStanding(s, { kind:'realm', id:rid },
        settled - standing, 'time:annual_drift');
    }
    if (FB.councilYearly && FB.systemEnabled(s, 'royal_council')) FB.councilYearly(s); // crown authority settles back toward custom
    if (FB.politicsYearly) FB.politicsYearly(s);
    if (FB.parliamentYearly && FB.systemEnabled(s, 'estates')) FB.parliamentYearly(s); // the liege may summon the estates to sit
    if (FB.institutionsYearly) FB.institutionsYearly(s);
  }

  /* ---------- education (yearly) ----------
     A managed descendant aged 6-15 with an education focus gains that skill
     at a rate built by completed school/tutor terms; a named tutor's habits
     can also rub off. Covers the player themselves when still a child. */
  function educationTick(s) {
    for (const c of FB.educationStudents(s)) educateChar(s, c);
  }
  function educateChar(s, c) {
    const me = s.chars[s.player.charId];
    if (!c || c.dead || !c.edu || !c.edu.focus) return;
    const age = FB.ageOf(c, s.date.year);
    if (age < 6 || age >= 16) return;
    const tutor = FB.educationTutor(s, c, true);
    const base = FBDATA.balance.educationBaseChance === undefined ?
      0.18 : FBDATA.balance.educationBaseChance;
    const lessonBoost = c.edu.lessonBoost || 0;
    const p = base + lessonBoost + FB.holdingBonus(s, 'edu') +
      (FB.householdStandardEffect ? FB.householdStandardEffect(s, 'education') : 0);
    c.edu.lessonBoost = 0;
    if (FB.chance(Math.min(FBDATA.balance.educationChanceCap || 0.9, p))) {
      FB.gainSkill(c, c.edu.focus, 1);
    }
    if (FB.chance(0.15)) {
      FB.gainSkill(c, FB.pick(FB.SKILLS), 1);
    }
    if (tutor && tutor !== me && lessonBoost > 0 && FB.chance(0.08)) {
      const cand = tutor.traits.filter(function (t) {
        const td = FBDATA.traits[t];
        return td && td.inherit && c.traits.indexOf(t) < 0;
      });
      if (cand.length) {
        const t = FB.pick(cand);
        if (FB.addTrait(c, t)) {
          FB.news(s, FB.msg('news.life.tutor_trait', {
            forms: {
              select: 'value', param: 'self', cases: {
                yes: '🎓 You grow {trait}, like your tutor.',
                other: '🎓 {name} grows {trait}, like their tutor.'
              }
            }
          }, {
            self: c.id === me.id ? 'yes' : 'other',
            name: c.name,
            trait: FB.dataParam('trait', t, 'name', 'lower')
          }));
        }
      }
    }
  }

  /* ---------- the wider family (yearly) ----------
     Adult blood kin wed and bear children of their own, so grandparents,
     grandchildren, uncles, aunts, and cousins exist beyond the player's own
     nursery. House membership passes through sons (baby.dyn), which is what
     makes kin eligible to inherit. */
  function kinLifeTick(s) {
    const me = s.chars[s.player.charId];
    const year = s.date.year;
    /* Fail-closed backstop for the localStorage quota: family records are never
       deleted (the tree is the product), so past familyMaxChars the wider
       family stops growing — no new kinspouses, no new babies. The automatic
       counterpart of p.flags.noChildren's "the house is full enough". Sealed
       betrothals below still wed: they join two existing records. */
    const familyFull = FB.familySize(s) >=
      (FBDATA.balance.familyMaxChars !== undefined ? FBDATA.balance.familyMaxChars : 4000);
    const kin = FB.kinOf(s);
    const all = [];
    for (const g of ['parents', 'grandparents', 'siblings', 'children', 'grandchildren',
      'niecesNephews', 'unclesAunts', 'cousins']) {
      for (const e of kin[g]) all.push(e);
    }
    for (const e of all) {
      const k = e.c;
      if (k.dead || k.id === s.player.charId) continue;
      if (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, k.id)) continue;
      const age = FB.ageOf(k, year);
      if (age < 16 || age > 55) continue;
      const close = ['Son', 'Daughter', 'Grandson', 'Granddaughter',
        'Brother', 'Sister'].indexOf(e.rel) >= 0;
      let sp = FB.spouseOf(s, k);
      // a sealed betrothal weds as soon as both are of age — before chance
      // gets a say
      if (!sp && k.betrothedId) {
        const b = s.chars[k.betrothedId];
        if (b && !b.dead && FB.ageOf(b, year) >= 16 &&
            !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, b.id))) {
          FB.doKinWedding(s, k, b);
          sp = b;
        } else if (!b || b.dead) {
          // the player's own death bypasses killChar, which would have cut
          // this bond — a stale pledge must not bar remarriage forever
          k.betrothedId = null;
        }
      } else if (!sp && !familyFull && age <= 40 && FB.chance(FBDATA.balance.kinMarryChance)) {
        FB.discardMatches(s, k, null); // the sounded-out families are passed over
        sp = FB.makeCharacter(s, {
          sex: k.sex === 'm' ? 'f' : 'm',
          culture: k.culture, religion: k.religion,
          born: year - FB.clamp(age + FB.ri(-6, 4), 16, 45),
          role: 'kinspouse', station:FB.stationOf(k),
          unfree:FB.isUnfreeCharacter(s, k)
        });
        sp.health = 8;
        /* A managed kinsman (descendant or resident unwed sibling)
           establishing a household through the unscripted yearly match
           leaves work and equipment assignments behind, just as a pledged
           wedding does through FB.doKinWedding. */
        if (FB.unassignEnterpriseWorker) FB.unassignEnterpriseWorker(s, k.id);
        if (FB.clearLoadout) FB.clearLoadout(s, k.id);
        if (FB.releaseInheritedHouseholdMember) FB.releaseInheritedHouseholdMember(s, k.id);
        k.spouseId = sp.id; sp.spouseId = k.id;
        FB.sealMarriageLineage(s, k, sp, FB.preferredMarriageLineage(s, k, sp));
        FB.touchFamily();
        if (close) {
          if (e.rel === 'Grandson' || e.rel === 'Granddaughter') {
            FB.news(s, FB.msg('news.life.close_grandchild_wedding', {
              forms: {
                select:'value', param:'sex', cases:{
                  f:'💍 Your granddaughter {name} weds {spouse}.',
                  m:'💍 Your grandson {name} weds {spouse}.',
                  other:'💍 Your grandchild {name} weds {spouse}.'
                }
              }
            }, { sex:k.sex, name:k.name, spouse:sp.name }));
          } else {
            FB.news(s, FB.msg('news.life.close_kin_wedding', {
              forms: {
                select: 'value', param: 'relation', cases: {
                  Son: '💍 Your son {name} weds {spouse}.',
                  Daughter: '💍 Your daughter {name} weds {spouse}.',
                  Brother: '💍 Your brother {name} weds {spouse}.',
                  Sister: '💍 Your sister {name} weds {spouse}.',
                  other: '💍 Your kinsman {name} weds {spouse}.'
                }
              }
            }, { relation:e.rel, name:k.name, spouse:sp.name }));
          }
        }
      }
      if (!sp) continue;
      const mother = k.sex === 'f' ? k : sp;
      const father = k.sex === 'f' ? sp : k;
      const mAge = FB.ageOf(mother, year);
      if (mAge < 16 || mAge > 45) continue;
      const fert = FBDATA.balance.kinChildChance * FB.traitAgg(mother).fert *
        FB.traitAgg(father).fert * mother.fertility * (father.fertility || 1) *
        FB.ageFert('f', mAge) * FB.ageFert('m', FB.ageOf(father, year));
      /* clamp: stacked fertility multipliers must stay a probability, never a
         certainty — an extreme trait means very fertile, not 29 births per couple */
      if (!familyFull && FB.chance(Math.min(fert, FBDATA.balance.kinConceiveCap || 0.75))) {
        const bornFree = FB.risePaths.childrenFree(s, father, mother);
        const baby = FB.makeCharacter(s, {
          culture: k.culture, religion: k.religion, born: year,
          traits: FB.inheritTraits(father, mother), traitsN: 0,
          fatherId: father.id, motherId: mother.id,
          dyn: FB.childDynastySource(s, k, sp, false).dyn ||
            (!FB.marriageLineageContract(k, sp) && k.sex === 'm' ? me.dyn : null),
          station:Math.max(FB.stationOf(father), FB.stationOf(mother), bornFree ? 1 : 0),
          unfree:!bornFree && FB.socialStation.isLowborn(father, s) && FB.socialStation.isLowborn(mother, s) &&
            (FB.isUnfreeCharacter(s, father) ||
              FB.isUnfreeCharacter(s, mother))
        });
        baby.health = 7;
        if (FB.applyCloseKinBirthRisk) {
          FB.applyCloseKinBirthRisk(s, baby, father, mother);
        }
        k.childrenIds.push(baby.id); sp.childrenIds.push(baby.id);
        FB.touchFamily();
        if (FB.registerRoyalBirth) FB.registerRoyalBirth(s, baby, father, mother);
        if (close) {
          FB.news(s, FB.msg('news.life.close_kin_birth', {
            forms: {
              select: 'value', param: 'case', cases: {
                Son_f: '👶 Your son {parent} has a daughter, {baby}.',
                Son_m: '👶 Your son {parent} has a son, {baby}.',
                Daughter_f: '👶 Your daughter {parent} has a daughter, {baby}.',
                Daughter_m: '👶 Your daughter {parent} has a son, {baby}.',
                Brother_f: '👶 Your brother {parent} has a daughter, {baby}.',
                Brother_m: '👶 Your brother {parent} has a son, {baby}.',
                Sister_f: '👶 Your sister {parent} has a daughter, {baby}.',
                Sister_m: '👶 Your sister {parent} has a son, {baby}.',
                other: '👶 Your kinsman {parent} has a child, {baby}.'
              }
            }
          }, { case: e.rel + '_' + baby.sex, parent: k.name, baby: baby.name }));
        }
      }
    }
  }

  /* ---------- pregnancy & birth (daily; conception chance is per-season in
     the balance data, so divide by the 90-day season) ---------- */
  function birthTick(s) {
    const p = s.player;
    const me = s.chars[p.charId];
    const sp = FB.spouseOf(s, me);
    if (s.pregnant) {
      const pregnancy = s.pregnant;
      const mother = s.chars[pregnancy.motherId];
      const father = s.chars[pregnancy.fatherId];
      /* Pregnancy belongs to its recorded parents, not to whichever member
         of the dynasty is currently playable. A dead mother ends it; a dead
         father does not prevent the surviving mother from giving birth. */
      if (!mother || mother.dead) {
        s.pregnant = null;
        return;
      }
      if (s.turn >= pregnancy.due) {
        const lineParent = s.chars[pregnancy.lineParentId] ||
          (mother.id === me.id || (father && father.id === me.id)
            ? me : (father || mother));
        s.pregnant = null;
        const bornFree = !!pregnancy.bornFree || FB.risePaths.childrenFree(s, father, mother);
        const baby = FB.makeCharacter(s, {
          culture: lineParent.culture, religion: lineParent.religion,
          born: s.date.year,
          traits: FB.inheritTraits(father, mother), traitsN: 0,
          fatherId: father ? father.id : null, motherId: mother.id,
          dyn: pregnancy.dynastyParentId
            ? pregnancy.dynasty : lineParent.dyn,
          station:Math.max(father ? FB.stationOf(father) : 0,
            FB.stationOf(mother), bornFree ? 1 : 0),
          unfree:!bornFree && (!father || FB.socialStation.isLowborn(father, s)) &&
            FB.socialStation.isLowborn(mother, s) &&
            ((father && FB.isUnfreeCharacter(s, father)) ||
              FB.isUnfreeCharacter(s, mother))
        });
        baby.health = 7;
        if (FB.applyCloseKinBirthRisk) {
          FB.applyCloseKinBirthRisk(s, baby, father, mother);
        }
        const parents = [father, mother];
        for (const parent of parents) {
          if (parent && parent.childrenIds.indexOf(baby.id) < 0) {
            parent.childrenIds.push(baby.id);
          }
        }
        FB.touchFamily();
        if (FB.isInheritedHouseholdMember(s, mother.id) ||
            (father && FB.isInheritedHouseholdMember(s, father.id))) {
          s.player.inheritedHouseholdIds.push(baby.id);
        }
        if (FB.registerRoyalBirth) FB.registerRoyalBirth(s, baby, father, mother);
        FB.queueLifecycleEvents(s, 'household_birth', { childId:baby.id });
        if (FB.ui && FB.ui.maybeTip) {
          FB.ui.maybeTip('first-heir',
            '💡 A child of the house! Heirs carry the chronicle forward; as they grow, their education is set from the Kin tab.',
            '#lefttabs .tab[data-tab="family"]');
        }
      }
      return;
    }
    if (p.flags.noChildren) return; // the house is full enough — no new conceptions
    // Every spouse pairing may conceive (one household pregnancy at a time).
    // The all-characters scan runs only when this faith permits several spouses.
    const marriage = FB.marriageDoctrine(me.religion, s);
    const mates = marriage.spouseLimit[me.sex === 'f' ? 'f' : 'm'] <= 1
      ? (sp ? [sp] : []) : FB.spousesOf(s, me);
    for (const mate of mates) {
      if (FB.isReigningRealmRuler && FB.isReigningRealmRuler(s, mate)) {
        const rulerResidence = FB.characterResidence(s, mate);
        const playerLocation = FB.travelLocation
          ? FB.travelLocation(s) : FB.world.byId[p.provinceId];
        if (!playerLocation || playerLocation.id !== rulerResidence) continue;
      }
      const mother = me.sex === 'f' ? me : mate;
      const father = me.sex === 'f' ? mate : me;
      const mAge = FB.ageOf(mother, s.date.year);
      if (mAge < 16 || mAge > 45) continue;
      let fert = FBDATA.balance.childChance / 90 * FB.traitAgg(mother).fert * FB.traitAgg(father).fert *
        mother.fertility * (father.fertility || 1) *
        FB.ageFert('f', mAge) * FB.ageFert('m', FB.ageOf(father, s.date.year));
      if (s.player.flags.blessed_union) fert *= 1.6;
      const beginnerHeirPending = FB.tutorialActive(s) &&
        p.flags.tut_family_guidance_started &&
        !p.flags.tut_track_family_legacy &&
        !(me.childrenIds && me.childrenIds.length);
      let tutorialConceptionDue = false;
      if (beginnerHeirPending && fert > 0) {
        const tutorialChance = Number(
          FBDATA.balance.tutorialChildChance) || 0;
        if (tutorialChance > 0) {
          fert = Math.max(fert, tutorialChance / 90);
        }
        const configuredGrace = Number(
          FBDATA.balance.tutorialConceptionPityDays);
        const graceDays = isFinite(configuredGrace)
          ? Math.max(0, Math.floor(configuredGrace)) : 90;
        const tutorialMarriageTurn =
          p.flags.tut_family_marriage_char_id === me.id &&
          isFinite(Number(p.flags.tut_family_married_at))
            ? Number(p.flags.tut_family_married_at) : p.marriedAt;
        tutorialConceptionDue = tutorialMarriageTurn !== undefined &&
          s.turn - tutorialMarriageTurn >= graceDays;
      }
      if (tutorialConceptionDue || FB.chance(fert)) {
        delete s.player.flags.blessed_union; // the prayer is answered
        const dynastyParent = FB.childDynastySource(s, me, mate, true);
        s.pregnant = {
          due: s.turn + 270,
          motherId: mother.id,
          fatherId: father.id,
          lineParentId: me.id,
          dynastyParentId: dynastyParent.id,
          dynasty: dynastyParent.dyn
        };
        if (mother.id === me.id) FB.news(s, FB.msg('news.life.player_pregnant',
          '🤰 You are with child.', {}));
        else FB.news(s, FB.msg('news.life.spouse_pregnant',
          '🤰 {name} is with child.', { name: mother.name }));
        return;
      }
    }
  }

  /* ---------- death & succession ---------- */
  FB.childIdentityPreview = function (s, familyParent, spouse, playableLine, lineage) {
    const me = s && s.player && s.chars[s.player.charId];
    const source = playableLine ? me : familyParent;
    const dynastySource = FB.childDynastySource(s, familyParent, spouse, playableLine, lineage);
    return {
      culture:source && source.culture,
      cultureParentId:source && source.id,
      religion:source && source.religion,
      religionParentId:source && source.id,
      dynasty:dynastySource && dynastySource.dyn || null,
      dynastyParentId:dynastySource && dynastySource.id || null,
      playableLine:!!playableLine
    };
  };

  /* The review is the single source for both the playable successor list and
     the explanations shown beside relatives who cannot currently inherit. */
  FB.heirReview = function (s) {
    const me = s.chars[s.player.charId];
    const rows = [], seen = {};
    function add(c, eligible, code, group) {
      if (!c || seen[c.id]) return;
      seen[c.id] = true;
      rows.push({
        character:c,
        eligible:!!eligible,
        code:code,
        group:group
      });
    }
    function ordered(list) {
      const live = list.filter(function (c) {
        return c && !c.dead && !c.retired;
      });
      return live.filter(function (c) { return c.sex === 'm'; })
        .sort(function (a, b) { return a.born - b.born; })
        .concat(live.filter(function (c) { return c.sex === 'f'; })
          .sort(function (a, b) { return a.born - b.born; }));
    }

    /* childrenOf reconciles adoption-aware backlinks with the child's
       recorded fatherId/motherId, matching the Kin panel and family tree. */
    const kids = FB.childrenOf ? FB.childrenOf(s, me) :
      me.childrenIds.map(function (id) { return s.chars[id]; });
    const livingKids = ordered(kids);
    for (const child of livingKids) add(child, true, 'child', 'children');
    for (const child of kids) {
      if (child && !seen[child.id]) {
        add(child, false, child.dead ? 'dead' : 'retired', 'children');
      }
    }

    /* Children retain first priority, but priority is not eligibility. Every
       living, non-retired blood or adopted relative in the tracked family
       review remains a valid choice for death succession or living handover;
       succession brings the chosen relative into the playable house. */
    const kin = FB.kinOf(s);
    const groups = [
      { list:kin.grandchildren, name:'grandchildren' },
      { list:kin.parents, name:'parents' },
      { list:kin.siblings, name:'siblings' },
      { list:kin.grandparents, name:'grandparents' },
      { list:kin.niecesNephews, name:'nieces_nephews' },
      { list:kin.unclesAunts, name:'uncles_aunts' },
      { list:kin.cousins, name:'cousins' }
    ];
    for (const group of groups) {
      const eligible = ordered(group.list.map(function (entry) {
        return entry.c;
      }));
      for (const c of eligible) add(c, true, group.name, group.name);
      for (const entry of group.list) {
        const c = entry.c;
        if (!c || seen[c.id]) continue;
        add(c, false, c.dead ? 'dead' : 'retired', group.name);
      }
    }
    /* The named groups above preserve the familiar close-kin priority. Append
       every remaining blood or adopted branch in nearest-first tree order so
       great-grandchildren, removed cousins, and still more distant recorded
       relatives remain valid continuations of the playable family. */
    const widerFamily = FB.familyTreeMembers ? FB.familyTreeMembers(s) : [];
    for (const entry of widerFamily) {
      const c = entry.c;
      if (!c || seen[c.id]) continue;
      add(c, !c.dead && !c.retired,
        c.dead ? 'dead' : (c.retired ? 'retired' : 'extended_family'),
        'extended_family');
    }
    /* A spouse who is independently a qualifying blood relative was already
       added above. Marriage by itself still grants no succession right. */
    const spouse = FB.spouseOf(s, me);
    if (spouse) add(spouse, false, 'spouse', 'household');
    const nid = s.player.namedHeirId;
    if (nid) {
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].character.id === nid && rows[i].eligible) {
          const named = rows.splice(i, 1)[0];
          rows.unshift(named);
          break;
        }
      }
    }
    return rows;
  };

  /* Eligible heirs in order: named heir first, then children and every wider
     living family branch in the stable review order. */
  FB.heirsOf = function (s) {
    return FB.heirReview(s).filter(function (row) {
      return row.eligible;
    }).map(function (row) {
      return row.character;
    });
  };

  /* The rank an heir takes from a held rank by the rules of the era and
     government. */
  function ordinaryHeirTier(s, heir, held) {
    if (FB.playerAbbeyOnly && FB.playerAbbeyOnly(s)) return 2;
    // A church office stays with the office; the family keeps its own rank.
    const officeFamily = FB.startOfficeFamilyTier ? FB.startOfficeFamilyTier(s) : null;
    if (officeFamily !== null) return officeFamily;
    return FB.station.succession(held, s) === 'personal'
      ? (FB.isUnfreeCharacter(s, heir)
        ? 0 : FB.clamp(FB.stationOf(heir), 0, 1)) : held;
  }
  /* The heir of a rank held without land (FB.station.personalRank) is at
     least landless gentry. The rank itself is the holder's own; an heir who
     takes over the following it names has it again. */
  function personalHeirTier(s, personal, tier) {
    if (!personal || FB.station.isLanded(tier, s)) return tier;
    const gentry = FB.station.tierFor('isGentry', s.player, s);
    return gentry === null ? tier : Math.max(tier, gentry);
  }

  /* What a household of rank 0 to 3 passes to this heir, at death or at a
     living handover: the rank held (from), the rank the heir takes (tier) and
     the reason (why). null above those ranks and for rulers and popes. Pure:
     the succession screens show it before G.succeedTo applies the same rules. */
  FB.heirOutlook = function (s, heir) {
    const realm = s.realms && s.realms.player;
    /* A church office the head holds is not inherited: an heir takes the
       family's own rank, whatever the office's rank. */
    const officeFamily = heir && FB.startOfficeFamilyTier ? FB.startOfficeFamilyTier(s) : null;
    if (officeFamily !== null) {
      return FB.realmIdForRulerCharacter(s, heir) || FB.bishopricSnapshot(s, heir) || FB.abbeyOf(s, heir)
        ? { why:'own_title' } : { from:s.player.tier, tier:officeFamily, why:'office_ends' };
    }
    if (!heir || FB.station.above(s.player, 3, s) || realm && realm.alive ||
        FB.playerPope && FB.playerPope(s)) return null;
    if (FB.realmIdForRulerCharacter(s, heir) || FB.bishopricSnapshot(s, heir) || FB.abbeyOf(s, heir)) {
      return { why:'own_title' };
    }
    const inherited = FB.risePaths.inheritance(s, heir);
    /* A rank held without land is the holder's own (FB.station.personalRank):
       from is that rank, tier what the heir takes at least as landless gentry. */
    const personal = FB.station.personalRank(s);
    if (personal) {
      return { from:personal.tier, tier:personalHeirTier(s, personal,
        inherited ? inherited.tier : ordinaryHeirTier(s, heir, FB.risePaths.heldRank(s))),
      why:personal.realmId ? 'personal_following' : 'personal_rank', realmId:personal.realmId };
    }
    if (inherited) return inherited;
    const from = FB.risePaths.heldRank(s), tier = ordinaryHeirTier(s, heir, from);
    let why = 'government_ends';
    if (tier === from) {
      why = FB.station.isSerf(tier, s) ? 'still_bound'
        : FB.risePaths.heirRule(s) ? 'family_settlement' : 'rank_passes';
    } else if (FB.station.isSerf(tier, s)) why = 'never_freed';
    else if (FB.station.isSerf(from, s)) why = 'bond_ends';
    return { from:from, tier:tier, why:why };
  };

  G.die = function (cause, provenance) {
    G.setPaused(true); // refresh now, while the topbar still repaints behind the death modal
    const s = FB.state;
    const p = s.player;
    const me = s.chars[p.charId];
    const papalClaimant = FB.isPapalClaimant &&
      FB.isPapalClaimant(s, me);
    if (FB.travelCancel) FB.travelCancel(s, '', true);
    const causeMsg = cause && typeof cause === 'object' && typeof cause.key === 'string'
      ? FB.message(cause.key, cause.params) : null;
    const causeText = causeMsg
      ? FB.renderMessage(causeMsg, { state: s, viewer: p.charId })
      : String(cause === undefined || cause === null ? '' : cause);
    const telemetryEntryType = telemetrySession ?
      telemetrySession.entryType : 'unknown';
    const activeSeconds = telemetryPulse();
    const titleDataAtDeath = FB.titleSnapshot(s);
    if (FB.endLocalCouncil) FB.endLocalCouncil(s, 'death', true);
    if (FB.endCastellany) FB.endCastellany(s, 'death', true);
    if (FB.intrigueCharacterDied) FB.intrigueCharacterDied(s, me);
    me.dead = true;
    me.died = s.date.year; // killChar is bypassed for the player's own death
    if (FB.releaseAbbeyOffice) FB.releaseAbbeyOffice(s, me);
    if (FB.noteLifeDeath) FB.noteLifeDeath(s, me);
    if (FB.endRoyalCompact) FB.endRoyalCompact(s);
    if (FB.breakAlliance) FB.breakAlliance(s, 'player');
    if (FB.papacyCharacterDied) FB.papacyCharacterDied(s, me, { preserve:true });
    // A local church office falls vacant as it does at any holder's death.
    if (FB.ecclesiasticalGovernment && FB.ecclesiasticalGovernment.holderDied)
      FB.ecclesiasticalGovernment.holderDied(s, me);
    if (!papalClaimant && FB.royalCharDied) FB.royalCharDied(s, me);
    p.dead = true;
    recordLegend(s, me, causeMsg, causeText, provenance,
      titleDataAtDeath);
    if (causeMsg) {
      FB.news(s, FB.msg('news.life.death', '☠ {cause}',
        { cause: FB.messageParam(causeMsg) }));
    } else {
      /* Compatibility for mods that still pass rendered death prose. */
      FB.news(s, '☠ ' + causeText);
    }
    const heirs = FB.heirsOf(s);
    if (!heirs.length && FB.settlementLordshipsPlayerSuccession) {
      FB.settlementLordshipsPlayerSuccession(s, me.id, null);
    }
    if (FB.tournaments && FB.systemAvailable(s, 'tournaments')) FB.tournaments.reconcile(s);
    const deathTelemetry = {
      entry_type:telemetryEntryType,
      active_seconds:activeSeconds,
      lifespan_years:Math.max(0, s.date.year - me.born)
    };
    if (heirs.length) {
      trackTelemetry('player-life-ended', deathTelemetry);
    } else {
      const ended = endTelemetrySession();
      if (ended) {
        for (const key in ended) {
          if (key !== 'entry_type' && key !== 'active_seconds') deathTelemetry[key] = ended[key];
        }
      }
      deathTelemetry.campaign_duration_years = FB.campaignYears(s);
      deathTelemetry.peak_player_tier = Number(s.peakTier) || 0;
      trackTelemetry('campaign-ended-no-heir', deathTelemetry);
    }
    FB.ui.showDeath(heirs, causeText);
  };

  /* the chronicle keeps one entry per life the player lived; the end screen
     reads this roll. Saves from before the roll existed grow it at the
     first death after they load. */
  function recordLegend(s, me, causeMsg, causeText, provenance, titleData) {
    if (!s.legends) s.legends = [];
    if (FB.noteCharacterStatus) {
      FB.noteCharacterStatus(s, me, s.player.tier,
        titleData || FB.playerStatusTitleSnapshot(s));
    }
    const legend = {
      id: me.id,
      name: FB.fullName(me),
      born: me.born,
      died: s.date.year,
      titleData: titleData || FB.titleSnapshot(s),
      quipMsg: legendQuip(s, me, causeMsg, causeText),
      loadout:FB.snapshotLoadout ? FB.snapshotLoadout(s, me.id) : {}
    };
    if (provenance) legend.deathProvenance = {
      kind:provenance.kind || 'event',
      eventId:provenance.eventId || null,
      provinceId:provenance.provinceId || null,
      enemyId:provenance.enemyId || null
    };
    if (causeMsg) legend.causeMsg = causeMsg;
    else legend.cause = causeText;
    s.legends.push(legend);
  }

  /* a parting sentence for the dead — rolled at death and saved with the
     legend, so the end screen shows the same line every time */
  function legendQuip(s, me, causeMsg, causeText) {
    const TRAIT_QUIPS = {
      brave: FB.msg('legend.trait.brave', 'Never once ran. Running would have helped, but still.', {}),
      craven: FB.msg('legend.trait.craven', 'Attended every battle from the safety of the rear.', {}),
      ambitious: FB.msg('legend.trait.ambitious', 'Wanted more. Got a grave, which is technically more.', {}),
      content: FB.msg('legend.trait.content', 'Wanted nothing, received exactly that, and was pleased.', {}),
      greedy: FB.msg('legend.trait.greedy', 'Left instructions about the money. Nobody can find them.', {}),
      generous: FB.msg('legend.trait.generous', 'Gave away everything except the debts.', {}),
      cruel: FB.msg('legend.trait.cruel', 'Feared in life; the mourning is largely procedural.', {}),
      kind: FB.msg('legend.trait.kind', 'Genuinely mourned, which surprised no one more than them.', {}),
      deceitful: FB.msg('legend.trait.deceitful', 'Died insisting they felt perfectly fine.', {}),
      honest: FB.msg('legend.trait.honest', 'Never told a lie. The family found this exhausting.', {}),
      lustful: FB.msg('legend.trait.lustful', 'Mourned by more households than the family admits.', {}),
      chaste: FB.msg('legend.trait.chaste', 'Pure to the end, and faintly smug about it.', {}),
      gluttonous: FB.msg('legend.trait.gluttonous', 'Out-ate every harvest set before them, and several that were not.', {}),
      temperate: FB.msg('legend.trait.temperate', 'Moderate in all things, including, at the last, breathing.', {}),
      wrathful: FB.msg('legend.trait.wrathful', 'Died angry. The wake was quieter than the life.', {}),
      patient: FB.msg('legend.trait.patient', 'Waited for everything. Waited for this, too.', {}),
      proud: FB.msg('legend.trait.proud', 'Bowed to no one. The grave accepts all bows as given.', {}),
      humble: FB.msg('legend.trait.humble', 'Asked for a plain funeral and was, for once, obeyed.', {}),
      zealous: FB.msg('legend.trait.zealous', 'Corrected priests on doctrine; has presumably gone to check.', {}),
      cynical: FB.msg('legend.trait.cynical', 'Expected nothing of the afterlife and declines to be surprised.', {}),
      genius: FB.msg('legend.trait.genius', 'Knew everything except how to stay.', {}),
      quick: FB.msg('legend.trait.quick', 'Quick of wit, and quicker to mention it.', {}),
      dull: FB.msg('legend.trait.dull', 'Untroubled by thought; slipped away in the absence of one.', {}),
      strong: FB.msg('legend.trait.strong', 'Could lift an ox. The ox sends no condolences.', {}),
      frail: FB.msg('legend.trait.frail', 'Fragile in body, punctual in the end.', {}),
      comely: FB.msg('legend.trait.comely', 'The fairest burial the parish has managed in years.', {}),
      homely: FB.msg('legend.trait.homely', 'A face only a mother could love, and she kept her counsel.', {}),
      sickly: FB.msg('legend.trait.sickly', 'So often ill that the end registered as a scheduling change.', {}),
      robust: FB.msg('legend.trait.robust', 'Never ill a day. The last day declined to comment.', {}),
      drunkard: FB.msg('legend.trait.drunkard', 'The cup won in the end, exactly as the cup predicted.', {}),
      scarred: FB.msg('legend.trait.scarred', 'Wore their scars like debts others owed. All settled now.', {}),
      one_eyed: FB.msg('legend.trait.one_eyed', 'Lost an eye, gained a story, told it ten thousand times.', {}),
      maimed: FB.msg('legend.trait.maimed', 'Broken in body, never once in complaint.', {}),
      literate: FB.msg('legend.trait.literate', 'Read everything in reach, including, twice, a menu.', {}),
      veteran: FB.msg('legend.trait.veteran', 'Survived the shield-wall. The years fought sneakier.', {}),
      pilgrim: FB.msg('legend.trait.pilgrim', 'Walked the holy roads; took the last one without luggage.', {}),
      kinslayer: FB.msg('legend.trait.kinslayer', 'The family attended the grave at a careful distance.', {}),
      excommunicated: FB.msg('legend.trait.excommunicated', 'Buried at a crossroads by popular ecclesiastical demand.', {})
    };
    const SKILL_QUIPS = {
      dip: FB.msg('legend.skill.dip', 'Could talk a beggar into lending money, and did.', {}),
      mar: FB.msg('legend.skill.mar', 'Settled most disputes by winning them.', {}),
      ste: FB.msg('legend.skill.ste', 'Counted everything. The graveyard steward sends regards.', {}),
      int: FB.msg('legend.skill.int', 'Knew everyone’s secrets and took the best ones along.', {}),
      lea: FB.msg('legend.skill.lea', 'Read more books than the parish owned.', {})
    };
    const pool = [];
    const age = FB.ageOf(me, s.date.year);
    const kids = me.childrenIds.length;
    for (const tid of me.traits) if (TRAIT_QUIPS[tid]) pool.push(TRAIT_QUIPS[tid]);
    let causeKind = causeMsg && causeMsg.params ? causeMsg.params.cause : null;
    if (!causeKind && /sickness/i.test(causeText || '')) causeKind = 'sickness';
    else if (!causeKind && /full of years/.test(causeText || '')) causeKind = 'old';
    else if (!causeKind && /before their time/.test(causeText || '')) causeKind = 'early';
    if (causeMsg && (causeMsg.key === 'legend.death.wounds' || causeKind === 'sickness')) {
      pool.push(FB.msg('legend.condition.sickness',
        'Complained about the leech bill until the very end.', {}));
    }
    if (causeKind === 'old') pool.push(FB.msg('legend.condition.old',
      'Died full of years and of opinions about the young.', {}));
    if (causeKind === 'early') pool.push(FB.msg('legend.condition.early',
      'Gone before their time; the time was never consulted.', {}));
    if (age >= 75) pool.push(FB.msg('legend.condition.very_old',
      'Reached {age}, an age the neighbors called showing off.', { age: age }));
    if (age <= 20) pool.push(FB.msg('legend.condition.young',
      'Gone at {age}; the chronicle leaves most of the page blank.', { age: age }));
    if (kids >= 8) pool.push(FB.msg('legend.condition.many_children',
      'Leaves {count} children and not one quiet meal behind.', { count: kids }));
    if (kids === 0) pool.push(FB.msg('legend.condition.no_children',
      'Leaves no children; the gossips needed no invitation.', {}));
    if (s.player.gold >= 1000) pool.push(FB.msg('legend.condition.rich',
      'Died rich. The coffers were pried from still-warm fingers.', {}));
    if (s.player.gold < 10) pool.push(FB.msg('legend.condition.poor',
      'Died owing a goat. The goat has not forgotten.', {}));
    if (s.player.prestige >= 400) pool.push(FB.msg('legend.condition.famous',
      'So famous that strangers are mourning professionally.', {}));
    if (FB.station.isSerf(s.player, s)) pool.push(FB.risePaths.names(s) ? FB.msg('legend.condition.bound',
      'Died without freedom, and outstubborned everyone who withheld it.', {})
      : FB.msg('legend.condition.serf',
        'Born a {term:serf}, died a {term:serf}, and outstubborned everyone in between.', {}));
    if (FB.station.isRoyal(s.player, s)) pool.push(FB.msg('legend.condition.emperor',
      'Ruled an {term:empire}; the {term:empire} has been formally notified.', {}));
    let best = null, bestV = 0;
    for (const k of FB.SKILLS) {
      const v = FB.skillOf(me, k);
      if (v > bestV) { bestV = v; best = k; }
    }
    if (bestV >= 16) pool.push(SKILL_QUIPS[best]);
    if (!pool.length) pool.push(FB.msg('legend.condition.default',
      'Lived. Died. The chronicle splits the difference.', {}));
    return FB.pick(pool);
  }

  /* Death is a resumable decision boundary, not a finished campaign while a
     living relative can still take up the house. The modal itself is
     transient DOM, so Continue reconstructs it from the dead protagonist,
     the saved legend, and the live heir review. No extra save marker is
     needed, and old version-3 saves stranded at this boundary recover too. */
  G.deathContinuation = function (state) {
    if (!state || !state.player || !state.player.dead || !state.chars) {
      return null;
    }
    const me = state.chars[state.player.charId];
    if (!me) return null;
    let legend = null;
    const legends = Array.isArray(state.legends) ? state.legends : [];
    for (let i = legends.length - 1; i >= 0; i--) {
      if (legends[i] && legends[i].id === me.id) {
        legend = legends[i];
        break;
      }
    }
    let causeText = '';
    if (legend && legend.causeMsg) {
      try {
        causeText = FB.renderMessage(legend.causeMsg, {
          state:state, viewer:state.player.charId
        });
      } catch (e) { causeText = ''; }
      if (!causeText || causeText === legend.causeMsg.key) {
        const params = legend.causeMsg.params || {};
        if (params.name && params.year !== undefined &&
            params.age !== undefined) {
          if (params.cause === 'old') {
            causeText = FB.T(
              '{name} dies in {year} AD, aged {age} — full of years.', params);
          } else if (params.cause === 'sickness') {
            causeText = FB.T(
              '{name} dies in {year} AD, aged {age} — taken by sickness.', params);
          } else if (params.cause === 'early') {
            causeText = FB.T(
              '{name} dies in {year} AD, aged {age} — before their time.', params);
          } else {
            causeText = FB.T('{name} dies in {year} AD, aged {age}.', params);
          }
        } else if (params.name) {
          causeText = FB.T('{name} has died.', { name:params.name });
        } else {
          causeText = '';
        }
      }
    }
    if (!causeText && legend && legend.cause) causeText = String(legend.cause);
    if (!causeText) causeText = FB.T('The family head has died.');
    return {
      character:me,
      legend:legend,
      causeText:causeText,
      heirs:FB.heirsOf(state)
    };
  };

  G.campaignFinished = function (state) {
    if (!state || !state.player || !state.player.dead) return false;
    return FB.heirsOf(state).length === 0;
  };

  G.resumePendingDeath = function () {
    const continuation = G.deathContinuation(FB.state);
    if (!continuation || !FB.ui || !FB.ui.showDeath) return false;
    if (!continuation.heirs.length && FB.settlementLordshipsPlayerSuccession) {
      FB.settlementLordshipsPlayerSuccession(FB.state, continuation.character.id, null);
    }
    G.paused = true;
    FB.ui.showDeath(continuation.heirs, continuation.causeText);
    return true;
  };

  G.succeedTo = function (heirId, opts) {
    opts = opts || {};
    const livingAbdication = !!opts.livingAbdication;
    const s = FB.state;
    const p = s.player;
    const old = s.chars[p.charId];
    const heir = s.chars[heirId];
    if (!heir || heir.dead) {
      if (!livingAbdication) {
        if (FB.settlementLordshipsPlayerSuccession) {
          FB.settlementLordshipsPlayerSuccession(s, old.id, null);
        }
        FB.ui.gameOver();
      }
      return false;
    }
    // The path's rule, read while the outgoing head's facts are all in place.
    const inherited = FB.risePaths.inheritance(s, heir);
    const division = FB.realmDivision.outlook(s, heir.id);
    const followers = FB.riseFollowers.outlook(s, heir);
    /* Capture residents before worker, loadout, and match cleanup sees the heir. */
    if (FB.inheritHousehold) FB.inheritHousehold(s, old, heir.id);
    /* Complete the old-save property migration before taking the inheritance
       snapshot, so former business holdings remain enterprises rather than
       being restored in both catalogues after the transition. */
    if (FB.enterpriseList) FB.enterpriseList(s);
    if (FB.notePlayerStatus) FB.notePlayerStatus(s);
    if (FB.publicPlayerHouseholdSuccession &&
        FB.publicPlayerHouseholdSuccession(s,heir,livingAbdication ? 'abdication' : 'death') === false) return false;
    const successorIsChild = (FB.childrenOf ? FB.childrenOf(s, old) :
      (old.childrenIds || []).map(function (id) { return s.chars[id]; }))
      .some(function (child) { return child && child.id === heir.id; });
    const outgoingTier = p.tier;
    const heldRank = FB.risePaths.heldRank(s);
    // A rank the outgoing head held without land, read before the pointer moves.
    const personalRank = FB.station.personalRank(s);
    if (FB.governmentSelection && FB.governmentSelection.releasePlayerCourt)
      FB.governmentSelection.releasePlayerCourt(s, old, livingAbdication);
    /* Permanent holdings belong to the dynasty, not the outgoing
       protagonist. Most succession work mutates the existing player record,
       but personal and office cleanup hooks may replace collections while
       handing authority over. Snapshot the canonical family property before
       any of those hooks run, including property held in papal custody. */
    const papalCustody = FB.papacyState(s, old.religion) && FB.papacyState(s, old.religion).custody &&
      FB.papacyState(s, old.religion).custody[old.id];
    let inheritedHoldings = (papalCustody &&
      Array.isArray(papalCustody.holdings)
      ? papalCustody.holdings : FB.holdingList(s)).slice();
    const successionTier = personalHeirTier(s, personalRank,
      inherited ? inherited.tier : ordinaryHeirTier(s, heir, heldRank));
    const tutorialCarry = FB.tutorialActive(s) ? {} : null;
    if (tutorialCarry) {
      for (const key in p.flags) {
        if (key === 'tutorial' || key.indexOf('tut_') === 0) {
          tutorialCarry[key] = p.flags[key];
        }
      }
    }
    /* A bishop's see is returned before the dynasty changes hands. Secular
       counties remain in the ordinary succession; a see-only household falls
       back to its established gentry standing. */
    if (FB.releaseBishopric) {
      FB.releaseBishopric(s, old, { succession:true });
    }
    if (FB.releaseAbbeyOffice) FB.releaseAbbeyOffice(s, old);
    if (FB.travelCancel) FB.travelCancel(s, '', true);
    if (livingAbdication) {
      if (FB.endRoyalCompact) FB.endRoyalCompact(s);
      if (FB.breakAlliance) FB.breakAlliance(s, 'player');
    }

    if (FB.chronicleNoteHead) FB.chronicleNoteHead(s);
    s.generation++;
    /* The saga counter advances on every succession, but the house's line
       depth only advances when the heir is a genuinely later generation.
       Gentry establishment compares against this, so a sibling or cousin of
       the founder's own generation inheriting a newly gentle house does not
       count as its heir generation. Legacy saves holding a saga-generation
       gentry number keep the old rule and never mix the two scales. */
    if (p.lineDepth !== undefined ||
        p.gentryGeneration === null || p.gentryGeneration === undefined) {
      const oldDepth = FB.lineDepthOf ? FB.lineDepthOf(s, old) : 1;
      let heirDepth;
      if (!heir.fatherId && !heir.motherId &&
          (old.childrenIds || []).indexOf(heir.id) >= 0) {
        // an adopted child has no blood links, but is still the next generation
        heirDepth = oldDepth + 1;
      } else {
        heirDepth = FB.lineDepthOf ? FB.lineDepthOf(s, heir) : oldDepth;
      }
      const houseDepth = FB.houseLineDepthOf && FB.houseLineDepthOf(s, heir);
      p.lineDepth = houseDepth !== null && houseDepth !== undefined ? houseDepth :
        Math.max(1, p.lineDepth === undefined ?
          heirDepth : p.lineDepth + (heirDepth - oldDepth));
    }
    heir.dyn = old.dyn;
    heir.role = null;
    if (heir.health === undefined) heir.health = 8;
    // a tutor of 'self' was the predecessor; the new life names its own teachers
    if (heir.edu && heir.edu.tutorId === 'self') heir.edu.tutorId = null;
    // coming-of-age events queued for a player who died a teen must not fire for the heir
    s.eventQueue = s.eventQueue.filter(function (ev) {
      return !(ev.ctx && ev.ctx.protagonistId === old.id) &&
        ev.id !== 'player_comes_of_age' && ev.id !== 'player_educated' &&
        ev.id !== 'station_farewell';
    });
    /* Old saves did not record which parent supplied the playable line's
       culture, faith, and dynasty. Capture that identity before succession
       changes the player pointer so a posthumous child retains it. */
    if (s.pregnant && !s.pregnant.lineParentId &&
        (s.pregnant.motherId === old.id || s.pregnant.fatherId === old.id)) {
      s.pregnant.lineParentId = old.id;
    }
    // A child on the way keeps the birth its parent's path gives it.
    if (s.pregnant && (s.pregnant.motherId === old.id || s.pregnant.fatherId === old.id) &&
        FB.risePaths.childrenFree(s, old)) s.pregnant.bornFree = true;
    FB.careerOf(s, heir); // initialize from the heir's own life before changing the player pointer
    FB.removeTrait(heir, 'excommunicated'); // the sentence was personal to the dead ruler
    FB.learnMaternalCustoms(s);
    p.charId = heir.id;
    // A rank without a following ends with its holder (FB.station.personalRank).
    if (p.landlessRank && !p.landlessRank.realmId) delete p.landlessRank;
    delete p.householdService; // appointments are personal; heirs may seek their own
    if (FB.lifeHistoryPlayed) FB.lifeHistoryPlayed(s, heir);
    if (FB.settlementLordshipsPlayerSuccession) {
      FB.settlementLordshipsPlayerSuccession(s, old.id, heir.id);
    }
    if (FB.chronicleNoteHead) FB.chronicleNoteHead(s);
    // A path's rule makes its heir free, also one who was never freed before.
    if (successionTier !== p.tier || inherited && heir.unfree) {
      FB.setPlayerTier(s, successionTier, {
        skipOutgoingStatus:true,
        stationFarewell:false,
        tenureFormationReason:'succession_personal_status',
        tenureEndReason:'succession_personal_status'
      });
    }
    const rankLost = inherited && inherited.tier !== inherited.from;
    // The family must become gentle again before a later heir counts as established.
    if (rankLost && !FB.station.isGentle(p, s)) p.gentryGeneration = null;
    if ((rankLost || heldRank !== outgoingTier) && !FB.station.isLanded(p, s)) {
      FB.changePlayerLiege(s, null, 'succession:rank_ended');
    }
    if (FB.freedomSuccession) FB.freedomSuccession(s);
    if (FB.serfParticipantSuccession) FB.serfParticipantSuccession(s);
    if (FB.resetStandingsForSuccession) {
      FB.resetStandingsForSuccession(s);
    } else {
      p.liegeOp = 0;
      p.liegeOps = {};
    }
    p.traitProgress = {};
    if (FB.cleanupManagedMatches) FB.cleanupManagedMatches(s);
    if (FB.greatHolyWarSuccession) FB.greatHolyWarSuccession(s);
    p.dead = false;
    /* Death dues take liquid coin; they do not forgive an inherited
       household shortfall. */
    if (!livingAbdication && p.gold > 0) p.gold = Math.round(p.gold * 0.9);
    /* Personal cleanup cannot dispose of family property. Restore its input
       before inherited contracts settle, then retain any legitimate
       collateral loss made by financeSuccession itself. A pope's property
       remains in custody until the office hook below returns it. */
    if (!papalCustody) p.holdings = inheritedHoldings.slice();
    FB.financeSuccession(s); // household contracts survive; mature ones settle at transition
    if (!papalCustody) inheritedHoldings = FB.holdingList(s).slice();
    p.courtingId = null;
    p.courtshipTerms = null;
    p.suitorIds = null; // the predecessor's prospects do not follow the heir
    p.socialAttention = {};
    p.socialGiftTurns = {};
    p.realmGiftTurns = {};
    p.plot = null; // plots die with their plotter
    p.royalCompact = null; // the predecessor's marriage compact ends
    p.rivalContacts = {};
    p.rivalPeace = {};
    p.stationFarewell = null;
    if (FB.clearItemOffer) FB.clearItemOffer(s); // the peddler moves on
    else p.itemOffer = null;
    /* The predecessor's equipment stays in place through the transition.
       Succession returns every assignment outside the new household to the
       armory, while an heir who owned gifts outside it brings those exact
       objects home. */
    if (FB.reclaimCharacterItems) FB.reclaimCharacterItems(s, heir.id);
    if (FB.reconcileHouseholdLoadouts) FB.reconcileHouseholdLoadouts(s);
    else if (FB.clearLoadout) FB.clearLoadout(s, old.id);
    if (FB.autoEquipBest) FB.autoEquipBest(s, heir.id);
    if (FB.retainerSuccession) FB.retainerSuccession(s);
    FB.riseFollowers.handover(s, heir, followers, inherited);
    if (FB.enterpriseList) FB.enterpriseList(s);

    // only property passes; personal standing must be rebuilt somewhat
    FB.landPlots(s); // normalize a legacy farm before its old flag is discarded
    if (FB.clearFriendship) FB.clearFriendship(s, true);
    const keep = {};
    for (const fl of ['own_ox']) if (p.flags[fl]) keep[fl] = 1; // household property passes separately
    /* Serf onboarding describes the inherited household tenure rather than
       one protagonist's memory. Carry its semantic acknowledgements with the
       same tenure so succession cannot repeat already-seen teaching. */
    for (const key in p.flags) {
      if (key.indexOf('hint_serf_') === 0 && p.flags[key]) keep[key] = 1;
    }
    // Estate flight belongs to the household, including its next head.
    if (FB.colonateTenure(s)) {
      for (const key of ['colonus_flight_until','colonus_flight_resolved_turn']) {
        if (Number.isInteger(p.flags[key])) keep[key] = p.flags[key];
      }
    }
    if (tutorialCarry) {
      for (const key in tutorialCarry) keep[key] = tutorialCarry[key];
      delete keep.tut_successor_child;
      delete keep.tut_successor_relative;
      keep[successorIsChild
        ? 'tut_successor_child' : 'tut_successor_relative'] = 1;
    }
    p.flags = keep;
    if (FB.intriguePlayerSuccession) {
      FB.intriguePlayerSuccession(s, old.id, heir.id);
    }
    /* A chosen heir may already hold a separately appointed see. Activate
       that personal office after clearing the predecessor's life flags. */
    if (FB.activateBishopricForPlayer) {
      FB.activateBishopricForPlayer(s, heir);
    }
    if (FB.activateAbbeyForPlayer) FB.activateAbbeyForPlayer(s, heir);
    /* Most once-only events belong to one protagonist. The Old Custom is a
       household landmark: once any head has faced it, succession must not
       offer the same case to every later serf heir. Retaining this one fired
       marker also upgrades compatible old saves whose current head has
       already seen the opener, without adding a save migration. */
    const householdFired = p.fired && p.fired.old_custom_stakes
      ? { old_custom_stakes:1 } : {};
    p.fired = householdFired; p.cooldowns = {};
    p.prestige = Math.round(p.prestige * 0.6);
    p.piety = Math.round(p.piety * 0.5);
    p.foreignPolicy = {};
    p.vassalLevyFavors = {};
    p.aggressiveWars = [];
    p.warService = 0; p.liegeGrants = 0; p.militaryCommand = null;
    p.professionBack = null;
    p.travelHistory = [];
    p.travelSettlement = null;
    p.capitalRelocation = null;
    // County support survives succession.
    // transition costs and standing cuts must not read as a season's losses
    s.seasonMark = { gold: p.gold, prestige: p.prestige, piety: p.piety };
    s.seasonNet = null;
    FB.syncPlayerCareer(s);
    delete s.roles.spouse; delete s.roles.suitor; delete s.roles.friend;
    const inheritedRival = FB.getRole(s, 'rival', false);
    const inheritedIsKin = inheritedRival && !!FB.kinOf(s).byId[inheritedRival.id];
    const inheritedIsSpouse = inheritedRival && FB.spousesOf(s, heir).some(function (sp) {
      return sp.id === inheritedRival.id;
    });
    if (inheritedRival && !inheritedIsKin && !inheritedIsSpouse) {
      p.rivalry = {
        heat: FBDATA.balance.rivalHeatLegacyStart !== undefined
          ? FBDATA.balance.rivalHeatLegacyStart : 25,
        startedTurn: s.turn,
        lastMoveTurn: s.turn,
        initiator: 'legacy',
        cause: 'inherited'
      };
      FB.queueEvent(s, 'rival_legacy', {});
    } else {
      if (inheritedRival) FB.endRivalry(s, inheritedRival.id, true);
      else p.rivalry = null;
    }
    p.namedHeirId = null; // the new life names its own successor
    p.focus = FB.defaultFocus(s);

    // heirs of ruling houses keep the liege bond
    if (FB.station.isLanded(p, s) && !p.liege && !FB.isPlayerSovereign(s)) {
      const rid = (s.holder && s.holder[p.provinceId]) || s.owner[p.provinceId];
      if (rid && rid !== 'player') {
        FB.changePlayerLiege(s, rid, 'succession:restore_liege');
      }
    }
    /* A named family grantee may rule a player vassal while retaining a birth
       royalLine in another house. Absorb the realm actually ruled before
       consulting that inherited claim, preserving one character/one throne. */
    const reigningHeirRealm = FB.realmIdForRulerCharacter
      ? FB.realmIdForRulerCharacter(s, heir) : null;
    if (FB.mobile && FB.mobile.restorePlayerCourt) FB.mobile.restorePlayerCourt(s);
    if (reigningHeirRealm) {
      FB.absorbRealm(s, reigningHeirRealm, heir);
    } else if (heir.royalLine) {
      const rr = s.realms[heir.royalLine.realmId];
      const rs = rr && FB.ensureRealmSuccession(s, heir.royalLine.realmId);
      if (rr && rr.alive && rs && rs.rulerMemberId === heir.royalLine.memberId) {
        FB.absorbRealm(s, heir.royalLine.realmId, heir);
      }
    }
    if (s.realms.player && s.realms.player.alive) {
      const oldGeneration = s.realms.player.ruler &&
        s.realms.player.ruler.generation !== undefined
        ? s.realms.player.ruler.generation : 1;
      const localAccession = FB.governments.forRealm(s, 'player').use.succession.selectionManaged && s.realms.player.succession &&
        s.realms.player.succession.members[s.realms.player.succession.rulerMemberId].charId === heir.id;
      const nextGeneration = oldGeneration + (localAccession || reigningHeirRealm && FB.administrationProfile(s,'player') ? 0 : 1);
      s.realms.player.ruler = {
        name: heir.name, sex: heir.sex, culture: heir.culture,
        age: FB.ageOf(heir, s.date.year),
        mar: FB.skillSnapshot(s, heir, 'mar'),
        generation: nextGeneration
      };
      s.realms.player.succession = s.realms.player.succession || { playerDynasty: true };
      s.realms.player.succession.rulerGeneration = nextGeneration;
      s.realms.player.succession.heirCharId = null;
      s.realms.player.liege = p.liege || null;
      const official = FB.realmReligionId(s, 'player');
      s.realms.player.religion = heir.religion;
      FB.courtChanges.takeover(s, 'player', official);
      if (FB.administrationProfile(s,'player') && FB.ensureReligiousHeads) FB.ensureReligiousHeads(s);
    }
    if (FB.notePlayerStatus) FB.notePlayerStatus(s);
    if (FB.papacyPlayerSuccession) FB.papacyPlayerSuccession(s, old.id);
    if (FB.station.isLanded(p, s) && FB.noteLifeAccession) {
      FB.noteLifeAccession(s, heir, FB.playerStatusTitleSnapshot(s));
    }
    p.holdings = inheritedHoldings.slice();
    if (FB.enterpriseList) FB.enterpriseList(s);
    if (FB.repairAlliances) FB.repairAlliances(s);
    if (division) FB.realmDivision.settle(s, division);

    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(s);
    if (livingAbdication) {
      const destination = opts.destinationId && FB.world.byId[opts.destinationId];
      if (opts.retirement && !destination) {
        FB.news(s, FB.msg('news.life.retirement',
          '👤 {heir} takes up the family’s story while {former} retires from the headship. Generation {generation}.',
          {
            heir:FB.fullName(heir),
            former:opts.formerName || FB.fullName(old),
            generation:s.generation
          }));
      } else {
        FB.news(s, FB.msg('news.life.living_abdication',
          '👤 {heir} takes up the family’s story while {former} retires to {destination}. Generation {generation}.',
          {
            heir:FB.fullName(heir),
            former:opts.formerName || FB.fullName(old),
            destination:destination ? destination.name : '',
            generation:s.generation
          }));
      }
    } else {
      FB.news(s, FB.msg('news.life.succession',
        '👤 {name} takes up the family’s story. Generation {generation}.',
        { name: FB.fullName(heir), generation: s.generation }));
    }
    if (inherited && inherited.why === 'rank_ends') {
      FB.news(s, FB.msg('news.life.rank_ended',
        '👤 The rank {former} held was theirs alone. {heir} takes over as a free commoner and keeps the family’s land and money.', {
          former:FB.fullName(old), heir:FB.fullName(heir)
        }));
    } else if (inherited && inherited.why === 'followers_leave') {
      FB.news(s, FB.msg('news.life.followers_left',
        '👤 Too few followers stayed with {heir}. The family drops one rank and keeps its land and money.', {
          heir:FB.fullName(heir)
        }));
    } else if (inherited && inherited.why === 'followers_stay') {
      FB.news(s, FB.msg('news.life.followers_stayed',
        '👤 Enough followers stayed with {heir}. The family keeps its rank.', { heir:FB.fullName(heir) }));
    }
    if (FB.station.isFreeholder(outgoingTier, s) && FB.station.isSerf(successionTier, s)) {
      const rank = FB.risePaths.title(s, 0);
      FB.news(s, rank ? FB.msg('news.life.never_freed_successor',
        '⛓ {name} was never freed with the family. Property passes on, but the rank of the new household head is {rank}.', {
          name:FB.fullName(heir), rank:rank
        }) : FB.msg('news.life.unfree_successor',
        '⛓ {name} was never included in the family’s manumission. Property passes on, but the new household head remains a {term:serf}.', {
          name:FB.fullName(heir)
        }));
    }
    if (!livingAbdication && FB.ui && FB.ui.maybeTip) {
      const minor = FB.ageOf(heir, s.date.year) < 16;
      let successionTip;
      if (successorIsChild) {
        successionTip = minor
          ? '💡 The chronicle continues through your child. You now play as them; household gold, property, enterprises, and debts carry over. Childhood uses Play or Study; adult deeds remain visible and unlock at 16.'
          : '💡 The chronicle continues through your child. You now play as them; household gold, property, enterprises, and debts carry over.';
      } else {
        successionTip = minor
          ? '💡 The chronicle continues through a young relative. You now play as them; household gold, property, enterprises, and debts carry over. Childhood uses Play or Study; adult deeds remain visible and unlock at 16.'
          : '💡 The chronicle continues through a relative. You now play as them; household gold, property, enterprises, and debts carry over.';
      }
      FB.ui.maybeTip('succession', successionTip,
        '#sidetabs .tab[data-tab="log"]');
    }
    if (FB.tournaments && FB.systemAvailable(s, 'tournaments')) FB.tournaments.reconcile(s);
    G.paused = true; // a new life begins at rest
    FB.ui.refresh();
    FB.save.autosave();
    trackTelemetry(livingAbdication ?
      'retirement-completed' : 'succession-completed', {
      entry_type:telemetrySession ? telemetrySession.entryType : 'unknown',
      active_seconds:telemetryPulse()
    });
    return true;
  };

  /* ---------- voluntary retirement ----------
     An aging head hands the house to an adult successor without dying. The
     transition reuses the living-abdication succession; the gates below are
     the single source the deed and the modal both quote, and retireTo
     re-checks them before changing any state. */
  G.retirementAge = function () {
    return FBDATA.balance.retirementAge !== undefined ?
      FBDATA.balance.retirementAge : 50;
  };

  G.retirementHeirs = function (s) {
    const year = s.date.year;
    return FB.heirsOf(s).filter(function (c) {
      return FB.ageOf(c, year) >= 16;
    });
  };

  G.retirementBlockers = function (s, opts) {
    const blockers = [];
    const p = s && s.player;
    const me = p && s.chars[p.charId];
    if (!me || me.dead) {
      blockers.push(FB.T('Only a living head of the house can retire.'));
      return blockers;
    }
    if (!(opts && opts.anyAge) && FB.ageOf(me, s.date.year) < G.retirementAge()) {
      blockers.push(FB.T('Retirement waits until age {age}.',
        { age: G.retirementAge() }));
    }
    if (p.flags.in_prison) {
      blockers.push(FB.T('A prisoner cannot hand over the house.'));
    }
    if (p.war) {
      blockers.push(FB.T('Make peace before retiring; a war cannot be handed over.'));
    } else if (p.flags.on_campaign) {
      blockers.push(FB.T('Return from campaign before retiring.'));
    } else if (FB.playerGreatHolyWarHostActive &&
        FB.playerGreatHolyWarHostActive(s)) {
      blockers.push(FB.T('The holy war must be resolved before retiring.'));
    } else if (FB.atWarPersonally && FB.atWarPersonally(s)) {
      blockers.push(FB.T('Resolve the current wartime duty before retiring.'));
    }
    if (p.travel) {
      blockers.push(FB.T('Finish the current journey before retiring.'));
    }
    if (!G.retirementHeirs(s).length) {
      blockers.push(FB.T('No adult successor can take over the house.'));
    }
    return blockers;
  };

  G.retirePreview = function () {
    const s = FB.state;
    const blockers = G.retirementBlockers(s);
    return {
      eligible: !blockers.length,
      blockers: blockers,
      minAge: G.retirementAge(),
      review: FB.heirReview(s),
      heirs: G.retirementHeirs(s)
    };
  };

  G.retireTo = function (heirId) {
    const s = FB.state;
    const p = s.player;
    const old = s.chars[p.charId];
    if (!old || old.dead || G.retirementBlockers(s).length) return false;
    const heir = s.chars[heirId];
    const eligible = G.retirementHeirs(s).some(function (c) {
      return c.id === heirId;
    });
    if (!heir || !eligible) return false;
    /* Additive marker (no save-version change): the retired elder stays
       ordinary family. Retirement grants no benefits, so there is nothing a
       repeat could duplicate; the marker is for display and clarity. */
    old.retired = true;
    if (FB.noteLifeEvent) FB.noteLifeEvent(s, old.id, 'retirement', {});
    // the old head stays at the family home rather than following the roster
    if (!old.homeProvinceId) old.homeProvinceId = p.provinceId;
    return G.succeedTo(heirId, {
      livingAbdication: true,
      retirement: true,
      formerName: FB.fullName(old)
    });
  };

  /* A church ruler who has resigned the start's office may hand the house to
     a relative at once: as at death, the office already goes by its own
     rules. Retirement's other gates apply; its age gate does not. Pure. */
  G.officeHandoverHeirs = function (s) {
    const p = s && s.player, me = p && s.chars[p.charId];
    const rid = me && !me.dead && FB.startOfficeHolder && FB.startOfficeHolder(s, me.id);
    const holder = rid && FB.ecclesiasticalGovernment.incumbent(s, rid);
    if (!rid || holder && holder.id === me.id || G.retirementBlockers(s, { anyAge:true }).length) return [];
    return G.retirementHeirs(s);
  };

  G.officeHandover = function (heirId) {
    const s = FB.state, old = s.chars[s.player.charId];
    if (!G.officeHandoverHeirs(s).some(function (c) { return c.id === heirId; })) return false;
    old.retired = true;
    if (FB.noteLifeEvent) FB.noteLifeEvent(s, old.id, 'retirement', {});
    if (!old.homeProvinceId) old.homeProvinceId = s.player.provinceId;
    return G.succeedTo(heirId, {
      livingAbdication: true,
      retirement: true,
      formerName: FB.fullName(old)
    });
  };

  /* ================= save/load/title ================= */
  G.loadSlot = function (slot) {
    const data = FB.save.read(slot);
    loadTiming.begin('game',{entry:'saved-game',bookmarkId:data ? FB.save.bookmarkOf(data) : null});
    if (!data) { FB.ui.toast('No save found.'); loadTiming.finish('rejected'); return; }
    G.loadData(data);
  };

  /* shared wake-up for a save read from a slot, file, or pasted export text;
     false when the life belongs to another mod world */
  G.loadData = function (data, afterLoad, restoreContent) {
    loadTiming.begin('game',{entry:'saved-game',bookmarkId:FB.save.bookmarkOf(data)});
    if (!FB.save.isSupported(data)) {
      G.lastLoadError = new Error(FB.T('This save uses an unsupported format.'));
      G.lastLoadStage = 'save preflight';
      FB.ui.toast('This save uses an unsupported format.');
      loadTiming.finish('rejected',G.lastLoadError);
      return false;
    }
    if (!G.campaignReady(FB.save.bookmarkOf(data))) {
      withCampaignContent(FB.save.bookmarkOf(data),function (rollback) {
        if (G.loadData(data,afterLoad,rollback) === false) {
          if (rollback) rollback();
          FB.ui.showScreen(FB.state ? null : 'title');
          if (!G.lastLoadError) return;
          FB.ui.openModal('Load Game', '<div class="gm-body-text"><p>' + FB.esc(G.lastLoadError.message) + '</p></div>');
        }
      },function (error) { G.lastLoadError = error; G.lastLoadStage = 'content preparation'; });
      return true;
    }
    G.lastLoadError = null;
    // a life cannot wake up in the wrong world: the map ids would not fit
    const compatibility = FB.mods.saveCompatibility(data);
    if (!compatibility.compatible) {
      const message = data.mods ?
        '🧩 That life was lived in a modded world. Enable the same mod(s) (Mods menu) to continue it.' :
        '🧩 That life was lived in the unmodded world. Remove all mods (Mods menu) to continue it.';
      G.lastLoadError = new Error(FB.T('{message} Incompatible content at {path}.', {message:FB.T(message),path:compatibility.path}));
      G.lastLoadStage = 'save preflight';
      FB.ui.toast('{message} Incompatible content at {path}.', {message:FB.T(message),path:compatibility.path});
      loadTiming.finish('rejected',G.lastLoadError);
      return false;
    }
    const bookmarkId = FB.save.bookmarkOf(data);
    if (!FB.bookmark(bookmarkId)) {
      G.lastLoadError = new Error(FB.T('That life uses a starting date this game does not know.'));
      G.lastLoadStage = 'save preflight';
      FB.ui.toast('That life uses a starting date this game does not know.');
      loadTiming.finish('rejected',G.lastLoadError);
      return false;
    }
    G.lastLoadError = null;
    G.lastLoadStage = null;
    G.lastLoadWarnings = [];
    // Validate a detached campaign before changing the active map or RNG.
    try { data = FB.save.v4.migrate(data); }
    catch (preflightError) {
      G.lastLoadError = preflightError;
      G.lastLoadStage = 'core save restoration';
      FB.ui.toast('This save could not be restored. Its stored copy is unchanged.');
      loadTiming.finish('rejected',preflightError);
      return false;
    }
    // No day of the old life may run while its world is being replaced.
    G.finishOpenDay();
    G.paused = true;
    FB.ui.showScreen('loading');
    preparationProgress(0,FB.T('Drawing the known world…'));
    const savedWorldPhase = loadTiming.phase('Activate saved world ' + bookmarkId);
    FB.activateBookmark(bookmarkId, function (frac, msg) {
      preparationProgress(frac,FB.T(msg));
    }, function (error) {
      loadTiming.endPhase(savedWorldPhase);
      if (error) {
        if (restoreContent) restoreContent();
        G.lastLoadError = error;
        G.lastLoadStage = 'world activation';
        FB.ui.showScreen(restoreContent && FB.state ? 'game' : 'title');
        FB.ui.toast('That life’s world could not be activated.');
        loadTiming.finish('error',error);
        return;
      }
      let loadStage = 'core save restoration';
      function resumeRepair(stage, callback) {
        try {
          callback();
          return true;
        } catch (repairError) {
          G.lastLoadWarnings.push({ stage:stage, error:repairError });
          return false;
        }
      }
      try {
        FB.save.restore(data);
        if (FB.save.lastRestoreWarnings && FB.save.lastRestoreWarnings.length) {
          G.lastLoadWarnings = FB.save.lastRestoreWarnings.slice();
        }
        resumeRepair('player career', function () {
          FB.syncPlayerCareer(FB.state);
        });
        if (FB.enterpriseList) resumeRepair('enterprises', function () {
          FB.enterpriseList(FB.state);
        });
        if (FB.travelEnsure) resumeRepair('travel state', function () {
          FB.travelEnsure(FB.state);
        });
        if (FB.travelValidate) resumeRepair('travel validation', function () {
          FB.travelValidate(FB.state);
        });
        if (FB.localFolkArrive) resumeRepair('local settlement folk', function () {
          const location = FB.localFolkCurrentLocationId(FB.state) ||
            FB.state.player.provinceId;
          FB.localFolkArrive(FB.state, location);
        });
        if (FB.validateFocus) resumeRepair('current focus', function () {
          FB.validateFocus(FB.state);
        });
        G.observe = false;
        document.body.classList.remove('observing');
        G.pickMode = false;
        G.paused = true;
        resumeRepair('map state', function () {
          FB.ui.mapDirty();
          FB.map.playerProv = FB.state.player.provinceId;
        });
        loadStage = 'game interface';
        FB.ui.showGame();
        resumeRepair('map position', function () {
          const wakeLocation = FB.travelLocation ? FB.travelLocation(FB.state) : null;
          FB.map.centerOn(wakeLocation ? wakeLocation.id : FB.state.player.provinceId, 2.0);
          FB.map.select(null);
        });
        resumeRepair('interface refresh', function () { FB.ui.refresh(); });
        if (!FB.state.player.dead) {
          resumeRepair('resume notice', function () {
            FB.ui.toast('The chronicle resumes — {season} {year} AD.', {
              season: FB.seasonName(FB.state.date.season),
              year: FB.state.date.year
            });
          });
        }
        resumeRepair('storage warning', function () { FB.save.warnIfBlocked(); });
        resumeRepair('resume telemetry', function () {
          ensureCampaignTelemetry(FB.state);
          if (beginTelemetrySession('resumed-campaign')) {
            trackTelemetry('campaign-resumed', {
              entry_type:'resumed-campaign'
            });
          }
        });
        if (!FB.state.player.dead && FB.ui.resumeFirstPlayerTip) {
          resumeRepair('resume guidance', function () {
            FB.ui.resumeFirstPlayerTip();
          });
        }
        if (!FB.state.player.dead && FB.ui.showPendingMarriageResidence) {
          resumeRepair('marriage residence prompt', function () {
            FB.ui.showPendingMarriageResidence();
          });
        }
        if (FB.state.player.dead) {
          loadStage = 'death succession recovery';
          if (!G.resumePendingDeath()) {
            throw new Error('The saved death decision could not be reconstructed.');
          }
        }
        if (afterLoad) afterLoad();
        loadTiming.finish('ready');
      } catch (loadError) {
        if (restoreContent) restoreContent();
        G.lastLoadError = loadError;
        G.lastLoadStage = loadStage;
        FB.ui.showScreen(restoreContent && FB.state ? 'game' : 'title');
        const detail = loadError && loadError.message
          ? '<p><strong>' + FB.esc(FB.T('Failed during {stage}:', {
              stage:loadStage
            })) + '</strong> ' + FB.esc(String(loadError.message)) + '</p>'
          : '';
        FB.ui.openModal('Save could not be restored',
          '<div class="gm-body-text"><p>' + FB.esc(FB.T(
            'The saved life is still stored and unchanged, but one of its records could not be repaired. Reload the game and try again; if it still fails, download or share the save for recovery.')) +
          '</p>' + detail + '</div><button class="btn primary" id="gm-go">' +
          FB.esc(FB.T('Close')) + '</button>');
        $('gm-go').addEventListener('click', function () { FB.ui.closeModal(); });
        loadTiming.finish('error',loadError);
      }
    }, { geography:data.state && data.state.start && data.state.start.geography,
      revision:data.state && data.state.start && data.state.start.revision !== undefined
        ? data.state.start.revision : 'baseline' });
    return true;
  };

  G.toTitle = function () {
    G.finishOpenDay();
    // an observe session is never saved — it must not bury a real life
    if (FB.state && !FB.state.player.dead && !G.observe) FB.save.autosave();
    if (FB.state && !G.observe && FB.save.rememberChronicle) {
      FB.save.rememberChronicle(FB.state);
    }
    const telemetrySummary = endTelemetrySession();
    telemetryResumeReported = false;
    if (telemetrySummary) {
      trackTelemetry('returned-to-title', telemetrySummary);
    }
    FB.state = null;
    G.observe = false;
    document.body.classList.remove('observing');
    G.pickMode = false;
    G.paused = true;
    if (FB.ui.clearGoalLine) FB.ui.clearGoalLine();
    refreshTitle();
    FB.ui.showScreen('title');
    if (FB.music) FB.music.showTitle(true);
  };
})();
