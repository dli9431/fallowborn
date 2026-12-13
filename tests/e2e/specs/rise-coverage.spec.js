'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_paths.js', 'js/rise_freedom.js', 'js/rise_herds.js', 'js/rise_followers.js', 'js/progression.js',
  'js/station.js', 'js/governments.js', 'js/lexicon.js', 'js/starts.js', 'data/rise_west.js', 'data/rise_norse.js',
  'data/rise_insular.js', 'data/rise_slavic_baltic.js', 'data/rise_steppe.js', 'data/rise_islamic.js',
  'data/rise_byzantine.js', 'data/rise_persia_caucasus.js', 'data/rise_africa.js', 'data/rise_slave_soldiers.js',
  'data/cultures.js', 'data/economy.js', 'data/eras.js', 'data/government_ladders.js', 'data/government_rollout.js',
  'data/map_data.js', 'data/counties.js', 'data/bookmarks.js',
  // Church lordships rule English and German counties from 1096.
  'data/bookmark_church_rulers.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

/* The path of every people that is the principal one in at least three
   counties, for each start. "none" lists peoples who use the ordinary rules. */
const EXPECTED = require('../fixtures/rise-coverage.json');
const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* Reads the next step of a household of each county's principal people, once
   for each ruler's government and religion that people lives under. Every
   answer comes from a shallow copy of the campaign. */
function survey() {
  const s = FB.state, P = FB.risePaths, seen = {}, homes = {}, paths = {}, rewards = {};
  const out = { faults:[], counties:0, homes:0, stuck:[] };
  const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();

  function view(county, culture, religion, rank, sex) {
    const copy = Object.assign({}, s), p = copy.player = Object.assign({}, s.player);
    copy.chars = Object.assign({}, s.chars);
    copy.chars[p.charId] = Object.assign({}, s.chars[p.charId], { culture:culture, religion:religion, sex:sex, station:rank });
    Object.assign(p, { tier:rank, provinceId:county, liege:null, travel:null });
    delete p.riseReward;
    copy.realms = Object.assign({}, s.realms);
    delete copy.realms.player;
    copy.roles = {};
    return copy;
  }
  // Some work of this kind that a woman of this rank may take up at this date.
  function worksAs(role, rank) {
    return Object.keys(FBDATA.careers).some(function (id) {
      const career = FBDATA.careers[id];
      return career.role === role && !career.maleOnly && (career.tierMin || 0) <= rank && FB.contentPeriodEnabled(s, career);
    });
  }
  // Battles are won by soldiers, and soldiers, clerics and officeholders are men.
  function womanMay(need, rank) {
    return need.sex !== 'm' && !need.battles && !need.office && !need.religiousRank &&
      (!need.roles || need.roles.some(function (role) { return worksAs(role, rank); }));
  }

  Object.keys(FB.world.byId).forEach(function (county) {
    const province = FB.world.byId[county];
    if (province.wasteland || !province.culture || !province.religion || !(s.holder[county] || s.owner[county])) return;
    const pair = province.culture + '/' + province.religion;
    out.counties++;
    homes[pair] = (homes[pair] || 0) + 1;
    const ruler = P.ruler(view(county, province.culture, province.religion, 1, 'm'));
    const key = [pair, ruler.formId, ruler.faiths.join('+')].join(' ');
    if (seen[key]) return;
    seen[key] = true;
    out.homes++;
    function fault(rank, text) { out.faults.push([key, county, rank, text].join(' | ')); }

    [0, 1, 2].forEach(function (rank) {
      const now = view(county, province.culture, province.religion, rank, 'm');
      const path = P.idFor(now, now.chars[now.player.charId]), climb = P.climb(now, true);
      const all = P.routes(now), rule = P.step(now) ? null : FB.station.promotion(now.player, now);
      if (paths[pair] !== undefined && paths[pair] !== path) fault(rank, 'another path: ' + path);
      paths[pair] = path;
      ['m', 'f'].forEach(function (sex) {
        const names = P.names(view(county, province.culture, province.religion, rank, sex));
        if (path ? !names || names.length !== 4 || !names.every(Boolean) : names) fault(rank, 'rank words ' + sex);
      });
      climb.routes.forEach(function (row) {
        if (row.closed && !(row.checks.length === 1 && row.checks[0].text)) fault(rank, row.id + ' is closed without a reason');
      });
      if (climb.next === null) {
        if (!climb.note) fault(rank, 'no next rank and no reason');
        out.stuck.push(key + ' ' + rank);
        if (rank === 2) rewards[path + ' ' + ruler.formId] = 'no rank 3';
        return;
      }
      const open = climb.routes.filter(function (row) { return !row.closed; });
      if (!open.length) fault(rank, 'no way to the next rank');
      const hers = open.filter(function (row) {
        if (row.kind !== 'standing') return row.kind !== 'command';
        const route = !rule && all.routes.filter(function (item) { return item.id === row.id; })[0];
        return womanMay(rule ? rule.paths[Number(row.id.split('_')[1]) - 1] : route.def.requires, rank);
      });
      if (!hers.length) fault(rank, 'no way for a woman among ' + open.map(function (row) { return row.id; }).join(', '));
      if (rank !== 2) return;
      const asks = !rule && open.some(function (row) { return row.kind === 'standing'; });
      if (asks && !climb.reward) fault(rank, 'a route without a lordship');
      rewards[path + ' ' + ruler.formId] = climb.reward || 'ordinary ' + (rule ? rule.route : 'barony');
    });
  });

  out.pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
  out.loaded = Object.keys(FBDATA.risePaths);
  out.rewards = rewards;
  out.major = {};
  Object.keys(homes).forEach(function (pair) { if (homes[pair] >= 3) out.major[pair] = paths[pair] || 'none'; });
  return out;
}

function grouped(major) {
  const out = {};
  Object.keys(major).sort().forEach(function (pair) { (out[major[pair]] = out[major[pair]] || []).push(pair); });
  return out;
}

for (const start of STARTS) {
  test('every people of ' + start + ' has a way up, open to women too, and a ruler who rewards it or a reason',
    async function ({ page }, testInfo) {
      await beginBookmark(page, testInfo, start);
      const result = await page.evaluate(survey);
      console.log('RISE-COVERAGE ' + start + ' ' + JSON.stringify({ counties:result.counties, homes:result.homes,
        stuck:result.stuck, rewards:result.rewards, paths:grouped(result.major) }));
      expect(result.faults).toEqual([]);
      expect(result.pure).toBe(true);
      expect(result.homes).toBeGreaterThan(0);

      // A path that this build does not load cannot be chosen, so its peoples are not compared.
      const wanted = {}, found = {}, rows = EXPECTED[start];
      Object.keys(rows).forEach(function (path) {
        rows[path].forEach(function (pair) { wanted[pair] = path; });
      });
      Object.keys(result.major).forEach(function (pair) {
        if (!wanted[pair] || wanted[pair] === 'none' || result.loaded.includes(wanted[pair])) found[pair] = result.major[pair];
        else delete wanted[pair];
      });
      expect(found).toEqual(wanted);
    });
}
