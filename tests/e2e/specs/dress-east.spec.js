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
  'data/wardrobes.js',
  'data/wardrobes_east.js',
  'data/item_art_east.js',
  'data/looks.js',
  'data/looks_east.js',
  'data/cultures.js',
  'data/eras.js',
  'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* East dress and item art: the regional wardrobes and item art profiles of
   the byzantine_caucasian, slavic_baltic, steppe and uralic cultures. Other
   regional files add their own entries, so the spec checks the ids listed
   here, not whole tables. Every state is staged directly or read from a
   fresh start; no daily simulation runs. */
const EAST_CULTURES = ['armenian', 'baltic', 'finnic', 'georgian', 'greek', 'khazar', 'magyar',
  'rus', 'sami', 'slavic', 'turkic'];
const EAST_TRADITIONS = ['byzantine_caucasian', 'slavic_baltic', 'steppe', 'uralic'];
const BOOKMARK_YEARS = [451, 476, 493, 568, 634, 711, 800, 867, 1066, 1096, 1204, 1241];
const EAST_WARDROBES = ['east_baltic', 'east_byzantine_komnenian', 'east_byzantine_middle',
  'east_caucasus_bagratid', 'east_caucasus_early', 'east_finnic', 'east_magyar_kingdom',
  'east_roman_greek', 'east_rus_varangian', 'east_sami', 'east_slavic_early', 'east_slavic_high',
  'east_steppe_early', 'east_steppe_late'];
const EAST_ART = ['east_armenian_early', 'east_armenian_late', 'east_baltic', 'east_finnic_early',
  'east_finnic_late', 'east_georgian_early', 'east_georgian_late', 'east_greek_late',
  'east_greek_late_antique', 'east_greek_middle', 'east_khazar', 'east_magyar_conquest',
  'east_magyar_kingdom', 'east_rus_christian', 'east_rus_pagan', 'east_sami', 'east_slavic_early',
  'east_slavic_late', 'east_steppe_early', 'east_steppe_late', 'east_turkic_early',
  'east_turkic_late'];
const PARTS = ['garments', 'trim', 'fur', 'headwear'];

/* A second, independent configuration through a real JSON import: one
   East wardrobe and one item art profile replaced whole by id. */
const eastMod = JSON.parse(JSON.stringify({
  name:'East dress probe',
  wardrobes:{
    east_rus_varangian:{
      dresses:[{ culture:'rus', yearMax:987,
        basis:{ from:'rus', year:950, reason:'A probe dress for the import test.' } }],
      garments:[{ garment:'shamma', color:[220, 214, 196] }],
      trim:[{ color:[120, 40, 40] }],
      fur:[{ color:[90, 70, 50] }],
      headwear:[{ child:false, headwear:'pointedCap' }]
    }
  },
  itemArtProfiles:{
    east_rus_pagan:{
      basis:{ from:'rus', year:950, reason:'A probe profile for the import test.' },
      culture:'rus', yearMax:987,
      items:{ devotional_pendant:{ kind:'amuletCase' } }
    }
  }
}));

/* Shared page helpers, installed as window.__east in each page. */
function installHelpers(input) {
  const E = { wardrobes:input.wardrobes, artIds:input.art, parts:input.parts };
  E.era = function (year) {
    return year < 600 ? 'late_antique' : year < 1066 ? 'early_medieval' : 'high_medieval';
  };
  /* A read-only campaign state for a year: no realms, so no foreign court. */
  E.preview = function (year, chars, instances, player) {
    return { start:{ id:'867', era:E.era(year) }, date:{ year:year, season:0, day:1 },
      chars:chars || {}, itemInstances:instances || {}, player:player || null };
  };
  /* Adults of 30. */
  E.person = function (id, sex, year, culture, religion) {
    return { id:id, name:'East ' + id, sex:sex, born:year - 30, culture:culture,
      religion:religion, dyn:'of Dress', health:8, traits:[], station:0, role:'none' };
  };
  E.opts = function (tier) {
    return { loadout:{}, tier:tier || 0, profession:'none' };
  };
  E.explain = function (c, year, state, tier) {
    return FB.periodDress.explain(c, year, state || E.preview(year), E.opts(tier));
  };
  E.look = function (c, year, state, tier) {
    const spec = FB.characterLook(c, year, state || E.preview(year), E.opts(tier));
    return { wardrobe:spec.wardrobe, kind:spec.cloth.kind, headwear:spec.headwear };
  };
  E.dressed = function (id, sex, culture, religion, year, tier) {
    const c = E.person(id, sex, year, culture, religion);
    const why = E.explain(c, year, null, tier);
    const look = E.look(c, year, null, tier);
    return { kind:look.kind, headwear:look.headwear,
      garments:why.parts ? [why.parts.garments.wardrobe, why.parts.garments.link,
        why.parts.garments.owner || ''] : null };
  };
  E.basisOk = function (basis) {
    if (basis === 'attested') return true;
    return !!basis && typeof basis.from === 'string' && typeof basis.year === 'number' &&
      typeof basis.reason === 'string' && basis.reason.length > 0 && basis.reason.length <= 240 &&
      (FB.cultureExists(basis.from, null) || !!(FBDATA.cultureTraditions || {})[basis.from]);
  };
  /* The dresses entry a part came from. */
  E.entryOf = function (part) {
    const wardrobe = FBDATA.wardrobes[part.wardrobe];
    const list = wardrobe && Array.isArray(wardrobe.dresses) ? wardrobe.dresses : [];
    return list.filter(function (entry) {
      return (entry.culture === part.owner || entry.tradition === part.owner) &&
        entry.yearMin === part.yearMin && entry.yearMax === part.yearMax;
    })[0] || null;
  };
  /* An item held by a person of a culture in a staged year. */
  E.held = function (defId, culture, religion, year) {
    const holder = E.person('holder', 'm', year, culture, religion);
    return E.preview(year, { holder:holder },
      { i1:{ defId:defId, quality:'plain', visualSeed:21 } }, { charId:'holder', items:['i1'], loadouts:{} });
  };
  E.art = function (defId, culture, religion, year) {
    const s = E.held(defId, culture, religion, year);
    const out = FB.periodItemArt.explain(s, 'i1', s.chars.holder);
    return { art:out.art, profiles:out.profiles, culture:out.culture, byOrigin:out.byOrigin };
  };
  E.roots = function () {
    return JSON.stringify([FBDATA.wardrobes, FBDATA.itemArtProfiles, FBDATA.looks]) + '|' +
      JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  E.pixels = function (w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    draw(canvas);
    const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) {
      hash ^= data[i];
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  };
  window.__east = E;
}
const HELPER_INPUT = { wardrobes:EAST_WARDROBES, art:EAST_ART, parts:PARTS };

test('every East culture wears its own dated dress and item art with a basis at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function (input) {
      const E = window.__east;
      const before = E.roots();
      const out = {
        dressFaults:FB.periodDress.faults(FBDATA), artFaults:FB.periodItemArt.faults(FBDATA),
        wardrobeFaults:FB.validateWardrobeData(),
        wardrobeIds:Object.keys(FBDATA.wardrobes_east).sort(),
        artIds:Object.keys(FBDATA.item_art_east).sort(),
        joined:[], dressChecked:0, dressFaultsAt:[], artChecked:0, artFaultsAt:[], uncovered:[]
      };
      E.wardrobes.forEach(function (id) {
        const w = FBDATA.wardrobes_east[id];
        if (!w || FBDATA.wardrobes[id] !== w) { out.joined.push('wardrobe:' + id); return; }
        /* Each wardrobe declares the four parts and leaves the chain to the era. */
        E.parts.forEach(function (part) {
          if (!Array.isArray(w[part]) || !w[part].length) out.joined.push(id + ' lacks ' + part);
        });
        if (w.chain !== undefined) out.joined.push(id + ' declares chain');
      });
      E.artIds.forEach(function (id) {
        if (!FBDATA.item_art_east[id] || FBDATA.itemArtProfiles[id] !== FBDATA.item_art_east[id]) {
          out.joined.push('art:' + id);
        }
      });
      input.cultures.forEach(function (culture) {
        input.years.forEach(function (year) {
          const state = E.preview(year);
          /* A commoner man, a woman and a landed man each wear four parts
             of an East wardrobe from a dated entry of their own culture.
             Subjects here hold a faith no regional data dresses or
             profiles, so only the culture chain applies. */
          [['m', 0], ['f', 0], ['m', 3]].forEach(function (row, n) {
            const c = E.person('dress-' + culture + '-' + year + '-' + n, row[0], year, culture, input.faith);
            const why = E.explain(c, year, state, row[1]);
            out.dressChecked++;
            E.parts.forEach(function (part) {
              const p = why.parts && why.parts[part];
              const entry = p ? E.entryOf(p) : null;
              if (!p || E.wardrobes.indexOf(p.wardrobe) < 0 || p.link !== 'sameDate' ||
                  p.owner !== culture || !entry || !E.basisOk(entry.basis)) {
                out.dressFaultsAt.push(culture + '@' + year + ':' + n + ':' + part + ':' +
                  (p ? p.wardrobe + '/' + p.link + '/' + p.owner : 'none'));
              }
            });
            if (!why.parts || why.parts.chain.link !== 'baseWardrobe') {
              out.dressFaultsAt.push(culture + '@' + year + ':' + n + ':chain');
            }
          });
          /* Exactly one East profile of the culture covers the year, with a
             basis, and every item it patches paints from it first. */
          const covering = E.artIds.filter(function (id) {
            const p = FBDATA.itemArtProfiles[id];
            return p.culture === culture && (p.yearMin === undefined || year >= p.yearMin) &&
              (p.yearMax === undefined || year <= p.yearMax);
          });
          out.artChecked++;
          if (covering.length !== 1 || !E.basisOk(FBDATA.itemArtProfiles[covering[0]].basis)) {
            out.artFaultsAt.push(culture + '@' + year + ':cover:' + covering.join(','));
            return;
          }
          const profile = FBDATA.itemArtProfiles[covering[0]];
          Object.keys(profile.items).forEach(function (defId) {
            const read = E.art(defId, culture, input.faith, year);
            const patch = profile.items[defId];
            const painted = Object.keys(patch).every(function (key) {
              return JSON.stringify(read.art[key]) === JSON.stringify(patch[key]);
            });
            if (read.profiles[0] !== covering[0] || read.byOrigin !== false || read.culture !== culture ||
                !painted) {
              out.artFaultsAt.push(culture + '@' + year + ':' + defId + ':' + read.profiles.join(','));
            }
          });
        });
      });
      /* Every culture of the four East traditions reaches East dress through
         itself, a parent or its tradition. */
      Object.keys(FBDATA.cultures).forEach(function (id) {
        if (!FB.cultureExists(id, null)) return;
        if (input.traditions.indexOf(FB.cultureGroup(id, null)) < 0) return;
        const why = E.explain(E.person('reach-' + id, 'm', 867, id, input.faith), 867, E.preview(867), 0);
        if (!why.parts || E.wardrobes.indexOf(why.parts.garments.wardrobe) < 0) out.uncovered.push(id);
      });
      out.pure = E.roots() === before;
      return out;
    }, { cultures:EAST_CULTURES, years:BOOKMARK_YEARS, traditions:EAST_TRADITIONS, faith:'tengri' });
    expect(result.dressFaults).toEqual([]);
    expect(result.artFaults).toEqual([]);
    expect(result.wardrobeFaults).toEqual([]);
    expect(result.wardrobeIds).toEqual(EAST_WARDROBES);
    expect(result.artIds).toEqual(EAST_ART);
    expect(result.joined).toEqual([]);
    expect(result.dressChecked).toBe(EAST_CULTURES.length * BOOKMARK_YEARS.length * 3);
    expect(result.dressFaultsAt).toEqual([]);
    expect(result.artChecked).toBe(EAST_CULTURES.length * BOOKMARK_YEARS.length);
    expect(result.artFaultsAt).toEqual([]);
    expect(result.uncovered).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('East dress and item art follow the period starting points and paint deterministically',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function () {
      const E = window.__east;
      const before = E.roots();
      const out = {
        greek476Emperor:E.dressed('g476e', 'm', 'greek', 'orthodox', 476, 7),
        /* Late antique tier 3 is unlanded gentry; tier 4 holds land. */
        greek476Gentry:E.dressed('g476g', 'm', 'greek', 'orthodox', 476, 3),
        greek476Lord:E.dressed('g476l', 'm', 'greek', 'orthodox', 476, 4),
        greek867Emperor:E.dressed('g867e', 'm', 'greek', 'orthodox', 867, 7),
        greek867Lady:E.dressed('g867w', 'f', 'greek', 'orthodox', 867, 2),
        greek1096Lord:E.dressed('g1096l', 'm', 'greek', 'orthodox', 1096, 3),
        georgian1204Queen:E.dressed('ka1204q', 'f', 'georgian', 'orthodox', 1204, 6),
        armenian634Lord:E.dressed('hy634l', 'm', 'armenian', 'miaphysite', 634, 3),
        rus950Man:E.dressed('rus950m', 'm', 'rus', 'slavic_pagan', 950, 0),
        rus950Lord:E.dressed('rus950l', 'm', 'rus', 'slavic_pagan', 950, 3),
        rus950Woman:E.dressed('rus950w', 'f', 'rus', 'slavic_pagan', 950, 0),
        rus1096Lady:E.dressed('rus1096w', 'f', 'rus', 'orthodox', 1096, 3),
        turkic800Man:E.dressed('tr800m', 'm', 'turkic', 'tengri', 800, 0),
        turkic1096Muslim:E.dressed('tr1096m', 'm', 'turkic', 'sunni', 1096, 0),
        magyar800Man:E.dressed('hu800m', 'm', 'magyar', 'tengri', 800, 0),
        magyar1096Lord:E.dressed('hu1096l', 'm', 'magyar', 'catholic', 1096, 3),
        finnic1066Woman:E.dressed('fi1066w', 'f', 'finnic', 'slavic_pagan', 1066, 0)
      };
      /* Head ornaments and caps over a sample of each people. */
      function heads(culture, religion, year, sex, n) {
        const seen = {};
        for (let i = 0; i < n; i++) {
          const look = E.look(E.person('head-' + culture + '-' + i, sex, year, culture, religion), year, null, 0);
          seen[look.headwear] = (seen[look.headwear] || 0) + 1;
        }
        return seen;
      }
      out.slavicWomen = heads('slavic', 'orthodox', 1096, 'f', 60);
      out.balticWomen = heads('baltic', 'slavic_pagan', 1066, 'f', 60);
      out.turkicMen = heads('turkic', 'tengri', 800, 'm', 60);
      out.samiMen = heads('sami', 'slavic_pagan', 867, 'm', 30);

      /* Item art by culture and period. */
      function art(defId, culture, religion, year) {
        const read = E.art(defId, culture, religion, year);
        return { kind:read.art.kind, curve:!!read.art.curve, cross:!!read.art.cross,
          hammer:!!read.art.hammer, lapped:!!read.art.lapped, bands:!!read.art.bands,
          profiles:read.profiles };
      }
      out.turkicBow = art('steppe_bow', 'turkic', 'tengri', 800);
      out.turkicShield = art('round_shield', 'turkic', 'tengri', 800);
      out.khazarSword = art('broad_sword', 'khazar', 'tengri', 800);
      out.turkic634Sword = art('broad_sword', 'turkic', 'tengri', 634);
      out.magyar1241Sword = art('broad_sword', 'magyar', 'catholic', 1241);
      out.greek867Kite = art('kite_shield', 'greek', 'orthodox', 867);
      out.greek1096Kite = art('kite_shield', 'greek', 'orthodox', 1096);
      out.greek476Jack = art('padded_jack', 'greek', 'orthodox', 476);
      out.armenianJack = art('padded_jack', 'armenian', 'miaphysite', 634);
      out.rus950Pendant = art('devotional_pendant', 'rus', 'slavic_pagan', 950);
      out.rus1096Pendant = art('devotional_pendant', 'rus', 'orthodox', 1096);
      out.balticTorc = art('torc', 'baltic', 'slavic_pagan', 1066);
      out.englishBow = art('steppe_bow', 'english', 'catholic', 800);

      /* The item picture changes with the profile and paints the same twice. */
      const bowState = E.held('steppe_bow', 'turkic', 'tengri', 800);
      function bowPixels() {
        return E.pixels(72, 72, function (canvas) { FB.paintItem(canvas, bowState, 'i1'); });
      }
      const profiled = bowPixels();
      const saved = FBDATA.itemArtProfiles;
      let plain;
      FBDATA.itemArtProfiles = {};
      try { plain = bowPixels(); } finally { FBDATA.itemArtProfiles = saved; }
      out.bowPixels = { changed:profiled !== plain, stable:bowPixels() === profiled };

      /* Each East wardrobe paints its sitters the same twice at bust and
         figure size, in the regional shapes. */
      const sitters = [['greek', 'orthodox', 476, 'm', 7], ['greek', 'orthodox', 867, 'f', 2],
        ['greek', 'orthodox', 1096, 'm', 6], ['armenian', 'miaphysite', 634, 'm', 3],
        ['armenian', 'miaphysite', 1066, 'f', 2], ['slavic', 'slavic_pagan', 800, 'f', 0],
        ['slavic', 'orthodox', 1096, 'm', 6], ['rus', 'slavic_pagan', 950, 'f', 3],
        ['turkic', 'tengri', 800, 'm', 4], ['turkic', 'tengri', 1204, 'm', 3],
        ['magyar', 'catholic', 1096, 'm', 3], ['baltic', 'slavic_pagan', 1204, 'f', 0],
        ['finnic', 'slavic_pagan', 1066, 'f', 3], ['sami', 'slavic_pagan', 867, 'm', 0]];
      out.painted = sitters.map(function (row, i) {
        const c = E.person('sitter-' + i, row[3], row[2], row[0], row[1]);
        const s = E.preview(row[2]);
        const o = E.opts(row[4]);
        const bust = function () {
          return E.pixels(96, 108, function (canvas) {
            FB.paintPortrait(canvas, c, row[2], Object.assign({ state:s }, o));
          });
        };
        const figure = function () {
          return E.pixels(120, 220, function (canvas) { FB.paintPaperDoll(canvas, c, s, o); });
        };
        const first = bust(), second = bust(), f1 = figure(), f2 = figure();
        const why = E.explain(c, row[2], s, row[4]);
        return { east:E.wardrobes.indexOf(why.parts.garments.wardrobe) >= 0,
          bust:first === second, figure:f1 === f2 };
      });
      out.pure = E.roots() === before;
      return out;
    });
    expect(result.greek476Emperor).toMatchObject({ kind:'chlamys', headwear:'diadem',
      garments:['east_roman_greek', 'sameDate', 'greek'] });
    expect(result.greek476Gentry.kind).toBe('lateCivil');
    expect(result.greek476Lord.kind).toBe('chlamys');
    expect(result.greek867Emperor).toMatchObject({ kind:'loros', headwear:'imperial',
      garments:['east_byzantine_middle', 'sameDate', 'greek'] });
    expect(result.greek867Lady.kind).toBe('dalmatica');
    expect(result.greek1096Lord).toMatchObject({ kind:'caftan',
      garments:['east_byzantine_komnenian', 'sameDate', 'greek'] });
    expect(result.georgian1204Queen).toMatchObject({ kind:'loros',
      garments:['east_byzantine_komnenian', 'sameDate', 'georgian'] });
    expect(result.armenian634Lord).toMatchObject({ kind:'qaba', headwear:'qalansuwa',
      garments:['east_caucasus_early', 'sameDate', 'armenian'] });
    expect(result.rus950Man.kind).toBe('tunic');
    expect(result.rus950Lord.kind).toBe('chlamys');
    expect(result.rus950Woman).toMatchObject({ kind:'apronDress',
      garments:['east_rus_varangian', 'sameDate', 'rus'] });
    expect(result.rus1096Lady).toMatchObject({ kind:'dalmatica',
      garments:['east_slavic_high', 'sameDate', 'rus'] });
    expect(result.turkic800Man.kind).toBe('caftan');
    expect(result.turkic1096Muslim).toMatchObject({ kind:'caftan', headwear:'turban',
      garments:['east_steppe_late', 'sameDate', 'turkic'] });
    expect(result.magyar800Man).toMatchObject({ kind:'caftan',
      garments:['east_steppe_early', 'sameDate', 'magyar'] });
    expect(result.magyar1096Lord).toMatchObject({ kind:'court',
      garments:['east_magyar_kingdom', 'sameDate', 'magyar'] });
    expect(result.finnic1066Woman.kind).toBe('apronDress');

    expect(result.slavicWomen.templeRings).toBeGreaterThan(0);
    expect(result.balticWomen.templeRings).toBeGreaterThan(0);
    expect(result.turkicMen.pointedCap).toBeGreaterThan(0);
    expect(Object.keys(result.samiMen).sort()).toEqual(['furHat', 'pointedCap']);

    expect(result.turkicBow).toMatchObject({ kind:'compositeBow', profiles:['east_turkic_late'] });
    expect(result.turkicShield.kind).toBe('hideShield');
    expect(result.khazarSword).toMatchObject({ kind:'sword', curve:true, profiles:['east_khazar'] });
    expect(result.turkic634Sword).toMatchObject({ kind:'sword', curve:false });
    expect(result.magyar1241Sword).toMatchObject({ kind:'sword', curve:false });
    expect(result.greek867Kite.kind).toBe('shield');
    expect(result.greek1096Kite).toMatchObject({ kind:'kiteShield', profiles:['east_greek_late'] });
    expect(result.greek476Jack).toMatchObject({ bands:true, lapped:false });
    expect(result.armenianJack).toMatchObject({ bands:false, lapped:true });
    expect(result.rus950Pendant).toMatchObject({ hammer:true, cross:false });
    expect(result.rus1096Pendant).toMatchObject({ hammer:false, cross:true });
    expect(result.balticTorc.kind).toBe('torc');
    expect(result.englishBow.profiles.filter(function (id) { return /^east_/.test(id); })).toEqual([]);
    expect(result.bowPixels).toEqual({ changed:true, stable:true });

    result.painted.forEach(function (row, i) {
      expect(row, 'sitter ' + i).toEqual({ east:true, bust:true, figure:true });
    });
    expect(result.pure).toBe(true);
  });

/* A start's own cultures and characters, read from the live campaign: the
   dress and item art of each start-only culture named, and the dress of
   every living East character. */
async function liveEast(page, startCultures) {
  await page.evaluate(installHelpers, HELPER_INPUT);
  return page.evaluate(function (input) {
    const E = window.__east, state = FB.state, year = state.date.year;
    const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
    const out = { year:year, dress:{}, art:{}, east:0, conformed:0, general:[] };
    /* The start's cultures without its realms, so no foreign court applies. */
    const quiet = { start:state.start, date:state.date };
    input.cultures.forEach(function (id) {
      const c = E.person('live-' + id, 'm', year, id, 'tengri');
      const why = FB.periodDress.explain(c, year, quiet, E.opts(0));
      const p = why.parts && why.parts.garments;
      out.dress[id] = p ? [p.wardrobe, p.link, p.owner || ''] : null;
      const read = FB.periodItemArt.explain(quiet, { defId:'steppe_bow', quality:'plain', visualSeed:5 }, c);
      out.art[id] = read ? [read.art.kind, read.profiles[0] || ''] : null;
    });
    Object.keys(state.chars).slice(0, 400).forEach(function (id) {
      const c = state.chars[id];
      if (!c || c.dead || typeof c.culture !== 'string' ||
          input.traditions.indexOf(FB.cultureGroup(c.culture, state)) < 0) return;
      const why = FB.periodDress.explain(c, year, state, {});
      if (!why.applied || why.government) return;
      out.east++;
      if (why.court && why.court.conforms) { out.conformed++; return; }
      const p = why.parts && why.parts.garments;
      if (!p || (input.wardrobes.indexOf(p.wardrobe) < 0 && p.link !== 'faithProfile')) {
        out.general.push(id + ':' + c.culture + ':' + (p ? p.wardrobe + '/' + p.link : 'none'));
      }
    });
    out.pure = JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
    return out;
  }, { cultures:startCultures, traditions:EAST_TRADITIONS, wardrobes:EAST_WARDROBES });
}

test('the 476 start dresses Isaurians, steppe followings and East characters from East data',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '476');
    const result = await liveEast(page, ['isaurian', 'oghuric_476', 'central_steppe_476']);
    expect(result.year).toBe(476);
    expect(result.dress).toEqual({
      isaurian:['east_roman_greek', 'parentCulture', 'greek'],
      oghuric_476:['east_steppe_early', 'traditionProfile', 'steppe'],
      central_steppe_476:['east_steppe_early', 'traditionProfile', 'steppe']
    });
    expect(result.art).toEqual({
      isaurian:['compositeBow', 'east_greek_late_antique'],
      oghuric_476:['compositeBow', 'east_steppe_early'],
      central_steppe_476:['compositeBow', 'east_steppe_early']
    });
    expect(result.east).toBeGreaterThan(0);
    expect(result.general).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('the 1204 start dresses the Khitan court and East characters from East data',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '1204');
    const result = await liveEast(page, ['khitan_court_1204']);
    expect(result.year).toBe(1204);
    expect(result.dress).toEqual({ khitan_court_1204:['east_steppe_late', 'parentCulture', 'turkic'] });
    expect(result.art).toEqual({ khitan_court_1204:['compositeBow', 'east_turkic_late'] });
    expect(result.east).toBeGreaterThan(0);
    expect(result.general).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('an imported JSON mod replaces one East wardrobe and one item art profile by id',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [eastMod]);
    await page.evaluate(installHelpers, HELPER_INPUT);
    const result = await page.evaluate(function () {
      const E = window.__east;
      const before = E.roots();
      function art(defId, culture, religion, year) {
        const read = E.art(defId, culture, religion, year);
        return { kind:read.art.kind, cross:!!read.art.cross, hammer:!!read.art.hammer,
          profiles:read.profiles };
      }
      const out = {
        installed:FB.mods.count(),
        dressFaults:FB.periodDress.faults(FBDATA), artFaults:FB.periodItemArt.faults(FBDATA),
        rus950:E.dressed('mod-rus950', 'm', 'rus', 'slavic_pagan', 950, 0),
        rus950Woman:E.dressed('mod-rus950w', 'f', 'rus', 'slavic_pagan', 950, 0),
        rus1096Lord:E.dressed('mod-rus1096', 'm', 'rus', 'orthodox', 1096, 3),
        slavic950Lord:E.dressed('mod-slavic950', 'm', 'slavic', 'slavic_pagan', 950, 3),
        pendant950:art('devotional_pendant', 'rus', 'slavic_pagan', 950),
        torc950:art('torc', 'rus', 'slavic_pagan', 950),
        pendant1096:art('devotional_pendant', 'rus', 'orthodox', 1096),
        slavicTorc:art('torc', 'slavic', 'slavic_pagan', 950)
      };
      out.pure = E.roots() === before;
      return out;
    });
    expect(result.installed).toBe(1);
    expect(result.dressFaults).toEqual([]);
    expect(result.artFaults).toEqual([]);
    expect(result.rus950).toMatchObject({ kind:'shamma', headwear:'pointedCap',
      garments:['east_rus_varangian', 'sameDate', 'rus'] });
    expect(result.rus950Woman.kind).toBe('shamma');
    expect(result.rus1096Lord).toMatchObject({ kind:'caftan',
      garments:['east_slavic_high', 'sameDate', 'rus'] });
    expect(result.slavic950Lord).toMatchObject({ kind:'caftan',
      garments:['east_slavic_high', 'sameDate', 'slavic'] });
    /* The replaced profile sets only the kind; the cross comes from the
       nearest later Rus profile, as do the neck ring fields. The later
       profile leaves the kind out, so the import's kind reaches it too. */
    expect(result.pendant950).toMatchObject({ kind:'amuletCase', cross:true, hammer:false,
      profiles:['east_rus_pagan', 'east_rus_christian'] });
    expect(result.torc950).toMatchObject({ kind:'torc', profiles:['east_rus_christian'] });
    expect(result.pendant1096).toMatchObject({ kind:'amuletCase', cross:true,
      profiles:['east_rus_christian', 'east_rus_pagan'] });
    expect(result.slavicTorc).toMatchObject({ kind:'torc', profiles:['east_slavic_late'] });
    expect(result.pure).toBe(true);
  });
