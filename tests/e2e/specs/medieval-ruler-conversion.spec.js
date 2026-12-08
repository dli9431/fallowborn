'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/religion.js', 'js/world.js', 'js/mods.js', 'js/bookmark_sources.js', 'js/schema.js',
  'js/systems.js', 'js/model.js', 'js/population.js', 'js/authority.js', 'js/agency.js', 'js/treasury.js',
  'js/ai_decisions.js', 'js/save.js', 'data/political_institutions.js', 'data/map_data.js', 'data/eras.js',
  'data/systems.js', 'data/cultures.js', 'data/bookmarks.js', 'data/ai_decisions.js', 'data/traits.js',
  'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const START_867 = { bookmark:'867', code:'CONVERT-867-serf-london-m-Osric' };
const CODE_476 = 'CONVERT-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian';

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/ruler-conversion-' + name + '.json'), 'utf8');
}

/* Page helpers. Every read goes through FB.state because a restored save
   replaces it. */
function installCourts() {
  const e2e = window.e2eCourts = {
    ruler:function (rid) { return FB.realmRulerCharacterSnapshot(FB.state, rid); },
    // An adult ruler at peace with every subject, vassal and spouse in one faith.
    stage:function (rid, faith, share, target) {
      const s = FB.state, r = s.realms[rid], c = e2e.ruler(rid), held = FB.realmHeldCounties(s, rid).slice();
      c.born = r.ruler.born = s.date.year - 35;
      c.religion = r.religion = faith;
      c.traits = [];
      FB.spousesSnapshot(s, c).forEach(function (person) { person.religion = faith; });
      FB.realmDirectVassals(s, rid).forEach(function (id) { s.realms[id].religion = faith; s.realms[id].favor = 50; });
      held.forEach(function (pid) {
        FB.convertCountyCommunity(s, pid, { kind:'faith', target:faith, rate:1 });
        if (share) FB.convertCountyCommunity(s, pid, { kind:'faith', target:target, rate:share });
      });
      FB.treasuryTransfer(s, null, rid, 500);
      return { atWar:FB.isRealmAtWar(s, rid), held:held.length };
    },
    anger:function (rid) {
      const s = FB.state, vassals = FB.realmDirectVassals(s, rid);
      vassals.forEach(function (id) { s.realms[id].favor = -60; });
      if (!vassals.length) FB.adjustCountySupport(s, s.realms[rid].capital, -80);
    },
    option:function (rid, target) {
      return FB.rulerConversionOptions(FB.state, rid).filter(function (row) { return row.targetId === target; })[0] || null;
    },
    // The first new year, reached directly.
    newYear:function () {
      FB.state.date.year++;
      FB.religionYear(FB.state);
    },
    records:function () {
      const ledger = FB.state.rulerFaithDecisions;
      return ledger ? ledger.conversions : {};
    },
    chance:function (value) { FBDATA.balance.rulerConversionDatedChance = value; }
  };
}

async function start867(page, testInfo) {
  await startParityGame(page, testInfo, START_867);
  await page.evaluate(installCourts);
}

test('a Norse court accepts Christianity and pays the ordinary price', async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts, s = FB.state;
    const staged = e.stage('denmark', 'norse_pagan', 0.25, 'catholic');
    const option = e.option('denmark', 'catholic'), quote = FB.rulerFaithConversionStatus(s, 'denmark', 'catholic');
    const r = s.realms.denmark, capital = r.capital, support = FB.countySupportBase(s, capital);
    const people = JSON.stringify(FB.countyCommunities(s, capital)), gold = FB.treasuryAvailable(s, 'denmark');
    const before = { rank:r.rank, liege:r.liege || null, held:FB.realmHeldCounties(s, 'denmark').join() };
    const opening = JSON.stringify(s), rng = FB.getRngState();
    e.chance(1);
    FB.religionYear(s);
    const dormant = opening === JSON.stringify(s) && rng === FB.getRngState();
    e.newYear();
    const row = quote.counties.filter(function (county) { return county.provinceId === capital; })[0];
    return { staged:staged.atWar, option:option, dormant:dormant, rng:rng === FB.getRngState(), quoteOk:quote.ok, quoteReason:quote.reason,
      faith:r.religion, ruler:e.ruler('denmark').religion, record:e.records().denmark, year:s.rulerFaithDecisions.lastAIYear,
      paid:Math.abs(gold - FB.treasuryAvailable(s, 'denmark') - quote.goldCost) < 0.01 && quote.goldCost >= 60,
      support:FB.countySupportBase(s, capital) - support === row.support && row.support < 0,
      unrest:(s.modifiers.county[capital] || []).some(function (m) { return m.id === 'zealot_unrest'; }),
      people:people === JSON.stringify(FB.countyCommunities(s, capital)),
      kept:JSON.stringify(before) === JSON.stringify({ rank:r.rank, liege:r.liege || null, held:FB.realmHeldCounties(s, 'denmark').join() }) };
  });
  expect(result.staged).toBe(false);
  expect(result.quoteReason).toBe('');
  expect(result.option).toMatchObject({ rowId:'latin_from_northern_custom', willing:true, threshold:24,
    reasons:{ neighbor:14, missionaries:12, subjects:10, overlord:0 }, resist:{ followers:6, court:0, zeal:0 } });
  expect(result).toMatchObject({ dormant:true, rng:true, quoteOk:true, faith:'catholic', ruler:'catholic',
    record:{ from:'norse_pagan', to:'catholic' }, year:868, paid:true, support:true, unrest:true, people:true, kept:true });
});

test('a steppe court accepts Islam through its subjects and missionaries', async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts;
    const staged = e.stage('volga_bulgaria', 'tengri', 0.5, 'sunni');
    const option = e.option('volga_bulgaria', 'sunni');
    e.chance(1);
    e.newYear();
    return { atWar:staged.atWar, option:option, faith:FB.state.realms.volga_bulgaria.religion, record:e.records().volga_bulgaria };
  });
  expect(result.option).toMatchObject({ rowId:'muslim_from_steppe_custom', willing:true,
    reasons:{ missionaries:14, subjects:20 }, resist:{ followers:4 } });
  expect(result).toMatchObject({ atWar:false, faith:'sunni', record:{ from:'tengri', to:'sunni' } });
});

test('a zealous ruler and a hostile court each refuse the same offer', async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts, s = FB.state, read = function () {
      const option = e.option('denmark', 'catholic');
      return { willing:option.willing, zeal:option.resist.zeal, court:option.resist.court };
    };
    e.stage('denmark', 'norse_pagan', 0.25, 'catholic');
    const open = read();
    e.ruler('denmark').traits = ['zealous'];
    const zealous = read();
    e.ruler('denmark').traits = [];
    e.anger('denmark');
    const hostile = read();
    e.chance(1);
    e.newYear();
    return { open:open, zealous:zealous, hostile:hostile, faith:s.realms.denmark.religion,
      recorded:!!e.records().denmark };
  });
  expect(result).toEqual({ open:{ willing:true, zeal:0, court:0 }, zealous:{ willing:false, zeal:20, court:0 },
    hostile:{ willing:false, zeal:0, court:20 }, faith:'norse_pagan', recorded:false });
});

test('the same seed gives the same conversions and weighing changes nothing', async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts;
    e.stage('denmark', 'norse_pagan', 0.25, 'catholic');
    e.stage('volga_bulgaria', 'tengri', 0.5, 'sunni');
    const state = JSON.stringify(FB.state), rng = FB.getRngState();
    Object.keys(FB.state.realms).forEach(function (rid) { FB.rulerConversionOptions(FB.state, rid); });
    const pure = state === JSON.stringify(FB.state) && rng === FB.getRngState();
    const saved = FB.save.serialize();
    e.chance(0.5);
    /* Seven new years, each from the same save, then all of them again after
       other work has drawn from the shared stream. */
    function run(otherDraws) {
      const years = [];
      for (let year = 868; year < 875; year++) {
        FB.save.restore(JSON.parse(saved));
        FB.state.date.year = year;
        for (let i = 0; i < otherDraws; i++) FB.rng();
        FB.religionYear(FB.state);
        const records = e.records();
        years.push(['denmark', 'volga_bulgaria'].map(function (rid) { return records[rid] ? records[rid].to : '-'; }).join());
      }
      return years;
    }
    return { pure:pure, first:run(0), second:run(3) };
  });
  expect(result.pure).toBe(true);
  expect(result.second).toEqual(result.first);
  // The draw really decides: at even odds neither court always or never turns.
  expect(new Set(result.first.map(function (row) { return row.split(',')[0]; }))).toEqual(new Set(['catholic', '-']));
  expect(new Set(result.first.map(function (row) { return row.split(',')[1]; }))).toEqual(new Set(['sunni', '-']));
});

test('the world’s own year weighs the dated courts once', async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts, s = FB.state, pass = FB.religionYear;
    let calls = 0;
    e.chance(1);
    // Most small courts open with less gold than the price, so fund the willing.
    const fiscal = FB.treasurySnapshot(s, {}).rows, willing = Object.keys(s.realms).sort().filter(function (rid) {
      return FB.rulerConversionOptions(s, rid).some(function (option) { return option.willing; });
    }), purses = willing.map(function (rid) {
      const option = FB.rulerConversionOptions(s, rid)[0], quote = FB.rulerFaithConversionStatus(s, rid, option.targetId), row = fiscal[rid];
      return { realm:rid, gold:Math.round(FB.treasuryAvailable(s, rid)), price:quote.goldCost, reason:quote.reason,
        season:row ? Math.round(10 * (row.income + row.duesIn - row.duesOut - row.upkeep - Math.max(0, row.government || 0))) / 10 : null };
    });
    willing.forEach(function (rid) { FB.treasuryTransfer(s, null, rid, 500); });
    s.date.year++; s.turn += 360;
    FB.religionYear = function () { calls++; return pass.apply(FB, arguments); };
    let year;
    try { year = FB.worldTick(s); } finally { FB.religionYear = pass; }
    const records = JSON.stringify(s.rulerFaithDecisions);
    pass(s);
    return { purses:purses, calls:calls, context:!!(year && year.courtMortalityHandled),
      stamped:(s.rulerFaithDecisions || {}).lastAIYear, converted:Object.keys(e.records()),
      once:records === JSON.stringify(s.rulerFaithDecisions) };
  });
  const text = '867 willing courts: ' + JSON.stringify(result.purses) + ' converted: ' + result.converted.join();
  testInfo.annotations.push({ type:'willing-courts-867', description:text });
  console.log(text);
  expect(result).toMatchObject({ calls:1, context:true, stamped:868, once:true });
  expect(result.converted.length).toBeGreaterThan(0);
});

test('conversion records survive a save and the loss of the realm',async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts;
    e.stage('denmark', 'norse_pagan', 0.25, 'catholic');
    const applied = FB.applyRulerFaithConversion(FB.state, 'denmark', 'catholic');
    const records = JSON.stringify(FB.state.rulerFaithDecisions), again = FB.applyRulerFaithConversion(FB.state, 'denmark', 'orthodox');
    const saved = JSON.parse(FB.save.serialize());
    FB.save.restore(saved);
    const preserved = records === JSON.stringify(FB.state.rulerFaithDecisions);
    const lost = JSON.parse(JSON.stringify(FB.state)), bad = JSON.parse(JSON.stringify(FB.state));
    delete lost.realms.denmark;
    bad.rulerFaithDecisions.conversions.denmark.to = 'norse_pagan';
    let rejected = false;
    try { FB.validateReligionInstitutionState(bad); } catch (error) { rejected = /rulerFaithDecisions/.test(error.message); }
    return { applied:applied, again:again, preserved:preserved, lost:FB.validateReligionInstitutionState(lost), rejected:rejected };
  });
  expect(result).toEqual({ applied:true, again:false, preserved:true, lost:true, rejected:true });
});

test('dates, cultures and the start’s own systems open and close the rows', async function ({ page }, testInfo) {
  await start867(page, testInfo);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts, s = FB.state, out = {};
    // A court with two much stronger independent neighbors.
    function powers(rid) {
      const top = FB.topRealm(s, rid), found = {};
      FB.realmHeldCounties(s, rid).forEach(function (pid) {
        Object.keys(FB.world.adj[pid] || {}).forEach(function (near) {
          const lord = s.owner[near] && FB.topRealm(s, s.owner[near]);
          if (lord && lord !== 'player' && lord !== top && s.realms[lord] && s.realms[lord].alive &&
              FB.realmStrength(s, lord) >= 1.5 * FB.realmStrength(s, top)) found[lord] = true;
        });
      });
      return Object.keys(found).sort();
    }
    const rid = Object.keys(s.realms).sort().filter(function (id) {
      return id !== 'player' && s.realms[id].alive && !s.realms[id].liege && e.ruler(id) && powers(id).length >= 2;
    })[0];
    const near = powers(rid), ids = function () {
      return FB.rulerConversionOptions(s, rid).map(function (row) { return row.targetId; }).sort();
    };
    e.stage(rid, 'tengri');
    e.ruler(rid).culture = 'khazar';
    near.forEach(function (id, i) { s.realms[id].religion = i ? 'orthodox' : 'sunni'; });
    out.khazar = ids();
    out.between = e.option(rid, 'jewish').reasons.between;
    near.forEach(function (id) { s.realms[id].religion = 'sunni'; });
    out.oneSide = e.option(rid, 'jewish').reasons.between;
    out.pressed = e.option(rid, 'sunni').reasons.neighbor;
    s.date.year = 739; out.y739 = ids().indexOf('jewish');
    s.date.year = 901; out.y901 = ids().indexOf('jewish');
    s.date.year = 867;
    e.ruler(rid).culture = 'turkic';
    out.turkic = ids();
    const table = FBDATA.bookmarks[s.start.id], old = table.systems;
    table.systems = Object.assign({}, old, { disable:(old && old.disable || []).concat('ruler_conversion') });
    out.disabled = ids();
    out.quote = FB.rulerFaithConversionStatus(s, rid, 'sunni').ok;
    e.chance(1);
    s.date.year = 868;
    const before = JSON.stringify(s);
    FB.religionYear(s);
    out.closed = before === JSON.stringify(s);
    table.systems = old;
    s.date.year = 867;
    out.reopened = ids();
    out.player = FB.rulerConversionOptions(s, 'player');
    return out;
  });
  expect(result).toEqual({ khazar:['east_syriac', 'jewish', 'orthodox', 'sunni'], between:24, oneSide:0, pressed:12,
    y739:-1, y901:-1, turkic:['east_syriac', 'orthodox', 'sunni'], disabled:[], quote:false, closed:true,
    reopened:['east_syriac', 'orthodox', 'sunni'], player:[] });
});

test('a Turkic court over Buddhist subjects may follow them only in its own time', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'711', scenario:'toledo_household_711', declaredOpening:true });
  await page.evaluate(installCourts);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts, s = FB.state, rid = 'kabul_shahi_711';
    e.stage(rid, 'tengri', 0.6, 'buddhist_711');
    e.ruler(rid).culture = 'turkic';
    const open = e.option(rid, 'buddhist_711');
    const muslim = (e.option(rid, 'umayyad_sunni_711') || {}).targetId || null;
    s.date.year = 740;
    const later = e.option(rid, 'umayyad_sunni_711');
    s.date.year = 871;
    return { open:open, muslim:muslim, later:later && later.rowId, closed:e.option(rid, 'buddhist_711') };
  });
  expect(result.open).toMatchObject({ rowId:'buddhist_turkic_courts', willing:true,
    reasons:{ missionaries:12, subjects:24 }, resist:{ followers:3 } });
  expect(result).toMatchObject({ muslim:null, later:'muslim_from_steppe_custom', closed:null });
});

test('late antique courts keep their own list, draws and records', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, { bookmark:'476', code:CODE_476 });
  const result = await page.evaluate(function () {
    const c = FB.realmRulerCharacterSnapshot(FB.state, 'italy'), realm = FB.state.realms.italy;
    c.born = realm.ruler.born = FB.state.date.year - 30;
    c.religion = realm.religion = FB.state.authority.governments.italy.eliteFaithId = 'homoian';
    FB.treasuryTransfer(FB.state, null, 'italy', 500);
    const saved = FB.save.serialize(), rows = FBDATA.rulerConversionTargets;
    FBDATA.balance.rulerConversionAIChance = 1;
    function year(table) {
      FBDATA.rulerConversionTargets = table;
      FB.save.restore(JSON.parse(saved));
      const read = FB.countyCommunities, start = FB.getRngState();
      let reads = 0;
      FB.countyCommunities = function () { reads++; return read.apply(FB, arguments); };
      try { FB.religionYear(FB.state); } finally { FB.countyCommunities = read; }
      return { ledger:JSON.stringify(FB.state.rulerFaithDecisions), rng:FB.getRngState(), drew:start !== FB.getRngState(), reads:reads };
    }
    const withRows = year(rows), without = year({});
    FBDATA.rulerConversionTargets = rows;
    FB.state.date.year = 700;
    const options = Object.keys(FB.state.realms).reduce(function (count, rid) {
      return count + FB.rulerConversionOptions(FB.state, rid).length;
    }, 0);
    return { list:FBDATA.rulerFaithTargets, withRows:withRows, without:without, options:options };
  });
  expect(result.list).toEqual(['nicene', 'homoian', 'chalcedonian', 'miaphysite']);
  expect(result.withRows).toEqual(result.without);
  expect(result.withRows.drew).toBe(true);
  expect(JSON.parse(result.withRows.ledger).lastAIYear).toBe(476);
  expect(result.options).toBe(0);
  testInfo.annotations.push({ type:'yearly-cost-476', description:'community reads before ' + result.without.reads +
    ', after ' + result.withRows.reads });
});

test('an imported river rule wins a court by its subjects alone', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, fixtureText('river'));
  await startPreparedParityGame(page, START_867);
  await page.evaluate(installCourts);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts;
    e.stage('denmark', 'norse_pagan', 0.1, 'river_rule_example');
    const few = e.option('denmark', 'river_rule_example');
    e.stage('denmark', 'norse_pagan', 0.2, 'river_rule_example');
    const many = e.option('denmark', 'river_rule_example');
    e.chance(0);
    e.newYear();
    return { few:few.willing, many:many, faith:FB.state.realms.denmark.religion,
      bundled:!!FBDATA.rulerConversionTargets.latin_from_northern_custom };
  });
  expect(result).toMatchObject({ few:false, faith:'river_rule_example', bundled:true,
    many:{ rowId:'river_court_example', willing:true, score:20, threshold:15, chance:1 } });
});

test('imported hill missions close a bundled row and answer a hostile court', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, fixtureText('hill'));
  await startPreparedParityGame(page, START_867);
  await page.evaluate(installCourts);
  const result = await page.evaluate(function () {
    const e = window.e2eCourts, s = FB.state;
    e.stage('denmark', 'norse_pagan', 0.05, 'orthodox');
    const culture = FB.realmCultureId(s, 'denmark'), early = e.option('denmark', 'orthodox');
    const latin = e.option('denmark', 'catholic');
    s.date.year = 868;
    const open = e.option('denmark', 'orthodox');
    e.anger('denmark');
    const hostile = e.option('denmark', 'orthodox');
    e.chance(0);
    FB.religionYear(s);
    const refused = s.realms.denmark.religion;
    FB.adjustCountySupport(s, s.realms.denmark.capital, 200);
    e.stage('denmark', 'norse_pagan', 0.05, 'orthodox');
    e.newYear();
    const bad = FB.rulerConversionTargetFaults({
      unknown_faith:{ faiths:['missing_faith'], reasons:{ subjects:1 } },
      unknown_culture:{ faiths:['catholic'], cultures:['missing_culture'], reasons:{ subjects:1 } },
      reversed_years:{ faiths:['catholic'], yearMin:900, yearMax:800, reasons:{ subjects:1 } },
      no_reason:{ faiths:['catholic'], reasons:{} },
      strange_reason:{ faiths:['catholic'], reasons:{ weather:5 } },
      sure_thing:{ faiths:['catholic'], reasons:{ subjects:1 }, chance:2 }
    });
    return { culture:culture, early:early && early.rowId, latin:latin, open:open.rowId, willing:open.willing,
      hostile:hostile.rowId === 'hill_mission_example' && hostile.willing, refused:refused,
      faith:s.realms.denmark.religion, bad:bad, good:FB.rulerConversionTargetFaults(FBDATA.rulerConversionTargets) };
  });
  expect(result).toMatchObject({ culture:'norse', early:'greek_from_northern_custom', latin:null,
    open:'hill_mission_example', willing:true, hostile:false, refused:'norse_pagan', faith:'orthodox', good:[] });
  ['unknown_faith', 'unknown_culture', 'reversed_years', 'no_reason', 'strange_reason', 'sure_thing'].forEach(function (id) {
    expect(result.bad.join(' ')).toContain('rulerConversionTargets.' + id);
  });
});

/* The yearly work before and after. The old gate never entered the pass in
   these campaigns. Counts are published, never timed against a limit. */
[
  { bookmark:'711', scenario:'toledo_household_711', declaredOpening:true },
  { bookmark:'800', scenario:'aachen_household_800', declaredOpening:true },
  START_867,
  { bookmark:'1066', code:'CONVERT-1066-serf-london-m-Osric' },
  { bookmark:'1204', scenario:'constantinople_household_1204', declaredOpening:true }
].forEach(function (journey) {
  test(journey.bookmark + ' weighs only the courts a dated row can reach', async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, journey);
    const result = await page.evaluate(function () {
      const s = FB.state, counts = {}, read = FB.countyCommunities, timing = FB.game._fastForwardTiming;
      s.date.year++;
      const state = JSON.stringify(s), rng = FB.getRngState();
      FBDATA.balance.rulerConversionDatedChance = 0;
      function measure(work) {
        let reads = 0;
        FB.countyCommunities = function () { reads++; return read.apply(FB, arguments); };
        try { work(); } finally { FB.countyCommunities = read; }
        const started = performance.now();
        for (let i = 0; i < 10; i++) work();
        return { reads:reads, ms:Math.round((performance.now() - started) * 10) / 100 };
      }
      const before = measure(function () { if (FB.systemAvailable(s, 'ruler_conversion')) FB.religionYear(s); });
      FB.game._fastForwardTiming = { count:function (label, amount) { counts[label.split(' ').pop()] = amount; } };
      let after;
      try { after = measure(function () { FB.religionYear(s); }); }
      finally { if (timing) FB.game._fastForwardTiming = timing; else delete FB.game._fastForwardTiming; }
      const courts = [];
      Object.keys(s.realms).sort().forEach(function (rid) {
        const best = FB.rulerConversionOptions(s, rid)[0];
        if (best) courts.push({ text:rid + '>' + best.targetId + '=' + best.score, score:best.score });
      });
      courts.sort(function (a, b) { return b.score - a.score; });
      return { before:before, after:after, counts:counts, realms:Object.keys(s.realms).filter(function (id) { return s.realms[id].alive; }).length,
        pure:state === JSON.stringify(s) && rng === FB.getRngState(),
        courts:courts.slice(0, 14).map(function (row) { return row.text; }) };
    });
    const text = journey.bookmark + ' yearly conversion cost: ' + JSON.stringify(result);
    testInfo.annotations.push({ type:'yearly-cost-' + journey.bookmark, description:text });
    console.log(text);
    expect(result.pure).toBe(true);
    expect(result.before.reads).toBe(0);
    expect(result.counts.weighed).toBeGreaterThan(0);
    expect(result.counts.weighed).toBeLessThan(result.realms);
    expect(result.counts.quotes).toBe(0);
  });
});
