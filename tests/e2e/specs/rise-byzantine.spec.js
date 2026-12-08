'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_byzantine.js', 'data/events_rise_byzantine.js', 'data/eras.js', 'data/government_ladders.js',
  'data/political_institutions.js', 'data/government_rollout.js', 'data/economy.js', 'data/cultures.js',
  'data/starts.js', 'data/starts_568.js', 'data/technology.js', 'js/rise_paths.js', 'js/rise_freedom.js',
  'js/progression.js', 'js/station.js', 'js/actions.js', 'js/events.js', 'js/authority.js',
  'js/government_administration.js', 'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const PATHS = ['byzantine_late_roman', 'byzantine', 'byzantine_pronoia', 'byzantine_communities', 'byzantine_provincial'];
const GREEK_EVENTS = ['rise_byz_tax_day', 'rise_byz_looms', 'rise_byz_monastery', 'rise_byz_ford', 'rise_byz_muster',
  'rise_byz_grant', 'rise_byz_old_office', 'rise_byz_notary_test', 'rise_byz_first_claim'];
const PROVINCIAL_EVENTS = ['rise_byz_greek_receipt', 'rise_byz_great_house', 'rise_byz_valley_house',
  'rise_byz_cloth_order'];

/* Page helpers. BY.head stages an adult head of one rank; the other helpers
   stage one fact a route asks for. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const BY = window.BY = {};
    BY.head = function (tier, sex) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      me.born = s.date.year - 40;
      if (sex) me.sex = sex;
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:2000, prestige:300, piety:200, travel:null, cooldowns:{} });
      me.station = tier;
      if (tier) delete me.unfree;
      return s;
    };
    BY.work = function (profession, years) {
      const s = FB.state, me = s.chars[s.player.charId], career = FB.careerOf(s, me);
      career.profession = profession;
      career.experience = years;
      s.player.profession = profession;
    };
    BY.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    BY.ventures = function (types) {
      const p = FB.state.player;
      p.enterprises = types.map(function (type, i) {
        return { uid:i + 1, type:type, provinceId:p.provinceId, settlement:0, level:0, workers:[] };
      });
    };
    BY.favor = function (role, value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, role, true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_byzantine');
    };
    BY.quote = function (route) {
      return FB.rankElevationStatus(FB.state, null, { route:'standing', riseRoute:route });
    };
    BY.claim = function (route) {
      const status = BY.quote(route);
      return [status.ready, status.reason, status.riseRoute, status.cost,
        FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true }),
        FB.state.player.tier];
    };
    BY.offices = function (id) {
      return FB.political.offices(FB.state, { kind:'character', id:id }).filter(function (row) {
        return row.status === 'active';
      }).map(function (row) { return row.ref.officeId; });
    };
    // A child takes over at the head's death. Returns what passed on.
    BY.pass = function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      const heir = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 20, culture:me.culture,
        religion:me.religion, fatherId:me.sex === 'm' ? me.id : null, motherId:me.sex === 'f' ? me.id : null,
        dyn:me.dyn, traitsN:0, station:1 });
      heir.health = 8;
      me.childrenIds.push(heir.id);
      FB.touchFamily();
      const before = { gold:p.gold, plots:p.landPlots.length };
      const outlook = FB.heirOutlook(s, heir);
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      return { outlook:outlook, passed:FB.game.succeedTo(heir.id) && p.charId === heir.id,
        // The ordinary death dues take a tenth of the coin and the rest passes.
        tier:p.tier, lordship:FB.risePaths.landless(s), money:before.gold > 0 && p.gold === Math.round(before.gold * 0.9),
        plots:[before.plots, p.landPlots.length], offices:BY.offices(heir.id) };
    };
  });
}

test('the Byzantine paths follow culture, faith and year, and every step is open to a woman',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (paths) {
      function id(year, culture, religion) {
        return FB.risePaths.idFor({ start:{ era:'early_medieval' }, date:{ year:year } },
          { culture:culture, religion:religion });
      }
      // Soldiers and priests are men in this game, so such a route is closed to women.
      function womens(route) {
        const need = route.requires;
        return need.sex !== 'm' && (!need.roles || need.roles.some(function (role) {
          return role !== 'arms' && role !== 'clergy';
        }));
      }
      const table = FBDATA.risePaths, mine = {};
      paths.forEach(function (key) { mine[key] = table[key]; });
      const ford = FB.eventById('rise_byz_ford');
      return {
        chosen:[
          id(568, 'greek', 'chalcedonian'), id(699, 'greek', 'chalcedonian'), id(700, 'greek', 'orthodox'),
          id(867, 'greek', 'orthodox'), id(1099, 'greek', 'orthodox'), id(1100, 'greek', 'orthodox'),
          id(1204, 'greek', 'orthodox'), id(1400, 'greek', 'orthodox'), id(867, 'greek', 'rabbanite'),
          id(568, 'greek', 'samaritan'), id(568, 'coptic', 'miaphysite'), id(634, 'syriac', 'miaphysite')
        ],
        neighbors:[
          id(642, 'coptic', 'miaphysite'), id(867, 'syriac', 'miaphysite'), id(568, 'syriac', 'east_syriac'),
          id(867, 'greek', 'sunni'), id(867, 'armenian', 'orthodox'), id(867, 'frankish', 'catholic'),
          id(867, 'slavic', 'orthodox')
        ].filter(function (found) { return paths.indexOf(found) >= 0; }),
        thin:paths.filter(function (key) {
          return [1, 2].some(function (rank) {
            const routes = Object.keys(table[key].steps[rank].routes).map(function (name) {
              return table[key].steps[rank].routes[name];
            });
            return routes.length < 2 || !routes.some(womens);
          });
        }),
        heirs:paths.map(function (key) { return table[key].inheritance; }),
        rewards:paths.map(function (key) { return table[key].steps[2].rewards.join(); }),
        faults:FB.risePaths.catalogFaults(FBDATA, mine),
        review:FBDATA.techImpactReviews.features.rise_byzantine.mode,
        battle:[ford.wartime, ford.options[0].chance]
      };
    }, PATHS);
    expect(result.chosen).toEqual([
      'byzantine_late_roman', 'byzantine_late_roman', 'byzantine', 'byzantine', 'byzantine', 'byzantine_pronoia',
      'byzantine_pronoia', 'byzantine_pronoia', 'byzantine_communities', 'byzantine_communities',
      'byzantine_provincial', 'byzantine_provincial'
    ]);
    expect(result.neighbors).toEqual([]);
    expect(result.thin).toEqual([]);
    expect(result.heirs).toEqual(PATHS.map(function () { return { 2:'kept', 3:'kept' }; }));
    expect(result.rewards).toEqual(PATHS.map(function () { return 'notable'; }));
    expect(result.faults).toEqual([]);
    expect(result.review).toBe('none');
    // A win here counts toward the routes that ask for battles.
    expect(result.battle).toEqual([true, 'battle']);
  });

test('a bound Greek household of 867 rises to archon, and its heir keeps the land but not the office',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEBYZ-867-serf-constantinople-m-Niketas' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      me.born = s.date.year - 24;
      out.path = [FB.risePaths.idFor(s, me), FB.station.context(p, s).formId, p.tier];
      out.names = [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(s, rank); });
      const bound = FB.risePaths.climb(s).routes;
      out.bound = bound.map(function (row) { return row.id; });
      out.church = bound.filter(function (row) { return row.id === 'masters_gift'; }).map(function (row) { return row.name; });
      p.gold = 10000;
      BY.favor('lord', 60);
      out.freed = [!!FB.resolveSerfFreedom(s, { route:'purchase' }), p.tier];

      BY.head(1);
      p.gold = 1000;
      BY.work('soldier', 3);
      BY.plots(0);
      const refused = BY.quote('soldier');
      out.refused = [refused.ready, refused.reason];
      BY.plots(2);
      out.soldier = BY.claim('soldier');
      out.purse = [p.gold, p.prestige];

      // A real commission from the court, asked for by the head in person.
      p.prestige = 300;
      const rid = 'byzantium', pid = p.provinceId;
      const site = FB.settlementGrantSites(s, pid, rid)[0];
      const estate = FB.makeCharacter(s, { id:'rise_byz_estate', name:'Local estate holder', sex:'m',
        culture:'greek', religion:'orthodox', born:s.date.year - 30, station:3, traits:[] });
      estate.homeProvinceId = pid;
      FB.SKILLS.forEach(function (skill) { estate.skills[skill] = 1; });
      s.chars[estate.id] = estate;
      out.source = !!FB.assignSettlementLordship(s, pid, site.settlement, estate.id);
      FB.SKILLS.forEach(function (skill) { me.skills[skill] = 20; });
      s.realms[rid].treasury.gold = 1000;
      const unposted = BY.quote('office');
      out.unposted = [unposted.ready, unposted.reason];
      const appointment = FB.publicAppointmentQuote(s, { kind:'character', id:me.id }, { institutionId:rid,
        officeId:'byzantine_logothete', holderId:me.id, provinceId:pid, scope:{ kind:'county', id:pid } });
      out.appointment = [appointment.allowed, appointment.reason];
      const row = FB.publicAppoint(s, appointment);
      out.held = BY.offices(me.id);

      out.office = BY.claim('office');
      out.archon = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier), FB.station.isLanded(p, s), FB.station.next(p, s)];
      out.note = FB.risePaths.climb(s).note;
      out.heir = BY.pass();
      out.commission = s.authority.appointments.filter(function (item) { return item.id === row.id; })
        .map(function (item) { return item.holder.id === me.id; });
      return out;
    });
    expect(result.path).toEqual(['byzantine', 'administrative_monarchy', 0]);
    expect(result.names).toEqual(['Bound Tenant', 'Free Villager', 'Notable', 'Archon']);
    expect(result.bound).toEqual(expect.arrayContaining(['purchase', 'manumission', 'masters_gift', 'masters_will', 'earned_service']));
    expect(result.church).toEqual(['Be freed in church']);
    expect(result.freed).toEqual([true, 1]);
    expect(result.refused[0]).toBe(false);
    expect(result.refused[1]).toContain('2 plots in one settlement');
    expect(result.soldier).toEqual([true, '', 'soldier', { gold:40, prestige:10, piety:0 }, true, 2]);
    expect(result.purse).toEqual([960, 290]);
    expect(result.source).toBe(true);
    expect(result.unposted[0]).toBe(false);
    expect(result.unposted[1]).toContain('An effective personal appointment');
    expect(result.appointment).toEqual([true, null]);
    expect(result.held).toEqual(['byzantine_logothete']);
    expect(result.office).toEqual([true, '', 'office', { gold:40, prestige:20, piety:0 }, true, 3]);
    expect(result.archon).toEqual(['notable', 'Archon', false, null]);
    expect(result.note).toContain('gives no county to a lord without land');
    expect(result.heir).toEqual({ outlook:{ from:3, tier:3, why:'rank_passes' }, passed:true, tier:3,
      lordship:'notable', money:true, plots:[2, 2], offices:[] });
    expect(result.commission).toEqual([true]);
  });

test('in 568 a clerk reaches a Roman office and a woman reaches the top through a convent',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'568', code:'RISEBYZ-568-farmer_568-constantinople-m-Theodoros' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = BY.head(1), p = s.player, me = s.chars[p.charId];
      out.path = [FB.risePaths.idFor(s, me), FB.station.context(p, s).formId];
      BY.work('civic_clerk', 3);
      me.skills.lea = 12;
      me.skills.ste = 12;
      BY.plots(2);
      out.clerk = BY.claim('clerk');
      const who = { kind:'character', id:me.id };
      const appointment = FB.officeAppointmentQuote(s, who, { officeId:'praeses', institutionId:'east_568',
        holder:who, scope:{ kind:'county', id:p.provinceId } });
      out.appointment = [appointment.allowed, appointment.reason];
      FB.officeSeekAppointment(s, appointment);
      out.held = BY.offices(me.id);
      p.prestige = 300;
      out.office = BY.claim('office');
      // The old civic world still leads on to a county.
      out.county = [FB.station.next(p, s), FB.station.maySeekCounty(p, s)];
      out.heir = BY.pass();

      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = BY.head(1, 'f');
      p = s.player;
      me = s.chars[p.charId];
      out.names = [FB.titleWordFor(s, 2), FB.titleWordFor(s, 3)];
      BY.work('monk', 3);
      me.skills.lea = 12;
      BY.favor('priest', 40);
      const clerk = BY.quote('clerk');
      out.barred = [clerk.ready, clerk.reason];
      out.nun = BY.claim('church');
      BY.work('monk', 10);
      BY.favor('priest', 60);
      p.prestige = 300;
      out.abbess = BY.claim('church');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      return out;
    });
    expect(result.path).toEqual(['byzantine_late_roman', 'roman_civic']);
    expect(result.clerk).toEqual([true, '', 'clerk', { gold:30, prestige:10, piety:0 }, true, 2]);
    expect(result.appointment).toEqual([true, null]);
    expect(result.held).toEqual(['praeses']);
    expect(result.office).toEqual([true, '', 'office', { gold:40, prestige:20, piety:0 }, true, 3]);
    expect(result.county).toEqual([4, true]);
    expect(result.heir).toEqual({ outlook:{ from:3, tier:3, why:'rank_passes' }, passed:true, tier:3,
      lordship:'notable', money:true, plots:[2, 2], offices:[] });
    expect(result.names).toEqual(['Notable', 'Archontissa']);
    expect(result.barred[0]).toBe(false);
    expect(result.barred[1]).toContain('A man as head of the household');
    expect(result.nun).toEqual([true, '', 'church', { gold:10, prestige:5, piety:20 }, true, 2]);
    expect(result.abbess).toEqual([true, '', 'church', { gold:30, prestige:20, piety:60 }, true, 3]);
    expect(result.top).toEqual(['notable', 'Archontissa']);
  });

test('in 1204 an Orthodox court rewards a soldier with a grant and a woman rises by her workshops',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'1204', code:'RISEBYZ-1204-farmer-nicaea-m-Michael' });
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = BY.head(1), p = s.player, me = s.chars[p.charId];
      out.path = [FB.risePaths.idFor(s, me), FB.station.context(p, s).formId,
        FB.risePaths.ruler(s).faith];
      out.names = [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(s, rank); });
      BY.work('soldier', 6);
      BY.favor('lord', 40);
      BY.plots(1);
      out.soldier = BY.claim('soldier');
      p.riseBattles = { charId:p.charId, won:1 };
      p.prestige = 300;
      const cold = BY.quote('pronoia');
      out.cold = [cold.ready, cold.reason];
      BY.favor('lord', 70);
      // The same house under the Latin emperor is offered no such grant.
      const home = p.provinceId, liege = p.liege;
      p.provinceId = 'constantinople';
      p.liege = null;
      out.latin = FB.risePaths.climb(s).routes.filter(function (row) { return row.closed; })
        .map(function (row) { return [row.id, row.checks[0].id]; });
      p.provinceId = home;
      p.liege = liege;
      out.grant = BY.claim('pronoia');
      out.heir = BY.pass();

      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = BY.head(1, 'f');
      p = s.player;
      me = s.chars[p.charId];
      BY.work('craftsman', 4);
      BY.ventures(['workshop_business']);
      out.workshop = BY.claim('workshop');
      const small = BY.quote('house');
      out.small = [small.ready, small.reason];
      BY.ventures(['workshop_business', 'market_stall_business', 'field_strip']);
      p.prestige = 300;
      out.house = BY.claim('house');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier)];
      return out;
    });
    expect(result.path).toEqual(['byzantine_pronoia', 'territorial', 'orthodox']);
    expect(result.names).toEqual(['Paroikos', 'Free Villager', 'Notable', 'Archon']);
    expect(result.soldier).toEqual([true, '', 'soldier', { gold:40, prestige:10, piety:0 }, true, 2]);
    expect(result.cold[0]).toBe(false);
    expect(result.cold[1]).toContain('60 Standing with your lord');
    expect(result.latin).toEqual([['pronoia', 'rulerFaith']]);
    expect(result.grant).toEqual([true, '', 'pronoia', { gold:60, prestige:30, piety:0 }, true, 3]);
    expect(result.heir).toEqual({ outlook:{ from:3, tier:3, why:'rank_passes' }, passed:true, tier:3,
      lordship:'notable', money:true, plots:[1, 1], offices:[] });
    expect(result.workshop).toEqual([true, '', 'workshop', { gold:60, prestige:10, piety:0 }, true, 2]);
    expect(result.small[0]).toBe(false);
    expect(result.small[1]).toContain('Enterprises owned: 3');
    expect(result.house).toEqual([true, '', 'house', { gold:150, prestige:40, piety:0 }, true, 3]);
    expect(result.top).toEqual(['notable', 'Archontissa']);
  });

test('each Byzantine household sees four to eight events of its own time and people',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEBYZ-867-farmer-constantinople-m-Leon' });
    await installTools(page);
    const result = await page.evaluate(function (ids) {
      const s = BY.head(1), me = s.chars[s.player.charId];
      const events = ids.map(function (id) { return FB.eventById(id); });
      function seen(year, culture, religion) {
        s.date.year = year;
        me.born = year - 30;
        me.culture = culture;
        me.religion = religion;
        return events.filter(function (ev) {
          // Only who and when; rank, work and chance are each household's own.
          const who = {};
          ['cultureLineage', 'religionGroups', 'yearMin', 'yearMax', 'sex'].forEach(function (key) {
            if (ev.trigger[key] !== undefined) who[key] = ev.trigger[key];
          });
          return FB.eventPeriodEnabled(s, ev) && FB.checkTrigger(s, who, {});
        }).map(function (ev) { return ev.id.replace('rise_byz_', ''); });
      }
      return {
        packs:events.filter(function (ev) { return ev.pack !== 'rise_byzantine'; }).length,
        early:seen(600, 'greek', 'chalcedonian'),
        themes:seen(800, 'greek', 'orthodox'),
        middle:seen(950, 'greek', 'orthodox'),
        late:seen(1204, 'greek', 'orthodox'),
        copt:seen(600, 'coptic', 'miaphysite'),
        after:seen(700, 'coptic', 'miaphysite'),
        frank:seen(867, 'frankish', 'catholic')
      };
    }, GREEK_EVENTS.concat(PROVINCIAL_EVENTS));
    const always = ['tax_day', 'looms', 'monastery', 'ford'];
    expect(result.packs).toBe(0);
    expect(result.early).toEqual(always.concat(['old_office']));
    expect(result.themes).toEqual(always.concat(['muster', 'old_office']));
    expect(result.middle).toEqual(always.concat(['muster', 'old_office', 'notary_test', 'first_claim']));
    expect(result.late).toEqual(always.concat(['grant', 'old_office', 'notary_test', 'first_claim']));
    expect(result.copt).toEqual(['greek_receipt', 'great_house', 'valley_house', 'cloth_order']);
    expect(result.after).toEqual([]);
    expect(result.frank).toEqual([]);
  });
