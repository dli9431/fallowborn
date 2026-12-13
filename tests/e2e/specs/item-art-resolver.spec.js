'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/items.js',
  'js/mods.js',
  'js/model.js',
  'data/looks.js',
  'data/item_art_west.js',
  'data/item_art_east.js',
  'data/item_art_south.js',
  'data/map_data.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
// These openers also load the figure files the worn figure keys read.
const { openGame, openGameWithMods } = require('../support/figure-files');

/* The shipped West, East and South profiles now cover every year of every
   culture and of the West European tradition, and an imported profile may
   not overlap a shipped one of the same owner. Each fixture is therefore
   imported with its probes moved to owners no shipped profile names: a
   culture the same mod adds, and the Uralic tradition. */
function relocated(source, owners, cultures) {
  const mod = JSON.parse(JSON.stringify(source));
  Object.keys(mod.itemArtProfiles).forEach(function (id) {
    const profile = mod.itemArtProfiles[id];
    ['culture', 'tradition'].forEach(function (type) {
      if (owners[profile[type]]) profile[type] = owners[profile[type]];
    });
    if (profile.basis && owners[profile.basis.from]) profile.basis.from = owners[profile.basis.from];
  });
  mod.cultures = cultures;
  return mod;
}
const cultureMod = relocated(require('../fixtures/authoring/item-art-profiles-culture.json'),
  { frankish:'probe_franks', west_european:'uralic' },
  { probe_franks:{ name:'Probe Franks', parent:'frankish', tradition:'uralic' } });
const faithMod = relocated(require('../fixtures/authoring/item-art-profiles-faith.json'),
  { norse:'probe_norse' }, { probe_norse:{ name:'Probe Norse', parent:'norse' } });

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

/* Item art profiles: an item's art kind, materials and motifs follow the
   culture, tradition or faith and the year that shaped it. An item with a
   saved origin {culture, year} paints by it; any other item paints by its
   holder's culture, faith and the current year. Every state here is staged
   directly, so no daily simulation runs. */

/* Shared page helpers, installed as window.__itemArt in each page. */
function installHelpers() {
  const H = {};
  H.person = function (id, culture, religion, traits, year) {
    return { id:id, name:'Art ' + id, sex:'m', born:(year || 867) - 30, culture:culture,
      religion:religion, dyn:'of Art', health:8, traits:traits || [], station:0, role:'none' };
  };
  /* A read-only campaign state: start, date, people, item instances and the
     household's armory and loadouts. */
  H.state = function (year, era, chars, instances, player) {
    const start = { id:'867' };
    if (era) start.era = era;
    return { start:start, date:{ year:year, season:0, day:1 }, chars:chars || {},
      itemInstances:instances || {}, player:player || null };
  };
  H.sorted = function (value) {
    if (Array.isArray(value)) return value.map(H.sorted);
    if (!value || typeof value !== 'object') return value;
    const out = {};
    Object.keys(value).sort().forEach(function (key) { out[key] = H.sorted(value[key]); });
    return out;
  };
  H.defArt = function (defId) {
    return H.sorted(Object.assign({ kind:'generic' }, FBDATA.items[defId].art));
  };
  H.art = function (state, value, holder) {
    const out = FB.periodItemArt.explain(state, value, holder || null);
    return Object.assign({}, out, { art:H.sorted(out.art) });
  };
  /* A hash of the item picture FB.paintItem draws. */
  H.pixels = function (state, value) {
    const canvas = document.createElement('canvas');
    canvas.width = 72; canvas.height = 72;
    FB.paintItem(canvas, state, value);
    const data = canvas.getContext('2d').getImageData(0, 0, 72, 72).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) {
      hash ^= data[i];
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
  };
  H.pure = function (state) {
    return JSON.stringify(state) + '|' + JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  /* Leaves only the named profiles, so later native data cannot change the
     expectations of an imported fixture. */
  H.keepOnly = function (ids) {
    Object.keys(FBDATA.itemArtProfiles).forEach(function (id) {
      if (ids.indexOf(id) < 0) delete FBDATA.itemArtProfiles[id];
    });
  };
  H.weights = function () {
    FBDATA.looks.faithWeight = .85;
    FBDATA.looks.traitWeights = { cynical:{ faith:-.6 }, zealous:{ faith:1 } };
  };
  H.move = function (state, ref, cid) {
    state.player.items = state.player.items.filter(function (r) { return r !== ref; });
    Object.keys(state.chars).forEach(function (id) {
      const c = state.chars[id];
      if (Array.isArray(c.items)) c.items = c.items.filter(function (r) { return r !== ref; });
    });
    if (cid) {
      state.chars[cid].items = (state.chars[cid].items || []).concat([ref]);
    } else {
      state.player.items.push(ref);
    }
  };
  H.figureKey = function (state, c, ref) {
    return FB.characterVisualKey(state, c, { frame:'figure', loadout:{ rightHand:ref }, tier:0,
      profession:'none', year:state.date.year });
  };
  window.__itemArt = H;
}

test('without profiles items keep their art, and each field falls through year, lookFrom, parent, tradition and faith',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__itemArt;
      FBDATA.itemArtProfiles = {};
      FBDATA.lookCultures = {};
      FBDATA.looks.baseCultures = {};
      H.weights();
      const out = {};
      function stateAt(year, religion, traits, era) {
        const chars = { ph:H.person('ph', 'rugian', religion, traits, year),
          pw:H.person('pw', 'rugian', religion, traits, year) };
        return H.state(year, era || null, chars, {
          s1:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:11 },
          p1:{ defId:'devotional_pendant', quality:'well', visualSeed:12 },
          h1:{ defId:'nasal_helm', quality:'plain', visualSeed:13 },
          j1:{ defId:'padded_jack', quality:'plain', visualSeed:14 }
        }, { charId:'ph', items:['s1', 'p1', 'h1', 'j1'], loadouts:{} });
      }
      const refs = { s1:'pattern_welded_sword', p1:'devotional_pendant', h1:'nasal_helm', j1:'padded_jack' };

      /* No profiles: every item keeps its definition's art. */
      const plain = stateAt(867, 'sunni', []);
      const before = H.pure(plain);
      out.baseline = Object.keys(refs).map(function (ref) {
        const row = H.art(plain, ref);
        return { ref:ref, same:JSON.stringify(row.art) === JSON.stringify(H.defArt(refs[ref])),
          profiles:row.profiles, byOrigin:row.byOrigin, culture:row.culture, year:row.year };
      });
      const bare = Object.keys(refs).map(function (ref) { return H.pixels(plain, ref); });
      out.bareKey = H.figureKey(plain, plain.chars.pw, 's1');
      FBDATA.itemArtProfiles.elsewhere = { basis:'attested', culture:'greek',
        kinds:{ sword:{ metals:['#999999'] } } };
      out.unrelatedSamePixels = Object.keys(refs).every(function (ref, i) {
        return H.pixels(plain, ref) === bare[i];
      });
      out.unrelatedSameKey = H.figureKey(plain, plain.chars.pw, 's1') === out.bareKey;
      delete FBDATA.itemArtProfiles.elsewhere;

      /* The chain: rugian's own profiles, english by lookFrom, gothic as the
         parent culture, then the tradition and the faith. */
      out.lineage = FB.cultureLineage('rugian', plain);
      const tradition = FB.cultureGroup('rugian', plain);
      FBDATA.lookCultures.rugian = { lookFrom:['english'] };
      FBDATA.itemArtProfiles = {
        r800:{ basis:'attested', culture:'rugian', yearMin:800, yearMax:850,
          items:{ pattern_welded_sword:{ curve:true, metals:['#0a0a0a'] } },
          kinds:{ sword:{ metals:['#010101'] } } },
        r1000:{ basis:'attested', culture:'rugian', yearMin:1000, yearMax:1100,
          kinds:{ sword:{ metals:['#020202'], grips:['#020202'] } } },
        eng:{ basis:'attested', culture:'english', kinds:{ sword:{ gems:['#030303'] } } },
        goth:{ basis:'attested', culture:'gothic',
          kinds:{ sword:{ pattern:true, gems:['#040404'], trims:['#040404'] } } },
        trad:{ basis:'attested', tradition:tradition,
          kinds:{ sword:{ wraps:['#050505'], trims:['#050505'], runes:true },
            helm:{ trims:['#070707'] }, ridgeHelm:{ trims:['#080808'] } } },
        cath:{ basis:'attested', faith:'catholic', kinds:{ sword:{ metals:['#060606'] } } }
      };
      out.faults = FB.periodItemArt.faults(FBDATA);
      function sword(year, religion, traits, holderInPortrait) {
        const s = stateAt(year, religion, traits);
        const pure = H.pure(s);
        const row = H.art(s, 's1', holderInPortrait ? s.chars.pw : null);
        return { art:row.art, profiles:row.profiles, faithFirst:row.faithFirst, culture:row.culture,
          year:row.year, pure:H.pure(s) === pure };
      }
      out.y820 = sword(820, 'sunni', []);
      out.y820portrait = sword(820, 'sunni', [], true);
      out.y925 = sword(925, 'sunni', []);
      out.y1066 = sword(1066, 'sunni', []);
      out.catholic = sword(820, 'catholic', []);
      out.cynical = sword(820, 'catholic', ['cynical']);
      out.zealous = sword(820, 'catholic', ['zealous']);
      out.lateAntiqueHelm = H.art(stateAt(476, 'sunni', [], 'late_antique'), 'h1').art;
      out.helm = H.art(stateAt(867, 'sunni', []), 'h1').art;
      const chained = stateAt(820, 'sunni', []);
      out.chainedKey = H.figureKey(chained, chained.chars.pw, 's1');
      out.chainedPixels = H.pixels(chained, 's1');
      out.plainPixelsAt820 = (function () {
        const saved = FBDATA.itemArtProfiles;
        FBDATA.itemArtProfiles = {};
        try { return H.pixels(chained, 's1'); } finally { FBDATA.itemArtProfiles = saved; }
      })();
      delete FBDATA.lookCultures.rugian;
      out.noLookFrom = sword(820, 'sunni', []);
      out.pureAll = H.pure(plain) === before;
      return out;
    });
    result.baseline.forEach(function (row) {
      expect(row, row.ref).toEqual({ ref:row.ref, same:true, profiles:[], byOrigin:false,
        culture:'rugian', year:867 });
    });
    expect(result.unrelatedSamePixels).toBe(true);
    expect(result.unrelatedSameKey).toBe(true);
    expect(result.lineage.slice(0, 2)).toEqual(['rugian', 'gothic']);
    expect(result.faults).toEqual([]);

    const def = { grips:['#422e23'], kind:'sword', metals:['#939fa6', '#b9c3c9'] };
    expect(result.y820.art).toEqual(Object.assign({}, def, { curve:true, metals:['#0a0a0a'],
      grips:['#020202'], gems:['#030303'], pattern:true, trims:['#040404'], wraps:['#050505'],
      runes:true }));
    expect(result.y820.profiles).toEqual(['r800', 'r1000', 'eng', 'goth', 'trad']);
    expect(result.y820.pure).toBe(true);
    expect(result.y820portrait.art).toEqual(result.y820.art);
    /* 925 is 75 years after the 800s profile and 75 before the 1000s one: the earlier wins. */
    expect(result.y925.art.metals).toEqual(['#0a0a0a']);
    expect(result.y925.profiles[0]).toBe('r800');
    expect(result.y1066.art.metals).toEqual(['#020202']);
    expect(result.y1066.art.curve).toBe(true);
    expect(result.y1066.profiles.slice(0, 2)).toEqual(['r1000', 'r800']);
    expect(result.noLookFrom.art.gems).toEqual(['#040404']);
    expect(result.noLookFrom.profiles).toEqual(['r800', 'r1000', 'goth', 'trad']);

    expect(result.catholic.faithFirst).toBe(true);
    expect(result.catholic.art.metals).toEqual(['#060606']);
    expect(result.catholic.profiles[0]).toBe('cath');
    expect(result.zealous.art.metals).toEqual(['#060606']);
    expect(result.cynical.faithFirst).toBe(false);
    expect(result.cynical.art.metals).toEqual(['#0a0a0a']);
    expect(result.cynical.profiles).toEqual(['r800', 'r1000', 'eng', 'goth', 'trad']);

    /* artEras is still read: the profile patches the kind the era chose. */
    expect(result.lateAntiqueHelm.kind).toBe('ridgeHelm');
    expect(result.lateAntiqueHelm.trims).toEqual(['#080808']);
    expect(result.helm.kind).toBe('helm');
    expect(result.helm.trims).toEqual(['#070707']);

    expect(result.chainedKey).not.toBe(result.bareKey);
    expect(result.chainedKey).toContain(encodeURIComponent('#0a0a0a'));
    expect(result.bareKey).not.toContain(encodeURIComponent('#0a0a0a'));
    expect(result.chainedPixels).not.toBe(result.plainPixelsAt820);
    expect(result.pureAll).toBe(true);
  });

test('an imported culture mod changes item art by culture and by year',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [cultureMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (ids) {
      const H = window.__itemArt;
      const out = { installed:FB.mods.count(),
        stored:ids.every(function (id) { return !!FBDATA.itemArtProfiles[id]; }) };
      H.keepOnly(ids);
      function stateAt(year) {
        return H.state(year, null, {
          ph:H.person('ph', 'greek', 'catholic', [], year),
          pf:H.person('pf', 'probe_franks', 'catholic', [], year),
          pg:H.person('pg', 'greek', 'catholic', [], year),
          /* A Uralic culture with no profile of its own reaches the tradition's. */
          pu:H.person('pu', 'finnic', 'catholic', [], year)
        }, {
          s1:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:21 },
          p1:{ defId:'devotional_pendant', quality:'plain', visualSeed:22 }
        }, { charId:'ph', items:['s1', 'p1'], loadouts:{} });
      }
      function held(year, cid, ref) {
        const s = stateAt(year);
        const pure = H.pure(s);
        const row = H.art(s, ref, s.chars[cid]);
        return { art:row.art, profiles:row.profiles, culture:row.culture, year:row.year,
          byOrigin:row.byOrigin, pure:H.pure(s) === pure };
      }
      out.frank867 = held(867, 'pf', 's1');
      out.frank1066 = held(1066, 'pf', 's1');
      out.frank650 = held(650, 'pf', 's1');
      out.greek867 = held(867, 'pg', 's1');
      out.uralicSword = held(867, 'pu', 's1');
      out.uralicPendant = held(867, 'pu', 'p1');
      out.frankPendant = held(867, 'pf', 'p1');
      out.greekPendant = held(867, 'pg', 'p1');
      out.defSword = H.defArt('pattern_welded_sword');
      out.defPendant = H.defArt('devotional_pendant');

      /* The picture follows whoever carries the item. */
      const s = stateAt(867);
      H.move(s, 's1', 'pf');
      const frankPixels = H.pixels(s, 's1');
      H.move(s, 's1', 'pg');
      const greekPixels = H.pixels(s, 's1');
      s.date.year = 1066;
      H.move(s, 's1', 'pf');
      const frankLatePixels = H.pixels(s, 's1');
      out.pixels = { byCulture:frankPixels !== greekPixels, byYear:frankPixels !== frankLatePixels };
      out.faults = FB.periodItemArt.faults(FBDATA);
      return out;
    }, Object.keys(cultureMod.itemArtProfiles));
    expect(result.installed).toBe(1);
    expect(result.stored).toBe(true);
    expect(result.faults).toEqual([]);
    expect(result.frank867.art).toEqual(Object.assign({}, result.defSword,
      { metals:['#8d9496'], gems:['#4a5a6a'], pattern:true }));
    expect(result.frank867.profiles).toEqual(['probe_frankish_blades_early']);
    expect(result.frank867.byOrigin).toBe(false);
    expect(result.frank1066.art).toEqual(Object.assign({}, result.defSword,
      { metals:['#c9c2a2'], gems:['#7a2b2b'], pattern:true }));
    expect(result.frank1066.profiles).toEqual(['probe_frankish_blades_late', 'probe_frankish_blades_early']);
    /* 650 is before both: the nearer early profile comes first. */
    expect(result.frank650.art).toEqual(result.frank867.art);
    expect(result.greek867.art).toEqual(result.defSword);
    expect(result.greek867.profiles).toEqual([]);
    expect(result.uralicSword.art).toEqual(result.defSword);
    expect(result.uralicPendant.art).toEqual(Object.assign({}, result.defPendant, { cords:['#2f4f2f'] }));
    expect(result.uralicPendant.profiles).toEqual(['probe_west_european_cords']);
    expect(result.frankPendant.art.cords).toEqual(['#2f4f2f']);
    expect(result.greekPendant.art).toEqual(result.defPendant);
    [result.frank867, result.frank1066, result.greek867, result.uralicPendant].forEach(function (row) {
      expect(row.pure).toBe(true);
    });
    expect(result.pixels).toEqual({ byCulture:true, byYear:true });
  });

test('an imported faith and item mod changes art by faith, trait weight and year',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [faithMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (ids) {
      const H = window.__itemArt;
      const out = { installed:FB.mods.count(),
        stored:ids.every(function (id) { return !!FBDATA.itemArtProfiles[id]; }) };
      H.keepOnly(ids);
      H.weights();
      function stateAt(year) {
        return H.state(year, null, {
          ph:H.person('ph', 'greek', 'catholic', [], year),
          pagan:H.person('pagan', 'probe_norse', 'germanic_pagan', [], year),
          convert:H.person('convert', 'probe_norse', 'catholic', [], year),
          cynic:H.person('cynic', 'probe_norse', 'catholic', ['cynical'], year),
          zealot:H.person('zealot', 'probe_norse', 'catholic', ['zealous'], year),
          greek:H.person('greek', 'greek', 'catholic', [], year)
        }, {
          s1:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:41 },
          p1:{ defId:'devotional_pendant', quality:'plain', visualSeed:42 }
        }, { charId:'ph', items:['s1', 'p1'], loadouts:{} });
      }
      function held(year, cid, ref) {
        const s = stateAt(year);
        const row = H.art(s, ref, s.chars[cid]);
        return { art:row.art, profiles:row.profiles, faithFirst:row.faithFirst, faith:row.faith };
      }
      ['pagan', 'convert', 'cynic', 'zealot', 'greek'].forEach(function (cid) {
        out[cid] = held(867, cid, 'p1');
      });
      out.sword867 = held(867, 'pagan', 's1');
      out.sword1066 = held(1066, 'pagan', 's1');
      out.defSword = H.defArt('pattern_welded_sword');
      const s = stateAt(867);
      H.move(s, 'p1', 'pagan');
      const pagan = H.pixels(s, 'p1');
      H.move(s, 'p1', 'convert');
      const convert = H.pixels(s, 'p1');
      H.move(s, 'p1', 'cynic');
      const cynic = H.pixels(s, 'p1');
      H.move(s, 's1', 'pagan');
      const early = H.pixels(s, 's1');
      s.date.year = 1066;
      const late = H.pixels(s, 's1');
      out.pixels = { faith:pagan !== convert, trait:convert !== cynic, year:early !== late };
      out.faults = FB.periodItemArt.faults(FBDATA);
      return out;
    }, Object.keys(faithMod.itemArtProfiles));
    expect(result.installed).toBe(1);
    expect(result.stored).toBe(true);
    expect(result.faults).toEqual([]);
    expect(result.pagan.art.hammer).toBe(true);
    expect(result.pagan.art.cross).toBeUndefined();
    expect(result.pagan.profiles).toEqual(['probe_norse_viking_age']);
    expect(result.pagan.faithFirst).toBe(false);
    expect(result.convert.faith).toBe('catholic');
    expect(result.convert.faithFirst).toBe(true);
    expect([result.convert.art.cross, result.convert.art.hammer]).toEqual([true, false]);
    /* The faith set both pendant fields, so the culture profile painted nothing. */
    expect(result.convert.profiles).toEqual(['probe_catholic_cross']);
    expect(result.zealot.faithFirst).toBe(true);
    expect([result.zealot.art.cross, result.zealot.art.hammer]).toEqual([true, false]);
    /* A cynic keeps the culture's hammer; the faith only adds what the culture leaves out. */
    expect(result.cynic.faithFirst).toBe(false);
    expect([result.cynic.art.cross, result.cynic.art.hammer]).toEqual([true, true]);
    expect(result.cynic.profiles).toEqual(['probe_norse_viking_age', 'probe_catholic_cross']);
    expect([result.greek.art.cross, result.greek.art.hammer]).toEqual([true, false]);
    expect(result.greek.profiles).toEqual(['probe_catholic_cross']);
    expect(result.sword867.art).toEqual(Object.assign({}, result.defSword, { kind:'seax', runes:false }));
    expect(result.sword867.profiles).toEqual(['probe_norse_viking_age']);
    expect(result.sword1066.art).toEqual(Object.assign({}, result.defSword, { kind:'sword', runes:true }));
    expect(result.sword1066.profiles).toEqual(['probe_norse_after_conversion']);
    expect(result.pixels).toEqual({ faith:true, trait:true, year:true });
  });

test('an item with an origin paints by it, and an item without one follows its holder',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [cultureMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (ids) {
      const H = window.__itemArt;
      H.keepOnly(ids);
      const year = 1066;
      const state = H.state(year, null, {
        ph:H.person('ph', 'greek', 'catholic', [], year),
        pw:H.person('pw', 'greek', 'catholic', [], year),
        pf:H.person('pf', 'probe_franks', 'catholic', [], year)
      }, {
        /* The origin is staged in the shared { culture, year } shape. */
        o1:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:31,
          origin:{ culture:'probe_franks', year:850 } },
        n1:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:31 },
        bad1:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:31,
          origin:{ culture:'probe_franks', year:'850' } },
        bad2:{ defId:'pattern_welded_sword', quality:'plain', visualSeed:31, origin:{ culture:'', year:850 } }
      }, { charId:'ph', items:['o1', 'n1', 'bad1', 'bad2'], loadouts:{ pw:{ rightHand:'o1' } } });
      const pure = H.pure(state);
      const out = {};
      function row(ref, holder) {
        const r = H.art(state, ref, holder || null);
        return { byOrigin:r.byOrigin, culture:r.culture, year:r.year, faith:r.faith, art:r.art,
          profiles:r.profiles };
      }
      out.defSword = H.defArt('pattern_welded_sword');
      /* Worn by a Greek in 1066, the Frankish sword of 850 keeps its look. */
      out.origin = row('o1');
      out.originInFrankishHands = row('o1', state.chars.pf);
      out.noOrigin = row('n1');
      out.malformed = [row('bad1'), row('bad2')];
      const originPixels = H.pixels(state, 'o1');
      out.snapshotSame = H.pixels(state, { ref:'o1', defId:'pattern_welded_sword', quality:'plain',
        visualSeed:31, origin:{ culture:'probe_franks', year:850 } }) === originPixels;
      const greekPixels = H.pixels(state, 'n1');
      out.wornKey = H.figureKey(state, state.chars.pw, 'o1');
      out.plainWornKey = H.figureKey(state, state.chars.pw, 'n1');
      out.pureBeforeMove = H.pure(state) === pure;
      /* Handed to a Frank, the plain sword follows its new holder and year. */
      H.move(state, 'n1', 'pf');
      out.moved = row('n1');
      const frankPixels = H.pixels(state, 'n1');
      state.date.year = 850;
      const frank850Pixels = H.pixels(state, 'n1');
      out.pixels = { originDiffersFromGreek:originPixels !== greekPixels,
        frank1066DiffersFromOrigin:frankPixels !== originPixels,
        frank850MatchesOrigin:frank850Pixels === originPixels,
        originUnmovedByYear:H.pixels(state, 'o1') === originPixels };
      return out;
    }, Object.keys(cultureMod.itemArtProfiles));
    const frankishEarly = Object.assign({}, result.defSword,
      { metals:['#8d9496'], gems:['#4a5a6a'], pattern:true });
    expect(result.origin).toEqual({ byOrigin:true, culture:'probe_franks', year:850, faith:'',
      art:frankishEarly, profiles:['probe_frankish_blades_early'] });
    expect(result.originInFrankishHands).toEqual(result.origin);
    expect(result.noOrigin).toEqual({ byOrigin:false, culture:'greek', year:1066, faith:'catholic',
      art:result.defSword, profiles:[] });
    result.malformed.forEach(function (row) {
      expect(row.byOrigin).toBe(false);
      expect(row.culture).toBe('greek');
      expect(row.art).toEqual(result.defSword);
    });
    expect(result.snapshotSame).toBe(true);
    expect(result.wornKey).toContain(encodeURIComponent('#8d9496'));
    expect(result.plainWornKey).not.toContain(encodeURIComponent('#8d9496'));
    expect(result.plainWornKey).not.toContain(encodeURIComponent('#c9c2a2'));
    expect(result.pureBeforeMove).toBe(true);
    expect(result.moved.byOrigin).toBe(false);
    expect(result.moved.culture).toBe('probe_franks');
    expect(result.moved.art.metals).toEqual(['#c9c2a2']);
    expect(result.pixels).toEqual({ originDiffersFromGreek:true, frank1066DiffersFromOrigin:true,
      frank850MatchesOrigin:true, originUnmovedByYear:true });
  });

test('malformed item art profiles are rejected before anything changes, and the resolver names no content id',
  async function ({ page }, testInfo) {
    const sources = ['js/portrait.js', 'js/mods.js'].map(function (file) {
      const text = fs.readFileSync(path.join(gameRoot, file), 'utf8');
      const start = text.indexOf('/* ===== Period appearance: item art');
      const end = text.indexOf('/* ===== end item art', start);
      return start >= 0 && end > start ? text.slice(start, end) : '';
    });
    expect(sources.every(function (text) { return text.length > 200; })).toBe(true);
    const literals = [];
    sources.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
      .replace(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g, function (match, single, double) {
        literals.push(single !== undefined ? single : double);
        return match;
      });
    expect(literals.length).toBeGreaterThan(20);
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      function profile(fields) {
        return Object.assign({ basis:'attested', culture:'frankish',
          kinds:{ sword:{ pattern:true } } }, fields);
      }
      const candidates = [
        ['unknown culture', { itemArtProfiles:{ x:profile({ culture:'probe_nowhere' }) } },
          /itemArtProfiles\.x\.culture names an unknown culture probe_nowhere/],
        ['two owners', { itemArtProfiles:{ x:profile({ faith:'catholic' }) } },
          /itemArtProfiles\.x must name exactly one culture, tradition or faith/],
        ['unknown tradition', { itemArtProfiles:{ x:profile({ culture:undefined, tradition:'probe_trad' }) } },
          /itemArtProfiles\.x\.tradition names an unknown tradition probe_trad/],
        ['missing basis', { itemArtProfiles:{ x:profile({ basis:undefined }) } },
          /itemArtProfiles\.x\.basis is required/],
        ['bad basis', { itemArtProfiles:{ x:profile({ basis:{ from:'probe_nowhere', year:800, reason:'Probe.' } }) } },
          /basis\.from must name the culture, faith or tradition it follows/],
        ['unknown item', { itemArtProfiles:{ x:profile({ items:{ probe_no_item:{ pattern:true } } }) } },
          /items\.probe_no_item names an unknown item/],
        ['bad colour', { itemArtProfiles:{ x:profile({ kinds:{ sword:{ metals:['grey'] } } }) } },
          /kinds\.sword\.metals must list 1 to 16 colours/],
        ['unknown art field', { itemArtProfiles:{ x:profile({ items:{ pattern_welded_sword:{ colour:1 } } }) } },
          /items\.pattern_welded_sword\.colour is not a recognized art field/],
        ['bad motif', { itemArtProfiles:{ x:profile({ kinds:{ pendant:{ cross:{} } } }) } },
          /kinds\.pendant\.cross must be true, false, a number or a short text/],
        ['bad kind', { itemArtProfiles:{ x:profile({ kinds:{ sword:{ kind:'not a kind' } } }) } },
          /kinds\.sword\.kind must be an art kind id/],
        ['unknown profile field', { itemArtProfiles:{ x:profile({ weight:2 }) } },
          /itemArtProfiles\.x\.weight is not a recognized profile field/],
        ['nothing to patch', { itemArtProfiles:{ x:profile({ kinds:undefined }) } },
          /itemArtProfiles\.x must set items or kinds/],
        ['years reversed', { itemArtProfiles:{ x:profile({ yearMin:900, yearMax:800 }) } },
          /itemArtProfiles\.x has yearMin after yearMax/],
        ['overlapping years', { itemArtProfiles:{ a:profile({ yearMin:800, yearMax:900 }),
          b:profile({ yearMin:850 }) } },
          /itemArtProfiles\.b overlaps the years of itemArtProfiles\.a for the same culture/],
        ['not an object', { itemArtProfiles:[] }, /itemArtProfiles must be an object/]
      ];
      candidates.forEach(function (row) {
        const profiles = row[1].itemArtProfiles;
        if (!profiles || Array.isArray(profiles)) return;
        Object.keys(profiles).forEach(function (id) {
          Object.keys(profiles[id]).forEach(function (key) {
            if (profiles[id][key] === undefined) delete profiles[id][key];
          });
        });
      });
      function snapshot() {
        return JSON.stringify(FBDATA.itemArtProfiles) + '|' + JSON.stringify(FB.getRngState()) + '|' +
          FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const data = JSON.stringify(FBDATA);
      const out = { rejected:[], unchanged:true };
      candidates.forEach(function (row) {
        const messages = FB.mods.validate(row[1]);
        let thrown = '';
        try { FB.mods.apply(row[1]); } catch (error) { thrown = error.message; }
        out.rejected.push({ label:row[0], matched:messages.length >= 1 && row[2].test(messages.join(' ')),
          applyRejected:!!thrown && row[2].test(thrown), message:messages.join(' ') });
        if (snapshot() !== before) out.unchanged = false;
      });
      out.accepted = [FB.mods.validate(input.culture), FB.mods.validate(input.faith)];
      out.unchangedAfterValid = snapshot() === before && JSON.stringify(FBDATA) === data;

      const ids = {};
      function add(table, keys) { keys.forEach(function (id) { ids[id] = table; }); }
      add('culture', Object.keys(FBDATA.cultures));
      add('faith', Object.keys(FBDATA.religions || {}));
      add('trait', Object.keys(FBDATA.traits));
      add('tradition', Object.keys(FBDATA.cultureTraditions));
      add('item', Object.keys(FBDATA.items));
      add('bookmark', Object.keys(FBDATA.bookmarks || {}));
      out.named = input.literals.filter(function (literal) {
        return Object.prototype.hasOwnProperty.call(ids, literal);
      }).map(function (literal) { return ids[literal] + ':' + literal; });
      return out;
    }, { culture:cultureMod, faith:faithMod, literals:literals });
    result.rejected.forEach(function (row) {
      expect(row, row.label + ': ' + row.message).toEqual({ label:row.label, matched:true,
        applyRejected:true, message:row.message });
    });
    expect(result.rejected.length).toBe(15);
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.unchangedAfterValid).toBe(true);
    expect(result.named).toEqual([]);
  });
