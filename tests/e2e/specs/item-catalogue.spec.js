'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/map_data.js', 'data/items_late_antique.js',
  'data/items_early_medieval.js', 'data/items_high_medieval.js', 'data/markets.js',
  'data/eras.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'js/items.js', 'js/portrait.js',
  'data/items_west.js', 'data/items_east.js', 'data/items_south.js',
  'data/figure_kinds.js', 'js/portrait_item_art.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { gameRoot, scanSource } = require('../support/source-literals');

// Every case boots its own page, so the starting dates can share workers.
test.describe.configure({ mode:'parallel' });

const PERIODS = ['late_antique', 'early_medieval', 'high_medieval'];
const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
/* The regional item files (West, East and South, with their cloak, gloves,
   garment and armour rows) join the same catalogue. */
const REGIONS = ['west', 'east', 'south'];
const AUTHORED_SLOTS = ['head', 'neck', 'body', 'waist', 'feet', 'hand', 'ring'];
/* Every slot an item may be worn in: the everyday slots, then the cloak
   and gloves slots, which need no everyday gear in every county. */
const WORN_SLOTS = AUTHORED_SLOTS.concat(['cloak', 'gloves']);
const RARITIES = ['common', 'fine', 'famed', 'legendary'];
const EFFECTS = ['dip', 'mar', 'ste', 'int', 'lea', 'battle', 'health', 'piety', 'prestige', 'gold'];

function readSource(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* The kinds the item painter draws, read from its branches. */
function drawnArtKinds() {
  const source = readSource('js/portrait.js');
  const from = source.indexOf('function drawItemArt(');
  const to = source.indexOf('PORTRAIT V2 START', from);
  expect(from).toBeGreaterThan(-1);
  expect(to).toBeGreaterThan(from);
  const kinds = source.slice(from, to).match(/kind === '[A-Za-z_]+'/g) || [];
  return Array.from(new Set(kinds.map(function (match) { return match.split('\'')[1]; })));
}

/* Top-level keys of one literal item table. A repeated key disappears when the
   script runs, so uniqueness has to be read from the source text. */
function authoredIds(file, table) {
  const masked = scanSource(readSource(file)).maskedLines.join('\n');
  const head = new RegExp('FBDATA\\.' + table + '\\s*=\\s*\\{').exec(masked);
  expect(head, file + ' declares FBDATA.' + table).not.toBeNull();
  const ids = [];
  const tokens = /[{}[\]]|([A-Za-z0-9_$]+)\s*:/g;
  tokens.lastIndex = head.index + head[0].length;
  let depth = 1, match;
  while (depth && (match = tokens.exec(masked))) {
    if (match[1]) { if (depth === 1) ids.push(match[1]); }
    else if (match[0] === '{' || match[0] === '[') depth++;
    else depth--;
  }
  expect(depth, table + ' is a complete literal').toBe(0);
  return ids;
}

test('every item is well formed, uniquely identified and given a market basket',
  async function ({ page }, testInfo) {
    const artKinds = drawnArtKinds();
    const authored = authoredIds('data/map_data.js', 'items');
    PERIODS.forEach(function (period) {
      authored.push.apply(authored, authoredIds('data/items_' + period + '.js', 'items_' + period));
    });
    REGIONS.forEach(function (region) {
      authored.push.apply(authored, authoredIds('data/items_' + region + '.js', 'items_' + region));
    });
    expect(authored.filter(function (id, index) { return authored.indexOf(id) !== index; })).toEqual([]);

    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
      function words(value) { return typeof value === 'string' && value.trim().length > 0; }
      function display(value) {
        if (words(value)) return true;
        return !!value && typeof value === 'object' && words(value.default) &&
          Object.keys(value).every(function (branch) { return words(value[branch]); });
      }
      function effects(value, mayBeEmpty) {
        return !!value && typeof value === 'object' && (mayBeEmpty || Object.keys(value).length > 0) &&
          Object.keys(value).every(function (key) {
            return input.effects.indexOf(key) >= 0 && Number.isFinite(value[key]) && value[key] !== 0;
          });
      }
      /* An art kind the item painter draws, an item art kind a later file
         registers, or a declared figure kind of the item's slot (a cloak
         kind may also dress a layered body item). */
      function art(value, slot) {
        if (!value) return false;
        if (input.artKinds.indexOf(value.kind) >= 0) return true;
        if (FB.portraitShapes.get('itemArt', value.kind)) return true;
        const figure = FB.figureKinds.get(value.kind);
        return !!figure && (figure.slot === slot || figure.slot === 'cloak' && slot === 'body');
      }
      const faults = [];
      Object.keys(FBDATA.items).forEach(function (id) {
        const def = FBDATA.items[id];
        function need(ok, field) { if (!ok) faults.push(id + ': ' + field); }
        need(/^[a-z][a-z0-9_]*$/.test(id), 'id');
        need(input.slots.indexOf(def.slot) >= 0, 'slot');
        need(def.grip === undefined || def.grip === 1 || def.grip === 2 && def.slot === 'hand', 'grip');
        need(input.rarities.indexOf(def.rarity) >= 0, 'rarity');
        // The campaign era never changes after the start, so dates are years.
        need(def.eras === undefined, 'era limit in place of a date');
        need(art(def.art, def.slot), 'art kind');
        Object.keys(def.artEras || {}).forEach(function (era) {
          need(def.artEras[era].kind === undefined || art(def.artEras[era], def.slot), 'art kind in ' + era);
        });
        need(Number.isInteger(def.value) && def.value > 0, 'price');
        // A Plain piece may do nothing when its better qualities add an effect.
        need(effects(def.fx, def.unique === false && effects(def.qualityFx)), 'effects');
        need(def.unique !== false && def.qualityFx === undefined || effects(def.qualityFx), 'quality effects');
        need(display(def.name), 'name');
        need(display(def.desc), 'description');
        need(words(def.icon), 'icon');
        need(!!def.marketBasket && Object.keys(def.marketBasket).length > 0, 'market basket');
      });
      const periodFaults = [];
      input.periods.forEach(function (period) {
        const table = FBDATA['items_' + period];
        if (!table || typeof table !== 'object') { periodFaults.push(period + ': table'); return; }
        Object.keys(table).forEach(function (id) {
          if (!own(FBDATA.items, id) || JSON.stringify(FBDATA.items[id].name) !== JSON.stringify(table[id].name)) {
            periodFaults.push(period + ': ' + id + ' is not in the catalogue');
          }
          // New text uses no em dash and only the typographic apostrophe.
          if (/[—']/.test(JSON.stringify([table[id].name, table[id].desc]))) {
            periodFaults.push(period + ': ' + id + ' punctuation');
          }
        });
      });
      return {
        ids:Object.keys(FBDATA.items),
        faults:faults,
        periodFaults:periodFaults,
        bookmarks:Object.keys(FBDATA.bookmarks),
        scripts:Array.from(document.scripts).map(function (script) { return script.getAttribute('src') || ''; })
      };
    }, { slots:WORN_SLOTS, rarities:RARITIES, effects:EFFECTS, artKinds:artKinds, periods:PERIODS });

    expect(result.faults).toEqual([]);
    expect(result.periodFaults).toEqual([]);
    expect(result.ids.slice().sort()).toEqual(authored.slice().sort());
    // The per-start cases below must cover every registered date.
    expect(result.bookmarks.slice().sort()).toEqual(STARTS.slice().sort());
    const order = ['data/eras.js'].concat(PERIODS.map(function (period) {
      return 'data/items_' + period + '.js';
    }), ['data/markets.js']).map(function (src) { return result.scripts.indexOf(src); });
    expect(order[0]).toBeGreaterThan(-1);
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
  });

test('a period file adds new ids and refuses to replace an existing one', async function ({ page }) {
  const merges = PERIODS.map(function (period) {
    const source = readSource('data/items_' + period + '.js');
    return { period:period, merge:source.slice(source.indexOf('(function ()')) };
  });
  await page.goto('about:blank');
  const results = await page.evaluate(function (rows) {
    return rows.map(function (row) {
      function run(additions) {
        window.FBDATA = { items:{ kept:{ value:1 } } };
        window.FBDATA['items_' + row.period] = additions;
        let error = '';
        try { new Function(row.merge)(); } catch (caught) { error = caught.message; }
        return { items:window.FBDATA.items, error:error };
      }
      return { added:run({ fresh:{ value:2 } }), refused:run({ kept:{ value:3 } }) };
    });
  }, merges);
  results.forEach(function (result) {
    expect(result.added).toEqual({ items:{ kept:{ value:1 }, fresh:{ value:2 } }, error:'' });
    expect(result.refused.items).toEqual({ kept:{ value:1 } });
    expect(result.refused.error).toContain('kept');
  });
});

STARTS.forEach(function (start) {
  test(start + ' keeps everyday gear for every slot in every county', async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      return new Promise(function (resolve, reject) {
        // Hidden review dates are opened for this isolated page only.
        FBDATA.bookmarks[input.start].hidden = false;
        FB.activateBookmark(input.start, null, function (error) {
          if (error) { reject(error); return; }
          try {
            FB.game.pending = { bookmarkId:input.start, seed:'ITEM-CATALOGUE-' + input.start };
            if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
            FB.game.setPaused(true);
            const state = FB.state;
            const everyday = Object.keys(FBDATA.items).filter(function (id) {
              const def = FBDATA.items[id];
              return def.rarity === 'common' && def.unique === false && !def.militaryMarket;
            });
            const stocked = everyday.filter(function (id) { return !FBDATA.items[id].eventOnly; });
            const uncovered = input.slots.filter(function (slot) {
              return !stocked.some(function (id) { return FBDATA.items[id].slot === slot; });
            });
            const counties = FB.world.provs.filter(function (province) { return !province.wasteland; });
            const opening = state.date.year;
            const missing = [];
            // The opening year, then a year long after every start.
            [opening, 1500].forEach(function (year) {
              state.date.year = year;
              counties.forEach(function (province) {
                everyday.forEach(function (id) {
                  if (missing.length < 10 && !FB.itemAvailability(state, id, province.id).ready) {
                    missing.push(id + ' in ' + province.id + ', ' + year);
                  }
                });
              });
            });
            state.date.year = opening;
            resolve({
              start:state.start.id,
              counties:counties.length,
              everyday:everyday.length,
              uncovered:uncovered,
              missing:missing
            });
          } catch (failure) { reject(failure); }
        });
      });
    }, { start:start, slots:AUTHORED_SLOTS });

    expect(result.start).toBe(start);
    expect(result.counties).toBeGreaterThan(0);
    expect(result.everyday).toBeGreaterThan(0);
    expect(result.uncovered).toEqual([]);
    expect(result.missing).toEqual([]);
  });
});
