'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/counties.js', 'js/items.js', 'js/world.js', 'js/armies.js',
  'js/events.js', 'js/mods.js'
]);

const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function placed(name, rarity, county, scope, extra) {
  return Object.assign({
    name:name, icon:'🧥', rarity:rarity, value:40, unique:false, slot:'body',
    fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
    desc:'A cloak of waxed wool.',
    madeIn:[{ applicability:Object.assign({ countyIds:[county] }, scope) }]
  }, extra);
}

/* The campaign starts in London in 867. Two goods differ only in place; the
   famed ones are past, not yet made, or past but from far away. */
const FINDS = {
  name:'Placed finds',
  items:{
    e2e_london_cloak:placed('London Cloak', 'common', 'london'),
    e2e_roman_cloak:placed('Roman Cloak', 'common', 'roma'),
    e2e_old_cloak:placed('Old Cloak', 'famed', 'london', null, { yearMax:600 }),
    e2e_old_way_cloak:placed('Old Weave Cloak', 'famed', 'london', { yearMax:600 }),
    e2e_future_cloak:placed('Later Cloak', 'famed', 'london', null, { yearMin:1200 }),
    e2e_future_way_cloak:placed('Later Weave Cloak', 'famed', 'london', { yearMin:1200 }),
    e2e_old_roman_cloak:placed('Old Roman Cloak', 'famed', 'roma', null, { yearMax:600 })
  }
};

/* run(ids, act) leaves only those items in the catalogue while act grants, and
   returns the distinct definitions that reached the armory. */
async function prepare(page, testInfo) {
  await openGameWithMods(page, testInfo, FINDS);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    window.SOURCES = {
      run:function (ids, act) {
        const s = FB.state, all = FBDATA.items, few = {}, seen = {};
        ids.forEach(function (id) { few[id] = all[id]; });
        FB.ensureItems(s);
        FBDATA.items = few;
        try {
          for (let i = 0; i < 24; i++) {
            const before = s.player.items.slice();
            act(s);
            s.player.items.forEach(function (ref) {
              if (before.indexOf(ref) < 0) seen[FB.resolveItem(s, ref).defId] = true;
            });
          }
        } finally { FBDATA.items = all; }
        return Object.keys(seen).sort();
      }
    };
  });
}

test('battle spoils come from the county where the battle was won', async function ({ page }, testInfo) {
  await prepare(page, testInfo);
  const result = await page.evaluate(function () {
    const goods = ['e2e_london_cloak', 'e2e_roman_cloak'];
    const chance = FB.chance, outcome = FB.warOutcome;
    function won(pid) {
      return window.SOURCES.run(goods, function (s) {
        s.player.war = { enemy:s.owner.york, wins:0, losses:0 };
        FB.fns.war_win(s, { battleRecord:{ turn:s.turn, outcome:'win', mode:'field', pid:pid } });
      });
    }
    FB.chance = function () { return true; };
    FB.warOutcome = function () {};
    try {
      return { home:FB.state.player.provinceId, away:won('roma'), near:won('london') };
    } finally {
      FB.chance = chance;
      FB.warOutcome = outcome;
      FB.state.player.war = null;
    }
  });
  expect(result).toEqual({ home:'london', away:['e2e_roman_cloak'], near:['e2e_london_cloak'] });
});

test('spoils follow the battle just won, not an earlier one', async function ({ page }, testInfo) {
  await prepare(page, testInfo);
  const result = await page.evaluate(function () {
    function spoils(war) {
      return window.SOURCES.run(['e2e_london_cloak', 'e2e_roman_cloak'], function (s) {
        s.player.war = war;
        FB.lootItem(s, null, 'spoils');
      });
    }
    const won = { turn:0, outcome:'win', pid:'roma' }, lost = { turn:1, outcome:'loss', pid:'roma' };
    // The campaign registry keeps a war only when it names an enemy.
    function war(battles) { return { enemy:FB.state.owner.york, battles:battles }; }
    try {
      return { peace:spoils(null), won:spoils(war([won])), lost:spoils(war([won, lost])) };
    } finally { FB.state.player.war = null; }
  });
  expect(result).toEqual({
    peace:['e2e_london_cloak'], won:['e2e_roman_cloak'], lost:['e2e_london_cloak']
  });
});

test('plunder comes from the sacked county, the war host’s county or where the player is',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const goods = ['e2e_london_cloak', 'e2e_roman_cloak'];
      function plunder(ctx) {
        return window.SOURCES.run(goods, function (s) { FB.fns.loot_item(s, ctx); });
      }
      const out = { named:plunder({ pid:'roma' }), here:plunder({}) };
      const host = FB.warPlayerHost;
      FB.warPlayerHost = function () { return { at:'roma' }; };
      try { out.host = plunder({}); } finally { FB.warPlayerHost = host; }
      out.raid = window.SOURCES.run(goods, function (s) { FB.lootItem(s, null, 'raid', 'roma'); });
      return out;
    });
    expect(result).toEqual({
      named:['e2e_roman_cloak'], here:['e2e_london_cloak'],
      host:['e2e_roman_cloak'], raid:['e2e_roman_cloak']
    });
  });

test('buried and chest finds may be old but are never from the future or another place',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const famed = ['e2e_old_cloak', 'e2e_old_way_cloak', 'e2e_future_cloak',
        'e2e_future_way_cloak', 'e2e_old_roman_cloak'];
      const state = JSON.stringify(FB.state), rng = FB.getRngState();
      const ready = famed.map(function (id) {
        return [FB.itemAvailability(FB.state, id, 'london').ready,
          FB.itemAvailability(FB.state, id, 'london', 0, true).ready];
      });
      const pure = state === JSON.stringify(FB.state) && rng === FB.getRngState();
      return {
        year:FB.state.date.year, ready:ready, pure:pure,
        earth:window.SOURCES.run(famed, function (s) { FB.fns.find_artifact(s); }),
        chest:window.SOURCES.run(famed, function (s) { FB.fns.plot_loot(s); }),
        spoils:window.SOURCES.run(famed, function (s) { FB.lootItem(s, null, 'spoils'); })
      };
    });
    expect(result).toEqual({
      year:867,
      ready:[[false, true], [false, true], [false, false], [false, false], [false, false]],
      pure:true,
      earth:['e2e_old_cloak', 'e2e_old_way_cloak'],
      chest:['e2e_old_cloak', 'e2e_old_way_cloak'],
      spoils:[]
    });
  });
