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
  'js/world.js',
  'js/economy.js',
  'data/looks.js',
  'data/looks_west.js',
  'data/looks_east.js',
  'data/looks_south.js',
  'data/cultures.js',
  'data/traits.js',
  'data/eras.js',
  'data/economy.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

const cultureMod = require('../fixtures/authoring/looks-resolver-culture.json');
const faithMod = require('../fixtures/authoring/looks-resolver-faith.json');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

/* Shared page helpers, installed as window.__looks in each page. */
function installHelpers() {
  const preview = function (year, era) {
    const start = { id:'867' };
    if (era) start.era = era;
    return { start:start, date:{ year:year, season:0, day:1 } };
  };
  const person = function (id, sex, age, year, culture, religion, traits, extra) {
    return Object.assign({ id:id, name:'Look ' + id, sex:sex, born:year - age, culture:culture,
      religion:religion, dyn:'of Looks', health:8, traits:traits || [], station:0, role:'none' }, extra || {});
  };
  const opts = function (profession) {
    return { loadout:{}, tier:0, profession:profession || 'none' };
  };
  const look = function (c, year, state, profession) {
    const spec = FB.characterLook(c, year, state, opts(profession));
    return { hairStyle:spec.hairStyle, beardKind:spec.beardKind, beardCut:spec.beardCut,
      beardAmount:spec.beardAmount };
  };
  /* The painter's own grooming, with the look resolver taken away. */
  const builtIn = function (fn) {
    const saved = FB.periodLooks;
    delete FB.periodLooks;
    try { return fn(); } finally { FB.periodLooks = saved; }
  };
  /* Sets the shipped regional records and the later general rules aside, so
     a case sees only the general tables, the base culture tendencies and what
     it declares itself. keep lists the culture records to leave, such as an
     import's. Returns the restore. */
  const setAside = function (keep) {
    const saved = { looks:FBDATA.looks, cultures:FBDATA.lookCultures,
      traditions:FBDATA.lookTraditions };
    FBDATA.looks = Object.assign({}, saved.looks);
    delete FBDATA.looks.beardRoster;
    delete FBDATA.looks.hairSex;
    delete FBDATA.looks.faithRules;
    FBDATA.lookCultures = {};
    keep.forEach(function (id) { FBDATA.lookCultures[id] = saved.cultures[id]; });
    FBDATA.lookTraditions = {};
    return function () {
      FBDATA.looks = saved.looks;
      FBDATA.lookCultures = saved.cultures;
      FBDATA.lookTraditions = saved.traditions;
    };
  };
  window.__looks = { preview:preview, person:person, opts:opts, look:look, builtIn:builtIn,
    setAside:setAside };
}

test('the general profile reproduces the built-in grooming and the moved culture tendencies',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__looks;
      const roots = ['looks', 'lookCultures', 'lookTraditions', 'lookFaiths'];
      const before = JSON.stringify(roots.map(function (key) { return FBDATA[key]; }));
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      FBDATA.cultures.look_parity_child = { name:'Look Parity Child', parent:'greek' };
      FBDATA.cultures.look_parity_plain = { name:'Look Parity Plain', tradition:'other', dyn:'of_place',
        male:['Probe'], female:['Probe'] };
      FBDATA.cultures.look_parity_legacy = { name:'Look Parity Legacy', tradition:'other', dyn:'of_place',
        appearance:{ tone:1, fair:.2, red:.05, hair:{ style:'bun', sex:'f', above:60 } },
        male:['Probe'], female:['Probe'] };
      FB.invalidateCultureData();
      const out = { faults:FB.periodLooks.faults(FBDATA), mismatches:[], keyMismatches:[], compared:0,
        tendencyKeys:0, cultures:{} };
      const restore = L.setAside([]);
      try {
        const tendency = ['vandal', 'burgundian', 'suevic', 'gothic', 'frankish', 'roman', 'greek',
          'moorish', 'norse'];
        const others = ['rugian', 'english', 'german', 'arabic', 'berber', 'look_parity_child',
          'look_parity_plain', 'look_parity_legacy'];
        const noRecord = ['english', 'german', 'arabic', 'berber', 'look_parity_legacy'];
        tendency.concat(others).forEach(function (id) { out.cultures[id] = FB.cultureExists(id, null); });
        const ages = [8, 14, 20, 30, 45, 55, 70];
        const faiths = ['catholic', 'sunni', 'germanic_pagan'];
        const traitSets = [[], ['cynical'], ['zealous']];
        const cloister = FB.roleCareer('cloister');
        const states = [{ year:476, state:L.preview(476, 'late_antique') }, { year:867, state:L.preview(867, null) }];
        states.forEach(function (row) {
          tendency.concat(others).forEach(function (culture) {
            for (let i = 0; i < 42; i++) {
              const sex = i % 2 ? 'f' : 'm';
              const age = ages[i % ages.length];
              const id = 'parity-' + culture + '-' + row.year + '-' + i;
              const c = L.person(id, sex, age, row.year, culture, faiths[i % 3], traitSets[(i >> 1) % 3]);
              const profession = sex === 'm' && i % 6 === 0 ? cloister : 'none';
              const resolved = L.look(c, row.year, row.state, profession);
              const painter = L.builtIn(function () { return L.look(c, row.year, row.state, profession); });
              out.compared++;
              if (JSON.stringify(resolved) !== JSON.stringify(painter)) {
                out.mismatches.push({ id:id, resolved:resolved, painter:painter });
              }
              const keyOpts = Object.assign({ year:row.year }, L.opts(profession));
              const key = FB.characterVisualKey(row.state, c, keyOpts);
              const builtInKey = L.builtIn(function () { return FB.characterVisualKey(row.state, c, keyOpts); });
              if (key !== builtInKey) {
                if (noRecord.indexOf(culture) >= 0 && culture !== 'look_parity_legacy') {
                  out.keyMismatches.push(id);
                }
                if (/period:/.test(key)) out.tendencyKeys++;
              }
            }
          });
        });
        /* Where each tendency comes from. */
        function tendencyOf(culture, year, era, sex) {
          const c = L.person('explain-' + culture + '-' + sex, sex, 30, year, culture, 'catholic', []);
          const field = FB.periodLooks.explain(c, year, L.preview(year, era), L.opts()).fields.hairTendency;
          return field ? [field.link, field.owner] : null;
        }
        out.sources = {
          vandal476:tendencyOf('vandal', 476, 'late_antique', 'm'),
          rugian476:tendencyOf('rugian', 476, 'late_antique', 'm'),
          child476:tendencyOf('look_parity_child', 476, 'late_antique', 'm'),
          plain476:tendencyOf('look_parity_plain', 476, 'late_antique', 'm'),
          norse867:tendencyOf('norse', 867, null, 'm'),
          frankish867:tendencyOf('frankish', 867, null, 'm'),
          legacyWoman867:tendencyOf('look_parity_legacy', 867, null, 'f'),
          vandalWoman476:tendencyOf('vandal', 476, 'late_antique', 'f')
        };
        /* Roman men in late antiquity all take the crop tendency (above -1). */
        out.romanCrop = [0, 1, 2, 3, 4, 5].every(function (i) {
          const c = L.person('roman-crop-' + i, 'm', 20 + i, 476, 'roman', 'catholic', []);
          return L.look(c, 476, L.preview(476, 'late_antique')).hairStyle === 'crop';
        });
      } finally {
        restore();
        delete FBDATA.cultures.look_parity_child;
        delete FBDATA.cultures.look_parity_plain;
        delete FBDATA.cultures.look_parity_legacy;
        FB.invalidateCultureData();
      }
      out.pure = JSON.stringify(roots.map(function (key) { return FBDATA[key]; })) === before &&
        JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid;
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(Object.keys(result.cultures).filter(function (id) { return !result.cultures[id]; })).toEqual([]);
    expect(result.compared).toBe(2 * 17 * 42);
    expect(result.mismatches).toEqual([]);
    expect(result.keyMismatches).toEqual([]);
    expect(result.tendencyKeys).toBeGreaterThan(0);
    expect(result.sources).toEqual({
      vandal476:['sameDate', 'vandal'],
      rugian476:['parentCulture', 'gothic'],
      child476:['parentCulture', 'greek'],
      plain476:['sameDate', 'roman'],
      norse867:['sameDate', 'norse'],
      frankish867:null,
      legacyWoman867:['appearanceHair', 'look_parity_legacy'],
      vandalWoman476:null
    });
    expect(result.romanCrop).toBe(true);
    expect(result.pure).toBe(true);
  });

test('the chain falls through the year, nearer dates, lookFrom, parent and tradition in order',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__looks;
      const state = L.preview(867, null);
      const man = L.person('chain-man', 'm', 30, 867, 'rugian', 'catholic', []);
      function cut(table) {
        return { basis:'attested', typical:1, beardCuts:{ m:table } };
      }
      function dated(table, from, to) {
        return Object.assign(cut(table), { yearMin:from, yearMax:to });
      }
      function read(year) {
        const explained = FB.periodLooks.explain(man, year, state, L.opts());
        const field = explained.fields.beardCuts;
        return { cut:FB.characterLook(man, year, state, L.opts()).beardCut, link:field.link,
          owner:field.owner === undefined ? null : field.owner };
      }
      const keys = [];
      function key() { keys.push(FB.characterVisualKey(state, man, Object.assign({ year:867 }, L.opts()))); }
      const added = { cultures:['rugian', 'german', 'english', 'gothic'], traditions:['west_european'] };
      const steps = {};
      const restore = L.setAside([]);
      try {
        FBDATA.lookCultures.rugian ={ lookFrom:['german', 'english'], profiles:[
          dated(['spade'], 860, 870), dated(['forked'], 840, 850), dated(['goatee'], 890, 900)] };
        FBDATA.lookCultures.german = { lookFrom:['norse'], profiles:[cut(['full'])] };
        FBDATA.lookCultures.english = { profiles:[cut(['square'])] };
        FBDATA.lookCultures.gothic = { profiles:[cut(['chops'])] };
        FBDATA.lookTraditions.west_european = { profiles:[cut(['stache'])] };
        steps.faults = FB.periodLooks.faults(FBDATA);
        steps.exact = read(867); key();
        FBDATA.lookCultures.rugian.profiles.shift();
        steps.earlier = read(867); key();
        steps.tie = read(870);
        steps.later = read(880);
        FBDATA.lookCultures.rugian.profiles = [];
        steps.lookFromFirst = read(867); key();
        FBDATA.lookCultures.german.profiles = [];
        steps.lookFromNext = read(867); key();
        FBDATA.lookCultures.rugian.lookFrom = [];
        steps.parent = read(867); key();
        delete FBDATA.lookCultures.gothic;
        steps.tradition = read(867); key();
        delete FBDATA.lookTraditions.west_european;
        steps.general = read(867); key();
        steps.painter = L.builtIn(function () { return FB.characterLook(man, 867, state, L.opts()).beardCut; });
        steps.painterKey = L.builtIn(function () {
          return FB.characterVisualKey(state, man, Object.assign({ year:867 }, L.opts()));
        });
      } finally {
        added.cultures.forEach(function (id) { delete FBDATA.lookCultures[id]; });
        added.traditions.forEach(function (id) { delete FBDATA.lookTraditions[id]; });
        restore();
      }
      steps.distinctKeys = keys.slice(0, 6).filter(function (k, i, all) { return all.indexOf(k) === i; }).length;
      steps.generalKeyIsPainterKey = keys[6] === steps.painterKey;
      return steps;
    });
    expect(result.faults).toEqual([]);
    expect(result.exact).toEqual({ cut:'spade', link:'sameDate', owner:'rugian' });
    expect(result.earlier).toEqual({ cut:'forked', link:'earlierDate', owner:'rugian' });
    expect(result.tie).toEqual({ cut:'forked', link:'earlierDate', owner:'rugian' });
    expect(result.later).toEqual({ cut:'goatee', link:'laterDate', owner:'rugian' });
    expect(result.lookFromFirst).toEqual({ cut:'full', link:'lookFrom', owner:'german' });
    expect(result.lookFromNext).toEqual({ cut:'square', link:'lookFrom', owner:'english' });
    expect(result.parent).toEqual({ cut:'chops', link:'parentCulture', owner:'gothic' });
    expect(result.tradition).toEqual({ cut:'stache', link:'traditionProfile', owner:'west_european' });
    expect(result.general).toEqual({ cut:result.painter, link:'generalProfile', owner:null });
    expect(result.distinctKeys).toBe(6);
    expect(result.generalKeyIsPainterKey).toBe(true);
  });

test('an imported culture profile with lookFrom sets the typical look and its tradition varies it',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [cultureMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__looks;
      const state = L.preview(867, null);
      /* Only the import's two records remain. */
      L.setAside(['english', 'german']);
      function group(culture, sex, count, year) {
        const rows = [];
        for (let i = 0; i < count; i++) {
          const c = L.person('mod-' + culture + '-' + sex + '-' + year + '-' + i, sex, 20 + i % 16, year,
            culture, 'catholic', []);
          const explained = FB.periodLooks.explain(c, year, state, L.opts());
          rows.push({ style:L.look(c, year, state).hairStyle, field:explained.fields.hairStyles,
            painter:L.builtIn(function () { return L.look(c, year, state).hairStyle; }) });
        }
        return rows;
      }
      function tally(rows, pick) {
        const out = {};
        rows.forEach(function (row) { const k = pick(row); out[k] = (out[k] || 0) + 1; });
        return out;
      }
      const englishMen = group('english', 'm', 240, 867);
      const englishWomen = group('english', 'f', 80, 867);
      const germanMen = group('german', 'm', 80, 867);
      const frankishMen = group('frankish', 'm', 80, 867);
      const lateEnglishMen = group('english', 'm', 40, 1066);
      return {
        installed:FB.mods.count(),
        stored:{ english:!!FBDATA.lookCultures.english, german:!!FBDATA.lookCultures.german },
        englishMenStyles:tally(englishMen, function (row) { return row.style; }),
        englishMenLinks:tally(englishMen, function (row) { return row.field.link; }),
        typicalAreCrop:englishMen.every(function (row) {
          return row.field.link !== 'sameDate' || row.style === 'crop';
        }),
        longLooseVaried:englishMen.every(function (row) {
          return row.style !== 'longLoose' || row.field.link === 'traditionPool';
        }),
        englishWomen:tally(englishWomen, function (row) { return row.style + ':' + row.field.link +
          (row.field.owner ? ':' + row.field.owner : ''); }),
        germanTypical:germanMen.every(function (row) {
          return row.field.link !== 'sameDate' || row.style === 'longLoose';
        }),
        germanVaried:germanMen.filter(function (row) { return row.field.link === 'traditionPool'; }).length,
        frankishUnchanged:frankishMen.every(function (row) {
          return row.style === row.painter && row.field.link === 'generalProfile';
        }),
        lateEnglish:tally(lateEnglishMen, function (row) { return row.style + ':' + row.field.link; })
      };
    });
    expect(result.installed).toBe(1);
    expect(result.stored).toEqual({ english:true, german:true });
    const styles = result.englishMenStyles;
    expect(Object.keys(styles).sort()).toEqual(['crop', 'longLoose']);
    expect(styles.crop).toBeGreaterThan(styles.longLoose);
    const varied = result.englishMenLinks.traditionPool || 0;
    expect(result.englishMenLinks.sameDate + varied).toBe(240);
    expect(varied / 240).toBeGreaterThan(.1);
    expect(varied / 240).toBeLessThan(.32);
    expect(result.typicalAreCrop).toBe(true);
    expect(result.longLooseVaried).toBe(true);
    const women = result.englishWomen;
    expect(Object.keys(women).every(function (k) {
      return k === 'bun:lookFrom:german' || k === 'bun:traditionPool:west_european';
    })).toBe(true);
    expect(women['bun:lookFrom:german']).toBeGreaterThan(40);
    expect(result.germanTypical).toBe(true);
    expect(result.germanVaried).toBeGreaterThan(0);
    expect(result.frankishUnchanged).toBe(true);
    expect(result.lateEnglish).toEqual({ 'crop:earlierDate':40 });
  });

test('an imported faith layer outweighs the culture look by trait and keeps faith beard customs',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [faithMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__looks;
      const state = L.preview(867, null);
      /* The import declares faith records only. */
      L.setAside([]);
      function men(label, traits, count, culture, religion) {
        const rows = [];
        for (let i = 0; i < count; i++) {
          const c = L.person('faith-' + label + '-' + i, 'm', 20 + i % 16, 867, culture, religion, traits);
          const explained = FB.periodLooks.explain(c, 867, state, L.opts());
          rows.push({ look:L.look(c, 867, state), wins:explained.faithWins,
            hair:explained.fields.hairStyles, kinds:explained.fields.beardKinds });
        }
        return rows;
      }
      function share(rows) {
        return rows.filter(function (row) { return row.wins; }).length / rows.length;
      }
      function faithLookHeld(rows) {
        return rows.every(function (row) {
          return !row.wins || (row.look.hairStyle === 'bowl' && row.look.beardKind === 'none' &&
            row.hair.fromFaith === true && row.hair.owner === 'catholic');
        });
      }
      const ordinary = men('ordinary', [], 300, 'frankish', 'catholic');
      const cynical = men('cynical', ['cynical'], 300, 'frankish', 'catholic');
      const zealous = men('zealous', ['zealous'], 120, 'frankish', 'catholic');
      const sunni = men('sunni', ['zealous'], 60, 'arabic', 'sunni');
      const sunniOrdinary = men('sunni-ordinary', [], 60, 'arabic', 'sunni');
      const allowed = ['full', 'square', 'spade', 'forked'];
      /* Women's hair has no faith look in this import, and saved grooming wins. */
      const womenSame = [0, 1, 2, 3, 4, 5, 6, 7].every(function (i) {
        const c = L.person('faith-woman-' + i, 'f', 24 + i, 867, 'frankish', 'catholic', ['zealous']);
        return JSON.stringify(L.look(c, 867, state)) ===
          JSON.stringify(L.builtIn(function () { return L.look(c, 867, state); }));
      });
      const saved = L.person('faith-saved', 'm', 30, 867, 'frankish', 'catholic', ['zealous'],
        { appearance:{ hairStyle:'crop', beardKind:'full', beardCut:'square' } });
      const savedLook = L.look(saved, 867, state);
      return {
        shares:{ ordinary:share(ordinary), cynical:share(cynical), zealous:share(zealous) },
        held:faithLookHeld(ordinary) && faithLookHeld(cynical) && faithLookHeld(zealous),
        zealousStyles:zealous.map(function (row) { return row.look.hairStyle + '/' + row.look.beardKind; })
          .filter(function (k, i, all) { return all.indexOf(k) === i; }),
        cynicalCulture:cynical.filter(function (row) { return !row.wins; }).every(function (row) {
          return row.hair.link === 'generalProfile';
        }),
        sunni:sunni.map(function (row) {
          return row.look.beardKind + ':' + (allowed.indexOf(row.look.beardCut) >= 0) + ':' +
            row.kinds.owner + ':' + row.kinds.fromFaith;
        }).filter(function (k, i, all) { return all.indexOf(k) === i; }),
        sunniOrdinary:sunniOrdinary.every(function (row) {
          return (row.look.beardKind === 'full' || row.look.beardKind === 'long') &&
            allowed.indexOf(row.look.beardCut) >= 0;
        }),
        womenSame:womenSame,
        saved:[savedLook.hairStyle, savedLook.beardKind, savedLook.beardCut]
      };
    });
    expect(result.shares.zealous).toBe(1);
    expect(result.shares.ordinary).toBeGreaterThan(.72);
    expect(result.shares.ordinary).toBeLessThan(.95);
    expect(result.shares.cynical).toBeGreaterThan(.12);
    expect(result.shares.cynical).toBeLessThan(.4);
    expect(result.shares.cynical).toBeLessThan(result.shares.ordinary);
    expect(result.held).toBe(true);
    expect(result.zealousStyles).toEqual(['bowl/none']);
    expect(result.cynicalCulture).toBe(true);
    expect(result.sunni).toEqual(['full:true:muslim:true']);
    expect(result.sunniOrdinary).toBe(true);
    expect(result.womenSame).toBe(true);
    expect(result.saved).toEqual(['crop', 'full', 'square']);
  });

test('malformed look data is rejected before anything changes',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      function attested(fields) { return Object.assign({ basis:'attested' }, fields); }
      const candidates = [
        ['unknown style', { lookCultures:{ english:{ profiles:[attested({ hairStyles:{ m:['probeNoSuchHair'] } })] } } },
          /unknown hair style probeNoSuchHair/],
        ['unknown cut', { lookCultures:{ english:{ profiles:[attested({ beardCuts:{ m:['probeNoSuchCut'] } })] } } },
          /unknown beard cut probeNoSuchCut/],
        ['unknown lookFrom', { lookCultures:{ english:{ lookFrom:['probe_no_such_culture'] } } },
          /lookCultures\.english\.lookFrom names an unknown culture probe_no_such_culture/],
        ['own lookFrom', { lookCultures:{ english:{ lookFrom:['english'] } } },
          /lookFrom names its own culture/],
        ['cycle', { lookCultures:{ english:{ lookFrom:['german'] }, german:{ lookFrom:['english'] } } },
          /lookFrom forms a cycle/],
        ['missing basis', { lookCultures:{ english:{ profiles:[{ hairStyles:{ m:['crop'] } }] } } },
          /lookCultures\.english\.profiles\[0\]\.basis is required/],
        ['overlapping years', { lookCultures:{ english:{ profiles:[
          attested({ yearMin:800, yearMax:900, hairStyles:{ m:['crop'] } }),
          attested({ yearMin:850, yearMax:950, hairStyles:{ m:['bowl'] } })] } } },
          /lookCultures\.english\.profiles has overlapping year ranges/],
        ['bad weight', { lookTraditions:{ west_european:{ profiles:[attested({ hairStyles:{ m:{ crop:0 } } })] } } },
          /gives crop a weight that is not a positive number/],
        ['unknown trait', { looks:{ traitWeights:{ probe_no_such_trait:{ faith:.1 } } } },
          /looks\.traitWeights\.probe_no_such_trait names an unknown trait/],
        ['beard table for women', { lookFaiths:{ catholic:{ profiles:[attested({ beardKinds:{ f:['none'] } })] } } },
          /beardKinds\.f is not a sex this field takes/],
        ['newer cuts alone', { lookCultures:{ english:{ profiles:[attested({ newerCuts:{ above:10, styles:['bowl'] } })] } } },
          /newerCuts needs hairStyles in the same profile/],
        ['unknown faith', { lookFaiths:{ probe_no_such_faith:{ profiles:[] } } },
          /lookFaiths\.probe_no_such_faith names an unknown faith/],
        ['unknown role', { looks:{ faithRules:[{ faith:'catholic', roles:['probe_no_such_role'], beard:{ max:'short' } }] } },
          /names a role no career has: probe_no_such_role/],
        ['unknown field', { lookCultures:{ english:{ profiles:[attested({ colour:1 })] } } },
          /colour is not a recognized profile field/],
        ['bad basis', { lookCultures:{ english:{ profiles:[{ basis:{ from:'probe_nowhere', year:800, reason:'' } }] } } },
          /basis\.from must name the culture, faith or tradition it follows/],
        ['general null', { looks:{ hairStyles:{ m:null, f:['bun'] } } },
          /looks\.hairStyles\.m cannot be null in the general look/],
        ['not an object', { lookFaiths:[] }, /lookFaiths must be an object/]
      ];
      const roots = ['looks', 'lookCultures', 'lookTraditions', 'lookFaiths'];
      function snapshot() {
        return JSON.stringify(roots.map(function (key) { return FBDATA[key]; })) + '|' +
          JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const out = { rejected:[], unchanged:true, accepted:[] };
      candidates.forEach(function (row) {
        const messages = FB.mods.validate(row[1]);
        let thrown = '';
        try { FB.mods.apply(row[1]); } catch (error) { thrown = error.message; }
        out.rejected.push({ label:row[0], matched:messages.length === 1 && row[2].test(messages[0]),
          applyRejected:!!thrown && row[2].test(thrown), message:messages[0] || '' });
        if (snapshot() !== before) out.unchanged = false;
      });
      out.accepted = [FB.mods.validate(input.culture), FB.mods.validate(input.faith)];
      out.unchangedAfterValid = snapshot() === before;
      return out;
    }, { culture:cultureMod, faith:faithMod });
    result.rejected.forEach(function (row) {
      expect(row, row.label + ': ' + row.message).toEqual({ label:row.label, matched:true, applyRejected:true,
        message:row.message });
    });
    expect(result.rejected.length).toBe(17);
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.unchangedAfterValid).toBe(true);
  });

test('the resolver names no culture, faith, trait, tradition, bookmark, hair style or beard cut',
  async function ({ page }, testInfo) {
    const text = fs.readFileSync(path.join(gameRoot, 'js/portrait_looks.js'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const literals = [];
    text.replace(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g, function (match, single, double) {
      literals.push(single !== undefined ? single : double);
      return match;
    });
    expect(literals.length).toBeGreaterThan(20);
    await openGame(page, testInfo);
    const named = await page.evaluate(function (list) {
      const ids = {};
      function add(table, keys) { keys.forEach(function (id) { ids[id] = table; }); }
      add('culture', Object.keys(FBDATA.cultures));
      add('faith', Object.keys(FBDATA.religions));
      add('trait', Object.keys(FBDATA.traits));
      add('tradition', Object.keys(FBDATA.cultureTraditions));
      add('bookmark', Object.keys(FBDATA.bookmarks || {}));
      add('hair', FB.PORTRAIT_HAIR_STYLES.concat(['receding', 'bald', 'tonsure']));
      add('beard', FB.PORTRAIT_BEARD_CUTS.concat(FBDATA.looks.beardCuts.m));
      add('beardKind', FB.PORTRAIT_BEARD_KINDS);
      return list.filter(function (literal) {
        return Object.prototype.hasOwnProperty.call(ids, literal);
      }).map(function (literal) { return ids[literal] + ':' + literal; });
    }, literals);
    expect(named).toEqual([]);
  });
