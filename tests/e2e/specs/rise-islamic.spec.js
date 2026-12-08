'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_islamic.js', 'data/events_rise_islamic.js', 'data/lexicons.js', 'data/rise_steppe.js',
  'data/eras.js', 'data/government_ladders.js', 'data/government_rollout.js', 'data/economy.js', 'data/cultures.js',
  'data/starts.js', 'data/bookmark_711.js', 'data/bookmark_711_identities.js', 'data/bookmark_1204.js',
  'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_followers.js', 'js/rise_herds.js', 'js/progression.js',
  'js/station.js', 'js/lexicon.js', 'js/actions.js', 'js/events.js', 'js/main.js', 'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const TURKIC = ['merchant', 'craftsman', 'clerk', 'physician', 'scholar', 'student', 'mosque'].map(function (id) {
  return 'islamic_turkic_' + id;
});
const PATHS = ['islamic_kin', 'islamic_clients', 'islamic_city', 'islamic_schools'].concat(TURKIC,
  ['arab_kindred', 'islamic_communities']);
const EVENTS = ['tent_fire', 'well', 'guest', 'night_raid', 'own_day', 'raiders', 'caravan', 'study_circle',
  'patron_table', 'market_inspector', 'endowment', 'tax_pledge', 'iqta_holder', 'woman_teacher', 'physicians_book',
  'ledger', 'trade_letter', 'community_case'].map(function (id) { return 'rise_isl_' + id; });

/* Page helpers. RI.head stages an adult head of one rank; the other helpers
   stage one fact a route asks for. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const RI = window.RI = {};
    RI.head = function (tier, change) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      Object.assign(me, { born:s.date.year - 40, station:tier }, change || {});
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:2000, prestige:300, piety:200, travel:null, cooldowns:{} });
      if (tier) delete me.unfree;
      return s;
    };
    RI.work = function (profession, years) {
      const s = FB.state, me = s.chars[s.player.charId], career = FB.careerOf(s, me);
      career.profession = profession;
      career.experience = years;
      s.player.profession = profession;
    };
    RI.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    RI.ventures = function (types) {
      const p = FB.state.player;
      p.enterprises = types.map(function (type, i) {
        return { uid:i + 1, type:type, provinceId:p.provinceId, settlement:0, level:0, workers:[] };
      });
    };
    RI.favor = function (role, value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, role, true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_islamic');
    };
    RI.followers = function (count, loyalty) {
      delete FB.state.player.riseFollowers;
      FB.riseFollowers.apply(FB.state, { count:count, loyalty:loyalty - FBDATA.balance.followerStart });
    };
    RI.quote = function (route) {
      return FB.rankElevationStatus(FB.state, null, { route:'standing', riseRoute:route });
    };
    RI.claim = function (route) {
      const status = RI.quote(route);
      return [status.ready, status.reason, status.riseRoute,
        FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true }),
        FB.state.player.tier];
    };
    RI.words = function () {
      return [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(FB.state, rank); });
    };
    RI.path = function () { return FB.risePaths.idFor(FB.state, FB.state.chars[FB.state.player.charId]); };
    RI.heir = function (skill) {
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
    RI.pass = function (heir) {
      const s = FB.state, p = s.player, plots = p.landPlots.length;
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      return [FB.game.succeedTo(heir.id) && p.charId === heir.id, p.tier, FB.titleWordFor(s, p.tier),
        plots === p.landPlots.length, p.gold > 0];
    };
  });
}

test('the Islamic world paths follow culture, religion, work and year, and no rank name claims holy descent',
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
      const table = FBDATA.risePaths, mine = {}, words = [];
      paths.forEach(function (key) {
        mine[key] = table[key];
        words.push(table[key].rank.m, table[key].rank.f);
      });
      words.push(FBDATA.lexicons.faiths.muslim.rank.m, FBDATA.lexicons.faiths.muslim.rank.f);
      return {
        chosen:[
          id(600, 'arabic', 'miaphysite'), id(640, 'arabic', 'sunni'), id(749, 'arabic', 'sunni'), id(711, 'persian', 'sunni'),
          id(711, 'chorasmian', 'sunni'), id(750, 'arabic', 'sunni'), id(867, 'andalusi', 'sunni'), id(867, 'persian', 'shia'),
          id(945, 'arabic', 'sunni'), id(946, 'arabic', 'sunni'), id(1204, 'arabic', 'ashari'), id(1400, 'andalusi', 'sunni'),
          id(867, 'coptic', 'sunni'), id(1204, 'greek', 'sunni')
        ],
        turkic:['merchant', 'craftsman', 'administration', 'physician', 'scholar', 'monk', 'priest', 'farmer', 'soldier', null]
          .map(function (career) { return id(1096, 'turkic', 'sunni', career); }),
        others:[id(867, 'arabic', 'eastern'), id(867, 'andalusi', 'rabbanite'), id(1204, 'syriac', 'eastern'),
          id(642, 'arabic', 'miaphysite')],
        neighbors:[
          id(867, 'berber', 'sunni'), id(867, 'persian', 'zoroastrian'), id(867, 'coptic', 'eastern'),
          id(867, 'greek', 'orthodox'), id(867, 'iberian', 'catholic'), id(1096, 'turkic', 'tengri', 'merchant'),
          id(867, 'frankish', 'sunni'), id(867, 'norse', 'sunni'), id(600, 'syriac', 'miaphysite')
        ].filter(function (found) { return paths.indexOf(found) >= 0; }),
        thin:paths.filter(function (key) {
          return [1, 2].some(function (rank) {
            const routes = Object.keys(table[key].steps[rank].routes).map(function (name) {
              return table[key].steps[rank].routes[name];
            });
            return routes.length < 2 || !routes.some(womens);
          });
        }),
        holy:words.filter(function (list) { return /sayyid|sharif|syed|seyyed|\bmir\b|imam/i.test(list.join(' ')); }),
        ladder:FBDATA.lexicons.faiths.muslim.rank,
        faults:FB.risePaths.catalogFaults(FBDATA, mine),
        kindredGrant:[!!table.islamic_kin.steps[2].routes.land_grant, !!table.arab_kindred.steps[2].routes.land_grant],
        review:FBDATA.techImpactReviews.features.rise_islamic.mode
      };
    }, PATHS);
    expect(result.chosen).toEqual([
      'arab_kindred', 'islamic_kin', 'islamic_kin', 'islamic_clients', 'islamic_clients', 'islamic_city', 'islamic_city',
      'islamic_city', 'islamic_city', 'islamic_schools', 'islamic_schools', 'islamic_schools', 'islamic_city', 'islamic_schools'
    ]);
    expect(result.turkic).toEqual(TURKIC.concat(['steppe_turkic_grant', 'steppe_turkic_grant', 'steppe_turkic_grant']));
    expect(result.others).toEqual(['islamic_communities', 'islamic_communities', 'islamic_communities', 'islamic_communities']);
    expect(result.neighbors).toEqual([]);
    expect(result.thin).toEqual([]);
    expect(result.holy).toEqual([]);
    expect(result.ladder).toEqual({
      m:['Fellah', 'Freeman', 'Notable', 'Sheikh', 'Emir', 'Grand Emir', 'Sultan', 'Great Sultan'],
      f:['Fellaha', 'Freewoman', 'Notable', 'Sheikha', 'Emira', 'Grand Emira', 'Sultana', 'Great Sultana']
    });
    expect(result.faults).toEqual([]);
    expect(result.kindredGrant).toEqual([true, false]);
    expect(result.review).toBe('none');
  });

test('in 711 a captive goes free as a client and rises by learning, and an Arab house needs followers',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'711', code:'RISEISL-711-serf-kufa-m-Salim' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const out = {};
      let s = FB.state, p = s.player, me = s.chars[p.charId];
      out.start = [p.tier, me.culture, RI.path()];
      const original = FB.save.serialize();

      // A Persian captive who became a Muslim in Kufa.
      me.culture = 'persian';
      me.born = s.date.year - 24;
      out.path = RI.path();
      out.names = RI.words();
      out.ways = FB.risePaths.climb(s).routes.map(function (row) { return [row.id, row.name]; });
      RI.favor('lord', 60);
      p.gold = 5000;
      const offer = FB.riseFreedom.status(s, 'freed_client');
      out.offer = [offer.ready, offer.reason];
      out.freed = [!!FB.riseFreedom.ask(s, 'freed_client', { quote:offer.quote }), p.tier, !!p.patronTie];
      RI.head(1);
      RI.work('monk', 4);
      me.skills.lea = 6;
      const young = RI.quote('learning');
      out.young = [young.ready, young.reason];
      me.skills.lea = 14;
      out.learning = RI.claim('learning');
      RI.work('monk', 12);
      Object.assign(p, { prestige:300, piety:200 });
      out.teacher = RI.claim('teacher');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      out.clientHeir = RI.pass(RI.heir(5));

      // An Arab woman of the same town leads a caravan house.
      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = RI.head(1, { sex:'f' });
      p = s.player;
      me = s.chars[p.charId];
      RI.plots(1);
      out.kin = [RI.path(), RI.words()];
      RI.work('merchant', 8);
      out.caravan = RI.claim('caravan');
      const alone = RI.quote('caravan_leader');
      out.alone = [alone.ready, alone.reason];
      RI.followers(8, 80);
      Object.assign(p, { gold:2000, prestige:300 });
      const man = RI.quote('kin_head');
      out.man = [man.ready, man.reason];
      out.leader = RI.claim('caravan_leader');
      out.rank = FB.titleWordFor(s, p.tier);
      const able = RI.heir(18);
      out.able = FB.heirOutlook(s, able);
      RI.followers(5, 30);
      out.weak = FB.heirOutlook(s, able);
      out.kinHeir = RI.pass(able);
      return out;
    });
    expect(result.start).toEqual([0, 'arabic', 'islamic_kin']);
    expect(result.path).toBe('islamic_clients');
    expect(result.names).toEqual(['Bound Worker', 'Client', 'Trusted Client', 'Sheikh']);
    expect(result.ways).toEqual(expect.arrayContaining([['freed_client', 'Go free as a client'],
      ['freedom_contract', 'Buy freedom by written contract'], ['masters_will', 'Be freed when your owner dies']]));
    expect(result.offer).toEqual([true, '']);
    expect(result.freed).toEqual([true, 1, true]);
    expect(result.young[0]).toBe(false);
    expect(result.young[1]).toContain('8');
    expect(result.learning).toEqual([true, '', 'learning', true, 2]);
    expect(result.teacher).toEqual([true, '', 'teacher', true, 3]);
    expect(result.top).toEqual(['notable', 'Sheikh']);
    expect(result.clientHeir).toEqual([true, 3, 'Sheikh', true, true]);
    expect(result.kin).toEqual(['islamic_kin', ['Bound Worker', 'Free Kinswoman', 'Kin Notable', 'Sheikha']]);
    expect(result.caravan).toEqual([true, '', 'caravan', true, 2]);
    expect(result.alone[0]).toBe(false);
    expect(result.alone[1]).toContain('ollowers');
    expect(result.man[0]).toBe(false);
    expect(result.man[1]).toContain('A man as head of the household');
    expect(result.leader).toEqual([true, '', 'caravan_leader', true, 3]);
    expect(result.rank).toBe('Sheikha');
    expect(result.able).toEqual({ from:3, tier:3, why:'followers_stay' });
    expect(result.weak).toEqual({ from:3, tier:2, why:'followers_leave' });
    expect(result.kinHeir).toEqual([true, 2, 'Kin Notable', true, true]);
  });

test('in 867 a Baghdad merchant reaches the top, and a woman does it by an endowment',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEISL-867-apprentice-baghdad-m-Yusuf' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = RI.head(1), p = s.player, me = s.chars[p.charId];
      out.path = [RI.path(), FB.station.context(p, s).formId, RI.words()];
      RI.work('merchant', 4);
      RI.ventures([]);
      const bare = RI.quote('market');
      out.bare = [bare.ready, bare.reason];
      RI.ventures(['market_stall_business']);
      out.market = RI.claim('market');
      RI.work('merchant', 10);
      RI.ventures(['market_stall_business', 'trade_house_business']);
      Object.assign(p, { gold:2000, prestige:300 });
      out.house = RI.claim('merchant_house');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      RI.plots(2);
      out.heir = RI.pass(RI.heir(5));

      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = RI.head(1, { sex:'f' });
      p = s.player;
      me = s.chars[p.charId];
      RI.plots(3);
      out.land = RI.claim('land');
      Object.assign(p, { gold:2000, prestige:300, piety:200 });
      const ungiven = RI.quote('endowment');
      out.ungiven = [ungiven.ready, !!ungiven.reason];
      me.religiousRanks = Object.assign({}, me.religiousRanks, { muslim_lay:3 });
      out.endowment = RI.claim('endowment');
      out.lady = FB.titleWordFor(s, p.tier);
      return out;
    });
    expect(result.path).toEqual(['islamic_city', 'administrative_monarchy',
      ['Bound Worker', 'Free Householder', 'Notable', 'Sheikh']]);
    expect(result.bare[0]).toBe(false);
    expect(result.bare[1]).toContain('1');
    expect(result.market).toEqual([true, '', 'market', true, 2]);
    expect(result.house).toEqual([true, '', 'merchant_house', true, 3]);
    expect(result.top).toEqual(['notable', 'Sheikh']);
    expect(result.heir).toEqual([true, 3, 'Sheikh', true, true]);
    expect(result.land).toEqual([true, '', 'land', true, 2]);
    expect(result.ungiven).toEqual([false, true]);
    expect(result.endowment).toEqual([true, '', 'endowment', true, 3]);
    expect(result.lady).toBe('Sheikha');
  });

test('in 1204 a Damascus scholar reaches the top, an iqta needs a Muslim ruler, and other communities rise by medicine',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'1204', code:'RISEISL-1204-monk-damascus-m-Ibrahim' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = RI.head(1), p = s.player, me = s.chars[p.charId];
      const ruler = s.realms[FB.station.rulerRealm(s)], court = ruler.religion;
      out.path = [RI.path(), FB.station.context(p, s).formId];
      RI.work('scholar', 4);
      me.skills.lea = 15;
      out.school = RI.claim('school');
      RI.favor('lord', 20);
      const unknown = RI.quote('judge');
      out.unknown = [unknown.ready, unknown.reason];
      function open(route) {
        return FB.risePaths.routes(s).routes.filter(function (row) { return row.id === route; })[0].open;
      }
      out.grants = [open('iqta'), open('land_grant')];
      ruler.religion = 'catholic';
      out.latin = [open('iqta'), open('land_grant'), open('teacher')];
      ruler.religion = court;
      RI.work('scholar', 12);
      Object.assign(p, { gold:2000, prestige:300, piety:200 });
      out.teacher = RI.claim('teacher');
      // A lord without land may still seek a county here.
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier), FB.station.next(p, s)];

      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = RI.head(1, { sex:'f', religion:'rabbanite' });
      p = s.player;
      me = s.chars[p.charId];
      out.other = [RI.path(), RI.words()];
      RI.work('physician', 12);
      me.skills.lea = 15;
      out.learning = RI.claim('learning');
      Object.assign(p, { gold:2000, prestige:300 });
      out.physician = RI.claim('physician');

      // A mod may put its own path in front of these.
      const candidate = { name:'Harbor towns', risePaths:{ harbor_town:{ priority:6,
        selector:{ cultures:['arabic'], faiths:['muslim'], yearMin:946 },
        rank:{ m:['Bound Porter', 'Porter', 'Ship Owner', 'Harbor Master'],
          f:['Bound Porter', 'Porter', 'Ship Owner', 'Harbor Master'] } } } };
      out.mod = FB.mods.validate(JSON.parse(JSON.stringify(candidate)));
      return out;
    });
    expect(result.path).toEqual(['islamic_schools', 'territorial']);
    expect(result.school).toEqual([true, '', 'school', true, 2]);
    expect(result.unknown[0]).toBe(false);
    expect(result.unknown[1]).toContain('Standing with your lord');
    expect(result.grants).toEqual([true, true]);
    expect(result.latin).toEqual([false, false, true]);
    expect(result.teacher).toEqual([true, '', 'teacher', true, 3]);
    expect(result.top).toEqual(['notable', 'Sheikh', 4]);
    expect(result.other).toEqual(['islamic_communities', ['Bound Worker', 'Free Householder', 'Notable', 'Community Elder']]);
    expect(result.learning).toEqual([true, '', 'learning', true, 2]);
    expect(result.physician).toEqual([true, '', 'physician', true, 3]);
    expect(result.mod).toEqual([]);  });

test('each Islamic world household sees four to eight events of its own time and people',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEISL-867-farmer-baghdad-m-Hasan' });
    await installTools(page);
    const result = await page.evaluate(function (ids) {
      const s = RI.head(1), me = s.chars[s.player.charId];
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
        }).map(function (ev) { return ev.id.replace('rise_isl_', ''); });
      }
      return {
        packs:events.filter(function (ev) { return ev.pack !== 'rise_islamic'; }).length,
        battles:['rise_isl_raiders', 'rise_isl_night_raid'].map(function (id) {
          return [FB.eventById(id).wartime, FB.eventById(id).options[0].chance];
        }),
        before:seen(600, 'arabic', 'miaphysite'),
        kin:seen(711, 'arabic', 'sunni'),
        client:seen(711, 'persian', 'sunni'),
        city:seen(867, 'andalusi', 'sunni'),
        late:seen(1204, 'arabic', 'sunni'),
        turkic:seen(1204, 'turkic', 'sunni'),
        others:seen(867, 'arabic', 'eastern'),
        neighbors:[seen(867, 'greek', 'orthodox'), seen(867, 'persian', 'zoroastrian'), seen(600, 'syriac', 'miaphysite'),
          seen(867, 'frankish', 'catholic')]
      };
    }, EVENTS);
    const muslim = ['own_day', 'raiders', 'caravan', 'study_circle'];
    expect(result.packs).toBe(0);
    expect(result.battles).toEqual([[true, 'battle'], [true, 'battle']]);
    expect(result.before).toEqual(['tent_fire', 'well', 'guest', 'night_raid']);
    expect(result.kin).toEqual(['well', 'guest', 'night_raid'].concat(muslim, ['patron_table']));
    expect(result.client).toEqual(muslim.concat(['patron_table']));
    expect(result.city).toEqual(muslim.concat(['market_inspector', 'endowment', 'tax_pledge']));
    expect(result.late).toEqual(muslim.concat(['market_inspector', 'endowment', 'iqta_holder', 'woman_teacher']));
    expect(result.turkic).toEqual(['study_circle', 'market_inspector', 'endowment', 'woman_teacher']);
    expect(result.others).toEqual(['physicians_book', 'ledger', 'trade_letter', 'community_case']);
    expect(result.neighbors).toEqual([[], [], [], []]);
  });

test('bound households can earn the brave act their path offers',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEISL-867-farmer-baghdad-m-Hasan' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const ev = FB.eventById('rise_isl_camel_thieves'), who = Object.assign({}, ev.trigger);
      // Chance and the presence of a lord are each household's own.
      delete who.chance;
      delete who.hasRole;
      function seen(year, culture, religion) {
        FB.state.date.year = year;
        return FB.checkTrigger(RI.head(0, { culture:culture, religion:religion, unfree:true }), who, {});
      }
      return {
        pack:ev.pack, flag:ev.options[0].success.effects.setFlag,
        offered:[seen(711, 'arabic', 'sunni'), seen(711, 'persian', 'sunni'), seen(600, 'arabic', 'miaphysite')],
        others:[seen(867, 'arabic', 'sunni'), seen(600, 'syriac', 'miaphysite'), seen(711, 'frankish', 'catholic')]
      };
    });
    expect(result).toEqual({ pack:'rise_islamic', flag:'brave_for_master',
      offered:[true, true, true], others:[false, false, false] });
  });
