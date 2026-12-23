'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js', 'data/modifiers.js', 'data/religious_activities.js', 'data/climate.js',
  'data/map_data.js', 'js/weather.js', 'js/actions.js', 'js/market.js',
  'js/religious_activities.js', 'js/ui_religious_activities.js', 'js/treasury.js',
  'js/modifiers.js', 'js/population.js', 'js/climate.js', 'js/mods.js', 'js/world.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { startWarSafety } = require('../support/game/war-safety');

/* What the player can do about the weather (docs/MODDING.md, What the player
   can do about the weather): lay in provisions, give or ask for relief, look
   to the granaries and pray for rain. Each answers the forecast, costs what
   its record says, changes only existing records (purse, market stock,
   treasuries, county modifiers) and draws nothing at random. */

test.describe.configure({ mode:'parallel' });

/* One weather kind in every season for the zones of the named counties, through
   the JSON mod path the zone chances use, so the forecast is certain. */
const STAGE = function (countyIds, kind) {
  const candidate = { climateZones:{} };
  countyIds.forEach(function (id) {
    const zoneId = FB.climateZoneOf(id), zone = FB.climateZone(zoneId);
    const chances = {}; chances[kind] = 1;
    candidate.climateZones[zoneId] = { name:zone.name, seasons:zone.seasons,
      weather:[chances, chances, chances, chances] };
  });
  FB.mods.apply(JSON.parse(JSON.stringify(candidate)));
  FB.weatherReset();
};

/* The household start in London has no land; its lord holds the county. */
async function startHousehold(page, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
}

test('laying in provisions pays the market price, takes the stock and softens a lean harvest',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const r = await page.evaluate(function (source) {
      const stage = eval('(' + source + ')');
      const s = FB.state, home = s.player.provinceId, staple = FB.marketGoodRoles().staple;
      FB.game.setPaused(true);
      const id = 'weather_lay_in_provisions';
      stage([home], 'fair');
      const fair = FB.instantStatus(s, id);
      stage([home], 'drought');
      // no building in the county softens the shock before the action
      s.buildings[home] = []; FB.invalidateBuildingIndex(s, home);
      FB.marketDeliverStock(s, home, staple, 500);
      const snap = FB.marketProvisionSnapshot(s, home);
      const cost = Math.ceil(60 * 0.1125 * snap.price);
      const shock = { source:'lean_harvest', provinceId:home, production:-0.4, flow:-0.2 };
      const shockBefore = FB.leanHarvestShock(s, shock);
      // too little coin refuses and changes nothing
      s.player.gold = cost - 1;
      const poor = FB.instantStatus(s, id);
      const poorGold = s.player.gold, poorStock = FB.marketProvisionSnapshot(s, home).stock;
      FB.runInstant(s, id);
      const poorKept = s.player.gold === poorGold && FB.marketProvisionSnapshot(s, home).stock === poorStock &&
        !FB.hasModifier(s, 'weather_provisions_laid_in', home);
      // a thin market refuses too
      s.player.gold = 500;
      FB.marketTakeStock(s, home, staple, FB.marketProvisionSnapshot(s, home).stock - 10);
      const thin = FB.instantStatus(s, id);
      FB.marketDeliverStock(s, home, staple, 500);
      const stock = FB.marketProvisionSnapshot(s, home).stock, price = FB.marketProvisionSnapshot(s, home).price;
      const ready = FB.instantStatus(s, id);
      const rng = FB.getRngState(), uid = FB.getUidCounter(), gold = s.player.gold;
      FB.runInstant(s, id);
      const after = FB.marketProvisionSnapshot(s, home);
      const shockAfter = FB.leanHarvestShock(s, shock);
      return { fair:{ shown:fair.shown }, poor:{ shown:poor.shown, can:poor.can, reason:poor.reason },
        poorKept:poorKept, thin:{ shown:thin.shown, can:thin.can, reason:thin.reason },
        ready:{ shown:ready.shown, can:ready.can }, cost:Math.ceil(60 * 0.1125 * price),
        spent:gold - s.player.gold, took:stock - after.stock,
        priceKept:after.price >= price, modifier:FB.hasModifier(s, 'weather_provisions_laid_in', home),
        again:FB.instantStatus(s, id).can, quoted:cost > 0,
        shockBefore:shockBefore.production, shockAfter:shockAfter.production,
        flowBefore:shockBefore.flow, flowAfter:shockAfter.flow,
        drawn:FB.getRngState() !== rng || FB.getUidCounter() !== uid };
    }, STAGE.toString());
    // a fair forecast does not offer it
    expect(r.fair.shown).toBe(false);
    expect(r.poor.shown).toBe(true);
    expect(r.poor.can).toBe(false);
    expect(r.poor.reason).toContain('You need');
    expect(r.poorKept).toBe(true);
    expect(r.thin.can).toBe(false);
    expect(r.thin.reason).toContain('too few provisions');
    expect(r.ready).toEqual({ shown:true, can:true });
    expect(r.quoted).toBe(true);
    // gold paid is the units times the unit cost times the local price, rounded up
    expect(r.spent).toBe(r.cost);
    expect(r.took).toBeGreaterThan(59.8);
    expect(r.took).toBeLessThan(60.2);
    expect(r.priceKept).toBe(true);
    expect(r.modifier).toBe(true);
    // the deed's cooldown keeps it from being repeated at once
    expect(r.again).toBe(false);
    // the famine effect softens both parts of a lean harvest shock by 15%
    expect(r.shockBefore).toBeCloseTo(-0.4, 8);
    expect(r.shockAfter).toBeCloseTo(-0.34, 8);
    expect(r.flowBefore).toBeCloseTo(-0.2, 8);
    expect(r.flowAfter).toBeCloseTo(-0.17, 8);
    expect(r.drawn).toBe(false);
  });

test('relief is given through the public distribution to the counties held',
  async function ({ page }, testInfo) {
    const ids = await startWarSafety(page, testInfo);
    const r = await page.evaluate(function (input) {
      const stage = eval('(' + input.source + ')');
      const s = FB.state, held = [input.ids.home, input.ids.second];
      FB.treasuryInitialize(s);
      s.treasuryAccounting.lastMilitaryTurn = s.turn - 1;
      const id = 'weather_give_relief';
      stage(held, 'fair');
      const fair = FB.instantStatus(s, id);
      stage(held, 'hard_frost');
      s.player.gold = 10000;
      const q = FB.publicDistributionQuote(s, 'player');
      const expected = Math.ceil(q.minimum);
      // too little in the treasury refuses
      s.player.gold = expected - 1;
      const poor = FB.instantStatus(s, id);
      s.player.gold = 10000;
      const ready = FB.instantStatus(s, id);
      const rng = FB.getRngState(), uid = FB.getUidCounter(), gold = s.player.gold;
      FB.runInstant(s, id);
      const counties = held.map(function (pid) {
        return { relief:FB.hasModifier(s, 'weather_relief', pid), distribution:FB.hasModifier(s, 'public_distribution', pid) };
      });
      const after = FB.publicDistributionQuote(s, 'player');
      const again = FB.instantStatus(s, id);
      return { fair:fair.shown, poor:{ shown:poor.shown, can:poor.can }, ready:{ shown:ready.shown, can:ready.can },
        expected:expected, spent:gold - s.player.gold, counties:counties, cooled:!after.ready,
        again:{ shown:again.shown, can:again.can, reason:again.reason },
        drawn:FB.getRngState() !== rng || FB.getUidCounter() !== uid };
    }, { source:STAGE.toString(), ids:ids });
    expect(r.fair).toBe(false);
    expect(r.poor).toEqual({ shown:true, can:false });
    expect(r.ready).toEqual({ shown:true, can:true });
    // the sum is the least the existing distribution allows, taken once
    expect(r.spent).toBe(r.expected);
    r.counties.forEach(function (row) {
      expect(row.relief).toBe(true);
      expect(row.distribution).toBe(true);
    });
    // the distribution's own cooldown blocks a second gift
    expect(r.cooled).toBe(true);
    expect(r.again.shown).toBe(true);
    expect(r.again.can).toBe(false);
    expect(r.again.reason).toContain('too recently');
    expect(r.drawn).toBe(false);
  });

test('asking a lord for relief makes his public distribution early at his cost',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const r = await page.evaluate(function (source) {
      const stage = eval('(' + source + ')');
      const s = FB.state, home = s.player.provinceId, id = 'weather_ask_relief';
      FB.game.setPaused(true);
      if (!s.treasuryAccounting || s.treasuryAccounting.mode !== 'active') FB.treasuryInitialize(s);
      const lord = Object.keys(s.realms).sort().filter(function (rid) {
        return rid !== 'player' && FB.treasuryCounterparty(s, rid) && FB.realmHeldCounties(s, rid).length;
      })[0];
      s.owner[home] = lord; s.holder[home] = lord;
      FB.invalidateRealmCache();
      const row = s.realms[lord].treasury;
      row.distributionNextTurn = 0;
      stage([home], 'fair');
      const fair = FB.instantStatus(s, id);
      stage([home], 'drought');
      row.gold = 1000000;
      s.player.gold = 50;
      // a lord who cannot spare it refuses
      row.gold = 0;
      const broke = FB.instantStatus(s, id);
      row.gold = 1000000;
      const ready = FB.instantStatus(s, id);
      // A ruler and the head of a following stand in his county too, but he is not their lord.
      const tier = s.player.tier, headed = FB.mobile.headedFollowing;
      s.player.tier = 4;
      const ruler = FB.instantStatus(s, id).shown;
      s.player.tier = tier;
      FB.mobile.headedFollowing = function () { return 'staged_following'; };
      const leader = FB.instantStatus(s, id).shown;
      FB.mobile.headedFollowing = headed;
      const quote = FB.publicDistributionQuote(s, lord);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const lordGold = row.gold, gold = s.player.gold;
      FB.runInstant(s, id);
      const again = FB.instantStatus(s, id);
      return { lord:lord, fair:fair.shown, broke:{ shown:broke.shown, can:broke.can, reason:broke.reason },
        ready:{ shown:ready.shown, can:ready.can }, others:[ruler, leader], paid:lordGold - row.gold, minimum:Math.ceil(quote.minimum),
        petition:gold - s.player.gold, relief:FB.hasModifier(s, 'weather_relief', home),
        distribution:FB.hasModifier(s, 'public_distribution', home),
        cooldown:row.distributionNextTurn > s.turn, again:{ shown:again.shown, can:again.can },
        drawn:FB.getRngState() !== rng || FB.getUidCounter() !== uid };
    }, STAGE.toString());
    expect(r.lord).toBeTruthy();
    expect(r.fair).toBe(false);
    expect(r.broke.shown).toBe(true);
    expect(r.broke.can).toBe(false);
    expect(r.broke.reason).toContain('cannot spare');
    expect(r.ready).toEqual({ shown:true, can:true });
    expect(r.others).toEqual([false, false]);
    // the lord pays the least his distribution allows; the household pays the petition
    expect(r.paid).toBe(r.minimum);
    expect(r.petition).toBe(2);
    expect(r.relief).toBe(true);
    expect(r.distribution).toBe(true);
    expect(r.cooldown).toBe(true);
    expect(r.again.can).toBe(false);
    expect(r.drawn).toBe(false);
  });

test('the granary prompt points at the buildings that give famine protection',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const r = await page.evaluate(function (source) {
      const stage = eval('(' + source + ')');
      const s = FB.state, home = s.player.provinceId, id = 'weather_check_granaries';
      FB.game.setPaused(true);
      stage([home], 'fair');
      const fair = FB.instantStatus(s, id);
      stage([home], 'drought');
      s.buildings[home] = []; FB.invalidateBuildingIndex(s, home);
      const spec = FBDATA.deedRoutines[id].weatherAction;
      const missing = FB.weatherActionStatus(s, spec);
      const rng = FB.getRngState(), uid = FB.getUidCounter(), gold = s.player.gold;
      const state = FB.instantStatus(s, id);
      const logBefore = s.log.length;
      FB.runInstant(s, id);
      const needed = s.log.slice(logBefore).map(function (n) { return n.msg ? n.msg.key : ''; });
      // a granary that stands is named with its protection
      s.buildings[home] = [{ id:'granary', s:0 }]; FB.invalidateBuildingIndex(s, home);
      const built = FB.weatherActionStatus(s, spec);
      return { fair:fair.shown, shown:state.shown, can:state.can,
        missing:{ visible:missing.visible, reason:missing.reason, stands:missing.granaries[0].pick.stands,
          building:missing.granaries[0].pick.id, notes:missing.notes },
        built:{ stands:built.granaries[0].pick.stands, building:built.granaries[0].pick.id,
          protection:built.granaries[0].pick.protection, notes:built.notes,
          famine:FB.countyBuildingFamineProtection(s, home) },
        role:FBDATA.buildings[missing.granaries[0].pick.id].role, goldKept:s.player.gold === gold,
        needed:needed, drawn:FB.getRngState() !== rng || FB.getUidCounter() !== uid };
    }, STAGE.toString());
    expect(r.fair).toBe(false);
    expect(r.shown).toBe(true);
    expect(r.can).toBe(true);
    expect(r.missing.visible).toBe(true);
    expect(r.missing.reason).toBeNull();
    // with none standing it names the best building of the role the county could raise
    expect(r.missing.stands).toBe(false);
    expect(r.role).toBe('food_store');
    expect(r.missing.notes.join(' ')).toContain('no granary yet');
    expect(r.built.stands).toBe(true);
    expect(r.built.building).toBe('granary');
    expect(r.built.protection).toBeCloseTo(0.35, 8);
    expect(r.built.famine).toBeCloseTo(0.35, 8);
    expect(r.built.notes.join(' ')).toContain('35%');
    // it is a prompt: it spends nothing and leaves a Chronicle entry
    expect(r.goldKept).toBe(true);
    expect(r.needed.some(function (key) { return key === 'news.weather.granary_needed'; })).toBe(true);
    expect(r.drawn).toBe(false);
  });

test('a prayer for rain answers a drought forecast and may be said again',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const r = await page.evaluate(function (source) {
      const stage = eval('(' + source + ')');
      const s = FB.state, home = s.player.provinceId, cid = s.player.charId;
      FB.game.setPaused(true);
      s.player.gold = 100;
      stage([home], 'fair');
      const fair = FB.religiousActivityQuote(s, 'prayer_for_rain', cid);
      const fairVisible = FB.religiousActivityVisible(s, cid);
      stage([home], 'drought');
      const quote = FB.religiousActivityQuote(s, 'prayer_for_rain', cid);
      const visible = FB.religiousActivityVisible(s, cid);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const gold = s.player.gold, piety = s.player.piety;
      const applied = FB.religiousActivityApply(s, quote);
      const saved = JSON.parse(JSON.stringify(s.chars[cid].religiousActivity));
      s.turn += 3;
      FB.religiousActivityTick(s);
      const first = { done:!s.chars[cid].religiousActivity, modifier:FB.hasModifier(s, 'weather_prayers_for_rain', home),
        paid:gold - s.player.gold, piety:s.player.piety - piety };
      const second = FB.religiousActivityQuote(s, 'prayer_for_rain', cid);
      const goldTwo = s.player.gold, pietyTwo = s.player.piety;
      const appliedTwo = FB.religiousActivityApply(s, second);
      s.turn += 3;
      FB.religiousActivityTick(s);
      stage([home], 'fair');
      const lapsed = FB.religiousActivityQuote(s, 'prayer_for_rain', cid);
      return { fair:{ allowed:fair.allowed, reason:fair.reason }, fairVisible:fairVisible,
        quote:{ allowed:quote.allowed, cost:quote.cost, duration:quote.duration }, visible:visible,
        applied:applied, savedWeather:saved.definition.weather, first:first,
        second:{ allowed:second.allowed }, appliedTwo:appliedTwo, secondPaid:goldTwo - s.player.gold,
        secondPiety:s.player.piety - pietyTwo, lapsed:{ allowed:lapsed.allowed, reason:lapsed.reason },
        faults:FB.religiousActivityCatalogFaults(FBDATA),
        drawn:FB.getRngState() !== rng || FB.getUidCounter() !== uid };
    }, STAGE.toString());
    // without a forecast it is neither offered nor allowed
    expect(r.fair).toEqual({ allowed:false, reason:'weather' });
    expect(r.visible).toBe(true);
    expect(r.quote).toEqual({ allowed:true, cost:2, duration:3 });
    expect(r.applied).toBe(true);
    expect(r.savedWeather).toEqual({ forecastKinds:['drought'], modifier:'weather_prayers_for_rain' });
    expect(r.first.done).toBe(true);
    expect(r.first.modifier).toBe(true);
    expect(r.first.paid).toBe(2);
    expect(r.first.piety).toBe(1);
    // each forecast may be answered again; the milestone reward is paid once
    expect(r.second.allowed).toBe(true);
    expect(r.appliedTwo).toBe(true);
    expect(r.secondPaid).toBe(2);
    expect(r.secondPiety).toBe(0);
    expect(r.lapsed).toEqual({ allowed:false, reason:'weather' });
    expect(r.faults).toEqual([]);
    expect(r.drawn).toBe(false);
  });

test('two independent JSON imports change a weather deed and a prayer, and bad records are refused',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const r = await page.evaluate(function (source) {
      const stage = eval('(' + source + ')');
      const s = FB.state, home = s.player.provinceId, cid = s.player.charId;
      FB.game.setPaused(true);
      const deed = function (record, order) {
        return { name:'Weather deed', deeds:[{ id:'mod_wet_grain', handler:'declarative_deed', label:'Buy wet-season grain',
          desc:'Buy grain ahead of a wet season.', order:order || 90010, group:'work', cooldownDays:30, spendsDay:false,
          visibility:{ ageMin:16 } }], deedRoutines:{ mod_wet_grain:{ operation:'weather_action', weatherAction:record } } };
      };
      const good = { kind:'provisions', units:20, unitCost:0.5, forecastKinds:['wet'], modifier:'weather_relief' };
      const bad = { units0:Object.assign({}, good, { units:0 }), kind:Object.assign({}, good, { kind:'bribe' }),
        modifier:Object.assign({}, good, { modifier:'no_such_modifier' }),
        field:Object.assign({}, good, { multiple:2 }), kinds:Object.assign({}, good, { forecastKinds:['Wet'] }) };
      const rng = FB.getRngState(), uid = FB.getUidCounter(), deeds = FBDATA.deeds.length;
      const refused = {};
      Object.keys(bad).forEach(function (key) {
        const errors = FB.mods.validate(JSON.parse(JSON.stringify(deed(bad[key]))));
        refused[key] = { count:errors.length, text:errors.join(' ') };
      });
      const missingRecord = FB.mods.validate({ name:'No record', deeds:deed(good).deeds,
        deedRoutines:{ mod_wet_grain:{ operation:'weather_action' } } });
      const accepted = FB.mods.validate(JSON.parse(JSON.stringify(deed(good))));
      const pure = FB.getRngState() === rng && FB.getUidCounter() === uid && FBDATA.deeds.length === deeds;
      // first import: a wet-season grain deed with its own numbers
      FB.mods.apply(JSON.parse(JSON.stringify(deed(good))));
      stage([home], 'drought');
      const dry = FB.instantStatus(s, 'mod_wet_grain');
      stage([home], 'wet');
      const shipped = FB.instantStatus(s, 'weather_lay_in_provisions');
      FB.marketDeliverStock(s, home, FB.marketGoodRoles().staple, 500);
      s.player.gold = 200;
      const price = FB.marketProvisionSnapshot(s, home).price, gold = s.player.gold;
      const wet = FB.instantStatus(s, 'mod_wet_grain');
      FB.runInstant(s, 'mod_wet_grain');
      const bought = { spent:gold - s.player.gold, expected:Math.ceil(20 * 0.5 * price),
        modifier:FB.hasModifier(s, 'weather_relief', home) };
      // second import: a prayer for the wet, with its own cost and modifier
      FB.mods.apply({ name:'Wet prayer', religiousActivities:{ prayer_against_flood:{
        name:'Prayers against the flood', period:{ yearMin:1, yearMax:null }, openings:[],
        faithIds:[], affiliationIds:[], roleIds:[], institutionId:null, mode:'local', purpose:null, siteId:null,
        payer:'household', cost:1, reserve:0, duration:1, calendar:'any_day', interruption:'retain_cost',
        recipient:'participant', milestone:'prayer_against_flood_done', reward:{ piety:0, prestige:0, skills:{} },
        legacy:null, service:null, weather:{ forecastKinds:['wet'], modifier:'weather_relief' } } } });
      const wetPrayer = FB.religiousActivityQuote(s, 'prayer_against_flood', cid);
      const rain = FB.religiousActivityQuote(s, 'prayer_for_rain', cid);
      stage([home], 'drought');
      const dryPrayer = FB.religiousActivityQuote(s, 'prayer_against_flood', cid);
      const badPrayer = FB.religiousActivityCatalogFaults(Object.assign({}, FBDATA, { religiousActivities:{
        weather_bad:Object.assign({}, FBDATA.religiousActivities.prayer_for_rain,
          { weather:{ forecastKinds:['drought'], modifier:'no_such_modifier' } }) } }));
      return { refused:refused, missingRecord:missingRecord.length, accepted:accepted.length, pure:pure,
        dry:{ shown:dry.shown }, shippedWet:{ shown:shipped.shown }, wet:{ shown:wet.shown, can:wet.can },
        bought:bought, wetPrayer:{ allowed:wetPrayer.allowed, cost:wetPrayer.cost, duration:wetPrayer.duration },
        rainWhenWet:rain.reason, dryPrayer:dryPrayer.reason, badPrayer:badPrayer.length };
    }, STAGE.toString());
    Object.keys(r.refused).forEach(function (key) {
      expect(r.refused[key].count).toBeGreaterThan(0);
      expect(r.refused[key].text).toContain('weatherAction');
    });
    expect(r.missingRecord).toBeGreaterThan(0);
    expect(r.accepted).toBe(0);
    expect(r.pure).toBe(true);
    // the imported deed answers its own forecast; the shipped one answers any bad season too
    expect(r.dry.shown).toBe(false);
    expect(r.shippedWet.shown).toBe(true);
    expect(r.wet).toEqual({ shown:true, can:true });
    expect(r.bought.spent).toBe(r.bought.expected);
    expect(r.bought.modifier).toBe(true);
    expect(r.wetPrayer).toEqual({ allowed:true, cost:1, duration:1 });
    expect(r.rainWhenWet).toBe('weather');
    expect(r.dryPrayer).toBe('weather');
    expect(r.badPrayer).toBeGreaterThan(0);
  });
