'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_africa.js', 'data/events_rise_africa.js', 'data/rise_islamic.js', 'data/rise_byzantine.js',
  'data/cultures.js', 'data/economy.js', 'data/eras.js', 'data/government_ladders.js', 'data/government_rollout.js',
  'data/lexicons.js', 'data/starts.js', 'data/bookmark_1204.js', 'data/bookmark_1066_inhabited.js',
  'data/bookmark_867_expansion.js', 'data/bookmark_476_wider_identities.js',
  'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_followers.js', 'js/rise_herds.js', 'js/progression.js',
  'js/station.js', 'js/lexicon.js', 'js/actions.js', 'js/events.js', 'js/main.js', 'js/model.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const PATHS = ['berber_hill_chiefs', 'berber_caravans', 'coptic_village', 'coptic_office', 'nubian_court',
  'nubian_deeds', 'ethiopian_aksum', 'ethiopian_grants'];
const EVENTS = ['stand_firm', 'summer_pasture', 'assembly', 'hill_raid', 'loom', 'coast_gifts', 'desert_road',
  'flood', 'church_roof', 'monks_bread', 'pledged_cloak', 'village_list', 'officers_accounts', 'waterwheel',
  'sisters_son', 'archers', 'bishop', 'northern_traders', 'land_witness', 'one_ox', 'feast_table',
  'highland_march', 'coast_caravan', 'church_grant', 'family_land'].map(function (id) { return 'rise_afr_' + id; });

/* Page helpers. RA.head stages an adult head of one rank; the other helpers
   stage one fact a route asks for. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const RA = window.RA = {};
    RA.head = function (tier, change) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      Object.assign(me, { born:s.date.year - 40, station:tier }, change || {});
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:2000, prestige:300, piety:200, travel:null, cooldowns:{} });
      if (tier) delete me.unfree;
      return s;
    };
    RA.work = function (profession, years) {
      const s = FB.state, me = s.chars[s.player.charId], career = FB.careerOf(s, me);
      career.profession = profession;
      career.experience = years;
      s.player.profession = profession;
    };
    RA.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    RA.favor = function (role, value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, role, true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_africa');
    };
    RA.followers = function (count, loyalty) {
      delete FB.state.player.riseFollowers;
      FB.riseFollowers.apply(FB.state, { count:count, loyalty:loyalty - FBDATA.balance.followerStart });
    };
    RA.quote = function (route) {
      return FB.rankElevationStatus(FB.state, null, { route:'standing', riseRoute:route });
    };
    RA.refusal = function (route) {
      const status = RA.quote(route);
      return [status.ready, status.reason];
    };
    RA.claim = function (route) {
      const status = RA.quote(route);
      return [status.ready, status.reason, status.riseRoute,
        FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true }),
        FB.state.player.tier];
    };
    RA.free = function (route) {
      const s = FB.state, p = s.player;
      s.chars[p.charId].born = s.date.year - 24;
      RA.favor('lord', 80);
      p.gold = 5000;
      const offer = FB.riseFreedom.status(s, route);
      return [offer.ready, offer.reason, !!FB.riseFreedom.ask(s, route, { quote:offer.quote }), p.tier];
    };
    RA.words = function () {
      return [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(FB.state, rank); });
    };
    RA.path = function () { return FB.risePaths.idFor(FB.state, FB.state.chars[FB.state.player.charId]); };
    RA.heir = function (skill) {
      const s = FB.state, me = s.chars[s.player.charId];
      const heir = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 25, culture:me.culture,
        religion:me.religion, fatherId:me.sex === 'm' ? me.id : null, motherId:me.sex === 'f' ? me.id : null,
        dyn:me.dyn, traitsN:0, traits:[], station:1 });
      heir.health = 8;
      FB.SKILLS.forEach(function (id) { heir.skills[id] = skill; });
      me.childrenIds.push(heir.id);
      FB.touchFamily();
      return heir;
    };
    RA.pass = function (heir) {
      const s = FB.state, p = s.player, plots = p.landPlots.length;
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      return [FB.game.succeedTo(heir.id) && p.charId === heir.id, p.tier, FB.titleWordFor(s, p.tier),
        plots === p.landPlots.length, p.gold > 0];
    };
    RA.original = FB.save.serialize();
    RA.again = function () {
      FB.save.restore(JSON.parse(RA.original));
      FB.game.setPaused(true);
    };
  });
}

test('each African people has its own early and late path, and West African peoples keep the ordinary rules',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (paths) {
      function state(year) { return { start:{ era:'early_medieval' }, date:{ year:year } }; }
      function id(year, culture, religion) {
        return FB.risePaths.idFor(state(year), { culture:culture, religion:religion });
      }
      // Soldiers and priests are men in this game, so such a route is closed to women.
      function womens(route) {
        const need = route.requires;
        return !!need && need.sex !== 'm' && (!need.roles || need.roles.some(function (role) {
          return role !== 'arms' && role !== 'clergy';
        }));
      }
      const table = FBDATA.risePaths, mine = {};
      paths.forEach(function (key) { mine[key] = table[key]; });
      const west = ['sahelian_476', 'middle_niger_867', 'western_sahel_867', 'soninke_1066', 'middle_niger_1066'];
      const out = {
        chosen:[
          id(533, 'moorish', 'berber_traditional'), id(749, 'berber', 'sunni'), id(750, 'berber', 'sunni'),
          id(1400, 'berber', 'sunni'),
          id(642, 'coptic', 'miaphysite'), id(968, 'coptic', 'eastern'), id(969, 'coptic', 'eastern'),
          id(1400, 'coptic', 'miaphysite'),
          id(600, 'nubian', 'miaphysite'), id(1099, 'nubian', 'eastern'), id(1100, 'nubian', 'eastern'),
          id(1400, 'nubian', 'sunni'),
          id(533, 'aksumite_476', 'aksumite_christian_476'), id(1136, 'abyssinian', 'eastern'),
          id(1137, 'abyssinian', 'eastern'), id(1400, 'abyssinian', 'sunni')
        ],
        neighbors:[id(600, 'coptic', 'miaphysite'), id(867, 'coptic', 'sunni'), id(867, 'andalusi', 'sunni'),
          id(867, 'arabic', 'sunni')],
        west:[],
        descent:west.filter(function (culture) {
          return FB.cultureLineage(culture, state(867)).indexOf('sahelian_476') < 0;
        }),
        thin:paths.filter(function (key) {
          return [1, 2].some(function (rank) {
            const routes = Object.keys(table[key].steps[rank].routes).map(function (name) {
              return table[key].steps[rank].routes[name];
            });
            return routes.length < 2 || !routes.some(womens);
          });
        }),
        // The early and late paths of one people ask for different things.
        same:[0, 2, 4, 6].filter(function (i) {
          return JSON.stringify(table[paths[i]].steps) === JSON.stringify(table[paths[i + 1]].steps);
        }),
        faults:FB.risePaths.catalogFaults(FBDATA, mine),
        review:FBDATA.techImpactReviews.features.rise_africa.mode
      };
      west.concat('horn_coastal_476').forEach(function (culture) {
        ['sunni', 'sahel_traditional_476'].forEach(function (faith) {
          [533, 867, 1241].forEach(function (year) {
            const found = id(year, culture, faith);
            if (found !== null) out.west.push([culture, faith, year, found]);
          });
        });
      });
      // A mod may give one of those peoples a path of its own.
      const text = JSON.stringify({ name:'Sahel courts', risePaths:{ e2e_sahel_court:{ priority:6,
        selector:{ cultures:['sahelian_476'], yearMin:700 },
        rank:{ m:['Bound Farmer', 'Farmer', 'Elder', 'Chief'], f:['Bound Farmer', 'Farmer', 'Elder', 'Chief'] },
        steps:{ 1:{ routes:{ cattle:{ requires:{ herds:{ count:5, kind:'cattle' } },
          cost:{ gold:10, prestige:5, piety:0 } } } } },
        herds:{ kinds:['cattle'], cap:20, landPlots:true } } } });
      out.mod = FB.mods.validate(JSON.parse(text));
      FB.mods.apply(JSON.parse(text));
      out.modded = [id(1066, 'soninke_1066', 'sunni'), id(533, 'soninke_1066', 'sunni'), id(1066, 'berber', 'sunni')];
      return out;
    }, PATHS);
    expect(result.chosen).toEqual([
      'berber_hill_chiefs', 'berber_hill_chiefs', 'berber_caravans', 'berber_caravans',
      'coptic_village', 'coptic_village', 'coptic_office', 'coptic_office',
      'nubian_court', 'nubian_court', 'nubian_deeds', 'nubian_deeds',
      'ethiopian_aksum', 'ethiopian_aksum', 'ethiopian_grants', 'ethiopian_grants'
    ]);
    expect(result.neighbors).toEqual(['byzantine_provincial', 'islamic_city', 'islamic_city', 'islamic_city']);
    expect(result.descent).toEqual([]);
    expect(result.west).toEqual([]);
    expect(result.thin).toEqual([]);
    expect(result.same).toEqual([]);
    expect(result.faults).toEqual([]);
    expect(result.review).toBe('none');
    expect(result.mod).toEqual([]);
    expect(result.modded).toEqual(['e2e_sahel_court', null, 'berber_caravans']);
  });

test('in 867 a bound Berber rises to head of a clan, a woman does it by her household, and followers decide the heir',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEAFR-867-serf-fes-m-Idir' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      let s = FB.state, p = s.player;
      out.start = [p.tier, s.chars[p.charId].culture, RA.path(), RA.words()];
      out.freed = RA.free('freed_client');
      RA.head(1);
      RA.work('merchant', 4);
      out.caravan = RA.claim('caravan');
      RA.work('merchant', 8);
      Object.assign(p, { gold:2000, prestige:300 });
      out.alone = RA.refusal('caravan_leader');
      RA.followers(8, 80);
      out.noCamels = RA.refusal('caravan_leader');
      FB.riseHerds.add(s, 'camels', 10);
      out.leader = RA.claim('caravan_leader');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      RA.plots(1);
      const able = RA.heir(18);
      out.able = FB.heirOutlook(s, able);
      RA.followers(5, 30);
      out.weak = FB.heirOutlook(s, able);
      out.heir = RA.pass(able);

      RA.again();
      s = RA.head(1, { sex:'f' });
      p = s.player;
      RA.plots(3);
      out.gardens = RA.claim('gardens');
      Object.assign(p, { gold:2000, prestige:300 });
      RA.followers(6, 70);
      out.man = RA.refusal('clan_head');
      RA.plots(5);
      out.house = RA.claim('great_house');
      out.woman = FB.titleWordFor(s, p.tier);
      return out;
    });
    expect(result.start).toEqual([0, 'berber', 'berber_caravans',
      ['Dependent', 'Free Tribesman', 'Clan Notable', 'Head of Clan']]);
    expect(result.freed).toEqual([true, '', true, 1]);
    expect(result.caravan).toEqual([true, '', 'caravan', true, 2]);
    expect(result.alone[0]).toBe(false);
    expect(result.alone[1]).toContain('Followers');
    expect(result.noCamels[0]).toBe(false);
    expect(result.noCamels[1]).toContain('Camels');
    expect(result.leader).toEqual([true, '', 'caravan_leader', true, 3]);
    expect(result.top).toEqual(['followers', 'Head of Clan']);
    expect(result.able).toEqual({ from:3, tier:3, why:'followers_stay' });
    expect(result.weak).toEqual({ from:3, tier:2, why:'followers_leave' });
    expect(result.heir).toEqual([true, 2, 'Clan Notable', true, true]);
    expect(result.gardens).toEqual([true, '', 'gardens', true, 2]);
    expect(result.man[0]).toBe(false);
    expect(result.man[1]).toContain('A man as head of the household');
    expect(result.house).toEqual([true, '', 'great_house', true, 3]);
    expect(result.woman).toBe('Head of Clan');
  });

test('a bound Coptic household rises by the tax office, and women rise by lending, land and medicine',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEAFR-867-serf-asyut-m-Mina' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      let s = FB.state, p = s.player, me = s.chars[p.charId];
      Object.assign(me, { culture:'coptic', religion:'eastern' });
      RA.original = FB.save.serialize();
      out.start = [p.tier, RA.path(), RA.words()];
      out.freed = RA.free('masters_gift');
      RA.head(1);
      RA.work('administration', 3);
      me.skills.lea = 12;
      RA.favor('lord', 10);
      out.unknown = RA.refusal('tax_clerk');
      RA.favor('lord', 60);
      out.clerk = RA.claim('tax_clerk');
      RA.work('administration', 8);
      Object.assign(p, { gold:2000, prestige:300 });
      out.manager = RA.claim('estate_manager');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      RA.plots(2);
      out.heir = RA.pass(RA.heir(5));

      RA.again();
      s = RA.head(1, { sex:'f' });
      p = s.player;
      RA.plots(1);
      out.lending = RA.claim('lending');
      Object.assign(p, { gold:2000, prestige:300 });
      out.man = RA.refusal('tax_district');
      RA.plots(5);
      out.house = RA.claim('great_house');
      out.lady = FB.titleWordFor(s, p.tier);

      RA.again();
      FB.state.date.year = 1000;
      s = RA.head(1, { sex:'f' });
      me = s.chars[s.player.charId];
      out.late = [RA.path(), RA.words()];
      RA.work('physician', 12);
      me.skills.lea = 15;
      out.medicine = RA.claim('medicine');
      Object.assign(s.player, { gold:2000, prestige:300 });
      out.physician = RA.claim('physician');
      return out;
    });
    expect(result.start).toEqual([0, 'coptic_village', ['Bound Tenant', 'Free Villager', 'Village Elder', 'Archon']]);
    expect(result.freed).toEqual([true, '', true, 1]);
    expect(result.unknown[0]).toBe(false);
    expect(result.unknown[1]).toContain('Standing with your lord');
    expect(result.clerk).toEqual([true, '', 'tax_clerk', true, 2]);
    expect(result.manager).toEqual([true, '', 'estate_manager', true, 3]);
    expect(result.top).toEqual(['notable', 'Archon']);
    expect(result.heir).toEqual([true, 3, 'Archon', true, true]);
    expect(result.lending).toEqual([true, '', 'lending', true, 2]);
    expect(result.man[0]).toBe(false);
    expect(result.man[1]).toContain('A man as head of the household');
    expect(result.house).toEqual([true, '', 'great_house', true, 3]);
    expect(result.lady).toBe('Great Lady');
    expect(result.late).toEqual(['coptic_office', ['Bound Tenant', 'Free Villager', 'Notable', 'Great Lady']]);
    expect(result.medicine).toEqual([true, '', 'medicine', true, 2]);
    expect(result.physician).toEqual([true, '', 'physician', true, 3]);
  });

test('in 867 a bound Nubian woman rises through a royal household, and her heir keeps the rank',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEAFR-867-serf-dongola-m-Zakarias' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.sex = 'f';
      out.start = [p.tier, me.culture, RA.path(), RA.words()];
      out.freed = RA.free('masters_gift');
      RA.head(1);
      RA.work('merchant', 4);
      RA.favor('lord', 40);
      out.service = RA.claim('court_service');
      Object.assign(p, { gold:2000, prestige:300 });
      out.official = RA.refusal('court_official');
      out.grant = FB.risePaths.routes(s).routes.filter(function (row) { return row.id === 'royal_grant'; })
        .map(function (row) { return [row.kind, row.open]; });
      RA.favor('lord', 70);
      out.household = RA.claim('royal_household');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      out.maternal = [FB.permitsMatrilinealMarriage(s, 'nubian'), FB.permitsMatrilinealMarriage(s, 'abyssinian')];
      RA.plots(2);
      out.heir = RA.pass(RA.heir(5));
      return out;
    });
    expect(result.start).toEqual([0, 'nubian', 'nubian_court',
      ['Royal Dependent', 'Free Farmer', 'Notable', 'Lady']]);
    expect(result.freed).toEqual([true, '', true, 1]);
    expect(result.service).toEqual([true, '', 'court_service', true, 2]);
    expect(result.official[0]).toBe(false);
    expect(result.official[1]).toContain('A man as head of the household');
    expect(result.grant).toEqual([['barony', true]]);
    expect(result.household).toEqual([true, '', 'royal_household', true, 3]);
    expect(result.top).toEqual(['notable', 'Lady']);
    expect(result.maternal).toEqual([true, false]);
    expect(result.heir).toEqual([true, 3, 'Lord', true, true]);
  });

test('in 1204 an Ethiopian woman earns a Christian ruler’s grant, and a Nubian house rises by bought land',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'1204', code:'RISEAFR-1204-farmer-axum-m-Gabra' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      let s = RA.head(1, { sex:'f' }), p = s.player, me = s.chars[p.charId];
      out.start = [me.culture, RA.path(), RA.words()];
      out.noOxen = RA.refusal('oxen');
      FB.riseHerds.add(s, 'cattle', 8);
      out.oxen = RA.claim('oxen');
      RA.work('monk', 8);
      RA.favor('lord', 70);
      Object.assign(p, { gold:2000, prestige:300 });
      const ruler = s.realms[FB.station.rulerRealm(s)], court = ruler.religion;
      function open() {
        return FB.risePaths.routes(s).routes.filter(function (row) { return row.id === 'tribute_grant'; })[0].open;
      }
      ruler.religion = 'sunni';
      out.muslim = [open(), FB.risePaths.step(s) !== null];
      ruler.religion = court;
      out.christian = open();
      out.grant = RA.claim('tribute_grant');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      RA.plots(1);
      out.heir = RA.pass(RA.heir(5));

      RA.again();
      s = RA.head(1, { culture:'nubian' });
      p = s.player;
      out.nubian = RA.path();
      RA.plots(2);
      out.bought = RA.claim('bought_land');
      Object.assign(p, { gold:2000, prestige:300 });
      RA.plots(5);
      out.landholder = RA.claim('landholder');
      out.lord = FB.titleWordFor(s, p.tier);
      return out;
    });
    expect(result.start).toEqual(['abyssinian', 'ethiopian_grants',
      ['Royal Dependent', 'Free Farmer', 'Notable', 'Lady']]);
    expect(result.noOxen[0]).toBe(false);
    expect(result.noOxen[1]).toContain('Cattle');
    expect(result.oxen).toEqual([true, '', 'oxen', true, 2]);
    expect(result.muslim).toEqual([false, true]);
    expect(result.christian).toBe(true);
    expect(result.grant).toEqual([true, '', 'tribute_grant', true, 3]);
    expect(result.top).toEqual(['notable', 'Lady']);
    expect(result.heir).toEqual([true, 3, 'Lord', true, true]);
    expect(result.nubian).toBe('nubian_deeds');
    expect(result.bought).toEqual([true, '', 'bought_land', true, 2]);
    expect(result.landholder).toEqual([true, '', 'landholder', true, 3]);
    expect(result.lord).toBe('Lord');
  });

test('each African household sees four to eight events of its own time and people',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEAFR-867-farmer-dongola-m-Zakarias' });
    await installTools(page);
    const result = await page.evaluate(function (ids) {
      const s = RA.head(1), me = s.chars[s.player.charId];
      const events = ids.map(function (id) { return FB.eventById(id); });
      function seen(year, culture, religion) {
        s.date.year = year;
        Object.assign(me, { born:year - 30, culture:culture, religion:religion });
        return events.filter(function (ev) {
          // Only who and when; rank, work, money and chance are each household's own.
          const who = {};
          ['cultureLineage', 'religionGroups', 'yearMin', 'yearMax'].forEach(function (key) {
            if (ev.trigger[key] !== undefined) who[key] = ev.trigger[key];
          });
          return FB.eventPeriodEnabled(s, ev) && FB.checkTrigger(s, who, {});
        }).map(function (ev) { return ev.id.replace('rise_afr_', ''); });
      }
      return {
        packs:events.filter(function (ev) { return ev.pack !== 'rise_africa'; }).length,
        battles:['rise_afr_hill_raid', 'rise_afr_archers', 'rise_afr_highland_march'].map(function (id) {
          return [FB.eventById(id).wartime, FB.eventById(id).options[0].chance];
        }),
        brave:FB.eventById('rise_afr_stand_firm').options[0].success.effects.setFlag,
        berberEarly:seen(600, 'moorish', 'berber_traditional'),
        berberLate:seen(867, 'berber', 'sunni'),
        copticEarly:seen(867, 'coptic', 'eastern'),
        copticLate:seen(1204, 'coptic', 'eastern'),
        nubianEarly:seen(867, 'nubian', 'eastern'),
        nubianLate:seen(1204, 'nubian', 'eastern'),
        ethiopianEarly:seen(867, 'abyssinian', 'eastern'),
        ethiopianLate:seen(1204, 'abyssinian', 'eastern'),
        neighbors:[seen(867, 'coptic', 'sunni'), seen(600, 'coptic', 'miaphysite'), seen(867, 'arabic', 'sunni'),
          seen(867, 'frankish', 'catholic')]
      };
    }, EVENTS);
    const berber = ['stand_firm', 'summer_pasture', 'assembly', 'hill_raid', 'loom'];
    const coptic = ['flood', 'church_roof', 'monks_bread'];
    const nubian = ['stand_firm', 'waterwheel', 'sisters_son', 'archers', 'bishop'];
    const ethiopian = ['stand_firm', 'one_ox', 'feast_table', 'highland_march'];
    expect(result.packs).toBe(0);
    expect(result.battles).toEqual([[true, 'battle'], [true, 'battle'], [true, 'battle']]);
    expect(result.brave).toBe('brave_for_master');
    expect(result.berberEarly).toEqual(berber.concat(['coast_gifts']));
    expect(result.berberLate).toEqual(berber.concat(['desert_road']));
    expect(result.copticEarly).toEqual(coptic.concat(['pledged_cloak', 'village_list']));
    expect(result.copticLate).toEqual(coptic.concat(['officers_accounts']));
    expect(result.nubianEarly).toEqual(nubian.concat(['northern_traders']));
    expect(result.nubianLate).toEqual(nubian.concat(['land_witness']));
    expect(result.ethiopianEarly).toEqual(ethiopian.concat(['coast_caravan']));
    expect(result.ethiopianLate).toEqual(ethiopian.concat(['church_grant', 'family_land']));
    expect(result.neighbors).toEqual([[], [], [], []]);
  });

test('the new rank names stay out of the saved records of an ordinary 867 campaign elsewhere',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (paths) {
      FB.game.setPaused(true);
      FB.game.auto.all = true;
      FB.game.auto.style = 'first';
      FB.ui.closeModal();
      const s = FB.state;
      FB.game.passDay();
      const text = JSON.stringify(s);
      return paths.filter(function (id) { return text.indexOf('risePaths.' + id) >= 0; });
    }, PATHS);
    expect(result).toEqual([]);
  });
