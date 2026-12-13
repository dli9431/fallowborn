'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/items.js',
  'js/mods.js',
  'js/model.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/looks_east.js',
  'data/looks_south.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { openGameWithMods } = require('../support/game/stored-mod');

test.describe.configure({ mode:'parallel' });

/* A real JSON mod: a second roster configuration in which every roster man
   wears a goatee or chops, proving the roster is data and both cuts still
   generate and render. */
const rosterMod = JSON.parse(JSON.stringify({
  name:'Beard roster probe',
  looks:{ beardRoster:{ goatee:1, chops:1 } }
}));

/* Shared page helpers, installed as window.__roster in each page. */
function installHelpers() {
  const preview = function (year, era) {
    const start = { id:'867' };
    if (era) start.era = era;
    return { start:start, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, age, year, culture, religion, extra) {
    return Object.assign({ id:id, name:'Roster ' + id, sex:'m', born:year - age, culture:culture,
      religion:religion, dyn:'of Rosters', health:8, traits:[], station:0, role:'none' }, extra || {});
  };
  const opts = function () {
    return { loadout:{}, tier:0, profession:'none' };
  };
  /* Generated adult men across every culture, three eras and three faiths,
     plus a test-only culture with no look record, all without a saved
     appearance. */
  const sample = function (perCulture, probeCount) {
    const years = [{ year:476, era:'late_antique' }, { year:867, era:null }, { year:1241, era:null }];
    const faiths = ['catholic', 'germanic_pagan', 'sunni'];
    const cultures = Object.keys(FBDATA.cultures).filter(function (id) {
      return id !== 'roster_probe_culture' && FB.cultureExists(id, null);
    }).sort();
    const rows = [];
    years.forEach(function (row) {
      const state = preview(row.year, row.era);
      cultures.concat(['roster_probe_culture']).forEach(function (culture) {
        const count = culture === 'roster_probe_culture' ? probeCount : perCulture;
        for (let i = 0; i < count; i++) {
          const id = 'roster-' + culture + '-' + row.year + '-' + i;
          const c = person(id, 18 + (i * 7) % 52, row.year, culture, faiths[i % faiths.length]);
          const look = FB.characterLook(c, row.year, state, opts());
          const field = FB.periodLooks.explain(c, row.year, state, opts()).fields.beardCuts;
          rows.push({ id:id, culture:culture, year:row.year, faith:c.religion, adult:!!look.adult,
            cut:look.beardCut, link:field ? field.link : null, c:c, state:state });
        }
      });
    });
    return { rows:rows, cultures:cultures.length };
  };
  const addProbeCulture = function () {
    /* Its own appearance, so it borrows no other culture's looks. */
    FBDATA.cultures.roster_probe_culture = { name:'Roster Probe', tradition:'other', dyn:'of_place',
      appearance:{ tone:1, fair:.2, red:.05 }, male:['Probe'], female:['Probe'] };
    FB.invalidateCultureData();
  };
  const removeProbeCulture = function () {
    delete FBDATA.cultures.roster_probe_culture;
    FB.invalidateCultureData();
  };
  function pixelHash(canvas) {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) { hash ^= data[i]; hash = Math.imul(hash, 16777619); }
    return hash >>> 0;
  }
  const paint = function (c, year, state) {
    const target = document.createElement('canvas');
    target.width = 192; target.height = 216;
    FB.paintPortrait(target, c, year, { state:state, tier:0, profession:'none', loadout:{} });
    return pixelHash(target);
  };
  window.__roster = { preview:preview, person:person, opts:opts, sample:sample,
    addProbeCulture:addProbeCulture, removeProbeCulture:removeProbeCulture, paint:paint };
}

test('generated adult men take no chops or goatee and keep every other cut',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const R = window.__roster;
      const before = JSON.stringify([FBDATA.looks, FBDATA.lookCultures, FBDATA.lookTraditions,
        FBDATA.lookFaiths]);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const out = { roster:FBDATA.looks.beardRoster.slice(), faults:FB.periodLooks.faults(FBDATA),
        banned:[], notAdult:0, probeRoster:0, probeTotal:0, compared:0, slotMismatches:[],
        formerGoatee:0, formerChops:0, cuts:{} };
      R.addProbeCulture();
      try {
        const sampled = R.sample(6, 96);
        out.cultures = sampled.cultures;
        out.total = sampled.rows.length;
        const saved = FB.periodLooks;
        sampled.rows.forEach(function (row) {
          if (!row.adult) out.notAdult++;
          out.cuts[row.cut] = (out.cuts[row.cut] || 0) + 1;
          if (row.cut === 'goatee' || row.cut === 'chops' || row.cut === 'bareGoatee' ||
              row.cut === 'bareChops') {
            out.banned.push(row.id + ':' + row.cut);
          }
          if (row.culture === 'roster_probe_culture') {
            out.probeTotal++;
            if (row.link === 'beardRoster') out.probeRoster++;
          }
          /* Slot for slot against the painter's built-in roster, for roster
             men whose faith sets no allowed cuts. */
          if (row.link !== 'beardRoster' || row.faith === 'sunni') return;
          delete FB.periodLooks;
          let painter;
          try {
            painter = FB.characterLook(row.c, row.year, row.state, R.opts()).beardCut;
          } finally {
            FB.periodLooks = saved;
          }
          const expected = painter === 'goatee' ? 'full' : painter === 'chops' ? 'stache' : painter;
          if (painter === 'goatee') out.formerGoatee++;
          if (painter === 'chops') out.formerChops++;
          out.compared++;
          if (row.cut !== expected) out.slotMismatches.push(row.id + ':' + painter + '>' + row.cut);
        });
      } finally {
        R.removeProbeCulture();
      }
      out.pure = JSON.stringify([FBDATA.looks, FBDATA.lookCultures, FBDATA.lookTraditions,
        FBDATA.lookFaiths]) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.roster).toEqual(['full', 'square', 'spade', 'forked', 'full', 'square', 'stache', 'stache']);
    expect(result.cultures).toBeGreaterThan(20);
    expect(result.total).toBe(3 * (6 * result.cultures + 96));
    expect(result.notAdult).toBe(0);
    expect(result.banned).toEqual([]);
    expect(result.probeTotal).toBe(3 * 96);
    expect(result.probeRoster).toBe(result.probeTotal);
    expect(result.compared).toBeGreaterThan(150);
    expect(result.formerGoatee).toBeGreaterThan(5);
    expect(result.formerChops).toBeGreaterThan(5);
    expect(result.slotMismatches).toEqual([]);
    expect(result.cuts.stache).toBeGreaterThan(0);
    expect(result.cuts.full).toBeGreaterThan(0);
    expect(result.pure).toBe(true);
  });

test('saved chops and goatee appearances still paint those cuts',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const R = window.__roster;
      const year = 867, state = R.preview(year, null);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      function saved(appearance) {
        const c = R.person('saved-beard', 34, year, 'frankish', 'catholic', { appearance:appearance });
        const look = FB.characterLook(c, year, state, R.opts());
        return { cut:look.beardCut, kind:look.beardKind, hash:R.paint(c, year, state),
          key:FB.characterVisualKey(state, c, Object.assign({ year:year }, R.opts())) };
      }
      const chops = saved({ hairStyle:'crop', beardKind:'short', beardCut:'sideburn' });
      const bareChops = saved({ hairStyle:'crop', beardKind:'short', beardCut:'sideburns' });
      const goatee = saved({ hairStyle:'crop', beardKind:'short', beardCut:'goatee' });
      const moustache = saved({ hairStyle:'crop', beardKind:'short', beardCut:'moustache' });
      const repeat = saved({ hairStyle:'crop', beardKind:'short', beardCut:'sideburn' });
      /* The same appearance passed as a render option. */
      const plain = R.person('saved-beard-option', 34, year, 'frankish', 'catholic');
      const optionLook = FB.characterLook(plain, year, state, Object.assign(R.opts(),
        { appearance:{ hairStyle:'crop', beardKind:'short', beardCut:'sideburn' } }));
      return {
        chops:chops.cut, chopsKind:chops.kind, bareChops:bareChops.cut, goatee:goatee.cut,
        moustache:moustache.cut, option:optionLook.beardCut,
        chopsKey:chops.key.indexOf('|chops|') >= 0,
        painted:chops.hash !== 0 && chops.hash !== moustache.hash && chops.hash !== goatee.hash &&
          goatee.hash !== moustache.hash && bareChops.hash !== chops.hash,
        stable:repeat.hash === chops.hash && repeat.key === chops.key,
        pure:JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid
      };
    });
    expect(result).toEqual({
      chops:'chops', chopsKind:'short', bareChops:'bareChops', goatee:'goatee', moustache:'stache',
      option:'chops', chopsKey:true, painted:true, stable:true, pure:true
    });
  });

test('the barber still offers chops and goatee and keeps a saved chops choice',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, year = s.date.year;
      const me = s.chars[s.player.charId];
      me.sex = 'm'; me.born = year - 30; delete me.appearance;
      s.player.gold = 1000;
      function ids(list) { return list.map(function (row) { return row.id; }); }
      const options = FB.barberOptions(s, me.id);
      const chosen = FB.barberStatus(s, me.id, { hairStyle:'crop', beardFamily:'sideburns',
        beardStyle:'sideburnsImperial' });
      me.appearance = { hairStyle:'crop', beardKind:'short', beardCut:'sideburn' };
      const current = FB.barberOptions(s, me.id).current;
      const look = FB.characterLook(me, year, s, { loadout:{}, tier:0, profession:'none' });
      return {
        ok:options.ok && options.facialHair,
        cuts:['goatee', 'sideburn', 'sideburns', 'beardGoatee'].filter(function (id) {
          return ids(options.beardCuts).indexOf(id) >= 0;
        }),
        styles:['stubbleGoatee', 'stubbleChops', 'goateeShortMoustache', 'sideburnsChops',
          'sideburnsImperial'].filter(function (id) { return ids(options.beardStyles).indexOf(id) >= 0; }),
        status:chosen.code === 'invalid_selection' ? 'invalid' : 'valid',
        chosenCut:chosen.appearance ? chosen.appearance.beardCut : null,
        current:{ cut:current.beardCut, style:current.beardStyle },
        painted:look.beardCut
      };
    });
    expect(result).toEqual({
      ok:true,
      cuts:['goatee', 'sideburn', 'sideburns', 'beardGoatee'],
      styles:['stubbleGoatee', 'stubbleChops', 'goateeShortMoustache', 'sideburnsChops', 'sideburnsImperial'],
      status:'valid',
      chosenCut:'sideburn',
      current:{ cut:'sideburn', style:'sideburnsImperial' },
      painted:'chops'
    });
  });

test('an imported JSON roster replaces the default beard roster',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [rosterMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const R = window.__roster;
      const out = { roster:FBDATA.looks.beardRoster, faults:FB.periodLooks.faults(FBDATA), cuts:{},
        other:[], rosterMen:0 };
      R.addProbeCulture();
      try {
        const state = R.preview(867, null);
        for (let i = 0; i < 48; i++) {
          const c = R.person('imported-' + i, 20 + i % 40, 867, 'roster_probe_culture', 'catholic');
          const look = FB.characterLook(c, 867, state, R.opts());
          const field = FB.periodLooks.explain(c, 867, state, R.opts()).fields.beardCuts;
          if (field && field.link === 'beardRoster') out.rosterMen++;
          out.cuts[look.beardCut] = (out.cuts[look.beardCut] || 0) + 1;
          if (look.beardCut !== 'goatee' && look.beardCut !== 'chops') out.other.push(c.id + ':' + look.beardCut);
        }
      } finally {
        R.removeProbeCulture();
      }
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.roster).toEqual({ goatee:1, chops:1 });
    expect(result.rosterMen).toBe(48);
    expect(result.other).toEqual([]);
    expect(result.cuts.goatee).toBeGreaterThan(0);
    expect(result.cuts.chops).toBeGreaterThan(0);
  });
