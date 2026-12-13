'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/cultures.js', 'data/technology.js', 'data/items_high_medieval.js',
  'data/markets.js', 'data/bookmarks.js', 'data/bookmark_manifest.js',
  'data/bookmark_451_identities.js', 'js/items.js', 'js/technology.js', 'js/portrait.js'
]);

const { test, expect } = require('../support/fixture');
// Also loads the figure files the held pictures need.
const { openGame } = require('../support/figure-files');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* [item, a people of the 451 map that makes it, first year, technology] */
const LATER = [
  ['rivet_spectacles', 'gallo_roman', 1290, 'optics'],
  ['portolan_chart', 'roman', 1290, 'portolan_charts'],
  ['rondel_dagger', 'brittonic', 1350, null],
  ['brigandine', 'hispano_roman', 1390, 'plate_armor'],
  ['hand_gun', 'hispano_roman', 1390, 'gunpowder_artillery'],
  ['chamber_clock', 'gallo_roman', 1400, 'mechanical_clock'],
  ['printed_book', 'roman', 1470, 'paper_making']
];

test('a 451 campaign makes each later piece from its year where its craft is known',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (later) {
      return new Promise(function (resolve, reject) {
        // The hidden review date is opened for this isolated page only.
        FBDATA.bookmarks['451'].hidden = false;
        FB.activateBookmark('451', null, function (error) {
          if (error) { reject(error); return; }
          try {
            FB.game.pending = { bookmarkId:'451', seed:'ITEMS-LATE-451' };
            if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
            FB.game.setPaused(true);
            const s = FB.state;
            function countyOf(people) {
              const found = FB.world.provs.filter(function (province) {
                return !province.wasteland && FB.settlementCountyHolder(s, province.id) &&
                  FB.countyCulture(s, province.id) === people;
              }).map(function (province) { return province.id; }).sort()[0];
              if (!found) throw new Error('No county of ' + people);
              return found;
            }
            const greek = countyOf('greek');
            function know(pid, tech, known) {
              if (!tech) return;
              const record = FB.realmTechRecord(s, FB.settlementCountyHolder(s, pid));
              record.completed = record.completed.filter(function (id) { return id !== tech; });
              if (known) record.completed.push(tech);
            }
            const out = { start:s.start.id, opening:s.date.year, era:FB.campaignEra(s), rows:{} };
            later.forEach(function (row) {
              const id = row[0], pid = countyOf(row[1]), year = row[2], tech = row[3];
              const seen = {};
              function sold() { return Object.keys(FB.itemMarket(s, pid, 'city', [id])); }
              know(pid, tech, true);
              s.date.year = 451;
              seen.opening = FB.itemAvailability(s, id, pid).code;
              s.date.year = year - 1;
              seen.early = FB.itemAvailability(s, id, pid).reason;
              s.date.year = year;
              seen.made = FB.itemAvailability(s, id, pid).ready;
              seen.sold = sold();
              know(pid, tech, false);
              seen.unlearned = FB.itemAvailability(s, id, pid).code;
              know(greek, tech, true);
              seen.elsewhere = FB.itemAvailability(s, id, greek).code;
              out.rows[id] = seen;
            });
            resolve(out);
          } catch (failure) { reject(failure); }
        });
      });
    }, LATER);

    const rows = {};
    LATER.forEach(function (row) {
      rows[row[0]] = {
        opening:'yearMin',
        early:'Available from ' + row[2] + '.',
        made:true,
        sold:[row[0]],
        // The dagger needs no technology, so losing one changes nothing.
        unlearned:row[3] ? 'tech' : '',
        elsewhere:'cultures'
      };
    });
    expect(result).toEqual({ start:'451', opening:451, era:'late_antique', rows:rows });
  });

test('printing spreads by date and every later piece has a matching technology review',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (later) {
      const s = FB.state, pid = s.player.provinceId;
      const identity = s.population.counties[pid].identity;
      const record = FB.realmTechRecord(s, FB.settlementCountyHolder(s, pid));
      record.completed.push('paper_making');
      const printing = [
        ['german', 1454], ['german', 1455], ['italian', 1464], ['italian', 1465],
        ['english', 1469], ['english', 1470], ['arabic', 1500]
      ].map(function (row) {
        identity.culture = row[0];
        s.date.year = row[1];
        return [row[0], row[1], FB.itemAvailability(s, 'printed_book', pid).ready];
      });
      const reviews = later.map(function (row) {
        const review = FBDATA.techImpactReviews.features['equipment_' + row[0]];
        return [row[0], review && review.mode, review && review.tech || [],
          FBDATA.items[row[0]].requiresTech || null];
      });
      return {
        printing:printing,
        reviews:reviews,
        items:FB.validateItemPresentation(),
        technology:FB.validateTechnologyData(true)
      };
    }, LATER);

    expect(result.printing).toEqual([
      ['german', 1454, false], ['german', 1455, true], ['italian', 1464, false],
      ['italian', 1465, true], ['english', 1469, false], ['english', 1470, true],
      ['arabic', 1500, false]
    ]);
    expect(result.reviews).toEqual(LATER.map(function (row) {
      return row[3] ? [row[0], 'hard', [row[3]], row[3]] : [row[0], 'none', [], null];
    }));
    expect(result.items).toEqual([]);
    expect(result.technology).toEqual([]);
  });

test('the later pieces have their own pictures in the pack and in the hand',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      function picture(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        FB.paintItem(canvas, s, { defId:id, quality:'plain', visualSeed:7 });
        return canvas.toDataURL();
      }
      function figure(id) {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 360;
        FB.clearPortraitCache();
        FB.paintPaperDoll(canvas, me, s, { loadout:{ rightHand:{
          ref:'fixture-' + id, defId:id, visualSeed:7, quality:'plain', motif:'' } } });
        return canvas.toDataURL();
      }
      // Painting with the new part removed must give a different picture.
      function differs(paint, id, change) {
        const def = FBDATA.items[id], art = def.art;
        const drawn = paint(id);
        def.art = Object.assign({}, art, change);
        const plain = paint(id);
        def.art = art;
        return drawn !== plain;
      }
      const changes = {
        rivet_spectacles:{ kind:'generic' },
        portolan_chart:{ chart:false },
        rondel_dagger:{ rondel:false },
        hand_gun:{ kind:'generic' },
        chamber_clock:{ dial:false }
      };
      const out = { pack:{}, hand:{} };
      Object.keys(changes).forEach(function (id) {
        out.pack[id] = differs(picture, id, changes[id]);
        out.hand[id] = differs(figure, id, changes[id]);
      });
      // Armor is worn on the figure, so only its pack picture shows the rivets.
      out.pack.brigandine = differs(picture, 'brigandine', { studs:false });
      return out;
    });
    const hand = {
      rivet_spectacles:true, portolan_chart:true, rondel_dagger:true,
      hand_gun:true, chamber_clock:true
    };
    expect(result).toEqual({ pack:Object.assign({ brigandine:true }, hand), hand:hand });
  });
