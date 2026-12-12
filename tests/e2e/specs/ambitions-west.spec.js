'use strict';
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/ambitions.js',
  'js/agency.js',
  'js/mods.js',
  'js/modifiers.js',
  'js/treasury.js',
  'js/authority.js',
  'js/ui_modals.js',
  'data/ambitions.js',
  'data/ambitions_west.js',
  'data/cultures.js',
  'data/modifiers.js',
  'data/political_institutions.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { FRESH_JOURNEYS, startParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const WEST_IDS = ['gothic_toledo', 'gothic_italy', 'frankish_reunion', 'english_overlordship',
  'lombard_italy', 'western_empire', 'leon', 'alba', 'irish_high_kingship',
  'castile_leon', 'guadalquivir', 'portugal'];

const LATE = ['gothic_toledo', 'gothic_italy', 'frankish_reunion', 'english_overlordship'];
const CROWNS = ['western_empire', 'leon', 'alba', 'irish_high_kingship'];
/* The West rows each start offers, and those it already treats as founded. */
const STARTS = {
  '451':{ open:LATE },
  '476':{ open:LATE },
  '493':{ open:LATE },
  '568':{ open:LATE },
  '634':{ open:['gothic_toledo', 'frankish_reunion', 'english_overlordship'] },
  '711':{ open:['frankish_reunion', 'lombard_italy'] },
  '800':{ open:CROWNS },
  '867':{ open:CROWNS },
  '1066':{ open:['irish_high_kingship', 'castile_leon', 'guadalquivir', 'portugal'] },
  '1096':{ open:['irish_high_kingship', 'guadalquivir', 'portugal'], founded:['castile_leon'] },
  '1204':{ open:['irish_high_kingship', 'castile_leon', 'guadalquivir'], founded:['portugal'] },
  '1241':{ open:['irish_high_kingship', 'guadalquivir'], founded:['castile_leon', 'portugal'] }
};

/* Page helpers local to this spec. */
function installHelpers() {
  const s = FB.state;
  FB.game.setPaused(true);
  s.eventQueue = [];
  window.ct11 = {
    quiet:function () {
      Object.keys(s.realms).forEach(function (id) { s.realms[id].war = null; });
      s.player.war = null;
    },
    row:function (id) {
      return FBDATA.historicalAmbitions.filter(function (d) { return d.id === id; })[0];
    },
    counties:function (d) {
      let ids;
      if (d.tier === 4) ids = [d.region];
      else if (d.tier === 5) ids = FB.duchyCounties(d.region);
      else if (d.tier === 6) ids = FB.kingdomCounties(d.region);
      else ids = FB.empireKingdoms(d.region).reduce(function (all, kingdom) {
        return all.concat(FB.kingdomCounties(kingdom));
      }, []);
      return ids.filter(function (pid) { return FB.world.byId[pid] && !FB.world.byId[pid].wasteland; });
    },
    /* The player as a free adult of the row's people and faith holding the
       whole region and capital. */
    ruler:function (d, tier) {
      const p = s.player, c = s.chars[p.charId], counties = this.counties(d).slice();
      if (d.capital && counties.indexOf(d.capital) < 0) counties.push(d.capital);
      this.quiet();
      p.tier = tier;
      p.provs = counties;
      p.provinceId = counties[0];
      p.liege = null;
      p.travel = null;
      p.dead = false;
      p.flags.in_prison = false;
      p.gold = 50000; p.prestige = 50000; p.piety = 50000;
      c.born = s.date.year - 30;
      c.dead = false;
      const needs = d.requirements;
      c.culture = d.culture || needs.cultures[0];
      if (needs.faiths) c.religion = needs.faiths[0];
      counties.forEach(function (pid) { s.owner[pid] = 'player'; s.holder[pid] = 'player'; });
      FB.foundPlayerRealm(s);
      FB.invalidateRealmCache();
    }
  };
}

Object.keys(STARTS).forEach(function (start) {
  test('the ' + start + ' start offers its West ambitions against its own titles',
    async function ({ page }, testInfo) {
      await beginBookmark(page, testInfo, start);
      await page.evaluate(installHelpers);
      const result = await page.evaluate(function (ids) {
        const s = FB.state, h = window.ct11;
        const rows = ids.map(h.row);
        const founded = ids.filter(function (id) {
          return !!(s.historicalAmbitions[id] && s.historicalAmbitions[id].established);
        });
        const faults = FB.validateHistoricalAmbitions(rows);
        const open = [], missing = [], unready = [];
        const owner = Object.assign({}, s.owner), holder = Object.assign({}, s.holder);
        rows.forEach(function (d) {
          Object.assign(s.owner, owner);
          Object.assign(s.holder, holder);
          const counties = h.counties(d);
          if (!counties.length) return;
          h.ruler(d, 7);
          if (founded.indexOf(d.id) >= 0 || !FB.historicalAmbitionRelevant(s, d.id)) return;
          open.push(d.id);
          if (d.capital && !FB.world.byId[d.capital]) missing.push(d.id + ':' + d.capital);
          const status = FB.historicalAmbitionStatus(s, d.id);
          if (!status.ready) {
            unready.push(d.id + ': ' + status.checks.filter(function (check) { return !check.met; })
              .map(function (check) { return check.label; }).join('; '));
          }
        });
        return { start:String(s.start.id), faults:faults, open:open, founded:founded,
          missing:missing, unready:unready };
      }, WEST_IDS);
      expect(result.start).toBe(start);
      expect(result.faults).toEqual([]);
      expect(result.open).toEqual(STARTS[start].open);
      expect(result.open.length).toBeGreaterThanOrEqual(2);
      expect(result.open.length).toBeLessThanOrEqual(4);
      expect(result.founded).toEqual(STARTS[start].founded || []);
      expect(result.missing).toEqual([]);
      expect(result.unready).toEqual([]);
    });
});

test('a seeded 867 count buys the High Kingship of Ireland from its card', async function ({ page }, testInfo) {
  const journey = FRESH_JOURNEYS.filter(function (j) { return j.id === 'fresh-867-farmer'; })[0];
  await startParityGame(page, testInfo, journey);
  await page.evaluate(installHelpers);
  const before = await page.evaluate(function () {
    const s = FB.state, h = window.ct11, d = h.row('irish_high_kingship');
    h.ruler(d, 4);
    const status = FB.historicalAmbitionStatus(s, 'irish_high_kingship');
    FB.ui.showHistoricalAmbitions();
    return { ready:status.ready, cost:status.cost, price:FB.rankElevationCost(s, 4, 6),
      rewards:status.rewards, gold:s.player.gold, prestige:s.player.prestige };
  });
  expect(before.ready).toBe(true);
  expect(before.cost).toEqual(before.price);
  expect(before.rewards).toEqual(['Recognition as Civic acceptance']);
  const card = page.locator('[data-ambition-card="irish_high_kingship"]');
  await expect(card).toContainText('Win the High Kingship of Ireland');
  await card.locator('[data-ambition-complete]').click();
  await expect(page.locator('#ambition-continue')).toBeVisible();
  const after = await page.evaluate(function () {
    let s = FB.state;
    const record = JSON.parse(JSON.stringify(s.historicalAmbitions.irish_high_kingship));
    const facts = { record:record, turn:s.turn, tier:s.player.tier,
      title:[s.realms.player.titleKind, s.realms.player.titleId],
      gold:s.player.gold, prestige:s.player.prestige,
      bonus:FB.historicalAmbitionBonus(s, FB.kingdomCounties('ireland')[0], 'levy'),
      news:s.log.filter(function (entry) {
        return entry.msg && /^news\.ambition\./.test(entry.msg.key);
      }).map(function (entry) { return entry.msg.key.slice('news.ambition.'.length); }) };
    FB.save.restore(JSON.parse(FB.save.serialize()));
    s = FB.state;
    facts.restored = s.historicalAmbitions.irish_high_kingship;
    facts.repeat = FB.completeHistoricalAmbition(s, 'irish_high_kingship');
    return facts;
  });
  expect(after.record).toEqual({ realmId:'player', turn:after.turn, endTurn:after.turn + 1800,
    cost:before.price, prestige:250 });
  expect(after.tier).toBe(6);
  expect(after.title).toEqual(['kingdom', 'ireland']);
  expect(after.gold).toBe(before.gold - before.price.gold);
  expect(after.prestige).toBe(before.prestige - before.price.prestige + 250);
  expect(after.bonus).toBe(0.1);
  expect(after.news).toEqual(['legitimacy_reward', 'irish_high_kingship', 'levy_reward']);
  expect(after.restored).toEqual(after.record);
  expect(after.repeat).toBeNull();
});

/* The court is the start's own: only its wars are ended and its purse filled. */
test('a seeded 493 AI ruler pays for and founds the Gothic kingdom of Italy',
  async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, '493');
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const s = FB.state, h = window.ct11;
      const rid = FB.topRealm(s, s.holder.ravenna || s.owner.ravenna);
      h.quiet();
      const realm = s.realms[rid];
      realm.treasury.gold = 1000;
      realm.treasury.militaryAccrued = 0;
      const status = FB.historicalAmbitionStatus(s, 'gothic_italy', rid);
      let seasons = 0, spent = null;
      while (!s.historicalAmbitions.gothic_italy && seasons < 60) {
        const gold = FB.treasuryAvailable(s, rid);
        delete s.historicalAmbitionSeason;
        FB.historicalAmbitionsSeason(s);
        if (s.historicalAmbitions.gothic_italy) spent = gold - FB.treasuryAvailable(s, rid);
        seasons++;
      }
      return { rid:rid, culture:realm.ruler.culture, ready:status.ready, cost:status.cost,
        record:s.historicalAmbitions.gothic_italy, turn:s.turn, spent:spent,
        bonus:FB.historicalAmbitionBonus(s, 'ravenna', 'tax'),
        modifier:FB.hasModifier(s, 'civic_guarantees', 'roma') };
    });
    expect(result.culture).toBe('gothic');
    expect(result.ready).toBe(true);
    expect(result.cost).toEqual({ gold:100, prestige:0, piety:0 });
    expect(result.record).toEqual({ realmId:result.rid, turn:result.turn, endTurn:result.turn + 1800,
      cost:{ gold:100, prestige:0, piety:0 }, prestige:0 });
    // Another court's foundation that season spends another treasury.
    expect(result.spent).toBe(100);
    expect(result.bonus).toBe(0.1);
    expect(result.modifier).toBe(true);
  });

/* The same seeded save passes a staged season boundary and year boundary with
   the West rows and without them: identical complete state shows that these
   rows leave the 867 and 1066 fingerprints as they were. */
['867', '1066'].forEach(function (start) {
  test('the West rows leave the seeded ' + start + ' season and year passes unchanged',
    async function ({ page }, testInfo) {
      const journey = FRESH_JOURNEYS.filter(function (j) { return j.id === 'fresh-' + start + '-farmer'; })[0];
      await startParityGame(page, testInfo, journey);
      const runs = await page.evaluate(function (ids) {
        const G = FB.game;
        G.setPaused(true);
        const saved = FB.save.serialize(), all = FBDATA.historicalAmbitions.slice();
        const mine = function () {
          return ids.filter(function (id) { return !!FB.state.historicalAmbitions[id]; });
        };
        function run(rows) {
          FBDATA.historicalAmbitions = rows;
          FB.save.restore(JSON.parse(saved));
          FB.ui.closeModal();
          G.setPaused(true);
          G.auto.all = true; G.auto.style = 'first';
          const s = FB.state, year = s.date.year;
          const out = { records:mine(), passes:[] };
          [{ turn:89, season:0 }, { turn:359, season:3 }].forEach(function (stage) {
            s.turn = stage.turn;
            s.date = { year:year, season:stage.season, day:90 };
            const result = G.passDay();
            out.passes.push({ result:result, turn:s.turn, state:JSON.stringify(s),
              rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() });
          });
          out.after = mine();
          return out;
        }
        const withRows = run(all);
        const without = run(all.filter(function (d) { return ids.indexOf(d.id) < 0; }));
        FBDATA.historicalAmbitions = all;
        return { withRows:withRows, without:without };
      }, WEST_IDS);
      const digest = function (run) {
        return run.passes.map(function (pass) {
          return { result:pass.result, turn:pass.turn, rng:pass.rng, uid:pass.uid,
            sha256:crypto.createHash('sha256').update(pass.state).digest('hex') };
        });
      };
      expect(runs.withRows.records).toEqual([]);
      expect(runs.withRows.after).toEqual([]);
      expect(digest(runs.withRows).map(function (pass) { return pass.turn; })).toEqual([90, 360]);
      expect(digest(runs.withRows)).toEqual(digest(runs.without));
    });
});
