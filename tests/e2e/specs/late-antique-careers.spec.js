'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/events_paths.js', 'data/lexicons.js', 'data/eras.js', 'data/economy.js',
  'data/technology.js', 'js/events.js', 'js/economy.js', 'js/actions.js', 'js/items.js',
  'js/climate.js', 'js/lexicon.js', 'js/i18n.js', 'js/model.js', 'js/station.js',
  'js/world.js', 'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');
test.describe.configure({ mode:'parallel' });

const START_476 = {
  bookmark:'476', code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian'
};
const START_867 = { bookmark:'867', code:'PERIOD-867-farmer-london-m-Period' };

/* Cases read and resolve events on detached copies of the running campaign.
   Realm caches follow the state last read, so each read starts them fresh. */
async function install(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    // A grown commoner working a craft or trade, in summer, with means.
    window.careerCopy = function (profession, specialization) {
      const s = JSON.parse(JSON.stringify(FB.state)), p = s.player, c = s.chars[p.charId];
      p.tier = 1; p.provs = []; p.travel = null; p.gold = 100; p.prestige = 200;
      p.profession = profession; p.professionBack = null;
      delete p.flags.guild_member; delete p.flags.councilman; delete p.flags.in_prison;
      delete p.localCouncil;
      s.date.season = 1;
      c.born = s.date.year - 30; c.health = 8; delete c.unfree;
      c.career = { profession:profession, rank:'master', experience:12,
        startedYear:s.date.year - 12, chosen:true, guildRank:'none', guildStanding:0 };
      if (specialization) {
        c.career.specialization = specialization;
        c.career.guildRank = 'guildmaster';
        c.career.guildStanding = 50;
        p.flags.guild_member = 1;
      }
      return s;
    };
    window.careerOpen = function (state, id) {
      const s = JSON.parse(JSON.stringify(state)), ev = FB.eventById(id);
      FB.invalidateRealmCache();
      return FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) &&
        FB.checkTrigger(s, ev.trigger, {}) && !!FB.eventContextFor(s, ev, {});
    };
    window.careerText = function (id, path) {
      const s = FB.state, ev = FB.eventById(id);
      return FB.eventText(s, s.player.charId, ev, path, FB.eventContextFor(s, ev, {}) || {});
    };
  });
}

test('476 opens each craft and trade event to the household that does the work',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, START_476);
    await install(page);
    const result = await page.evaluate(function () {
      const out = {};
      // Each event is read on an eligible household and on one changed fact.
      function pair(id, profession, specialization, spoil, prepare) {
        const eligible = careerCopy(profession, specialization);
        if (prepare) prepare(eligible);
        const other = JSON.parse(JSON.stringify(eligible));
        spoil(other);
        out[id] = [careerOpen(eligible, id), careerOpen(other, id)];
      }
      function career(s) { return s.chars[s.player.charId].career; }
      function officer(s) { career(s).guildRank = 'officer'; }
      function autumn(s) { s.date.season = 2; }
      function settle(s, coastal) {
        s.player.provinceId = FB.world.provs.filter(function (pr) {
          return !pr.wasteland && !!pr.coastal === coastal;
        })[0].id;
      }
      function coast(s) { settle(s, true); }
      function inland(s) { settle(s, false); }
      pair('guild_entry', 'craftsman', null, function (s) { s.player.flags.guild_member = 1; });
      pair('masterwork', 'craftsman', null, function (s) { delete s.player.flags.guild_member; },
        function (s) { s.player.flags.guild_member = 1; });
      pair('caravan_venture', 'merchant', null, function (s) { s.player.gold = 19; });
      pair('shop_fire', 'craftsman', null, function (s) {
        s.player.profession = 'farmer'; career(s).profession = 'farmer';
      });
      pair('moneylending', 'merchant', null, function (s) { s.player.gold = 29; });
      pair('become_merchant', 'craftsman', null, function (s) { s.player.gold = 39; });
      pair('town_elder', 'craftsman', null, function (s) { s.player.prestige = 59; });
      pair('smith_tempered_steel', 'craftsman', 'smith', officer);
      // A Mediterranean dry summer is its own season kind, so use autumn.
      pair('smith_bridge_irons', 'craftsman', 'smith',
        function (s) { s.date.season = 3; }, autumn);
      pair('weaver_hall_hangings', 'craftsman', 'weaver', officer);
      pair('weaver_dyed_thread', 'craftsman', 'weaver', officer);
      pair('cooper_vintage_casks', 'craftsman', 'cooper',
        function (s) { s.date.season = 0; }, autumn);
      pair('cooper_caravan_barrels', 'craftsman', 'cooper', officer);
      pair('broker_grain_contract', 'merchant', 'broker', officer);
      pair('broker_debtors', 'merchant', 'broker', officer);
      pair('maritime_factor_harbor_duty', 'merchant', 'maritime_factor', inland, coast);
      pair('maritime_factor_storm_surety', 'merchant', 'maritime_factor', inland, coast);
      pair('rare_auction_invitation', 'merchant', null,
        function (s) { s.player.flags.in_prison = 1; });
      const factor = careerCopy('merchant', 'caravan_factor');
      return {
        pairs:out,
        caravanFactor:[careerOpen(factor, 'caravan_factor_guard_contract'),
          careerOpen(factor, 'caravan_factor_missing_bales')]
      };
    });
    const ids = Object.keys(result.pairs);
    expect(ids.length).toBe(18);
    const expected = {};
    ids.forEach(function (id) { expected[id] = [true, false]; });
    expect(result.pairs).toEqual(expected);
    expect(result.caravanFactor).toEqual([false, false]);
  });

test('476 craft and trade choices spend and reward through the existing rules',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, START_476);
    await install(page);
    const result = await page.evaluate(function () {
      // Resolves one option with every roll succeeding and reports directions.
      function resolve(id, index, profession, specialization) {
        const s = careerCopy(profession, specialization), ev = FB.eventById(id);
        if (id === 'masterwork') {
          s.player.flags.guild_member = 1;
          s.chars[s.player.charId].career.guildRank = 'member';
          s.chars[s.player.charId].career.guildStanding = 20;
        }
        FB.invalidateRealmCache();
        const ctx = FB.eventContextFor(s, ev, {});
        function facts() {
          return { gold:s.player.gold, prestige:s.player.prestige, piety:s.player.piety || 0,
            standing:s.chars[s.player.charId].career.guildStanding };
        }
        const before = facts(), chance = FB.chance, defer = FB.ui.deferAuctionOpen;
        let done;
        try {
          FB.chance = function () { return true; };
          FB.ui.deferAuctionOpen = function () {};
          done = !!FB.resolveEventOption(s, ev, ev.options[index], ctx);
        } finally { FB.chance = chance; FB.ui.deferAuctionOpen = defer; }
        const after = facts(), out = { done:done };
        Object.keys(after).forEach(function (key) {
          const sign = Math.sign(after[key] - before[key]);
          if (sign) out[key] = sign;
        });
        return { out:out, state:s };
      }
      const entry = resolve('guild_entry', 0, 'craftsman');
      const venture = resolve('caravan_venture', 0, 'merchant');
      const merchant = resolve('become_merchant', 0, 'craftsman');
      const elder = resolve('town_elder', 0, 'craftsman');
      const auction = resolve('rare_auction_invitation', 0, 'merchant');
      const plain = {
        masterwork:resolve('masterwork', 0, 'craftsman').out,
        shop_fire:resolve('shop_fire', 1, 'craftsman').out,
        moneylending:resolve('moneylending', 1, 'merchant').out
      };
      const paths = {};
      [['smith_tempered_steel', 'craftsman', 'smith'],
        ['smith_bridge_irons', 'craftsman', 'smith'],
        ['weaver_hall_hangings', 'craftsman', 'weaver'],
        ['weaver_dyed_thread', 'craftsman', 'weaver'],
        ['cooper_vintage_casks', 'craftsman', 'cooper'],
        ['cooper_caravan_barrels', 'craftsman', 'cooper'],
        ['broker_grain_contract', 'merchant', 'broker'],
        ['broker_debtors', 'merchant', 'broker'],
        ['maritime_factor_harbor_duty', 'merchant', 'maritime_factor'],
        ['maritime_factor_storm_surety', 'merchant', 'maritime_factor']
      ].forEach(function (row) {
        const out = resolve(row[0], 1, row[1], row[2]).out;
        paths[row[0]] = [out.done, out.standing];
      });
      return {
        entry:entry.out, member:!!entry.state.player.flags.guild_member,
        venture:venture.out,
        partnerships:FB.financeActivePartnerships(venture.state).length,
        merchant:[merchant.out.done, merchant.state.player.profession],
        elder:[elder.out.done, elder.out.prestige, !!elder.state.player.localCouncil],
        auction:[auction.out.done, !!auction.state.player.auction],
        plain:plain, paths:paths
      };
    });
    // Joining may also open the member's Guild Standing record.
    expect(result.entry).toMatchObject({ done:true, gold:-1, prestige:1 });
    expect(result.member).toBe(true);
    expect(result.venture).toEqual({ done:true, gold:-1 });
    expect(result.partnerships).toBe(1);
    expect(result.merchant).toEqual([true, 'merchant']);
    expect(result.elder).toEqual([true, 1, true]);
    expect(result.auction).toEqual([true, true]);
    expect(result.plain).toEqual({
      masterwork:{ done:true, gold:1, prestige:1 },
      shop_fire:{ done:true, gold:-1, prestige:1 },
      moneylending:{ done:true, gold:-1, prestige:1, piety:1 }
    });
    Object.keys(result.paths).forEach(function (id) {
      expect(result.paths[id], id).toEqual([true, 1]);
    });
    expect(Object.keys(result.paths).length).toBe(10);
  });

function readWording() {
  return {
    bench:careerText('guild_entry', 'title'),
    masters:careerText('guild_entry', 'text'),
    outside:careerText('guild_entry', 'options.1.label'),
    fire:careerText('shop_fire', 'text'),
    hangings:careerText('weaver_hall_hangings', 'text'),
    auction:careerText('rare_auction_invitation', 'text')
  };
}

const FIRE = 'You wake to shouting and an orange glow. Fire is eating through the workshop quarter, ';
const AUCTION_END = ' The auctioneer promises a short room, fixed increments, and no debt for a losing bid.';

test('476 craft events speak of the collegium and its own setting',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, START_476);
    await install(page);
    expect(await page.evaluate(readWording)).toEqual({
      bench:'The Collegium Bench',
      masters:'The masters of the craft answer to officials as one body, share its public burdens, and guard its customs. A seat at their bench costs silver — and buys a future.',
      outside:'Work outside the collegium.',
      fire:FIRE + 'leaping roof to roof.',
      hangings:'New hangings are wanted for the meeting hall before a visiting official arrives. The council offers coin, the collegium offers its name, and the apprentices beg to weave their own marks into the border.',
      auction:'A sealed market invitation offers one rare lot at auction.' + AUCTION_END
    });
  });

test('867 craft events keep their wording and the caravan factor stories',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, START_867);
    await install(page);
    expect(await page.evaluate(readWording)).toEqual({
      bench:'The Guild Bench',
      masters:'The masters of the craft drink together, set prices together, and bury each other’s dead. A seat at their bench costs silver — and buys a future.',
      outside:'Work outside the guild.',
      fire:FIRE + 'leaping thatch to thatch.',
      hangings:'The town hall asks for new hangings before a visiting lord arrives. The council offers coin, the guild offers its seal, and the apprentices beg to weave their own marks into the border.',
      auction:'A sealed market invitation offers one rare lot under the hammer.' + AUCTION_END
    });
    expect(await page.evaluate(function () {
      const factor = careerCopy('merchant', 'caravan_factor');
      return [careerOpen(factor, 'caravan_factor_guard_contract'),
        careerOpen(factor, 'caravan_factor_missing_bales'),
        careerOpen(careerCopy('craftsman'), 'guild_entry')];
    })).toEqual([true, true, true]);
  });
