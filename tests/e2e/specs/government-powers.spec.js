'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_powers.js', 'js/governments.js', 'js/mods.js',
  'js/schema.js', 'js/world.js', 'js/model.js', 'js/starts.js',
  'data/government_powers.js', 'data/government_powers_kings.js', 'data/government_powers_church.js',
  'data/events_early_kings.js', 'data/events_church_rulers.js', 'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { engineSources, gameRoot } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/government-powers-' + name + '.json'), 'utf8');
}

/* The table ships without a power of its own. Register two the way a later
   engine script does: at load, right after the owning module. */
const TEST_POWERS = "\nFB.governmentPowers.register('test_gift_hall', { numbers:{" +
  " seats:{ type:'integer', min:1, max:100 }, share:{ type:'number', min:0, max:1, optional:'absent' } } });\n" +
  "FB.governmentPowers.register('test_moot', { numbers:{ days:{ type:'integer', min:1, max:360 } } });\n";

async function registerTestPowers(page) {
  const body = fs.readFileSync(path.join(gameRoot, 'js', 'government_powers.js'), 'utf8') + TEST_POWERS;
  await page.route('**/js/government_powers.js*', function (route) {
    return route.fulfill({ contentType:'application/javascript; charset=utf-8', body:body });
  });
}

async function observeMarsh(page) {
  await page.evaluate(function () {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark('marsh_powers_world', null, function (error) { if (error) reject(error); else resolve(); });
    });
  });
  await page.evaluate(function () {
    FB.game.pending = { seed:'MARSH-POWERS' };
    if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
    FB.game.setPaused(true);
  });
}

/* The ids of every FBDATA table, collected as content-id-ratchet.spec.js does. */
function collectDataIds() {
  function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
  const out = {};
  function walk(name, value, depth) {
    if (Array.isArray(value)) {
      out[name] = value.filter(function (row) { return plain(row) && typeof row.id === 'string'; })
        .map(function (row) { return row.id; });
      return;
    }
    if (!plain(value)) return;
    const keys = Object.keys(value);
    if (!keys.length) return;
    if (keys.every(function (key) { return plain(value[key]); })) { out[name] = keys; return; }
    if (depth >= 2) return;
    keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
  }
  Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
  return out;
}

test('the bundled table and files load in order, and reading a bundled start changes nothing',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const catalogue = await page.evaluate(function () {
      const order = Array.from(document.scripts).map(function (script) {
        return (script.getAttribute('src') || '').split('?')[0];
      });
      return { order:order,
        faults:FB.governmentPowers.faults(FBDATA.governmentPowers),
        governments:FB.governments.validate(),
        review:FBDATA.techImpactReviews.features.government_powers.mode };
    });
    expect(catalogue.faults).toEqual([]);
    expect(catalogue.governments).toEqual([]);
    expect(catalogue.review).toBe('none');
    const at = function (src) {
      expect(catalogue.order, src).toContain(src);
      return catalogue.order.indexOf(src);
    };
    expect(at('data/government_powers.js')).toBeGreaterThan(at('data/technology.js'));
    expect(at('data/government_powers_kings.js')).toBeGreaterThan(at('data/government_powers.js'));
    expect(at('data/government_powers_church.js')).toBeGreaterThan(at('data/government_powers.js'));
    expect(at('data/events_early_kings.js')).toBeGreaterThan(at('data/events_common.js'));
    expect(at('data/events_church_rulers.js')).toBeGreaterThan(at('data/events_common.js'));
    expect(at('js/government_powers.js')).toBeGreaterThan(at('js/governments.js'));

    // The new engine file quotes no content id that lacks a review.
    const tables = await page.evaluate(collectDataIds);
    const allowlist = require('../fixtures/engine-ids/content-id-allowlist.json');
    const ignored = allowlist.ignoredTables.map(function (row) { return row.table; });
    const ids = new Set();
    Object.keys(tables).forEach(function (name) {
      if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
      tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) ids.add(id); });
    });
    const quoted = [];
    quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_powers.js'; }))
      .forEach(function (count, key) {
        const id = key.split('\n')[1];
        if (ids.has(id)) quoted.push(id);
      });
    expect(quoted).toEqual([]);

    await startDeterministicGame(page);
    const read = await page.evaluate(function () {
      FB.game.setPaused(true);
      const s = FB.state;
      const before = [JSON.stringify(s), FB.getRngState(), FB.getUidCounter()];
      let realms = 0;
      Object.keys(s.realms).forEach(function (id) {
        FB.governmentPowers.forRealm(s, id);
        if (s.realms[id].alive) realms++;
      });
      return { realms:realms,
        same:JSON.stringify(before) === JSON.stringify([JSON.stringify(s), FB.getRngState(), FB.getUidCounter()]),
        unknown:[FB.governmentPowers.forRealm(s, 'no_such_realm'), FB.governmentPowers.forRealm(s, null),
          FB.governmentPowers.get(s, 'player', 'no_such_power')] };
    });
    expect(read.realms).toBeGreaterThan(10);
    expect(read.same).toBe(true);
    expect(read.unknown).toEqual([{}, {}, null]);
  });

test('a fictional realm holds its power, its neighbor does not, and conversion, a new ruler, government and year change the answer',
  async function ({ page }, testInfo) {
    await registerTestPowers(page);
    await openGameWithMods(page, testInfo, fixtureText('marsh'));
    await observeMarsh(page);
    const result = await page.evaluate(function () {
      const P = FB.governmentPowers, s = FB.state, court = 'marsh_court', out = {};
      function read(id) { return JSON.parse(JSON.stringify(P.forRealm(s, id))); }
      // As a public conversion does: the realm and its ruler's person.
      function convert(id, faith) {
        s.realms[id].religion = faith;
        const person = FB.realmRulerCharacterSnapshot(s, id);
        if (person) person.religion = faith;
      }
      function crown(culture, name) {
        const c = FB.makeCharacter(s, { name:name, sex:'m', born:1070, culture:culture, religion:'catholic' });
        if (!FB.assignRealmRulerCharacter(s, court, c.id, { replaceAuthored:true })) throw new Error('No new ruler.');
      }

      const before = [JSON.stringify(s), FB.getRngState(), FB.getUidCounter()];
      out.start = [read(court), read('marsh_neighbor'), read('marsh_outer')];
      const first = P.forRealm(s, court);
      out.cached = P.forRealm(s, court) === first;
      out.readOnly = [Object.isFrozen(first), Object.isFrozen(first.test_gift_hall.numbers)];
      out.pure = JSON.stringify(before) === JSON.stringify([JSON.stringify(s), FB.getRngState(), FB.getUidCounter()]);

      convert(court, 'sunni');
      out.converted = read(court);
      convert(court, 'catholic');
      out.returned = read(court);

      crown('frankish', 'Torben');
      out.foreignRuler = read(court);
      crown('german', 'Konrad');
      out.germanRuler = read(court);

      const government = s.authority.governments[court], formId = government.formId;
      government.formId = 'territorial';
      out.otherGovernment = read(court);
      government.formId = formId;

      s.date.year = 1111;
      out.later = [read(court), read('marsh_neighbor')];
      s.date.year = 1100;
      out.again = [read(court), read('marsh_neighbor')];

      s.realms[court].alive = false;
      out.gone = read(court);
      return out;
    });
    const hall = { test_gift_hall:{ rowId:'marsh_gift_hall', numbers:{ seats:12, share:0.25 } } };
    expect(result.start).toEqual([hall, {}, { test_moot:{ rowId:'marsh_turkic_moot', numbers:{ days:90 } } }]);
    expect(result.cached).toBe(true);
    expect(result.readOnly).toEqual([true, true]);
    expect(result.pure).toBe(true);
    expect(result.converted).toEqual({});
    expect(result.returned).toEqual(hall);
    expect(result.foreignRuler).toEqual({});
    expect(result.germanRuler).toEqual(hall);
    expect(result.otherGovernment).toEqual({});
    expect(result.later).toEqual([{}, { test_moot:{ rowId:'marsh_spare_moot', numbers:{ days:30 } } }]);
    expect(result.again).toEqual([hall, {}]);
    expect(result.gone).toEqual({});
  });

test('a second JSON mod changes, outranks and removes rows, and bad rows are refused without effect',
  async function ({ page }, testInfo) {
    await registerTestPowers(page);
    await openGameWithMods(page, testInfo, [fixtureText('marsh'), fixtureText('hill')]);
    const checked = await page.evaluate(function () {
      const live = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      const out = { accepted:[] };
      function refused(label, candidate) {
        const errors = FB.mods.validate(candidate);
        if (!errors.length || errors.join(' ').indexOf('governmentPowers') < 0) out.accepted.push([label, errors]);
      }
      const good = { power:'test_moot', realms:['marsh_court'], numbers:{ days:10 } };
      const rows = {
        notObject:[], unknownPower:Object.assign({}, good, { power:'no_such_power' }),
        noNumbers:{ power:'test_moot', realms:['marsh_court'] },
        highNumber:Object.assign({}, good, { numbers:{ days:361 } }),
        textNumber:Object.assign({}, good, { numbers:{ days:'ten' } }),
        extraNumber:Object.assign({}, good, { numbers:{ days:10, seats:1 } }),
        nobody:{ power:'test_moot', yearMin:900, numbers:{ days:10 } },
        emptyList:Object.assign({}, good, { cultures:[] }),
        unknownField:Object.assign({}, good, { counties:['marsh_ford'] }),
        unknownRealm:Object.assign({}, good, { realms:['no_such_realm'] }),
        unknownGovernment:Object.assign({}, good, { governments:['no_such_form'] }),
        unknownCulture:Object.assign({}, good, { cultures:['no_such_culture'] }),
        unknownTradition:Object.assign({}, good, { traditions:['no_such_group'] }),
        unknownFaith:Object.assign({}, good, { faiths:['no_such_faith'] }),
        backwardYears:Object.assign({}, good, { yearMin:1200, yearMax:1100 }),
        priority:Object.assign({}, good, { priority:-1 })
      };
      Object.keys(rows).forEach(function (label) {
        refused(label, { governmentPowers:{ broken_row:rows[label] } });
      });
      refused('list', { governmentPowers:[good] });
      refused('removesNothing', { governmentPowers:{ marsh_turkic_moot:null } });
      out.good = FB.mods.validate({ governmentPowers:{ extra_row:good, marsh_spare_moot:null } });
      out.event = FB.mods.validate({ eventPacks:{ powers_broken:{ eras:['high_medieval'] } }, events:[{
        id:'powers_broken_event', pack:'powers_broken', title:'A hall', text:'The hall is quiet.',
        trigger:{ state:[{ reader:'realm_power', args:{ of:'own', power:'no_such_power' } }] },
        options:[{ label:'Sit down.', effects:{} }] }] }).length;
      out.pure = live === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
      const duplicate = [], untyped = [];
      try { FB.governmentPowers.register('test_moot', {}); } catch (error) { duplicate.push(error.message); }
      try { FB.governmentPowers.register('test_untyped', { numbers:{ days:{} } }); }
      catch (error) { untyped.push(error.message); }
      out.registration = [duplicate.length, untyped.length];
      out.rows = Object.keys(FBDATA.governmentPowers).filter(function (id) { return /^(marsh|hill)_/.test(id); }).sort();
      return out;
    });
    expect(checked.accepted).toEqual([]);
    expect(checked.good).toEqual([]);
    expect(checked.event).toBeGreaterThan(0);
    expect(checked.pure).toBe(true);
    expect(checked.registration).toEqual([1, 1]);
    expect(checked.rows).toEqual(['hill_west_hall', 'marsh_gift_hall', 'marsh_spare_moot']);

    await observeMarsh(page);
    const result = await page.evaluate(function () {
      const P = FB.governmentPowers, s = FB.state;
      function read() {
        return ['marsh_court', 'marsh_neighbor', 'marsh_outer'].map(function (id) {
          return JSON.parse(JSON.stringify(P.forRealm(s, id)));
        });
      }
      const first = read();
      s.date.year = 1101;
      return { first:first, next:read() };
    });
    const west = { test_gift_hall:{ rowId:'hill_west_hall', numbers:{ seats:30 } } };
    const plain = { test_gift_hall:{ rowId:'marsh_gift_hall', numbers:{ seats:4 } } };
    expect(result.first).toEqual([west, west, {}]);
    expect(result.next).toEqual([plain, plain, {}]);
  });

test('a row naming an authored realm follows the player who rules it, and events read the power',
  async function ({ page }, testInfo) {
    await registerTestPowers(page);
    await openGameWithMods(page, testInfo, {
      name:'Frankish hall powers example',
      governmentPowers:{
        frankish_hall_example:{ power:'test_gift_hall', realms:['franks_493'], faiths:['germanic_pagan'],
          numbers:{ seats:40 } },
        frankish_synod_example:{ power:'test_moot', realms:['franks_493'], faiths:['nicene'], numbers:{ days:45 } }
      },
      eventPacks:{ powers_example:{ eras:['late_antique'] } },
      events:[{ id:'powers_example_hall', pack:'powers_example', title:'A full hall', text:'The hall is full.',
        trigger:{ state:[{ reader:'realm_power', args:{ of:'own', power:'test_gift_hall' } }] },
        options:[{ label:'Sit down.', effects:{} }] }]
    });
    await page.evaluate(function () {
      FBDATA.bookmarks['493'].hidden = false;
      FBDATA.startScenarios.find(function (row) { return row.id === 'clovis_493'; }).hidden = false;
    });
    const full = page.locator('#btn-choose-beginning');
    if (await full.isVisible()) await full.click();
    else await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill('CLOVIS-493-clovis_493-laon-m-Clovis-standard-0-frankish.germanic_pagan');
    await page.locator('#ng-seed').press('Enter');
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
    await page.getByRole('button', { name:'Begin', exact:true }).click();
    await expect(page.locator('#game:not(.hidden)')).toBeVisible();
    const result = await page.evaluate(function () {
      FB.game.setPaused(true);
      const P = FB.governmentPowers, s = FB.state, me = s.chars[s.player.charId], out = {};
      function asks(of, power) {
        return FB.eventStateReaders.test(s, [{ reader:'realm_power', args:{ of:of, power:power } }], {});
      }
      // Bundled rows give the Franks powers of their own; only the test powers count here.
      function mine(id) { return Object.keys(P.forRealm(s, id)).filter(function (power) { return /^test_/.test(power); }); }
      function read() { return mine('player'); }
      out.realm = [s.start.rulerRealmId, !!s.realms.player];
      out.pagan = read();
      out.hall = P.get(s, 'player', 'test_gift_hall');
      out.events = ['own', 'sovereign', 'holder'].map(function (of) { return asks(of, 'test_gift_hall'); });
      out.missing = asks('own', 'test_moot');
      // Another ruler of the same religion holds nothing.
      out.others = Object.keys(s.realms).filter(function (id) {
        return id !== 'player' && mine(id).length;
      });
      const faith = me.religion;
      me.religion = 'nicene';
      out.nicene = read();
      out.after = [asks('own', 'test_gift_hall'), asks('own', 'test_moot')];
      me.religion = faith;
      out.back = read();
      return out;
    });
    expect(result.realm).toEqual(['franks_493', true]);
    expect(result.pagan).toEqual(['test_gift_hall']);
    expect(result.hall).toEqual({ rowId:'frankish_hall_example', numbers:{ seats:40 } });
    expect(result.events).toEqual([true, true, true]);
    expect(result.missing).toBe(false);
    expect(result.others).toEqual([]);
    expect(result.nicene).toEqual(['test_moot']);
    expect(result.after).toEqual([false, true]);
    expect(result.back).toEqual(['test_gift_hall']);
  });
