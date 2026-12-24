'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/map_data.js', 'data/units.js', 'data/geographies.js',
  'js/climate.js', 'js/weather.js', 'js/armies.js', 'js/council.js', 'js/economy.js',
  'js/ui_panels.js', 'js/ui_misc.js', 'js/mods.js', 'js/world.js', 'css/style.css'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { startWarSafety } = require('../support/game/war-safety');

/* The weather forecast, county tooltips and route preview (docs/designs/
   war.md, Weather forecast and route days). The forecast is uncertain and
   narrowed by the stewardship of whoever keeps the player's stores; the
   county sheet states each weather kind's effects behind the shared
   Details disclosure; and the selected host's route shows the days today's
   weather adds. Nothing is simulated; every read is pure. */

test.describe.configure({ mode:'parallel' });

/* One kind per calendar season for every county of one climate zone,
   through the JSON mod path the zone's chances use. */
const STAGE_WEATHER = function (zoneId, kinds) {
  const zone = FB.climateZone(zoneId);
  const row = { name:zone.name, seasons:zone.seasons, weather:kinds.map(function (kind) {
    const chances = {}; chances[kind] = 1; return chances;
  }) };
  const candidate = { climateZones:{} };
  candidate.climateZones[zoneId] = row;
  FB.mods.apply(JSON.parse(JSON.stringify(candidate)));
  FB.weatherReset();
};

test('forecast accuracy follows the stores keeper’s skill and never changes results',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, ids = FB.world.provs.map(function (pr) { return pr.id; });
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const savedBefore = FB.save.serialize();
      const skills = [0, 4, 8, 12, 16, 20];
      const rows = skills.map(function (skill) {
        const right = [];
        let wrongOk = true, same = true;
        ids.forEach(function (id) {
          const truth = FB.weatherForecast(s, id, { certain:true });
          const f = FB.weatherForecast(s, id, { skill:skill });
          if (!truth) { if (f) same = false; return; }
          const t = FB.weatherKindAt(s, id, f.year, f.season);
          if (t !== truth.kind || f.year !== truth.year || f.season !== truth.season) same = false;
          if (f.accuracy >= 1) return;
          right.push(f.kind === truth.kind);
          if (f.kind !== truth.kind && !FB.weatherKind(f.kind)) wrongOk = false;
        });
        return { skill:skill, accuracy:FB.weatherForecastAccuracy(skill), right:right,
          rate:right.filter(Boolean).length / right.length, count:right.length,
          wrongOk:wrongOk, same:same };
      });
      let nested = true;
      for (let i = 1; i < rows.length; i++) {
        rows[i].right.forEach(function (ok, n) { if (rows[i - 1].right[n] && !ok) nested = false; });
      }
      const snapshot = JSON.stringify(ids.map(function (id) { return FB.weatherForecast(s, id); }));
      FB.weatherReset();
      const again = JSON.stringify(ids.map(function (id) { return FB.weatherForecast(s, id); }));
      return {
        rows:rows.map(function (r) {
          return { skill:r.skill, accuracy:r.accuracy, rate:r.rate, count:r.count, wrongOk:r.wrongOk, same:r.same };
        }),
        nested:nested, stable:snapshot === again,
        keeper:FB.weatherKeeper(s),
        pure:FB.getRngState() === rng && FB.getUidCounter() === uid &&
          FB.save.serialize() === savedBefore
      };
    });
    expect(result.rows[0].count).toBeGreaterThan(100);
    result.rows.forEach(function (row) {
      expect(row.same).toBe(true);
      expect(row.wrongOk).toBe(true);
      expect(Math.abs(row.rate - row.accuracy)).toBeLessThan(0.1);
    });
    expect(result.rows[0].accuracy).toBeCloseTo(0.6, 8);
    expect(result.rows[5].accuracy).toBeCloseTo(0.95, 8);
    expect(result.rows[5].rate).toBeGreaterThan(result.rows[0].rate + 0.2);
    // a better keeper never turns a right forecast wrong
    expect(result.nested).toBe(true);
    expect(result.stable).toBe(true);
    expect(result.pure).toBe(true);
  });

test('the outlook names the next two steps, the second less surely, follows the keeper’s skill and never changes results',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, ids = FB.world.provs.map(function (pr) { return pr.id; });
      const rng = FB.getRngState(), uid = FB.getUidCounter(), savedBefore = FB.save.serialize();
      const perSeason = FBDATA.dayWeather.steps, skills = [0, 4, 8, 12, 16, 20];
      function on(day) {
        return Object.assign({}, s, { date:Object.assign({}, s.date, { day:day }) });
      }
      // whether a kind of day can come up in a county's season
      function possible(id, kind, step) {
        const t = Math.floor(step / perSeason), season = t % 4;
        const days = FB.weatherKind(FB.weatherKindAt(s, id, Math.floor(t / 4), season)).days;
        const share = FB.climateZone(FB.climateZoneOf(id)).snowShare[season];
        return days[kind] > 0 || share > 0 && Object.keys(days).some(function (day) {
          return days[day] > 0 && FBDATA.dayWeatherKinds[day].asSnow === kind;
        });
      }
      // the last day of a season looks into the next one
      const dates = [1, 90].map(function (day) {
        const at = on(day), now = FB.dayWeatherStep(at.date);
        let shape = true;
        const rows = skills.map(function (skill) {
          const right = [[], []];
          let accuracy = null;
          ids.forEach(function (id) {
            const list = FB.dayWeatherOutlook(at, id, { skill:skill });
            if (list.length !== 2) { shape = false; return; }
            list.forEach(function (entry, n) {
              if (entry.step !== now + n + 1 || !possible(id, entry.kind, entry.step)) shape = false;
              right[n].push(entry.kind === FB.dayWeatherKindAt(at, id, entry.step));
            });
            const pair = [list[0].accuracy, list[1].accuracy];
            if (accuracy && (accuracy[0] !== pair[0] || accuracy[1] !== pair[1])) shape = false;
            accuracy = pair;
          });
          return { skill:skill, right:right, accuracy:accuracy, wanted:FB.weatherForecastAccuracy(skill),
            rate:right.map(function (list) { return list.filter(Boolean).length / list.length; }) };
        });
        let nested = true;
        for (let i = 1; i < rows.length; i++) {
          rows[i].right.forEach(function (list, n) {
            list.forEach(function (ok, k) { if (rows[i - 1].right[n][k] && !ok) nested = false; });
          });
        }
        return { shape:shape, nested:nested, rows:rows.map(function (row) {
          return { skill:row.skill, accuracy:row.accuracy, wanted:row.wanted, rate:row.rate };
        }) };
      });
      // day 1 is in the first step of a season and day 4 in the second
      const nearer = ids.every(function (id) {
        const far = FB.dayWeatherOutlook(on(1), id, { skill:4 })[1];
        const near = FB.dayWeatherOutlook(on(4), id, { skill:4 })[0];
        return far.step === near.step &&
          (far.kind !== FB.dayWeatherKindAt(s, id, far.step) || near.kind === far.kind);
      });
      function all(options) {
        return JSON.stringify(ids.map(function (id) { return FB.dayWeatherOutlook(s, id, options); }));
      }
      const own = all(), keeper = all({ skill:FB.weatherKeeper(s).skill });
      FB.weatherReset();
      const again = all();
      const pure = FB.getRngState() === rng && FB.getUidCounter() === uid && FB.save.serialize() === savedBefore;
      function mod(text) { FB.mods.apply(JSON.parse(text)); }
      function zone(weather) {
        mod('{"climateZones":{"northern_temperate":{"name":"Northern temperate",' +
          '"seasons":["spring","summer","autumn","winter"]' + weather + '}}}');
      }
      mod('{"weatherRules":{"outlookStepMult":0.5}}');
      const halved = FB.dayWeatherOutlook(s, ids[0], { skill:0 }).map(function (entry) { return entry.accuracy; });
      mod('{"weatherKinds":{"fair":{"name":"Fair","days":{"clear":1}}}}');
      zone(',"weather":[{"fair":1},{"fair":1},{"fair":1},{"fair":1}]');
      const sure = FB.dayWeatherOutlook(s, ids[0], { skill:0 }).map(function (entry) {
        return [entry.kind, entry.accuracy];
      });
      zone('');
      return { count:ids.length, dates:dates, nearer:nearer, keeper:own === keeper, stable:own === again,
        pure:pure, halved:halved, sure:sure, without:FB.dayWeatherOutlook(s, ids[0]) };
    });
    expect(result.count).toBeGreaterThan(100);
    result.dates.forEach(function (date) {
      expect(date.shape).toBe(true);
      // a better keeper never turns a right outlook wrong
      expect(date.nested).toBe(true);
      date.rows.forEach(function (row) {
        expect(row.accuracy[0]).toBeCloseTo(row.wanted, 8);
        expect(row.accuracy[1]).toBeCloseTo(row.wanted * 0.85, 8);
        expect(Math.abs(row.rate[0] - row.accuracy[0])).toBeLessThan(0.1);
        expect(Math.abs(row.rate[1] - row.accuracy[1])).toBeLessThan(0.1);
      });
    });
    // what was right for the second step stays right when it is the next one
    expect(result.nearer).toBe(true);
    expect(result.keeper).toBe(true);
    expect(result.stable).toBe(true);
    expect(result.pure).toBe(true);
    expect(result.halved[0]).toBeCloseTo(0.6, 8);
    expect(result.halved[1]).toBeCloseTo(0.3, 8);
    // where only one kind can come up the outlook is certain
    expect(result.sure).toEqual([['clear', 1], ['clear', 1]]);
    expect(result.without).toEqual([]);
  });

test('the county sheet shows the outlook on two lines with their days, and follows the step while days pass',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const pid = await page.evaluate(function () {
      const s = FB.state;
      FB.game.setPaused(true);
      s.player.retainers = []; s.player.familyOffices = {};
      s.armies = []; // a host's card reads the outlook too
      Object.assign(s.date, { season:0, day:1 });
      const found = FB.world.provs.filter(function (pr) {
        return !pr.wasteland && [1, 4, 90].every(function (day) {
          const at = Object.assign({}, s, { date:Object.assign({}, s.date, { day:day }) });
          return FB.dayWeatherOutlook(at, pr.id).every(function (entry) { return entry.accuracy < 1; });
        });
      })[0].id;
      FB.ui.selectProvince(found);
      // The pause asked for an ordinary refresh; let it be drawn before the ticks.
      return new Promise(function (resolve) {
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          const outlook = FB.dayWeatherOutlook;
          window.__outlookReads = 0;
          FB.dayWeatherOutlook = function (state, id, options) {
            window.__outlookReads++;
            return outlook(state, id, options);
          };
          resolve(found);
        }); });
      });
    });
    const card = page.locator('#tab-prov [data-county-outlook-card="' + pid + '"]');
    const lines = card.locator('[data-county-outlook] [data-weather-outlook]');
    const effects = card.locator('[data-weather-outlook-effects]');
    async function shows(days) {
      const wanted = await page.evaluate(function (id) {
        return FB.dayWeatherOutlook(FB.state, id).map(function (entry) {
          const march = FBDATA.dayWeatherKinds[entry.kind].marchMult || 1, change = Math.round((1 / march - 1) * 100);
          return { name:FBDATA.dayWeatherKinds[entry.kind].name,
            march:change ? 'march speed ' + (change > 0 ? '+' : '−') + Math.abs(change) + '%' : 'no effect on march' };
        });
      }, pid);
      expect(wanted.length).toBe(2);
      await expect(lines).toHaveText([days[0] + ': ' + wanted[0].name + ' 60% chance',
        days[1] + ': ' + wanted[1].name + ' 51% chance']);
      await expect(effects).toHaveText([new RegExp(wanted[0].march.replace('+', '\\+')),
        new RegExp(wanted[1].march.replace('+', '\\+'))]);
    }
    // The refresh is drawn in the next frame; the second frame is after it.
    async function liveTick(date) {
      return page.evaluate(function (next) {
        Object.assign(FB.state.date, next);
        const rng = FB.getRngState(), reads = window.__outlookReads;
        FB.ui.refresh({ liveTick:true });
        return new Promise(function (resolve) {
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            resolve({ reads:window.__outlookReads - reads, pure:FB.getRngState() === rng });
          }); });
        });
      }, date);
    }
    await expect(card.locator('.land-kv > span')).toHaveText('Next days');
    await shows(['Spring 4 to 5', 'Spring 6 to 8']);
    await expect(card.locator('[data-weather-outlook-keeper]')).toContainText('No one keeps your stores');
    // a day inside the step reads nothing, a new step moves the lines on
    expect(await liveTick({ day:2 })).toEqual({ reads:0, pure:true });
    await shows(['Spring 4 to 5', 'Spring 6 to 8']);
    expect(await liveTick({ day:4 })).toEqual({ reads:1, pure:true });
    await shows(['Spring 6 to 8', 'Spring 9 to 10']);
    // the last days of a season look into the next one
    expect(await liveTick({ day:90 })).toEqual({ reads:1, pure:true });
    await shows(['Summer 1 to 3', 'Summer 4 to 5']);

    // the row goes while no weather of the day is ahead and a live tick brings it back
    await page.evaluate(function () {
      window.__days = {};
      Object.keys(FBDATA.weatherKinds).forEach(function (id) {
        window.__days[id] = FBDATA.weatherKinds[id].days;
        delete FBDATA.weatherKinds[id].days;
      });
      FB.weatherReset();
      FB.state.date.day = 1;
      FB.ui.refresh();
    });
    await expect(card).toBeHidden();
    await page.evaluate(function () {
      Object.keys(window.__days).forEach(function (id) { FBDATA.weatherKinds[id].days = window.__days[id]; });
      FB.weatherReset();
    });
    expect((await liveTick({ day:4 })).pure).toBe(true);
    await expect(card).toBeVisible();
    await shows(['Spring 6 to 8', 'Spring 9 to 10']);
  });

test('the household steward or the council treasurer sets the forecast skill',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, ids = FB.world.provs.map(function (pr) { return pr.id; });
      s.player.retainers = []; s.player.familyOffices = {};
      const none = FB.weatherKeeper(s);
      const noneRate = ids.filter(function (id) {
        const f = FB.weatherForecast(s, id);
        return f && f.accuracy < 1;
      }).length;
      const skillOf = function (c) { return FB.skillSnapshot(s, c, 'ste'); };
      // a household steward
      const steward = s.chars[Object.keys(s.chars).sort().filter(function (id) {
        return !s.chars[id].dead && id !== s.player.charId;
      })[0]];
      steward.skills = Object.assign({}, steward.skills, { ste:14 });
      s.player.retainers.push({ charId:steward.id, office:'steward', pay:2, startedTurn:s.turn, unpaid:0 });
      const household = FB.weatherKeeper(s);
      const multi = ids.filter(function (id) {
        const f = FB.weatherForecast(s, id);
        return f && f.accuracy < 1;
      })[0];
      function readSheet() {
        FB.game.setPaused(true);
        FB.ui.selectProvince(multi);
        FB.ui.refresh();
        const keeper = document.querySelector('[data-county-forecast-keeper="' + multi + '"]');
        const sure = document.querySelector('[data-county-forecast-confidence="' + multi + '"]');
        return { keeper:keeper ? keeper.textContent : null, sure:sure ? sure.textContent : null };
      }
      const noneSheet = (function () {
        const keep = s.player.retainers; s.player.retainers = [];
        const out = readSheet();
        s.player.retainers = keep;
        return out;
      })();
      const householdSheet = readSheet();
      const householdAccuracy = FB.weatherForecast(s, multi).accuracy;
      const fromSteward = ids.map(function (id) {
        const a = FB.weatherForecast(s, id), b = FB.weatherForecast(s, id, { skill:household.skill });
        return !a ? !b : a.kind === b.kind && a.accuracy === b.accuracy;
      }).every(Boolean);
      // the council treasurer comes first when a realm keeps one
      const rid = Object.keys(s.realms).sort().filter(function (id) {
        if (id === 'player' || !s.realms[id].alive) return false;
        const c = FB.realmRulerCharacterSnapshot(s, id);
        return !!c && !c.dead;
      })[0];
      const ruler = FB.realmRulerCharacterSnapshot(s, rid);
      const seatAsked = [];
      FB.councilDecisionSeat = function (state, role) {
        seatAsked.push(role);
        return { id:'treasurer', holderId:rid, effective:true };
      };
      const council = FB.weatherKeeper(s);
      const councilSheet = readSheet();
      const councilAccuracy = FB.weatherForecast(s, multi).accuracy;
      return {
        sheets:{ none:noneSheet, household:householdSheet, council:councilSheet,
          householdAccuracy:householdAccuracy, councilAccuracy:councilAccuracy },
        none:none, noneCount:noneRate, household:household, council:council,
        stewardSkill:skillOf(steward), rulerSkill:skillOf(ruler), stewardId:steward.id,
        rulerId:ruler.id, fromSteward:fromSteward, seatAsked:seatAsked,
        accuracy:{ none:FB.weatherForecastAccuracy(none.skill),
          household:FB.weatherForecastAccuracy(household.skill),
          council:FB.weatherForecastAccuracy(council.skill) }
      };
    });
    expect(result.noneCount).toBeGreaterThan(100);
    expect(result.none).toEqual({ source:'none', charId:null, skill:0 });
    expect(result.household.source).toBe('household');
    expect(result.household.charId).toBe(result.stewardId);
    expect(result.household.skill).toBe(result.stewardSkill);
    // the base skill of 14 plus the steward's traits, which may add or subtract
    expect(result.household.skill).toBeGreaterThan(8);
    expect(result.fromSteward).toBe(true);
    expect(result.seatAsked).toContain('market');
    expect(result.council.source).toBe('council');
    expect(result.council.charId).toBe(result.rulerId);
    expect(result.council.skill).toBe(result.rulerSkill);
    // the county sheet says who keeps the stores and how sure the forecast is
    expect(result.sheets.none.keeper).toContain('No one keeps your stores');
    expect(result.sheets.none.sure).toBe('60% chance');
    expect(result.sheets.household.keeper).toContain('Your household steward keeps the stores');
    expect(result.sheets.household.keeper).toContain('(Stewardship ' + result.household.skill + ')');
    expect(result.sheets.household.sure).toBe(Math.round(result.sheets.householdAccuracy * 100) + '% chance');
    expect(result.sheets.council.keeper).toContain('Your council’s treasurer keeps the stores');
    expect(result.sheets.council.sure).toBe(Math.round(result.sheets.councilAccuracy * 100) + '% chance');
    expect(result.accuracy.household).toBeGreaterThan(result.accuracy.none);
    expect(result.accuracy.council).toBeGreaterThanOrEqual(result.accuracy.none);
  });

[
  { name:'desktop', width:1505, height:900 },
  { name:'phone', width:390, height:844 }
].forEach(function (viewport) {
  test('county tooltips state the weather effects on ' + viewport.name,
    async function ({ page }, testInfo) {
      await page.setViewportSize({ width:viewport.width, height:viewport.height });
      await openGame(page, testInfo);
      await startDeterministicGame(page);
      const staged = await page.evaluate(function (source) {
        const s = FB.state, pid = s.player.provinceId;
        const zoneId = FB.climateZoneOf(pid);
        const stage = new Function('return ' + source)();
        const now = s.date.season, next = (now + 1) % 4;
        const kinds = ['fair', 'fair', 'fair', 'fair'];
        kinds[now] = 'wet'; kinds[next] = 'storms';
        stage(zoneId, kinds);
        s.player.retainers = []; s.player.familyOffices = {};
        const rng = FB.getRngState(), uid = FB.getUidCounter();
        FB.game.setPaused(true);
        FB.ui.selectProvince(pid);
        FB.ui.refresh();
        return {
          pid:pid, today:FB.weatherAt(s, pid), next:FB.weatherForecast(s, pid),
          textWet:FB.weatherEffectsText(s, 'wet'), textStorms:FB.weatherEffectsText(s, 'storms'),
          textFair:FB.weatherEffectsText(s, 'fair'), textDrought:FB.weatherEffectsText(s, 'drought'),
          frostNoSnow:FB.weatherEffectsText(s, 'hard_frost'),
          frostSteppe:FB.weatherEffectsText(s, 'hard_frost', { zone:'steppe', season:3 }),
          key:['drought', 'fair', 'wet', 'storms', 'hard_frost'].map(function (id) {
            return FB.weatherEffectParts(s, id, { battle:false }).slice(0, 2).join(', ');
          }),
          vary:['drought', 'fair', 'wet', 'storms', 'hard_frost'].map(function (id) {
            return FB.weatherEffectsVary(id);
          }),
          day:FB.dayWeatherText(s, pid), dayText:FB.dayWeatherEffectsText(s, pid),
          pure:FB.getRngState() === rng && FB.getUidCounter() === uid
        };
      }, STAGE_WEATHER.toString());
      expect(staged.today).toBe('wet');
      expect(staged.next.kind).toBe('storms');
      expect(staged.next.accuracy).toBe(1);
      // march, supply and battles are the averages of a usual season's days
      expect(staged.textWet).toContain('march speed −22%');
      expect(staged.textWet).toContain('in battle −11%');
      expect(staged.textStorms).toContain('march speed −15%');
      expect(staged.textStorms).toContain('in battle −15%');
      // an average that its days hardly move is left out
      expect(staged.textFair).toBe('harvest +5%');
      expect(staged.textDrought).toBe('harvest −25%, supply use +10%, water −40%, grazing −40%');
      // snow adds to the supply of a hard frost where it falls and slows marches where it lies
      expect(staged.frostNoSnow).toContain('supply use +13%');
      expect(staged.frostNoSnow).not.toContain('march');
      expect(staged.frostSteppe).toContain('supply use +15%');
      expect(staged.frostSteppe).toContain('march speed −12%');
      expect(staged.key).toEqual(['harvest −25%, supply use +10%', 'harvest +5%', 'march speed −22%, harvest −15%',
        'march speed −15%, no tournaments', 'harvest −10%, supply use +13%']);
      expect(staged.vary).toEqual([false, false, true, true, true]);
      expect(staged.textWet).toContain('harvest −15%');
      expect(staged.textWet).toContain('water +20%');
      expect(staged.textStorms).toContain('no tournaments');
      expect(staged.pure).toBe(true);
      const pid = staged.pid;
      const card = page.locator('[data-county-weather-card="' + pid + '"]');
      const forecastCard = page.locator('[data-county-forecast-card="' + pid + '"]');
      await expect(card.locator('[data-county-weather]')).toHaveText('Wet');
      await expect(forecastCard.locator('[data-county-forecast-confidence]')).toHaveText('100% chance');
      const effects = page.locator('[data-county-weather-effects="' + pid + '"]');
      const forecastEffects = page.locator('[data-county-forecast-effects="' + pid + '"]');
      await expect(effects).toContainText('march speed −22%, harvest −15%');
      await expect(forecastEffects).toContainText('no tournaments');
      await expect(page.locator('[data-county-weather-average="' + pid + '"]')).toContainText('averages over the season');
      const todayCard = page.locator('[data-county-today-card="' + pid + '"]');
      expect(staged.dayText).toContain('march ');
      await expect(todayCard.locator('[data-county-today]')).toHaveText(staged.day);
      await expect(todayCard.locator('[data-county-today-effects]')).toHaveText(staged.dayText);
      await expect(page.locator('[data-county-forecast-keeper="' + pid + '"]'))
        .toContainText('the forecast is certain');
      if (viewport.name === 'desktop') {
        await card.locator('.land-kv').hover();
        await expect(page.locator('#tooltip')).toBeVisible();
        await expect(page.locator('#tooltip')).toContainText('harvest −15%');
        await forecastCard.locator('.land-kv').hover();
        await expect(page.locator('#tooltip')).toContainText('no tournaments');
        await expect(page.locator('#tooltip')).toContainText('the forecast is certain');
        await todayCard.locator('.land-kv').hover();
        await expect(page.locator('#tooltip')).toContainText(staged.dayText);
        await page.locator('[data-county-outlook-card="' + pid + '"] .land-kv').hover();
        await expect(page.locator('#tooltip')).toContainText('the outlook is a rough guess');
      } else {
        for (const which of ['today', 'outlook', 'weather', 'forecast']) {
          const info = page.locator('[data-county-' + which + '-card="' + pid + '"] .settcard-info');
          const details = page.locator('[data-county-' + which + '-details="' + pid + '"]');
          await expect(details).toHaveClass(/hidden/);
          await info.dispatchEvent('click');
          await expect(info).toHaveAttribute('aria-expanded', 'true');
          await expect(details).not.toHaveClass(/hidden/);
          await expect(details).toContainText(
            { today:staged.dayText, outlook:'the outlook is a rough guess', weather:'harvest −15%',
              forecast:'no tournaments' }[which]);
          await info.dispatchEvent('click');
          await expect(details).toHaveClass(/hidden/);
        }
      }
    });
});

test('the route preview adds the days today’s weather costs', async function ({ page }, testInfo) {
  await startWarSafety(page, testInfo);
  const staged = await page.evaluate(function (source) {
    const s = FB.state, host = FB.playerHost(s), home = host.at;
    const stage = new Function('return ' + source)();
    const zoneId = FB.climateZoneOf(home);
    // one factor for a whole wet season and none for a fair one, so that
    // rounding adds no day to a fair route
    Object.keys(FBDATA.dayWeatherKinds).forEach(function (id) {
      delete FBDATA.dayWeatherKinds[id].marchMult;
    });
    delete FBDATA.dayWeatherKinds.snow.lying.marchMult;
    FBDATA.weatherKinds.wet.marchMult = 1.35;
    function landRoute(id) {
      const pr = FB.world.byId[id];
      if (!pr || pr.wasteland) return null;
      const path = FB.findPath(home, id);
      if (!path || path.length < 3 || path.length > 5) return null;
      let from = home;
      for (let i = 0; i < path.length; i++) {
        const next = FB.world.byId[path[i]];
        if (!next || next.wasteland || FB.waterCrossing(from, path[i])) return null;
        from = path[i];
      }
      return path;
    }
    const candidates = FB.world.provs.map(function (pr) { return pr.id; }).sort().filter(function (id) {
      return !!landRoute(id);
    }).slice(0, 14);
    const rng = FB.getRngState(), uid = FB.getUidCounter();
    // keep the destinations whose cheapest route is the same dry and wet,
    // so a leg-by-leg comparison describes the route the host takes
    stage(zoneId, ['fair', 'fair', 'fair', 'fair']);
    const dryPaths = {};
    candidates.forEach(function (id) {
      const plan = FB.armyOrderPlan(s, host, id);
      if (plan.ok) dryPaths[id] = JSON.stringify(plan.path);
    });
    stage(zoneId, ['wet', 'wet', 'wet', 'wet']);
    const dests = candidates.filter(function (id) {
      const plan = FB.armyOrderPlan(s, host, id);
      return plan.ok && dryPaths[id] === JSON.stringify(plan.path);
    });
    function legs(plan) {
      let from = host.at;
      return plan.path.map(function (to) {
        const days = FB.armyLegQuote(s, host, from, to).totalDays;
        from = to;
        return days;
      });
    }
    function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
    stage(zoneId, ['fair', 'fair', 'fair', 'fair']);
    const fairPlan = FB.armyOrderPlan(s, host, dests[0]);
    const fairLegs = legs(fairPlan);
    stage(zoneId, ['wet', 'wet', 'wet', 'wet']);
    const wetPlan = FB.armyOrderPlan(s, host, dests[0]);
    const wetLegs = legs(Object.assign({}, wetPlan, { path:fairPlan.path }));
    FB.game.setPaused(true);
    FB.selectArmy(host.id);
    FB.ui.selectProvince(dests[0]);
    FB.ui.refresh();
    const out = {
      dest:dests[0], second:dests[1], count:dests.length,
      fair:{ days:fairPlan.totalDays, weather:fairPlan.weatherDays, path:fairPlan.path },
      wet:{ days:wetPlan.totalDays, weather:wetPlan.weatherDays, path:wetPlan.path },
      samePath:JSON.stringify(wetPlan.path) === JSON.stringify(fairPlan.path),
      fairSum:sum(fairLegs), wetSum:sum(wetLegs),
      pure:FB.getRngState() === rng && FB.getUidCounter() === uid,
      armyRoutePreview:typeof FB.armyRoutePreview
    };
    return out;
  }, STAGE_WEATHER.toString());
  expect(staged.count).toBeGreaterThan(1);
  expect(staged.armyRoutePreview).toBe('function');
  expect(staged.pure).toBe(true);
  // fair weather has no march factor: no extra days
  expect(staged.fair.weather).toBe(0);
  expect(staged.fair.days).toBe(staged.fairSum);
  // wet ground adds days, and exactly the leg-by-leg difference on the route taken
  expect(staged.samePath).toBe(true);
  expect(staged.wet.weather).toBeGreaterThan(0);
  expect(staged.wet.days).toBe(staged.wetSum);
  expect(staged.wet.weather).toBe(staged.wetSum - staged.fairSum);
  expect(staged.wet.days).toBe(staged.fair.days + staged.wet.weather);

  // the Land tab's host card shows the whole march and the days weather adds
  const row = page.locator('[data-host-route-preview="' + staged.dest + '"]');
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute('data-route-days', String(staged.wet.days));
  await expect(row).toHaveAttribute('data-route-weather-days', String(staged.wet.weather));
  await expect(row).toContainText('about ' + staged.wet.days + ' days, ' + staged.wet.weather +
    ' of them added by the weather');
  const fairRow = await page.evaluate(function (input) {
    // a second county, planned under fair weather: no weather days are mentioned
    const stage = new Function('return ' + input.source)();
    stage(FB.climateZoneOf(FB.playerHost(FB.state).at), ['fair', 'fair', 'fair', 'fair']);
    FB.ui.selectProvince(input.second);
    FB.ui.refresh();
    const el = document.querySelector('[data-host-route-preview="' + input.second + '"]');
    return el ? { text:el.textContent, days:el.getAttribute('data-route-days'),
      weather:el.getAttribute('data-route-weather-days') } : null;
  }, { second:staged.second, source:STAGE_WEATHER.toString() });
  expect(fairRow).not.toBeNull();
  expect(fairRow.weather).toBe('0');
  expect(fairRow.text).toMatch(/about \d+ days$/);
  expect(fairRow.text).not.toContain('weather');
});
