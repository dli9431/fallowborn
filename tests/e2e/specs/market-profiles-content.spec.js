'use strict';
/* Authored market content: every demand profile and declared shock validates
   and applies on a seeded sample, every bookmark world has endowments, and the
   shipped rows that reach the 867 and 1066 markets and seeded passes are
   listed. */
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/market.js',
  'js/climate.js',
  'data/markets.js',
  'data/market_profiles.js',
  'data/climate.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const PROFILES = ['muslim_wine_abstention', 'wine_lands_table', 'lenten_fast', 'eastern_winter_fast',
  'zoroastrian_spring_feasts', 'northern_yule_feasts', 'roman_town_wares', 'byzantine_court_taste',
  'persian_luxury_taste', 'arab_cloth_taste', 'steppe_remounts', 'northern_timber_building'];

const SHOCKS = ['edessa_famine_500', 'dimmed_sun_536', 'gaul_famine_585', 'year_of_ashes_638',
  'frankish_famine_792', 'frankish_famine_805', 'frankish_famine_868', 'frankish_famine_873',
  'hard_winter_927', 'low_nile_967', 'western_famine_1005', 'low_nile_1065', 'western_famine_1094',
  'low_nile_1200', 'novgorod_famine_1230', 'english_dearth_1258', 'great_famine_1315',
  'justinian_plague_541', 'amwas_plague_639', 'yellow_plague_664', 'byzantine_plague_746',
  'english_pestilence_1087', 'black_death_1347', 'st_denis_fair', 'thessaloniki_fair', 'winchester_fair',
  'champagne_summer_fairs', 'champagne_autumn_fairs', 'frankfurt_fair'];

const WORLDS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const LATE_WORLDS = ['451', '476', '493', '568', '634', '711'];

/* Shared counties whose endowments differ from 867 in an earlier world:
   trade and cloth centres that did not yet exist. */
const EARLIER_TAGS = {
  bruges:['fisheries', 'grain', 'wool_textiles'],
  ghent:['grain', 'wool_textiles'],
  venezia:['fisheries', 'salt_trade'],
  novgorod:['fisheries', 'timber'],
  visby:['fisheries', 'pastoral'],
  bremen:['fisheries', 'pastoral', 'wool_textiles'],
  sijilmasa:['horse_breeding', 'pastoral', 'salt_trade'],
  fustat:['grain'],
  cordoba:['grain', 'horse_breeding', 'wine_oil'],
  baghdad:['grain', 'wool_textiles'],
  basra:['fisheries', 'grain']
};

/* The shipped shocks in force in some county during the first two years. */
const STARTS = [
  { id:'867', code:'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I',
    shocks:['frankish_famine_868', 'st_denis_fair'] },
  { id:'1066', code:'ECONOMY-1066-william_1066-rouen-m-William_the_Bastard',
    shocks:['low_nile_1065', 'st_denis_fair', 'thessaloniki_fair'] }
];

test('every demand profile validates and applies to the communities it names',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the content.');
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (ids) {
      const s = FB.state, pid = 'winchester';
      FB.game.setPaused(true);
      const table = FBDATA.marketDemandProfiles;
      const record = s.population.counties[pid], communities = record.communities;
      const season = s.date.season;
      const out = { faults:FB.marketContentFaults(), ids:Object.keys(table), rows:[],
        mecca:FB.marketDemandMultipliers(s, 'mecca'), paris:FB.marketDemandMultipliers(s, 'paris'),
        season:season };
      /* The school or church that stands for a whole faith family. */
      const members = { muslim:['sunni', 'shia'], christian:['catholic', 'orthodox'] };
      ids.forEach(function (id) {
        const row = table[id];
        if (!row) return;
        const only = { customary_demand:table.customary_demand };
        only[id] = row;
        FBDATA.marketDemandProfiles = only;
        const cultures = row.cultures || ['english'];
        const faiths = (row.faiths || ['catholic']).reduce(function (list, faith) {
          return list.concat(members[faith] || [faith]);
        }, []);
        function read(culture, faith, at) {
          record.communities = [{ culture:culture, religion:faith, count:1000 }];
          s.date.season = at;
          return FB.marketDemandMultipliers(s, pid);
        }
        const inSeason = row.seasons ? row.seasons[0] : season;
        const samples = [];
        cultures.forEach(function (culture) {
          faiths.forEach(function (faith) {
            samples.push({ culture:culture, faith:faith, values:read(culture, faith, inSeason) });
          });
        });
        out.rows.push({ id:id, goods:row.goods, samples:samples,
          outOfSeason:row.seasons ? read(cultures[0], faiths[0], (inSeason + 1) % 4) : null,
          outsider:row.cultures ? read('english', faiths[0], inSeason) : null });
        FBDATA.marketDemandProfiles = table;
      });
      record.communities = communities;
      s.date.season = season;
      return out;
    }, PROFILES);

    expect(result.faults).toEqual([]);
    expect(result.rows.map(function (row) { return row.id; })).toEqual(PROFILES);
    result.rows.forEach(function (row) {
      row.samples.forEach(function (sample) {
        const label = row.id + ' ' + sample.culture + ' ' + sample.faith;
        expect(sample.values, label).not.toBeNull();
        Object.keys(sample.values).forEach(function (good) {
          const wanted = row.goods[good] === undefined ? 1 : row.goods[good];
          expect(sample.values[good], label + ' ' + good).toBeCloseTo(wanted, 9);
        });
      });
      expect(row.outOfSeason, row.id + ' out of season').toBeNull();
      expect(row.outsider, row.id + ' outside its cultures').toBeNull();
    });
    // Live counties at the spring start: an Arabian town and a Frankish one in Lent.
    expect(result.season).toBe(0);
    expect(result.mecca.luxuries).toBeLessThan(1);
    expect(result.mecca.wares).toBeGreaterThan(1);
    expect(result.paris.provisions).toBeLessThan(1);
    expect(result.paris.luxuries).toBeLessThan(1);
  });

test('every declared shock validates and changes a sample county market only in its window',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the content.');
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function (ids) {
      const s = FB.state;
      FB.game.setPaused(true);
      // No host adds army food demand to a sample county's demand figure.
      s.armies = [];
      FB.ensureMarket(s);
      const table = FBDATA.marketShocks, saved = JSON.stringify(s.market);
      const counties = Object.keys(FB.world.byId).filter(function (id) {
        return !FB.world.byId[id].wasteland;
      }).sort();
      const home = s.player.provinceId;
      function at(index) {
        s.date.year = Math.floor(index / 4);
        s.date.season = index % 4;
      }
      function season(pid, rows) {
        FBDATA.marketShocks = rows;
        s.market = JSON.parse(saved);
        s.market.lastTurn = null;
        FB.marketSeason(s);
        return FB.marketCounty(s, pid);
      }
      const out = { faults:FB.marketContentFaults(), ids:Object.keys(table), rows:[] };
      ids.forEach(function (id) {
        const row = table[id];
        if (!row) return;
        const only = {};
        only[id] = row;
        const pid = (row.places || counties).filter(function (county) {
          return county !== home && !!FB.world.byId[county];
        })[0];
        const first = row.yearMin * 4 + row.seasons[0];
        const lastYear = row.yearMax !== undefined ? row.yearMax : row.kind === 'dated' ? row.yearMin : null;
        function inForce(index) {
          FBDATA.marketShocks = only;
          at(index);
          return FB.declaredMarketShocks(s, pid).map(function (shock) { return shock.remaining; });
        }
        const entry = { id:id, pid:pid, row:row,
          missing:(row.places || []).filter(function (county) { return !FB.world.byId[county]; }),
          before:inForce(first - 1), opening:inForce(first),
          after:lastYear === null ? [] : inForce(lastYear * 4 + row.seasons[0] + row.duration) };
        at(first);
        const shocked = season(pid, only), calm = season(pid, {});
        entry.shown = shocked.shocks.filter(function (shock) { return !!shock.declared; })
          .map(function (shock) { return [shock.declared, shock.source]; });
        entry.goods = Object.keys(shocked.goods).map(function (good) {
          return { good:good,
            production:[shocked.goods[good].production, calm.goods[good].production],
            demand:[shocked.goods[good].demand, calm.goods[good].demand] };
        });
        out.rows.push(entry);
      });
      FBDATA.marketShocks = table;
      return out;
    }, SHOCKS);

    expect(result.faults).toEqual([]);
    expect(result.ids).toEqual(expect.arrayContaining(SHOCKS));
    expect(result.rows.map(function (entry) { return entry.id; })).toEqual(SHOCKS);
    result.rows.forEach(function (entry) {
      const row = entry.row;
      expect(entry.missing, entry.id + ' county ids').toEqual([]);
      // Worlds from 800 on assign one zone everywhere, so a zone would not name a region.
      expect(row.climateZones, entry.id + ' climate zones').toBeUndefined();
      expect(entry.pid, entry.id + ' sample county').toBeTruthy();
      expect(entry.before, entry.id + ' before').toEqual([]);
      expect(entry.after, entry.id + ' after').toEqual([]);
      expect(entry.opening.length, entry.id + ' opening').toBeGreaterThan(0);
      entry.opening.forEach(function (remaining) { expect(remaining, entry.id).toBe(row.duration); });
      expect(entry.shown.length, entry.id + ' shown').toBeGreaterThan(0);
      entry.shown.forEach(function (shock) { expect(shock).toEqual([entry.id, row.name]); });
      entry.goods.forEach(function (good) {
        const touched = !row.goods || row.goods.indexOf(good.good) >= 0;
        const production = 1 + (touched && row.production || 0);
        const demand = 1 + (touched && row.demand || 0);
        const label = entry.id + ' ' + good.good;
        expect(good.production[1], label + ' calm output').toBeGreaterThan(0);
        expect(good.production[0] / good.production[1], label + ' output').toBeCloseTo(production, 6);
        expect(good.demand[0] / good.demand[1], label + ' demand').toBeCloseTo(demand, 6);
      });
    });
  });

test('every bookmark world has endowments, and earlier worlds follow the later regions',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the content.');
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const world = FB.world;
      const out = { faults:FB.marketContentFaults(), tags:{},
        tables:Object.keys(FBDATA.marketEndowmentWorlds).sort() };
      input.forEach(function (id) {
        const byId = {};
        FB.bookmark(id).provinces.forEach(function (p) { if (!p.wasteland) byId[p.id] = p; });
        // The lookup reads only the county records of the world it is asked about.
        FB.world = { byId:byId };
        out.tags[id] = Object.keys(byId).reduce(function (tags, pid) {
          tags[pid] = FB.marketEndowments({ start:{ id:id } }, pid).tags.slice().sort();
          return tags;
        }, {});
      });
      FB.world = world;
      return out;
    }, WORLDS);

    expect(result.faults).toEqual([]);
    expect(result.tables).toEqual(LATE_WORLDS.slice().sort());
    WORLDS.forEach(function (id) {
      const tagged = Object.keys(result.tags[id]).filter(function (pid) { return result.tags[id][pid].length; });
      expect(tagged.length, id + ' endowed counties').toBeGreaterThan(150);
    });
    const later = result.tags['867'];
    LATE_WORLDS.forEach(function (id) {
      const changed = {};
      Object.keys(result.tags[id]).forEach(function (pid) {
        if (later[pid] && later[pid].join() !== result.tags[id][pid].join()) changed[pid] = result.tags[id][pid];
      });
      expect(Object.keys(changed).length, id + ' earlier counties').toBeGreaterThan(0);
      Object.keys(changed).forEach(function (pid) {
        expect(changed[pid], id + ' ' + pid).toEqual(EARLIER_TAGS[pid]);
      });
    });
  });

async function startRuler(page, testInfo, start) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(start.code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function () {
    FB.game.setPaused(true);
    return { bookmark:FB.state.start.id, seed:FB.state.seed };
  })).toEqual({ bookmark:start.id, seed:start.code });
}

for (const start of STARTS) {
  test('the shipped market rows that reach ' + start.id + ' change its markets',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser lists the changes.');
      await startRuler(page, testInfo, start);
      const result = await page.evaluate(function (ids) {
        const s = FB.state;
        const profiles = FBDATA.marketDemandProfiles, shocks = FBDATA.marketShocks;
        const counties = Object.keys(FB.world.byId).filter(function (id) {
          return !FB.world.byId[id].wasteland;
        }).sort();
        const date = Object.assign({}, s.date), opening = JSON.stringify(s.market);
        const inForce = {};
        for (let step = 0; step < 8; step++) {
          const index = date.year * 4 + date.season + step;
          s.date.year = Math.floor(index / 4);
          s.date.season = index % 4;
          counties.forEach(function (pid) {
            FB.declaredMarketShocks(s, pid).forEach(function (shock) { inForce[shock.declared] = true; });
          });
        }
        const reaching = ids.filter(function (id) {
          const only = {};
          only[id] = profiles[id];
          FBDATA.marketDemandProfiles = only;
          return [0, 1, 2, 3].some(function (season) {
            s.date.season = season;
            return counties.some(function (pid) { return !!FB.marketDemandMultipliers(s, pid); });
          });
        });
        Object.assign(s.date, date);
        /* The opening market and one market season under the given rows. */
        function market(rows, stored) {
          FBDATA.marketDemandProfiles = rows ? profiles : { customary_demand:profiles.customary_demand };
          FBDATA.marketShocks = rows ? shocks : {};
          if (stored) s.market = JSON.parse(stored);
          else delete s.market;
          const first = JSON.stringify(FB.ensureMarket(s).counties);
          s.market.lastTurn = null;
          FB.marketSeason(s);
          return { opening:first, season:JSON.stringify(s.market.counties) };
        }
        const shipped = market(true), plain = market(false);
        const before = JSON.parse(opening).counties;
        const rebuilt = JSON.parse(shipped.opening), bare = JSON.parse(plain.opening);
        const changed = counties.filter(function (pid) {
          return JSON.stringify(before[pid][0]) !== JSON.stringify(bare[pid][0]);
        });
        FBDATA.marketDemandProfiles = profiles;
        FBDATA.marketShocks = shocks;
        return { inForce:Object.keys(inForce).sort(), reaching:reaching, changedCounties:changed.length,
          shippedStocks:counties.every(function (pid) {
            return JSON.stringify(before[pid][0]) === JSON.stringify(rebuilt[pid][0]);
          }),
          openingDiffers:shipped.opening !== plain.opening, seasonDiffers:shipped.season !== plain.season };
      }, PROFILES);
      const listed = { bookmark:start.id, shocks:result.inForce, profiles:result.reaching,
        openingCountiesChanged:result.changedCounties };
      await testInfo.attach(start.id + '-market-changes', {
        body:JSON.stringify(listed), contentType:'application/json'
      });
      console.log(JSON.stringify(listed));

      expect(result.inForce).toEqual(start.shocks);
      expect(result.reaching).toEqual(expect.arrayContaining(['muslim_wine_abstention', 'lenten_fast']));
      expect(result.shippedStocks, 'the campaign opened with the shipped rows').toBe(true);
      expect(result.changedCounties, 'opening stocks changed by the shipped rows').toBeGreaterThan(0);
      expect(result.openingDiffers).toBe(true);
      expect(result.seasonDiffers).toBe(true);
    });
}

function sha(text) { return crypto.createHash('sha256').update(text).digest('hex'); }

/* The seeded farmer season and year passes that court-life-setup, gatherings,
   gatherings-south, plot-kinds and plots-south fingerprint, run with the default
   market rows only and then with the shipped rows. */
for (const id of ['867', '1066']) {
  test.describe(id + ' seeded passes', function () {
    test.describe.configure({ mode:'serial' });
    const runs = {};
    for (const rows of ['default', 'shipped']) {
      test('pass a season and a year with the ' + rows + ' market rows',
        async function ({ page }, testInfo) {
          test.skip(testInfo.project.name !== 'chromium-served', 'The recorded passes use one browser target.');
          await openGame(page, testInfo);
          if (rows === 'default') await page.evaluate(function () {
            Object.keys(FBDATA.marketDemandProfiles).forEach(function (row) {
              if (row !== 'customary_demand') delete FBDATA.marketDemandProfiles[row];
            });
            Object.keys(FBDATA.marketShocks).forEach(function (row) { delete FBDATA.marketShocks[row]; });
          });
          await startPreparedParityGame(page, FRESH_JOURNEYS.filter(function (journey) {
            return journey.id === 'fresh-' + id + '-farmer';
          })[0]);
          const result = await page.evaluate(function () {
            const G = FB.game, s = FB.state, year = s.date.year;
            G.setPaused(true);
            G.auto.all = true; G.auto.style = 'first';
            FB.ui.closeModal();
            const captures = [
              { name:'season', turn:89, season:0, day:90 },
              { name:'year', turn:359, season:3, day:90 }
            ].map(function (stage) {
              s.turn = stage.turn;
              s.date = { year:year, season:stage.season, day:stage.day };
              G.passDay();
              return { name:stage.name, state:JSON.stringify(s),
                tournaments:JSON.stringify(s.tournaments || null),
                rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() };
            });
            return { captures:captures, profiles:Object.keys(FBDATA.marketDemandProfiles),
              shocks:Object.keys(FBDATA.marketShocks) };
          });
          // The campaign ran with the intended tables.
          if (rows === 'default') {
            expect(result.profiles).toEqual(['customary_demand']);
            expect(result.shocks).toEqual([]);
          } else {
            expect(result.profiles).toEqual(expect.arrayContaining(PROFILES));
            expect(result.shocks).toEqual(expect.arrayContaining(SHOCKS));
          }
          runs[rows] = result.captures.map(function (capture) {
            const state = JSON.parse(capture.state), keys = {};
            Object.keys(state).forEach(function (key) { keys[key] = sha(JSON.stringify(state[key])); });
            return { name:capture.name, rng:capture.rng, uid:capture.uid,
              stateBytes:Buffer.byteLength(capture.state, 'utf8'), sha256:sha(capture.state),
              tournaments:sha(capture.tournaments), keys:keys };
          });
          if (rows !== 'shipped') return;
          expect(runs.default, 'the default-row passes ran first').toBeTruthy();
          const listed = runs.shipped.map(function (after, index) {
            const before = runs.default[index];
            const entry = { name:after.name,
              changedKeys:Object.keys(Object.assign({}, before.keys, after.keys)).filter(function (key) {
                return before.keys[key] !== after.keys[key];
              }).sort() };
            ['rng', 'uid', 'stateBytes', 'sha256', 'tournaments'].forEach(function (field) {
              entry[field] = [before[field], after[field]];
            });
            return entry;
          });
          await testInfo.attach(id + '-pass-changes', {
            body:JSON.stringify(listed), contentType:'application/json'
          });
          console.log(JSON.stringify({ bookmark:id, passes:listed }));
          listed.forEach(function (entry) {
            expect(entry.changedKeys, id + ' ' + entry.name).toContain('market');
            expect(entry.sha256[1], id + ' ' + entry.name).not.toBe(entry.sha256[0]);
          });
        });
    }
  });
}
