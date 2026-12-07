'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_household_life.js', 'data/events_world.js', 'data/cultures.js',
  'data/counties.js', 'data/bookmark_manifest.js', 'js/events.js', 'js/i18n.js',
  'js/model.js', 'js/economy.js'
]);
const { test, expect } = require('../support/fixture');
const { prepareGameContent } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');

test.describe.configure({ mode:'parallel' });

const RAIDS = [
  'late_raid_saxon_ships', 'late_raid_irish_boats', 'late_raid_vandal_sails',
  'late_raid_danube_riders', 'late_raid_slav_bands', 'late_raid_lombard_spears',
  'late_raid_moorish_riders', 'late_raid_desert_riders', 'late_raid_eastern_riders'
];

/* The raiders each late start can meet in its own opening year, and whether
   the plague years have begun. */
const STARTS = [
  { bookmark:'451', code:'PACK-451-farmer_451-ravenna-m-Reader', plague:false,
    raids:['late_raid_saxon_ships', 'late_raid_irish_boats', 'late_raid_vandal_sails',
      'late_raid_danube_riders', 'late_raid_desert_riders', 'late_raid_eastern_riders'] },
  { bookmark:'476', code:'PACK-476-farmer_476-ravenna-m-Reader', plague:false,
    raids:['late_raid_saxon_ships', 'late_raid_irish_boats', 'late_raid_vandal_sails',
      'late_raid_danube_riders', 'late_raid_desert_riders', 'late_raid_eastern_riders'] },
  { bookmark:'493', code:'PACK-493-farmer_493-ravenna-m-Reader', plague:false,
    raids:['late_raid_saxon_ships', 'late_raid_irish_boats', 'late_raid_danube_riders',
      'late_raid_moorish_riders', 'late_raid_desert_riders', 'late_raid_eastern_riders'] },
  { bookmark:'568', code:'PACK-568-farmer_568-bologna-m-Reader', plague:true,
    raids:['late_raid_slav_bands', 'late_raid_lombard_spears', 'late_raid_moorish_riders',
      'late_raid_desert_riders', 'late_raid_eastern_riders'] },
  { bookmark:'634', code:'PACK-634-farmer_634-baghdad-m-Reader', plague:true,
    raids:['late_raid_slav_bands', 'late_raid_lombard_spears'] }
];

for (const start of STARTS) {
  test(start.bookmark + ' meets its own raiders in counties on its map', async function ({ page }, info) {
    await startHistoricalGame(page, info, { bookmark:start.bookmark, code:start.code });
    const result = await page.evaluate(function (ids) {
      const original = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const missing = [], reachable = [], crowded = [], perCounty = {};
      ids.forEach(function (id) {
        const ev = FB.eventById(id);
        const state = JSON.parse(original);
        let found = false;
        ev.trigger.countyIds.forEach(function (county) {
          if (!FB.world.byId[county]) { missing.push(id + ':' + county); return; }
          state.player.provinceId = county;
          if (FB.eventPeriodEnabled(state, ev) && FB.checkTrigger(state, ev.trigger, {})) {
            found = true;
            perCounty[county] = (perCounty[county] || 0) + 1;
          }
        });
        if (found) reachable.push(id);
      });
      Object.keys(perCounty).forEach(function (county) {
        if (perCounty[county] > 1) crowded.push(county);
      });
      const state = JSON.parse(original);
      const plague = FB.eventById('late_pestilence_arrives');
      return {
        missing:missing, reachable:reachable, crowded:crowded,
        plague:FB.eventPeriodEnabled(state, plague) && FB.checkTrigger(state, plague.trigger, {}),
        later:FB.eventPeriodEnabled(state, FB.eventById('later_pestilence_arrives')),
        pure:original === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    }, RAIDS);
    expect(result.missing).toEqual([]);
    expect(result.reachable).toEqual(start.raids);
    expect(result.crowded).toEqual([]);
    expect(result.plague).toBe(start.plague);
    expect(result.later).toBe(false);
    expect(result.pure).toBe(true);
  });
}

test('every late raid has an eligible and an ineligible case and resolves its choices', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', code:'PACK-476-farmer_476-ravenna-m-Reader' });
  const result = await page.evaluate(function (ids) {
    const original = JSON.stringify(FB.state);
    function staged(ev, county, year) {
      const state = JSON.parse(original);
      state.player.provinceId = county;
      state.date.year = year;
      return state;
    }
    function allowed(state, ev) {
      return FB.eventPeriodEnabled(state, ev) && FB.checkTrigger(state, ev.trigger, {});
    }
    const rows = ids.map(function (id) {
      const ev = FB.eventById(id), trigger = ev.trigger;
      const county = trigger.countyIds.filter(function (pid) {
        return FB.world.byId[pid] && (!trigger.coastal || FB.world.byId[pid].coastal);
      })[0];
      const lordly = staged(ev, county, trigger.yearMin);
      lordly.player.tier = 3;
      return {
        id:id,
        pack:ev.pack,
        first:allowed(staged(ev, county, trigger.yearMin), ev),
        last:allowed(staged(ev, county, trigger.yearMax), ev),
        early:allowed(staged(ev, county, trigger.yearMin - 1), ev),
        late:allowed(staged(ev, county, trigger.yearMax + 1), ev),
        elsewhere:allowed(staged(ev, 'london', trigger.yearMin), ev),
        lordly:allowed(lordly, ev),
        options:ev.options.length
      };
    });
    const effects = ids.map(function (id) { return FB.eventById(id).options[0].effects; });
    const separate = effects.every(function (fx, i) { return effects.indexOf(fx) === i; });

    const s = FB.state, ev = FB.eventById('late_raid_vandal_sails');
    s.player.provinceId = 'roma';
    s.player.gold = 40;
    const me = s.chars[s.player.charId];
    const ctx = FB.eventContextFor(s, ev, {});
    const born = me.born;
    me.born = s.date.year - 10;
    const child = ev.options.map(function (option) {
      return FB.eventOptionStatus(s, ev, option, ctx).visible;
    });
    me.born = born;
    const text = [0, 1, 2].map(function (i) { return FB.eventText(s, me.id, ev, 'options.' + i + '.label', ctx); });
    const resolved = FB.resolveEventOption(s, ev, ev.options[0], ctx, { automated:true });
    return { rows:rows, separate:separate, child:child, text:text, resolved:!!resolved, gold:s.player.gold };
  }, RAIDS);
  expect(result.rows).toEqual(RAIDS.map(function (id) {
    return { id:id, pack:'late_life', first:true, last:true, early:false, late:false,
      elsewhere:false, lordly:false, options:3 };
  }));
  expect(result.separate).toBe(true);
  expect(result.child).toEqual([true, false, true]);
  for (const label of result.text) expect(label).not.toContain('{');
  expect(result.resolved).toBe(true);
  expect(result.gold).toBe(35);
});

for (const row of [
  { id:'late_pestilence_arrives', other:'later_pestilence_arrives', pack:'late_life',
    journey:{ bookmark:'568', code:'PACK-568-farmer_568-bologna-m-Reader' } },
  { id:'later_pestilence_arrives', other:'late_pestilence_arrives', pack:'later_life',
    journey:{ bookmark:'711', code:'HOUSEHOLD-711-farmer-london-m-Review' } }
]) {
  test(row.id + ' brings the plague that the existing events carry on and end', async function ({ page }, info) {
    await startHistoricalGame(page, info, row.journey);
    const result = await page.evaluate(function (row) {
      const s = FB.state, ev = FB.eventById(row.id), original = JSON.stringify(s);
      function allowed(state, id) {
        const event = FB.eventById(id);
        return FB.eventPeriodEnabled(state, event) && FB.checkTrigger(state, event.trigger, {});
      }
      function staged(change) {
        const state = JSON.parse(original);
        change(state);
        return state;
      }
      const eligibility = {
        opening:allowed(JSON.parse(original), row.id),
        before:allowed(staged(function (state) { state.date.year = 540; }), row.id),
        last:allowed(staged(function (state) { state.date.year = 750; }), row.id),
        after:allowed(staged(function (state) { state.date.year = 751; }), row.id),
        already:allowed(staged(function (state) { state.player.flags.plague_here = 1; }), row.id),
        sibling:FB.eventPeriodEnabled(s, FB.eventById(row.other)),
        medieval:allowed(JSON.parse(original), 'pestilence_arrives'),
        rages:allowed(JSON.parse(original), 'pestilence_rages')
      };
      const otherStart = FB.eventPeriodEnabled(
        staged(function (state) { state.start.id = '800'; }), ev);

      s.player.gold = 30;
      const me = s.chars[s.player.charId];
      me.born = s.date.year - 30;
      me.health = 7;
      const ctx = FB.eventContextFor(s, ev, {});
      const ready = ev.options.map(function (option) {
        return FB.eventOptionStatus(s, ev, option, ctx).ready;
      });
      const tend = JSON.parse(JSON.stringify(s));
      const piety = s.player.piety;
      const resolved = FB.resolveEventOption(s, ev, ev.options[1], ctx, { automated:true });
      const stocked = { resolved:!!resolved, gold:s.player.gold, health:me.health,
        plague:!!s.player.flags.plague_here, piety:s.player.piety - piety };
      const follows = { rages:allowed(s, 'pestilence_rages'), ends:allowed(s, 'pestilence_ends'),
        again:allowed(s, row.id) };
      const tended = FB.resolveEventOption(tend, ev, ev.options[2], ctx, { automated:true });
      const nursed = { resolved:!!tended, plague:!!tend.player.flags.plague_here,
        ill:!!tend.player.flags.ill };
      return { pack:ev.pack, eligibility:eligibility, otherStart:otherStart, ready:ready,
        stocked:stocked, follows:follows, nursed:nursed };
    }, row);
    expect(result.pack).toBe(row.pack);
    expect(result.eligibility).toEqual({ opening:true, before:false, last:true, after:false,
      already:false, sibling:false, medieval:false, rages:false });
    expect(result.otherStart).toBe(row.pack === 'late_life');
    expect(result.ready).toEqual([true, true, true]);
    expect(result.stocked).toEqual({ resolved:true, gold:24, health:8, plague:true, piety:0 });
    expect(result.follows).toEqual({ rages:true, ends:true, again:false });
    expect(result.nursed.resolved).toBe(true);
    expect(result.nursed.plague).toBe(true);
  });
}

test('the pestilence from 870 keeps its wording and names no bells to the added faiths', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'711', code:'HOUSEHOLD-711-farmer-london-m-Review' });
  await prepareGameContent(page);
  const result = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], religion = me.religion;
    const ev = FB.eventById('pestilence_arrives');
    const out = {};
    ['catholic', 'sunni', 'norse_pagan', 'jewish', 'zoroastrian', 'buddhist_476', 'buddhist_711',
      'brahmanical_476', 'hindu_711', 'jain'].forEach(function (id) {
      me.religion = id;
      out[id] = FB.eventText(s, me.id, ev, 'text', { province:'Testshire' });
    });
    me.religion = religion;
    return { text:out, yearMin:ev.trigger.yearMin };
  });
  function wording(sound) {
    return 'It came with the traders, they say. First the fever, then the marks, then the ' +
      sound + '. The pestilence has reached ';
  }
  expect(result.yearMin).toBe(870);
  expect(result.text.catholic).toContain(wording('bells'));
  expect(result.text.sunni).toContain(wording('wailing'));
  expect(result.text.norse_pagan).toContain(wording('pyres'));
  expect(result.text.jewish).toContain(wording('wailing'));
  expect(result.text.zoroastrian).toContain(wording('wailing'));
  for (const id of ['buddhist_476', 'buddhist_711', 'brahmanical_476', 'hindu_711', 'jain']) {
    expect(result.text[id], id).toContain(wording('pyres'));
  }
});
