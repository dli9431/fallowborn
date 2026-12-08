'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/rise_slave_soldiers.js', 'data/events_rise_slave_soldiers.js', 'data/starts_slave_soldier.js',
  'data/events_world.js', 'data/events_peasant.js', 'data/economy.js', 'data/lexicons.js', 'data/cultures.js',
  'data/map_data.js', 'data/starts.js', 'data/government_ladders.js', 'data/government_rollout.js', 'data/bookmark_sources.js',
  'data/bookmark_1066_inhabited.js','data/bookmark_1096.js', 'data/bookmark_1204.js', 'data/bookmark_1241.js',
  'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_followers.js', 'js/progression.js', 'js/station.js', 'js/systems.js',
  'js/starts.js', 'js/events.js', 'js/messages.js', 'js/economy.js', 'js/main.js', 'js/mods.js', 'js/schema.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const HARBOR = fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-slave-soldier-harbor.json'), 'utf8');
const STARTS = [
  { year:'867', county:'baghdad', people:'turkic.tengri', counties:['baghdad', 'cordoba'] },
  { year:'1066', county:'ghazni', people:'turkic.tengri', counties:['fustat', 'ghazni', 'rayy'] },
  { year:'1096', county:'isfahan', people:'turkic.tengri', counties:['aleppo', 'damascus', 'ghazni', 'isfahan'] },
  { year:'1204', county:'mosul', people:'turkic.tengri', counties:['aleppo', 'damascus', 'fustat', 'ghazni', 'mosul'] },
  { year:'1241', county:'fustat', people:'turkic.tengri', counties:['aleppo', 'damascus', 'fustat', 'mosul'] }
];

function startCode(year, county, people) {
  return 'RISEGUARD-' + year + '-guard_recruit_' + year + '-' + county + '-m-Aytakin-standard-0-' + people;
}

/* Page helpers. Each one stages or reads one fact about the player. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const GS = window.GS = {}, odds = FB.namedChance, chance = FB.chance;
    FB.state.eventQueue = [];
    GS.me = function () { return FB.state.chars[FB.state.player.charId]; };
    GS.path = function () { return FB.risePaths.idFor(FB.state, GS.me()); };
    GS.age = function (years) { GS.me().born = FB.state.date.year - years; };
    GS.served = function (years) {
      const career = FB.careerOf(FB.state, GS.me());
      career.experience = years;
      return career.profession;
    };
    GS.favor = function (value) {
      const s = FB.state, who = { kind:'character', id:FB.getRole(s, 'lord', true).id };
      FB.adjustStanding(s, who, value - FB.standingOf(s, who), 'test:rise_slave_soldier');
    };
    GS.quote = function (route) {
      return FB.rankElevationStatus(FB.state, null, { route:'standing', riseRoute:route });
    };
    GS.claim = function (route) {
      const status = GS.quote(route);
      return [status.ready, status.reason,
        FB.claimRankElevation(FB.state, FB.rankElevationContext(FB.state, status), { combinedResult:true }),
        FB.state.player.tier];
    };
    // Answer an event. Every roll succeeds.
    GS.answer = function (id, index, ctx) {
      const s = FB.state, ev = FB.eventById(id);
      FB.namedChance = function () { return 1; };
      FB.chance = function () { return true; };
      try {
        return FB.resolveEventOption(s, ev, ev.options[index], ctx || FB.eventContextFor(s, ev, {}));
      } finally {
        FB.namedChance = odds;
        FB.chance = chance;
      }
    };
    GS.woman = function () {
      const s = FB.state, me = GS.me();
      return FB.makeCharacter(s, { name:'Zaynab', sex:'f', born:s.date.year - 20, culture:me.culture,
        religion:me.religion, traitsN:0, traits:[], station:1 });
    };
    GS.child = function () {
      const s = FB.state, me = GS.me();
      const heir = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 18, culture:me.culture,
        religion:me.religion, fatherId:me.id, dyn:me.dyn, traitsN:0, traits:[], station:1 });
      heir.health = 8;
      me.childrenIds.push(heir.id);
      FB.touchFamily();
      return heir;
    };
    // Finish the agreed training without playing the days.
    GS.train = function () {
      const s = FB.state, offer = FB.riseFreedom.status(s, 'earned_service');
      const rec = FB.riseFreedom.ask(s, 'earned_service', { quote:offer.quote });
      if (!rec) return [offer.ready, offer.reason];
      s.turn = rec.endTurn - 1;
      FB.riseFreedom.day(s);
      const early = s.player.tier;
      s.turn = rec.endTurn;
      FB.riseFreedom.day(s);
      return [offer.ready, rec.serviceDays, early, s.player.tier, !!s.player.patronTie];
    };
    GS.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return [value, before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter()];
    };
  });
}

test('the guard paths belong to a marked man of 833 or later, and no neighbor shares them', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function () {
    const table = FBDATA.risePaths, mine = {};
    function id(year, religion, flag, player) {
      const person = { id:'one', culture:'turkic', religion:religion };
      const flags = flag ? { slave_soldier:1 } : {};
      return FB.risePaths.idFor({ start:{ era:'early_medieval' }, date:{ year:year }, chars:{ one:person },
        player:{ charId:player === false ? 'two' : 'one', flags:flags } }, person);
    }
    ['guard_soldier_muslim', 'guard_soldier'].forEach(function (key) { mine[key] = table[key]; });
    return {
      chosen:[id(867, 'sunni', true), id(1204, 'tengri', true), id(833, 'slavic_pagan', true)],
      others:[id(832, 'tengri', true), id(867, 'tengri', false), id(867, 'sunni', false), id(867, 'tengri', true, false)]
        .filter(function (found) { return !!mine[found]; }),
      thin:Object.keys(mine).filter(function (key) {
        return [1, 2].some(function (rank) { return Object.keys(mine[key].steps[rank].routes).length < 2; });
      }),
      faults:FB.risePaths.catalogFaults(FBDATA, mine),
      review:FBDATA.techImpactReviews.features.rise_slave_soldiers.mode
    };
  });
  expect(result).toEqual({ chosen:['guard_soldier_muslim', 'guard_soldier', 'guard_soldier'], others:[], thin:[], faults:[],
    review:'none' });
});

STARTS.forEach(function (start) {
  test('the ' + start.year + ' recruit starts bound and alone in the barracks of a Muslim court',
    async function ({ page }, testInfo) {
      await startHistoricalGame(page, testInfo, { bookmark:start.year, code:startCode(start.year, start.county, start.people) });
      await installTools(page);
      const result = await page.evaluate(function (year) {
        const s = FB.state, p = s.player, me = GS.me(), tenure = FB.activeSerfTenure(s);
        const scenario = FBDATA.startScenarios.filter(function (row) { return row.id === 'guard_recruit_' + year; })[0];
        const world = FB.bookmark(year);
        return {
          life:[p.tier, p.profession, FB.careerOf(s, me).profession, p.focus, me.sex, FB.ageOf(me, s.date.year)],
          people:me.culture + '.' + me.religion,
          home:p.provinceId,
          path:[GS.path(), FB.titleWordFor(s, p.tier)],
          dues:tenure && [tenure.archetypeId, tenure.duties.map(function (duty) { return duty.id; })],
          master:!!FB.freedomCurrentLord(s),
          alone:[FB.parentsOf(s, me).length, FB.siblingsOf(s, me).length, FB.spousesOf(s, me).length, me.childrenIds.length],
          court:FB.faithIsA(FB.realmReligionId(s, FB.risePaths.ruler(s).id), 'muslim', s),
          counties:world.provinces.filter(function (row) { return FB.startProvinceAllowed(scenario, world, row.id); })
            .map(function (row) { return row.id; }).sort(),
          place:document.getElementById('cg-place').textContent.indexOf('You were brought to: '),
          ways:FB.risePaths.climb(s).routes.map(function (row) { return row.name; })
        };
      }, start.year);
      expect(result.life).toEqual([0, 'soldier', 'soldier', 'drill', 'm', 17]);
      expect(result.people).toBe(start.people);
      expect(result.home).toBe(start.county);
      expect(result.path).toEqual(['guard_soldier', 'Guard Recruit']);
      expect(result.dues).toEqual(['guard_barracks', ['guard_drill', 'guard_watch']]);
      expect(result.master).toBe(true);
      expect(result.alone).toEqual([0, 0, 0, 0]);
      expect(result.court).toBe(true);
      expect(result.counties).toEqual(start.counties);
      expect(result.place).toBe(0);
      expect(result.ways).toEqual(expect.arrayContaining(['Finish your training', 'Be freed for a brave act',
        'Be freed early by your master', 'Be freed when your master dies']));
    });
});

test('a bought recruit becomes a Muslim, goes free, leads men and dies an emir, and his heir is a free commoner with the money',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'1204', code:startCode('1204', 'fustat', 'turkic.tengri') });
    await installTools(page);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = GS.me(), out = {};
      out.lesson = [!!GS.answer('rise_guard_lessons', 0), FB.faithIsA(me.religion, 'muslim', s), GS.path(), p.tier];

      // Marriage waits for freedom.
      const woman = GS.woman();
      const closed = FB.courtshipStatus(s, woman);
      out.closed = [FB.canWed(s), FB.canWedSnapshot(s), closed.code, closed.reason];
      GS.favor(20);
      out.trained = GS.train();
      out.free = [FB.titleWordFor(s, p.tier), !!me.unfree, FB.activeSerfTenure(s) ? 'tenure' : 'none'];
      out.open = [FB.canWed(s), FB.courtshipStatus(s, woman).code === 'rank'];

      // Officer: the first thing missing is named.
      GS.age(26);
      Object.assign(p, { gold:500, prestige:300, travel:null });
      out.work = GS.served(8);
      p.riseBattles = { charId:p.charId, won:2 };
      me.skills.mar = 0;
      const weak = GS.quietly(function () { const quote = GS.quote('battle_honors'); return [quote.ready, quote.reason]; });
      out.weak = [weak[0][0], weak[0][1].indexOf(FB.skillName('mar') + ' 8') >= 0, weak[1]];
      me.skills.mar = 16;
      out.officer = GS.claim('battle_honors');
      out.officerName = FB.titleWordFor(s, p.tier);

      // Emir: one more battle, won in an event.
      GS.age(32);
      GS.served(13);
      p.riseBattles = { charId:p.charId, won:4 };
      out.battles = GS.quote('field_command').ready;
      out.road = [!!GS.answer('rise_guard_road', 0), FB.risePaths.battlesWon(s, me)];
      Object.assign(p, { gold:500, prestige:300 });
      const ruler = s.realms[FB.risePaths.ruler(s).id], court = ruler.religion;
      ruler.religion = 'catholic';
      out.latin = FB.risePaths.routes(s).routes.filter(function (row) { return row.open; }).map(function (row) { return row.id; });
      ruler.religion = court;
      out.emir = GS.claim('field_command');
      out.top = [FB.risePaths.landless(s), FB.titleWordFor(s, p.tier), FB.station.next(p, s)];

      const heir = GS.child();
      p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
      p.landPlotMigration = 1;
      p.gold = 1000;
      out.promise = FB.heirOutlook(s, heir);
      FB.game.die('A staged death.');
      FB.ui.closeModal();
      out.passed = [FB.game.succeedTo(heir.id), p.charId === heir.id, p.tier, !!heir.unfree, p.gold >= 800, p.landPlots.length];
      out.after = [!!p.flags.slave_soldier, /^guard_soldier/.test(GS.path() || ''), FB.risePaths.marriageWait(s)];
      return out;
    });
    expect(result.lesson).toEqual([true, true, 'guard_soldier_muslim', 0]);
    expect(result.closed).toEqual([false, false, 'rank', 'You may marry when you reach the rank of Freed Guardsman.']);
    expect(result.trained).toEqual([true, 1800, 0, 1, true]);
    expect(result.free).toEqual(['Freed Guardsman', false, 'none']);
    expect(result.open).toEqual([true, false]);
    expect(result.work).toBe('soldier');
    expect(result.weak).toEqual([false, true, true]);
    expect(result.officer).toEqual([true, '', true, 2]);
    expect(result.officerName).toBe('Guard Officer');
    expect(result.battles).toBe(false);
    expect(result.road).toEqual([true, 5]);
    expect(result.latin).toEqual(['comrades']);
    expect(result.emir).toEqual([true, '', true, 3]);
    expect(result.top).toEqual(['followers', 'Emir of the Guard', 4]);
    expect(result.promise).toEqual({ from:3, tier:1, why:'rank_ends' });
    expect(result.passed).toEqual([true, true, 1, false, true, 1]);
    expect(result.after).toEqual([false, false, null]);
  });

test('a recruit of another religion rises more slowly, chooses a side when his lord dies, or runs and leaves the guard',
  async function ({ page }, testInfo) {
    await startHistoricalGame(page, testInfo, { bookmark:'867', code:startCode('867', 'cordoba', 'slavic.slavic_pagan') });
    await installTools(page);
    const result = await page.evaluate(function () {
      const original = FB.save.serialize(), out = {};
      let s = FB.state, p = s.player, me = GS.me();
      function asked() { return s.eventQueue.filter(function (item) { return item.id === 'rise_guard_masters_death'; }).length; }
      out.start = [me.culture, GS.path()];

      // A bound recruit has no side to choose.
      FB.killChar(s, FB.getRole(s, 'lord', true), {});
      out.bound = asked();
      s.eventQueue = [];
      GS.favor(20);
      out.trained = GS.train();
      s.eventQueue = [];
      FB.killChar(s, FB.getRole(s, 'lord', true), {});
      out.asked = asked();
      out.comrades = [!!GS.answer('rise_guard_masters_death', 2), FB.riseFollowers.tally(s).count >= 2];

      GS.age(28);
      Object.assign(p, { gold:500, prestige:300, travel:null });
      GS.favor(70);
      GS.served(7);
      out.early = GS.quote('masters_trust').ready;
      GS.served(9);
      out.officer = GS.claim('masters_trust');
      // His rank stays when he becomes a Muslim, and only the next step changes.
      me.religion = FB.world.byId[p.provinceId].religion;
      out.convert = [GS.path(), p.tier];

      FB.save.restore(JSON.parse(original));
      FB.game.setPaused(true);
      s = FB.state;
      p = s.player;
      me = GS.me();
      s.eventQueue = [];
      FB.getRole(s, 'lord', true);
      const run = GS.answer('flee_serfdom', 0);
      out.run = [p.tier, !!p.flags.slave_soldier, /^guard_soldier/.test(GS.path() || ''), FB.risePaths.marriageWait(s)];
      out.story = FB.renderMessage(run.outcome, { state:s, viewer:p.charId });
      return out;
    });
    expect(result.start).toEqual(['slavic', 'guard_soldier']);
    expect(result.bound).toBe(0);
    expect(result.trained).toEqual([true, 2880, 0, 1, true]);
    expect(result.asked).toBe(1);
    expect(result.comrades).toEqual([true, true]);
    expect(result.early).toBe(false);
    expect(result.officer).toEqual([true, '', true, 2]);
    expect(result.convert).toEqual(['guard_soldier_muslim', 2]);
    expect(result.run).toEqual([1, false, false, null]);
    expect(result.story).toContain('You ride until the horse can go no farther');
  });

test('raiders may sell a young man who is alone and not a Muslim to a ruler’s guard', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'867', code:'RISEGUARD-867-farmer-london-m-Edwin' });
  await installTools(page);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = GS.me(), out = {};
    GS.age(20);
    Object.assign(p, { gold:60, travel:null });
    const captive = FB.eventById('historic_raid_captive');
    const ctx = FB.eventContext(s, FB.eventContextOptions(s, 'historic_raider')[0]);
    out.raiders = ctx.raidProfile;
    function offered(change) {
      const kept = {};
      Object.keys(change || {}).forEach(function (key) { kept[key] = me[key]; me[key] = change[key]; });
      FB.touchFamily();
      const open = FB.fns.captive_sale_open(s, ctx);
      Object.assign(me, kept);
      FB.touchFamily();
      return open;
    }
    const woman = GS.woman(), son = FB.makeCharacter(s, { name:'Son', sex:'m', born:s.date.year - 1, culture:me.culture,
      religion:me.religion, traitsN:0, traits:[], station:1 });
    out.offered = [offered(), offered({ religion:'sunni' }), offered({ sex:'f' }), offered({ born:s.date.year - 15 }),
      offered({ born:s.date.year - 25 }), offered({ spouseId:woman.id }), offered({ childrenIds:[son.id] })];
    out.others = FB.risePaths.captiveSale(s, 'rival_raiders');
    const quiet = GS.quietly(function () { return FB.risePaths.captiveSale(s, 'northmen'); });
    out.pure = quiet[1];
    out.automated = FB.resolveEventOption(s, captive, captive.options[2], ctx, { automated:true });
    out.sold = !!GS.answer('historic_raid_captive', 2, ctx);
    const realm = s.owner[p.provinceId];
    out.life = [p.provinceId === quiet[0].destinationId, p.tier, p.gold, p.profession, GS.path(), !!p.flags.slave_soldier,
      FB.activeSerfTenure(s).archetypeId];
    out.court = FB.faithIsA(FB.realmReligionId(s, realm), 'muslim', s);
    out.again = FB.fns.captive_sold(s, { destinationId:p.provinceId });
    return out;
  });
  expect(result.raiders).toBe('northmen');
  expect(result.offered).toEqual([true, false, false, false, false, false, false]);
  expect(result.others).toBe(null);
  expect(result.pure).toBe(true);
  expect(result.automated).toBe(false);
  expect(result.sold).toBe(true);
  expect(result.life).toEqual([true, 0, 0, 'soldier', 'guard_soldier', true, 'guard_barracks']);
  expect(result.court).toBe(true);
  expect(result.again).toBe(false);
});

test('a guard recruit sees eight events of his own, and nobody else sees them', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'1204', code:startCode('1204', 'damascus', 'turkic.tengri') });
  await installTools(page);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = {};
    const pack = FBDATA.events.filter(function (ev) { return ev.pack === 'rise_slave_soldiers'; });
    const ordinary = pack.filter(function (ev) { return !ev.trigger.never; });
    FB.getRole(s, 'lord', true);
    // What the event asks of the person, without its chance and without a war.
    function seen() {
      return ordinary.filter(function (ev) {
        const trigger = Object.assign({}, ev.trigger);
        delete trigger.chance;
        delete trigger.realmAtWar;
        return FB.eventPeriodEnabled(s, ev) && FB.checkTrigger(s, trigger, {});
      }).map(function (ev) { return ev.id.replace('rise_guard_', ''); });
    }
    out.special = pack.filter(function (ev) { return ev.trigger.never; }).map(function (ev) { return ev.id; });
    out.recruit = seen();
    out.friend = !!GS.answer('rise_guard_bunk', 0) && p.flags.guard_comrade === 1;
    GS.favor(20);
    GS.train();
    GS.age(24);
    out.free = seen();
    out.fights = ordinary.filter(function (ev) { return ev.wartime && ev.options[0].chance === 'battle'; }).length;
    delete p.flags.slave_soldier;
    out.neighbor = seen();
    return out;
  });
  expect(result.special).toEqual(['rise_guard_masters_death', 'rise_guard_long_drill', 'rise_guard_night_watch']);
  expect(result.recruit).toEqual(['lessons', 'bunk', 'lance', 'hunt', 'charge', 'road']);
  expect(result.friend).toBe(true);
  expect(result.free).toEqual(['lance', 'charge', 'road', 'old_comrades', 'late_pay']);
  expect(result.fights).toBe(2);
  expect(result.neighbor).toEqual([]);
});

test('a JSON mod adds its own start, bound work, marriage rank, captives and dues', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, HARBOR);
  await startHistoricalGame(page, testInfo, { prepared:true, bookmark:'867',
    code:'RISEHARBOR-867-harbor_worker_867-constantinople-f-Vesna-standard-0-turkic.tengri' });
  await installTools(page);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = GS.me(), out = {};
    const scenario = FBDATA.startScenarios.filter(function (row) { return row.id === 'harbor_worker_867'; })[0];
    out.choice = [document.querySelectorAll('input[name=cg-community]').length,
      FB.startOrigins(scenario, 'constantinople').length, FB.startOrigins(scenario, 'athens').length];
    out.start = [p.tier, p.profession, me.culture, me.religion, GS.path(), FB.titleWordFor(s, 0),
      FB.activeSerfTenure(s).archetypeId, FB.parentsOf(s, me).length];
    FB.resolveSerfFreedom(s, { route:'flight' }, { event:FB.eventById('flee_serfdom') });
    out.left = [p.tier, !!p.flags.harbor_worker];

    // A free worker of the harbor.
    p.flags.harbor_worker = 1;
    FB.getRole(s, 'lord', true);
    out.wait = [FB.risePaths.marriageWait(s), FB.canWed(s)];
    s.eventQueue = [];
    FB.killChar(s, FB.getRole(s, 'lord', true), {});
    out.asked = s.eventQueue.filter(function (item) { return item.id === 'harbor_new_master'; }).length;
    Object.assign(p, { gold:100, prestige:50, travel:null });
    GS.served(3);
    me.skills.mar = 0;
    out.weak = GS.quote('yard_watch').ready;
    me.skills.mar = 14;
    out.foreman = GS.claim('yard_watch');
    out.open = [FB.risePaths.marriageWait(s), FB.canWed(s)];

    // Another house: a captive of riders who do not sell to the guard path.
    delete p.flags.harbor_worker;
    me.born = s.date.year - 30;
    const sale = FB.risePaths.captiveSale(s, 'steppe_riders');
    out.sale = [sale.pathId, sale.career, FB.faithIsA(FB.realmReligionId(s, s.owner[sale.destinationId]), 'christian', s),
      FB.risePaths.captiveSale(s, 'northmen')];
    return out;
  });
  expect(result.choice).toEqual([2, 2, 1]);
  expect(result.start).toEqual([0, 'craftsman', 'turkic', 'tengri', 'harbor_worker', 'Bound Sailmaker', 'harbor_works', 0]);
  expect(result.left).toEqual([1, false]);
  expect(result.wait).toEqual([2, false]);
  expect(result.asked).toBe(1);
  expect(result.weak).toBe(false);
  expect(result.foreman).toEqual([true, '', true, 2]);
  expect(result.open).toEqual([null, true]);
  expect(result.sale).toEqual(['harbor_worker', 'craftsman', true, null]);
});

test('malformed guard data is refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (source) {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter(), out = { accepted:[] };
    function review(edit) {
      const mod = JSON.parse(source);
      edit(mod.risePaths.harbor_worker, mod.startScenarios[0], mod.tenureArchetypes.harbor_works, mod.events[0]);
      return FB.mods.validate(mod).join(' ');
    }
    out.valid = review(function () {});
    const changes = {
      martialZero:function (way) { way.steps[1].routes.yard_watch.requires.martial = 0; },
      martialText:function (way) { way.steps[1].routes.yard_watch.requires.martial = 'six'; },
      unknownCareer:function (way) { way.boundCareer = 'no_such_career'; },
      careerWithoutFlag:function (way) { way.selector = { cultures:['slavic'] }; },
      captivesWithoutCareer:function (way) { delete way.boundCareer; },
      marriageZero:function (way) { way.marriageFrom = 0; },
      marriageHigh:function (way) { way.marriageFrom = 4; },
      unknownEvent:function (way) { way.lordDeath = 'no_such_event'; },
      ordinaryEvent:function (way, start, dues, ev) { ev.trigger = { minAge:16 }; },
      unknownRaiders:function (way) { way.captives.profiles = ['no_such_raiders']; },
      noRaiders:function (way) { way.captives.profiles = []; },
      childCaptive:function (way) { way.captives.ageMin = 12; },
      agesCrossed:function (way) { way.captives.ageMax = 20; },
      unknownFaith:function (way) { way.captives.ruler.faiths = ['no_such_faith']; },
      noBuyer:function (way) { delete way.captives.ruler; },
      buyerRank:function (way) { way.captives.ruler.rank = 0; },
      unknownField:function (way) { way.captives.price = 5; },
      unknownPath:function (way, start, dues) { dues.selector.risePathsAny = ['no_such_path']; },
      emptyPaths:function (way, start, dues) { dues.selector.risePathsAny = []; },
      noOrigins:function (way, start) { start.broughtFrom = []; },
      unknownPeople:function (way, start) { start.broughtFrom[0].culture = 'no_such_people'; },
      unknownReligion:function (way, start) { start.broughtFrom[0].religion = 'no_such_faith'; },
      emptyCounties:function (way, start) { start.broughtFrom[1].counties = []; },
      originField:function (way, start) { start.broughtFrom[0].price = 5; },
      fixedPeople:function (way, start) { start.startCulture = 'slavic'; start.startReligion = 'slavic_pagan'; },
      family:function (way, start) { delete start.familyPresets; },
      boundWithoutPath:function (way, start) { start.startEffects = {}; },
      otherCareer:function (way, start) { start.profession = 'merchant'; }
    };
    Object.keys(changes).forEach(function (id) { if (!review(changes[id])) out.accepted.push(id); });
    out.same = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
    return out;
  }, HARBOR);
  expect(result).toEqual({ valid:'', accepted:[], same:true });
});
