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
  'js/station.js',
  'data/looks.js',
  'data/looks_south.js',
  'data/wardrobes.js',
  'data/wardrobes_south.js',
  'data/item_art_south.js',
  'data/map_data.js',
  'data/items_high_medieval.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

test.describe.configure({ mode:'parallel' });

/* South dress and item art: every culture of the middle_eastern and african
   traditions, with the Moorish and Chorasmian children, wears a wardrobe and
   paints its plain gear by its own dated entry at each bookmark year. Every
   state here is staged directly or read from a fresh start, so no daily
   simulation runs. */
const SOUTH = ['arabic', 'persian', 'chorasmian', 'syriac', 'berber', 'moorish', 'andalusi',
  'coptic', 'nubian', 'abyssinian'];
const BOOKMARK_YEARS = [451, 476, 493, 568, 634, 711, 800, 867, 1066, 1096, 1204, 1241];
const PARTS = ['garments', 'trim', 'fur', 'headwear', 'chain'];
/* The wardrobes and item art profiles this task adds. */
const WARDROBES = ['south_late_roman', 'south_mauri', 'south_arabia', 'south_sasanian', 'south_aksum',
  'south_umayyad', 'south_abbasid', 'south_dihqan', 'south_dhimmi', 'south_maghrib', 'south_andalus',
  'south_seljuk', 'south_nubia', 'south_ethiopia'];
const PROFILES = ['south_arabic_jahiliyya', 'south_arabic_umayyad', 'south_arabic_abbasid',
  'south_arabic_ayyubid', 'south_persian_sasanian', 'south_persian_caliphal', 'south_persian_seljuk',
  'south_chorasmian_early', 'south_chorasmian_caliphal', 'south_chorasmian_khwarazmshah',
  'south_syriac_roman', 'south_syriac_islamic', 'south_coptic_roman', 'south_coptic_islamic',
  'south_berber_mauri', 'south_berber_islamic', 'south_moorish_mauri', 'south_moorish_islamic',
  'south_andalusi_emirate', 'south_andalusi_cordoban', 'south_nubian_ballana', 'south_nubian_christian',
  'south_abyssinian_aksum', 'south_abyssinian_zagwe'];
/* The tradition profiles that colour the worn South garments, by owner. */
const GARMENT_PROFILES = { south_garments_middle_eastern_early:'middle_eastern',
  south_garments_middle_eastern_high:'middle_eastern', south_garments_african:'african' };

/* A real JSON mod: a second configuration. It replaces the Christian Nubian
   wardrobe whole with only a garment list, replaces one Berber item art
   profile and adds a later one keyed by art kind. */
const southMod = JSON.parse(JSON.stringify({
  name:'South dress probe',
  wardrobes:{
    south_nubia:{
      garments:[{ garment:'shamma', color:[12, 34, 56] }],
      dresses:[{ culture:'nubian', yearMin:543,
        basis:{ from:'coptic', year:700, reason:'Probe: a plain wrap for the import test.' } }]
    }
  },
  itemArtProfiles:{
    south_berber_islamic:{ basis:'attested', culture:'berber', yearMin:700, yearMax:999,
      items:{ broad_sword:{ metals:['#102030'] } } },
    probe_berber_late:{ basis:{ from:'berber', year:999, reason:'Probe: later Berber sword fittings.' },
      culture:'berber', yearMin:1000, kinds:{ sword:{ gems:['#405060'] } } }
  }
}));

/* Shared page helpers, installed as window.__southDress in each page. */
function installHelpers() {
  const H = {};
  H.preview = function (year) {
    return { start:{ id:'867' }, date:{ year:year, season:0, day:1 } };
  };
  H.person = function (id, sex, age, year, culture, religion, traits) {
    return { id:id, name:'South ' + id, sex:sex, born:year - age, culture:culture, religion:religion,
      dyn:'of South', health:8, traits:traits || [], station:0, role:'none' };
  };
  H.opts = function (tier, profession) {
    return { loadout:{}, tier:tier || 0, profession:profession || 'none' };
  };
  H.covers = function (entry, year) {
    return (typeof entry.yearMin !== 'number' || year >= entry.yearMin) &&
      (typeof entry.yearMax !== 'number' || year <= entry.yearMax);
  };
  H.basisOk = function (basis) {
    if (basis === 'attested') return true;
    return !!basis && typeof basis === 'object' && Object.keys(basis).length === 3 &&
      (!!FBDATA.cultures[basis.from] || !!FBDATA.religions[basis.from] ||
        !!FBDATA.cultureTraditions[basis.from]) &&
      Math.floor(basis.year) === basis.year && typeof basis.reason === 'string' &&
      basis.reason.length > 0 && basis.reason.length <= 240;
  };
  /* A faith no wardrobe dresses entry and no item art profile names, so a
     subject's dress and items follow the culture chain alone. */
  H.quietFaith = function (preferred) {
    const named = {};
    Object.keys(FBDATA.wardrobes).forEach(function (id) {
      (FBDATA.wardrobes[id].dresses || []).forEach(function (e) { if (e && e.faith) named[e.faith] = true; });
    });
    Object.keys(FBDATA.itemArtProfiles || {}).forEach(function (id) {
      const p = FBDATA.itemArtProfiles[id];
      if (p && p.faith) named[p.faith] = true;
    });
    const ids = preferred.concat(Object.keys(FBDATA.religions));
    for (let i = 0; i < ids.length; i++) {
      if (!FBDATA.religions[ids[i]]) continue;
      const lineage = FB.faithLineage(ids[i], H.preview(867)) || [ids[i]];
      if (!lineage.some(function (f) { return named[f]; })) return ids[i];
    }
    return null;
  };
  H.snapshot = function () {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' +
      FB.getUidCounter() + '|' + FB.mods.count();
  };
  /* A read-only campaign state with one holder carrying one item. */
  H.itemState = function (year, holder, defId, origin) {
    const inst = { defId:defId, quality:'plain', visualSeed:7 };
    if (origin) inst.origin = origin;
    const chars = {};
    chars[holder.id] = Object.assign({}, holder, { items:['r1'] });
    return { start:{ id:'867' }, date:{ year:year, season:0, day:1 }, chars:chars,
      itemInstances:{ r1:inst }, player:{ charId:holder.id, items:[], loadouts:{} } };
  };
  H.pixels = function (state, ref) {
    const canvas = document.createElement('canvas');
    canvas.width = 72; canvas.height = 72;
    FB.paintItem(canvas, state, ref);
    const data = canvas.getContext('2d').getImageData(0, 0, 72, 72).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) {
      hash ^= data[i];
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  };
  window.__southDress = H;
}

test('every South culture wears its own dated wardrobe at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__southDress;
      const shipped = FB.bookmarks(true).map(function (b) { return b.date && b.date.year; })
        .filter(function (year) { return typeof year === 'number'; });
      const years = input.years.concat(shipped.filter(function (year) {
        return input.years.indexOf(year) < 0;
      })).sort(function (a, b) { return a - b; });
      const before = H.snapshot();
      const out = { faults:FB.validateWardrobeData(), selection:FB.periodDress.faults(FBDATA), problems:[],
        declared:Object.keys(FBDATA.wardrobes_south), bases:{}, garments:{}, headwear:{},
        years:years.length, checked:0 };
      input.wardrobes.forEach(function (id) {
        const w = FBDATA.wardrobes[id];
        if (!w || w !== FBDATA.wardrobes_south[id]) { out.problems.push(id + ': not joined'); return; }
        input.parts.forEach(function (part) {
          if (!Array.isArray(w[part]) || !w[part].length) out.problems.push(id + ': leaves out ' + part);
        });
        const last = w.garments[w.garments.length - 1];
        if (Object.keys(last).sort().join(',') !== 'color,garment') {
          out.problems.push(id + ': garments end on a conditional rule');
        }
        (w.dresses || []).forEach(function (entry, at) {
          if (input.south.indexOf(entry.culture) < 0) out.problems.push(id + '.' + at + ': owner ' + entry.culture);
          if (!H.basisOk(entry.basis)) out.problems.push(id + '.' + at + ': basis');
          const kind = entry.basis === 'attested' ? 'attested' : 'approximated';
          out.bases[kind] = (out.bases[kind] || 0) + 1;
        });
      });
      const faith = H.quietFaith(['miaphysite', 'zoroastrian', 'jewish']);
      out.faith = !!faith;
      const cloister = FB.roleCareer('cloister'), labor = FB.roleCareer('labor'), clergy = FB.roleCareer('clergy');
      /* sex, age, station tier, profession */
      const subjects = [['m', 30, 0, labor], ['f', 26, 2, 'none'], ['m', 44, 3, 'none'], ['f', 40, 4, 'none'],
        ['m', 50, 6, 'none'], ['m', 40, 0, cloister], ['m', 45, 2, clergy], ['f', 8, 0, 'none']];
      input.south.forEach(function (culture) {
        years.forEach(function (year) {
          const own = [];
          Object.keys(FBDATA.wardrobes).forEach(function (id) {
            (FBDATA.wardrobes[id].dresses || []).forEach(function (entry) {
              if (entry.culture === culture && H.covers(entry, year)) own.push(id);
            });
          });
          if (own.length !== 1 || input.wardrobes.indexOf(own[0]) < 0) {
            out.problems.push(culture + '@' + year + ': covering wardrobes ' + own.join(','));
            return;
          }
          const state = H.preview(year);
          subjects.forEach(function (row, i) {
            const tag = culture + '@' + year + '#' + i;
            const c = H.person('dress-' + culture + '-' + year + '-' + i, row[0], row[1], year, culture, faith);
            const o = H.opts(row[2], row[3]);
            const explained = FB.periodDress.explain(c, year, state, o);
            input.parts.forEach(function (part) {
              const p = explained.parts && explained.parts[part];
              if (!p || p.wardrobe !== own[0] || p.link !== 'sameDate' || p.owner !== culture) {
                out.problems.push(tag + ' ' + part + ': ' + JSON.stringify(p || null));
              }
            });
            const spec = FB.characterLook(c, year, state, o);
            if (spec.wardrobe !== own[0]) out.problems.push(tag + ': wardrobe ' + spec.wardrobe);
            if (!FB.portraitShapes.known('garment', spec.cloth.kind)) {
              out.problems.push(tag + ': garment ' + spec.cloth.kind);
            }
            if (!FB.portraitShapes.known('headwear', spec.headwear)) {
              out.problems.push(tag + ': headwear ' + spec.headwear);
            }
            out.garments[spec.cloth.kind] = true;
            out.headwear[spec.headwear] = true;
            out.checked++;
          });
        });
      });
      /* Faith rules inside the wardrobes: the Muslim cover, Andalusi men
         mostly bareheaded outside the jurists, Christian monks and clergy in
         their own dress under Islam. */
      const muslim = H.person('faith-arab', 'm', 30, 867, 'arabic', 'sunni');
      out.arabTurban = FB.characterLook(muslim, 867, H.preview(867), H.opts(0, labor)).headwear;
      const andalusi = { turban:0, bare:0 };
      for (let i = 0; i < 30; i++) {
        const man = H.person('faith-andalusi-' + i, 'm', 24 + i, 1066, 'andalusi', 'sunni');
        const head = FB.characterLook(man, 1066, H.preview(1066), H.opts(0, labor)).headwear;
        if (head === 'turban') andalusi.turban++; else andalusi.bare++;
      }
      out.andalusi = andalusi;
      out.andalusiJurist = FB.characterLook(H.person('faith-jurist', 'm', 50, 1066, 'andalusi', 'sunni'), 1066,
        H.preview(1066), H.opts(2, clergy)).headwear;
      out.copticMonk = FB.characterLook(H.person('faith-monk', 'm', 40, 1066, 'coptic', 'miaphysite'), 1066,
        H.preview(1066), H.opts(0, cloister)).cloth.kind;
      const priest = FB.characterLook(H.person('faith-priest', 'm', 40, 867, 'arabic', 'miaphysite'), 867,
        H.preview(867), H.opts(2, clergy));
      out.arabPriest = [priest.cloth.kind, priest.neckChain];
      out.pure = H.snapshot() === before;
      return out;
    }, { south:SOUTH, years:BOOKMARK_YEARS, parts:PARTS, wardrobes:WARDROBES });
    expect(result.faults).toEqual([]);
    expect(result.selection).toEqual([]);
    expect(result.declared.sort()).toEqual(WARDROBES.slice().sort());
    expect(result.faith).toBe(true);
    expect(result.problems).toEqual([]);
    expect(result.years).toBeGreaterThanOrEqual(BOOKMARK_YEARS.length);
    expect(result.checked).toBe(SOUTH.length * result.years * 8);
    expect(result.bases.attested).toBeGreaterThan(5);
    expect(result.bases.approximated).toBeGreaterThan(5);
    ['dalmatica', 'chlamys', 'loros', 'qaba', 'caftan', 'durraa', 'shamma'].forEach(function (shape) {
      expect(result.garments[shape], 'garment ' + shape).toBe(true);
    });
    ['qalansuwa', 'pointedCap', 'maphorion'].forEach(function (shape) {
      expect(result.headwear[shape], 'headwear ' + shape).toBe(true);
    });
    expect(result.arabTurban).toBe('turban');
    expect(result.andalusi.turban).toBeGreaterThan(0);
    expect(result.andalusi.bare).toBeGreaterThan(result.andalusi.turban);
    expect(result.andalusiJurist).toBe('turban');
    expect(result.copticMonk).toBe('habit');
    expect(result.arabPriest).toEqual(['lateVestment', true]);
    expect(result.pure).toBe(true);
  });

test('every South culture paints its plain gear by its own dated profile at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__southDress;
      const shipped = FB.bookmarks(true).map(function (b) { return b.date && b.date.year; })
        .filter(function (year) { return typeof year === 'number'; });
      const years = input.years.concat(shipped.filter(function (year) {
        return input.years.indexOf(year) < 0;
      })).sort(function (a, b) { return a - b; });
      const before = H.snapshot();
      const table = FBDATA.itemArtProfiles;
      const out = { faults:FB.periodItemArt.faults(FBDATA), problems:[], bases:{}, kinds:{},
        declared:Object.keys(FBDATA.item_art_south), checked:0 };
      input.profiles.forEach(function (id) {
        const p = table[id];
        if (!p || p !== FBDATA.item_art_south[id]) { out.problems.push(id + ': not joined'); return; }
        if (input.south.indexOf(p.culture) < 0) out.problems.push(id + ': owner ' + p.culture);
        if (!H.basisOk(p.basis)) out.problems.push(id + ': basis');
        if (p.kinds !== undefined) out.problems.push(id + ': patches an art kind');
        if (!p.items || !p.items.broad_sword) out.problems.push(id + ': no broad_sword');
        Object.keys(p.items || {}).forEach(function (defId) {
          if (!FBDATA.items[defId]) out.problems.push(id + ': unknown item ' + defId);
          const kind = p.items[defId].kind;
          if (kind !== undefined) {
            out.kinds[kind] = true;
            if (!FB.portraitShapes.known('itemArt', kind) && ['bow', 'shield'].indexOf(kind) < 0) {
              out.problems.push(id + ': unknown kind ' + kind);
            }
          }
        });
        const kind = p.basis === 'attested' ? 'attested' : 'approximated';
        out.bases[kind] = (out.bases[kind] || 0) + 1;
      });
      Object.keys(input.garments).forEach(function (id) {
        const p = table[id];
        if (!p || p !== FBDATA.item_art_south[id]) { out.problems.push(id + ': not joined'); return; }
        if (p.tradition !== input.garments[id] || p.culture !== undefined) out.problems.push(id + ': owner');
        if (!H.basisOk(p.basis)) out.problems.push(id + ': basis');
        if (p.kinds !== undefined) out.problems.push(id + ': patches an art kind');
        if (!Object.keys(p.items || {}).length) out.problems.push(id + ': no items');
        Object.keys(p.items || {}).forEach(function (defId) {
          if (!FBDATA.items[defId]) out.problems.push(id + ': unknown item ' + defId);
        });
      });
      const faith = H.quietFaith(['miaphysite', 'zoroastrian', 'jewish']);
      out.faith = !!faith;
      input.south.forEach(function (culture) {
        years.forEach(function (year) {
          const own = Object.keys(table).filter(function (id) {
            return table[id] && table[id].culture === culture && H.covers(table[id], year);
          });
          if (own.length !== 1 || input.profiles.indexOf(own[0]) < 0) {
            out.problems.push(culture + '@' + year + ': covering profiles ' + own.join(','));
            return;
          }
          const holder = H.person('art-' + culture + '-' + year, 'm', 30, year, culture, faith);
          const state = H.itemState(year, holder, 'broad_sword');
          const explained = FB.periodItemArt.explain(state, 'r1', holder);
          const patch = table[own[0]].items.broad_sword;
          const tag = culture + '@' + year;
          if (!explained || explained.byOrigin !== false || explained.culture !== culture ||
              explained.year !== year) {
            out.problems.push(tag + ': context ' + JSON.stringify(explained && [explained.byOrigin,
              explained.culture, explained.year]));
            return;
          }
          if (JSON.stringify(explained.profiles) !== JSON.stringify([own[0]])) {
            out.problems.push(tag + ': profiles ' + explained.profiles.join(','));
          }
          Object.keys(patch).forEach(function (field) {
            if (JSON.stringify(explained.art[field]) !== JSON.stringify(patch[field])) {
              out.problems.push(tag + ': ' + field + ' ' + JSON.stringify(explained.art[field]));
            }
          });
          /* The standalone picture follows the holder's culture too. */
          if (H.pixels(state, 'r1') !== H.pixels(state, 'r1')) out.problems.push(tag + ': picture unstable');
          out.checked++;
        });
      });
      /* A shield in Berber hands is a hide shield; the picture differs from
         the one painted with no profiles. */
      const berber = H.person('art-berber', 'm', 30, 1066, 'berber', faith);
      const shieldState = H.itemState(1066, berber, 'round_shield');
      const shield = FB.periodItemArt.explain(shieldState, 'r1', berber);
      out.berberShield = [shield.art.kind, shield.profiles];
      const withProfiles = H.pixels(shieldState, 'r1');
      const saved = FBDATA.itemArtProfiles;
      try {
        FBDATA.itemArtProfiles = {};
        out.berberShieldPlain = H.pixels(shieldState, 'r1') !== withProfiles;
      } finally {
        FBDATA.itemArtProfiles = saved;
      }
      out.berberShieldAgain = H.pixels(shieldState, 'r1') === withProfiles;
      /* An item with an origin paints by the culture and year that made it:
         a Sasanian bow in an Arab's hands at 1066. */
      const arab = H.person('art-arab', 'm', 30, 1066, 'arabic', faith);
      const origin = FB.periodItemArt.explain(H.itemState(1066, arab, 'steppe_bow', { culture:'persian', year:600 }),
        'r1', null);
      out.origin = [origin.byOrigin, origin.culture, origin.year, origin.art.kind, origin.profiles];
      /* A holder outside the South takes no South profile. */
      const english = H.person('art-english', 'm', 30, 867, 'english', faith);
      const plain = FB.periodItemArt.explain(H.itemState(867, english, 'broad_sword'), 'r1', english);
      out.foreign = (plain.profiles || []).filter(function (id) { return input.profiles.indexOf(id) >= 0; });
      out.pure = H.snapshot() === before;
      return out;
    }, { south:SOUTH, years:BOOKMARK_YEARS, profiles:PROFILES, garments:GARMENT_PROFILES });
    expect(result.faults).toEqual([]);
    expect(result.declared.sort()).toEqual(PROFILES.concat(Object.keys(GARMENT_PROFILES)).sort());
    expect(result.faith).toBe(true);
    expect(result.problems).toEqual([]);
    expect(result.checked).toBeGreaterThanOrEqual(SOUTH.length * BOOKMARK_YEARS.length);
    expect(result.bases.attested).toBeGreaterThan(5);
    expect(result.bases.approximated).toBeGreaterThan(5);
    expect(Object.keys(result.kinds).sort()).toEqual(['bow', 'compositeBow', 'flangedMace', 'hideShield',
      'shield']);
    expect(result.berberShield).toEqual(['hideShield', ['south_berber_islamic']]);
    expect(result.berberShieldPlain).toBe(true);
    expect(result.berberShieldAgain).toBe(true);
    expect(result.origin).toEqual([true, 'persian', 600, 'compositeBow', ['south_persian_sasanian']]);
    expect(result.foreign).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('a real start dresses its South characters from the South wardrobes',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const s = FB.state, year = s.date.year;
      const before = JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
      const out = { year:year, south:0, dressed:0, problems:[] };
      Object.keys(s.chars).forEach(function (id) {
        const c = s.chars[id];
        if (!c || c.dead || input.south.indexOf(c.culture) < 0 || out.south >= 80) return;
        out.south++;
        const explained = FB.periodDress.explain(c, year, s, {});
        /* A government costume, a court of another culture or a faith
           wardrobe may dress a subject from data outside this file. */
        if (explained.government || (explained.court && explained.court.conforms)) return;
        const garments = explained.parts && explained.parts.garments;
        if (garments && garments.link === 'faithProfile') return;
        if (!garments || input.wardrobes.indexOf(garments.wardrobe) < 0 || garments.owner !== c.culture ||
            garments.link !== 'sameDate') {
          out.problems.push(id + ' (' + c.culture + '): ' + JSON.stringify(garments || null));
          return;
        }
        out.dressed++;
        if (typeof FB.characterVisualKey(s, c, {}) !== 'string') out.problems.push(id + ': no key');
      });
      out.pure = JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() === before;
      return out;
    }, { south:SOUTH, wardrobes:WARDROBES });
    expect(result.year).toBe(867);
    expect(result.south).toBeGreaterThan(0);
    expect(result.dressed).toBeGreaterThan(0);
    expect(result.problems).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('an imported JSON mod replaces South dress and item art, and overlapping or unknown data is rejected',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [southMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__southDress;
      const faith = H.quietFaith(['miaphysite', 'zoroastrian', 'jewish']);
      const labor = FB.roleCareer('labor');
      const out = { faith:!!faith };
      function parts(culture, year) {
        const c = H.person('mod-' + culture + '-' + year, 'm', 30, year, culture, faith);
        const explained = FB.periodDress.explain(c, year, H.preview(year), H.opts(0, labor));
        const spec = FB.characterLook(c, year, H.preview(year), H.opts(0, labor));
        const row = {};
        Object.keys(explained.parts).forEach(function (part) {
          row[part] = [explained.parts[part].wardrobe, explained.parts[part].link, explained.parts[part].owner];
        });
        /* The cloth keeps the rule's colour within the per-identity shift. */
        const raw = spec.cloth.raw;
        return { parts:row, kind:spec.cloth.kind, raw:raw.slice(),
          modCloth:Math.abs(raw[0] - 12) <= 12 && Math.abs(raw[1] - 34) <= 3 && Math.abs(raw[2] - 56) <= 5 };
      }
      out.nubian867 = parts('nubian', 867);
      out.nubian500 = parts('nubian', 500);
      function sword(year) {
        const holder = H.person('mod-berber-' + year, 'm', 30, year, 'berber', faith);
        const explained = FB.periodItemArt.explain(H.itemState(year, holder, 'broad_sword'), 'r1', holder);
        return { metals:explained.art.metals, gems:explained.art.gems, grips:explained.art.grips,
          first:explained.profiles[0] };
      }
      out.sword867 = sword(867);
      out.sword1066 = sword(1066);
      out.mauriGrips = FBDATA.itemArtProfiles.south_berber_mauri.items.broad_sword.grips;
      out.mods = FB.mods.count();
      /* Rejected before anything changes. */
      const candidates = [
        ['overlapping dress', { wardrobes:{ probe_arab_overlap:{
          garments:[{ garment:'robe', color:[1, 2, 3] }],
          dresses:[{ culture:'arabic', yearMin:800, yearMax:900, basis:'attested' }] } } },
          /dress culture:arabic in overlapping years/],
        ['overlapping item art', { itemArtProfiles:{ probe_persian_overlap:{ basis:'attested',
          culture:'persian', yearMin:900, yearMax:950, items:{ broad_sword:{ metals:['#010203'] } } } } },
          /overlaps the years of itemArtProfiles\.south_persian_caliphal/],
        ['unknown item', { itemArtProfiles:{ probe_unknown_item:{ basis:'attested', culture:'nubian',
          yearMin:2000, items:{ probe_no_such_item:{ metals:['#010203'] } } } } },
          /names an unknown item/]
      ];
      const before = H.snapshot();
      out.rejected = candidates.map(function (row) {
        const messages = FB.mods.validate(row[1]);
        let thrown = '';
        try { FB.mods.apply(row[1]); } catch (error) { thrown = error.message; }
        return { label:row[0], matched:messages.some(function (m) { return row[2].test(m); }),
          applyRejected:!!thrown && row[2].test(thrown), message:messages.join(' / ') };
      });
      out.unchanged = H.snapshot() === before;
      return out;
    });
    expect(result.faith).toBe(true);
    expect(result.mods).toBe(1);
    /* The replaced Christian Nubian wardrobe supplies only garments; the
       other parts come from the culture's earlier dated wardrobe. */
    expect(result.nubian867.parts).toEqual({ garments:['south_nubia', 'sameDate', 'nubian'],
      trim:['south_aksum', 'earlierDate', 'nubian'], fur:['south_aksum', 'earlierDate', 'nubian'],
      headwear:['south_aksum', 'earlierDate', 'nubian'], chain:['south_aksum', 'earlierDate', 'nubian'] });
    expect(result.nubian867.kind).toBe('shamma');
    expect(result.nubian867.modCloth, JSON.stringify(result.nubian867.raw)).toBe(true);
    expect(result.nubian500.modCloth).toBe(false);
    expect(result.nubian500.parts).toEqual({ garments:['south_aksum', 'sameDate', 'nubian'],
      trim:['south_aksum', 'sameDate', 'nubian'], fur:['south_aksum', 'sameDate', 'nubian'],
      headwear:['south_aksum', 'sameDate', 'nubian'], chain:['south_aksum', 'sameDate', 'nubian'] });
    /* Each art field from the nearest profile that sets it. */
    expect(result.sword867).toEqual({ metals:['#102030'], gems:['#405060'], grips:result.mauriGrips,
      first:'south_berber_islamic' });
    expect(result.sword1066).toEqual({ metals:['#102030'], gems:['#405060'], grips:result.mauriGrips,
      first:'probe_berber_late' });
    result.rejected.forEach(function (row) {
      expect(row, row.label + ': ' + row.message).toEqual({ label:row.label, matched:true, applyRejected:true,
        message:row.message });
    });
    expect(result.rejected.length).toBe(3);
    expect(result.unchanged).toBe(true);
  });
