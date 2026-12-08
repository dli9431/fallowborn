'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const REGIONS = ['west', 'norse', 'insular', 'slavic_baltic', 'steppe', 'islamic', 'slave_soldiers',
  'byzantine', 'persia_caucasus', 'africa'];
dependsOnRuntime(__filename, [
  'index.html', 'js/rise_paths.js', 'js/lexicon.js', 'js/model.js', 'js/mods.js', 'js/schema.js',
  'js/station.js', 'data/cultures.js', 'data/lexicons.js', 'data/economy.js', 'data/technology.js'
].concat(REGIONS.map(function (region) { return 'data/rise_' + region + '.js'; })));
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { gameRoot } = require('../support/source-literals');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-path-' + name + '.json'), 'utf8');
}

test('path files load after the tables they name and join one table in file order',
  async function ({ page }, testInfo) {
    const html = fs.readFileSync(path.join(gameRoot, 'index.html'), 'utf8');
    function at(file) {
      const index = html.indexOf('<script src="' + file + '" defer>');
      expect(index, file + ' is loaded').toBeGreaterThan(-1);
      return index;
    }
    const order = ['data/cultures.js', 'data/lexicons.js', 'data/economy.js']
      .concat(REGIONS.map(function (region) { return 'data/rise_' + region + '.js'; }))
      .concat(['data/events_common.js'])
      .concat(REGIONS.concat('conversion').map(function (region) { return 'data/events_rise_' + region + '.js'; }))
      .concat(['data/bookmark_sources.js', 'js/station.js', 'js/rise_paths.js', 'js/mods.js']).map(at);
    expect(order).toEqual(order.slice().sort(function (a, b) { return a - b; }));

    await openGame(page, testInfo);
    const result = await page.evaluate(function (regions) {
      const declared = [];
      regions.forEach(function (region) {
        declared.push.apply(declared, Object.keys(FBDATA['risePaths_' + region]));
      });
      return { declared:declared, joined:Object.keys(FBDATA.risePaths),
        // Every date is published here, so each bundled path must name known ids.
        faults:FB.risePaths.catalogFaults(FBDATA, FBDATA.risePaths),
        review:FBDATA.techImpactReviews.features.rise_paths.mode };
    }, REGIONS);
    expect(result.joined).toEqual(result.declared);
    expect(result.faults).toEqual([]);
    expect(result.review).toBe('none');
  });

test('an empty table keeps the ordinary rank names at every starting date',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (starts) {
      const saved = FBDATA.risePaths, lex = FBDATA.lexicons, out = { wrong:[], checked:0 };
      FBDATA.risePaths = {};
      try {
        starts.forEach(function (id) {
          const bookmark = FB.bookmark(id), era = FB.bookmarkEra(bookmark);
          const ladder = lex.eras[era] && lex.eras[era].rank || lex.base.rank;
          ['m', 'f'].forEach(function (sex) {
            const me = { id:'e2e_player', sex:sex, religion:'catholic', culture:'frankish' };
            const s = { start:{ id:id, era:era, defaultGovernment:'territorial' }, date:bookmark.date,
              player:{ charId:me.id, tier:0, flags:{} }, chars:{ e2e_player:me }, realms:{} };
            for (let tier = 0; tier < 4; tier++) {
              const rank = FB.lexicon.rank(s, tier);
              out.checked++;
              if (rank.word !== ladder[sex][tier] || rank.source.indexOf('risePaths') === 0 ||
                  FB.risePaths.idFor(s, me) !== null) out.wrong.push([id, sex, tier, rank]);
            }
          });
        });
      } finally { FBDATA.risePaths = saved; }
      return out;
    }, STARTS);
    expect(result.wrong).toEqual([]);
    expect(result.checked).toBe(STARTS.length * 8);
  });

test('a JSON mod path follows culture, religion and year and leaves saved titles alone',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('shore'));
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state, me = s.chars[s.player.charId], out = {};
      function names() { return [0, 1, 2, 3].map(function (tier) { return FB.titleWordFor(s, tier); }); }
      function idOf(culture, religion) { return FB.risePaths.idFor(s, { culture:culture, religion:religion }); }
      me.culture = 'norse';
      me.religion = 'norse_pagan';
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      out.year = s.date.year;
      out.old = { id:FB.risePaths.idFor(s, me), names:names() };
      out.count = FB.titleWordFor(s, 4);
      out.child = idOf('shorefolk_example', 'norse_pagan');
      out.neighbors = [idOf('frankish', 'catholic'), idOf('frankish', 'norse_pagan'), idOf('norse', 'sunni'),
        idOf('no_such_culture', 'norse_pagan'), FB.risePaths.idFor(s, null)];
      // Another person's title reads their own culture and religion, not the player's.
      out.neighborTitle = FB.characterRankTitleSnapshot(s,
        { id:'e2e_neighbor', sex:'m', culture:'frankish', religion:'catholic' }, 3).word;
      const saved = JSON.parse(JSON.stringify(FB.rankTitleSnapshot(s, 3, 'Ribe')));
      out.savedSource = saved.titleLexicon;
      out.key = FB.lexicon.rankKey(saved.titleLexicon, saved.titleSex, saved.tier);
      // A conversion review can ask about a changed copy of the person.
      out.preview = FB.risePaths.idFor(s, Object.assign({}, me, { religion:'catholic' }));
      out.pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();

      me.religion = 'catholic';
      out.converted = { id:FB.risePaths.idFor(s, me), names:names() };
      s.date.year = 900;
      out.lastYear = FB.risePaths.idFor(s, me);
      s.date.year = 901;
      out.late = { id:FB.risePaths.idFor(s, me), names:names() };
      me.culture = 'frankish';
      out.left = { id:FB.risePaths.idFor(s, me), names:names() };
      FBDATA.risePaths = {};
      out.saved = FB.renderTitleSnapshot(saved);
      return out;
    });
    expect(result.year).toBe(867);
    expect(result.old).toEqual({ id:'shore_old_custom',
      names:['Bound maid', 'Shore farmwife', 'Hall guest', 'Ship lady'] });
    expect(result.count).toBe('Jarl');
    expect(result.child).toBe('shore_old_custom');
    expect(result.neighbors).toEqual([null, null, null, null, null]);
    expect(result.neighborTitle).toBe('Baron');
    expect(result.savedSource).toBe('risePaths.shore_old_custom');
    expect(result.key).toBe('risePath.shore_old_custom.rank.f.3.default');
    expect(result.preview).toBe('shore_new_custom');
    expect(result.pure).toBe(true);
    expect(result.converted).toEqual({ id:'shore_new_custom',
      names:['Tied tenant', 'Parish farmwife', 'Queen’s woman', 'Estate lady'] });
    expect(result.lastYear).toBe('shore_new_custom');
    expect(result.late).toEqual({ id:'shore_late_custom',
      names:['Cottar', 'Yeowoman', 'Harbor elder', 'Harbor lady'] });
    expect(result.left.id).toBe(null);
    expect(result.left.names[3]).toBe('Baroness');
    expect(result.saved).toBe('Ship lady of Ribe');
  });

test('priority, file order, tradition, career and household flag choose between JSON mod paths',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, fixtureText('guard'));
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      const npc = { id:'e2e_rider', culture:'magyar', religion:'tengri' };
      me.culture = 'turkic';
      out.career = FB.risePaths.idFor(s, Object.assign({}, me, { career:{ profession:'soldier' } }));
      out.tie = FB.risePaths.idFor(s, Object.assign({}, me, { career:{ profession:'merchant' } }));
      // A dated culture reads the tradition of its parent.
      out.dated = FB.risePaths.idFor(s, { culture:'mongol_1241', religion:'tengri' });
      out.npc = [FB.risePaths.idFor(s, npc)];
      npc.career = { profession:'soldier' };
      out.npc.push(FB.risePaths.idFor(s, npc));
      p.flags.court_guard_example = true;
      out.flag = [FB.risePaths.idFor(s, me), FB.risePaths.idFor(s, npc), FB.titleWordFor(s, 1)];
      me.culture = 'frankish';
      out.anyCulture = FB.risePaths.idFor(s, me);
      delete p.flags.court_guard_example;
      out.cleared = FB.risePaths.idFor(s, me);
      return out;
    });
    expect(result).toEqual({ career:'camp_rider', tie:'camp_first', dated:'camp_first',
      npc:['camp_first', 'camp_rider'], flag:['court_guard', 'camp_rider', 'Guardswoman'],
      anyCulture:'court_guard', cleared:null });
  });

test('invalid paths are refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (source) {
    const before = JSON.stringify(FBDATA.risePaths), sig = FB.mods.sig();
    function review(edit) {
      const mod = JSON.parse(source), row = mod.risePaths.shore_old_custom;
      edit(row, mod);
      return FB.mods.validate(mod).join(' ');
    }
    const out = {
      accepted:review(function () {}),
      dated:review(function (row) { row.selector.cultures = ['mongol_1241']; }),
      culture:review(function (row) { row.selector.cultures = ['no_such_culture']; }),
      faith:review(function (row) { row.selector.faiths = ['no_such_faith']; }),
      tradition:review(function (row) { row.selector.traditions = ['no_such_tradition']; }),
      career:review(function (row) { row.selector.career = 'no_such_career'; }),
      years:review(function (row) { row.selector.yearMin = 901; }),
      everyone:review(function (row) { row.selector = {}; }),
      field:review(function (row) { row.selector.eras = ['early_medieval']; }),
      names:review(function (row) { row.rank.f.pop(); }),
      blank:review(function (row) { row.rank.m[0] = ' '; }),
      priority:review(function (row) { delete row.priority; }),
      id:review(function (row, mod) { mod.risePaths.Shore = row; }),
      table:review(function (row, mod) { mod.risePaths = [row]; })
    };
    const pending = JSON.parse(source).risePaths;
    pending.shore_old_custom.selector.cultures = ['not_published_yet'];
    const candidate = Object.assign({}, FBDATA, { risePaths:pending });
    out.bundled = FB.risePaths.catalogFaults(candidate);
    out.unchanged = before === JSON.stringify(FBDATA.risePaths) && sig === FB.mods.sig();
    return out;
  }, fixtureText('shore'));
  const row = 'risePaths.shore_old_custom';
  expect(result.accepted).toBe('');
  expect(result.dated).toBe('');
  expect(result.culture).toContain(row + '.selector.cultures[0]');
  expect(result.faith).toContain(row + '.selector.faiths[0]');
  expect(result.tradition).toContain(row + '.selector.traditions[0]');
  expect(result.career).toContain(row + '.selector.career');
  expect(result.years).toContain(row + '.selector');
  expect(result.everyone).toContain(row + '.selector');
  expect(result.field).toContain(row + '.selector.eras');
  expect(result.names).toContain(row + '.rank.f');
  expect(result.blank).toContain(row + '.rank.m[0]');
  expect(result.priority).toContain(row + '.priority');
  expect(result.id).toContain('risePaths.Shore');
  expect(result.table).toContain('must be an object keyed by id');
  // A bundled path may wait for the dated source that declares its culture.
  expect(result.bundled).toEqual([]);
  expect(result.unchanged).toBe(true);
});

test('a single date opens while a bundled path names a culture of an unloaded date',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    const result = await page.evaluate(function () {
      const names = ['Bound', 'Free', 'Notable', 'Lord'];
      FBDATA.risePaths.e2e_dated = { priority:1, selector:{ cultures:['mongol_1241'] },
        rank:{ m:names, f:names } };
      const known = Object.prototype.hasOwnProperty.call(FBDATA.cultures, 'mongol_1241');
      const report = FB.bookmarkSources.prepareSetup('867');
      return { known:known, published:report.published, faults:FB.validateBookmark(FB.bookmark('867')) };
    });
    expect(result).toEqual({ known:false, published:true, faults:[] });
  });
