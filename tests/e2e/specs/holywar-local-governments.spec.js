'use strict';
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { startPreparedParityGame } = require('../support/game/parity');
const { openGame } = require('../support/game/navigation');
const { injectHolyWarHarness } = require('../support/game/holywar-harness');
const { describeSharedPage, activateBookmark } = require('../support/shared-page');

dependsOnRuntime(__filename, [
  'data/bookmark_1204.js', 'data/bookmark_1204_terrain.js', 'data/civic_profiles.js',
  'data/assembly_polities.js', 'data/cultures.js', 'js/holywar.js', 'js/settlement.js',
  'js/government_support.js', 'js/government_assembly.js', 'js/civic_strategies.js',
  'js/government_civic.js', 'js/civic_validation.js', 'js/governments.js', 'js/world.js',
  'js/model.js', 'js/messages.js', 'js/save.js', 'js/save_v4.js'
]);

/* Venice has taken Acre, and Siwa keeps its own oasis. The campaign helpers put
   both in the path of a Sunni call whose military leader is the Ayyubid court. */
async function start(page) {
  await startPreparedParityGame(page, { bookmark:'1204', code:'HOLYWAR-1204-farmer-paris-m-Review-established' });
  await injectHolyWarHarness(page);
  await page.evaluate(function () {
    FB.transferProvince(FB.state, 'acre', 'venice_1204');
    window.localWar = {
      make:function (captured, options) {
        const campaign = FBTEST.makeGreatHolyWar(Object.assign({
          objectiveCounties:captured, capturedCounties:captured, holyCounties:['acre'],
          attackers:[{ realm:'ayyubid_1204', contribution:20 }, { realm:'mosul_1204', contribution:80 }]
        }, options || {}));
        campaign.callingReligion = 'sunni';
        campaign.callerRealm = 'abbasid_1204';
        campaign.participants.defenders = [];
        return campaign;
      },
      win:function (captured, options) {
        const campaign = this.make(captured, options);
        FB.resolveGreatHolyWar(FB.state, 'attackers', 'test');
        return campaign;
      },
      saved:function () {
        try { FB.save.serialize(); return true; } catch (error) { return error.message; }
      },
      county:function (pid) {
        const s = FB.state, holder = s.holder[pid];
        return { owner:s.owner[pid], holder:holder, alive:s.realms[holder].alive,
          self:FB.governments.support.row(s, holder) ? FB.governments.support.isDelegated(s, holder) : null };
      },
      news:function (key) {
        return JSON.stringify(FB.state).split('"' + key + '"').length - 1;
      },
      realms:function () {
        return Object.keys(FB.state.realms).filter(function (id) { return id.indexOf('ghw_test') === 0; }).sort();
      }
    };
  });
}

describeSharedPage('holy war settlements over local governments', {
  boot:async function (page, testInfo) {
    await openGame(page, testInfo);
    await activateBookmark(page, '1204');
  }
}, function () {
  test('a new holy war realm controls a city and a community without holding them', async function ({ page }) {
    await start(page);
    const result = await page.evaluate(function () {
      const before = localWar.saved();
      const campaign = localWar.win(['acre', 'jerusalem', 'siwa_oasis']);
      const settlement = campaign.settlement, crown = settlement.mainRealmId;
      const assets = settlement.case.assets;
      return { before:before, finished:FB.state.greatHolyWar === null,
        seat:assets[0].seat, capital:FB.state.realms[crown].capital,
        awarded:assets.reduce(function (ids, asset) { return ids.concat(asset.awardIds); }, []),
        custody:assets.filter(function (asset) { return !asset.land; }).map(function (asset) { return asset.siteIds; }),
        crown:crown, acre:localWar.county('acre'), siwa:localWar.county('siwa_oasis'),
        jerusalem:FB.state.holder.jerusalem === crown && FB.state.owner.jerusalem === crown,
        news:localWar.news('news.holywar.local_control') > 0, saved:localWar.saved() };
    });
    expect(result).toEqual({ before:true, finished:true, seat:'jerusalem', capital:'jerusalem',
      awarded:['jerusalem'], custody:[['acre']], crown:result.crown,
      acre:{ owner:result.crown, holder:'venice_1204', alive:true, self:true },
      siwa:{ owner:result.crown, holder:'siwa_households_1204', alive:true, self:true },
      jerusalem:true, news:true, saved:true });
  });

  test('a duchy that includes a city county is settled county by county', async function ({ page }) {
    await start(page);
    const result = await page.evaluate(function () {
      const duchy = FB.dejureOf('damascus').duchy, counties = FB.duchyCounties(duchy).slice();
      const city = counties.filter(function (pid) { return pid !== 'damascus'; })[0];
      FB.transferProvince(FB.state, city, 'venice_1204');
      const campaign = localWar.win(['jerusalem'].concat(counties), { holyCounties:['jerusalem'] });
      const assets = campaign.settlement.case.assets;
      return { several:counties.length > 1,
        packages:assets.filter(function (asset) { return asset.titleId === duchy && asset.kind !== 'county'; }).length,
        awarded:assets.some(function (asset) { return asset.awardIds.indexOf(city) >= 0; }),
        rest:counties.every(function (pid) {
          return pid === city || assets.some(function (asset) { return asset.awardIds.indexOf(pid) >= 0; });
        }), holder:FB.state.holder[city], saved:localWar.saved() };
    });
    expect(result).toEqual({ several:true, packages:0, awarded:false, rest:true, holder:'venice_1204', saved:true });
  });

  test('the military leader takes control when only local governments were captured', async function ({ page }) {
    await start(page);
    const result = await page.evaluate(function () {
      const campaign = localWar.win(['acre', 'siwa_oasis']);
      return { finished:FB.state.greatHolyWar === null, applied:campaign.settlement.applied,
        realms:localWar.realms(), acre:localWar.county('acre'), siwa:localWar.county('siwa_oasis'),
        outcome:FB.state.greatHolyWarHistory.campaigns.slice(-1)[0].outcome,
        news:[localWar.news('news.holywar.local_control') > 0, localWar.news('news.holywar.victory_partitioned')],
        again:FB.resolveGreatHolyWar(FB.state, 'attackers', 'again'), saved:localWar.saved() };
    });
    const kept = function (holder) { return { owner:'ayyubid_1204', holder:holder, alive:true, self:true }; };
    expect(result).toEqual({ finished:true, applied:true, realms:[], acre:kept('venice_1204'),
      siwa:kept('siwa_households_1204'), outcome:'attackers', news:[true, 0], again:false, saved:true });
  });

  test('a leading player gains control without household land, and an ordinary participant gains honor', async function ({ page }) {
    await start(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      // A spare county gives the player a realm without emptying its old ruler.
      const home = FB.world.provs.filter(function (p) {
        const holder = s.holder[p.id], realm = s.realms[holder];
        return !p.wasteland && realm && !realm.liege && realm.capital !== p.id &&
          !FB.governments.support.isDelegated(s, holder) && FB.realmHeldCounties(s, holder).length > 2;
      })[0].id;
      s.player.provs = [home]; s.player.provinceId = home;
      s.owner[home] = 'player'; s.holder[home] = 'player';
      function finish(leader, pid) {
        const piety = s.player.piety;
        localWar.win([pid], { includePlayer:true, playerSovereign:true, playerContribution:10, leaderRealm:leader });
        let steps = 0;
        while (s.greatHolyWar && steps++ < 10) FB.greatHolyWarSettlementMove(s, { kind:'acquiesce' });
        return { finished:s.greatHolyWar === null, county:localWar.county(pid), honored:s.player.piety > piety,
          lands:s.player.provs.length === 1 && s.player.provs[0] === home, saved:localWar.saved() };
      }
      return { led:finish('player', 'acre'), served:finish('ayyubid_1204', 'siwa_oasis') };
    });
    expect(result).toEqual({
      led:{ finished:true, county:{ owner:'player', holder:'venice_1204', alive:true, self:true },
        honored:false, lands:true, saved:true },
      served:{ finished:true, county:{ owner:'ayyubid_1204', holder:'siwa_households_1204', alive:true, self:true },
        honored:true, lands:true, saved:true }
    });
  });
});

test('a council saved with a city county among its awards is rebuilt when loaded', async function ({ page }, testInfo) {
  // Restores a save, so this case keeps a page of its own.
  await openGame(page, testInfo);
  await start(page);
  const result = await page.evaluate(function () {
    const campaign = localWar.win(['acre', 'jerusalem'], { includePlayer:true, playerContribution:10 });
    const open = campaign.settlement.case.status;
    campaign.settlement.case.assets[0].seat = 'acre';
    campaign.settlement.case.assets[0].awardIds = ['acre'];
    FB.save.restore(JSON.parse(FB.save.serialize()));
    const s = FB.state, assets = s.greatHolyWar.settlement.case.assets;
    const seat = assets[0].seat;
    let steps = 0;
    while (s.greatHolyWar && s.greatHolyWar.settlement.case.status === 'open' && steps++ < 10) {
      FB.greatHolyWarSettlementMove(s, { kind:'acquiesce' });
    }
    if (s.greatHolyWar) FB.greatHolyWarSettlementChoice(s, false);
    return { open:open, seat:seat, finished:s.greatHolyWar === null, holder:s.holder.acre, saved:localWar.saved() };
  });
  expect(result).toEqual({ open:'open', seat:'jerusalem', finished:true, holder:'venice_1204', saved:true });
});
