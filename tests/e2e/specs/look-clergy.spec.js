'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/mods.js',
  'js/model.js',
  'js/economy.js',
  'data/looks.js',
  'data/cultures.js',
  'data/economy.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

const swapMod = require('../fixtures/authoring/looks-clergy-swap.json');
const bandMod = require('../fixtures/authoring/looks-clergy-band.json');

test.describe.configure({ mode:'parallel' });

/* Shared page helpers, installed as window.__clergy in each page. Men aged
   22 to 40, so no ageing rule replaces the tonsure. */
function installHelpers() {
  const year = 867;
  const state = { start:{ id:'867' }, date:{ year:year, season:0, day:1 } };
  const person = function (id, culture, religion) {
    return { id:id, name:'Clergy ' + id, sex:'m', born:year - (22 + id.length * 7 % 19), culture:culture,
      religion:religion, dyn:'of Looks', health:8, traits:[], station:0, role:'none' };
  };
  const opts = function (profession) {
    return { loadout:{}, tier:0, profession:profession || 'none' };
  };
  const look = function (c, profession) {
    const spec = FB.characterLook(c, year, state, opts(profession));
    return { hairStyle:spec.hairStyle, beardKind:spec.beardKind, beardCut:spec.beardCut,
      beardAmount:spec.beardAmount };
  };
  const men = function (label, culture, religion, profession, count) {
    const rows = [];
    for (let i = 0; i < count; i++) rows.push(look(person(label + '-' + i, culture, religion), profession));
    return rows;
  };
  const ruleKeys = function (label, culture, religion, profession) {
    const c = person(label, culture, religion);
    const keys = FB.periodLooks.explain(c, year, state, opts(profession)).keys || [];
    return keys.filter(function (key) { return /^rule=/.test(key); }).length;
  };
  const careers = function () {
    return { priest:FB.roleCareer('clergy'), monk:FB.roleCareer('cloister'), labor:FB.roleCareer('labor') };
  };
  const shaven = function (rows) {
    return rows.every(function (row) { return row.beardKind === 'none' && row.beardAmount < .06; });
  };
  const kinds = function (rows) {
    return rows.map(function (row) { return row.beardKind; })
      .filter(function (k, i, all) { return all.indexOf(k) === i; }).sort();
  };
  const cuts = function (rows) {
    return rows.map(function (row) { return row.beardCut; })
      .filter(function (k, i, all) { return all.indexOf(k) === i; }).sort();
  };
  /* A child faith of the given faith, for faith ancestry. */
  const withChildFaith = function (id, parent, fn) {
    FBDATA.religions[id] = { availability:{}, name:'Clergy Probe Faith', parent:parent,
      relationToParent:'in_fold', icon:'☦' };
    FB.invalidateReligionData();
    try { return fn(); } finally {
      delete FBDATA.religions[id];
      FB.invalidateReligionData();
    }
  };
  const snapshot = function () {
    return JSON.stringify(['looks', 'lookCultures', 'lookTraditions', 'lookFaiths', 'religions']
      .map(function (key) { return FBDATA[key]; })) + '|' +
      JSON.stringify(FB.getRngState()) + '|' + FB.getUidCounter();
  };
  window.__clergy = { men:men, look:look, person:person, ruleKeys:ruleKeys, careers:careers,
    shaven:shaven, kinds:kinds, cuts:cuts, withChildFaith:withChildFaith, snapshot:snapshot };
}

test('Latin clergy are clean-shaven and Greek-rite clergy keep a full beard',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__clergy, job = L.careers();
      const before = L.snapshot();
      const out = { faults:FB.periodLooks.faults(FBDATA), careers:job };
      const count = 24;
      const latinPriests = L.men('latin-priest', 'english', 'catholic', job.priest, count);
      const latinMonks = L.men('latin-monk', 'english', 'catholic', job.monk, count);
      const latinLay = L.men('latin-lay', 'english', 'catholic', job.labor, count);
      const greekPriests = L.men('greek-priest', 'greek', 'orthodox', job.priest, count);
      const greekMonks = L.men('greek-monk', 'greek', 'orthodox', job.monk, count);
      const imperialPriests = L.men('imperial-priest', 'greek', 'chalcedonian', job.priest, count);
      const childPriests = L.withChildFaith('look_clergy_probe', 'orthodox', function () {
        return L.men('child-priest', 'greek', 'look_clergy_probe', job.priest, count);
      });
      out.latin = { priests:L.shaven(latinPriests), monks:L.shaven(latinMonks),
        tonsured:latinMonks.every(function (row) { return row.hairStyle === 'tonsure'; }) };
      out.greek = { priestKinds:L.kinds(greekPriests), monkKinds:L.kinds(greekMonks),
        cuts:L.cuts(greekPriests.concat(greekMonks, imperialPriests, childPriests)),
        imperialKinds:L.kinds(imperialPriests), childKinds:L.kinds(childPriests) };
      out.layBearded = latinLay.some(function (row) { return row.beardKind !== 'none'; });
      out.ruleKeys = {
        latinPriest:L.ruleKeys('key-latin', 'english', 'catholic', job.priest),
        greekPriest:L.ruleKeys('key-greek', 'greek', 'orthodox', job.priest),
        latinLay:L.ruleKeys('key-lay', 'english', 'catholic', job.labor)
      };
      /* The same men without the clergy rules: the rules make the change, and
         laymen are untouched. */
      const shipped = FBDATA.looks.faithRules;
      FBDATA.looks.faithRules = [];
      try {
        out.free = {
          latinBearded:L.men('latin-priest', 'english', 'catholic', job.priest, count)
            .some(function (row) { return row.beardKind !== 'none'; }),
          greekBelowFull:L.men('greek-priest', 'greek', 'orthodox', job.priest, count)
            .some(function (row) { return row.beardKind !== 'full' && row.beardKind !== 'long'; }),
          laySame:JSON.stringify(L.men('latin-lay', 'english', 'catholic', job.labor, count)) ===
            JSON.stringify(latinLay)
        };
      } finally {
        FBDATA.looks.faithRules = shipped;
      }
      out.pure = L.snapshot() === before;
      return out;
    });
    expect(result.faults).toEqual([]);
    expect(result.careers.priest).toBeTruthy();
    expect(result.careers.monk).toBeTruthy();
    expect(result.latin).toEqual({ priests:true, monks:true, tonsured:true });
    const fullOrLonger = function (kinds) {
      return kinds.length > 0 && kinds.every(function (k) { return k === 'full' || k === 'long'; });
    };
    expect(fullOrLonger(result.greek.priestKinds), result.greek.priestKinds.join(',')).toBe(true);
    expect(fullOrLonger(result.greek.monkKinds), result.greek.monkKinds.join(',')).toBe(true);
    expect(fullOrLonger(result.greek.imperialKinds), result.greek.imperialKinds.join(',')).toBe(true);
    expect(fullOrLonger(result.greek.childKinds), result.greek.childKinds.join(',')).toBe(true);
    result.greek.cuts.forEach(function (cut) {
      expect(['full', 'square', 'spade', 'forked']).toContain(cut);
    });
    expect(result.layBearded).toBe(true);
    expect(result.ruleKeys).toEqual({ latinPriest:1, greekPriest:1, latinLay:0 });
    expect(result.free).toEqual({ latinBearded:true, greekBelowFull:true, laySame:true });
    expect(result.pure).toBe(true);
  });

test('an imported mod swaps the clergy rules by faith and role',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [swapMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__clergy, job = L.careers();
      const count = 24;
      const greekPriests = L.men('swap-greek-priest', 'greek', 'orthodox', job.priest, count);
      const greekMonks = L.men('swap-greek-monk', 'greek', 'orthodox', job.monk, count);
      const latinMonks = L.men('swap-latin-monk', 'english', 'catholic', job.monk, count);
      const latinPriests = L.men('swap-latin-priest', 'english', 'catholic', job.priest, count);
      return {
        rules:FBDATA.looks.faithRules.length,
        greekPriestsShaven:L.shaven(greekPriests),
        greekMonksBelowFull:greekMonks.some(function (row) {
          return row.beardKind !== 'full' && row.beardKind !== 'long';
        }),
        latinMonkKinds:L.kinds(latinMonks),
        latinMonkCuts:L.cuts(latinMonks),
        latinMonksTonsured:latinMonks.every(function (row) { return row.hairStyle === 'tonsure'; }),
        latinPriestsBearded:latinPriests.some(function (row) { return row.beardKind !== 'none'; })
      };
    });
    expect(result).toEqual({
      rules:2,
      greekPriestsShaven:true,
      greekMonksBelowFull:true,
      latinMonkKinds:['long'],
      latinMonkCuts:['forked'],
      latinMonksTonsured:true,
      latinPriestsBearded:true
    });
  });

test('an imported rule on a parent faith bounds every child faith’s clergy',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [bandMod]);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const L = window.__clergy, job = L.careers();
      const count = 24;
      const clergy = L.men('band-latin-priest', 'english', 'catholic', job.priest, count)
        .concat(L.men('band-latin-monk', 'english', 'catholic', job.monk, count),
          L.men('band-greek-priest', 'greek', 'orthodox', job.priest, count),
          L.men('band-greek-monk', 'greek', 'orthodox', job.monk, count));
      const lay = L.men('band-greek-lay', 'greek', 'orthodox', job.labor, count);
      return {
        kinds:L.kinds(clergy),
        cuts:L.cuts(clergy),
        layOutsideBand:lay.some(function (row) {
          return row.beardKind !== 'stubble' && row.beardKind !== 'short';
        })
      };
    });
    result.kinds.forEach(function (kind) { expect(['stubble', 'short']).toContain(kind); });
    expect(result.kinds.length).toBeGreaterThan(0);
    expect(result.cuts).toEqual(['square']);
    expect(result.layOutsideBand).toBe(true);
  });

test('malformed clergy rules are rejected before anything changes',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const L = window.__clergy;
      const candidates = [
        ['floor above ceiling', { looks:{ faithRules:[{ faith:'catholic', roles:['clergy'],
          beard:{ min:'long', max:'none' } }] } }, /has a floor above its ceiling/],
        ['unknown faith', { looks:{ faithRules:[{ faith:'probe_no_such_faith', roles:['clergy'],
          beard:{ max:'none' } }] } }, /must name a known faith/],
        ['unknown kind', { looks:{ faithRules:[{ faith:'orthodox', roles:['clergy'],
          beard:{ min:'probe_no_such_kind' } }] } }, /beard\.min must name a beard kind/],
        ['unknown cut', { looks:{ faithRules:[{ faith:'orthodox', roles:['clergy'],
          beard:{ cuts:['probe_no_such_cut'] } }] } }, /unknown beard cut probe_no_such_cut/],
        ['empty beard', { looks:{ faithRules:[{ faith:'orthodox', roles:['cloister'], beard:{} }] } },
          /must set min, max or cuts/]
      ];
      const before = L.snapshot() + '|' + FB.mods.count();
      const out = { rejected:[], unchanged:true };
      candidates.forEach(function (row) {
        const messages = FB.mods.validate(row[1]);
        let thrown = '';
        try { FB.mods.apply(row[1]); } catch (error) { thrown = error.message; }
        out.rejected.push({ label:row[0], matched:messages.length === 1 && row[2].test(messages[0]),
          applyRejected:!!thrown && row[2].test(thrown), message:messages[0] || '' });
        if (L.snapshot() + '|' + FB.mods.count() !== before) out.unchanged = false;
      });
      out.accepted = [FB.mods.validate(input.swap), FB.mods.validate(input.band)];
      out.unchangedAfterValid = L.snapshot() + '|' + FB.mods.count() === before;
      return out;
    }, { swap:swapMod, band:bandMod });
    result.rejected.forEach(function (row) {
      expect(row, row.label + ': ' + row.message).toEqual({ label:row.label, matched:true, applyRejected:true,
        message:row.message });
    });
    expect(result.rejected.length).toBe(5);
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.unchangedAfterValid).toBe(true);
  });
