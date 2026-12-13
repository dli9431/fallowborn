'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startPreparedParityGame } = require('../support/game/parity');
const { openGameWithMods } = require('../support/game/stored-mod');
const { waitForUiRefresh } = require('../support/game/ui');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

dependsOnRuntime(__filename, ['index.html', 'js/actions.js', 'js/action_conditions.js', 'js/mods.js',
  'js/ui_topbar.js', 'js/ui_panels.js', 'js/ui_misc.js', 'js/i18n.js', 'data/actions.js',
  'data/action_roles.js', 'data/cultures.js', 'data/bookmarks.js']
  .concat(DATES.map(function (date) { return 'data/actions_' + date + '.js'; }))
  .concat(DATES.map(function (date) { return 'data/events_actions_' + date + '.js'; })));

/* Focus and deed variants: the same work worded, pictured and priced for a
   period, culture or role, resolved live from the player's context. */

test.describe.configure({ mode:'parallel' });

const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };
const SERF_867 = { bookmark:'867', scenario:'serf', code:'PARITY-867-serf-london-m-Parity' };
// Variant ids this spec adds through its imported mods.
const MOD_VARIANT_IDS = ['psalter_1066', 'gate_dole_1066', 'frankish_vigil'];

function fixture(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/' + name + '.json'), 'utf8');
}

/* Everything the player sees of Keep the faith, read purely, then one day of
   the focus: tick is that day's piety scaled to a season. */
function prayFacts() {
  const s = FB.state;
  const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
  const variant = FB.actionVariant(s, 'focus', 'pray');
  const status = FB.focusStatus(s, 'pray');
  const preview = (status.preview.seasonal || []).filter(function (row) {
    return row.type === 'piety';
  }).reduce(function (sum, row) { return sum + row.amount; }, 0);
  const facts = {
    variant:variant ? variant.id : null,
    label:FB.focusLabel(s, 'pray'),
    desc:FB.focusDescription(s, 'pray'),
    art:FB.focusVariantArt(s, 'pray'),
    preview:preview,
    pure:before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) &&
      uid === FB.getUidCounter()
  };
  facts.shortcut = FB.ui.actionShortcutStatus('focus:pray').label;
  s.player.focus = 'pray';
  const start = s.player.piety;
  FB.tickFocus(s);
  facts.focus = s.player.focus;
  facts.tick = (s.player.piety - start) * 90;
  return facts;
}

test('the twelve dated tables load in date order and append their variants in date order',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function () {
      const scripts = Array.from(document.scripts).map(function (script) {
        return script.getAttribute('src') || '';
      });
      const tables = FBDATA.datedActions;
      // Each record's dated variants follow its own, in table date order.
      const misordered = [];
      [['focusVariants', FBDATA.focuses], ['deedVariants', FBDATA.deeds]].forEach(function (pair) {
        const dated = {};
        Object.keys(tables).forEach(function (date) {
          const byId = tables[date][pair[0]] || {};
          Object.keys(byId).forEach(function (id) {
            dated[id] = (dated[id] || []).concat(byId[id].map(function (row) { return row.id; }));
          });
        });
        Object.keys(dated).forEach(function (id) {
          const record = pair[1].find(function (row) { return row.id === id; });
          const ids = ((record && record.variants) || []).map(function (row) { return row.id; });
          const tail = ids.slice(ids.length - dated[id].length);
          if (JSON.stringify(tail) !== JSON.stringify(dated[id])) misordered.push(pair[0] + '.' + id);
        });
      });
      return {
        misordered:misordered,
        dates:Object.keys(tables),
        filled:Object.keys(tables).filter(function (date) {
          const table = tables[date];
          return Object.keys(table).some(function (key) {
            const value = table[key];
            return Array.isArray(value) ? value.length > 0 : Object.keys(value).length > 0;
          });
        }),
        fields:Object.keys(tables['1066']).sort(),
        varied:FBDATA.focuses.concat(FBDATA.deeds).filter(function (row) {
          return row.variants !== undefined;
        }).map(function (row) { return row.id; }),
        faults:FB.validateActionData(),
        noCampaign:FB.actionVariant(null, 'focus', 'pray'),
        scenes:FB.focusArtScenes().length,
        scripts:scripts
      };
    });
    expect(result.dates).toEqual(DATES);
    // Every date now words its own focuses and deeds.
    expect(result.filled).toEqual(DATES);
    expect(result.fields).toEqual(['deedEvents', 'deedRoutines', 'deedVariants', 'deeds',
      'focusRoutines', 'focusVariants', 'focuses']);
    expect(result.varied.length).toBeGreaterThan(0);
    expect(result.misordered).toEqual([]);
    expect(result.faults).toEqual([]);
    expect(result.noCampaign).toBe(null);
    expect(result.scenes).toBe(30);
    const at = function (src) { return result.scripts.indexOf(src); };
    let previous = at('data/action_roles.js');
    for (const date of DATES) {
      expect(at('data/actions_' + date + '.js')).toBeGreaterThan(previous);
      previous = at('data/actions_' + date + '.js');
    }
    expect(at('js/actions.js')).toBeGreaterThan(previous);
    previous = at('data/events_tutorial.js');
    for (const date of DATES) {
      expect(at('data/events_actions_' + date + '.js')).toBeGreaterThan(previous);
      previous = at('data/events_actions_' + date + '.js');
    }
    expect(at('js/events.js')).toBeGreaterThan(previous);
  });

test('a bookmark variant rewords and reprices Keep the faith and a deed; its preview matches the tick',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixture('action-variants-psalter'), fixture('action-variants-vigils')]);
    await startPreparedParityGame(page, FARMER_1066);
    const result = await page.evaluate(function (facts) {
      const read = new Function('return (' + facts + ')')();
      const s = FB.state, c = s.chars[s.player.charId];
      const pray = FBDATA.focuses.find(function (row) { return row.id === 'pray'; });
      // The shipped period variants of Keep the faith come first; none fits this household.
      const order = pray.variants.map(function (row) { return row.id; }).filter(function (id) {
        return id === 'psalter_1066' || id === 'frankish_vigil';
      });
      const english = read();
      c.culture = 'frankish';
      const frankish = read();
      s.player.gold = 50;
      const status = FB.instantStatus(s, 'give_alms');
      const deed = {
        variant:FB.actionVariant(s, 'deed', 'give_alms').id,
        shown:status.shown, can:status.can,
        costs:status.preview.costs,
        label:FB.ui.actionShortcutStatus('action:give_alms').label,
        desc:status.action.desc(s),
        builtin:FB.builtinActionVariant('deeds', 'give_alms', 'gate_dole_1066')
      };
      const gold = s.player.gold;
      deed.ran = status.action.run(s);
      deed.paid = gold - s.player.gold;
      return { order:order, english:english, frankish:frankish, deed:deed };
    }, prayFacts.toString());
    expect(result.order).toEqual(['psalter_1066', 'frankish_vigil']);
    expect(result.english).toMatchObject({ variant:'psalter_1066', label:'📿 Sing the psalter',
      desc:'Join the brothers for the hours of the day. (+9 piety a season)', art:'',
      shortcut:'📿 Sing the psalter', preview:9, focus:'pray', pure:true });
    expect(result.english.tick).toBeCloseTo(9, 6);
    // Both selectors match a Frankish household in 1066: the first declared wins.
    expect(result.frankish).toMatchObject({ variant:'psalter_1066', label:'📿 Sing the psalter',
      preview:9, focus:'pray', pure:true });
    expect(result.frankish.tick).toBeCloseTo(9, 6);
    expect(result.deed).toEqual({ variant:'gate_dole_1066', shown:true, can:true,
      costs:[{ type:'gold', amount:-5, cost:true }], label:'🍞 Keep the gate dole',
      desc:'Hand out bread at the gate on feast days. (5 gold)', builtin:false, ran:true, paid:5 });
  });

test('a culture variant changes the Deeds panel label, details and Play scene in place',
  async function ({ page }, info) {
    await page.setViewportSize({ width:1280, height:620 });
    await openGameWithMods(page, info, [fixture('action-variants-psalter'), fixture('action-variants-vigils')]);
    await startPreparedParityGame(page, SERF_867);
    const home = await page.evaluate(function (facts) {
      const s = FB.state;
      const culture = s.chars[s.player.charId].culture;
      const read = new Function('return (' + facts + ')')();
      const base = read();
      FB.game.setPaused(true);
      FB.ui.showTab('actions');
      FB.setFocus(s, 'pray');
      FB.ui.refresh();
      return { culture:culture, base:base };
    }, prayFacts.toString());
    expect(home.culture).not.toBe('frankish');
    expect(home.base).toMatchObject({ variant:null, label:'🙏 Keep the faith', art:'',
      shortcut:'🙏 Keep the faith', focus:'pray', pure:true });
    expect(home.base.tick).toBeCloseTo(home.base.preview, 6);
    await waitForUiRefresh(page);

    const pray = page.locator('[data-focus-id="pray"]');
    const details = page.locator('[aria-controls="focus-details-pray"]');
    const art = page.locator('#btn-endturn #focus-art');
    await expect(pray).toContainText('🙏 Keep the faith');
    await expect(art).toHaveAttribute('data-focus-art', 'prayer');
    await details.evaluate(function (button) { button.click(); });
    await expect(details).toHaveAttribute('aria-expanded', 'true');
    await pray.evaluate(function (button) { button.scrollIntoView({ block:'center' }); });
    const scroll = await page.locator('#sidebody').evaluate(function (node) { return node.scrollTop; });

    await page.evaluate(function () {
      FB.state.chars[FB.state.player.charId].culture = 'frankish';
      FB.ui.refresh();
    });
    await waitForUiRefresh(page);
    await expect(pray).toContainText('🕯 Keep the night vigil');
    await expect(page.locator('#focus-details-pray')).toContainText('Watch through the night before the feast.');
    await expect(details).toHaveAttribute('aria-expanded', 'true');
    await expect(art).toHaveAttribute('data-focus-art', 'faithful');
    expect(await page.locator('#sidebody').evaluate(function (node) { return node.scrollTop; })).toBe(scroll);

    const vigil = await page.evaluate(function (facts) {
      return new Function('return (' + facts + ')')()();
    }, prayFacts.toString());
    expect(vigil).toMatchObject({ variant:'frankish_vigil', label:'🕯 Keep the night vigil',
      desc:'Watch through the night before the feast. (+6 piety a season)', art:'faithful',
      shortcut:'🕯 Keep the night vigil', preview:6, focus:'pray', pure:true });
    expect(vigil.tick).toBeCloseTo(6, 6);

    await page.evaluate(function (culture) {
      FB.state.chars[FB.state.player.charId].culture = culture;
      FB.ui.refresh();
    }, home.culture);
    await waitForUiRefresh(page);
    await expect(pray).toContainText('🙏 Keep the faith');
    await expect(details).toHaveAttribute('aria-expanded', 'true');
    await expect(art).toHaveAttribute('data-focus-art', 'prayer');
    expect(await page.locator('#sidebody').evaluate(function (node) { return node.scrollTop; })).toBe(scroll);
  });

test('a later mod replaces its own variant in place', async function ({ page }, info) {
  const revised = {
    name:'Harvest psalter revised',
    focuses:[{ id:'pray', variants:[{ id:'psalter_1066', selector:{ bookmarksAny:['1066'] },
      label:'📿 Sing the long psalter',
      routine:[{ kind:'resource', resource:'piety', base:12 }] }] }]
  };
  await openGameWithMods(page, info, [fixture('action-variants-psalter'), revised]);
  await startPreparedParityGame(page, FARMER_1066);
  const result = await page.evaluate(function (facts) {
    const pray = FBDATA.focuses.find(function (row) { return row.id === 'pray'; });
    // The shipped period variants of Keep the faith stay ahead of the mod's.
    return { ids:pray.variants.map(function (row) { return row.id; }).filter(function (id) {
      return /^(psalter_1066|gate_dole_1066|frankish_vigil)$/.test(id);
    }),
      facts:new Function('return (' + facts + ')')()() };
  }, prayFacts.toString());
  expect(result.ids).toEqual(['psalter_1066']);
  expect(result.facts).toMatchObject({ variant:'psalter_1066', label:'📿 Sing the long psalter',
    preview:12, focus:'pray', pure:true });
  expect(result.facts.tick).toBeCloseTo(12, 6);
});

test('malformed variants are rejected before anything changes', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function (input) {
    const at1066 = { bookmarksAny:['1066'] };
    function focus(id, variants) { return { name:'Malformed variants', focuses:[{ id:id, variants:variants }] }; }
    function deed(id, variants) { return { name:'Malformed variants', deeds:[{ id:id, variants:variants }] }; }
    function v(extra) { return Object.assign({ id:'bad_variant', selector:at1066, label:'Bad' }, extra); }
    const cases = {
      unknownField:[focus('pray', [v({ order:3 })]), 'order is not recognized'],
      noSelector:[focus('pray', [{ id:'bad_variant', label:'Bad' }]), 'selector must be an object'],
      selectorField:[focus('pray', [v({ selector:{ ageMin:20 } })]), 'ageMin is not a context or role selector field'],
      bookmark:[focus('pray', [v({ selector:{ bookmarksAny:['9999'] } })]), 'unknown id 9999'],
      culture:[focus('pray', [v({ selector:{ culturesAny:['no_such_culture'] } })]), 'unknown id no_such_culture'],
      noChange:[focus('pray', [{ id:'bad_variant', selector:at1066 }]), 'must change at least one field'],
      repeat:[focus('pray', [v({}), v({})]), 'must not repeat bad_variant'],
      badId:[focus('pray', [v({ id:'Bad-Variant' })]), 'must have a lowercase id'],
      notArray:[focus('pray', { id:'bad_variant' }), 'must be an array'],
      // Every shipped focus now works from a routine; a declarative focus
      // that pays seasonal numbers has none.
      engineFocus:[{ name:'Malformed variants', focuses:[{ id:'e2e_seasonal_focus', handler:'declarative_focus',
        label:'Keep the seasonal counsel', desc:'Sit with the elders.', order:9102, contexts:['home'],
        seasonal:{ prestige:1 }, variants:[v({ routine:[{ kind:'resource', resource:'gold', base:5 }] })] }] },
        'needs a focus whose daily work is a data routine'],
      badRoutine:[focus('pray', [v({ routine:[{ kind:'conjure' }] })]), 'routine[0].kind is unknown'],
      art:[focus('pray', [v({ art:'disco' })]), 'art must name a daily focus scene'],
      icon:[focus('pray', [v({ icon:'Ab' })]), 'icon must be one symbol'],
      engineDeed:[deed('hold_feast', [v({ costs:{ gold:5 } })]), 'need a deed whose transaction or event is data'],
      chance:[deed('mediate', [v({ effects:{ prestige:1 } })]), 'chance deed live on its success and failure branches'],
      event:[deed('hold_feast', [v({ event:'no_such_event' })]), 'unknown event no_such_event'],
      cost:[deed('give_alms', [v({ costs:{ gold:-5 } })]), 'costs.gold must be a number'],
      deedArt:[deed('give_alms', [v({ art:'faithful' })]), 'art is not recognized']
    };
    function snapshot() {
      return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
    }
    const before = snapshot(), rows = {};
    Object.keys(cases).forEach(function (id) {
      const errors = FB.mods.validate(JSON.parse(JSON.stringify(cases[id][0])));
      let applied = 'accepted';
      try { FB.mods.apply(JSON.parse(JSON.stringify(cases[id][0]))); } catch (error) { applied = error.message; }
      rows[id] = { rejected:errors.length > 0, named:errors.join(' ').indexOf(cases[id][1]) >= 0,
        applyRejected:applied !== 'accepted', errors:errors.join(' ').slice(0, 400) };
    });
    const unchanged = before === snapshot();
    const accepted = input.fixtures.map(function (text) { return FB.mods.validate(JSON.parse(text)); });
    return { rows:rows, unchanged:unchanged, accepted:accepted, stillUnchanged:before === snapshot(),
      present:FBDATA.focuses.concat(FBDATA.deeds).some(function (row) {
        return (row.variants || []).some(function (variant) { return input.ids.indexOf(variant.id) >= 0; });
      }) };
  }, { fixtures:[fixture('action-variants-psalter'), fixture('action-variants-vigils')], ids:MOD_VARIANT_IDS });
  Object.keys(result.rows).forEach(function (id) {
    const row = result.rows[id];
    expect({ rejected:row.rejected, named:row.named, applyRejected:row.applyRejected }, id + ': ' + row.errors)
      .toEqual({ rejected:true, named:true, applyRejected:true });
  });
  expect(result.unchanged).toBe(true);
  expect(result.accepted).toEqual([[], []]);
  expect(result.stillUnchanged).toBe(true);
  expect(result.present).toBe(false);
});
