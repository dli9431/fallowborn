'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/items.js',
  'js/economy.js',
  'js/events.js',
  'js/population.js',
  'js/save.js',
  'data/map_data.js',
  'data/items_early_medieval.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Item origins: every new exact instance records origin {culture, year} from
   its creating context (shop or peddler county, the county a traded good
   comes from, the loot county, the maker, an explicit record, or the item's
   homeland, then the county the household is in). Recording draws no RNG.
   Resolution and snapshots carry a copy. Saves keep it through load and a new
   holder, and a save without origins loads and re-saves without any. */

async function loadSave(page, text) {
  await page.evaluate(function (source) {
    window.__originLoaded = false;
    FB.game.lastLoadError = null;
    const accepted = FB.game.loadData(JSON.parse(source), function () {
      FB.game.setPaused(true);
      window.__originLoaded = true;
    });
    if (accepted === false) throw new Error('The origin test save was rejected.');
  }, text);
  await page.waitForFunction(function () {
    if (FB.game.lastLoadError) throw FB.game.lastLoadError;
    return window.__originLoaded;
  });
}

/* Shared in-page helpers, installed once per page. */
async function installHelpers(page) {
  await page.evaluate(function () {
    window.__origin = {
      foreignCounty:function (s, avoid) {
        const ids = Object.keys(FB.world.byId).sort();
        for (let i = 0; i < ids.length; i++) {
          const culture = FB.countyCulture(s, ids[i]);
          if (culture && avoid.indexOf(culture) < 0 && FB.cultureExists(culture, s)) {
            return ids[i];
          }
        }
        return null;
      },
      /* Every Chronicle $item snapshot and frozen loadout entry in a state. */
      itemSnapshots:function (root) {
        const out = [];
        const seen = new Set();
        (function walk(value) {
          if (!value || typeof value !== 'object' || seen.has(value)) return;
          seen.add(value);
          if (value.$item && typeof value.$item === 'object') out.push(value.$item);
          else if (typeof value.defId === 'string' && value.visualSeed !== undefined &&
              typeof value.ref === 'string') out.push(value);
          const keys = Object.keys(value);
          for (let i = 0; i < keys.length; i++) {
            if (keys[i] !== 'itemInstances') walk(value[keys[i]]);
          }
        })(root);
        return out;
      },
      stripOrigins:function (state) {
        for (const ref in state.itemInstances || {}) delete state.itemInstances[ref].origin;
        window.__origin.itemSnapshots(state).forEach(function (snap) { delete snap.origin; });
      },
      wellFormed:function (origin) {
        return !!origin && typeof origin.culture === 'string' && origin.culture.length > 0 &&
          Number.isInteger(origin.year) && Object.keys(origin).sort().join() === 'culture,year';
      }
    };
  });
}

test('every creation path records where and when the item was made, without an RNG draw',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await installHelpers(page);

    const result = await page.evaluate(function () {
      const H = window.__origin;
      const s = FB.state;
      FB.ensureItems(s);
      const year = s.date.year;
      const me = s.chars[s.player.charId];
      const home = s.player.provinceId;
      const homeCulture = FB.countyCulture(s, home);
      const foreign = H.foreignCounty(s, [homeCulture, me.culture]);
      const foreignCulture = FB.countyCulture(s, foreign);
      const out = { year:year, homeCulture:homeCulture, foreignCulture:foreignCulture,
        meCulture:me.culture, foreign:foreign };
      const before = Object.keys(s.itemInstances);
      function originOf(ref) { return ref && s.itemInstances[ref] ? s.itemInstances[ref].origin : null; }

      const plain = FBDATA.items.padded_jack;
      out.plainHasNoHomeland = plain.unique === false && !plain.cultures && !plain.madeIn &&
        !plain.treasure;

      /* Explicit contexts with a fixed quality and picture draw nothing. */
      const otherId = Object.keys(s.chars).sort().filter(function (id) {
        const c = s.chars[id];
        return !c.dead && typeof c.culture === 'string' && c.culture !== me.culture &&
          c.culture !== homeCulture && FB.cultureExists(c.culture, s);
      })[0];
      out.otherCulture = otherId ? s.chars[otherId].culture : null;
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const fixed = function (origin, seed) {
        return FB.createItemInstance(s, 'padded_jack',
          { quality:'plain', visualSeed:seed, origin:origin });
      };
      out.byCounty = originOf(fixed({ pid:foreign }, 1));
      out.byPerson = originOf(fixed({ charId:otherId }, 2));
      out.byRecord = originOf(fixed({ culture:foreignCulture, year:700 }, 3));
      out.unknownRecord = originOf(fixed({ culture:'not_a_culture', year:700 }, 4));
      out.unknownCounty = originOf(fixed({ pid:'not_a_county' }, 5));
      out.noContext = originOf(fixed(undefined, 6));
      out.noRngDraw = FB.getRngState() === rng && FB.getUidCounter() === uid;

      /* The homeland: the item's own cultures, else its madeIn scopes. */
      const ordinary = Object.keys(FBDATA.items).sort().filter(function (id) {
        return FBDATA.items[id].unique === false;
      });
      const firstKnown = function (list) {
        return (Array.isArray(list) ? list : []).filter(function (id) {
          return FB.cultureExists(id, s);
        })[0];
      };
      const ownHomeland = ordinary.filter(function (id) {
        const culture = firstKnown(FBDATA.items[id].cultures);
        return culture && culture !== homeCulture;
      })[0];
      out.ownHomelandExpected = ownHomeland ? firstKnown(FBDATA.items[ownHomeland].cultures) : null;
      out.ownHomeland = originOf(FB.createItemInstance(s, ownHomeland, { quality:'plain', visualSeed:7 }));
      const madeInHomeland = ordinary.filter(function (id) {
        const def = FBDATA.items[id];
        const first = Array.isArray(def.madeIn) && def.madeIn[0] && def.madeIn[0].applicability;
        return !def.cultures && first && firstKnown(first.cultures) &&
          firstKnown(first.cultures) !== homeCulture;
      })[0];
      out.madeInExpected = madeInHomeland
        ? firstKnown(FBDATA.items[madeInHomeland].madeIn[0].applicability.cultures) : null;
      out.madeIn = originOf(FB.createItemInstance(s, madeInHomeland, { quality:'plain', visualSeed:8 }));

      /* A market good is credited to the county that makes it. */
      const market = FB.itemMarket(s, home, 'city', ordinary);
      const local = ordinary.filter(function (id) { return market[id] === null; })[0];
      const traded = ordinary.filter(function (id) { return market[id] && market[id].from; })[0];
      out.marketLocal = originOf(FB.createItemInstance(s, local,
        { quality:'well', visualSeed:9, origin:{ pid:home, kind:'city' } }));
      out.marketTraded = traded ? originOf(FB.createItemInstance(s, traded,
        { quality:'well', visualSeed:10, origin:{ pid:home, kind:'city' } })) : null;
      out.marketTradedExpected = traded ? FB.countyCulture(s, market[traded].from) : null;

      /* Stall stock: the stall's county, or the county trade brings it from. */
      const stock = FB.shopStock(s, home, 'town');
      out.stock = stock.offers.filter(function (offer) {
        return s.itemInstances[offer.ref];
      }).map(function (offer) {
        return { origin:originOf(offer.ref),
          expected:FB.countyCulture(s, offer.from || home) };
      });

      /* Peddler gear, loot from a foreign county, an authored work, an event gift. */
      FB.offerItem(s, true);
      out.peddler = originOf(s.player.itemOffer && s.player.itemOffer.ref);
      let loot = null;
      for (let i = 0; i < 40 && !loot; i++) {
        const ref = FB.lootItem(s, null, 'plunder', foreign);
        if (ref && s.itemInstances[ref]) loot = ref;
      }
      out.loot = originOf(loot);
      const beforeWork = Object.keys(s.itemInstances);
      out.authored = FB.fns.lifepath_author_work(s);
      out.work = Object.keys(s.itemInstances).filter(function (ref) {
        return beforeWork.indexOf(ref) < 0;
      }).map(originOf);
      const beforeGift = Object.keys(s.itemInstances);
      FB.applyEffects(s, { giveItem:'padded_jack' }, {});
      out.gift = Object.keys(s.itemInstances).filter(function (ref) {
        return beforeGift.indexOf(ref) < 0;
      }).map(originOf);

      /* Every instance made here has a well-formed origin of this year,
         apart from the explicit record. */
      const created = Object.keys(s.itemInstances).filter(function (ref) {
        return before.indexOf(ref) < 0;
      });
      out.createdCount = created.length;
      out.allRecorded = created.every(function (ref) {
        const origin = originOf(ref);
        return H.wellFormed(origin) && (origin.year === year || origin.year === 700);
      });

      /* Resolution and snapshots carry a copy; frozen loadouts keep it. */
      const ref = loot;
      const resolved = FB.resolveItem(s, ref);
      const snap = FB.itemSnapshot(s, ref);
      const param = FB.itemParam(s, ref, true);
      const fromSnap = FB.resolveItemSnapshot(snap);
      out.resolved = resolved.origin;
      out.snapshot = snap.origin;
      out.param = param.$item.origin;
      out.fromSnapshot = fromSnap.origin;
      out.copies = resolved.origin !== s.itemInstances[ref].origin &&
        snap.origin !== s.itemInstances[ref].origin && fromSnap.origin !== snap.origin;
      const bare = { ref:snap.ref, defId:snap.defId, visualSeed:snap.visualSeed };
      out.bareHasNoOrigin = !('origin' in FB.resolveItemSnapshot(bare));
      const cid = s.player.charId;
      const kept = s.player.loadouts[cid];
      s.player.loadouts[cid] = { body:ref };
      out.frozen = FB.snapshotLoadout(s, cid).body.origin;
      if (kept) s.player.loadouts[cid] = kept;
      else delete s.player.loadouts[cid];
      return JSON.parse(JSON.stringify(out));
    });

    const at = function (culture, year) { return { culture:culture, year:year === undefined ? result.year : year }; };
    expect(result.foreign, 'a county of another culture').toBeTruthy();
    expect(result.otherCulture, 'a person of another culture').toBeTruthy();
    expect(result.plainHasNoHomeland).toBe(true);
    expect(result.noRngDraw).toBe(true);
    expect(result.byCounty).toEqual(at(result.foreignCulture));
    expect(result.byPerson).toEqual(at(result.otherCulture));
    expect(result.byRecord).toEqual(at(result.foreignCulture, 700));
    expect(result.unknownRecord).toEqual(at(result.homeCulture));
    expect(result.unknownCounty).toEqual(at(result.homeCulture));
    expect(result.noContext).toEqual(at(result.homeCulture));
    expect(result.ownHomelandExpected).toBeTruthy();
    expect(result.ownHomeland).toEqual(at(result.ownHomelandExpected));
    expect(result.madeInExpected).toBeTruthy();
    expect(result.madeIn).toEqual(at(result.madeInExpected));
    expect(result.marketLocal).toEqual(at(result.homeCulture));
    if (result.marketTradedExpected) {
      expect(result.marketTraded).toEqual(at(result.marketTradedExpected));
    }
    expect(result.stock.length).toBeGreaterThan(0);
    for (const offer of result.stock) expect(offer.origin).toEqual(at(offer.expected));
    expect(result.peddler).toEqual(at(result.homeCulture));
    expect(result.loot).toEqual(at(result.foreignCulture));
    expect(result.authored).toBe(true);
    expect(result.work).toEqual([at(result.meCulture)]);
    expect(result.gift).toEqual([at(result.homeCulture)]);
    expect(result.createdCount).toBeGreaterThan(10);
    expect(result.allRecorded).toBe(true);
    expect(result.resolved).toEqual(at(result.foreignCulture));
    expect(result.snapshot).toEqual(at(result.foreignCulture));
    expect(result.param).toEqual(at(result.foreignCulture));
    expect(result.fromSnapshot).toEqual(at(result.foreignCulture));
    expect(result.frozen).toEqual(at(result.foreignCulture));
    expect(result.copies).toBe(true);
    expect(result.bareHasNoOrigin).toBe(true);
  });

test('a looted item keeps its origin across save and load in a new holder’s hands',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await installHelpers(page);

    const staged = await page.evaluate(function () {
      const H = window.__origin;
      const s = FB.state;
      FB.ensureItems(s);
      const me = s.chars[s.player.charId];
      const foreign = H.foreignCounty(s, [FB.countyCulture(s, s.player.provinceId), me.culture]);
      let ref = null;
      for (let i = 0; i < 40 && !ref; i++) {
        const got = FB.lootItem(s, null, 'plunder', foreign);
        if (got && s.itemInstances[got]) ref = got;
      }
      const origin = JSON.parse(JSON.stringify(s.itemInstances[ref].origin));
      const holder = FB.householdMembers(s).filter(function (c) {
        return c.id !== me.id && !c.dead && c.culture !== origin.culture;
      }).map(function (c) { return c.id; })[0] || Object.keys(s.chars).sort().filter(function (id) {
        const c = s.chars[id];
        return id !== me.id && !c.dead && c.culture !== origin.culture;
      })[0];
      const moved = FB.transferItem(s, ref, holder, { force:true });
      const text = FB.save.serialize();
      const saved = JSON.parse(text).state;
      return {
        text:text, ref:ref, holder:holder, origin:origin, moved:moved,
        foreignCulture:FB.countyCulture(s, foreign),
        holderCulture:s.chars[holder].culture,
        savedOrigin:saved.itemInstances[ref].origin,
        savedSnapshots:H.itemSnapshots(saved).filter(function (snap) { return snap.ref === ref; })
          .map(function (snap) { return snap.origin || null; })
      };
    });
    expect(staged.ref, 'an exact looted instance').toBeTruthy();
    expect(staged.moved).toBe(true);
    expect(staged.origin).toEqual({ culture:staged.foreignCulture, year:staged.origin.year });
    expect(staged.holderCulture).not.toBe(staged.origin.culture);
    expect(staged.savedOrigin).toEqual(staged.origin);
    expect(staged.savedSnapshots.length).toBeGreaterThan(0);
    for (const origin of staged.savedSnapshots) expect(origin).toEqual(staged.origin);

    await loadSave(page, staged.text);
    const loaded = await page.evaluate(function (staged) {
      const H = window.__origin;
      const s = FB.state;
      const ref = staged.ref;
      const resaved = JSON.parse(FB.save.serialize()).state;
      return {
        instance:s.itemInstances[ref].origin,
        owner:FB.itemOwner(s, ref),
        resolved:FB.resolveItem(s, ref).origin,
        snapshot:FB.itemSnapshot(s, ref).origin,
        messages:H.itemSnapshots(resaved).filter(function (snap) { return snap.ref === ref; })
          .map(function (snap) { return snap.origin || null; }),
        instances:resaved.itemInstances
      };
    }, { ref:staged.ref });
    expect(loaded.owner).toEqual({ kind:'character', id:staged.holder });
    expect(loaded.instance).toEqual(staged.origin);
    expect(loaded.resolved).toEqual(staged.origin);
    expect(loaded.snapshot).toEqual(staged.origin);
    expect(loaded.messages.length).toBeGreaterThan(0);
    for (const origin of loaded.messages) expect(origin).toEqual(staged.origin);
    expect(loaded.instances).toEqual(JSON.parse(staged.text).state.itemInstances);
  });

test('a save without item origins loads and re-saves without them',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await installHelpers(page);

    const staged = await page.evaluate(function () {
      const H = window.__origin;
      const s = FB.state;
      FB.ensureItems(s);
      const pid = s.player.provinceId;
      FB.shopStock(s, pid, 'town');
      const gear = FB.issueItem(s, 'padded_jack');
      for (let i = 0; i < 3; i++) FB.lootItem(s, null, 'plunder');
      const data = JSON.parse(FB.save.serialize());
      const recorded = Object.keys(data.state.itemInstances).filter(function (ref) {
        return data.state.itemInstances[ref].origin;
      }).length;
      H.stripOrigins(data.state);
      /* A malformed saved value is kept as it is and ignored. */
      data.state.itemInstances[gear].origin = { culture:7 };
      const refs = Object.keys(data.state.itemInstances);
      return {
        text:JSON.stringify(data), refs:refs, gear:gear, recorded:recorded,
        instances:data.state.itemInstances,
        items:data.state.player.items, loadouts:data.state.player.loadouts,
        snapshots:H.itemSnapshots(data.state).map(function (snap) {
          return JSON.stringify(snap);
        }).sort()
      };
    });
    expect(staged.recorded).toBeGreaterThan(1);
    expect(staged.snapshots.length).toBeGreaterThan(0);

    await loadSave(page, staged.text);
    const loaded = await page.evaluate(function (staged) {
      const H = window.__origin;
      const s = FB.state;
      const resaved = JSON.parse(FB.save.serialize()).state;
      return {
        resolvedOrigins:staged.refs.filter(function (ref) {
          const item = FB.resolveItem(s, ref);
          return item && 'origin' in item;
        }),
        snapshotOrigins:staged.refs.filter(function (ref) {
          const snap = FB.itemSnapshot(s, ref);
          return snap && 'origin' in snap;
        }),
        instances:resaved.itemInstances,
        items:resaved.player.items,
        loadouts:resaved.player.loadouts,
        snapshots:H.itemSnapshots(resaved).map(function (snap) {
          return JSON.stringify(snap);
        }).sort()
      };
    }, { refs:staged.refs });
    expect(loaded.resolvedOrigins).toEqual([]);
    expect(loaded.snapshotOrigins).toEqual([]);
    expect(loaded.instances).toEqual(staged.instances);
    expect(loaded.instances[staged.gear].origin).toEqual({ culture:7 });
    expect(loaded.items).toEqual(staged.items);
    expect(loaded.loadouts).toEqual(staged.loadouts);
    expect(loaded.snapshots).toEqual(staged.snapshots);
  });
