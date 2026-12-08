'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/court_change.js', 'js/religion.js', 'js/rise_paths.js', 'js/rise_followers.js', 'js/progression.js',
  'js/station.js', 'js/actions.js', 'js/events.js', 'js/save.js', 'js/economy.js', 'js/lexicon.js',
  'data/court_changes.js', 'data/rise_norse.js', 'data/events_rise_conversion.js', 'data/eras.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');

/* Two futures of one household under one court. Both begin from the same save,
   on the day the king of Denmark takes the new religion. Fifteen yearly court
   updates are staged directly, so no day loop runs. */
function install() {
  const CJ = window.CJ = {};
  CJ.me = function () { return FB.state.chars[FB.state.player.charId]; };
  CJ.ruler = function () {
    return FB.realmRulerCharacterSnapshot(FB.state, 'denmark') || FB.materializeRealmRuler(FB.state, 'denmark');
  };
  // A sworn man of the old religion in a realm where everyone shares it.
  CJ.open = function () {
    const s = FB.state, p = s.player, me = CJ.me(), realm = s.realms.denmark, king = CJ.ruler();
    s.eventQueue = [];
    king.born = realm.ruler.born = s.date.year - 35;
    king.religion = realm.religion = 'norse_pagan';
    king.traits = [];
    FB.spousesSnapshot(s, king).forEach(function (person) { person.religion = 'norse_pagan'; });
    FB.realmDirectVassals(s, 'denmark').forEach(function (id) { s.realms[id].religion = 'norse_pagan'; });
    FB.realmHeldCounties(s, 'denmark').slice().forEach(function (id) {
      FB.convertCountyCommunity(s, id, { kind:'faith', target:'norse_pagan', rate:1 });
    });
    FB.treasuryTransfer(s, null, 'denmark', 500);
    me.born = s.date.year - 30;
    FB.setPlayerTier(s, 2);
    Object.assign(FB.careerOf(s, me), { profession:'soldier', rank:'journeyman', chosen:true, experience:10 });
    p.profession = 'soldier';
    p.riseBattles = { charId:me.id, won:3 };
    Object.assign(p, { gold:300, prestige:200, piety:1000 });
    delete p.riseFollowers;
    FB.riseFollowers.apply(s, { count:12, loyalty:60 - FBDATA.balance.followerStart });
    FB.riseFollowers.notice(s);
    // Room for a second settlement in the household's county.
    s.dev[p.provinceId] = 8;
    FB.rememberSettlementSites(s, p.provinceId);
  };
  CJ.read = function () {
    const s = FB.state, step = FB.risePaths.routes(s);
    return { path:step.pathId, rank:s.player.tier, word:FB.titleWordFor(s, s.player.tier), next:FB.titleWordFor(s, 3),
      reward:step.reward, routes:step.routes.filter(function (row) { return row.open; }).map(function (row) { return row.id; }),
      loyalty:FB.riseFollowers.tally(s).loyalty };
  };
  CJ.events = function (seen) {
    const s = FB.state;
    FBDATA.events.forEach(function (ev) {
      if (ev.id.indexOf('rise_conversion_') !== 0 || seen[ev.id]) return;
      const trigger = Object.assign({}, ev.trigger);
      delete trigger.chance;
      if (FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) && FB.checkTrigger(s, trigger, {})) seen[ev.id] = true;
    });
  };
  CJ.claim = function (route) {
    const s = FB.state, lord = { kind:'character', id:FB.getRole(s, 'lord', true).id };
    FB.adjustStanding(s, lord, 60 - FB.standingOf(s, lord), 'test:rise_conversion_journey');
    const quote = FB.rankElevationStatus(s, null, { route:'standing', riseRoute:route });
    const done = FB.claimRankElevation(s, FB.rankElevationContext(s, quote), { combinedResult:true });
    FB.ui.closeModal();
    return [quote.riseRoute, quote.reason, !!done, s.player.tier, FB.titleWordFor(s, s.player.tier),
      FB.risePaths.landless(s), FB.directSettlements(s).length];
  };
  // One future. The household that converts does so two years after its king.
  CJ.live = function (saved, converts, route) {
    const out = { stages:[] }, seen = {};
    FB.save.restore(JSON.parse(saved));
    FB.game.setPaused(true);
    for (let year = 1; year <= 15; year++) {
      const s = FB.state;
      s.turn += 360;
      s.date.year++;
      FB.courtChanges.year(s);
      FB.riseFollowers.notice(s);
      if (year === 2) {
        if (converts) {
          out.review = FB.risePaths.changeLines(s, { religion:'catholic' }).length > 0;
          out.converted = FB.applyConversion(s, 'faith', 'catholic', 'self');
          FB.ui.closeModal();
          FB.riseFollowers.notice(s);
        }
        out.early = CJ.read();
      }
      CJ.events(seen);
      const record = (s.courtChanges || {}).denmark;
      out.stages.push(record ? record.stage : null);
    }
    out.late = CJ.read();
    out.court = [FB.state.realms.denmark.religion, CJ.me().religion];
    out.events = Object.keys(seen).sort();
    out.claim = CJ.claim(route);
    return out;
  };
}

test('a pagan Danish realm becomes Christian, and the household that converts and the one that does not both keep a way up',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, { bookmark:'867', code:'RISESTORY-867-farmer-ribe-m-Toki-established' });
    await page.evaluate(install);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      FB.game.setPaused(true);
      CJ.open();
      out.ruler = FB.risePaths.ruler(s).id;
      out.before = CJ.read();
      out.applied = FB.applyRulerFaithConversion(s, 'denmark', 'catholic');
      FB.ui.closeModal();
      const saved = FB.save.serialize();
      out.converts = CJ.live(saved, true, 'kings_man');
      out.stays = CJ.live(saved, false, 'warband');
      return out;
    });
    const old = { path:'norse_old_custom', rank:2, word:'Huscarl', next:'Hersir' };
    const sworn = { path:'norse_kings_men', rank:2, word:'Sworn Man', next:'Landed Man', reward:'settlement' };
    expect(result.ruler).toBe('denmark');
    expect(result.before).toMatchObject(Object.assign({ loyalty:60 }, old));
    expect(result.applied).toBe(true);
    for (const life of [result.converts, result.stays]) {
      expect(life.stages).toEqual([0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, null]);
    }

    // The household that follows its king changes path and words at once, keeps
    // its rank, loses some loyalty, and may ask the Christian king for land.
    expect(result.converts).toMatchObject({ review:true, converted:true, court:['catholic', 'catholic'] });
    expect(result.converts.early).toMatchObject(Object.assign({ loyalty:37 }, sworn));
    expect(result.converts.late).toEqual(result.converts.early);
    expect(result.converts.late.routes).toContain('kings_man');
    expect(result.converts.events).toContain('rise_conversion_patron');
    expect(result.converts.events).not.toContain('rise_conversion_new_judge');
    expect(result.converts.claim).toEqual(['kings_man', '', true, 3, 'Landed Man', null, 1]);

    // The household that keeps the old religion keeps its path, rank and routes
    // through every step, meets the pressure, and rises by its own followers.
    expect(result.stays.court).toEqual(['catholic', 'norse_pagan']);
    expect(result.stays.early).toEqual(Object.assign({}, result.before, { loyalty:52 }));
    expect(result.stays.late).toEqual(result.stays.early);
    expect(result.stays.late.routes).toContain('warband');
    expect(result.stays.late.routes).not.toContain('kings_man');
    expect(result.stays.events).toEqual(expect.arrayContaining(['rise_conversion_court_post', 'rise_conversion_new_judge']));
    expect(result.stays.events).not.toContain('rise_conversion_patron');
    expect(result.stays.claim).toEqual(['warband', '', true, 3, 'Hersir', 'followers', 0]);
  });
