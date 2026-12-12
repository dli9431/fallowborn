'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/ambitions.js',
  'data/ambitions_east.js',
  'data/modifiers.js',
  'data/political_institutions.js',
  'js/ambitions.js',
  'js/agency.js',
  'js/mods.js',
  'js/title_ids.js',
  'js/ui_modals.js',
  'js/world.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startParityGame } = require('../support/game/parity');
const { useReviewStartRules } = require('../support/game/released-starts');
const { activateBookmark } = require('../support/shared-page');

test.describe.configure({ mode:'parallel' });

const EAST_IDS = ['bulgar_khanate', 'iberian_union', 'armenian_house', 'early_khaganate',
  'bulgarian_tsardom', 'kievan_rus', 'hungarian_crown', 'polish_crown', 'serbian_crown',
  'bagratid_georgia', 'armenia_restored', 'great_khaganate'];

/* The rows each start draws territory for, in the era and year of that start.
   A row in `waiting` is listed but holds until a later year. */
const COUNTY = ['bulgar_khanate', 'iberian_union', 'armenian_house', 'early_khaganate'];
const EARLY = ['bulgarian_tsardom', 'kievan_rus', 'hungarian_crown', 'polish_crown', 'serbian_crown',
  'bagratid_georgia', 'armenia_restored', 'great_khaganate'];
const HIGH = ['bulgarian_tsardom', 'kievan_rus', 'polish_crown', 'serbian_crown', 'armenia_restored',
  'great_khaganate'];
const DATES = {
  '451':{ listed:COUNTY },
  '476':{ listed:COUNTY },
  '493':{ listed:COUNTY },
  '568':{ listed:COUNTY },
  '634':{ listed:COUNTY },
  '711':{ listed:['iberian_union', 'armenian_house'] },
  '800':{ listed:EARLY, waiting:['serbian_crown'] },
  '867':{ listed:EARLY, waiting:['serbian_crown'] },
  '1066':{ listed:HIGH, waiting:['serbian_crown'] },
  '1096':{ listed:HIGH },
  '1204':{ listed:HIGH },
  '1241':{ listed:HIGH }
};

/* Page helpers local to this spec. */
function installHelpers() {
  FB.game.setPaused(true);
  if (FB.state.eventQueue) FB.state.eventQueue = [];
  window.ct12 = {
    quiet:function () {
      const s = FB.state;
      Object.keys(s.realms).forEach(function (id) { s.realms[id].war = null; });
      s.player.war = null;
    },
    give:function (rid, counties) {
      const s = FB.state;
      counties.forEach(function (pid) { s.owner[pid] = rid; s.holder[pid] = rid; });
      FB.invalidateRealmCache();
    },
    /* The first `count` counties of a kingdom, always including `capital`. */
    share:function (kingdom, count, capital) {
      const rest = FB.kingdomCounties(kingdom).filter(function (pid) { return pid !== capital; });
      return [capital].concat(rest.slice(0, count - 1));
    },
    season:function () {
      delete FB.state.historicalAmbitionSeason;
      FB.historicalAmbitionsSeason(FB.state);
    },
    until:function (id) {
      let seasons = 0;
      while (!FB.state.historicalAmbitions[id] && seasons < 80) {
        this.season();
        seasons++;
      }
      return seasons;
    },
    news:function (id) {
      return FB.state.log.filter(function (entry) {
        return entry.msg && entry.msg.key === 'news.ambition.' + id;
      }).map(function (entry) { return FB.renderMessage(entry.msg, { state:FB.state }); });
    }
  };
}

Object.keys(DATES).forEach(function (date) {
  test(date + ' offers at least two eastern ambitions on land it draws',
    async function ({ page }, testInfo) {
      await useReviewStartRules(page);
      await openGame(page, testInfo);
      await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = false; }, date);
      await activateBookmark(page, date);
      const result = await page.evaluate(function (ids) {
        FB.game.startObserve();
        FB.game.setPaused(true);
        const s = FB.state, era = FB.campaignEra(s);
        const rows = FBDATA.historicalAmbitions.filter(function (d) { return ids.indexOf(d.id) >= 0; });
        const realms = Object.keys(s.realms).filter(function (rid) { return rid !== 'player' && s.realms[rid].alive; });
        const out = { rows:rows.length, faults:FB.validateHistoricalAmbitions(FBDATA.historicalAmbitions),
          listed:[], waiting:[], missing:[], strays:[], ready:[], unpaid:[],
          recorded:ids.filter(function (id) { return !!s.historicalAmbitions[id]; }) };
        rows.forEach(function (d) {
          const county = d.tier === 4 && FB.world.byId[d.region];
          const drawn = d.tier === 4 ? !!county && !county.wasteland :
            FB.kingdomCounties(d.region).length >= 2;
          const listed = drawn && d.requirements.eras.indexOf(era) >= 0 &&
            !(d.requirements.yearMax < s.date.year);
          if (listed) {
            out.listed.push(d.id);
            if (d.requirements.yearMin > s.date.year) out.waiting.push(d.id);
            if (d.capital && !FB.world.byId[d.capital]) out.missing.push(d.id + ':' + d.capital);
          }
          realms.forEach(function (rid) {
            if (!FB.historicalAmbitionRelevant(s, d.id, rid)) return;
            if (!listed) { out.strays.push(d.id + ':' + rid); return; }
            const status = FB.historicalAmbitionStatus(s, d.id, rid);
            const unmet = status.checks.filter(function (check) { return !check.met; });
            if (status.ready) out.ready.push(d.id + ':' + rid);
            else if (unmet.length === 1 && status.cost.gold > 0 &&
                FB.treasuryAvailable(s, rid) < status.cost.gold) out.unpaid.push(d.id + ':' + rid);
          });
        });
        return out;
      }, EAST_IDS);
      console.log(date + ' one payment short: ' + (result.unpaid.join(', ') || 'none'));
      const expected = DATES[date];
      expect(result.rows).toBe(EAST_IDS.length);
      expect(result.faults).toEqual([]);
      expect(result.listed).toEqual(expected.listed);
      expect(result.waiting).toEqual(expected.waiting || []);
      expect(result.listed.length - result.waiting.length).toBeGreaterThanOrEqual(2);
      expect(result.missing).toEqual([]);
      expect(result.strays, 'rows without territory here stay inert').toEqual([]);
      expect(result.ready, 'no court founds an eastern ambition on the first day').toEqual([]);
      expect(result.recorded, 'no eastern row starts established').toEqual([]);
    });
});

test('a seeded player gathers the Rus around Kiev through the ambition card',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const before = await page.evaluate(function () {
      const s = FB.state, h = window.ct12, p = s.player, me = s.chars[p.charId];
      const counties = h.share('rus', 9, 'kiev');
      h.quiet();
      p.tier = 4; p.provs = counties.slice(); p.provinceId = 'kiev'; p.liege = null;
      p.travel = null; p.dead = false; p.flags.in_prison = false;
      p.gold = 50000; p.prestige = 50000; p.piety = 50000;
      me.born = s.date.year - 30; me.dead = false;
      h.give('player', counties);
      FB.foundPlayerRealm(s);
      FB.invalidateRealmCache();
      me.culture = 'frankish';
      const stranger = FB.historicalAmbitionRelevant(s, 'kievan_rus');
      me.culture = 'rus';
      const status = FB.historicalAmbitionStatus(s, 'kievan_rus');
      FB.ui.showHistoricalAmbitions();
      return { stranger:stranger, ready:status.ready, have:status.have, need:status.need,
        gold:status.cost.gold, rewards:status.rewards, earned:p.prestige - status.cost.prestige + 250,
        unmet:status.checks.filter(function (c) { return !c.met; }).map(function (c) { return c.label; }) };
    });
    expect(before).toMatchObject({ stranger:false, ready:true, have:9, need:9, unmet:[] });
    expect(before.gold).toBeGreaterThan(0);
    expect(before.rewards).toEqual(['Custom Confirmed in Kiev']);
    const card = page.locator('[data-ambition-card="kievan_rus"]');
    await expect(card).toContainText('Gather the Rus around Kiev');
    await card.locator('[data-ambition-complete]').click();
    await expect(page.locator('#ambition-continue')).toBeVisible();
    const after = await page.evaluate(function () {
      let s = FB.state;
      const h = window.ct12, name = FB.fullName(s.chars[s.player.charId]);
      function facts() {
        return { record:s.historicalAmbitions.kievan_rus.realmId, tier:s.player.tier,
          title:s.realms.player.ambitionTitleRegion,
          modifier:FB.hasModifier(s, 'custom_confirmed', 'kiev') };
      }
      const live = facts(), prestige = s.player.prestige, news = h.news('kievan_rus');
      const bonus = FB.historicalAmbitionBonus(s, 'kiev', 'levy');
      FB.save.restore(JSON.parse(FB.save.serialize()));
      s = FB.state;
      return { live:live, restored:facts(), prestige:prestige, news:news, name:name, bonus:bonus,
        repeat:FB.completeHistoricalAmbition(s, 'kievan_rus') };
    });
    expect(after.live).toEqual({ record:'player', tier:6, title:'rus', modifier:true });
    expect(after.restored).toEqual(after.live);
    expect(after.news).toEqual([after.name + ' gathers the land of the Rus around Kiev.']);
    expect(after.bonus).toBeCloseTo(0.1);
    expect(after.prestige).toBe(before.earned);
    expect(after.repeat).toBeNull();
  });

test('seeded AI courts pay for the Rus and Bulgarian ambitions at 867',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const s = FB.state, h = window.ct12;
      const rus = s.realms.rus_kiev, bulgaria = s.realms.bulgaria;
      h.quiet();
      h.give('rus_kiev', h.share('rus', 9, 'kiev'));
      rus.treasury.gold = 10;
      h.season();
      const poor = { record:!!s.historicalAmbitions.kievan_rus, gold:rus.treasury.gold };
      const short = FB.historicalAmbitionStatus(s, 'bulgarian_tsardom', 'bulgaria');
      const landmark = short.checks.filter(function (c) { return !c.met; }).map(function (c) { return c.label; });
      h.quiet();
      h.give('bulgaria', ['thessaloniki']);
      rus.treasury.gold = 1000;
      bulgaria.treasury.gold = 1000;
      const first = h.until('kievan_rus');
      const rusFacts = { record:s.historicalAmbitions.kievan_rus, gold:rus.treasury.gold,
        title:rus.ambitionTitleRegion, news:h.news('kievan_rus').length };
      const second = h.until('bulgarian_tsardom');
      return { poor:poor, landmark:landmark, first:first, second:second, rus:rusFacts,
        tsar:{ record:s.historicalAmbitions.bulgarian_tsardom.realmId,
          cost:s.historicalAmbitions.bulgarian_tsardom.cost.gold,
          modifier:FB.hasModifier(s, 'custom_confirmed', 'pliska'),
          recognized:FB.political.legitimacy(s, FB.political.realmReference('bulgaria'))
            .filter(function (row) { return row.source === 'dynastic_succession'; }).length } };
    });
    expect(result.poor).toEqual({ record:false, gold:10 });
    expect(result.landmark).toContain('Hold the completed Basilica of Hagios Demetrios in Thessalonica');
    expect(result.first).toBeLessThan(80);
    expect(result.rus.record).toMatchObject({ realmId:'rus_kiev', cost:{ gold:40 } });
    expect(result.rus).toMatchObject({ gold:960, title:'rus', news:1 });
    expect(result.second).toBeLessThan(80);
    expect(result.tsar).toMatchObject({ record:'bulgaria', cost:40, modifier:true });
    expect(result.tsar.recognized).toBeGreaterThanOrEqual(1);
  });

test('a seeded AI court joins Iberia and Lazica at 493', async function ({ page }, testInfo) {
  await useReviewStartRules(page);
  await openGame(page, testInfo);
  await page.evaluate(function () { FBDATA.bookmarks['493'].hidden = false; });
  await activateBookmark(page, '493');
  await page.evaluate(function () { FB.game.startObserve(); });
  await page.evaluate(installHelpers);
  const result = await page.evaluate(function () {
    const s = FB.state, h = window.ct12, court = s.realms.lazica_493;
    h.quiet();
    h.give('lazica_493', ['tbilisi']);
    court.treasury.gold = 1000;
    const name = court.name;
    const seasons = h.until('iberian_union');
    return { seasons:seasons, record:s.historicalAmbitions.iberian_union, gold:court.treasury.gold,
      modifier:FB.hasModifier(s, 'custom_confirmed', 'kutaisi'), renamed:court.name !== name,
      bonus:FB.historicalAmbitionBonus(s, 'tbilisi', 'tax') };
  });
  expect(result.seasons).toBeLessThan(80);
  expect(result.record).toMatchObject({ realmId:'lazica_493', cost:{ gold:50 } });
  expect(result).toMatchObject({ gold:950, modifier:true, renamed:false });
  expect(result.bonus).toBeCloseTo(0.15);
});

/* A second configuration through a real JSON import: one row is replaced with
   other cultures and terms. Loading it validates the whole merged list,
   including every shipped eastern row. */
const EAST_MOD = {
  name:'Eastern ambition terms',
  historicalAmbitions:[{ id:'hungarian_crown', name:'Crown the middle Danube',
    desc:'Any steppe house may take this crown.', news:'{realm} crowns the middle Danube.',
    region:'pannonia', tier:6, share:0.5, prestige:90, bonus:'tax', amount:0.05, days:360,
    requirements:{ cultures:['turkic', 'magyar'] }, ai:{ chance:1, cost:0 } }]
};

test('a JSON mod replaces an eastern row and an AI court completes it on its terms',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [EAST_MOD]);
    await startDeterministicGame(page);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const s = FB.state, h = window.ct12, court = s.realms.rus_kiev;
      const rows = FBDATA.historicalAmbitions.filter(function (d) { return d.id === 'hungarian_crown'; });
      h.quiet();
      h.give('rus_kiev', h.share('pannonia', 3, 'szekesfehervar'));
      court.ruler.culture = 'turkic';
      const gold = court.treasury.gold;
      h.season();
      return { mods:FB.mods.count(), faults:FB.validateHistoricalAmbitions(FBDATA.historicalAmbitions),
        rows:rows.length, name:rows[0].name, record:s.historicalAmbitions.hungarian_crown,
        spent:gold - court.treasury.gold, news:h.news('hungarian_crown') };
    });
    expect(result).toMatchObject({ mods:1, faults:[], rows:1, name:'Crown the middle Danube',
      record:{ realmId:'rus_kiev', cost:{ gold:0 } }, spent:0 });
    expect(result.news.length).toBe(1);
  });

/* The same staged season and year passes with and without the eastern rows. */
['867', '1066'].forEach(function (bookmark) {
  test('eastern rows leave the seeded ' + bookmark + ' season and year passes unchanged',
    async function ({ page }, testInfo) {
      const journey = FRESH_JOURNEYS.filter(function (row) { return row.id === 'fresh-' + bookmark + '-farmer'; })[0];
      await startParityGame(page, testInfo, journey);
      const result = await page.evaluate(function (ids) {
        const G = FB.game;
        G.setPaused(true);
        G.auto.all = true; G.auto.style = 'first';
        FB.ui.closeModal();
        const saved = FB.save.serialize(), shipped = FBDATA.historicalAmbitions;
        const others = shipped.filter(function (d) { return ids.indexOf(d.id) < 0; });
        const rng = FB.getRngState(), uid = FB.getUidCounter();
        function run(rows) {
          FBDATA.historicalAmbitions = rows;
          FB.save.restore(JSON.parse(saved));
          FB.setRngState(rng);
          FB.setUidCounter(uid);
          const s = FB.state, year = s.date.year, out = [], times = [];
          for (let i = 0; i < 5; i++) {
            delete s.historicalAmbitionSeason;
            const began = performance.now();
            FB.historicalAmbitionsSeason(s);
            times.push(performance.now() - began);
          }
          delete s.historicalAmbitionSeason;
          [{ turn:89, season:0 }, { turn:359, season:3 }].forEach(function (stage) {
            s.turn = stage.turn;
            s.date = { year:year, season:stage.season, day:90 };
            G.passDay();
            out.push({ state:JSON.stringify(s), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() });
          });
          times.sort(function (a, b) { return a - b; });
          return { passes:out, median:times[2] };
        }
        run(others); // warms lazy caches so neither compared run is the first
        const without = run(others), withRows = run(shipped);
        FBDATA.historicalAmbitions = shipped;
        return { removed:shipped.length - others.length,
          state:withRows.passes.map(function (p, i) { return p.state === without.passes[i].state; }),
          rng:withRows.passes.map(function (p, i) { return p.rng === without.passes[i].rng; }),
          uid:withRows.passes.map(function (p, i) { return p.uid === without.passes[i].uid; }),
          withMs:withRows.median, withoutMs:without.median };
      }, EAST_IDS);
      console.log(bookmark + ' ambitions season median ms: with eastern rows ' + result.withMs.toFixed(1) +
        ', without ' + result.withoutMs.toFixed(1));
      expect(result.removed).toBe(EAST_IDS.length);
      expect({ state:result.state, rng:result.rng, uid:result.uid })
        .toEqual({ state:[true, true], rng:[true, true], uid:[true, true] });
    });
});
