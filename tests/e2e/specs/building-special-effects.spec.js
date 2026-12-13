'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const unitMod = require('../fixtures/authoring/building-special-unit.json');
const pilgrimageMod = require('../fixtures/authoring/building-special-pilgrimage.json');
const gatheringMod = require('../fixtures/authoring/building-special-gathering.json');
const schoolMod = require('../fixtures/authoring/building-special-school.json');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'data/buildings_late_antique.js', 'data/buildings_early_medieval.js', 'data/buildings_high_medieval.js', 'data/buildings_landmarks.js',
  'js/fortifications.js', 'js/building_operations.js', 'js/actions.js', 'js/armies.js', 'js/travel.js',
  'js/events.js', 'js/day_phases.js', 'js/ui_modals.js', 'js/lordships.js', 'js/technology.js',
  'js/treasury.js', 'js/mods.js', 'js/save.js', 'js/save_v4.js', 'js/i18n.js',
  'data/events_works_technology.js', 'data/technology.js', 'data/travel.js', 'data/units.js',
  'data/map_data.js', 'data/cultures.js'
]);

const MODS = [unitMod, pilgrimageMod, gatheringMod, schoolMod];
const IDS = ['special_test_cavalry_estate', 'special_test_shrine', 'special_test_feast_hall',
  'special_test_games_field', 'special_test_school'];

/* All four JSON examples are imported at boot. The household rules its home,
   York and Toledo; every identity starts unmatched (English residents and a
   household of Norse traditional belief), so each building starts idle.
   window.specialStageYork later hands York and Toledo to a living AI realm
   of York whose ruler and realm faith match nothing yet. */
async function specialStart(page, info) {
  await openGameWithMods(page, info, MODS);
  await page.waitForFunction(function (ids) {
    return window.FB && FB.game && FB.game.bootReady && ids.every(function (id) { return !!FBDATA.buildings[id]; });
  }, IDS);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const s = FB.state, p = s.player, home = p.provinceId;
    p.tier = 4; p.provs = [home, 'york', 'toledo']; p.gold = 10000; p.liege = null;
    for (const pid of p.provs) {
      s.owner[pid] = s.holder[pid] = 'player';
      s.dev[pid] = 8;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    }
    FB.foundPlayerRealm(s);
    for (const pid of p.provs) {
      s.population.counties[pid].identity.culture = 'english';
      s.population.counties[pid].identity.religion = 'norse_pagan';
    }
    const me = s.chars[p.charId];
    me.culture = 'english';
    me.religion = 'norse_pagan';
    FB.invalidateSettlementLordships(s);
    FB.invalidateFortIndex();
    window.specialStageYork = function () {
      const state = FB.state, realm = state.realms.york;
      realm.alive = true; realm.liege = null;
      state.player.provs = state.player.provs.filter(function (pid) { return pid !== 'york' && pid !== 'toledo'; });
      for (const pid of ['york', 'toledo']) state.holder[pid] = state.owner[pid] = 'york';
      FB.invalidateSettlementLordships(state);
      const ruler = FB.materializeRealmRuler(state, 'york');
      if (!ruler) throw new Error('No living ruler for realm york');
      realm.religion = 'norse_pagan';
      ruler.religion = 'norse_pagan';
      return ruler;
    };
  });
}

test('the four JSON examples validate, malformed specials are refused purely, and a catalogue without them is unchanged',
  async function ({ page }, info) {
    await openGame(page, info);
    const validation = await page.evaluate(function (mods) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const valid = mods.map(function (mod) { return FB.mods.validate(mod); });
      const samples = [
        { mod:0, id:'special_test_cavalry_estate' }, { mod:1, id:'special_test_shrine' },
        { mod:2, id:'special_test_feast_hall' }, { mod:3, id:'special_test_school' }
      ];
      // Each change edits a copy of the sample's special, or returns a replacement.
      const cases = [
        [0, function () { return null; }], [0, function () { return []; }], [0, function () { return 'unit'; }],
        [0, function (s) { s.kind = 'relic'; }], [0, function (s) { s.unitClass = 'missing_class'; }],
        [0, function (s) { s.unitClass = 'mercs'; }], [0, function (s) { s.men = 0; }],
        [0, function (s) { s.men = 101; }], [0, function (s) { s.men = 1.5; }], [0, function (s) { s.extra = 1; }],
        [1, function (s) { s.faiths = []; }], [1, function (s) { s.faiths = ['missing_faith']; }],
        [1, function (s) { s.faiths = ['catholic', 'catholic']; }], [1, function (s) { s.goldPerVisitor = 0; }],
        [1, function (s) { s.goldPerVisitor = 3; }], [1, function (s) { s.goldCap = 21; }],
        [1, function (s) { delete s.goldCap; }],
        [2, function (s) { s.form = 'dance'; }], [2, function (s) { s.title = ''; }],
        [2, function (s) { s.text = new Array(602).join('x'); }], [2, function (s) { s.text = { christian:'No default.' }; }],
        [2, function (s) { s.choices = s.choices.slice(0, 1); }],
        [2, function (s) { s.choices = s.choices.concat([{ label:'Four.' }]); }],
        [2, function (s) { s.choices[0].fame = 1; }], [2, function (s) { s.choices[0].gold = -61; }],
        [2, function (s) { s.choices[1].piety = 21; }], [2, function (s) { delete s.choices[2].label; }],
        [3, function (s) { s.edu = 0; }], [3, function (s) { s.edu = 0.3; }], [3, function (s) { s.faiths = ['catholic']; }]
      ];
      const faults = cases.map(function (row) {
        const sample = samples[row[0]];
        const copy = JSON.parse(JSON.stringify(mods[sample.mod].buildings[sample.id].special));
        const replaced = row[1](copy);
        const candidate = JSON.parse(JSON.stringify(mods[sample.mod]));
        candidate.buildings[sample.id].special = replaced === undefined ? copy : replaced;
        const table = Object.assign({}, FBDATA.buildings, candidate.buildings);
        function names(errors) {
          return errors.some(function (e) { return e.indexOf(sample.id + ' special') >= 0; });
        }
        return { detached:names(FB.mods.validate(candidate)), bundled:names(FB.validateBuildingData(table, true)) };
      });
      const fortId = FB.fortificationBuildingId(), fortTable = Object.assign({}, FBDATA.buildings);
      fortTable[fortId] = Object.assign({}, FBDATA.buildings[fortId], { special:mods[3].buildings.special_test_school.special });
      // Cultural special buildings and landmarks ship specials by design (7080698a, 18d40cdd).
      const cultural = {};
      ['late_antique', 'early_medieval', 'high_medieval', 'landmarks'].forEach(function (name) {
        Object.keys(FBDATA['buildings_' + name]).forEach(function (id) { cultural[id] = true; });
      });
      return { valid:valid, faults:faults, count:cases.length,
        fort:FB.validateBuildingData(fortTable, true).indexOf('Building ' + fortId + ' special cannot apply to the fortification.') >= 0,
        shipped:Object.keys(FBDATA.buildings).every(function (id) { return cultural[id] || FBDATA.buildings[id].special === undefined; }),
        pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, MODS);
    expect(validation.valid).toEqual([[], [], [], []]);
    expect(validation.count).toBe(30);
    expect(validation.faults).toEqual(Array(30).fill({ detached:true, bundled:true }));
    expect(validation).toMatchObject({ fort:true, shipped:true, pure:true });

    await startDeterministicGame(page);
    const plain = await page.evaluate(function () {
      const s = FB.state;
      FB.holdingList(s); // the household's lazy holdings list predates this feature
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const empty = ['unit', 'pilgrimage', 'gathering', 'school'].every(function (kind) {
        return FB.buildingSpecials(s, undefined, kind).length === 0 && FB.buildingSpecialSites(s, kind).length === 0;
      });
      const units = FB.buildingSpecialUnits(s, 'player').length, school = FB.buildingSchoolEducation(s);
      const pilgrims = FB.buildingPilgrimIncome(s).length;
      FB.buildingSpecialSeason(s, true, false);
      return { empty:empty, units:units, school:school, pilgrims:pilgrims,
        queued:(s.eventQueue || []).some(function (item) { return item.id === 'building_gathering'; }),
        pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    });
    expect(plain).toEqual({ empty:true, units:0, school:0, pilgrims:0, queued:false, pure:true });
  });

test('a unit building adds its men to the household and an AI realm host while active, once, under the class rules',
  async function ({ page }, info) {
    await specialStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], id = 'special_test_cavalry_estate';
      const york = s.population.counties.york.identity, toledo = s.population.counties.toledo.identity;
      function withoutTech(rid) {
        const list = FB.realmTechRecord(s, rid).completed;
        while (list.indexOf('cataphract_armor') >= 0) list.splice(list.indexOf('cataphract_armor'), 1);
        FB.invalidateTechBonuses();
        return list;
      }
      function place(rows) {
        for (const pid of ['york', 'toledo']) {
          s.buildings[pid] = rows[pid] || [];
          FB.invalidateBuildingIndex(s, pid);
        }
      }
      // Only the estate's own cataphract entry: a county match also adds its levy countyBonus.
      function read() {
        const c = FB.playerCompositionBreakdown(s);
        const entries = c.entries.filter(function (e) {
          return e.kind === 'building' && e.buildingId === id && e.unit === 'cataphract';
        });
        return { men:entries.reduce(function (sum, e) { return sum + e.amount; }, 0), entries:entries.length,
          cataphract:c.units.cataphract || 0, total:c.total };
      }
      const tech = withoutTech('player'), out = {};
      place({ york:[{ s:0, id:id }] });
      out.idle = read();
      me.religion = 'catholic';
      out.noTech = read();
      tech.push('cataphract_armor');
      FB.invalidateTechBonuses();
      out.ruler = read();
      place({});
      out.without = read();
      place({ york:[{ s:0, id:id }] });
      // The class's own date rule: an era the campaign is not in withholds the men.
      const unit = FBDATA.unitClasses.cataphract, eras = unit.eras;
      unit.eras = ['late_antique'];
      out.era = read();
      if (eras === undefined) delete unit.eras; else unit.eras = eras;
      me.religion = 'norse_pagan'; york.religion = 'catholic';
      out.county = read();
      // A second copy gives nothing twice; ruins give nothing.
      toledo.religion = 'catholic';
      place({ york:[{ s:0, id:id }], toledo:[{ s:0, id:id }] });
      out.twice = read();
      place({ york:[{ s:0, id:id, ruined:true }], toledo:[{ s:0, id:id, ruined:true }] });
      out.ruined = read();
      york.religion = 'norse_pagan'; toledo.religion = 'norse_pagan';
      place({ york:[{ s:0, id:id }] });
      out.idleAgain = read();

      // An AI realm's muster reads the same rows.
      const ruler = window.specialStageYork();
      place({ york:[{ s:0, id:id }], toledo:[{ s:0, id:id }] });
      const aiTech = withoutTech('york');
      out.aiIdle = FB.buildingSpecialUnits(s, 'york');
      ruler.religion = 'catholic';
      out.aiNoTech = FB.buildingSpecialUnits(s, 'york');
      aiTech.push('cataphract_armor');
      FB.invalidateTechBonuses();
      out.ai = FB.buildingSpecialUnits(s, 'york').map(function (row) {
        return { buildingId:row.buildingId, unitClass:row.unitClass, men:row.men };
      });
      out.household = read();
      return out;
    });
    const off = { men:0, entries:0 };
    expect(result.idle).toMatchObject(off);
    expect(result.noTech).toMatchObject(off);
    expect(result.ruler).toMatchObject({ men:20, entries:1 });
    // The estate adds exactly its men, on top of every other source.
    expect(result.ruler.cataphract - result.without.cataphract).toBe(20);
    expect(result.ruler.total - result.without.total).toBe(20);
    expect(result.era).toMatchObject(off);
    expect(result.county).toMatchObject({ men:20, entries:1 });
    expect(result.twice).toMatchObject({ men:20, entries:1 });
    expect(result.ruined).toMatchObject(off);
    expect(result.idleAgain).toMatchObject(off);
    expect(result.aiIdle).toEqual([]);
    expect(result.aiNoTech).toEqual([]);
    expect(result.ai).toEqual([{ buildingId:'special_test_cavalry_estate', unitClass:'cataphract', men:20 }]);
    expect(result.household).toMatchObject(off);
  });

test('a pilgrimage building opens the existing journey to its faith and pays its holder capped visitor gold each season',
  async function ({ page }, info) {
    await specialStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], home = p.provinceId, id = 'special_test_shrine';
      const special = FBDATA.buildings[id].special;
      function place(pid, rows) { s.buildings[pid] = rows; FB.invalidateBuildingIndex(s, pid); }
      function destination(pid) {
        return FB.travelDestinations(s, 'pilgrimage').some(function (d) { return d.destinationId === pid; });
      }
      function expected() {
        const visitors = FB.buildingPilgrimVisitors(s, special.faiths);
        return Math.min(special.goldCap, Math.round(visitors * special.goldPerVisitor * 100) / 100);
      }
      function cents(v) { return Math.round(v * 100) / 100; }
      const out = {};
      // The household holds two copies: one payment a season, shown in its breakdown.
      place(home, [{ s:0, id:id }]);
      place('toledo', [{ s:0, id:id }]);
      out.idleIncome = FB.buildingPilgrimIncome(s).length;
      let gold = p.gold;
      FB.buildingSpecialSeason(s, false, false);
      out.idlePaid = p.gold - gold;
      me.religion = 'catholic';
      const visitors = FB.buildingPilgrimVisitors(s, special.faiths);
      const convert = Object.keys(s.realms).sort().filter(function (rid) {
        const r = s.realms[rid], faith = r && r.alive ? FB.realmReligionId(s, rid) : null;
        return rid !== 'player' && faith && !FB.faithIsA(faith, 'catholic', s);
      })[0];
      s.realms[convert].religion = 'catholic';
      out.visitors = visitors;
      out.visitorDelta = FB.buildingPilgrimVisitors(s, special.faiths) - visitors;
      out.expected = expected();
      out.income = FB.buildingPilgrimIncome(s).map(function (row) {
        return { buildingId:row.buildingId, gold:row.gold, publicTreasury:row.publicTreasury };
      });
      gold = p.gold;
      FB.buildingSpecialSeason(s, false, false);
      out.paid = cents(p.gold - gold);
      out.line = FB.incomeBreakdown(s).gold.lines.filter(function (line) {
        return line.label.indexOf('Special Test Shrine: pilgrims') >= 0;
      }).map(function (line) { return line.amount; });
      // The cap holds however many realms send visitors.
      const per = special.goldPerVisitor;
      special.goldPerVisitor = 2;
      gold = p.gold;
      FB.buildingSpecialSeason(s, false, false);
      out.capped = cents(p.gold - gold);
      special.goldPerVisitor = per;
      place(home, [{ s:0, id:id, ruined:true }]);
      place('toledo', [{ s:0, id:id, ruined:true }]);
      gold = p.gold;
      FB.buildingSpecialSeason(s, false, false);
      out.ruinedPaid = p.gold - gold;
      place(home, []);
      place('toledo', []);

      // An AI realm holds the shrine in York: travel and its treasury follow the match.
      const ruler = window.specialStageYork();
      place('york', [{ s:0, id:id }]);
      FB.treasuryInitialize(s);
      function treasury() {
        const row = FB.treasuryPublicAccountSnapshot(s, 'york');
        return row ? row.gold : null;
      }
      out.account = treasury() !== null;
      out.aiIdleDestination = destination('york');
      let before = treasury();
      FB.buildingSpecialSeason(s, false, false);
      out.aiIdlePaid = treasury() - before;
      ruler.religion = 'catholic';
      out.aiDestination = destination('york');
      me.religion = 'orthodox';
      out.otherFaith = destination('york');
      me.religion = 'catholic';
      out.aiExpected = expected();
      before = treasury();
      FB.buildingSpecialSeason(s, false, false);
      out.aiPaid = cents(treasury() - before);
      place('york', [{ s:0, id:id, ruined:true }]);
      out.ruinedDestination = destination('york');
      place('york', [{ s:0, id:id }]);
      // The existing pilgrimage journey starts toward the building's county.
      out.started = !!FB.travelStart(s, 'pilgrimage', 'york', null);
      out.travel = p.travel ? { purpose:p.travel.purpose, destinationId:p.travel.destinationId } : null;
      return out;
    });
    expect(result).toMatchObject({ idleIncome:0, idlePaid:0, visitorDelta:1, ruinedPaid:0, account:true,
      aiIdleDestination:false, aiIdlePaid:0, aiDestination:true, otherFaith:false, ruinedDestination:false,
      started:true, travel:{ purpose:'pilgrimage', destinationId:'york' } });
    expect(result.visitors).toBeGreaterThan(0);
    expect(result.expected).toBeGreaterThan(0);
    expect(result.expected).toBeLessThanOrEqual(6);
    expect(result.income).toEqual([{ buildingId:'special_test_shrine', gold:result.expected, publicTreasury:false }]);
    expect(result.paid).toBe(result.expected);
    expect(result.line).toEqual([result.expected]);
    expect(result.capped).toBe(6);
    expect(result.aiExpected).toBeGreaterThan(0);
    expect(result.aiPaid).toBe(result.aiExpected);
  });

test('a gathering offers its data event once a year, applies one choice once, and stops when idle or ruined',
  async function ({ page }, info) {
    await specialStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], home = p.provinceId;
      const feast = 'special_test_feast_hall', games = 'special_test_games_field';
      const ev = FB.eventById('building_gathering'), viewer = p.charId;
      const phase = FB.dayPhases.list().filter(function (row) { return row.id === 'building.boundary'; })[0];
      function place(pid, rows) { s.buildings[pid] = rows; FB.invalidateBuildingIndex(s, pid); }
      // The daily phase at a new year, as the day loop runs it.
      function boundary() { phase.run(s, p, { seasonBoundary:true, newYear:true, game:{ observe:false } }); }
      function offers() {
        return (s.eventQueue || []).filter(function (item) { return item.id === 'building_gathering'; });
      }
      function offered() { return offers().map(function (item) { return item.ctx.gatheringBuildingId; }).sort(); }
      function offer(id) { return offers().filter(function (item) { return item.ctx.gatheringBuildingId === id; })[0]; }
      function clear() { s.eventQueue = (s.eventQueue || []).filter(function (item) { return item.id !== 'building_gathering'; }); }
      const out = {};
      place('york', [{ s:0, id:feast }]);
      place('toledo', [{ s:0, id:feast }]);
      place(home, [{ s:0, id:games }]);
      boundary();
      out.idleOffers = offers().length;
      me.religion = 'catholic';
      boundary();
      boundary();
      out.offers = offered();
      const ctx = offer(feast).ctx, gamesCtx = offer(games).ctx;
      out.text = { title:FB.eventText(s, viewer, ev, 'title', ctx), text:FB.eventText(s, viewer, ev, 'text', ctx),
        labels:[0, 1, 2].map(function (i) { return FB.eventText(s, viewer, ev, 'options.' + i + '.label', ctx); }) };
      out.gamesText = FB.eventText(s, viewer, ev, 'text', gamesCtx);
      out.status = ev.options.map(function (option) {
        const st = FB.eventOptionStatus(s, ev, option, ctx);
        return { visible:st.visible, ready:st.ready };
      });
      out.gamesVisible = ev.options.map(function (option) { return FB.eventOptionStatus(s, ev, option, gamesCtx).visible; });
      out.preview = FB.eventImpactAdapters.building_gathering_0.preview(s, ctx);
      // An unaffordable cost is shown with its reason and cannot be taken.
      p.gold = 10;
      const poor = FB.eventOptionStatus(s, ev, ev.options[0], ctx);
      out.poor = { visible:poor.visible, ready:poor.ready, reason:poor.reason,
        resolved:FB.resolveEventOption(s, ev, ev.options[0], ctx) !== false, gold:p.gold };
      p.gold = 10000;
      const before = { gold:p.gold, prestige:p.prestige, piety:p.piety };
      function delta() { return { gold:p.gold - before.gold, prestige:p.prestige - before.prestige, piety:p.piety - before.piety }; }
      out.resolved = FB.resolveEventOption(s, ev, ev.options[0], ctx) !== false;
      out.delta = delta();
      out.again = FB.resolveEventOption(s, ev, ev.options[1], ctx) !== false;
      out.afterAgain = delta();
      out.ledger = !!p.buildingGatherings && p.buildingGatherings[feast] === s.date.year;
      // The taken feast is not offered again this year; next year it is.
      clear();
      FB.buildingSpecialSeason(s, true, false);
      out.sameYear = offered();
      clear();
      s.date.year++;
      FB.buildingSpecialSeason(s, true, false);
      out.nextYear = offered();
      // Idle or ruined: the queued offer lapses and no new one comes.
      const lapsing = offer(feast).ctx;
      me.religion = 'norse_pagan';
      out.idleValid = FB.fns.building_gathering_valid(s, lapsing);
      out.idleResolved = FB.resolveEventOption(s, ev, ev.options[1], lapsing) !== false;
      clear();
      FB.buildingSpecialSeason(s, true, false);
      out.idleYear = offers().length;
      me.religion = 'catholic';
      place('york', [{ s:0, id:feast, ruined:true }]);
      place('toledo', [{ s:0, id:feast, ruined:true }]);
      place(home, [{ s:0, id:games, ruined:true }]);
      FB.buildingSpecialSeason(s, true, false);
      out.ruinedYear = offers().length;
      // Observation offers the household nothing.
      place('york', [{ s:0, id:feast }]);
      FB.buildingSpecialSeason(s, true, true);
      out.observed = offers().length;
      out.piety = p.piety - before.piety;
      place('york', []);
      place('toledo', []);
      place(home, []);

      // An AI ruler takes the first choice without a cost, once for two copies.
      const ruler = window.specialStageYork(), realm = s.realms.york;
      place('york', [{ s:0, id:feast }]);
      place('toledo', [{ s:0, id:feast }]);
      let piety = Number(ruler.piety) || 0;
      FB.buildingGatheringYear(s, false);
      out.aiIdle = (Number(ruler.piety) || 0) - piety;
      ruler.religion = 'catholic';
      piety = Number(ruler.piety) || 0;
      const station = Number(realm.stationPrestige) || 0;
      FB.buildingGatheringYear(s, false);
      out.ai = { piety:(Number(ruler.piety) || 0) - piety, prestige:(Number(realm.stationPrestige) || 0) - station,
        queued:offers().length };
      return out;
    });
    expect(result.idleOffers).toBe(0);
    expect(result.offers).toEqual(['special_test_feast_hall', 'special_test_games_field']);
    expect(result.text).toEqual({ title:'The Winter Feast',
      text:'The hall is swept and the long tables are set. Guests from across the county wait to see how generous their host will be.',
      labels:['Spare nothing for the guests.', 'Keep the feast modest and give thanks.', 'Ask each guest to bring a gift.'] });
    expect(result.gamesText).toBe('Young men gather on the field to run, wrestle and throw.');
    expect(result.status).toEqual([{ visible:true, ready:true }, { visible:true, ready:true }, { visible:true, ready:true }]);
    expect(result.gamesVisible).toEqual([true, true, false]);
    expect(result.preview).toEqual([{ type:'gold', amount:-20 }, { type:'prestige', amount:6 }]);
    expect(result.poor).toMatchObject({ visible:true, ready:false, resolved:false, gold:10 });
    expect(result.poor.reason).toContain('Requires');
    expect(result.resolved).toBe(true);
    expect(result.delta).toEqual({ gold:-20, prestige:6, piety:0 });
    expect(result.again).toBe(false);
    expect(result.afterAgain).toEqual(result.delta);
    expect(result.ledger).toBe(true);
    expect(result.sameYear).toEqual(['special_test_games_field']);
    expect(result.nextYear).toEqual(['special_test_feast_hall', 'special_test_games_field']);
    expect(result).toMatchObject({ idleValid:false, idleResolved:false, idleYear:0, ruinedYear:0, observed:0, piety:0 });
    expect(result.aiIdle).toBe(0);
    expect(result.ai).toEqual({ piety:3, prestige:0, queued:0 });
  });

test('a school teaches the holder’s children and opens a study journey only while active',
  async function ({ page }, info) {
    await specialStart(page, info);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], id = 'special_test_school';
      const york = s.population.counties.york.identity;
      function place(pid, rows) { s.buildings[pid] = rows; FB.invalidateBuildingIndex(s, pid); }
      function read() {
        const study = FB.travelDestinations(s, 'study').map(function (d) { return d.destinationId; });
        return { edu:Math.round(FB.holdingBonus(s, 'edu') * 1000) / 1000, school:FB.buildingSchoolEducation(s),
          york:study.indexOf('york') >= 0, toledo:study.indexOf('toledo') >= 0 };
      }
      const out = {};
      out.none = read();
      place('york', [{ s:0, id:id }]);
      out.idle = read();
      // The county alone matches: the school works and the household holds it.
      york.religion = 'catholic';
      out.county = read();
      place('toledo', [{ s:0, id:id }]);
      me.religion = 'catholic';
      out.twice = read();
      me.religion = 'norse_pagan';
      place('york', [{ s:0, id:id, ruined:true }]);
      place('toledo', []);
      out.ruined = read();
      // An AI realm's school takes outside students but teaches no household child.
      const ruler = window.specialStageYork();
      place('york', []);
      place('toledo', [{ s:0, id:id }]);
      ruler.religion = 'catholic';
      out.ai = read();
      out.started = !!FB.travelStart(s, 'study', 'toledo', null);
      out.travel = p.travel ? { purpose:p.travel.purpose, destinationId:p.travel.destinationId } : null;
      return out;
    });
    const base = result.none.edu, taught = Math.round((base + 0.1) * 1000) / 1000;
    expect(result.none).toMatchObject({ school:0, york:false, toledo:false });
    expect(result.idle).toEqual({ edu:base, school:0, york:false, toledo:false });
    expect(result.county).toEqual({ edu:taught, school:0.1, york:true, toledo:false });
    expect(result.twice).toEqual({ edu:taught, school:0.1, york:true, toledo:true });
    expect(result.ruined).toEqual({ edu:base, school:0, york:false, toledo:false });
    expect(result.ai).toEqual({ edu:base, school:0, york:false, toledo:true });
    expect(result).toMatchObject({ started:true, travel:{ purpose:'study', destinationId:'toledo' } });
  });

test('a saved offer survives reload once, and Building Works and the settlement sheet describe each special',
  async function ({ page }, info) {
    await specialStart(page, info);
    const result = await page.evaluate(function () {
      let s = FB.state;
      const feast = 'special_test_feast_hall';
      s.chars[s.player.charId].religion = 'catholic';
      s.buildings.york = [{ s:0, id:feast }, { s:0, id:'special_test_shrine' }];
      FB.invalidateBuildingIndex(s, 'york');
      FB.buildingGatheringYear(s, false);
      FB.save.restore(JSON.parse(FB.save.serialize()));
      s = FB.state;
      const ev = FB.eventById('building_gathering');
      const items = (s.eventQueue || []).filter(function (row) { return row.id === 'building_gathering'; });
      const ctx = items[0] && items[0].ctx;
      const valid = !!ctx && FB.fns.building_gathering_valid(s, ctx);
      const piety = s.player.piety;
      const resolved = !!ctx && FB.resolveEventOption(s, ev, ev.options[1], ctx) !== false;
      const again = !!ctx && FB.resolveEventOption(s, ev, ev.options[1], ctx) !== false;
      return { items:items.length, valid:valid, resolved:resolved, again:again, piety:s.player.piety - piety,
        sites:FB.buildingSpecialSites(s, 'pilgrimage').map(function (row) { return row.provinceId; }) };
    });
    expect(result).toEqual({ items:1, valid:true, resolved:true, again:false, piety:3, sites:['york'] });

    await page.evaluate(function () { FB.ui.showBuildings(FB.state.player.provinceId); });
    const card = function (id) { return page.locator('#gm-body [data-building-card="' + id + '"]'); };
    await expect(card('special_test_cavalry_estate')).toContainText('Special: +20');
    await expect(card('special_test_shrine')).toContainText('may make a pilgrimage here');
    await expect(card('special_test_feast_hall')).toContainText('each year its holder is offered a feast: The Winter Feast.');
    await expect(card('special_test_school')).toContainText('+10% yearly education chance');

    await page.evaluate(function () {
      const s = FB.state;
      s.chars[s.player.charId].religion = 'norse_pagan';
      s.population.counties.york.identity.religion = 'norse_pagan';
      FB.ui.showSettlement('york', 0);
    });
    await expect(card('special_test_shrine')).toContainText('Not working now, so its special effect is paused.');
    await expect(card('special_test_feast_hall')).toContainText('Not working now, so its special effect is paused.');
  });
