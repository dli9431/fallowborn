'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/mods.js',
  'js/model.js',
  'js/station.js',
  'js/systems.js',
  'js/world.js',
  'js/economy.js',
  'data/looks.js',
  'data/wardrobes.js',
  'data/wardrobes_west.js',
  'data/wardrobes_east.js',
  'data/wardrobes_south.js',
  'data/cultures.js',
  'data/traits.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

const periodMod = require('../fixtures/authoring/wardrobes-culture-period.json');
const courtMod = require('../fixtures/authoring/wardrobes-court-faith.json');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

/* Shared page helpers, installed as window.__dress in each page. */
function installHelpers() {
  const preview = function (year, era) {
    const start = { id:'867' };
    if (era) start.era = era;
    return { start:start, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, culture, religion, traits, extra) {
    return Object.assign({ id:id, name:'Dress ' + id, sex:sex, born:year - age, culture:culture,
      religion:religion, dyn:'of Dress', health:8, traits:traits || [], station:0, role:'none' }, extra || {});
  };
  const opts = function (tier, profession) {
    return { loadout:{}, tier:tier || 0, profession:profession || 'none' };
  };
  const look = function (c, year, state, o) {
    const spec = FB.characterLook(c, year, state, o || opts());
    return { wardrobe:spec.wardrobe, kind:spec.cloth.kind, cloth:spec.cloth.raw.join(','),
      trim:spec.cloth.trimRaw.join(','), fur:spec.cloth.furRaw.join(','), headwear:spec.headwear,
      chain:spec.neckChain, hairStyle:spec.hairStyle, beardKind:spec.beardKind,
      beardCut:spec.beardCut, hair:spec.hair.base.join(',') };
  };
  const key = function (c, year, state, o) {
    return FB.characterVisualKey(state, c, Object.assign({ year:year }, o || opts()));
  };
  /* The painter with the wardrobe selection taken away. */
  const builtIn = function (fn) {
    const saved = FB.periodDress;
    delete FB.periodDress;
    try { return fn(); } finally { FB.periodDress = saved; }
  };
  /* The shipped catalogue with every dresses entry set aside except the
     listed wardrobes' (a mod's probes), so the selection reads only the
     era, government and probe data. Regional wardrobes still exist. */
  const withoutDresses = function (keep, fn) {
    const saved = FBDATA.wardrobes, copy = {};
    Object.keys(saved).forEach(function (id) {
      const wardrobe = saved[id];
      if (wardrobe && wardrobe.dresses && (keep || []).indexOf(id) < 0) {
        copy[id] = Object.assign({}, wardrobe);
        delete copy[id].dresses;
      } else copy[id] = wardrobe;
    });
    FBDATA.wardrobes = copy;
    try { return fn(); } finally { FBDATA.wardrobes = saved; }
  };
  /* True when any part comes from a dresses entry rather than the base. */
  const dressed = function (explained) {
    return Object.keys(explained.parts || {}).some(function (part) {
      return explained.parts[part].link !== 'baseWardrobe';
    });
  };
  const grooming = function (c, year, state) {
    const spec = FB.characterLook(c, year, state, {});
    return [spec.hairStyle, spec.beardKind, spec.beardCut, spec.hair.base.join(',')].join('|');
  };
  window.__dress = { preview:preview, person:person, opts:opts, look:look, key:key, builtIn:builtIn,
    withoutDresses:withoutDresses, dressed:dressed, grooming:grooming };
}

test('without regional dress data every portrait wears today\'s wardrobe',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const D = window.__dress;
      const before = JSON.stringify(FBDATA.wardrobes) + JSON.stringify(FBDATA.looks);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const out = { faults:FB.validateWardrobeData(), selectionFaults:FB.periodDress.faults(FBDATA),
        lookFaults:FB.periodLooks.faults(FBDATA), compared:0, mismatches:[], lapsed:0, lapsedOther:[],
        parts:{} };
      const cloister = FB.roleCareer('cloister'), labor = FB.roleCareer('labor');
      const cultures = ['frankish', 'greek', 'arabic', 'english', 'norse'];
      const faiths = ['catholic', 'sunni', 'germanic_pagan'];
      const traitSets = [[], ['zealous'], ['cynical']];
      const tiers = [0, 3, 6];
      const professions = ['none', cloister, labor];
      const rows = [{ year:476, state:D.preview(476, 'late_antique') }, { year:867, state:D.preview(867, null) },
        { year:1204, state:D.preview(1204, null) }];
      /* Shipped regional dress reaches each of these cultures through its
         own dated entry; the comparison below sets those entries aside. */
      out.shipped = cultures.map(function (culture) {
        const c = D.person('shipped-' + culture, 'm', 30, 867, culture, 'catholic', []);
        const garments = FB.periodDress.explain(c, 867, D.preview(867, null), D.opts(0, labor)).parts.garments;
        return [culture, garments.owner || '', garments.link];
      });
      D.withoutDresses(null, function () {
      rows.forEach(function (row) {
        cultures.forEach(function (culture) {
          for (let i = 0; i < 27; i++) {
            const sex = i % 2 ? 'f' : 'm';
            const traits = traitSets[i % 3];
            const religion = faiths[(i >> 1) % 3];
            const o = D.opts(tiers[(i >> 2) % 3], sex === 'm' ? professions[i % 3] : labor);
            const c = D.person('absent-' + culture + '-' + row.year + '-' + i, sex, 14 + i * 2, row.year,
              culture, religion, traits);
            const mine = D.look(c, row.year, row.state, o);
            const painter = D.builtIn(function () { return D.look(c, row.year, row.state, o); });
            const mineKey = D.key(c, row.year, row.state, o);
            const painterKey = D.builtIn(function () { return D.key(c, row.year, row.state, o); });
            const explained = FB.periodDress.explain(c, row.year, row.state, o);
            out.compared++;
            Object.keys(explained.parts || {}).forEach(function (part) {
              out.parts[part + ':' + explained.parts[part].link] = true;
            });
            const same = JSON.stringify(mine) === JSON.stringify(painter) && mineKey === painterKey;
            if (explained.faithDress === false) {
              out.lapsed++;
              /* A lapsed faith dress only sheds covers and garment swaps. */
              if (traits.indexOf('cynical') < 0) out.lapsedOther.push(c.id);
              if (!same && (mine.hairStyle !== painter.hairStyle || mine.beardCut !== painter.beardCut ||
                  mine.wardrobe !== painter.wardrobe || mine.cloth !== painter.cloth)) {
                out.mismatches.push({ id:c.id, mine:mine, painter:painter, lapsed:true });
              }
            } else if (!same) {
              out.mismatches.push({ id:c.id, mine:mine, painter:painter });
            }
          }
        });
      });
      /* A lapsed Muslim faith dress drops the turban and the robe swap. */
      let shed = null;
      for (let i = 0; i < 40 && !shed; i++) {
        const c = D.person('shed-' + i, 'm', 30, 867, 'arabic', 'sunni', ['cynical']);
        const o = D.opts(0, labor);
        if (FB.periodDress.explain(c, 867, D.preview(867, null), o).faithDress) continue;
        const mine = D.look(c, 867, D.preview(867, null), o);
        const painter = D.builtIn(function () { return D.look(c, 867, D.preview(867, null), o); });
        shed = { covered:mine.headwear === 'turban', kind:mine.kind,
          painter:[painter.headwear, painter.kind],
          key:/faithDress%3Drelaxed|faithDress=relaxed/.test(D.key(c, 867, D.preview(867, null), o)) };
      }
      out.shed = shed;
      });
      /* The shipped court curve and default marks. */
      out.curve = [0, 3, 6, 7].map(function (tier) { return FB.periodLooks.courtLatitude(tier); });
      out.defaults = Object.keys(FBDATA.wardrobes).filter(function (id) {
        return FBDATA.wardrobes[id].default === true;
      });
      /* With no era or government costume, the first default wardrobe
         dresses, not merely the first declared. */
      D.withoutDresses(null, function () {
      const savedTables = FBDATA.wardrobes, era = FBDATA.eras.late_antique, costume = era.costume;
      try {
        FBDATA.wardrobes = Object.assign({ probe_plain:{ garments:[{ garment:'habit', color:[10, 20, 30] }] } },
          savedTables);
        delete era.costume;
        const c = D.person('default-probe', 'm', 30, 476, 'frankish', 'catholic', []);
        const state = D.preview(476, 'late_antique');
        out.fallback = {
          mine:D.look(c, 476, state).wardrobe,
          painter:D.builtIn(function () { return D.look(c, 476, state).wardrobe; }),
          explained:FB.periodDress.explain(c, 476, state, D.opts()).base
        };
      } finally {
        FBDATA.wardrobes = savedTables;
        era.costume = costume;
      }
      });
      out.pure = JSON.stringify(FBDATA.wardrobes) + JSON.stringify(FBDATA.looks) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.selectionFaults).toEqual([]);
    expect(result.lookFaults).toEqual([]);
    expect(result.shipped).toEqual([['frankish', 'frankish', 'sameDate'], ['greek', 'greek', 'sameDate'],
      ['arabic', 'arabic', 'sameDate'], ['english', 'english', 'sameDate'], ['norse', 'norse', 'sameDate']]);
    expect(result.compared).toBe(405);
    expect(result.mismatches).toEqual([]);
    expect(result.lapsedOther).toEqual([]);
    expect(result.lapsed).toBeGreaterThan(0);
    expect(Object.keys(result.parts).sort()).toEqual(['chain:baseWardrobe', 'fur:baseWardrobe',
      'garments:baseWardrobe', 'headwear:baseWardrobe', 'trim:baseWardrobe']);
    expect(result.shed).toEqual({ covered:false, kind:'tunic', painter:['turban', 'robe'], key:true });
    expect(result.curve).toEqual([.1, .4, 1, 1]);
    expect(result.defaults).toEqual(['medieval', 'late_antique']);
    expect(result.fallback).toEqual({ mine:'medieval', painter:'probe_plain', explained:'medieval' });
    expect(result.pure).toBe(true);
  });

test('an imported mod dresses a culture by period through the look chain',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [periodMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const D = window.__dress;
      const cloister = FB.roleCareer('cloister');
      function dressed(id, sex, culture, year, era, o) {
        const state = D.preview(year, era);
        const c = D.person(id, sex, 34, year, culture, 'catholic', []);
        const explained = FB.periodDress.explain(c, year, state, o || D.opts());
        const parts = {};
        Object.keys(explained.parts || {}).forEach(function (part) {
          parts[part] = [explained.parts[part].wardrobe, explained.parts[part].link,
            explained.parts[part].owner || ''];
        });
        const mine = D.look(c, year, state, o);
        const painter = D.builtIn(function () { return D.look(c, year, state, o); });
        return { parts:parts, kind:mine.kind, headwear:mine.headwear, wardrobe:mine.wardrobe,
          painterKind:painter.kind, sameGrooming:mine.hairStyle === painter.hairStyle &&
            mine.beardKind === painter.beardKind && mine.beardCut === painter.beardCut,
          keyChanged:D.key(c, year, state, o) !==
            D.builtIn(function () { return D.key(c, year, state, o); }) };
      }
      return {
        early867:dressed('sitter-867', 'm', 'probe_sitter', 867, null),
        late1066:dressed('sitter-1066', 'm', 'probe_sitter', 1066, null),
        woman1066:dressed('sitter-woman-1066', 'f', 'probe_sitter', 1066, null),
        monk1066:dressed('sitter-monk-1066', 'm', 'probe_sitter', 1066, null, D.opts(0, cloister)),
        late476:dressed('sitter-476', 'm', 'probe_sitter', 476, 'late_antique'),
        kin1066:dressed('kin-1066', 'm', 'probe_kin', 1066, null),
        stranger1066:dressed('stranger-1066', 'm', 'probe_stranger', 1066, null)
      };
    });
    expect(result.early867.parts.garments).toEqual(['probe_sitter_early', 'sameDate', 'probe_sitter']);
    expect(result.early867.parts.trim).toEqual(['probe_sitter_early', 'sameDate', 'probe_sitter']);
    /* A part the covering entry leaves out comes from the same culture's
       nearest other dated entry before the base wardrobe. */
    expect(result.early867.parts.headwear).toEqual(['probe_sitter_late', 'laterDate', 'probe_sitter']);
    expect(result.early867).toMatchObject({ kind:'lateCivil', wardrobe:'probe_sitter_early',
      sameGrooming:true, keyChanged:true });
    expect(result.late1066.parts.garments).toEqual(['probe_sitter_late', 'sameDate', 'probe_sitter']);
    expect(result.late1066.parts.trim).toEqual(['probe_sitter_early', 'earlierDate', 'probe_sitter']);
    expect(result.late1066).toMatchObject({ kind:'court', wardrobe:'probe_sitter_late', keyChanged:true });
    expect(result.woman1066).toMatchObject({ kind:'court', headwear:'veil' });
    expect(result.monk1066.kind).toBe('habit');
    expect(result.late476.parts.garments).toEqual(['probe_sitter_early', 'sameDate', 'probe_sitter']);
    expect(result.late476.parts.chain).toEqual(['late_antique', 'baseWardrobe', '']);
    /* A culture with no dress of its own wears its lookFrom culture's. */
    expect(result.kin1066.parts.garments).toEqual(['probe_sitter_late', 'lookFrom', 'probe_sitter']);
    expect(result.kin1066.kind).toBe('court');
    /* A culture nothing dresses keeps the base wardrobe. */
    expect(result.stranger1066.parts.garments).toEqual(['medieval', 'baseWardrobe', '']);
    expect(result.stranger1066).toMatchObject({ keyChanged:false });
    expect(result.stranger1066.kind).toBe(result.stranger1066.painterKind);
  });

test('at a foreign court a commoner conforms, a foreign-born queen keeps her dress and faith dress follows a conversion',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [courtMod]);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const D = window.__dress, s = FB.state, year = s.date.year;
      const cloister = FB.roleCareer('cloister'), labor = FB.roleCareer('labor');
      const home = s.player.provinceId;
      const courtRealm = s.holder && s.holder[home] || s.owner && s.owner[home];
      const courtCulture = FB.realmCultureId(s, courtRealm);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      function local(id, sex, religion, traits, station) {
        return D.person(id, sex, 30, year, 'greek', religion, traits, { homeProvinceId:home, station:station || 0 });
      }
      function read(c, o) {
        const explained = FB.periodDress.explain(c, year, s, o);
        const mine = D.look(c, year, s, o);
        const painter = D.builtIn(function () { return D.look(c, year, s, o); });
        return { court:explained.court || null, faithDress:explained.faithDress,
          garments:explained.parts ? explained.parts.garments.wardrobe : '',
          ownGarments:explained.ownParts ? explained.ownParts.garments.wardrobe : '',
          garmentsOwner:explained.parts ? explained.parts.garments.owner || '' : '',
          ownGarmentsOwner:explained.ownParts ? explained.ownParts.garments.owner || '' : '',
          headwearPart:explained.parts ? explained.parts.headwear : null,
          kind:mine.kind, headwear:mine.headwear, painterKind:painter.kind,
          grooming:[mine.hairStyle, mine.beardKind, mine.beardCut, mine.hair].join('|'),
          painterGrooming:[painter.hairStyle, painter.beardKind, painter.beardCut, painter.hair].join('|'),
          key:D.key(c, year, s, o) };
      }
      const out = { courtRealm:courtRealm, courtCulture:courtCulture,
        courtTradition:FB.cultureGroup(courtCulture, s) };
      /* The court rules are read against the mod's probe wardrobes alone:
         shipped regional dress would otherwise dress the court culture and
         the Greek subjects first. The shipped reading follows below. */
      const probes = Object.keys(FBDATA.wardrobes).filter(function (id) { return id.indexOf('probe_') === 0; });
      D.withoutDresses(probes, function () {
      out.commoner = read(local('court-commoner', 'm', 'catholic', []), D.opts(0, labor));
      out.queen = read(local('court-queen', 'f', 'catholic', [], 6), D.opts(6, 'none'));
      out.monk = read(local('court-monk', 'm', 'catholic', []), D.opts(0, cloister));
      /* A cynical monk whose faith dress lapses conforms like anyone else. */
      out.lapsedMonk = null;
      for (let i = 0; i < 40 && !out.lapsedMonk; i++) {
        const row = read(local('court-cynic-monk-' + i, 'm', 'catholic', ['cynical']), D.opts(0, cloister));
        if (!row.faithDress) out.lapsedMonk = row;
      }
      /* Conversion: the faith cover and faith wardrobe follow the new faith. */
      const woman = local('court-convert', 'f', 'catholic', []);
      out.beforeConversion = read(woman, D.opts(0, labor));
      woman.religion = 'sunni';
      out.afterConversion = read(woman, D.opts(0, labor));
      woman.religion = 'catholic';
      out.reverted = read(woman, D.opts(0, labor));
      /* A cynical Muslim whose faith dress lapses sheds the cover at court. */
      out.lapsedMuslim = null;
      for (let i = 0; i < 40 && !out.lapsedMuslim; i++) {
        const row = read(local('court-cynic-muslim-' + i, 'f', 'sunni', ['cynical']), D.opts(0, labor));
        if (!row.faithDress) out.lapsedMuslim = row;
      }
      });
      /* With shipped regional dress a conforming commoner wears the court
         culture's own dress and the queen keeps her own culture's. */
      const native = FB.periodDress.explain(D.person('court-native', 'm', 30, year, courtCulture, 'catholic', [],
        { homeProvinceId:home }), year, s, D.opts(0, labor)).parts.garments;
      out.shipped = { native:[native.wardrobe, native.owner || '', native.link],
        commoner:read(local('shipped-commoner', 'm', 'catholic', []), D.opts(0, labor)),
        queen:read(local('shipped-queen', 'f', 'catholic', [], 6), D.opts(6, 'none')) };
      /* A player at a court of their own culture has no foreign court. */
      const me = s.chars[s.player.charId];
      const mine = FB.periodDress.explain(me, year, s, {}).court || null;
      out.playerOk = me.culture === courtCulture ? mine === null : !!mine;
      out.pure = JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.courtRealm).toBeTruthy();
    expect(result.courtCulture).not.toBe('greek');
    expect(result.courtTradition).toBe('west_european');

    expect(result.commoner.court).toMatchObject({ realm:result.courtRealm, culture:result.courtCulture,
      tier:0, latitude:0, conforms:true, keepsRole:false });
    expect(result.commoner).toMatchObject({ garments:'probe_west_court', ownGarments:'medieval',
      kind:'doublet', headwear:'cap' });
    expect(result.commoner.grooming).toBe(result.commoner.painterGrooming);
    expect(result.commoner.key).toContain('court%3D' + encodeURIComponent(result.courtCulture));

    expect(result.queen.court).toMatchObject({ tier:6, latitude:1, conforms:false });
    expect(result.queen.garments).toBe('medieval');
    expect(result.queen.kind).toBe(result.queen.painterKind);

    expect(result.monk.court).toMatchObject({ keepsRole:true, conforms:false });
    expect(result.monk.kind).toBe('habit');
    expect(result.lapsedMonk).not.toBeNull();
    expect(result.lapsedMonk.court).toMatchObject({ keepsRole:false, conforms:true });
    expect(result.lapsedMonk.kind).toBe('doublet');

    expect(result.beforeConversion).toMatchObject({ garments:'probe_west_court', kind:'doublet', headwear:'cap' });
    expect(result.afterConversion).toMatchObject({ faithDress:true, garments:'probe_muslim_dress',
      kind:'robe', headwear:'veil' });
    expect(result.afterConversion.headwearPart).toMatchObject({ wardrobe:'probe_west_court', ownCovers:true });
    expect(result.afterConversion.key).not.toBe(result.beforeConversion.key);
    expect(result.reverted.key).toBe(result.beforeConversion.key);

    expect(result.lapsedMuslim).not.toBeNull();
    expect(result.lapsedMuslim).toMatchObject({ garments:'probe_west_court', kind:'doublet', headwear:'cap' });

    expect(result.shipped.native.slice(1)).toEqual([result.courtCulture, 'sameDate']);
    expect(result.shipped.commoner.court).toMatchObject({ tier:0, latitude:0, conforms:true });
    expect(result.shipped.commoner).toMatchObject({ garments:result.shipped.native[0],
      garmentsOwner:result.courtCulture, ownGarmentsOwner:'greek' });
    expect(result.shipped.commoner.grooming).toBe(result.shipped.commoner.painterGrooming);
    expect(result.shipped.queen.court).toMatchObject({ tier:6, latitude:1, conforms:false });
    expect(result.shipped.queen.garmentsOwner).toBe('greek');

    expect(result.playerOk).toBe(true);
    expect(result.pure).toBe(true);
  });

test('the shipped court curve leaves a real start\'s portraits in today\'s wardrobe',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const D = window.__dress, s = FB.state, year = s.date.year;
      const out = { compared:0, mismatches:[], dressed:0, dressedFaults:[] };
      /* The court curve alone changes nothing: with the shipped dresses
         entries set aside every subject keeps today's portrait. A subject
         shipped regional dress reaches repaints in it with the same hair
         and beard; every other subject keeps today's portrait as shipped. */
      Object.keys(s.chars).slice(0, 240).forEach(function (id) {
        const c = s.chars[id];
        if (!c || c.dead) return;
        const explained = FB.periodDress.explain(c, year, s, {});
        const lapsed = explained.faithDress === false;
        const mine = FB.characterVisualKey(s, c, {});
        const bare = D.withoutDresses(null, function () { return FB.characterVisualKey(s, c, {}); });
        const painter = D.builtIn(function () { return FB.characterVisualKey(s, c, {}); });
        out.compared++;
        if (bare !== painter && !lapsed) out.mismatches.push(id);
        if (D.dressed(explained)) {
          out.dressed++;
          if (mine === painter || D.grooming(c, year, s) !==
              D.builtIn(function () { return D.grooming(c, year, s); })) out.dressedFaults.push(id);
        } else if (mine !== painter && !lapsed) out.mismatches.push(id);
      });
      const home = s.player.provinceId;
      const courtCulture = FB.realmCultureId(s, s.holder && s.holder[home] || s.owner && s.owner[home]);
      const native = FB.periodDress.explain(D.person('shipped-native', 'f', 30, year, courtCulture, 'catholic', [],
        { homeProvinceId:home }), year, s, D.opts(0, 'none'));
      out.courtOwner = native.parts.garments.owner || '';
      function probe(id, tier) {
        const c = D.person(id, 'f', 30, year, 'greek', 'catholic', [], { homeProvinceId:home, station:tier });
        const o = D.opts(tier, 'none');
        const explained = FB.periodDress.explain(c, year, s, o);
        const same = D.withoutDresses(null, function () {
          return D.key(c, year, s, o) === D.builtIn(function () { return D.key(c, year, s, o); });
        });
        return { court:explained.court, same:same, owner:explained.parts.garments.owner || '' };
      }
      out.commoners = [0, 1, 2, 3, 4, 5].map(function (i) { return probe('shipped-commoner-' + i, 0); });
      out.queen = probe('shipped-queen', 6);
      return out;
    });
    expect(result.compared).toBeGreaterThan(0);
    expect(result.mismatches).toEqual([]);
    expect(result.dressed).toBeGreaterThan(0);
    expect(result.dressedFaults).toEqual([]);
    expect(result.courtOwner).not.toBe('');
    expect(result.courtOwner).not.toBe('greek');
    result.commoners.forEach(function (row) {
      expect(row.court.latitude).toBe(.1);
      expect(row.court.conforms).toBe(row.court.roll >= .1);
      expect(row.same).toBe(true);
      /* A conforming commoner wears the court's shipped dress, the rest their own. */
      expect(row.owner).toBe(row.court.conforms ? result.courtOwner : 'greek');
    });
    expect(result.queen.court).toMatchObject({ latitude:1, conforms:false });
    expect(result.queen.same).toBe(true);
    expect(result.queen.owner).toBe('greek');
  });

test('malformed wardrobe selection data is rejected before anything changes',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      function wardrobe(dresses, extra) {
        return Object.assign({ garments:[{ garment:'tunic', color:[1, 2, 3] }], dresses:dresses }, extra || {});
      }
      const candidates = [
        ['unknown culture', { wardrobes:{ probe_bad:wardrobe([{ culture:'probe_no_such_culture', basis:'attested' }]) } },
          /names an unknown culture probe_no_such_culture/],
        ['unknown faith', { wardrobes:{ probe_bad:wardrobe([{ faith:'probe_no_such_faith', basis:'attested' }]) } },
          /names an unknown faith probe_no_such_faith/],
        ['missing basis', { wardrobes:{ probe_bad:wardrobe([{ culture:'greek' }]) } },
          /needs a basis/],
        ['bad basis', { wardrobes:{ probe_bad:wardrobe([{ culture:'greek',
          basis:{ from:'probe_nowhere', year:800, reason:'Probe.' } }]) } },
          /basis that names no culture, faith or tradition/],
        ['two owners', { wardrobes:{ probe_bad:wardrobe([{ culture:'greek', faith:'catholic', basis:'attested' }]) } },
          /exactly one culture, tradition or faith/],
        ['unknown field', { wardrobes:{ probe_bad:wardrobe([{ culture:'greek', basis:'attested', colour:1 }]) } },
          /unrecognized field colour/],
        ['reversed years', { wardrobes:{ probe_bad:wardrobe([{ culture:'greek', yearMin:900, yearMax:800,
          basis:'attested' }]) } }, /yearMin after yearMax/],
        ['overlapping years', { wardrobes:{
          probe_one:wardrobe([{ culture:'greek', yearMin:800, yearMax:950, basis:'attested' }]),
          probe_two:wardrobe([{ culture:'greek', yearMin:900, yearMax:1000, basis:'attested' }]) } },
          /dress culture:greek in overlapping years/],
        ['default not boolean', { wardrobes:{ probe_bad:wardrobe(undefined, { default:'yes' }) } },
          /default must be true or false/],
        ['unknown keep role', { looks:{ courtDress:{ keepRoles:['probe_no_such_role'] } } },
          /names a role no career has: probe_no_such_role/],
        ['faith dress out of range', { looks:{ courtDress:{ faithDress:2 } } },
          /faithDress must be a number from 0 to 1/],
        ['bad curve', { looks:{ courtLatitude:[2] } }, /courtLatitude must list 1 to 8 numbers/]
      ];
      function snapshot() {
        return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' +
          FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const out = { rejected:[], unchanged:true };
      candidates.forEach(function (row) {
        const messages = FB.mods.validate(row[1]);
        let thrown = '';
        try { FB.mods.apply(row[1]); } catch (error) { thrown = error.message; }
        out.rejected.push({ label:row[0], matched:messages.some(function (m) { return row[2].test(m); }),
          applyRejected:!!thrown && row[2].test(thrown), message:messages.join(' / ') });
        if (snapshot() !== before) out.unchanged = false;
      });
      out.accepted = [FB.mods.validate(input.period), FB.mods.validate(input.court)];
      out.unchangedAfterValid = snapshot() === before;
      return out;
    }, { period:periodMod, court:courtMod });
    result.rejected.forEach(function (row) {
      expect(row, row.label + ': ' + row.message).toEqual({ label:row.label, matched:true, applyRejected:true,
        message:row.message });
    });
    expect(result.rejected.length).toBe(12);
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.unchangedAfterValid).toBe(true);
  });

test('the wardrobe selection names no culture, faith, trait, tradition or wardrobe', function () {
  const text = fs.readFileSync(path.join(gameRoot, 'js', 'portrait.js'), 'utf8');
  const start = text.indexOf('/* ===== Period appearance: wardrobe selection =====');
  const end = text.indexOf('/* ===== end wardrobe selection ===== */');
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const region = text.slice(start, end);
  ['greek', 'english', 'frankish', 'arabic', 'catholic', 'sunni', 'muslim', 'cynical', 'zealous',
    'west_european', 'byzantine_caucasian', 'medieval', 'late_antique', 'turban', 'veil', 'clergy',
    'cloister'].forEach(function (id) {
    expect(region.indexOf('\'' + id + '\''), id).toBe(-1);
  });
});
