'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_west.js', 'data/events_rise_west.js', 'data/eras.js', 'data/government_ladders.js',
  'data/political_institutions.js', 'data/lexicons.js', 'data/cultures.js', 'data/starts.js', 'data/events_war.js',
  'js/rise_paths.js', 'js/station.js', 'js/progression.js', 'js/actions.js', 'js/events.js', 'js/armies.js',
  'js/lordships.js', 'js/lexicon.js', 'js/main.js', 'js/mods.js', 'js/schema.js', 'js/ui_modals.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { startHistoricalGame } = require('../support/game/historical-start');
const { FRESH_JOURNEYS, startParityGame, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const EVENTS = ['rise_west_council_chest', 'rise_west_boundary', 'rise_west_widow_estate', 'rise_west_church_land',
  'rise_west_shield_line', 'rise_west_fallen_lord'];

function journey(scenario) {
  return FRESH_JOURNEYS.find(function (row) { return row.scenario === scenario; });
}

/* Page helpers. WE.head stages an adult head of one rank, sex, culture and
   year whose family has held its rank for a generation. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const WE = window.WE = {};
    WE.head = function (tier, options) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], want = options || {};
      if (want.year) s.date.year = want.year;
      me.born = s.date.year - 40;
      if (want.culture) me.culture = want.culture;
      if (want.sex) me.sex = want.sex;
      s.eventQueue = [];
      Object.assign(p, { tier:tier, gold:2000, prestige:1000, piety:50, travel:null, cooldowns:{} });
      me.station = tier;
      if (tier) delete me.unfree;
      WE.established();
      return s;
    };
    WE.established = function () {
      const p = FB.state.player;
      p.lineDepth = Math.max(1, p.lineDepth || 1);
      p.freeholderGeneration = p.lineDepth - 1;
      p.gentryGeneration = p.lineDepth - 1;
    };
    WE.plots = function (count) {
      const p = FB.state.player;
      p.landPlots = []; p.landPlotMigration = 1;
      for (let i = 0; i < count; i++) p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
    };
    WE.favor = function (value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, 'lord', true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_west');
    };
    // Room for one more settlement in the household's county.
    WE.room = function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.rememberSettlementSites(s, pid);
      s.dev[pid] = 9;
    };
    WE.quote = function (route, riseRoute) {
      return FB.rankElevationStatus(FB.state, null, { route:route, riseRoute:riseRoute });
    };
    WE.claim = function (status) {
      return FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true });
    };
    WE.names = function () {
      return [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(FB.state, rank); });
    };
    WE.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
    WE.heir = function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const c = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 20, culture:me.culture, religion:me.religion,
        fatherId:me.id, dyn:me.dyn, traitsN:0, station:1 });
      c.health = 8;
      me.childrenIds.push(c.id);
      FB.touchFamily();
      return c;
    };
  });
}

/* A bound Roman household at Ravenna in 476. */
async function startColonus(page, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476', code:'COLONATE-476-colonus_476-ravenna-m-Marcus-established' });
  await installTools(page);
}

for (const bookmark of ['867', '1066']) {
  test(bookmark + ' keeps the Western climb, its words and its quotes for men and women', async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, FRESH_JOURNEYS.find(function (row) {
      return row.bookmark === bookmark && row.scenario === 'farmer';
    }));
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), bundled = FBDATA.risePaths;
      function climb(paths, sex) {
        FBDATA.risePaths = paths;
        FB.save.restore(JSON.parse(original));
        FB.game.setPaused(true);
        const s = WE.head(1, { culture:'frankish', sex:sex }), p = s.player, me = s.chars[p.charId], out = {};
        WE.room();
        WE.favor(100);
        out.path = FB.risePaths.idFor(s, me);
        out.names = WE.names();
        WE.plots(4);
        out.few = WE.quote('manor');
        WE.plots(5);
        p.freeholderGeneration = p.lineDepth;
        out.early = WE.quote('manor');
        WE.established();
        out.manor = WE.quote('manor');
        out.manorClaimed = [WE.claim(out.manor), p.tier, p.gold, p.prestige];
        // The first head of a newly risen house waits for an heir or wins a battle.
        p.gentryGeneration = p.lineDepth;
        out.newGentry = WE.quote('barony');
        Object.assign(p.flags, { seen_battle:1, lords_favor:1 });
        p.houseFounderId = p.charId;
        out.command = FB.militaryCommandStatus(s);
        WE.established();
        out.founding = FB.settlementFoundingEligibility(s, p.provinceId);
        out.barony = WE.quote('barony');
        out.baronyClaimed = [WE.claim(out.barony), p.tier, p.gold, p.prestige, FB.landedBaron(s), p.riseReward === undefined];
        out.county = WE.quote('county');
        return JSON.parse(JSON.stringify(out));
      }
      try {
        return ['m', 'f'].map(function (sex) { return { before:climb({}, sex), now:climb(bundled, sex) }; });
      } finally { FBDATA.risePaths = bundled; }
    });
    result.forEach(function (row, i) {
      // Title data, reasons, sites, chances and costs are all part of a quote.
      expect(row.now).toEqual(row.before);
      const now = row.now;
      expect(now.path).toBeNull();
      expect(now.names).toEqual(i ? ['Serf', 'Freeholder', 'Gentlewoman', 'Baroness'] : ['Serf', 'Freeholder', 'Gentry', 'Baron']);
      expect(now.few).toMatchObject({ ready:false, reason:'You need 5 plots together in one settlement.' });
      expect(now.early).toMatchObject({ ready:false,
        reason:'An heir of a later generation must inherit your Freeholder standing before the household can seek Gentry recognition.' });
      expect(now.manor).toMatchObject({ ready:true, reason:'', cost:{ gold:200, prestige:100, piety:0 } });
      expect(now.manorClaimed).toEqual([true, 2, 1800, 900]);
      expect(now.newGentry).toMatchObject({ ready:false, reason:'Only an established gentle house may accept this barony.' });
      expect(now.command).toMatchObject({ visible:true, martialNeeded:12, prestigeNeeded:120 });
      expect(now.founding).toMatchObject({ ready:true, reason:'', gold:500, prestige:250, piety:0, days:360 });
      expect(now.barony).toMatchObject({ ready:true, reason:'', cost:{ gold:500, prestige:250, piety:0 } });
      expect(now.baronyClaimed).toEqual([true, 3, 1300, 650, true, true]);
      expect(now.county.cost).toEqual({ gold:800, prestige:400, piety:0 });
    });
  });
}

test('the Western path selects Latin peoples of late antique campaigns from 751 and nobody else',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      function id(era, year, culture) {
        return FB.risePaths.idFor({ start:{ era:era }, date:{ year:year } }, { culture:culture, religion:'catholic' });
      }
      const western = ['frankish', 'german', 'norman', 'lombard', 'italian', 'occitan', 'iberian', 'basque', 'ashkenazi',
        'roman', 'gallo_roman', 'hispano_roman', 'gothic', 'vandal', 'burgundian', 'suevic', 'alamannic', 'langobard_568'];
      return {
        on:western.filter(function (c) { return id('late_antique', 751, c) !== 'western' || id('late_antique', 1300, c) !== 'western'; }),
        before:western.filter(function (c) { return id('late_antique', 750, c) === 'western'; }),
        medieval:western.filter(function (c) {
          return id('early_medieval', 751, c) === 'western' || id('early_medieval', 867, c) === 'western' ||
            id('high_medieval', 1066, c) === 'western';
        }),
        neighbors:['greek', 'english', 'norse', 'gaelic', 'slavic', 'andalusi', 'berber'].filter(function (c) {
          return id('late_antique', 800, c) === 'western';
        }),
        faults:FB.risePaths.catalogFaults(FBDATA, { western:FBDATA.risePaths.western })
      };
    });
    expect(result).toEqual({ on:[], before:[], medieval:[], neighbors:[], faults:[] });
  });

test('a household bound in 476 can buy its freedom, hold a manor, found a settlement and hold a barony in 800',
  async function ({ page }, testInfo) {
    await startColonus(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      out.form = FB.station.context(p, s).formId;
      out.early = [FB.risePaths.idFor(s, me), FB.risePaths.step(s)];
      s.date.year = 800;
      me.born = 760;
      out.path = FB.risePaths.idFor(s, me);
      out.names = WE.names();
      WE.room();
      out.bound = FB.risePaths.climb(s).routes.map(function (row) { return row.id; });
      const owner = FB.colonatePossessor(s);
      FB.adjustStanding(s, { kind:'character', id:owner.id }, 50, 'fixture:consent');
      p.gold = 10000;
      out.freed = [!!FB.resolveSerfFreedom(s, { route:'purchase' }), p.tier];

      Object.assign(p, { gold:2000, prestige:1000, travel:null });
      WE.plots(5);
      const wait = WE.quote('manor');
      out.freeWait = [wait.ready, wait.reason];
      WE.established();
      const view = WE.quietly(function () { return FB.risePaths.climb(s); });
      out.free = [view.pure, view.value.title, view.value.pathClosed, view.value.routes.map(function (row) { return row.id; })];
      const manor = WE.quote('manor');
      out.manor = [manor.ready, manor.cost, WE.claim(manor), p.tier, p.gold, p.prestige, !!p.manor];

      p.gentryGeneration = p.lineDepth;
      out.gentryWait = FB.settlementFoundingEligibility(s, p.provinceId).ready;
      WE.established();
      out.gentle = FB.risePaths.climb(s).routes.map(function (row) { return row.id; });
      const charter = FB.settlementFoundingEligibility(s, p.provinceId);
      out.charter = [charter.ready, charter.reason, charter.gold, charter.prestige];
      out.begun = FB.beginSettlementFounding(s, charter);
      s.turn += charter.days;
      out.founded = FB.settlementFoundingDay(s);
      out.baron = { tier:p.tier, purse:[p.gold, p.prestige], landed:FB.landedBaron(s), reward:p.riseReward && p.riseReward.id,
        held:FB.directSettlements(s).length, title:FB.titleWordFor(s, p.tier), role:FB.station.societalRole(p, s) };
      // The next step up is the county step of the campaign's own ladder.
      out.county = [FB.station.next(p, s), WE.quote('standing').cost];
      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.kept = [FB.state.player.tier, FB.landedBaron(FB.state)];
      return out;
    });
    expect(result.form).toBe('roman_civic');
    expect(result.early).toEqual([null, null]);
    expect(result.path).toBe('western');
    expect(result.names).toEqual(['Serf', 'Freeholder', 'Gentry', 'Baron']);
    expect(result.bound).toEqual(expect.arrayContaining(['purchase', 'manumission']));
    expect(result.freed).toEqual([true, 1]);
    expect(result.freeWait).toEqual([false,
      'An heir of a later generation must hold the rank of Freeholder before the household can become Gentry.']);
    expect(result.free).toEqual([true, 'Gentry', false, ['service', 'manor']]);
    expect(result.manor).toEqual([true, { gold:200, prestige:100, piety:0 }, true, 2, 1800, 900, true]);
    expect(result.gentryWait).toBe(false);
    expect(result.gentle).toEqual(['barony', 'founding']);
    expect(result.charter).toEqual([true, '', 500, 250]);
    expect(result.begun).toBe(true);
    expect(result.founded).toBe(true);
    expect(result.baron).toEqual({ tier:3, purse:[1300, 650], landed:true, reward:'settlement', held:1, title:'Baron', role:'lord' });
    expect(result.county).toEqual([4, { gold:100, prestige:40, piety:0 }]);
    expect(result.kept).toEqual([3, true]);
  });

test('a woman can hold a manor and a barony by petition in 800, and service is a second way to gentry',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startPreparedParityGame(page, journey('curialis_476'));
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = WE.head(1, { year:800, sex:'f' }), p = s.player;
      WE.room();
      WE.favor(100);
      out.names = WE.names();
      WE.plots(5);
      out.manor = [WE.claim(WE.quote('manor')), p.tier];
      WE.established();
      const barony = WE.quote('barony');
      out.barony = [barony.ready, barony.reason, barony.cost, WE.claim(barony), p.tier, FB.landedBaron(s), FB.titleWordFor(s, 3)];

      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = WE.head(1, { year:800 });
      p = s.player;
      WE.plots(0);
      WE.favor(0);
      const refused = WE.quote('standing', 'service');
      out.refused = [refused.ready, refused.reason];
      out.needs = refused.routes.filter(function (row) { return row.id === 'service'; })[0].checks
        .map(function (row) { return row.id; }).sort();

      // A notable of the old towns keeps the rank and the way to a county.
      s = WE.head(3);
      const notable = WE.quote('standing');
      out.notable = [p.tier, FB.station.maySeekCounty(p, s), notable.targetTier, notable.cost];
      return out;
    });
    expect(result.names).toEqual(['Serf', 'Freeholder', 'Gentlewoman', 'Baroness']);
    expect(result.manor).toEqual([true, 2]);
    expect(result.barony).toEqual([true, '', { gold:500, prestige:250, piety:0 }, true, 3, true, 'Baroness']);
    expect(result.refused[0]).toBe(false);
    expect(result.refused[1]).toContain('40 Standing with your lord');
    expect(result.needs).toEqual(['generation', 'patron', 'prestige', 'roles', 'years']);
    expect(result.notable).toEqual([3, true, 4, { gold:100, prestige:40, piety:0 }]);
  });

test('a soldier of a federate host can win a settlement in battle in 800 and leave the rank to an heir',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startPreparedParityGame(page, journey('curialis_476'));
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = WE.head(2, { year:800 }), p = s.player, out = {};
      out.changed = FB.authoritySetGovernment(s, FB.station.rulerRealm(s), 'federate_polity');
      out.form = FB.station.context(p, s).formId;
      out.ladder = FB.station.succession(2, s);
      WE.room();
      const heir = WE.heir();
      out.gentry = FB.heirOutlook(s, heir);

      // The first head of a newly risen house, proven in two fights.
      p.houseFounderId = p.charId;
      p.gentryGeneration = p.lineDepth;
      delete p.flags.seen_battle;
      delete p.flags.lords_favor;
      out.hidden = FB.militaryCommandStatus(s).visible;
      ['rise_west_shield_line', 'rise_west_fallen_lord'].forEach(function (id) {
        FB.applyEffects(s, { setFlag:FB.eventById(id).options[0].success.effects.setFlag });
      });
      out.visible = FB.militaryCommandStatus(s).visible;
      const site = FB.baronyPetitionSite(s), count = FB.settlementCountyHolder(s, p.provinceId);
      const grant = FB.settlementGrantQuote(s, p.provinceId, site.settlement, p.charId, count);
      out.granted = FB.fns.military_settlement_grant(s, { protagonistId:p.charId, settlementGrant:grant });
      out.baron = [p.tier, FB.landedBaron(s), p.riseReward && p.riseReward.id];
      out.promised = FB.heirOutlook(s, heir);
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      out.passed = [FB.game.succeedTo(heir.id), p.charId === heir.id, p.tier, FB.landedBaron(s)];
      return out;
    });
    expect(result.changed).toBe(true);
    expect(result.form).toBe('federate_polity');
    // The host's own ladder would end either rank with its holder.
    expect(result.ladder).toBe('personal');
    expect(result.gentry).toEqual({ from:2, tier:2, why:'rank_passes' });
    expect(result.hidden).toBe(false);
    expect(result.visible).toBe(true);
    expect(result.granted).toBe(true);
    expect(result.baron).toEqual([3, true, 'settlement']);
    expect(result.promised).toEqual({ from:3, tier:3, why:'family_settlement' });
    expect(result.passed).toEqual([true, true, 3, true]);
  });

test('the Western path events wait for 751 and stay out of campaigns that begin later', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startPreparedParityGame(page, journey('curialis_476'));
  await installTools(page);
  const result = await page.evaluate(function (ids) {
    const s = WE.head(1, { year:750 }), me = s.chars[s.player.charId];
    const events = ids.map(function (id) { return FB.eventById(id); });
    function open() { return events.filter(function (ev) { return FB.eventPeriodEnabled(s, ev); }).length; }
    function meets(index) {
      const trigger = Object.assign({}, events[index].trigger);
      delete trigger.chance;
      return FB.checkTrigger(s, trigger, {});
    }
    const out = { before:open() };
    s.date.year = 751;
    out.after = open();
    out.roman = meets(0);
    me.culture = 'greek';
    out.greek = meets(0);
    me.culture = 'roman';
    s.start.era = 'early_medieval';
    out.medieval = open();
    s.start.era = 'late_antique';
    out.packed = FBDATA.events.filter(function (ev) { return ev.pack === 'rise_west'; }).map(function (ev) { return ev.id; });
    out.faults = FB.validateEventChances(FBDATA.eventChances, events);
    events.forEach(function (ev) {
      out.faults = out.faults.concat(FB.validateEventStateConditions(ev), FB.validateEventPeriod(ev, FBDATA.eventPacks) || []);
    });
    return out;
  }, EVENTS);
  expect(result).toEqual({ before:0, after:EVENTS.length, roman:true, greek:false, medieval:0, packed:EVENTS, faults:[] });
});

/* One JSON mod with both new fields: a path for campaigns whose era has landed
   lords, and one whose people get settlements from a named government. */
const NAMES = { m:['Bound hand', 'Own hand', 'Yard head', 'Yard lord'], f:['Bound hand', 'Own hand', 'Yard head', 'Yard lady'] };
const YARD_MOD = {
  name:'Yard households',
  governmentForms:{
    yard_crown:{ holders:'direct', succession:'dynastic', territory:'fixed', consent:'territorial', riseRewards:['office'] }
  },
  risePaths:{
    yard_landed:{ priority:50, selector:{ eraLandsLords:true, cultures:['norse'] }, rank:NAMES },
    yard_unlanded:{ priority:60, selector:{ eraLandsLords:false, cultures:['norse'] }, rank:NAMES },
    yard_given:{ priority:50, selector:{ cultures:['frankish'] }, rank:NAMES,
      steps:{ 2:{ routes:{ place:{ rule:'barony' } } } }, settlementsFrom:['yard_crown', 'city_republic'] }
  }
};

test('a JSON mod can choose by the era’s lords and name governments that give its people settlements',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, YARD_MOD);
    await startDeterministicGame(page);
    await installTools(page);
    const result = await page.evaluate(function (source) {
      const s = WE.head(2, { culture:'norse' }), p = s.player, me = s.chars[p.charId], out = {};
      out.landed = FB.risePaths.idFor(s, me);
      s.start.era = 'late_antique';
      out.unlanded = FB.risePaths.idFor(s, me);
      s.start.era = 'early_medieval';
      me.culture = 'frankish';
      // FB.station reads a form named on the subject before the ruler's own.
      function under(formId, listed) {
        const path = FBDATA.risePaths.yard_given, list = path.settlementsFrom;
        p.formId = formId;
        if (!listed) delete path.settlementsFrom;
        const view = WE.quietly(function () { return FB.risePaths.step(s); });
        path.settlementsFrom = list;
        delete p.formId;
        return [view.pure, view.value && view.value.kinds.join()];
      }
      out.given = under('yard_crown', true);
      out.withheld = under('yard_crown', false);
      // A city that selects its own leaders gives nobody land, listed or not.
      out.city = under('city_republic', true);
      function review(edit) {
        // The government is already installed with the mod.
        const mod = JSON.parse(JSON.stringify(source));
        delete mod.governmentForms;
        edit(mod.risePaths);
        return FB.mods.validate(mod).join(' ');
      }
      out.accepted = review(function () {});
      out.word = review(function (paths) { paths.yard_landed.selector.eraLandsLords = 'yes'; });
      out.form = review(function (paths) { paths.yard_given.settlementsFrom = ['no_such_government']; });
      out.empty = review(function (paths) { paths.yard_given.settlementsFrom = []; });
      return out;
    }, YARD_MOD);
    expect(result.landed).toBe('yard_landed');
    expect(result.unlanded).toBe('yard_unlanded');
    expect(result.given).toEqual([true, 'barony']);
    expect(result.withheld).toEqual([true, null]);
    expect(result.city).toEqual([true, null]);
    expect(result.accepted).toBe('');
    expect(result.word).toContain('risePaths.yard_landed.selector.eraLandsLords');
    expect(result.form).toContain('risePaths.yard_given.settlementsFrom[0]');
    expect(result.empty).toContain('risePaths.yard_given.settlementsFrom');
  });
