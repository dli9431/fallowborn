'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/climate.js', 'data/map_data.js', 'js/climate.js', 'js/weather.js',
  'js/armies.js', 'js/logistics.js', 'js/save.js', 'js/mods.js', 'js/ui_panels.js'
]);
const { test, expect } = require('../support/fixture');
const { startWarSafety } = require('../support/game/war-safety');

/* A march follows the weather of each day (docs/designs/war.md, Movement). The
   player's host marches one land leg out of its home county, in one kind of day
   that holds for the whole leg or through the changing days of a wet season.
   Only the army tick runs, never a whole game day. */

test.describe.configure({ mode:'parallel' });

async function stageMarch(page, testInfo) {
  await startWarSafety(page, testInfo);
  await page.evaluate(function () {
    const s = FB.state, home = FB.playerHost(s).at;
    const goal = Object.keys(FB.world.adj[home]).sort().filter(function (id) {
      return !FB.world.byId[id].wasteland && !FB.waterCrossing(home, id);
    })[0];
    if (!goal) throw new Error('The home county needs a land neighbour');
    s.owner[goal] = 'player'; s.holder[goal] = 'player';
    FB.invalidateRealmCache();
    // eight days a leg on any ground, so the leg is a whole number of days
    FB.armyMarchDays = function () { return 8; };
    FBDATA.balance.terrainMarchMult[FB.world.byId[goal].terrain] = 1;
    const zone = FB.climateZoneOf(goal), model = JSON.stringify(FB.playerHost(s));
    window.e2eMarch = {
      home:home, goal:goal,
      // the leg in ordinary weather, from the rules
      clock:8 * FB.landRouteUnits(home, goal),
      // one weather kind in every season; days, when given, are its only chances
      weather:function (kind, days) {
        const row = {}; row[kind] = 1;
        const zones = {};
        [zone, FB.climateZoneOf(home)].forEach(function (id) {
          zones[id] = { name:'Staged', seasons:['spring', 'summer', 'autumn', 'winter'],
            weather:[row, row, row, row] };
        });
        FB.mods.apply(JSON.parse(JSON.stringify({ climateZones:zones })));
        if (days) FBDATA.weatherKinds[kind].days = days;
        FB.weatherReset();
      },
      // hosts at home, ordered by hand to the goal
      order:function (ids) {
        const s = FB.state;
        s.armies = ids.map(function (id) {
          return Object.assign(JSON.parse(model), { id:id, at:home, from:home, path:[], goal:null, moveLeft:0 });
        });
        s.armies.forEach(function (host) {
          if (!FB.orderArmy(s, host, goal) || host.path.length !== 1) throw new Error('Expected a march of one leg');
          host.manual = 1;
        });
        return s.armies;
      },
      day:function () {
        const s = FB.state;
        s.turn++;
        Object.keys(s.realms).forEach(function (id) { s.armyDown[id] = s.turn; });
        s.armies.forEach(function (host) { host.supply = 100; });
        FB.armyTick(s);
      },
      // days until the first host has arrived
      arrive:function () {
        let days = 0;
        while (FB.state.armies[0].at !== goal && days < 80) { this.day(); days++; }
        return days;
      }
    };
  });
}

test('a leg takes its usual days in ordinary weather, longer in rain and snow, and a sea leg ignores the weather',
  async function ({ page }, testInfo) {
    await stageMarch(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eMarch, s = FB.state, kinds = FBDATA.dayWeatherKinds;
      const factors = {}, days = {}, clocks = {}, quotes = {};
      Object.keys(kinds).forEach(function (kind) {
        const only = {}; only[kind] = 1;
        X.weather('fair', only);
        factors[kind] = kinds[kind].marchMult;
        const host = X.order(['e2e_host'])[0];
        clocks[kind] = host.moveLeft;
        quotes[kind] = FB.armyLegQuote(s, host, X.home, X.goal).totalDays;
        days[kind] = X.arrive();
      });
      // days without a factor of their own: the clock loses one a day and stays whole
      delete kinds.clear.marchMult;
      X.weather('fair', { clear:1 });
      const plain = X.order(['e2e_host'])[0], ticks = [plain.moveLeft];
      while (plain.at !== X.goal && ticks.length < 80) { X.day(); ticks.push(plain.moveLeft); }
      // the season's own factor still counts, once
      FBDATA.weatherKinds.fair.marchMult = 2;
      X.weather('fair', { clear:1 });
      X.order(['e2e_host']);
      const seasonDays = X.arrive();
      delete FBDATA.weatherKinds.fair.marchMult;
      // the same road as a sea crossing, in the rain
      X.weather('fair', { rain:1 });
      const sailing = X.order(['e2e_host'])[0], crossing = FB.waterCrossing;
      FB.waterCrossing = function () { return 'narrow'; };
      let sea;
      try {
        sailing.moveLeft = 4;
        const left = FB.armyLegDaysLeft(s, sailing);
        X.day();
        sea = { left:left, after:sailing.moveLeft };
      } finally { FB.waterCrossing = crossing; }
      return { clock:X.clock, factors:factors, days:days, clocks:clocks, quotes:quotes,
        ticks:ticks, seasonDays:seasonDays, sea:sea };
    });
    const clock = result.clock;
    Object.keys(result.factors).forEach(function (kind) {
      const wanted = Math.max(1, Math.round(clock * result.factors[kind]));
      expect(result.clocks[kind], kind).toBe(clock);
      expect(result.days[kind], kind).toBe(wanted);
      // a season of this kind of day alone: the quote is exact
      expect(result.quotes[kind], kind).toBe(wanted);
    });
    expect(result.days.rain).toBeGreaterThan(clock);
    expect(result.days.snow).toBeGreaterThan(clock);
    expect(result.ticks).toEqual(Array.from({ length:clock + 1 }, function (_, i) { return clock - i; }));
    expect(result.seasonDays).toBe(clock * 2);
    expect(result.sea).toEqual({ left:4, after:3 });
  });

test('hosts on one road arrive together through changing weather, and saved marches arrive after a load',
  async function ({ page }, testInfo) {
    await stageMarch(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eMarch, kinds = FBDATA.dayWeatherKinds;
      X.weather('wet');
      FB.state.date.day = 1;
      let hosts = X.order(['e2e_first', 'e2e_second']);
      // a long road, so that the weather turns on the way
      hosts.forEach(function (host) { host.moveLeft = 30; });
      const seen = {}, early = [];
      let left = 30, wanted = 0, days = 0, saved = null;
      // the rule written out: what is left ends the leg once under half a day's march
      for (let day = 1; day <= 80; day++) {
        const at = Object.assign({}, FB.state, { date:Object.assign({}, FB.state.date, { day:day }) });
        const kind = FB.dayWeatherAt(at, X.goal), share = 1 / kinds[kind].marchMult;
        seen[kind] = true;
        left = Math.round((left - share) * 1000) / 1000;
        wanted = day;
        if (left * 2 < share) break;
      }
      while (hosts[0].at !== X.goal && days < 80) {
        X.day(); days++;
        FB.state.date.day++;
        if (hosts[0].at !== hosts[1].at || hosts[0].moveLeft !== hosts[1].moveLeft) early.push(days);
        if (days === 5) {
          // save and load on the road: the clock keeps its fraction
          const before = hosts[0].moveLeft;
          FB.save.restore(JSON.parse(FB.save.serialize()));
          hosts = FB.state.armies;
          saved = { same:hosts[0].moveLeft === before, whole:before === Math.round(before) };
        }
      }
      const together = { days:days, wanted:wanted, early:early, kinds:Object.keys(seen).length,
        saved:saved, idle:hosts.map(function (host) { return host.moveLeft; }) };

      // a save from before: a whole clock that was quoted with the season's weather
      FB.state.date.day = 1;
      X.order(['e2e_old'])[0].moveLeft = 5;
      FB.save.restore(JSON.parse(FB.save.serialize()));
      const loaded = FB.state.armies[0].moveLeft, oldDays = X.arrive();
      return { together:together, loaded:loaded, oldDays:oldDays, arrived:FB.state.armies[0].at === X.goal };
    });
    expect(result.together.kinds).toBeGreaterThan(1);
    expect(result.together.early).toEqual([]);
    expect(result.together.days).toBe(result.together.wanted);
    expect(result.together.saved).toEqual({ same:true, whole:false });
    expect(result.together.idle).toEqual([0, 0]);
    expect(result.loaded).toBe(5);
    expect(result.arrived).toBe(true);
    expect(result.oldDays).toBeGreaterThanOrEqual(4);
    expect(result.oldDays).toBeLessThanOrEqual(8);
  });

test('the host card names today’s weather while it slows the host or raises its supply use, and follows the days',
  async function ({ page }, testInfo) {
    await stageMarch(page, testInfo);
    const names = await page.evaluate(function () {
      const X = window.e2eMarch;
      X.weather('fair', { rain:1 });
      const host = X.order(['e2e_host'])[0];
      FB.selectArmy(host.id);
      FB.ui.showTab('prov');
      FB.ui.selectProvince(X.home);
      FB.ui.refresh();
      return { home:FB.world.byId[X.home].name, goal:FB.world.byId[X.goal].name };
    });
    const row = page.locator('#tab-prov [data-host-weather="e2e_host"]');
    await expect(row).toBeVisible();
    await expect(row.locator('span')).toHaveText('Weather today');
    await expect(row.locator('b')).toHaveText('Rain in ' + names.goal + ': march speed -29%');

    // the weather turns while the card stays open
    async function turn(kind, day, standing) {
      return page.evaluate(function (next) {
        const X = window.e2eMarch, only = {}, host = FB.state.armies[0]; only[next.day] = 1;
        X.weather(next.kind, only);
        if (next.standing) { host.path = []; host.goal = null; host.moveLeft = 0; }
        const rng = FB.getRngState(), card = document.getElementById('land-war-card');
        FB.ui.refresh({ liveTick:true });
        return new Promise(function (resolve) {
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            resolve({ pure:FB.getRngState() === rng, kept:document.contains(card) });
          }); });
        });
      }, { kind:kind, day:day, standing:!!standing });
    }
    const quiet = { pure:true, kept:true };
    // snow slows the march and raises the use where the host stands
    expect(await turn('fair', 'snow')).toEqual(quiet);
    await expect(row.locator('b')).toHaveText('Snow in ' + names.goal + ': march speed -29%; Snow in ' +
      names.home + ': supply use +8%');
    // frost makes the road better, so only the supply is named
    expect(await turn('fair', 'frost')).toEqual(quiet);
    await expect(row.locator('b')).toHaveText('Frost in ' + names.home + ': supply use +30%');
    // a clear day costs nothing
    expect(await turn('fair', 'clear')).toEqual(quiet);
    await expect(row).toBeHidden();
    // in a drought it is the season that costs, on a clear day too
    expect(await turn('drought', 'clear')).toEqual(quiet);
    await expect(row).toBeVisible();
    await expect(row.locator('b')).toHaveText('Drought in ' + names.home + ': supply use +10%');
    // rain slows only a host on the road
    expect(await turn('fair', 'rain', true)).toEqual(quiet);
    await expect(row).toBeHidden();
  });

test('snow on the ground slows a march on the clear and frost days after it fell, and the texts say so',
  async function ({ page }, testInfo) {
    await stageMarch(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eMarch, s = FB.state, kinds = FBDATA.dayWeatherKinds, out = {};
      ['clear', 'frost'].forEach(function (kind) {
        // all rain falls as snow, and between the falls it stays on the ground
        const only = { rain:1 }; only[kind] = 1;
        X.weather('fair', only);
        [X.home, X.goal].forEach(function (id) {
          FBDATA.climateZones[FB.climateZoneOf(id)].snowShare = [1, 1, 1, 1];
        });
        FB.weatherReset();
        let day = 1;
        for (; day <= 90; day++) {
          s.date.day = day;
          if (FB.dayWeatherAt(s, X.goal) === kind && FB.snowLiesAt(s, X.goal) === 'snow') break;
        }
        const factor = FB.weatherFactor(s, X.goal, 'marchMult');
        const host = X.order(['e2e_host'])[0], clock = host.moveLeft;
        const text = FB.armyWeatherText(s, host), sheet = FB.dayWeatherEffectsText(s, X.goal);
        const alone = FB.dayWeatherKindEffectsText(s, kind);
        FB.ui.showTab('prov');
        FB.ui.selectProvince(X.goal);
        const hint = document.querySelector('#tab-prov [data-weather-outlook-ground]');
        const ground = hint ? hint.textContent : null;
        const expected = FB.weatherExpectedAt(s, X.goal, s.date.year, s.date.season, 'marchMult');
        X.day();
        out[kind] = { day:day, factor:factor, own:kinds[kind].marchMult, snow:kinds.snow.marchMult,
          clock:clock, left:host.moveLeft, text:text, sheet:sheet, alone:alone, ground:ground, expected:expected };
      });
      // without snow the outlook has nothing to add
      X.weather('fair', { clear:1 });
      FB.ui.refresh();
      return { bare:FB.lyingWeatherText(s, X.goal), goal:FB.world.byId[X.goal].name, lying:kinds.snow.lying.marchMult, rows:out };
    });
    expect(result.lying).toBe(1.25);
    Object.keys(result.rows).forEach(function (kind) {
      const row = result.rows[kind];
      expect(row.day, kind + ' with snow on the ground').toBeLessThanOrEqual(90);
      expect(row.factor, kind).toBeCloseTo(row.own * 1.25, 9);
      // slower than an ordinary day, better than a day of snowfall
      expect(row.factor, kind).toBeGreaterThan(1);
      expect(row.factor, kind).toBeLessThan(row.snow);
      expect(row.left, kind).toBeCloseTo(Math.round((row.clock - 1 / row.factor) * 1000) / 1000, 9);
      // the quote counts the snow on the ground among its usual days
      expect(row.expected, kind).toBeGreaterThan((row.own + row.snow) / 2);
      expect(row.ground, kind).toBe('Snow on the ground: march speed -20% on top, until more falls or it thaws.');
    });
    expect(result.bare).toBe('');
    expect(result.rows.clear.text).toContain('Clear · Snow on the ground in ' + result.goal + ': march speed -14%');
    expect(result.rows.clear.sheet).toBe('march speed -14%');
    expect(result.rows.clear.alone).toBe('march speed +8%');
    expect(result.rows.frost.text).toContain('Frost · Snow on the ground in ' + result.goal + ': march speed -11%');
    expect(result.rows.frost.sheet).toBe('march speed -11%, supply use +30%');
    expect(result.rows.frost.alone).toBe('march speed +11%, supply use +30%');
  });

test('the host card shows the outlook where the host stands and in the next county on its road, and follows both',
  async function ({ page }, testInfo) {
    await stageMarch(page, testInfo);
    const names = await page.evaluate(function () {
      const X = window.e2eMarch, s = FB.state;
      s.player.retainers = []; s.player.familyOffices = {};
      Object.assign(s.date, { season:0, day:1 });
      X.weather('fair', { rain:1, clear:1 });
      FB.selectArmy(X.order(['e2e_host'])[0].id);
      FB.ui.showTab('prov');
      FB.ui.selectProvince(X.home);
      FB.ui.refresh();
      return { homeId:X.home, goalId:X.goal, home:FB.world.byId[X.home].name, goal:FB.world.byId[X.goal].name };
    });
    const box = page.locator('#tab-prov [data-host-outlook="e2e_host"]');
    const rows = box.locator('[data-host-outlook-place]');
    async function shows(id, place, days) {
      const list = await page.evaluate(function (pid) {
        return FB.dayWeatherOutlook(FB.state, pid).map(function (entry) {
          return FBDATA.dayWeatherKinds[entry.kind].name + ' ' + Math.round(entry.accuracy * 100) + '% chance';
        });
      }, id);
      expect(list.length).toBe(2);
      const row = box.locator('[data-host-outlook-place="' + id + '"]');
      await expect(row.locator(':scope > span')).toHaveText('Next days in ' + place);
      await expect(row.locator('[data-weather-outlook]')).toHaveText(
        [days[0] + ': ' + list[0], days[1] + ': ' + list[1]]);
    }
    // a live tick with the host and the date as given; kept says whether the rows stayed as they were
    async function liveTick(day, arrived) {
      return page.evaluate(function (next) {
        const X = window.e2eMarch, host = FB.state.armies[0], rng = FB.getRngState();
        FB.state.date.day = next.day;
        if (next.arrived) Object.assign(host, { at:X.goal, path:[], goal:null, moveLeft:0 });
        const row = document.querySelector('#tab-prov [data-host-outlook-place]');
        FB.ui.refresh({ liveTick:true });
        return new Promise(function (resolve) {
          requestAnimationFrame(function () { requestAnimationFrame(function () {
            resolve({ pure:FB.getRngState() === rng, kept:document.contains(row) });
          }); });
        });
      }, { day:day, arrived:!!arrived });
    }
    await expect(rows).toHaveCount(2);
    await shows(names.homeId, names.home, ['Spring 4 to 5', 'Spring 6 to 8']);
    await shows(names.goalId, names.goal, ['Spring 4 to 5', 'Spring 6 to 8']);
    expect(await liveTick(2)).toEqual({ pure:true, kept:true });
    // the step moves on
    expect(await liveTick(4)).toEqual({ pure:true, kept:false });
    await shows(names.homeId, names.home, ['Spring 6 to 8', 'Spring 9 to 10']);
    await shows(names.goalId, names.goal, ['Spring 6 to 8', 'Spring 9 to 10']);
    // the host arrives within the step, so only its new county is left
    expect(await liveTick(5, true)).toEqual({ pure:true, kept:false });
    await expect(rows).toHaveCount(1);
    await shows(names.goalId, names.goal, ['Spring 6 to 8', 'Spring 9 to 10']);
  });

test('the days left on a leg are whole, follow the season and take a delay, and the averages keep the balance',
  async function ({ page }, testInfo) {
    await stageMarch(page, testInfo);
    const result = await page.evaluate(function () {
      const X = window.e2eMarch, s = FB.state;
      const wanted = { drought:1, fair:1, wet:1.35, storms:1.15, hard_frost:1 }, off = [];
      Object.keys(wanted).forEach(function (kind) {
        Object.keys(FBDATA.climateZones).forEach(function (zone) {
          for (let season = 0; season < 4; season++) {
            const value = FB.weatherExpectedFactor(kind, zone, season, 'marchMult');
            // without a zone no snow falls; snow on the ground only ever slows a march
            const bare = FB.weatherExpectedFactor(kind, undefined, season, 'marchMult');
            const share = (FBDATA.climateZones[zone].snowShare || [])[season] || 0;
            const most = share === 0 ? 0.05 : share < 0.35 ? 0.06 : 0.15;
            const ratio = value / wanted[kind] - 1;
            if (!(ratio >= -0.05 && ratio <= most) || (share === 0 ? value !== bare : value < bare) ||
                (share >= 0.35 && value <= bare)) off.push([kind, zone, season, value, bare]);
          }
        });
      });
      X.weather('wet');
      const expected = FB.weatherExpectedAt(s, X.goal, s.date.year, s.date.season, 'marchMult');
      const host = X.order(['e2e_host'])[0], out = [];
      [10, 6.25, 0.2].forEach(function (left) {
        host.moveLeft = left;
        out.push(FB.armyLegDaysLeft(s, host));
      });
      host.moveLeft = 10;
      const rng = FB.getRngState();
      FB.delayArmyLeg(s, host, 6);
      const delayed = host.moveLeft;
      host.moveLeft = 0;
      return { off:off, kinds:Object.keys(FBDATA.weatherKinds).sort(), expected:expected, out:out,
        delayed:delayed, still:FB.armyLegDaysLeft(s, host), pure:FB.getRngState() === rng };
    });
    expect(result.off).toEqual([]);
    expect(result.kinds).toEqual(['drought', 'fair', 'hard_frost', 'storms', 'wet']);
    expect(result.expected).toBeCloseTo(0.2 * 0.93 + 0.66 * 1.41 + 0.14 * 1.2, 9);
    expect(result.out).toEqual([Math.round(10 * result.expected), Math.round(6.25 * result.expected), 1]);
    expect(result.delayed).toBeCloseTo(10 + 6 / result.expected, 2);
    expect(result.still).toBe(0);
    expect(result.pure).toBe(true);
  });
