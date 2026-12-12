'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/ambitions_south.js',
  'js/ambitions.js',
  'js/agency.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The South rows this file owns, and the ones still open at each date: the
   region exists in that world, the era fits and the year has not passed. */
const SOUTH_IDS = ['aksum_red_sea', 'zagwe_lalibela', 'makuria_dongola', 'himyar_sanaa',
  'moorish_carthage', 'andalus_emirate', 'cordoba_caliphate', 'granada_emirate',
  'aghlabid_ifriqiya', 'idrisid_maghreb', 'almohad_caliphate', 'hafsid_tunis', 'fatimid_egypt',
  'ayyubid_sultanate', 'mamluk_egypt', 'syrian_sultanate', 'seljuk_sultanate'];
const LATE_ANTIQUE = ['aksum_red_sea', 'makuria_dongola', 'himyar_sanaa', 'moorish_carthage'];
const CALIPHAL = ['aksum_red_sea', 'makuria_dongola', 'cordoba_caliphate', 'aghlabid_ifriqiya',
  'idrisid_maghreb', 'fatimid_egypt', 'seljuk_sultanate'];
const CRUSADING = ['zagwe_lalibela', 'makuria_dongola', 'cordoba_caliphate', 'granada_emirate',
  'aghlabid_ifriqiya', 'idrisid_maghreb', 'almohad_caliphate', 'hafsid_tunis', 'ayyubid_sultanate',
  'mamluk_egypt', 'syrian_sultanate'];
const OPEN = {
  '451':LATE_ANTIQUE, '476':LATE_ANTIQUE, '493':LATE_ANTIQUE, '568':LATE_ANTIQUE, '634':LATE_ANTIQUE,
  '711':['aksum_red_sea', 'makuria_dongola', 'andalus_emirate'],
  '800':CALIPHAL, '867':CALIPHAL,
  '1066':CRUSADING, '1096':CRUSADING,
  '1204':['zagwe_lalibela', 'makuria_dongola', 'cordoba_caliphate', 'granada_emirate',
    'hafsid_tunis', 'mamluk_egypt', 'syrian_sultanate'],
  '1241':['zagwe_lalibela', 'makuria_dongola', 'cordoba_caliphate', 'hafsid_tunis',
    'mamluk_egypt', 'syrian_sultanate']
};

Object.keys(OPEN).forEach(function (bookmark) {
  test('south ambitions at ' + bookmark + ' are open, unclaimed at the start and completable', async ({ page }, testInfo) => {
    await openGame(page, testInfo);
    /* A row one world cannot resolve withholds every world, so name it first. */
    expect(await page.evaluate(function () {
      return FB.bookmarkRuntimeDiagnostics().filter(function (row) {
        return /historicalAmbitions/.test(row.faults.join(' '));
      });
    })).toEqual([]);
    await beginBookmarkFromTitle(page, bookmark);
    const result = await page.evaluate(function (ids) {
      const s = FB.state, p = s.player, c = s.chars[p.charId];
      FB.game.setPaused(true);
      s.eventQueue = [];
      const all = FBDATA.historicalAmbitions;
      const rows = ids.map(function (id) { return all.filter(function (d) { return d.id === id; })[0]; });
      function counties(d) {
        if (d.tier === 4) return FB.world.byId[d.region] && !FB.world.byId[d.region].wasteland ? [d.region] : [];
        return d.tier === 5 ? FB.duchyCounties(d.region) : FB.kingdomCounties(d.region);
      }
      const era = FB.campaignEra(s);
      const open = rows.filter(function (d) {
        const req = d.requirements || {};
        return counties(d).length > 0 && (!req.eras || req.eras.indexOf(era) >= 0) &&
          !(req.yearMax !== undefined && s.date.year > req.yearMax) && !s.historicalAmbitions[d.id];
      });

      /* No court of the opening world may complete a row on the first day. */
      const early = [];
      open.forEach(function (d) {
        Object.keys(s.realms).forEach(function (rid) {
          if (rid !== 'player' && s.realms[rid].alive && FB.historicalAmbitionRelevant(s, d.id, rid) &&
              FB.historicalAmbitionStatus(s, d.id, rid).ready) early.push(d.id + ':' + rid);
        });
      });
      const before = JSON.stringify(s.historicalAmbitions), rng = FB.getRngState();
      FBDATA.historicalAmbitions = rows;
      delete s.historicalAmbitionSeason;
      FB.historicalAmbitionsSeason(s);
      const untouched = before === JSON.stringify(s.historicalAmbitions) && rng === FB.getRngState();
      FBDATA.historicalAmbitions = all;

      /* Staging: peace, then the row's counties and ruler terms. */
      Object.keys(s.realms).forEach(function (id) { s.realms[id].war = null; });
      p.war = null;
      const owner = Object.assign({}, s.owner), holder = Object.assign({}, s.holder || {});
      const year = s.date.year, faiths = { christian:'miaphysite', muslim:'sunni', sunni:'sunni', shia:'shia' };
      const forms = JSON.stringify(s.authority && s.authority.governments || {});
      function stage(d, rid) {
        if (s.authority) s.authority.governments = JSON.parse(forms);
        const req = d.requirements || {};
        const held = counties(d).slice();
        if (req.holySite) held.push(FBDATA.travelSites.filter(function (site) { return site.id === req.holySite; })[0].provinceId);
        s.owner = Object.assign({}, owner);
        s.holder = Object.assign({}, holder);
        held.forEach(function (pid) { s.owner[pid] = rid; s.holder[pid] = rid; });
        s.date.year = Math.max(year, req.yearMin || year);
        const ruler = rid === 'player' ? c : s.realms[rid].ruler;
        /* A Frankish player is on no rise path, so the ordinary ranks apply. */
        if (req.cultures) ruler.culture = req.cultures[0];
        else if (rid === 'player') ruler.culture = 'frankish';
        if (req.faiths) ruler.religion = faiths[req.faiths[0]];
        FB.invalidateRealmCache();
        const form = req.governmentForms && FB.governments.forRealm(s, rid);
        if (req.governmentForms && (!form || req.governmentForms.indexOf(form.id) < 0)) {
          s.authority = s.authority || {};
          s.authority.governments = s.authority.governments || {};
          s.authority.governments[rid] = Object.assign({}, s.authority.governments[rid],
            { formId:req.governmentForms[0] });
        }
        FB.invalidateRealmCache();
        return held;
      }
      function unmet(status) {
        return status.checks.filter(function (check) { return !check.met; }).map(function (check) { return check.label; });
      }
      function stagePlayer(d, tier) {
        const held = stage(d, 'player');
        p.tier = tier; p.provs = held.slice(); p.provinceId = held[0];
        p.liege = null; p.travel = null; p.dead = false; p.captive = null;
        p.flags.in_prison = false;
        p.gold = 50000; p.prestige = 50000; p.piety = 50000;
        c.born = s.date.year - 30; c.dead = false; c.captive = null;
        if (!s.realms.player) FB.foundPlayerRealm(s);
        stage(d, 'player');
        if (s.realms.player.treasury) s.realms.player.treasury.gold = 50000;
      }
      const player = open.map(function (d) {
        stagePlayer(d, d.tier);
        return { id:d.id, relevant:FB.historicalAmbitionRelevant(s, d.id), unmet:unmet(FB.historicalAmbitionStatus(s, d.id)) };
      });

      /* The player buys the recognition and founds the highest open row. */
      const mine = open.slice().sort(function (a, b) { return b.tier - a.tier; })[0];
      stagePlayer(mine, Math.max(4, mine.tier - 1));
      const mineUnmet = unmet(FB.historicalAmbitionStatus(s, mine.id));
      const done = FB.completeHistoricalAmbition(s, mine.id);
      const founded = { unmet:mineUnmet, done:!!done && s.historicalAmbitions[mine.id].realmId === 'player',
        title:mine.tier === 4 || s.realms.player.titleId === mine.region,
        bonus:FB.historicalAmbitionBonus(s, mine.capital || counties(mine)[0], mine.bonus) };

      /* A court pays the row's cost and founds another through the season pass. */
      const other = open.filter(function (d) { return d.id !== mine.id; })[0];
      const court = Object.keys(s.realms).sort().filter(function (id) {
        const r = s.realms[id];
        return id !== 'player' && r.alive && !r.liege && r.ruler && r.treasury && !FB.isRealmAtWar(s, id);
      })[0];
      s.owner = Object.assign({}, owner);
      s.holder = Object.assign({}, holder);
      stage(other, court);
      s.realms[court].treasury.gold = 100000;
      const certain = Object.assign({}, other, { ai:Object.assign({}, other.ai, { chance:1 }) });
      FBDATA.historicalAmbitions = [certain];
      const courtUnmet = unmet(FB.historicalAmbitionStatus(s, other.id, court));
      const gold = FB.treasuryAvailable(s, court);
      delete s.historicalAmbitionSeason;
      FB.historicalAmbitionsSeason(s);
      const record = s.historicalAmbitions[other.id];
      const ai = { unmet:courtUnmet, founder:!!record && record.realmId === court,
        paid:gold - FB.treasuryAvailable(s, court), cost:other.ai.cost };
      FBDATA.historicalAmbitions = all;

      return { joined:rows.every(function (d) { return !!d; }),
        listed:FBDATA.ambitions_south.map(function (d) { return d.id; }),
        faults:FB.validateHistoricalAmbitions(FBDATA.ambitions_south),
        terms:rows.filter(function (d) { return !d.requirements || !d.rewards || !d.ai || !(d.ai.cost > 0); }).length,
        open:open.map(function (d) { return d.id; }), early:early, untouched:untouched,
        player:player, founded:founded, ai:ai };
    }, SOUTH_IDS);

    expect(result.joined).toBe(true);
    expect(result.listed.slice().sort()).toEqual(SOUTH_IDS.slice().sort());
    expect(result.faults).toEqual([]);
    expect(result.terms).toBe(0);
    expect(result.open.slice().sort()).toEqual(OPEN[bookmark].slice().sort());
    expect(result.early).toEqual([]);
    expect(result.untouched).toBe(true);
    result.player.forEach(function (row) {
      expect(row, row.id).toEqual({ id:row.id, relevant:true, unmet:[] });
    });
    expect(result.founded).toEqual({ unmet:[], done:true, title:true, bonus:0.1 });
    expect(result.ai).toEqual({ unmet:[], founder:true, paid:result.ai.cost, cost:result.ai.cost });
  });
});
