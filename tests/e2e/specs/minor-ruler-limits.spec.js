'use strict';
/* A player ruler under 16 cannot start a war or levy an extra tax. The same
   ruler is compared at 30, 10 and 16, so every refusal is the age and nothing
   else. A war declared on the child, and a war already under way, go on. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js', 'data/tax_sources.js', 'data/taxes_west.js', 'data/technology.js',
  'js/actions.js', 'js/events.js', 'js/lordships.js', 'js/treasury.js', 'js/wars.js',
  'js/ui_modals.js', 'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.describe.configure({ mode:'parallel' });

const REASON = 'You can do this when you come of age at 16.';
const DEEDS = ['declare_war', 'squeeze_taxes', 'demand_taxes'];

/* The player holds the home county as a sovereign duke of Norse culture with
   one vassal, beside one weaker foreign realm. */
async function beginDuke(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, me = s.chars[p.charId], home = p.provinceId;
    const target = Object.keys(FB.world.adj[home]).filter(function (id) { return !FB.world.byId[id].wasteland; })[0];
    const fief = FB.world.provs.filter(function (province) {
      return !province.wasteland && province.id !== home && province.id !== target;
    })[0].id;
    function realm(id, liege, capital) {
      s.realms[id] = { id:id, name:id, color:'#7a3f35', capital:capital, aggression:0, rank:1, liege:liege,
        alive:true, favor:0, religion:me.religion, ruler:{ name:id + ' ruler', sex:'m', culture:me.culture,
          age:40, mar:7, trait:'ambitious', generation:1 } };
    }
    Object.keys(s.realms).forEach(function (id) { s.realms[id].war = null; });
    s.armies = []; s.pacts = {}; s.alliances = []; s.greatHolyWar = null; s.eventQueue = [];
    Object.assign(p, { tier:4, liege:null, provs:[home], travel:null, war:null, greatHolyWar:null,
      fabricatedClaim:null, gold:500, prestige:500 });
    me.culture = 'norse';
    s.owner[home] = 'player'; s.holder[home] = 'player'; s.dev[home] = 8;
    FB.foundPlayerRealm(s);
    Object.assign(s.realms.player, { rank:2, liege:null, capital:home });
    realm('minor_enemy', null, target);
    realm('minor_vassal', 'player', fief);
    s.owner[target] = 'minor_enemy'; s.holder[target] = 'minor_enemy'; s.dev[target] = 8;
    s.owner[fief] = 'player'; s.holder[fief] = 'minor_vassal'; s.dev[fief] = 7;
    FB.invalidateRealmCache();
    s.politics = null;
    FB.ensurePolitics(s);
    window.minorRuler = {
      home:home, target:target,
      age:function (years) { me.born = s.date.year - years; },
      cause:function () {
        return FB.warCauses(s, false, true).filter(function (cause) { return cause.target === target; })[0];
      }
    };
  });
}

test('a child ruler starts no war and levies no extra tax until 16', async function ({ page }, testInfo) {
  await beginDuke(page, testInfo);
  const seen = await page.evaluate(function (deeds) {
    const s = FB.state, M = window.minorRuler, out = {};
    [30, 10, 16].forEach(function (years) {
      M.age(years);
      const cause = M.cause(), preview = FB.warDeclarationPreview(s, 'player', [cause]);
      const levy = FB.extraordinaryLevyQuote(s, 'player', 'west_leidang');
      const war = FB.ui.realmInteractionCard(s, 'minor_enemy').actions.filter(function (action) {
        return action.id === 'war.declare';
      })[0];
      out[years] = {
        deeds:deeds.map(function (id) {
          const status = FB.instantStatus(s, id);
          return [id, status.shown, status.can, status.reason];
        }),
        preview:[preview.valid, preview.reason], levy:levy.reason,
        card:[war.enabled, war.blockedReason]
      };
    });

    // The calls behind the deeds refuse too, and change nothing.
    M.age(10);
    const cause = M.cause(), gold = s.player.gold, liege = s.player.liege;
    const levy = FB.extraordinaryLevyQuote(s, 'player', 'west_leidang');
    out.calls = [
      FB.startPlayerWar(s, cause, { confirmAggression:true }),
      FB.startClaimPackageWar(s, [cause], { confirmAggression:true }),
      FB.demandTaxes(s), FB.doIndependence(s),
      FB.imposeExtraordinaryLevy(s, 'player', 'west_leidang', levy)
    ];
    deeds.forEach(function (id) { FB.runInstant(s, id); });
    out.unchanged = s.player.gold === gold && s.player.liege === liege && FB.realmWars(s, 'player').length === 0;
    out.challenge = FB.countyChallengeQuote(s, M.target).reason;

    M.age(16);
    out.started = FB.startPlayerWar(s, M.cause(), { confirmAggression:true });
    out.wars = FB.realmWars(s, 'player').length;
    return out;
  }, DEEDS);

  const open = {
    deeds:DEEDS.map(function (id) { return [id, true, true, '']; }),
    preview:[true, ''], levy:null, card:[true, null]
  };
  expect(seen[30]).toEqual(open);
  expect(seen[16]).toEqual(open);
  expect(seen[10]).toEqual({
    deeds:DEEDS.map(function (id) { return [id, true, false, REASON]; }),
    preview:[false, REASON], levy:REASON, card:[false, REASON]
  });
  expect(seen.calls).toEqual([false, false, false, false, false]);
  expect(seen.unchanged).toBe(true);
  expect(seen.challenge).toBe(REASON);
  expect(seen.started).not.toBe(false);
  expect(seen.wars).toBe(1);
});

test('a child vassal cannot declare independence, and a war on a child goes on', async function ({ page }, testInfo) {
  await beginDuke(page, testInfo);
  const seen = await page.evaluate(function () {
    const s = FB.state, M = window.minorRuler, out = {};
    function independence(years) {
      M.age(years);
      const status = FB.instantStatus(s, 'declare_independence');
      return [status.shown, status.can, status.reason];
    }
    function serve(liege) {
      s.player.liege = liege;
      s.realms.player.liege = liege;
      FB.invalidateRealmCache();
    }
    serve('minor_enemy');
    out.child = independence(10);
    out.refused = FB.doIndependence(s);
    out.liege = s.player.liege;
    out.adult = independence(16);

    serve(null);
    M.age(10);
    const war = FB.registerOrdinaryWar(s, 'player', { enemy:'minor_enemy', defending:true, target:M.home,
      legacy:false, casus:{ type:'aggression', target:M.home, enemy:'player' } });
    out.defends = !!war && FB.ordinaryWarBetween(s, 'player', 'minor_enemy') === war;
    out.underWay = FB.warDeclarationPreview(s, 'player', [{ type:'aggression', target:M.target,
      enemy:'minor_enemy' }], { frontier:[M.home], rights:{}, existingConflict:true }).reason;
    return out;
  });
  expect(seen.defends).toBe(true);
  expect(seen.underWay).not.toBe(REASON);
  expect(seen.child).toEqual([true, false, REASON]);
  expect(seen.refused).toBe(false);
  expect(seen.liege).toBe('minor_enemy');
  expect(seen.adult).toEqual([true, true, '']);
});
