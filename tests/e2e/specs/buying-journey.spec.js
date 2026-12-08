'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/markets.js', 'data/travel.js', 'data/events_travel.js',
  'data/technology.js', 'js/items.js', 'js/travel.js', 'js/market.js', 'js/mods.js',
  'js/save.js', 'js/ui_modals.js', 'js/ui_misc.js', 'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

/* A buying journey goes to one of the nearest markets that sell a chosen item.
   Its stay is short through the purpose field minStayDays; every purpose
   without that field keeps balance.travelMinStayDays. */

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function seal(name) {
  return {
    name:name, icon:'💍', rarity:'fine', value:60, slot:'ring', fx:{ dip:1 },
    art:{ kind:'ring', metals:['#d1ad47'] }, desc:'A seal ring with a local device.',
    treasure:{ kingdoms:['italy'] }
  };
}

/* One good only Rome makes, two treasures of one region, and a second buying
   purpose with its own cost, ranks and stay. */
const MOD = {
  name:'Buying abroad',
  items:{
    e2e_roman_cloak:{
      name:'Roman Cloak', icon:'🧥', rarity:'common', value:40, unique:false, slot:'body',
      fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
      desc:'A cloak of waxed wool.', madeIn:[{ applicability:{ countyIds:['roma'] } }], trade:'none'
    },
    e2e_tiber_seal:seal('Tiber Seal'),
    e2e_arno_seal:seal('Arno Seal')
  },
  travelPurposes:{
    e2e_fair_journey:{ name:'Fair journey', icon:'🛒', desc:'Ride to a fair and back.',
      cost:6, minTier:1, maxTier:2, mode:'makers', repeatable:true, minStayDays:10 }
  },
  travelRules:{
    e2e_fair_journey:{ kind:'buying', encounters:'buying_journey', arrivalEvent:'travel_capstone_buying' }
  },
  balance:{ itemTreasureChance:1 }
};

async function prepare(page, testInfo) {
  await openGameWithMods(page, testInfo, MOD);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const s = FB.state;
    s.wars = {};
    s.player.gold = 500;
    s.player.travelHistory = [{ purpose:'study', destinationId:'roma', turn:0 }];
    /* The road is staged: neither helper passes a day. */
    window.ROAD = {
      arrive:function () {
        const t = FB.state.player.travel;
        t.currentId = t.destinationId;
        t.remainingRoute = [];
        FB.state.eventQueue = [];
        FB.travelTick(FB.state);
        const queued = FB.state.eventQueue.map(function (item) { return item.id; });
        FB.state.eventQueue = [];
        FB.travelCapstoneDone(FB.state);
        return queued;
      },
      finish:function () {
        FB.state.player.travel.remainingRoute = [];
        FB.travelTick(FB.state);
      }
    };
  });
}

test('the player opens an item not sold at home, travels, buys it and returns',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const quote = await page.evaluate(function () {
      const choice = FB.buyingJourney(FB.state, 'e2e_roman_cloak').choices[0];
      FB.ui.showItemShop('london', 'town');
      return { cost:choice.cost, days:choice.days, legs:choice.legs, name:FB.world.byId.roma.name };
    });
    async function openGood() {
      await page.locator('#shop-goods').click();
      await page.locator('#genmodal [data-list-search]').fill('roman cloak');
      await page.locator('#genmodal [data-good="e2e_roman_cloak"]').click();
    }
    await openGood();
    const journey = page.locator('#genmodal [data-good-journey]');
    await expect(page.locator('#genmodal [data-good-facts]')).toContainText(quote.name);
    await expect(journey).toContainText('30 days');
    await expect(journey.locator('[data-good-blocked]')).toHaveCount(0);
    const go = page.locator('#genmodal [data-goods-destination]');
    await expect(go).toHaveCount(1);
    await expect(go).toContainText(quote.name);
    await expect(go).toContainText(quote.legs + ' county legs · ' + quote.days + ' days each way');
    await expect(go).toContainText('at the market');

    /* Review, then step back through the map to the same item and the shop. */
    await go.click();
    const review = page.locator('#genmodal [data-travel-review]');
    await expect(review).toContainText('Roman Cloak');
    await expect(review).toContainText('30 days');
    await expect(review).toContainText(quote.days + ' days each way');
    await expect(review).toContainText('The market will have one for sale when you arrive.');
    await page.locator('#genmodal [data-modal-nav="back"]').click();
    await expect(page.locator('#travel-picker')).toBeVisible();
    await expect(page.locator('.travel-destination.selected')).toHaveCount(1);
    await page.locator('#travel-picker-back').click();
    await expect(go).toBeVisible();
    await page.locator('#genmodal [data-modal-nav="back"]').click();
    await expect(page.locator('#genmodal [data-good="e2e_roman_cloak"]')).toBeFocused();
    await page.locator('#genmodal [data-modal-nav="back"]').click();
    await expect(page.locator('#shop-goods')).toBeFocused();
    expect(await page.evaluate(function () { return FB.state.player.gold; })).toBe(500);

    await openGood();
    await go.click();
    await page.locator('#travel-depart').click();
    await expect(page.locator('#travel-picker')).toBeHidden();
    await expect(page.locator('#genmodal')).toBeHidden();

    const stay = await page.evaluate(function () {
      const t = FB.state.player.travel;
      const out = { paid:500 - FB.state.player.gold, purpose:t.purpose, wanted:t.wantedItem };
      FB.save.restore(JSON.parse(FB.save.serialize()));
      const queued = window.ROAD.arrive();
      out.arrival = queued.indexOf('travel_capstone_buying') >= 0;
      out.after = FB.state.eventQueue.length;
      out.blocked = FB.travelReturnEligible(FB.state);
      const kind = FB.countyMarketKind(FB.state, 'roma');
      out.opened = FB.fns.open_item_shop(FB.state, { marketCounty:'roma' }, { id:'visit_' + kind });
      return out;
    });
    expect(stay).toEqual({ paid:quote.cost, purpose:'buying_journey', wanted:'e2e_roman_cloak',
      arrival:true, after:0, blocked:'Stay near the market for 30 more days before returning home.',
      opened:true });

    const cloak = page.locator('#genmodal .shop-buy', { hasText:'Roman Cloak' });
    await expect(cloak).toHaveCount(1);
    await cloak.click();
    await expect(cloak).toHaveCount(0);
    await page.locator('#genmodal #gm-cancel').click();

    const home = await page.evaluate(function () {
      const s = FB.state, out = {};
      s.turn = s.player.travel.stayStartTurn + 29;
      out.early = FB.travelReturnEligible(s);
      s.turn++;
      out.ready = FB.travelReturnEligible(s);
      FB.travelTurnBack(s);
      window.ROAD.finish();
      out.travel = s.player.travel;
      out.owned = s.player.items.filter(function (ref) {
        return FB.resolveItem(s, ref).defId === 'e2e_roman_cloak';
      }).length;
      /* Once rested, the same journey can be made again. */
      out.resting = FB.buyingJourney(s, 'e2e_roman_cloak').reason;
      s.turn += FBDATA.balance.travelCooldownDays;
      out.again = FB.travelDestinations(s, 'buying_journey', 'e2e_roman_cloak').length;
      return out;
    });
    expect(home).toMatchObject({ ready:true, travel:null, owned:1, again:1,
      early:'Stay near the market for 1 more days before returning home.' });
    expect(home.resting).toMatch(/^Ready in \d+ days\.$/);
  });

test('a blocked journey shows its reason with the cost and days',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, id = 'e2e_roman_cloak';
      function blocked(change, undo, item) {
        change();
        const plan = FB.buyingJourney(s, item || id), gold = p.gold;
        const started = FB.travelStart(s, 'buying_journey', 'roma', null, null, item || id);
        undo();
        return [plan.reason, plan.choices.length > 0 && plan.choices[0].cost > 0 &&
          plan.choices[0].days > 0, started, p.gold === gold];
      }
      return {
        serf:blocked(function () { p.tier = 0; }, function () { p.tier = 1; }),
        war:blocked(function () { p.flags.on_campaign = 1; }, function () { delete p.flags.on_campaign; }),
        owned:blocked(function () { FB.grantItem(s, 'e2e_tiber_seal'); },
          function () { FB.destroyItem(s, 'e2e_tiber_seal'); }, 'e2e_tiber_seal'),
        noItem:[FB.travelDestinations(s, 'buying_journey').length,
          FB.travelStart(s, 'buying_journey', 'roma', null)],
        notMade:FB.travelStart(s, 'buying_journey', 'paris', null, null, id),
        travel:p.travel
      };
    });
    expect(result.serf[0]).toMatch(/cannot take to the road\.$/);
    expect(result.serf.slice(1)).toEqual([true, false, true]);
    expect(result.war).toEqual(['You cannot leave while personally at war.', true, false, true]);
    expect(result.owned).toEqual(['There is only one, and it already has an owner.', true, false, true]);
    expect(result.noItem).toEqual([0, false]);
    expect(result.notMade).toBe(false);
    expect(result.travel).toBeNull();

    /* The same facts on the item's own screen, reached from the road deed. */
    await page.evaluate(function () {
      FB.state.player.gold = 1;
      FB.ui.showTravelPurposes();
    });
    const purpose = page.locator('#genmodal [data-travel-purpose="buying_journey"]');
    await expect(purpose).toBeEnabled();
    await purpose.click();
    await page.locator('#genmodal [data-list-search]').fill('roman cloak');
    await page.locator('#genmodal [data-good="e2e_roman_cloak"]').click();
    const go = page.locator('#genmodal [data-goods-destination="roma"]');
    await expect(go).toBeDisabled();
    await expect(go).toContainText('days each way');
    await expect(go).toContainText('not enough money');
    await page.evaluate(function () {
      FB.ui.closeModal();
      FB.state.player.gold = 500;
      FB.state.player.cooldowns.take_road = FB.state.turn;
      FB.ui.showItemShop('london', 'town');
    });
    await page.locator('#shop-goods').click();
    await page.locator('#genmodal [data-good="e2e_roman_cloak"]').click();
    await expect(page.locator('#genmodal [data-good-blocked]')).toHaveText(/^Ready in \d+ days\.$/);
    await expect(go).toBeDisabled();
    await expect(go).toContainText('days each way');
  });

test('a treasure journey leads to the cities of its region and shows the one sought',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      function treasures(id) {
        const travel = s.player.travel;
        const stock = FB.shopStock(s, travel.destinationId, 'city');
        return stock.offers.map(function (offer) { return offer.ref; }).filter(function (ref) {
          return FBDATA.items[ref] && FBDATA.items[ref].treasure;
        }).concat(id === stock.offers[0].ref);
      }
      const plan = FB.buyingJourney(s, 'e2e_arno_seal');
      out.count = plan.choices.length > 0 &&
        plan.choices.length <= FBDATA.balance.travelBuyingMaxDestinations;
      out.places = plan.choices.every(function (choice) {
        return FB.dejureOf(choice.destinationId).kingdom === 'italy' &&
          FB.countyMarketKind(s, choice.destinationId) === 'city';
      });
      out.nearest = plan.choices.every(function (choice, i) {
        return !i || plan.choices[i - 1].legs <= choice.legs;
      });
      out.started = FB.travelStart(s, 'buying_journey', plan.choices[0].destinationId, null, null, 'e2e_arno_seal');
      window.ROAD.arrive();
      out.first = treasures('e2e_arno_seal');
      s.player.travel.wantedItem = 'e2e_tiber_seal';
      s.date.year++;
      out.second = treasures('e2e_tiber_seal');
      /* A saved item no mod provides any more is simply not looked for. */
      s.player.travel.wantedItem = 'e2e_missing';
      s.date.year++;
      out.missing = treasures('').length;
      return out;
    });
    expect(result).toEqual({ count:true, places:true, nearest:true, started:true,
      first:['e2e_arno_seal', true], second:['e2e_tiber_seal', true], missing:2 });
  });

test('minStayDays shortens one purpose, stays optional and is checked on import',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function (mod) {
      const s = FB.state, out = { others:[] };
      Object.keys(FBDATA.travelPurposes).forEach(function (id) {
        if (FBDATA.travelPurposes[id].minStayDays === undefined) out.others.push(FB.travelMinimumStay(id));
      });
      out.buying = FB.travelMinimumStay('buying_journey');
      out.core = FBDATA.travelPurposes.buying_journey.minTier;

      /* The imported purpose runs the same journey on its own terms. */
      const fair = FB.buyingJourney(s, 'e2e_roman_cloak', 'e2e_fair_journey');
      const plain = FB.buyingJourney(s, 'e2e_roman_cloak');
      out.dearer = fair.choices[0].cost - plain.choices[0].cost;
      FB.travelStart(s, 'e2e_fair_journey', 'roma', null, null, 'e2e_roman_cloak');
      window.ROAD.arrive();
      s.turn += 9;
      out.early = FB.travelReturnEligible(s);
      s.turn++;
      out.ready = FB.travelReturnEligible(s);

      /* An ordinary journey still asks for the common stay. */
      s.player.travel.purpose = 'study';
      s.turn = s.player.travel.stayStartTurn + 30;
      out.study = FB.travelReturnEligible(s);

      const before = JSON.stringify(FBDATA);
      function rejected(change) {
        const candidate = JSON.parse(JSON.stringify(mod));
        candidate.name = 'Rejected journey';
        change(candidate);
        return FB.mods.validate(candidate).length > 0;
      }
      const purpose = 'e2e_fair_journey';
      out.rejected = [0, 1.5, 361, '30'].map(function (days) {
        return rejected(function (m) { m.travelPurposes[purpose].minStayDays = days; });
      }).concat(
        rejected(function (m) { m.travelPurposes[purpose].mode = 'sites'; }),
        rejected(function (m) { m.travelRules[purpose].kind = 'study'; }),
        rejected(function (m) { m.travelDefaults = { buying:'study' }; }));
      out.accepted = !rejected(function (m) { delete m.travelPurposes[purpose].minStayDays; });
      out.unchanged = before === JSON.stringify(FBDATA);
      return out;
    }, MOD);
    expect(result.others.length).toBeGreaterThan(8);
    expect(result.others.filter(function (days) { return days !== 90; })).toEqual([]);
    expect(result).toMatchObject({ buying:30, core:1, dearer:4, ready:true,
      early:'Stay near the market for 1 more days before returning home.',
      study:'Stay and work here for 60 more days before returning home.',
      rejected:[true, true, true, true, true, true, true], accepted:true, unchanged:true });
  });
