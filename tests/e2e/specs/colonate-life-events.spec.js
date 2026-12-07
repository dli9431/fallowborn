'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/events_household_life.js', 'data/systems.js', 'data/eras.js', 'data/economy.js',
  'data/lexicons.js', 'data/starts.js', 'data/bookmark_manifest.js',
  'js/events.js', 'js/systems.js', 'js/climate.js', 'js/station.js', 'js/lexicon.js', 'js/model.js'
]);
const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');

test.describe.configure({ mode:'parallel' });

/* Each tenant event, the purse and calendar season (0 spring to 3 winter) that
   admit it, one boundary that refuses it, and one option without a roll. gold is
   the exact purse change. */
const EVENTS = [
  { id:'late_colonate_home_farm', purse:20, refused:{ age:15 }, option:0, gold:0, falls:'health' },
  { id:'late_colonate_heavy_measure', purse:20, season:2, refused:{ season:3 }, option:0, gold:-3 },
  { id:'late_colonate_tax_gatherer', purse:20, season:3, refused:{ season:1 }, option:0, gold:-3 },
  { id:'late_colonate_extra_demand', purse:20, refused:{ purse:3 }, option:0, gold:-10 },
  { id:'late_colonate_runaway', purse:20, refused:{ age:15 }, option:1, gold:-1 },
  { id:'late_colonate_empty_holding', purse:20, refused:{ age:15 }, option:0, gold:6, falls:'health' },
  { id:'late_colonate_seed_loan', purse:2, season:0, refused:{ purse:4 },
    option:0, gold:4, falls:'health' }
];

/* Runs in the page. Stages a copy of the live state for one event row. */
function installStage(page) {
  return page.evaluate(function () {
    const original = JSON.stringify(FB.state);
    window.colonateStage = function (row, change) {
      const wanted = Object.assign({ purse:row.purse, season:row.season, age:30 }, change || {});
      const state = JSON.parse(original);
      const me = state.chars[state.player.charId];
      state.player.gold = wanted.purse;
      me.born = state.date.year - wanted.age;
      me.health = 7;
      if (wanted.season !== undefined) state.date.season = wanted.season;
      return state;
    };
    window.colonateAllowed = function (state, ev) {
      return FB.eventPeriodEnabled(state, ev) && FB.systemContentEnabled(state, ev) &&
        FB.checkTrigger(state, ev.trigger, {});
    };
  });
}

test('every estate tenant event admits a bound household and refuses a freed one', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', code:'COLONATE-476-colonus_476-ravenna-m-Marcus' });
  await installStage(page);
  const result = await page.evaluate(function (rows) {
    return rows.map(function (row) {
      const ev = FB.eventById(row.id);
      const freed = window.colonateStage(row);
      freed.player.tier = 1;
      const state = window.colonateStage(row);
      const ctx = FB.eventContextFor(state, ev, {});
      const me = state.chars[state.player.charId];
      const fields = ['title', 'text'];
      ev.options.forEach(function (option, i) {
        fields.push('options.' + i + '.label', 'options.' + i + '.desc');
        ['success', 'failure'].forEach(function (branch) {
          if (option[branch]) fields.push('options.' + i + '.' + branch + '.text');
        });
      });
      return {
        id:row.id,
        pack:ev.pack,
        systems:ev.systems,
        eligible:window.colonateAllowed(window.colonateStage(row), ev),
        boundary:window.colonateAllowed(window.colonateStage(row, row.refused), ev),
        freed:window.colonateAllowed(freed, ev),
        bound:!!ctx,
        choices:ev.options.length >= 2,
        unfilled:fields.filter(function (field) {
          return FB.eventText(state, me.id, ev, field, ctx).indexOf('{') >= 0;
        })
      };
    });
  }, EVENTS);
  expect(result).toEqual(EVENTS.map(function (row) {
    return { id:row.id, pack:'late_life', systems:['colonate'], eligible:true, boundary:false,
      freed:false, bound:true, choices:true, unfilled:[] };
  }));
});

test('tenant choices keep the registered tenancy and leave release to its own routes', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', code:'COLONATE-476-colonus_476-ravenna-m-Marcus' });
  await installStage(page);
  const result = await page.evaluate(function (rows) {
    function tenancy(state) {
      const t = state.player.tenure;
      return [t.status, t.archetypeId, t.landownerId].join('|');
    }
    const rowsOut = rows.map(function (row) {
      const ev = FB.eventById(row.id);
      const state = window.colonateStage(row);
      const me = state.chars[state.player.charId];
      const ctx = FB.eventContextFor(state, ev, {});
      const owner = { kind:'character', id:state.player.tenure.landownerId };
      const before = {
        gold:state.player.gold, health:me.health,
        tenure:tenancy(state), standing:FB.standingOf(state, owner)
      };
      const resolved = FB.resolveEventOption(state, ev, ev.options[row.option], ctx, { automated:true });
      const effects = [];
      ev.options.forEach(function (option) {
        [option.effects, option.success && option.success.effects,
          option.failure && option.failure.effects].forEach(function (fx) {
          Object.keys(fx || {}).forEach(function (key) {
            if (effects.indexOf(key) < 0) effects.push(key);
          });
        });
      });
      return {
        id:row.id,
        resolved:!!resolved,
        gold:state.player.gold - before.gold,
        fell:row.falls ? me[row.falls] < before.health : true,
        bound:state.player.tier === 0 && tenancy(state) === before.tenure,
        standing:FB.standingOf(state, owner) === before.standing,
        unexpected:effects.filter(function (key) {
          return ['gold', 'health', 'prestige', 'piety', 'popularOpinion', 'skills',
            'standingCharacter'].indexOf(key) < 0;
        })
      };
    });

    const demand = FB.eventById('late_colonate_extra_demand');
    const short = window.colonateStage(rows[3], { purse:4 });
    const shortContext = FB.eventContextFor(short, demand, {});
    const ready = demand.options.map(function (option) {
      return FB.eventOptionStatus(short, demand, option, shortContext).ready;
    });

    const s = FB.state;
    s.player.gold = 10000;
    const queued = FB.eventById('late_colonate_home_farm');
    const queuedContext = FB.eventContextFor(s, queued, {});
    const held = FB.eventContextStillValid(s, queued, queuedContext);
    const released = !!FB.resolveSerfFreedom(s, { route:'purchase' });
    return { rows:rowsOut, ready:ready, held:held, released:released,
      stale:!FB.eventContextStillValid(s, queued, queuedContext) };
  }, EVENTS);
  expect(result.rows).toEqual(EVENTS.map(function (row) {
    return { id:row.id, resolved:true, gold:row.gold, fell:true, bound:true, standing:true, unexpected:[] };
  }));
  expect(result.ready).toEqual([false, true, true]);
  expect(result.held).toBe(true);
  expect(result.released).toBe(true);
  expect(result.stale).toBe(true);
});

for (const start of [
  { bookmark:'451', code:'PACK-451-farmer_451-ravenna-m-Reader' },
  { bookmark:'493', code:'PACK-493-farmer_493-ravenna-m-Reader' },
  { bookmark:'568', code:'PACK-568-farmer_568-bologna-m-Reader' }
]) {
  test(start.bookmark + ' brings the tenant events to a bound household', async function ({ page }, info) {
    await startHistoricalGame(page, info, start);
    await installStage(page);
    const result = await page.evaluate(function (rows) {
      return rows.map(function (row) {
        const ev = FB.eventById(row.id);
        const free = window.colonateStage(row);
        const bound = window.colonateStage(row);
        bound.player.tier = 0;
        return { id:row.id, free:window.colonateAllowed(free, ev),
          bound:window.colonateAllowed(bound, ev), context:!!FB.eventContextFor(bound, ev, {}) };
      });
    }, EVENTS);
    expect(result).toEqual(EVENTS.map(function (row) {
      return { id:row.id, free:false, bound:true, context:true };
    }));
  });
}
