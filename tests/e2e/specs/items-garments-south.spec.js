'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/items_south.js', 'data/item_art_south.js', 'data/map_data.js', 'data/markets.js',
  'data/counties.js', 'data/cultures.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'data/bookmark_634.js', 'data/figure_kinds.js', 'js/items.js', 'js/portrait.js',
  'js/portrait_item_art.js', 'js/portrait_body_kinds.js', 'js/portrait_armour.js',
  'js/portrait_cloaks.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The South garments this file adds, with the slot each is worn in and the
   declared figure kind its art names. Other tasks may add more South items. */
const PIECES = [
  ['yemeni_burd', 'cloak', 'pinnedCloak'],
  ['tailasan_shawl', 'cloak', 'cape'],
  ['abbasid_black_mantle', 'cloak', 'semicircularCloak'],
  ['coptic_hooded_mantle', 'cloak', 'hoodedCloak'],
  ['syriac_monastic_cowl', 'cloak', 'hoodedCloak'],
  ['nubian_court_cape', 'cloak', 'cape'],
  ['khwarazm_fur_mantle', 'cloak', 'furMantle'],
  ['persian_hawking_glove', 'gloves', 'hawkingGlove'],
  ['cordoban_leather_gloves', 'gloves', 'gloves'],
  ['abbasid_black_khila', 'body', 'robeOfHonour'],
  ['fatimid_white_robe', 'body', 'robeOfHonour'],
  ['qaba_coat', 'body', 'coat'],
  ['sasanian_riding_coat', 'body', 'ridingCoat'],
  ['seljuk_riding_coat', 'body', 'ridingCoat'],
  ['almeria_silk_robe', 'body', 'robe'],
  ['coptic_clavi_tunic', 'body', 'longTunic'],
  ['aksumite_gilt_linen_robe', 'body', 'longTunic'],
  ['almoravid_dark_burnous', 'body', 'burnous'],
  ['sufi_khirqa', 'body', 'robe'],
  ['sasanian_scale_corselet', 'body', 'scale'],
  ['dir_mail_shirt', 'body', 'mail'],
  ['jawshan_cuirass', 'body', 'lamellar'],
  ['kazaghand_padded_coat', 'body', 'paddedJack']
];
const IDS = PIECES.map(function (row) { return row[0]; });
const STARTS = ['451', '634', '867', '1066', '1241'];

/* [item, county people, faith, first year or null, last year or null, a
   people that does not make it]. The county is staged with that people and
   faith, so the rule is read apart from any one start's map. */
const MADE = [
  ['tailasan_shawl', 'arabic', 'sunni', 750, null, 'frankish'],
  ['abbasid_black_mantle', 'persian', 'sunni', 750, 1250, 'frankish'],
  ['coptic_hooded_mantle', 'coptic', 'miaphysite', null, null, 'frankish'],
  ['syriac_monastic_cowl', 'syriac', 'miaphysite', null, null, 'frankish'],
  ['nubian_court_cape', 'nubian', 'miaphysite', 750, 1250, 'frankish'],
  ['khwarazm_fur_mantle', 'chorasmian', 'sunni', 900, null, 'arabic'],
  ['persian_hawking_glove', 'arabic', 'sunni', 700, null, 'frankish'],
  ['cordoban_leather_gloves', 'andalusi', 'sunni', 900, null, 'frankish'],
  ['abbasid_black_khila', 'arabic', 'sunni', 750, 1250, 'frankish'],
  ['qaba_coat', 'persian', 'sunni', 750, null, 'frankish'],
  ['sasanian_riding_coat', 'persian', 'zoroastrian', null, 700, 'arabic'],
  ['seljuk_riding_coat', 'persian', 'sunni', 1040, null, 'arabic'],
  ['almeria_silk_robe', 'andalusi', 'sunni', 950, 1250, 'berber'],
  ['coptic_clavi_tunic', 'coptic', 'miaphysite', null, 1100, 'frankish'],
  ['aksumite_gilt_linen_robe', 'abyssinian', 'miaphysite', null, 959, 'nubian'],
  ['almoravid_dark_burnous', 'berber', 'sunni', 1050, null, 'arabic'],
  ['sufi_khirqa', 'berber', 'sunni', 900, null, 'frankish'],
  ['sasanian_scale_corselet', 'persian', 'zoroastrian', null, 650, 'arabic'],
  ['dir_mail_shirt', 'berber', 'sunni', null, null, 'persian'],
  ['jawshan_cuirass', 'persian', 'sunni', 900, null, 'berber'],
  ['kazaghand_padded_coat', 'arabic', 'sunni', 1000, null, 'berber']
];
/* Pieces limited to a faith group, with a faith outside it. */
const FAITH = [
  ['tailasan_shawl', 'sunni', 'zoroastrian'],
  ['abbasid_black_mantle', 'sunni', 'zoroastrian'],
  ['abbasid_black_khila', 'sunni', 'zoroastrian'],
  ['sufi_khirqa', 'sunni', 'zoroastrian'],
  ['syriac_monastic_cowl', 'miaphysite', 'sunni']
];

/* Leaves window.SOUTH with the two ways a fresh piece reaches the player
   from one county: a town stall and a find. Each runs with only one item in
   the catalogue and returns its id, or nothing. */
async function installSources(page) {
  await page.evaluate(function () {
    function alone(id, run) {
      const all = FBDATA.items, one = {};
      one[id] = all[id];
      FBDATA.items = one;
      try { return run(FB.state); } finally { FBDATA.items = all; }
    }
    window.SOUTH = {
      stock:function (pid, id) {
        return alone(id, function (s) {
          delete s.player.shopStock;
          delete s.player.shopStockHeld;
          return FB.shopStock(s, pid, 'town').offers.map(function (offer) {
            return FB.resolveItem(s, offer.ref).defId;
          });
        });
      },
      loot:function (pid, id) {
        return alone(id, function (s) {
          const ref = FB.lootItem(s, 'fine', 'plunder', pid);
          return ref ? FB.resolveItem(s, ref).defId : null;
        });
      },
      all:function (pid, id, year) {
        FB.state.date.year = year;
        return [window.SOUTH.stock(pid, id), window.SOUTH.loot(pid, id)];
      }
    };
  });
}

async function observe(page, start) {
  await page.evaluate(function (id) {
    return new Promise(function (resolve, reject) {
      // Hidden review dates are opened for this isolated page only.
      FBDATA.bookmarks[id].hidden = false;
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        try {
          FB.game.pending = { bookmarkId:id, seed:'ITEMS-GARMENTS-SOUTH-' + id };
          if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
          FB.game.setPaused(true);
          resolve();
        } catch (failure) { reject(failure); }
      });
    });
  }, start);
}

test('each South garment is a fine repeatable item that names a declared kind for its slot',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (pieces) {
      const s = FB.state, faults = [];
      FB.game.setPaused(true);
      const tables = { cloak:'cloak', gloves:'gloves', body:'bodyKind' };
      pieces.forEach(function (row) {
        const id = row[0], slot = row[1], kind = row[2], def = FBDATA.items[id];
        function need(ok, rule) { if (!ok) faults.push(id + ': ' + rule); }
        need(!!def && FBDATA.items_south[id] === def, 'South file');
        if (!def) return;
        need(def.slot === slot, 'slot ' + def.slot);
        need(def.art && def.art.kind === kind, 'art kind');
        const record = FB.figureKinds.get(kind);
        need(!!record, 'declared kind');
        if (record) {
          need(record.slot === slot, 'kind slot ' + record.slot);
          need(slot === 'body' ? ['body', 'over'].indexOf(record.layer) >= 0 : record.layer === slot,
            'kind layer ' + record.layer);
        }
        need(!!FB.portraitShapes.figure.get(tables[slot], kind), 'figure painter for ' + kind);
        need(FB.itemSlotFault(def) === null, 'slot fault');
        need(def.rarity === 'fine' && def.unique === false && !def.treasure, 'repeatable fine piece');
        need(!def.eventOnly && !def.requiresTech && !def.artifact && def.eras === undefined, 'gate');
        const points = ['dip', 'mar', 'ste', 'int', 'lea'].reduce(function (sum, key) {
          return sum + (def.fx[key] || 0);
        }, 0);
        need(points <= 2, 'skill points');
        need((def.fx.battle || 0) <= 0.05, 'battle');
        need(slot === 'body' || !def.militaryMarket, 'military market');
        need(def.value >= 15 && def.value <= 100, 'price');
        need(!!def.marketBasket && Object.keys(def.marketBasket).length > 0, 'market basket');
        need(typeof def.name === 'string' && typeof def.desc === 'string' && !!def.name && !!def.desc,
          'display text');
        need(!/[—']/.test(JSON.stringify([def.name, def.desc])), 'punctuation');
      });
      /* A body garment draws its own card picture, not the generic emblem.
         A cloak or glove kind is painted on the wearer by the figure. */
      function picture(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 });
        return canvas.toDataURL();
      }
      const generic = pieces.filter(function (row) { return row[1] === 'body'; })
        .map(function (row) { return row[0]; }).filter(function (id) {
          const def = FBDATA.items[id], art = def.art;
          const drawn = picture(id);
          def.art = Object.assign({}, art, { kind:'generic' });
          const plain = picture(id);
          def.art = art;
          return drawn === plain;
        });
      return { faults:faults, generic:generic, catalogue:FB.validateItemPresentation(),
        figureKinds:FB.figureKinds.faults(FBDATA) };
    }, PIECES);
    expect(result.faults).toEqual([]);
    expect(result.generic).toEqual([]);
    expect(result.catalogue).toEqual([]);
    expect(result.figureKinds).toEqual([]);
  });

test('the South garments equip into their own slot, stay usable and sell anywhere',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (pieces) {
      const s = FB.state, me = s.player.charId;
      FB.game.setPaused(true);
      // Owned pieces are worn and sold in London long after their making ends.
      s.date.year = 1300;
      return pieces.map(function (row) {
        const id = row[0], slot = row[1];
        const ref = FB.grantItem(s, id);
        const out = { id:id, offered:FB.itemSoldAt(s, id, 'london', 'city') };
        out.wrong = slot === 'body' ? FB.equipItem(s, me, 'ring', ref).ok
          : FB.equipItem(s, me, 'body', ref).ok;
        out.equipped = FB.equipItem(s, me, slot, ref).ok;
        out.worn = FB.loadoutOf(s, me)[slot] === ref;
        FB.unequipItem(s, me, slot);
        out.cleared = !FB.loadoutOf(s, me)[slot];
        out.sold = FB.sellItem(s, ref);
        return out;
      });
    }, PIECES);
    result.forEach(function (row, index) {
      expect(row, IDS[index]).toEqual({ id:IDS[index], offered:false, wrong:false, equipped:true,
        worn:true, cleared:true, sold:true });
    });
  });

test('South garments are made by their own people in their own years and faiths',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    const result = await page.evaluate(function (input) {
      const s = FB.state, opening = s.date.year, pid = 'fustat';
      const identity = s.population.counties[pid].identity;
      const kept = { culture:identity.culture, religion:identity.religion };
      function code(id, year) {
        s.date.year = year;
        return FB.itemAvailability(s, id, pid).code;
      }
      const rows = input.made.map(function (row) {
        identity.culture = row[1];
        identity.religion = row[2];
        const first = row[3], last = row[4];
        const mid = first !== null ? first : (last !== null ? last : 867);
        const out = { id:row[0], at:[
          first === null ? null : code(row[0], first - 1), code(row[0], mid),
          last === null ? null : code(row[0], last), last === null ? null : code(row[0], last + 1)
        ] };
        out.first = first === null ? null : code(row[0], first);
        identity.culture = row[5];
        out.other = code(row[0], mid);
        return out;
      });
      const faith = input.faith.map(function (row) {
        identity.culture = FBDATA.items[row[0]].cultures ? FBDATA.items[row[0]].cultures[0] : 'arabic';
        identity.religion = row[2];
        const made = FBDATA.items[row[0]];
        const year = made.yearMin || 900;
        const outside = code(row[0], year);
        identity.religion = row[1];
        return [row[0], code(row[0], year), outside];
      });
      identity.culture = kept.culture;
      identity.religion = kept.religion;
      s.date.year = opening;
      return { rows:rows, faith:faith };
    }, { made:MADE, faith:FAITH });
    result.rows.forEach(function (row, index) {
      const made = MADE[index], first = made[3] !== null, last = made[4] !== null;
      // Codes one year before, in, at the last year and one after, then the first year.
      expect(row.at, made[0]).toEqual([
        first ? 'yearMin' : null, '', last ? '' : null, last ? 'yearMax' : null
      ]);
      expect(row.first, made[0] + ' first year').toBe(first ? '' : null);
      expect(row.other, made[0] + ' for another people').toBe('cultures');
    });
    result.faith.forEach(function (row) {
      expect(row, row[0]).toEqual([row[0], '', 'religionGroups']);
    });
  });

test('867 homelands stock and yield their South garments in their years only',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(function () { FB.game.setPaused(true); });
    await installSources(page);
    /* [item, home county in 867, a year it is made there]. */
    const HOMES = [
      ['yemeni_burd', 'sanaa', 867], ['tailasan_shawl', 'baghdad', 867],
      ['abbasid_black_khila', 'baghdad', 867], ['dir_mail_shirt', 'baghdad', 867],
      ['persian_hawking_glove', 'isfahan', 867], ['khwarazm_fur_mantle', 'isfahan', 900],
      ['jawshan_cuirass', 'baghdad', 900], ['almoravid_dark_burnous', 'kairouan', 1050],
      ['nubian_court_cape', 'dongola', 867], ['aksumite_gilt_linen_robe', 'axum', 867],
      ['fatimid_white_robe', 'fustat', 969]
    ];
    const result = await page.evaluate(function (homes) {
      const s = FB.state, opening = s.date.year;
      const rows = homes.map(function (row) {
        const id = row[0], home = row[1], year = row[2];
        const out = {
          id:id,
          home:window.SOUTH.all(home, id, year),
          london:window.SOUTH.all('london', id, year)
        };
        // Away from its kingdom a place-limited piece is made nowhere.
        if (id === 'yemeni_burd') out.away = FB.itemAvailability(s, id, 'damascus').code;
        if (id === 'fatimid_white_robe') out.away = FB.itemAvailability(s, id, 'baghdad').code;
        return out;
      });
      s.date.year = 1251;
      const burdAfter = FB.itemAvailability(s, 'yemeni_burd', 'sanaa').code;
      s.date.year = 968;
      const robeBefore = FB.itemAvailability(s, 'fatimid_white_robe', 'fustat').code;
      s.date.year = 1172;
      const robeAfter = FB.itemAvailability(s, 'fatimid_white_robe', 'fustat').code;
      s.date.year = opening;
      return { opening:opening, rows:rows, burdAfter:burdAfter, robeBefore:robeBefore,
        robeAfter:robeAfter };
    }, HOMES);
    expect(result.opening).toBe(867);
    result.rows.forEach(function (row) {
      expect(row.home, row.id + ' at home').toEqual([[row.id], row.id]);
      expect(row.london, row.id + ' in London').toEqual([[], null]);
      if (row.id === 'yemeni_burd' || row.id === 'fatimid_white_robe') {
        expect(row.away, row.id + ' elsewhere').toBe('kingdoms');
      }
    });
    expect(result.burdAfter).toBe('yearMax');
    expect(result.robeBefore).toBe('yearMin');
    expect(result.robeAfter).toBe('yearMax');
  });

STARTS.forEach(function (start) {
  test(start + ' offers no South garment before or after its years and none as everyday gear',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await observe(page, start);
      const result = await page.evaluate(function (ids) {
        const s = FB.state, opening = s.date.year;
        const counties = FB.world.provs.filter(function (province) { return !province.wasteland; });
        function limits(id) {
          const def = FBDATA.items[id], ways = def.madeIn || [];
          const mins = [def.yearMin], maxes = [def.yearMax];
          ways.forEach(function (way) {
            mins.push(way.applicability && way.applicability.yearMin);
            maxes.push(way.applicability && way.applicability.yearMax);
          });
          const firsts = mins.filter(function (year) { return typeof year === 'number'; });
          const lasts = maxes.filter(function (year) { return typeof year === 'number'; });
          return { first:firsts.length ? Math.max.apply(null, firsts) : null,
            last:lasts.length ? Math.min.apply(null, lasts) : null };
        }
        // Pieces whose first year is ahead or whose last year is past are made nowhere.
        const closed = ids.filter(function (id) {
          const range = limits(id);
          return range.first !== null && range.first > opening ||
            range.last !== null && range.last < opening;
        });
        const sold = [];
        closed.forEach(function (id) {
          counties.forEach(function (province) {
            if (FB.itemSoldAt(s, id, province.id, 'city') || FB.itemSoldAt(s, id, province.id, 'town')) {
              sold.push(id + ' in ' + province.id);
            }
          });
        });
        return {
          start:s.start.id, counties:counties.length, closed:closed.length, sold:sold,
          common:ids.filter(function (id) { return FBDATA.items[id].rarity === 'common'; })
        };
      }, IDS);
      expect(result.start).toBe(start);
      expect(result.counties).toBeGreaterThan(0);
      expect(result.common).toEqual([]);
      expect(result.sold).toEqual([]);
      // Early starts precede most of these pieces.
      if (Number(start) < 700) expect(result.closed).toBeGreaterThan(0);
    });
});

test('South garment art profiles join, validate and recolour by period and tradition',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (ids) {
      const s = FB.state;
      FB.game.setPaused(true);
      const named = ['south_garments_middle_eastern_early', 'south_garments_middle_eastern_high',
        'south_garments_african'];
      const joined = named.map(function (id) {
        const p = FBDATA.itemArtProfiles[id];
        return !!p && p === FBDATA.item_art_south[id] && !p.culture && !!p.tradition;
      });
      const unknown = [];
      named.forEach(function (id) {
        Object.keys(FBDATA.item_art_south[id].items).forEach(function (defId) {
          if (ids.indexOf(defId) < 0) unknown.push(id + ': ' + defId);
        });
      });
      // An item with a saved origin resolves by the culture and year that made it.
      function art(id, culture, year) {
        const ref = FB.grantItem(s, id);
        s.itemInstances[ref].origin = { culture:culture, year:year };
        return FB.periodItemArt.explain(s, ref, null).art;
      }
      const early = art('dir_mail_shirt', 'arabic', 900);
      const high = art('dir_mail_shirt', 'arabic', 1100);
      const plate = art('jawshan_cuirass', 'persian', 1100);
      const mantleEarly = art('abbasid_black_mantle', 'arabic', 900);
      const mantleHigh = art('abbasid_black_mantle', 'arabic', 1100);
      const coptic = art('coptic_hooded_mantle', 'coptic', 900);
      const aksum = art('aksumite_gilt_linen_robe', 'abyssinian', 900);
      const outside = art('coptic_hooded_mantle', 'frankish', 900);
      return {
        faults:FB.periodItemArt.faults(FBDATA), joined:joined, unknown:unknown,
        early:early.metals, high:high.metals, plate:plate.metals,
        mantleEarly:mantleEarly.cloths, mantleHigh:mantleHigh.cloths,
        coptic:coptic.cloths, aksum:aksum.threads, outside:outside.cloths,
        defMantle:FBDATA.items.coptic_hooded_mantle.art.cloths
      };
    }, IDS);
    expect(result.faults).toEqual([]);
    expect(result.joined).toEqual([true, true, true]);
    expect(result.unknown).toEqual([]);
    expect(result.early).toEqual(['#8d9699', '#a8b0b0']);
    expect(result.high).toEqual(['#939fa6', '#c4ccd0']);
    expect(result.plate).toEqual(['#a8b0b0', '#cfd3d2']);
    expect(result.mantleEarly).toEqual(['#26262b', '#1f2428']);
    expect(result.mantleHigh).toEqual(['#2b2b33', '#232830']);
    expect(result.coptic).toEqual(['#7d6244', '#5e4632']);
    expect(result.aksum).toEqual(['#c9a23c', '#d6b348']);
    // A people the tradition does not cover keeps the item's own colours.
    expect(result.outside).toEqual(result.defMantle);
  });
