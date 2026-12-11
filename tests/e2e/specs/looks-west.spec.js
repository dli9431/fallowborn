'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_styles.js',
  'js/mods.js',
  'js/model.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

/* The cultures data/looks_west.js declares. A fixed list, so later regional
   records elsewhere do not change what this spec checks. */
const WEST = ['roman', 'italian', 'lombard', 'iberian', 'basque', 'occitan', 'gothic', 'vandal',
  'burgundian', 'suevic', 'rugian', 'frankish', 'german', 'norman', 'ashkenazi', 'english', 'norse',
  'gaelic', 'brezhon'];
const BOOKMARKS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

/* Shared page helpers, installed as window.__west in each page. */
function installHelpers() {
  const preview = function (bookmarkId, year) {
    return { start:{ id:String(bookmarkId) }, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, culture) {
    return { id:id, name:'West ' + id, sex:sex, born:year - age, culture:culture, religion:'catholic',
      dyn:'of Looks', health:8, traits:[], station:0, role:'none' };
  };
  const opts = function () { return { loadout:{}, tier:0, profession:'none' }; };
  /* The culture's own profile covering the year, or null. */
  const own = function (culture, year) {
    const row = FB.periodLooks.chain(null, culture, null, year).culture[0];
    return row && row.owner === culture && row.link === 'sameDate' ? row.profile : null;
  };
  const weightOf = function (profile) {
    return profile && typeof profile.typical === 'number' ? profile.typical : FBDATA.looks.typical;
  };
  /* One subject's resolved look and where it came from. */
  const read = function (c, year, state) {
    const explained = FB.periodLooks.explain(c, year, state, opts());
    const look = FB.characterLook(c, year, state, opts());
    return { explained:explained, hair:look.hairStyle, kind:look.beardKind, cut:look.beardCut,
      adult:!!look.adult };
  };
  const keys = function (table) {
    return Array.isArray(table) ? table.slice() : Object.keys(table || {});
  };
  const MOUSTACHE = ['stache', 'moustacheLong', 'stacheWalrus', 'stachePencil', 'stacheChevron',
    'stacheHorseshoe', 'stacheHandlebar'];
  window.__west = { preview:preview, person:person, opts:opts, own:own, weightOf:weightOf, read:read,
    keys:keys, MOUSTACHE:MOUSTACHE };
}

test('every West culture has a dated profile of its own at each bookmark where it appears',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const W = window.__west, west = input.west;
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const before = JSON.stringify(FBDATA.lookCultures);
      const pattern = new RegExp('^lookCultures\\.(' + west.join('|') + ')\\b');
      const out = {
        faults:FB.periodLooks.faults(FBDATA).filter(function (f) { return pattern.test(f); }),
        joined:[], groups:{}, basis:[], grid:[], gridChecked:0, missing:[], present:{}, presentFailures:[],
        presentChecked:0
      };
      west.forEach(function (id) {
        const record = FBDATA.looks_west[id];
        if (!record || FBDATA.lookCultures[id] !== record) out.joined.push(id);
        out.groups[id] = FB.cultureGroup(id, null);
        (record && record.profiles || []).forEach(function (profile, i) {
          const b = profile.basis;
          const ok = b === 'attested' || (b && typeof b === 'object' && FB.cultureExists(b.from, null) &&
            Math.floor(b.year) === b.year && typeof b.reason === 'string' && b.reason.length > 10);
          if (!ok) out.basis.push(id + '[' + i + ']');
        });
      });
      /* Every bookmark year, whether or not the culture lives there. */
      west.forEach(function (id) {
        input.bookmarks.forEach(function (bookmarkId) {
          const year = Number(bookmarkId), profile = W.own(id, year);
          out.gridChecked++;
          if (!profile || !profile.hairStyles || !profile.hairStyles.m || !profile.hairStyles.f ||
              !profile.beardKinds || !profile.beardKinds.m || !profile.beardCuts || !profile.beardCuts.m) {
            out.grid.push(id + '@' + year);
          }
        });
      });
      /* The cultures each bookmark's counties and rulers actually use. */
      input.bookmarks.forEach(function (bookmarkId) {
        const bm = FB.bookmark(bookmarkId);
        if (!bm) {
          out.missing.push(bookmarkId + ': ' +
            JSON.stringify(FB.bookmarkRuntimeDiagnostics ? FB.bookmarkRuntimeDiagnostics() : null).slice(0, 400));
          return;
        }
        const found = {};
        (Array.isArray(bm.provinces) ? bm.provinces : []).forEach(function (p) { if (p && west.indexOf(p.culture) >= 0) found[p.culture] = true; });
        (Array.isArray(bm.realms) ? bm.realms : []).forEach(function (r) {
          const culture = r && r.ruler && r.ruler.culture;
          if (west.indexOf(culture) >= 0) found[culture] = true;
        });
        const year = Number(bookmarkId);
        Object.keys(found).sort().forEach(function (culture) {
          (out.present[culture] = out.present[culture] || []).push(bookmarkId);
          ['m', 'f'].forEach(function (sex) {
            for (let i = 0; i < 6; i++) {
              const c = W.person('present-' + culture + '-' + bookmarkId + '-' + sex + i, sex, 22 + i * 3,
                year, culture);
              const field = W.read(c, year, W.preview(bookmarkId, year)).explained.fields.hairStyles;
              out.presentChecked++;
              const ownHit = field && field.link === 'sameDate' && field.owner === culture;
              const pooled = field && field.link === 'traditionPool' &&
                field.owner === FB.cultureGroup(culture, null);
              if (!ownHit && !pooled) out.presentFailures.push(c.id + ':' + JSON.stringify(field));
            }
          });
        });
      });
      out.pure = JSON.stringify(FBDATA.lookCultures) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, { west:WEST, bookmarks:BOOKMARKS });
    expect(result.faults).toEqual([]);
    expect(result.joined).toEqual([]);
    expect(result.basis).toEqual([]);
    WEST.forEach(function (id) {
      expect(['romance', 'west_european', 'celtic'], id).toContain(result.groups[id]);
    });
    expect(result.gridChecked).toBe(WEST.length * BOOKMARKS.length);
    expect(result.grid).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(Object.keys(result.present).length).toBeGreaterThanOrEqual(10);
    expect(result.presentChecked).toBeGreaterThan(100);
    expect(result.presentFailures).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('a sampled court wears its culture’s typical look at about the data weight',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const W = window.__west, west = input.west;
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const years = [['476', 476], ['867', 867], ['1096', 1096], ['1241', 1241]];
      const out = { total:0, typical:0, expected:0, perCulture:{}, outside:[], banned:[], links:{} };
      west.forEach(function (culture) {
        const row = { total:0, typical:0, expected:0 };
        years.forEach(function (pair) {
          const year = pair[1], state = W.preview(pair[0], year), profile = W.own(culture, year);
          const weight = W.weightOf(profile);
          for (let i = 0; i < 30; i++) {
            const sex = i % 2 ? 'f' : 'm';
            const c = W.person('court-' + culture + '-' + year + '-' + i, sex, 18 + (i * 5) % 22, year, culture);
            const r = W.read(c, year, state);
            const hair = r.explained.fields.hairStyles;
            out.links[hair.link] = (out.links[hair.link] || 0) + 1;
            row.total++;
            row.expected += weight;
            if (['goatee', 'chops', 'bareGoatee', 'bareChops', 'steppeTuft'].indexOf(r.cut) >= 0 && sex === 'm') {
              out.banned.push(c.id + ':' + r.cut);
            }
            if (r.explained.varied) continue;
            row.typical++;
            /* A typical subject draws from the culture's own tables. */
            const styles = W.keys(profile.hairStyles[sex]).concat(['receding', 'bald']);
            let inside = hair.link === 'sameDate' && hair.owner === culture && styles.indexOf(r.hair) >= 0;
            if (sex === 'm') {
              inside = inside && W.keys(profile.beardKinds.m).indexOf(r.kind) >= 0 &&
                W.keys(profile.beardCuts.m).indexOf(r.cut) >= 0;
            }
            if (!inside) out.outside.push(c.id + ':' + [r.hair, r.kind, r.cut, hair.link].join('/'));
          }
        });
        out.perCulture[culture] = row;
        out.total += row.total;
        out.typical += row.typical;
        out.expected += row.expected;
      });
      out.pure = JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, { west:WEST });
    expect(result.total).toBe(WEST.length * 4 * 30);
    expect(result.outside).toEqual([]);
    expect(result.banned).toEqual([]);
    expect(Object.keys(result.links).sort()).toEqual(['sameDate', 'traditionPool']);
    const share = result.typical / result.total, weight = result.expected / result.total;
    expect(weight).toBeGreaterThan(.75);
    expect(Math.abs(share - weight)).toBeLessThan(.04);
    WEST.forEach(function (culture) {
      const row = result.perCulture[culture];
      expect(Math.abs(row.typical / row.total - row.expected / row.total), culture).toBeLessThan(.15);
    });
    expect(result.pure).toBe(true);
  });

test('the West tables follow the period directions for each people',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const W = window.__west;
      /* Typical men aged 20 to 40, so age does not recede the hair. */
      function men(culture, bookmarkId) {
        const year = Number(bookmarkId), state = W.preview(bookmarkId, year), rows = [];
        for (let i = 0; i < 140; i++) {
          const c = W.person('dir-' + culture + '-' + year + '-' + i, 'm', 20 + i % 21, year, culture);
          const r = W.read(c, year, state);
          if (!r.explained.varied) rows.push(r);
        }
        return rows;
      }
      function share(rows, test) {
        return rows.filter(test).length / Math.max(1, rows.length);
      }
      function clean(r) { return r.kind === 'none' || r.kind === 'stubble'; }
      function moustache(r) { return !clean(r) && W.MOUSTACHE.indexOf(r.cut) >= 0; }
      function fullBeard(r) { return !clean(r) && W.MOUSTACHE.indexOf(r.cut) < 0; }
      function among(list) { return function (r) { return list.indexOf(r.hair) >= 0; }; }
      const shortHair = among(['crop', 'shortFringe', 'sidePart', 'bowl']);
      const longHair = among(['longLoose', 'longTiedBack', 'tiedBack', 'singlePlait']);
      const out = { counts:{} };
      function take(key, culture, bookmarkId) {
        const rows = men(culture, bookmarkId);
        out.counts[key] = rows.length;
        return rows;
      }
      const roman476 = take('roman476', 'roman', '476');
      out.roman476 = { cropped:share(roman476, among(['crop', 'shortFringe', 'sidePart'])),
        clean:share(roman476, clean) };
      out.moustached = {};
      [['gothic', '476'], ['frankish', '476'], ['frankish', '800'], ['english', '634'],
        ['english', '867'], ['english', '1066']].forEach(function (pair) {
        const rows = take(pair[0] + pair[1], pair[0], pair[1]);
        out.moustached[pair[0] + pair[1]] = { moustache:share(rows, moustache), full:share(rows, fullBeard) };
      });
      out.norman = {};
      ['1066', '1096'].forEach(function (bookmarkId) {
        const rows = take('norman' + bookmarkId, 'norman', bookmarkId);
        out.norman[bookmarkId] = { clean:share(rows, clean), short:share(rows, shortHair) };
      });
      const norse = take('norse867', 'norse', '867');
      out.norse867 = { bearded:share(norse, function (r) { return r.kind === 'full' || r.kind === 'long'; }),
        long:share(norse, longHair) };
      const later = take('frankish1241', 'frankish', '1241');
      out.frankish1241 = { clean:share(later, clean),
        bob:share(later, among(['roundBob', 'curledLocks', 'partedLoose'])) };
      const ashkenazi = take('ashkenazi1096', 'ashkenazi', '1096');
      out.ashkenazi1096 = share(ashkenazi, function (r) { return !clean(r) && r.kind !== 'short'; });
      return out;
    });
    Object.keys(result.counts).forEach(function (key) {
      expect(result.counts[key], key).toBeGreaterThan(90);
    });
    expect(result.roman476.cropped).toBe(1);
    expect(result.roman476.clean).toBeGreaterThan(.55);
    Object.keys(result.moustached).forEach(function (key) {
      const row = result.moustached[key];
      expect(row.moustache, key).toBeGreaterThan(.42);
      expect(row.moustache, key).toBeGreaterThan(row.full);
    });
    expect(result.norman['1066'].clean).toBeGreaterThan(.65);
    expect(result.norman['1096'].clean).toBeGreaterThan(.65);
    expect(result.norman['1066'].short).toBe(1);
    expect(result.norman['1096'].short).toBe(1);
    expect(result.norse867.bearded).toBeGreaterThan(.55);
    expect(result.norse867.long).toBeGreaterThan(.75);
    expect(result.frankish1241.clean).toBeGreaterThan(.45);
    expect(result.frankish1241.bob).toBeGreaterThan(.5);
    expect(result.ashkenazi1096).toBeGreaterThan(.7);
  });

test('the opening 867 world’s West courts wear the typical look at about the data weight',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const W = window.__west, s = FB.state, year = s.date.year, west = input.west;
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const out = { year:year, sampled:0, typical:0, expected:0, cultures:{}, ownLinks:0 };
      Object.keys(s.chars).forEach(function (id) {
        const c = s.chars[id];
        if (!c || c.dead || west.indexOf(c.culture) < 0 || year - c.born < 16) return;
        const explained = FB.periodLooks.explain(c, year, s, W.opts());
        if (!explained.applied) return;
        const hair = explained.fields.hairStyles;
        out.sampled++;
        out.cultures[c.culture] = (out.cultures[c.culture] || 0) + 1;
        out.expected += W.weightOf(W.own(c.culture, year));
        if (!explained.varied) {
          out.typical++;
          if (hair.link === 'sameDate' && hair.owner === c.culture) out.ownLinks++;
        }
      });
      out.pure = JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, { west:WEST });
    expect(result.sampled).toBeGreaterThan(40);
    expect(Object.keys(result.cultures).length).toBeGreaterThan(2);
    expect(result.ownLinks).toBe(result.typical);
    const share = result.typical / result.sampled, weight = result.expected / result.sampled;
    expect(Math.abs(share - weight)).toBeLessThan(.12);
    expect(result.pure).toBe(true);
  });

/* A real JSON mod replaces the shipped Frankish record whole; the other West
   records keep the shipped data. */
const frankishMod = {
  name:'West grooming probe',
  lookCultures:{
    frankish:{ profiles:[
      { basis:{ from:'norse', year:867, reason:'Probe: Franks take a braided Norse look.' },
        typical:1,
        hairStyles:{ m:['longTiedBack'], f:['manyBraids'] },
        beardKinds:{ m:['long'] },
        beardCuts:{ m:['braidedBeard'] } }
    ] }
  }
};

test('a JSON mod replaces one West culture’s profiles and leaves the rest shipped',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [frankishMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const W = window.__west, year = 1241, state = W.preview('1241', year);
      const out = { replaced:FBDATA.lookCultures.frankish !== FBDATA.looks_west.frankish,
        shippedKept:FBDATA.looks_west.frankish.profiles.length, men:{}, women:{}, german:null, norman:null };
      for (let i = 0; i < 24; i++) {
        const sex = i % 2 ? 'f' : 'm';
        const c = W.person('mod-frankish-' + i, sex, 20 + i, year, 'frankish');
        const r = W.read(c, year, state);
        const key = sex === 'm' ? [r.hair, r.kind, r.cut].join('/') : r.hair;
        const tally = sex === 'm' ? out.men : out.women;
        tally[key] = (tally[key] || 0) + 1;
      }
      const german = W.own('german', year), norman = W.own('norman', 1096);
      out.german = german === FBDATA.looks_west.german.profiles[2];
      out.norman = norman === FBDATA.looks_west.norman.profiles[1];
      out.faults = FB.periodLooks.faults(FBDATA).filter(function (f) { return /^lookCultures\.frankish\b/.test(f); });
      return out;
    });
    expect(result.replaced).toBe(true);
    expect(result.shippedKept).toBe(4);
    expect(result.men).toEqual({ 'longTiedBack/long/braidedBeard':12 });
    expect(result.women).toEqual({ manyBraids:12 });
    expect(result.german).toBe(true);
    expect(result.norman).toBe(true);
    expect(result.faults).toEqual([]);
  });
