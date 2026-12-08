'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_persia_caucasus.js', 'data/events_rise_persia_caucasus.js', 'data/rise_islamic.js',
  'data/lexicons.js', 'data/eras.js', 'data/government_ladders.js', 'data/government_rollout.js',
  'data/aristocratic_courts.js', 'data/economy.js', 'data/cultures.js', 'data/starts.js', 'data/starts_568.js',
  'data/bookmark_568_scaffold_a.js', 'data/bookmark_711.js', 'data/bookmarks.js',
  'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_herds.js', 'js/progression.js', 'js/station.js',
  'js/lexicon.js', 'js/actions.js', 'js/events.js', 'js/main.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const PATHS = ['persian_sasanian', 'persian_conquered', 'persian_later', 'persian_dehqan_muslim', 'armenian_houses',
  'georgian_houses'];
const EVENTS = ['owners_water', 'underground_channel', 'new_year', 'scribes_hand', 'land_survey', 'horse_review',
  'tax_roll', 'cousin_converts', 'old_books', 'summer_pasture', 'young_horse', 'lords_table', 'church_stone',
  'gospel_copy', 'pass_raiders'].map(function (id) { return 'rise_pc_' + id; });

/* Page helpers. PC.head stages an adult head of one rank; the other helpers
   stage one fact a route asks for. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const PC = window.PC = {};
    PC.head = function (tier, change) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      Object.assign(me, { born:s.date.year - 40, station:tier }, change || {});
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:2000, prestige:300, piety:200, travel:null, cooldowns:{} });
      if (tier) delete me.unfree;
      return s;
    };
    PC.rich = function () { Object.assign(FB.state.player, { gold:2000, prestige:300, piety:200 }); };
    PC.work = function (profession, years) {
      const s = FB.state, me = s.chars[s.player.charId], career = FB.careerOf(s, me);
      career.profession = profession;
      career.experience = years;
      s.player.profession = profession;
    };
    PC.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    PC.horses = function (count) { FB.state.player.riseHerds = { stock:{ horses:count }, young:{} }; };
    // The favor of the local lord, as a person.
    PC.lord = function (value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, 'lord', true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_persia');
    };
    // The favor of the ruler of the home county.
    PC.ruler = function (value) {
      const s = FB.state, p = s.player;
      const who = { kind:'realm', id:p.liege || s.holder[p.provinceId] || s.owner[p.provinceId] };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_persia');
    };
    // Room for one more settlement in the household's county.
    PC.room = function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.rememberSettlementSites(s, pid);
      s.dev[pid] = 9;
    };
    PC.quote = function (route) {
      return FB.rankElevationStatus(FB.state, null, { route:'standing', riseRoute:route });
    };
    PC.refusal = function (route) {
      const status = PC.quote(route);
      return [status.ready, status.reason];
    };
    PC.claim = function (route) {
      const status = PC.quote(route);
      return [status.ready, status.reason,
        FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true }),
        FB.state.player.tier];
    };
    PC.words = function () {
      return [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(FB.state, rank); });
    };
    PC.path = function () { return FB.risePaths.idFor(FB.state, FB.state.chars[FB.state.player.charId]); };
    PC.routes = function () {
      return FB.risePaths.climb(FB.state).routes.map(function (row) { return row.id; });
    };
    PC.lordship = function () {
      return [FB.directSettlements(FB.state).length, FB.risePaths.landless(FB.state),
        FB.titleWordFor(FB.state, FB.state.player.tier)];
    };
    PC.pass = function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      const heir = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 25, culture:me.culture,
        religion:me.religion, fatherId:me.sex === 'm' ? me.id : null, motherId:me.sex === 'f' ? me.id : null,
        dyn:me.dyn, traitsN:0, traits:[], station:1 });
      heir.health = 8;
      me.childrenIds.push(heir.id);
      FB.touchFamily();
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      return [FB.game.succeedTo(heir.id) && p.charId === heir.id, p.tier, FB.titleWordFor(s, p.tier)];
    };
    PC.restore = function (text) {
      FB.save.restore(JSON.parse(text));
      FB.game.setPaused(true);
    };
  });
}

test('Persian, Armenian and Georgian households get their own paths and their neighbors do not',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (paths) {
      function id(year, culture, religion, career) {
        return FB.risePaths.idFor({ start:{ era:'early_medieval' }, date:{ year:year } },
          { culture:culture, religion:religion, career:career ? { profession:career } : null });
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
      // A mod may put its own path in front of these.
      const candidate = { name:'Hill lords', risePaths:{ hill_lords:{ priority:7,
        selector:{ cultures:['armenian'], yearMin:1000 },
        rank:{ m:['Bound Shepherd', 'Shepherd', 'Rider', 'Hill Lord'],
          f:['Bound Shepherd', 'Shepherd', 'Holder', 'Hill Lady'] },
        steps:{ 1:{ routes:{ flock:{ requires:{ herds:{ count:30, kind:'sheep' } },
          cost:{ gold:10, prestige:10, piety:0 } } } } },
        herds:{ kinds:['sheep'], cap:80, landPlots:true } } } };
      const before = JSON.stringify(FBDATA);
      return {
        chosen:[
          id(568, 'persian', 'zoroastrian'), id(568, 'persian', 'zoroastrian_sasanian_476'),
          id(650, 'persian', 'east_syriac'), id(651, 'persian', 'zoroastrian'), id(1099, 'persian', 'rabbanite'),
          id(711, 'chorasmian', 'zoroastrian'), id(1100, 'persian', 'zoroastrian'),
          id(711, 'persian', 'sunni', 'administration'), id(867, 'persian', 'shia', 'administration'),
          id(600, 'armenian', 'eastern'), id(1066, 'armenian', 'orthodox'), id(1400, 'armenian', 'eastern'),
          id(1066, 'georgian', 'orthodox')
        ],
        neighbors:[
          id(640, 'persian', 'sunni'), id(711, 'persian', 'sunni', 'merchant'),
          id(1100, 'persian', 'sunni', 'administration'), id(867, 'armenian', 'sunni'),
          id(867, 'syriac', 'east_syriac'), id(867, 'greek', 'orthodox'), id(867, 'arabic', 'sunni', 'administration')
        ],
        thin:paths.filter(function (key) {
          return [1, 2].some(function (rank) {
            const routes = Object.keys(table[key].steps[rank].routes).map(function (name) {
              return table[key].steps[rank].routes[name];
            });
            return routes.length < 2 || !routes.some(womens);
          });
        }),
        faults:FB.risePaths.catalogFaults(FBDATA, mine),
        review:FBDATA.techImpactReviews.features.rise_persia_caucasus.mode,
        mod:FB.mods.validate(JSON.parse(JSON.stringify(candidate))),
        pure:before === JSON.stringify(FBDATA)
      };
    }, PATHS);
    expect(result.chosen).toEqual([
      'persian_sasanian', 'persian_sasanian', 'persian_sasanian', 'persian_conquered', 'persian_conquered',
      'persian_conquered', 'persian_later', 'persian_dehqan_muslim', 'persian_dehqan_muslim',
      'armenian_houses', 'armenian_houses', 'armenian_houses', 'georgian_houses'
    ]);
    expect(result.neighbors).toEqual([
      'islamic_clients', 'islamic_clients', 'islamic_schools', 'islamic_city', 'islamic_communities', 'byzantine',
      'islamic_city'
    ]);
    expect(result.thin).toEqual([]);
    expect(result.faults).toEqual([]);
    expect(result.review).toBe('none');
    expect(result.mod).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('in 568 a Persian becomes a dehqan by cavalry service or a patron, and a lord by the king’s favor',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'568', code:'RISEPC-568-farmer_568-rayy-m-Bahram' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = FB.state, p = s.player, me = s.chars[p.charId];
      out.start = [me.culture, FB.faithIsA(me.religion, 'zoroastrian', s), FB.station.context(p, s).formId];
      s = PC.head(1);
      p = s.player;
      out.path = [PC.path(), PC.words(), PC.routes()];
      PC.work('soldier', 4);
      p.riseBattles = { charId:p.charId, won:1 };
      out.unmounted = PC.refusal('cavalry');
      PC.horses(2);
      out.cavalry = PC.claim('cavalry');
      PC.rich();
      PC.room();
      PC.ruler(20);
      out.unfavored = PC.refusal('royal_favor');
      PC.ruler(70);
      out.favor = PC.claim('royal_favor');
      out.lord = PC.lordship();
      out.heir = PC.pass();

      PC.restore(original);
      s = PC.head(1, { sex:'f' });
      p = s.player;
      PC.plots(2);
      PC.work('scholar', 6);
      out.school = PC.refusal('scribes_school');
      PC.lord(50);
      out.patron = PC.claim('patron');
      out.lady = PC.words();
      PC.rich();
      PC.room();
      PC.ruler(70);
      out.herFavor = PC.claim('royal_favor');
      out.herLordship = PC.lordship();
      return out;
    });
    expect(result.start).toEqual(['persian', true, 'aristocratic_monarchy']);
    expect(result.path).toEqual(['persian_sasanian', ['Bound Worker', 'Free Commoner', 'Dehqan', 'Azad'],
      ['patron', 'scribes_school', 'temple', 'cavalry', 'estate']]);
    expect(result.unmounted[0]).toBe(false);
    expect(result.unmounted[1]).toContain('Horses');
    expect(result.cavalry).toEqual([true, '', true, 2]);
    expect(result.unfavored[0]).toBe(false);
    expect(result.unfavored[1]).toContain('Standing');
    expect(result.favor).toEqual([true, '', true, 3]);
    expect(result.lord).toEqual([1, null, 'Azad']);
    expect(result.heir).toEqual([true, 3, 'Azad']);
    expect(result.school[0]).toBe(false);
    expect(result.school[1]).toContain('A man as head of the household');
    expect(result.patron).toEqual([true, '', true, 2]);
    expect(result.lady).toEqual(['Bound Worker', 'Free Commoner', 'Dehqan Lady', 'Noble Lady']);
    expect(result.herFavor).toEqual([true, '', true, 3]);
    expect(result.herLordship).toEqual([1, null, 'Noble Lady']);
  });

test('in 711 a Persian under Muslim rule keeps a dehqan’s place through the taxes, converted or not',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'711', code:'RISEPC-711-farmer-rayy-m-Farrukh' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      let s = PC.head(1, { culture:'persian', religion:'zoroastrian' }), p = s.player;
      const original = FB.save.serialize();
      // A local Zoroastrian lord under the caliph's governor.
      const chain = FB.liegeChain(s, FB.station.rulerRealm(s));
      const lord = s.realms[chain[0]], sovereign = s.realms[chain[chain.length - 1]];
      out.court = [FB.faithIsA(lord.religion, 'zoroastrian', s), FB.faithIsA(sovereign.religion, 'muslim', s)];
      out.path = [PC.path(), PC.words(), PC.routes()];
      // A Muslim lord keeps no Zoroastrian horsemen, and the taxes stay open.
      const local = lord.religion;
      lord.religion = sovereign.religion;
      out.closed = FB.risePaths.climb(s).routes.filter(function (row) { return row.closed; })
        .map(function (row) { return [row.id, row.checks[0].text]; });
      lord.religion = local;
      const roll = Object.assign({}, FB.eventById('rise_pc_tax_roll').trigger);
      delete roll.chance;
      out.roll = FB.checkTrigger(s, roll, {});
      PC.plots(2);
      PC.lord(40);
      out.village = PC.claim('village_taxes');
      PC.rich();
      PC.plots(4);
      PC.lord(20);
      out.unknown = PC.refusal('district_taxes');
      PC.lord(60);
      out.district = PC.claim('district_taxes');
      out.top = PC.lordship().concat(FB.station.next(p, s));
      out.heir = PC.pass();

      // The same house after it becomes Muslim.
      PC.restore(original);
      s = PC.head(2, { religion:'sunni' });
      PC.work('merchant', 5);
      out.trader = [PC.path(), FB.titleWordFor(s, 2)];
      PC.work('administration', 5);
      out.collector = [PC.path(), FB.titleWordFor(s, 2), PC.routes()];
      PC.plots(4);
      PC.lord(60);
      out.convertTaxes = PC.claim('district_taxes');
      out.convert = FB.titleWordFor(s, 3);

      PC.restore(original);
      s = PC.head(1, { sex:'f' });
      PC.plots(3);
      out.man = PC.refusal('village_taxes');
      out.estate = PC.claim('estate');
      PC.rich();
      PC.plots(5);
      out.greatEstate = PC.claim('great_estate');
      out.lady = PC.lordship();
      return out;
    });
    expect(result.court).toEqual([true, true]);
    expect(result.path).toEqual(['persian_conquered', ['Bound Worker', 'Free Commoner', 'Dehqan', 'Great Dehqan'],
      ['village_taxes', 'estate', 'scribe', 'community', 'market', 'prince_horseman']]);
    expect(result.closed.length).toBe(1);
    expect(result.closed[0][0]).toBe('prince_horseman');
    expect(result.closed[0][1]).toContain('Zoroastrian');
    expect(result.roll).toBe(true);
    expect(result.village).toEqual([true, '', true, 2]);
    expect(result.unknown[0]).toBe(false);
    expect(result.unknown[1]).toContain('Standing with your lord');
    expect(result.district).toEqual([true, '', true, 3]);
    expect(result.top).toEqual([0, 'notable', 'Great Dehqan', 4]);
    expect(result.heir).toEqual([true, 3, 'Great Dehqan']);
    expect(result.trader).toEqual(['islamic_clients', 'Trusted Client']);
    expect(result.collector.slice(0, 2)).toEqual(['persian_dehqan_muslim', 'Dehqan']);
    expect(result.collector[2]).toEqual(expect.arrayContaining(['district_taxes', 'great_estate', 'letters']));
    expect(result.collector[2]).not.toContain('merchant_house');
    expect(result.convertTaxes).toEqual([true, '', true, 3]);
    expect(result.convert).toBe('Great Dehqan');
    expect(result.man[0]).toBe(false);
    expect(result.man[1]).toContain('A man as head of the household');
    expect(result.estate).toEqual([true, '', true, 2]);
    expect(result.greatEstate).toEqual([true, '', true, 3]);
    expect(result.lady).toEqual([0, 'notable', 'Great Lady']);
  });

test('in 1066 a bound Armenian household rises through mounted service to a village of its own',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'1066', code:'RISEPC-1066-serf-ani-m-Vahan' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      let s = FB.state, p = s.player, me = s.chars[p.charId];
      me.culture = 'armenian';
      me.born = s.date.year - 30;
      s.eventQueue = [];
      p.travel = null;
      p.gold = 2000;
      const original = FB.save.serialize();
      out.start = [p.tier, PC.path(), PC.words(), PC.routes()];
      out.freed = [!!FB.resolveSerfFreedom(s, { route:'purchase' }, {}), p.tier];
      PC.rich();
      out.free = PC.routes();
      PC.work('soldier', 4);
      PC.lord(45);
      out.unmounted = PC.refusal('mounted_service');
      PC.horses(2);
      out.mounted = PC.claim('mounted_service');
      PC.rich();
      PC.work('soldier', 8);
      p.riseBattles = { charId:p.charId, won:3 };
      PC.horses(4);
      PC.lord(60);
      PC.room();
      out.cavalry = PC.claim('house_cavalry');
      out.lord = PC.lordship();
      out.heir = PC.pass();

      PC.restore(original);
      s = PC.head(1, { sex:'f' });
      PC.plots(3);
      out.estate = PC.claim('estate');
      PC.rich();
      PC.plots(5);
      PC.room();
      out.familyEstate = PC.claim('family_estate');
      out.lady = PC.lordship();

      PC.restore(original);
      s = PC.head(1, { culture:'georgian' });
      out.georgian = [PC.path(), PC.words(), PC.routes()];
      return out;
    });
    expect(result.start.slice(0, 3)).toEqual([0, 'armenian_houses',
      ['Bound Peasant', 'Free Villager', 'Azat', 'Village Lord']]);
    expect(result.start[3]).toEqual(expect.arrayContaining(['purchase', 'manumission']));
    expect(result.freed).toEqual([true, 1]);
    expect(result.free).toEqual(['mounted_service', 'church', 'scribe', 'estate']);
    expect(result.unmounted[0]).toBe(false);
    expect(result.unmounted[1]).toContain('Horses');
    expect(result.mounted).toEqual([true, '', true, 2]);
    expect(result.cavalry).toEqual([true, '', true, 3]);
    expect(result.lord).toEqual([1, null, 'Village Lord']);
    expect(result.heir).toEqual([true, 3, 'Village Lord']);
    expect(result.estate).toEqual([true, '', true, 2]);
    expect(result.familyEstate).toEqual([true, '', true, 3]);
    expect(result.lady).toEqual([1, null, 'Lady of the Village']);
    expect(result.georgian).toEqual(['georgian_houses', ['Bound Peasant', 'Free Villager', 'Aznauri', 'Village Lord'],
      ['mounted_service', 'church', 'scribe', 'estate']]);
  });

test('each Persian and Caucasian household sees four to eight events of its own time and people',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEPC-867-farmer-baghdad-m-Mihr' });
    await installTools(page);
    const result = await page.evaluate(function (ids) {
      const s = PC.head(1), me = s.chars[s.player.charId];
      const events = ids.map(function (id) { return FB.eventById(id); });
      function seen(year, culture, religion) {
        s.date.year = year;
        Object.assign(me, { born:year - 30, culture:culture, religion:religion });
        return events.filter(function (ev) {
          // Only who and when; rank, work, money and chance are each household's own.
          const who = {};
          ['cultureLineage', 'religionGroup', 'religionGroups', 'yearMin', 'yearMax'].forEach(function (key) {
            if (ev.trigger[key] !== undefined) who[key] = ev.trigger[key];
          });
          return FB.eventPeriodEnabled(s, ev) && FB.checkTrigger(s, who, {});
        }).map(function (ev) { return ev.id.replace('rise_pc_', ''); });
      }
      return {
        packs:events.filter(function (ev) { return ev.pack !== 'rise_persia_caucasus'; }).length,
        battle:[FB.eventById('rise_pc_pass_raiders').wartime, FB.eventById('rise_pc_pass_raiders').options[0].chance],
        sasanian:seen(600, 'persian', 'zoroastrian'),
        conquered:seen(867, 'persian', 'zoroastrian'),
        later:seen(1204, 'persian', 'zoroastrian'),
        muslim:seen(867, 'persian', 'sunni'),
        armenian:seen(1066, 'armenian', 'eastern'),
        georgian:seen(867, 'georgian', 'orthodox'),
        neighbors:[seen(867, 'greek', 'orthodox'), seen(867, 'arabic', 'sunni'), seen(600, 'syriac', 'miaphysite')]
      };
    }, EVENTS);
    const persian = ['owners_water', 'underground_channel', 'new_year'];
    const caucasian = ['summer_pasture', 'young_horse', 'lords_table', 'church_stone', 'gospel_copy', 'pass_raiders'];
    expect(result.packs).toBe(0);
    expect(result.battle).toEqual([true, 'battle']);
    expect(result.sasanian).toEqual(persian.concat(['scribes_hand', 'land_survey', 'horse_review']));
    expect(result.conquered).toEqual(persian.concat(['tax_roll', 'cousin_converts', 'old_books']));
    expect(result.later).toEqual(persian.concat(['cousin_converts', 'old_books']));
    expect(result.muslim).toEqual(['tax_roll']);
    expect(result.armenian).toEqual(caucasian);
    expect(result.georgian).toEqual(caucasian);
    expect(result.neighbors).toEqual([[], [], []]);
  });
