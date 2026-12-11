'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/portrait_garments.js',
  'js/mods.js',
  'js/model.js',
  'js/station.js',
  'data/looks.js',
  'data/looks_south.js',
  'data/wardrobes.js',
  'data/wardrobes_south.js',
  'data/figure_kinds.js',
  'data/map_data.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

/* South women's dress, layers and children's dress: at every bookmark year
   each culture of the middle_eastern and african traditions dresses a
   commoner woman, a commoner man, a noble woman, a noble man and children
   from its own dated wardrobe, with the declared kinds and layers below.
   Every state is staged directly, so no daily simulation runs. */
const SOUTH = ['arabic', 'persian', 'chorasmian', 'syriac', 'berber', 'moorish', 'andalusi',
  'coptic', 'nubian', 'abyssinian'];
const BOOKMARK_YEARS = [451, 476, 493, 568, 634, 711, 800, 867, 1066, 1096, 1204, 1241];
/* The wardrobes this task dresses. */
const WARDROBES = ['south_late_roman', 'south_mauri', 'south_arabia', 'south_sasanian', 'south_aksum',
  'south_umayyad', 'south_abbasid', 'south_dihqan', 'south_dhimmi', 'south_maghrib', 'south_andalus',
  'south_seljuk', 'south_nubia', 'south_ethiopia'];

/* The characters: sex, age, station tier. The commoners are serfs; the
   nobles are barons, landed but not rulers of a realm. */
const PEOPLE = {
  cw:['f', 30, 0], cm:['m', 30, 0], nw:['f', 35, 3], nm:['m', 35, 3],
  yw:['f', 17, 0], cg:['f', 8, 0], cb:['m', 8, 0], ng:['f', 8, 3], nb:['m', 8, 3]
};

/* Expected dress per wardrobe. Garments are the declared kind when the rule
   names one (gown), else the built-in shape. cm and nm are the commoner and
   noble man; nw the noble woman (the commoner woman, the girls and the
   young woman wear a gown); boy is the child's garment for boys; hc and hn
   the head covering of a commoner and of a noble woman from twenty (a
   woman under twenty and children are bareheaded). over and cloak list the
   people who wear that layer; every person wears the undertunic. */
const EXPECT = {
  south_late_roman:{ cm:'lateTunic', nm:'chlamys', nw:'dalmatica', boy:'lateTunic', hc:'veil', hn:'maphorion',
    over:{}, cloak:{ nw:'pinnedCloak', nm:'pinnedCloak' } },
  south_mauri:{ cm:'lateTunic', nm:'lateMantle', nw:'robe', boy:'lateTunic', hc:'kerchief', hn:'kerchief',
    over:{}, cloak:{ nw:'pinnedCloak', nm:'pinnedCloak' } },
  south_arabia:{ cm:'tunic', nm:'robe', nw:'robe', boy:'tunic', hc:'veil', hn:'veil',
    over:{ nw:'burnous', nm:'burnous' }, cloak:{} },
  south_sasanian:{ cm:'tunic', nm:'caftan', nw:'robe', boy:'tunic', hc:'kerchief', hn:'veil',
    over:{}, cloak:{ nw:'cape', nm:'cape' } },
  south_aksum:{ cm:'shamma', nm:'court', nw:'gown', boy:'tunic', hc:'kerchief', hn:'veil',
    over:{}, cloak:{} },
  south_umayyad:{ cm:'tunic', nm:'durraa', nw:'robe', boy:'tunic', hc:'veil', hn:'maphorion',
    over:{ nw:'burnous', nm:'burnous' }, cloak:{} },
  south_abbasid:{ cm:'tunic', nm:'durraa', nw:'robe', boy:'tunic', hc:'veil', hn:'fillet',
    over:{ nw:'burnous', nm:'burnous' }, cloak:{} },
  south_dihqan:{ cm:'tunic', nm:'caftan', nw:'robe', boy:'tunic', hc:'kerchief', hn:'veil',
    over:{}, cloak:{ nw:'furMantle', nm:'furMantle' } },
  south_dhimmi:{ cm:'tunic', nm:'durraa', nw:'dalmatica', boy:'tunic', hc:'veil', hn:'maphorion',
    over:{}, cloak:{ nw:'pinnedCloak', nm:'pinnedCloak' } },
  south_maghrib:{ cm:'robe', nm:'durraa', nw:'robe', boy:'tunic', hc:'kerchief', hn:'veil',
    over:{ cm:'burnous', nm:'burnous' }, cloak:{} },
  south_andalus:{ cm:'tunic', nm:'durraa', nw:'robe', boy:'tunic', hc:'veil', hn:'veil',
    over:{}, cloak:{} },
  south_seljuk:{ cm:'tunic', nm:'qaba', nw:'robe', boy:'tunic', hc:'kerchief', hn:'veil',
    over:{}, cloak:{ nw:'furMantle', nm:'furMantle' } },
  south_nubia:{ cm:'tunic', nm:'chlamys', nw:'robe', boy:'tunic', hc:'kerchief', hn:'maphorion',
    over:{}, cloak:{ nm:'pinnedCloak' } },
  south_ethiopia:{ cm:'shamma', nm:'shamma', nw:'gown', boy:'tunic', hc:'kerchief', hn:'veil',
    over:{}, cloak:{} }
};
/* Wardrobes that give scholars (civic or clergy men, not monks) the shawl
   (taylasan) as a cape. */
const SCHOLAR_CAPE = ['south_abbasid', 'south_andalus', 'south_seljuk'];

/* A real JSON mod: a second configuration. It replaces the Christian Nubian
   wardrobe whole with a plain wrap and its own under, over and cloak layers. */
const layersMod = JSON.parse(JSON.stringify({
  name:'South layers probe',
  wardrobes:{
    south_nubia:{
      garments:[
        { child:true, garment:'gown', color:[11, 22, 33] },
        { female:true, garment:'gown', color:[44, 55, 66] },
        { garment:'shamma', color:[12, 34, 56] }
      ],
      under:[{ kind:'undertunic', color:[10, 20, 30] }],
      over:[{ female:false, kind:'burnous', color:[40, 50, 60] }],
      cloak:[{ kind:'furMantle', color:[70, 80, 90] }],
      dresses:[{ culture:'nubian', yearMin:543,
        basis:{ from:'coptic', year:700, reason:'Probe: layered dress for the import test.' } }]
    }
  }
}));

function installHelpers() {
  const H = {};
  H.preview = function (year) {
    return { start:{ id:'867' }, date:{ year:year, season:0, day:1 } };
  };
  H.person = function (id, sex, age, year, culture, religion) {
    return { id:id, name:'South ' + id, sex:sex, born:year - age, culture:culture, religion:religion,
      dyn:'of South', health:8, traits:[], station:0, role:'none' };
  };
  H.opts = function (tier, profession) {
    return { loadout:{}, tier:tier || 0, profession:profession || 'none' };
  };
  H.covers = function (entry, year) {
    return (typeof entry.yearMin !== 'number' || year >= entry.yearMin) &&
      (typeof entry.yearMax !== 'number' || year <= entry.yearMax);
  };
  /* A faith no wardrobe dresses entry names and that expects no head cover,
     so the wardrobe rules alone dress the subject. */
  H.quietFaith = function (preferred) {
    const named = {};
    Object.keys(FBDATA.wardrobes).forEach(function (id) {
      (FBDATA.wardrobes[id].dresses || []).forEach(function (e) { if (e && e.faith) named[e.faith] = true; });
    });
    const ids = preferred.concat(Object.keys(FBDATA.religions));
    for (let i = 0; i < ids.length; i++) {
      if (!FBDATA.religions[ids[i]]) continue;
      const lineage = FB.faithLineage(ids[i], H.preview(867)) || [ids[i]];
      const attire = (FB.religionOf(ids[i], H.preview(867)) || {}).attire || {};
      if (!lineage.some(function (f) { return named[f]; }) && !attire.covers && !attire.garments) return ids[i];
    }
    return null;
  };
  /* What a subject wears: the garment (the declared kind when the rule names
     one), the headwear and the kind worn at each wardrobe layer. */
  H.dress = function (c, year, tier, profession) {
    const spec = FB.characterLook(c, year, H.preview(year), H.opts(tier, profession));
    const layers = spec.layers || {};
    return { wardrobe:spec.wardrobe, garment:spec.cloth.figureKind || spec.cloth.kind,
      head:spec.headwear,
      under:layers.under ? layers.under.kind : '', over:layers.over ? layers.over.kind : '',
      cloak:layers.cloak ? layers.cloak.kind : '',
      raw:{ under:layers.under ? layers.under.raw : null, over:layers.over ? layers.over.raw : null,
        cloak:layers.cloak ? layers.cloak.raw : null } };
  };
  H.snapshot = function () {
    return JSON.stringify(FBDATA) + '|' + JSON.stringify(FB.getRngState()) + '|' +
      FB.getUidCounter() + '|' + FB.mods.count();
  };
  window.__southLayers = H;
}

test('every South culture dresses women, men and children by kind and layer at each bookmark',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const H = window.__southLayers;
      const shipped = FB.bookmarks(true).map(function (b) { return b.date && b.date.year; })
        .filter(function (year) { return typeof year === 'number'; });
      const years = input.years.concat(shipped.filter(function (year) {
        return input.years.indexOf(year) < 0;
      })).sort(function (a, b) { return a - b; });
      const before = H.snapshot();
      const out = { faults:FB.validateWardrobeData(), selection:FB.periodDress.faults(FBDATA), problems:[],
        checked:0, seen:{} };
      const faith = H.quietFaith(['miaphysite', 'zoroastrian', 'jewish']);
      out.faith = !!faith;
      input.south.forEach(function (culture) {
        years.forEach(function (year) {
          const own = [];
          Object.keys(FBDATA.wardrobes_south).forEach(function (id) {
            (FBDATA.wardrobes_south[id].dresses || []).forEach(function (entry) {
              if (entry.culture === culture && H.covers(entry, year)) own.push(id);
            });
          });
          if (own.length !== 1 || !input.expect[own[0]]) {
            out.problems.push(culture + '@' + year + ': covering wardrobes ' + own.join(','));
            return;
          }
          const want = input.expect[own[0]];
          out.seen[own[0]] = true;
          Object.keys(input.people).forEach(function (who) {
            const row = input.people[who];
            const tag = culture + '@' + year + ' ' + who;
            const c = H.person('layers-' + who + '-' + culture + '-' + year, row[0], row[1], year, culture, faith);
            const got = H.dress(c, year, row[2], 'none');
            const again = H.dress(c, year, row[2], 'none');
            if (JSON.stringify(got) !== JSON.stringify(again)) out.problems.push(tag + ': not deterministic');
            if (got.wardrobe !== own[0]) out.problems.push(tag + ': wardrobe ' + got.wardrobe);
            let garment = 'gown', head = 'none';
            if (who === 'cm') garment = want.cm;
            else if (who === 'nm') garment = want.nm;
            else if (who === 'nw') { garment = want.nw; head = want.hn; }
            else if (who === 'cw') head = want.hc;
            else if (who === 'cb' || who === 'nb') garment = want.boy;
            if (got.garment !== garment) out.problems.push(tag + ': garment ' + got.garment + ' want ' + garment);
            /* Men's headwear is rolled per identity and faith; only women and
               children are fixed. */
            if (who !== 'cm' && who !== 'nm' && got.head !== head) out.problems.push(tag + ': headwear ' + got.head + ' want ' + head);
            if (got.under !== 'undertunic') out.problems.push(tag + ': under ' + got.under);
            if (got.over !== (want.over[who] || '')) out.problems.push(tag + ': over ' + got.over);
            if (got.cloak !== (want.cloak[who] || '')) out.problems.push(tag + ': cloak ' + got.cloak);
            out.checked++;
          });
          /* A scholar's shawl where the wardrobe gives one. */
          if (input.scholarCape.indexOf(own[0]) >= 0) {
            const man = H.person('layers-scholar-' + culture + '-' + year, 'm', 45, year, culture, faith);
            const got = H.dress(man, year, 2, FB.roleCareer('civic'));
            if (got.cloak !== 'cape') out.problems.push(culture + '@' + year + ' scholar: cloak ' + got.cloak);
            out.scholars = (out.scholars || 0) + 1;
          }
        });
      });
      /* The faith rules come first: a young Muslim woman wears the veil in
         the Abbasid wardrobe, where a young woman of another faith is
         bareheaded. */
      const young = H.person('layers-muslim-young', 'f', 17, 867, 'arabic', 'sunni');
      out.muslimYoung = H.dress(young, 867, 0, 'none').head;
      out.civic = !!FB.roleCareer('civic');
      out.pure = H.snapshot() === before;
      return out;
    }, { south:SOUTH, years:BOOKMARK_YEARS, expect:EXPECT, people:PEOPLE, scholarCape:SCHOLAR_CAPE });
    expect(result.faults).toEqual([]);
    expect(result.selection).toEqual([]);
    expect(result.faith).toBe(true);
    expect(result.civic).toBe(true);
    expect(result.problems).toEqual([]);
    expect(Object.keys(result.seen).sort()).toEqual(WARDROBES.slice().sort());
    expect(result.checked).toBeGreaterThanOrEqual(SOUTH.length * BOOKMARK_YEARS.length * 9);
    expect(result.scholars).toBeGreaterThan(0);
    expect(result.muslimYoung).toBe('veil');
    expect(result.pure).toBe(true);
  });

test('the shipped South wardrobes keep gowns, undertunics and layer rules on declared kinds only',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const out = { problems:[], layerRules:0 };
      input.wardrobes.forEach(function (id) {
        const w = FBDATA.wardrobes_south[id];
        if (!w || w !== FBDATA.wardrobes[id]) { out.problems.push(id + ': not joined'); return; }
        const names = w.garments.map(function (rule) { return rule.garment; });
        if (names.indexOf('gown') < 0) out.problems.push(id + ': no gown for women or girls');
        if (!w.garments.some(function (rule) { return rule.child === true && rule.female === true; })) {
          out.problems.push(id + ': no girls dress');
        }
        if (!w.garments.some(function (rule) { return rule.child === true && rule.female === undefined; })) {
          out.problems.push(id + ': no boys dress');
        }
        if (!w.garments.some(function (rule) { return rule.female === true && rule.child === false &&
            rule.station === 'isGentle'; })) out.problems.push(id + ': no noble women dress');
        if (!Array.isArray(w.under) || !w.under.length) out.problems.push(id + ': no under layer');
        ['under', 'over', 'cloak'].forEach(function (layer) {
          (w[layer] || []).forEach(function (rule) {
            const record = FBDATA.figureKinds[rule.kind];
            if (!record || record.layer !== layer) out.problems.push(id + '.' + layer + ': kind ' + rule.kind);
            out.layerRules++;
          });
        });
        /* Children wear no head covering rule of their own. */
        w.headwear.forEach(function (rule, at) {
          if (rule.female === true && rule.child !== false) out.problems.push(id + '.headwear.' + at);
        });
      });
      return out;
    }, { wardrobes:WARDROBES });
    expect(result.problems).toEqual([]);
    expect(result.layerRules).toBeGreaterThan(WARDROBES.length);
  });

test('an imported JSON mod replaces South layers and dress, and a wrong layer kind is rejected',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [layersMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const H = window.__southLayers;
      const faith = H.quietFaith(['miaphysite', 'zoroastrian', 'jewish']);
      const out = { faith:!!faith, mods:FB.mods.count() };
      function dress(who, sex, age, tier) {
        const c = H.person('mod-' + who, sex, age, 867, 'nubian', faith);
        return H.dress(c, 867, tier, 'none');
      }
      out.man = dress('man', 'm', 30, 0);
      out.woman = dress('woman', 'f', 30, 0);
      out.girl = dress('girl', 'f', 8, 0);
      /* The shipped Ethiopian wardrobe is untouched by the import. */
      const own = H.dress(H.person('mod-abyssinian', 'f', 30, 1066, 'abyssinian', faith), 1066, 3, 'none');
      out.ethiopia = [own.wardrobe, own.garment, own.cloak];
      const candidates = [
        ['wrong cloak kind', { wardrobes:{ probe_layer_kind:{
          garments:[{ garment:'robe', color:[1, 2, 3] }],
          cloak:[{ kind:'undertunic', color:[1, 2, 3] }] } } },
          /Wardrobe probe_layer_kind names unknown cloak kind undertunic/],
        ['unknown under kind', { wardrobes:{ probe_under_kind:{
          garments:[{ garment:'robe', color:[1, 2, 3] }],
          under:[{ kind:'no_such_kind', color:[1, 2, 3] }] } } },
          /Wardrobe probe_under_kind names unknown under kind no_such_kind/]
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
    expect(result.man).toMatchObject({ wardrobe:'south_nubia', garment:'shamma', under:'undertunic',
      over:'burnous', cloak:'furMantle' });
    expect(result.man.raw).toEqual({ under:[10, 20, 30], over:[40, 50, 60], cloak:[70, 80, 90] });
    /* The women's and children's rules and the layers come from the mod. */
    expect(result.woman).toMatchObject({ garment:'gown', under:'undertunic', over:'', cloak:'furMantle' });
    expect(result.girl).toMatchObject({ garment:'gown', under:'undertunic', over:'', cloak:'furMantle' });
    expect(result.ethiopia[0]).toBe('south_ethiopia');
    expect(result.ethiopia[1]).toBe('gown');
    expect(result.ethiopia[2]).toBe('');
    result.rejected.forEach(function (row) {
      expect(row, row.label + ': ' + row.message).toEqual({ label:row.label, matched:true, applyRejected:true,
        message:row.message });
    });
    expect(result.rejected.length).toBe(2);
    expect(result.unchanged).toBe(true);
  });
