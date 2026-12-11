'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_garments.js',
  'js/portrait_item_art.js',
  'js/items.js',
  'js/mods.js',
  'js/model.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/wardrobes.js',
  'data/wardrobes_west.js',
  'data/item_art_west.js',
  'data/cultures.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The cultures, wardrobes and item art profiles data/wardrobes_west.js and
   data/item_art_west.js declare. Fixed lists, so regional data added
   elsewhere does not change what this spec checks. */
const WEST = ['roman', 'italian', 'lombard', 'iberian', 'basque', 'occitan', 'gothic', 'vandal',
  'burgundian', 'suevic', 'rugian', 'frankish', 'german', 'norman', 'ashkenazi', 'english', 'norse',
  'gaelic', 'brezhon'];
const BOOKMARKS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const WARDROBES = ['west_late_roman', 'west_germanic_migration', 'west_romance_early', 'west_romance_high',
  'west_early_medieval', 'west_high_medieval', 'west_norse', 'west_celtic', 'west_ashkenazi'];
const PROFILES = ['west_romance_late_roman', 'west_romance_early', 'west_romance_high',
  'west_european_migration', 'west_european_early', 'west_european_high', 'west_celtic_early',
  'west_celtic_high', 'west_roman_late', 'west_roman_early', 'west_roman_high', 'west_italian_early',
  'west_italian_high', 'west_lombard_early', 'west_lombard_late', 'west_iberian_early', 'west_iberian_high',
  'west_basque_early', 'west_basque_high', 'west_occitan_early', 'west_occitan_high', 'west_gothic_early',
  'west_gothic_late', 'west_vandal', 'west_burgundian', 'west_suevic', 'west_rugian', 'west_frankish_early',
  'west_frankish_carolingian', 'west_frankish_high', 'west_german_early', 'west_german_high',
  'west_norman_early', 'west_norman_high', 'west_english_early', 'west_english_late', 'west_english_norman',
  'west_ashkenazi', 'west_norse_vendel', 'west_norse_viking', 'west_norse_high', 'west_gaelic_early',
  'west_gaelic_high', 'west_brezhon_early', 'west_brezhon_high'];

/* Shared page helpers, installed as window.__westDress in each page. */
function installHelpers(input) {
  const own = Object.prototype.hasOwnProperty;
  const preview = function (bookmarkId, year) {
    return { start:{ id:String(bookmarkId) }, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, culture, religion) {
    return { id:id, name:'West ' + id, sex:sex, born:year - age, culture:culture,
      religion:religion || (culture === 'ashkenazi' ? 'jewish' : 'catholic'),
      dyn:'of Dress', health:8, traits:[], station:3, role:'none' };
  };
  const opts = function (tier, profession) {
    return { loadout:{}, tier:tier === undefined ? 3 : tier, profession:profession || 'none' };
  };
  const covers = function (entry, year) {
    const lo = typeof entry.yearMin === 'number' ? entry.yearMin : -Infinity;
    const hi = typeof entry.yearMax === 'number' ? entry.yearMax : Infinity;
    return year >= lo && year <= hi;
  };
  const basisOk = function (basis) {
    return basis === 'attested' || (!!basis && typeof basis === 'object' &&
      (FB.cultureExists(basis.from, null) || own.call(FBDATA.cultureTraditions, basis.from)) &&
      Math.floor(basis.year) === basis.year && typeof basis.reason === 'string' && basis.reason.length > 10);
  };
  /* The West dresses entry for a culture and year: { wardrobe, entry }. */
  const dressEntry = function (culture, year) {
    const hits = [];
    input.wardrobes.forEach(function (id) {
      (FBDATA.wardrobes_west[id].dresses || []).forEach(function (entry) {
        if (entry.culture === culture && covers(entry, year)) hits.push({ wardrobe:id, entry:entry });
      });
    });
    return hits;
  };
  /* The West item art profiles of a culture covering a year. */
  const artProfiles = function (culture, year) {
    return input.profiles.filter(function (id) {
      const p = FBDATA.item_art_west[id];
      return p.culture === culture && covers(p, year);
    });
  };
  /* Only the base and West wardrobes and only the West item art profiles,
     so other regions' data cannot move what this spec checks. */
  const isolate = function () {
    const saved = { wardrobes:FBDATA.wardrobes, art:FBDATA.itemArtProfiles };
    const wardrobes = {};
    Object.keys(saved.wardrobes).forEach(function (id) {
      const w = saved.wardrobes[id];
      if (input.wardrobes.indexOf(id) >= 0 || !Array.isArray(w.dresses)) wardrobes[id] = w;
    });
    const art = {};
    input.profiles.forEach(function (id) { art[id] = saved.art[id]; });
    FBDATA.wardrobes = wardrobes;
    FBDATA.itemArtProfiles = art;
    return function () {
      FBDATA.wardrobes = saved.wardrobes;
      FBDATA.itemArtProfiles = saved.art;
    };
  };
  /* A culture's nearest West ancestor (itself first), else ''. */
  const westAncestor = function (culture, state, table) {
    if (input.west.indexOf(culture) >= 0) return culture;
    const lineage = FB.cultureExists(culture, state) ? FB.cultureLineage(culture, state) : [];
    for (let i = 0; i < lineage.length; i++) if (input.west.indexOf(lineage[i]) >= 0) return lineage[i];
    let id = culture, guard = 0;
    while (id && guard++ < 8) {
      const def = table && own.call(table, id) ? table[id] : (own.call(FBDATA.cultures, id) ? FBDATA.cultures[id] : null);
      id = def && typeof def.parent === 'string' ? def.parent : '';
      if (input.west.indexOf(id) >= 0) return id;
    }
    return '';
  };
  window.__westDress = { preview:preview, person:person, opts:opts, covers:covers, basisOk:basisOk,
    dressEntry:dressEntry, artProfiles:artProfiles, isolate:isolate, westAncestor:westAncestor };
}
const INPUT = { west:WEST, wardrobes:WARDROBES, profiles:PROFILES, bookmarks:BOOKMARKS };

test('every West culture wears authored or approximated dress of its own at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, INPUT);
    const result = await page.evaluate(function (input) {
      const W = window.__westDress;
      const before = JSON.stringify(FBDATA.wardrobes);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const restore = W.isolate();
      const out = { joined:[], parts:[], basis:[], shapes:{}, grid:[], gridChecked:0, missing:[],
        present:{}, presentFailures:[], presentChecked:0, derived:{}, directions:{} };
      try {
        const pattern = new RegExp('\\b(' + input.wardrobes.join('|') + ')\\b');
        out.faults = FB.validateWardrobeData().concat(FB.periodDress.faults(FBDATA)).filter(function (f) {
          return pattern.test(f);
        });
        out.extra = Object.keys(FBDATA.wardrobes_west).filter(function (id) {
          return input.wardrobes.indexOf(id) < 0;
        });
        const used = { garment:{}, headwear:{} };
        input.wardrobes.forEach(function (id) {
          const w = FBDATA.wardrobes_west[id];
          if (!w || FBDATA.wardrobes[id] !== w) out.joined.push(id);
          ['garments', 'trim', 'fur', 'headwear', 'chain'].forEach(function (part) {
            if (!w || !Array.isArray(w[part])) out.parts.push(id + '.' + part);
          });
          (w && w.dresses || []).forEach(function (entry, i) {
            if (!W.basisOk(entry.basis)) out.basis.push(id + '[' + i + ']');
          });
          (w && w.garments || []).forEach(function (rule) { used.garment[rule.garment] = true; });
          (w && w.headwear || []).forEach(function (rule) { if (rule.headwear) used.headwear[rule.headwear] = true; });
        });
        [['garment', 'chlamys'], ['garment', 'dalmatica'], ['garment', 'apronDress'],
          ['headwear', 'maphorion'], ['headwear', 'pointedCap']].forEach(function (pair) {
          out.shapes[pair[1]] = !!used[pair[0]][pair[1]] && FB.portraitShapes.known(pair[0], pair[1]);
        });
        /* Every culture at every bookmark year, whether or not it lives
           there: exactly one entry of its own, and the portrait wears it. */
        input.west.forEach(function (culture) {
          input.bookmarks.forEach(function (bookmarkId) {
            const year = Number(bookmarkId), state = W.preview(bookmarkId, year);
            const hits = W.dressEntry(culture, year);
            ['m', 'f'].forEach(function (sex) {
              const c = W.person('grid-' + culture + '-' + year + '-' + sex, sex, 32, year, culture);
              const explained = FB.periodDress.explain(c, year, state, W.opts());
              const look = FB.characterLook(c, year, state, W.opts());
              const parts = explained.parts || {};
              out.gridChecked++;
              const ok = hits.length === 1 && ['garments', 'trim', 'fur', 'headwear', 'chain'].every(function (part) {
                const row = parts[part];
                return row && row.wardrobe === hits[0].wardrobe && row.link === 'sameDate' && row.owner === culture;
              }) && look.wardrobe === hits[0].wardrobe;
              if (!ok) out.grid.push(c.id + ':' + hits.length + ':' + JSON.stringify(parts.garments) + ':' + look.wardrobe);
            });
          });
        });
        /* The West cultures each bookmark's counties and rulers use. A
           bookmark-only culture wears its West parent's dress. */
        input.bookmarks.forEach(function (bookmarkId) {
          const bm = FB.bookmark(bookmarkId);
          if (!bm) {
            out.missing.push(bookmarkId + ': ' +
              JSON.stringify(FB.bookmarkRuntimeDiagnostics ? FB.bookmarkRuntimeDiagnostics() : null).slice(0, 400));
            return;
          }
          const table = bm.cultures && typeof bm.cultures === 'object' ? bm.cultures : null;
          const found = {};
          (Array.isArray(bm.provinces) ? bm.provinces : []).forEach(function (p) { if (p && p.culture) found[p.culture] = true; });
          (Array.isArray(bm.realms) ? bm.realms : []).forEach(function (r) {
            if (r && r.ruler && r.ruler.culture) found[r.ruler.culture] = true;
          });
          const year = Number(bookmarkId), state = W.preview(bookmarkId, year);
          Object.keys(found).sort().forEach(function (culture) {
            const ancestor = W.westAncestor(culture, null, table);
            if (!ancestor) return;
            (out.present[culture] = out.present[culture] || []).push(bookmarkId);
            if (culture !== ancestor) {
              out.derived[culture] = ancestor;
              if (!FB.cultureExists(culture, null)) return;
            }
            const hits = W.dressEntry(ancestor, year);
            const c = W.person('present-' + culture + '-' + bookmarkId, 'm', 30, year, culture);
            const garments = (FB.periodDress.explain(c, year, state, W.opts()).parts || {}).garments || {};
            out.presentChecked++;
            const link = culture === ancestor ? 'sameDate' : 'parentCulture';
            if (hits.length !== 1 || garments.wardrobe !== hits[0].wardrobe || garments.owner !== ancestor ||
                (garments.link !== link && garments.link !== 'sameDate')) {
              out.presentFailures.push(c.id + ':' + JSON.stringify(garments));
            }
          });
        });
        /* A few period directions. */
        function share(culture, year, sex, tier, profession, test, n) {
          let hit = 0;
          for (let i = 0; i < n; i++) {
            const c = W.person('dir-' + culture + '-' + year + '-' + sex + i, sex, 24 + i % 20, year, culture);
            if (test(FB.characterLook(c, year, W.preview(String(year), year), W.opts(tier, profession)))) hit++;
          }
          return hit / n;
        }
        const clergy = FB.roleCareer('clergy');
        out.directions = {
          romanOfficial:share('roman', 476, 'm', 4, 'none', function (l) { return l.cloth.kind === 'chlamys'; }, 20),
          gothicWoman:share('gothic', 476, 'f', 1, 'none', function (l) { return l.cloth.kind === 'apronDress'; }, 20),
          norseWoman:share('norse', 867, 'f', 1, 'none', function (l) { return l.cloth.kind === 'apronDress'; }, 20),
          frankishWoman:share('frankish', 867, 'f', 1, 'none', function (l) { return l.cloth.kind === 'apronDress'; }, 20),
          frankishBishop:share('frankish', 800, 'm', 4, clergy, function (l) { return l.cloth.kind === 'dalmatica'; }, 20),
          ashkenaziMan:share('ashkenazi', 1096, 'm', 1, 'none', function (l) { return l.headwear === 'pointedCap'; }, 60),
          englishWomanVeiled:share('english', 867, 'f', 1, 'none', function (l) { return l.headwear === 'maphorion'; }, 60)
        };
      } finally {
        restore();
      }
      out.pure = JSON.stringify(FBDATA.wardrobes) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, INPUT);
    expect(result.faults).toEqual([]);
    expect(result.extra).toEqual([]);
    expect(result.joined).toEqual([]);
    expect(result.parts).toEqual([]);
    expect(result.basis).toEqual([]);
    expect(result.shapes).toEqual({ chlamys:true, dalmatica:true, apronDress:true, maphorion:true, pointedCap:true });
    expect(result.gridChecked).toBe(WEST.length * BOOKMARKS.length * 2);
    expect(result.grid).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(Object.keys(result.present).length).toBeGreaterThanOrEqual(10);
    expect(result.presentChecked).toBeGreaterThan(20);
    expect(result.presentFailures).toEqual([]);
    Object.keys(result.derived).forEach(function (culture) {
      expect(WEST, culture).toContain(result.derived[culture]);
    });
    expect(result.directions.romanOfficial).toBe(1);
    expect(result.directions.gothicWoman).toBe(1);
    expect(result.directions.norseWoman).toBe(1);
    expect(result.directions.frankishWoman).toBe(0);
    expect(result.directions.frankishBishop).toBe(1);
    expect(result.directions.ashkenaziMan).toBeGreaterThan(.6);
    expect(result.directions.englishWomanVeiled).toBeGreaterThan(.5);
    expect(result.pure).toBe(true);
  });

test('every West culture resolves authored or approximated item art of its own at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, INPUT);
    const result = await page.evaluate(function (input) {
      const W = window.__westDress;
      const before = JSON.stringify(FBDATA.itemArtProfiles);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const restore = W.isolate();
      const out = { joined:[], basis:[], fieldSets:[], grid:[], gridChecked:0, traditionMisses:[], kinds:{},
        missing:[], present:{}, presentFailures:[], presentChecked:0 };
      function snapshot(defId, origin) {
        const value = { defId:defId, quality:'plain', visualSeed:7 };
        if (origin) value.origin = origin;
        return value;
      }
      function fieldSet(profile) {
        return Object.keys(profile.items || {}).sort().map(function (item) {
          return item + ':' + Object.keys(profile.items[item]).sort().join(',');
        }).join(';');
      }
      try {
        out.faults = FB.periodItemArt.faults(FBDATA);
        out.extra = Object.keys(FBDATA.item_art_west).filter(function (id) { return input.profiles.indexOf(id) < 0; });
        const owners = {};
        input.profiles.forEach(function (id) {
          const p = FBDATA.item_art_west[id];
          if (!p) { out.joined.push(id); return; }
          if (FBDATA.itemArtProfiles[id] !== p) out.joined.push(id);
          if (!W.basisOk(p.basis)) out.basis.push(id);
          const owner = p.culture ? 'c:' + p.culture : p.tradition ? 't:' + p.tradition : 'r:' + p.faith;
          (owners[owner] = owners[owner] || []).push({ id:id, set:fieldSet(p) });
          Object.keys(p.items || {}).forEach(function (item) {
            const kind = p.items[item].kind;
            if (kind) out.kinds[kind] = FB.portraitShapes.known('itemArt', kind);
          });
        });
        /* No period's art leaks into another through the nearest-profile
           link: every profile of one owner sets the same item fields. */
        Object.keys(owners).forEach(function (owner) {
          const sets = owners[owner].map(function (row) { return row.set; });
          if (sets.some(function (set) { return set !== sets[0]; })) out.fieldSets.push(owner);
        });
        input.west.forEach(function (culture) {
          input.bookmarks.forEach(function (bookmarkId) {
            const year = Number(bookmarkId), state = W.preview(bookmarkId, year);
            const ids = W.artProfiles(culture, year);
            const holder = W.person('art-' + culture + '-' + year, 'm', 30, year, culture);
            out.gridChecked++;
            if (ids.length !== 1) { out.grid.push(culture + '@' + year + ':' + ids.join(',')); return; }
            const profile = FBDATA.item_art_west[ids[0]];
            Object.keys(profile.items).forEach(function (item) {
              const explained = FB.periodItemArt.explain(state, snapshot(item), holder);
              const patch = profile.items[item];
              const painted = explained && Object.keys(patch).every(function (field) {
                return JSON.stringify(explained.art[field]) === JSON.stringify(patch[field]);
              });
              if (!explained || explained.byOrigin || explained.culture !== culture || explained.year !== year ||
                  explained.profiles.indexOf(ids[0]) < 0 || !painted) {
                out.grid.push(culture + '@' + year + '/' + item + ':' + JSON.stringify(explained && explained.profiles));
              }
            });
            /* The tradition supplies the common gear the culture leaves. */
            const kite = FB.periodItemArt.explain(state, snapshot('kite_shield'), holder);
            const tradition = FB.cultureGroup(culture, null);
            const traditionIds = input.profiles.filter(function (id) {
              const p = FBDATA.item_art_west[id];
              return p.tradition === tradition && W.covers(p, year);
            });
            if (traditionIds.length !== 1 || !kite || kite.profiles.indexOf(traditionIds[0]) < 0) {
              out.traditionMisses.push(culture + '@' + year + ':' + tradition + ':' +
                JSON.stringify(kite && kite.profiles));
            }
          });
        });
        /* Bookmark-only cultures follow their West parent's profiles. */
        input.bookmarks.forEach(function (bookmarkId) {
          const bm = FB.bookmark(bookmarkId);
          if (!bm) { out.missing.push(bookmarkId); return; }
          const table = bm.cultures && typeof bm.cultures === 'object' ? bm.cultures : null;
          const found = {};
          (Array.isArray(bm.provinces) ? bm.provinces : []).forEach(function (p) { if (p && p.culture) found[p.culture] = true; });
          (Array.isArray(bm.realms) ? bm.realms : []).forEach(function (r) {
            if (r && r.ruler && r.ruler.culture) found[r.ruler.culture] = true;
          });
          const year = Number(bookmarkId), state = W.preview(bookmarkId, year);
          Object.keys(found).sort().forEach(function (culture) {
            const ancestor = W.westAncestor(culture, null, table);
            if (!ancestor) return;
            (out.present[culture] = out.present[culture] || []).push(bookmarkId);
            if (culture !== ancestor && !FB.cultureExists(culture, null)) return;
            const ids = W.artProfiles(ancestor, year);
            const item = ids.length ? Object.keys(FBDATA.item_art_west[ids[0]].items)[0] : '';
            const explained = item ? FB.periodItemArt.explain(state, snapshot(item),
              W.person('present-' + culture + '-' + year, 'f', 30, year, culture)) : null;
            out.presentChecked++;
            if (!explained || explained.profiles.indexOf(ids[0]) < 0) {
              out.presentFailures.push(culture + '@' + year + ':' + JSON.stringify(explained && explained.profiles));
            }
          });
        });
        /* An item keeps the look of the culture and year that made it. */
        const english1241 = W.person('origin-holder', 'm', 30, 1241, 'english');
        const state1241 = W.preview('1241', 1241);
        const made = FB.periodItemArt.explain(state1241, snapshot('bearded_axe', { culture:'frankish', year:500 }), english1241);
        const plain = FB.periodItemArt.explain(state1241, snapshot('bearded_axe'), english1241);
        out.origin = { madeKind:made.art.kind, madeByOrigin:made.byOrigin, plainKind:plain.art.kind,
          plainByOrigin:plain.byOrigin };
        /* The kite shield is long from the eleventh century, round before. */
        const norman = function (year) {
          return FB.periodItemArt.explain(W.preview(String(year), year), snapshot('kite_shield'),
            W.person('kite-' + year, 'm', 30, year, 'norman')).art.kind;
        };
        out.kite = [norman(867), norman(1066)];
        /* The item picture of the household head's kite shield follows the
           profile, deterministically. */
        const paintState = { start:{ id:'1066' }, date:{ year:1066, season:0, day:1 },
          chars:{ k:W.person('k', 'm', 30, 1066, 'norman') }, player:{ charId:'k', items:[], loadouts:{} } };
        const paint = function () {
          const canvas = document.createElement('canvas');
          canvas.width = 72; canvas.height = 72;
          FB.paintItem(canvas, paintState, snapshot('kite_shield'));
          return canvas.toDataURL();
        };
        const shaped = paint(), again = paint();
        const profiles = FBDATA.itemArtProfiles;
        FBDATA.itemArtProfiles = {};
        const unshaped = paint();
        FBDATA.itemArtProfiles = profiles;
        out.paints = { stable:shaped === again, changed:shaped !== unshaped };
      } finally {
        restore();
      }
      out.pure = JSON.stringify(FBDATA.itemArtProfiles) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, INPUT);
    expect(result.faults).toEqual([]);
    expect(result.extra).toEqual([]);
    expect(result.joined).toEqual([]);
    expect(result.basis).toEqual([]);
    expect(result.fieldSets).toEqual([]);
    /* Built-in kinds and the registered regional kinds this file uses. */
    expect(Object.keys(result.kinds).sort()).toEqual(['amuletCase', 'axe', 'francisca', 'helm', 'kiteShield',
      'ridgeHelm', 'shield', 'torc']);
    ['amuletCase', 'francisca', 'kiteShield', 'torc'].forEach(function (kind) {
      expect(result.kinds[kind], kind).toBe(true);
    });
    expect(result.gridChecked).toBe(WEST.length * BOOKMARKS.length);
    expect(result.grid).toEqual([]);
    expect(result.traditionMisses).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(Object.keys(result.present).length).toBeGreaterThanOrEqual(10);
    expect(result.presentChecked).toBeGreaterThan(20);
    expect(result.presentFailures).toEqual([]);
    expect(result.origin).toEqual({ madeKind:'francisca', madeByOrigin:true, plainKind:'axe', plainByOrigin:false });
    expect(result.kite).toEqual(['shield', 'kiteShield']);
    expect(result.paints).toEqual({ stable:true, changed:true });
    expect(result.pure).toBe(true);
  });

test('the 476 world’s West peoples, bookmark-only ones included, wear West dress and item art',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '476');
    await page.evaluate(installHelpers, INPUT);
    const result = await page.evaluate(function (input) {
      const W = window.__westDress, s = FB.state, year = s.date.year;
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const restore = W.isolate();
      const out = { year:year, sampled:0, cultures:{}, derived:{}, dressFailures:[], artFailures:[] };
      try {
        Object.keys(s.chars).forEach(function (id) {
          const c = s.chars[id];
          if (!c || c.dead || out.sampled >= 400) return;
          const ancestor = W.westAncestor(c.culture, s, null);
          if (!ancestor) return;
          out.sampled++;
          out.cultures[c.culture] = (out.cultures[c.culture] || 0) + 1;
          if (c.culture !== ancestor) out.derived[c.culture] = ancestor;
          /* At a court of another culture the subject may conform; their
             own dress is then in ownParts. */
          const explained = FB.periodDress.explain(c, year, s, { loadout:{} });
          const parts = explained.ownParts || explained.parts || {};
          const hits = W.dressEntry(ancestor, year);
          const garments = parts.garments || {};
          if (hits.length !== 1 || garments.wardrobe !== hits[0].wardrobe || garments.owner !== ancestor) {
            out.dressFailures.push(c.id + ':' + c.culture + ':' + JSON.stringify(garments));
          }
          const ids = W.artProfiles(ancestor, year);
          const item = ids.length ? Object.keys(FBDATA.item_art_west[ids[0]].items)[0] : '';
          const art = item ? FB.periodItemArt.explain(s, { defId:item, quality:'plain', visualSeed:3 }, c) : null;
          if (!art || art.profiles.indexOf(ids[0]) < 0) {
            out.artFailures.push(c.id + ':' + c.culture + ':' + JSON.stringify(art && art.profiles));
          }
        });
      } finally {
        restore();
      }
      out.pure = JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    }, INPUT);
    expect(result.year).toBe(476);
    expect(result.sampled).toBeGreaterThan(30);
    expect(Object.keys(result.cultures).length).toBeGreaterThanOrEqual(4);
    expect(Object.keys(result.derived).length).toBeGreaterThanOrEqual(1);
    Object.keys(result.derived).forEach(function (culture) {
      expect(WEST, culture).toContain(result.derived[culture]);
    });
    expect(result.dressFailures).toEqual([]);
    expect(result.artFailures).toEqual([]);
    expect(result.pure).toBe(true);
  });

/* A real JSON mod replaces one shipped West wardrobe and one item art
   profile by id; the other West data stays shipped. */
const westMod = {
  name:'West dress probe',
  wardrobes:{
    west_norse:{
      garments:[{ garment:'caftan', color:[30, 60, 90] }],
      trim:[{ color:[200, 40, 40] }],
      fur:[{ color:[40, 40, 40] }],
      headwear:[{ child:false, headwear:'pointedCap' }],
      chain:[],
      dresses:[{ culture:'norse', yearMin:700, yearMax:1099,
        basis:{ from:'norse', year:867, reason:'Probe: Norse of the Viking age take an eastern caftan.' } }]
    }
  },
  itemArtProfiles:{
    west_norse_viking:{
      basis:'attested', culture:'norse', yearMin:700, yearMax:1099,
      items:{ round_shield:{ woods:['#102030'] }, torc:{ metals:['#405060'] } }
    }
  }
};

test('a JSON mod replaces one West wardrobe and item art profile and leaves the rest shipped',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [westMod]);
    await page.evaluate(installHelpers, INPUT);
    const result = await page.evaluate(function (input) {
      const W = window.__westDress;
      const restore = W.isolate();
      const out = {};
      try {
        out.replaced = FBDATA.wardrobes.west_norse !== FBDATA.wardrobes_west.west_norse &&
          FBDATA.itemArtProfiles.west_norse_viking !== FBDATA.item_art_west.west_norse_viking;
        const pattern = new RegExp('\\b(' + input.wardrobes.concat(input.profiles).join('|') + ')\\b');
        out.faults = FB.periodDress.faults(FBDATA).concat(FB.periodItemArt.faults(FBDATA)).filter(function (f) {
          return pattern.test(f);
        });
        function dress(culture, year, sex) {
          const c = W.person('mod-' + culture + '-' + year + '-' + sex, sex, 30, year, culture);
          const look = FB.characterLook(c, year, W.preview(String(year), year), W.opts(1));
          return [look.wardrobe, look.cloth.kind, look.headwear].join('/');
        }
        function art(culture, year, item) {
          const c = W.person('mod-art-' + culture + '-' + year, 'm', 30, year, culture);
          const explained = FB.periodItemArt.explain(W.preview(String(year), year),
            { defId:item, quality:'plain', visualSeed:7 }, c);
          return [explained.art.kind, (explained.art.woods || []).join(',')].concat(explained.profiles).join('/');
        }
        out.norse867 = [dress('norse', 867, 'm'), dress('norse', 867, 'f')];
        out.norse1241 = dress('norse', 1241, 'f').split('/')[0];
        out.frankish867 = dress('frankish', 867, 'm').split('/')[0];
        out.shield867 = art('norse', 867, 'round_shield');
        out.shield1241 = art('norse', 1241, 'round_shield');
      } finally {
        restore();
      }
      return out;
    }, INPUT);
    expect(result.replaced).toBe(true);
    expect(result.faults).toEqual([]);
    expect(result.norse867).toEqual(['west_norse/caftan/pointedCap', 'west_norse/caftan/pointedCap']);
    expect(result.norse1241).toBe('west_high_medieval');
    expect(result.frankish867).toBe('west_early_medieval');
    expect(result.shield867).toBe('shield/#102030/west_norse_viking/west_european_early');
    expect(result.shield1241).toBe('shield/#a8322b,#3f5a78/west_norse_high/west_european_high');
  });
