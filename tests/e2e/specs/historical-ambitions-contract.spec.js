'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/ambitions.js',
  'js/agency.js',
  'js/mods.js',
  'js/modifiers.js',
  'js/treasury.js',
  'js/authority.js',
  'js/technology.js',
  'js/actions.js',
  'js/world.js',
  'js/title_ids.js',
  'js/ui_modals.js',
  'data/ambitions.js',
  'data/ambitions_west.js',
  'data/ambitions_east.js',
  'data/ambitions_south.js',
  'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const DEFAULT_IDS = ['normandy', 'norway', 'england', 'sicily'];
/* The four released records, without their display text. */
const TODAY = [
  { id:'normandy', region:'normandy', tier:5, culture:'norse', capital:'rouen', share:0.5,
    prestige:150, bonus:'tax', amount:0.1, days:1800, foundedYear:911 },
  { id:'norway', region:'norway', tier:6, share:0.75,
    prestige:250, bonus:'levy', amount:0.1, days:1800, foundedYear:872 },
  { id:'england', region:'england', tier:6, share:0.75,
    prestige:250, bonus:'tax', amount:0.1, days:1800, foundedYear:927 },
  { id:'sicily', region:'sicily', tier:6, share:0.5, island:'sicily',
    mainland:['apulia', 'calabria'],
    prestige:200, bonus:'tax', amount:0.1, days:1800, foundedYear:1130 }
];

/* Page helpers local to this spec. */
function installHelpers() {
  const s = FB.state;
  FB.game.setPaused(true);
  s.eventQueue = [];
  window.ct04 = {
    quiet:function () {
      Object.keys(s.realms).forEach(function (id) { s.realms[id].war = null; });
      s.player.war = null;
    },
    /* Living independent territorial courts in the AI's own sorted order. */
    courts:function () {
      return Object.keys(s.realms).sort().filter(function (id) {
        const r = s.realms[id], form = FB.governments.forRealm(s, id);
        return id !== 'player' && r.alive && !r.liege && r.ruler && r.treasury && r.rank &&
          form && form.id === 'territorial';
      });
    },
    give:function (rid, counties) {
      counties.forEach(function (pid) { s.owner[pid] = rid; s.holder[pid] = rid; });
      FB.invalidateRealmCache();
    },
    stage:function (rid, rank) {
      s.realms[rid].rank = rank;
      FB.invalidateRealmCache();
    },
    keepRows:function (rows, ids) {
      FBDATA.historicalAmbitions = rows.filter(function (d) { return ids.indexOf(d.id) >= 0; });
    },
    season:function () {
      delete s.historicalAmbitionSeason;
      FB.historicalAmbitionsSeason(s);
    },
    ambitionNews:function () {
      return s.log.filter(function (entry) {
        return entry.msg && /^news\.ambition\./.test(entry.msg.key);
      }).map(function (entry) { return entry.msg.key.slice('news.ambition.'.length); });
    },
    renderedNews:function () {
      return s.log.filter(function (entry) {
        return entry.msg && /^news\.ambition\./.test(entry.msg.key);
      }).map(function (entry) { return FB.renderMessage(entry.msg, { state:s }); });
    },
    ruler:function (counties, tier) {
      const p = s.player, c = s.chars[p.charId];
      this.quiet();
      p.tier = tier;
      p.provs = counties.slice();
      p.provinceId = counties[0];
      p.liege = null;
      p.travel = null;
      p.dead = false;
      p.flags.in_prison = false;
      p.gold = 50000; p.prestige = 50000; p.piety = 50000;
      c.born = s.date.year - 30;
      c.dead = false;
      c.culture = 'frankish';
      this.give('player', counties);
      FB.foundPlayerRealm(s);
      FB.invalidateRealmCache();
    }
  };
}

function defaultCase(bookmark, openIds) {
  return async function ({ page }, testInfo) {
    const journey = FRESH_JOURNEYS.filter(function (j) { return j.id === 'fresh-' + bookmark + '-farmer'; })[0];
    await startParityGame(page, testInfo, journey);
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (ids) {
      const s = FB.state, h = window.ct04;
      h.quiet();
      const rows = ids.map(function (id) {
        const row = Object.assign({}, FBDATA.historicalAmbitions.filter(function (d) { return d.id === id; })[0]);
        delete row.name; delete row.desc; delete row.news;
        return row;
      });
      // Later regional rows must not take the courts staged below.
      FBDATA.historicalAmbitions = FBDATA.historicalAmbitions.filter(function (d) { return ids.indexOf(d.id) >= 0; });
      const established = ids.filter(function (id) {
        return s.historicalAmbitions[id] && s.historicalAmbitions[id].established === true;
      });
      const open = FBDATA.historicalAmbitions.filter(function (d) { return established.indexOf(d.id) < 0; });
      const pool = h.courts();
      const cases = open.map(function (d, index) {
        const decoy = pool[index * 2], founder = pool[index * 2 + 1];
        const counties = d.id === 'normandy' ? FB.duchyCounties(d.region) : FB.kingdomCounties(d.region);
        // The earlier court holds one county only, so the later one founds.
        const spare = counties.filter(function (pid) { return pid !== d.capital; })[counties.length - 2];
        h.give(founder, counties.filter(function (pid) { return pid !== spare; }));
        h.give(decoy, [spare]);
        h.stage(founder, 2);
        if (d.culture) {
          s.realms[founder].ruler.culture = d.culture;
          s.realms[decoy].ruler.culture = d.culture;
        }
        return { id:d.id, decoy:decoy, founder:founder, county:counties.filter(function (pid) { return pid !== spare; })[0] };
      });
      const seen = cases.map(function (c) {
        const relevant = FB.historicalAmbitionRelevant(s, c.id, c.decoy);
        const early = FB.historicalAmbitionStatus(s, c.id, c.decoy);
        const status = FB.historicalAmbitionStatus(s, c.id, c.founder);
        return { decoyRelevant:relevant, decoyReady:early.ready, ready:status.ready, cost:status.cost,
          rewards:status.rewards, met:status.checks.every(function (check) { return check.met; }),
          labels:status.checks.map(function (check) { return check.label.replace(/\d+\/\d+/, 'n'); }),
          gold:FB.treasuryAvailable(s, c.founder) };
      });
      const rng = FB.getRngState();
      h.season();
      const after = cases.map(function (c) {
        const d = FBDATA.historicalAmbitions.filter(function (row) { return row.id === c.id; })[0];
        const realm = s.realms[c.founder];
        return { record:s.historicalAmbitions[c.id],
          expected:{ realmId:c.founder, turn:s.turn, endTurn:s.turn + 1800,
            cost:{ gold:0, prestige:0, piety:0 }, prestige:0 },
          title:[realm.titleKind, realm.titleId], tier:FB.realmRank.tier(realm, s) >= d.tier,
          gold:FB.treasuryAvailable(s, c.founder),
          bonus:FB.historicalAmbitionBonus(s, c.county, d.bonus),
          other:FB.historicalAmbitionBonus(s, c.county, d.bonus === 'tax' ? 'levy' : 'tax') };
      });
      const saved = JSON.stringify(s.historicalAmbitions);
      h.season();
      return { rows:rows, established:established.sort(), open:open.map(function (d) { return d.id; }),
        seen:seen, after:after, rngSame:rng === FB.getRngState(), once:saved === JSON.stringify(s.historicalAmbitions),
        news:h.ambitionNews().sort(),
        mainland:['apulia', 'calabria'].map(function (id) { return FBDATA.duchies[id].name; }).join(', ') };
    }, DEFAULT_IDS);

    expect(result.rows).toEqual(TODAY);
    expect(result.open).toEqual(openIds);
    expect(result.established).toEqual(DEFAULT_IDS.filter(function (id) { return openIds.indexOf(id) < 0; }).sort());
    const labels = {
      normandy:['Count rank or higher', 'Norse ruler', 'Regional counties: n', 'Control Rouen', 'At peace',
        'Independent or sworn to a king or emperor', 'Living ruler'],
      norway:['Count rank or higher', 'Regional counties: n', 'At peace', 'Independent ruler', 'Living ruler'],
      england:['Count rank or higher', 'Regional counties: n', 'At peace', 'Independent ruler', 'Living ruler'],
      sicily:['Count rank or higher', 'Regional counties: n', 'Island counties: n',
        'Control a county in: ' + result.mainland, 'At peace', 'Independent ruler', 'Living ruler']
    };
    openIds.forEach(function (id, i) {
      const seen = result.seen[i], after = result.after[i], title = id === 'normandy' ? 'duchy' : 'kingdom';
      expect(seen.decoyRelevant, id).toBe(true);
      expect(seen.decoyReady, id).toBe(false);
      expect(seen.ready, id).toBe(true);
      expect(seen.met, id).toBe(true);
      expect(seen.labels, id).toEqual(labels[id]);
      expect(seen.cost, id).toEqual({ gold:0, prestige:0, piety:0 });
      expect(seen.rewards, id).toEqual([]);
      expect(after.record, id).toEqual(after.expected);
      expect(after.title, id).toEqual([title, id]);
      expect(after.tier, id).toBe(true);
      expect(after.gold, id).toBe(seen.gold);
      expect(after.bonus, id).toBe(0.1);
      expect(after.other, id).toBe(0);
    });
    expect(result.rngSame).toBe(true);
    expect(result.once).toBe(true);
    expect(result.news).toEqual(openIds.slice().sort());
  };
}

test('the four default ambitions keep their records and AI rule in 867',
  defaultCase('867', DEFAULT_IDS));

test('the one unfinished default ambition of 1066 keeps its record and AI rule',
  defaultCase('1066', ['sicily']));

/* The island duchy shares the kingdom's id, so the recognition claim for the
   region reads the duchy: a count is quoted the price and cannot buy the crown,
   and a king founds it without a charge. */
test('a 1066 ruler meets the default Sicilian crown on the former terms', async function ({ page }, testInfo) {
  const journey = FRESH_JOURNEYS.filter(function (j) { return j.id === 'fresh-1066-farmer'; })[0];
  await startParityGame(page, testInfo, journey);
  await page.evaluate(installHelpers);
  const result = await page.evaluate(function () {
    const s = FB.state, h = window.ct04;
    function labels(status) {
      return status.checks.map(function (check) { return check.label.replace(/\d+\/\d+/, 'n'); });
    }
    function purse() { return [s.player.gold, s.player.prestige, s.player.piety, s.player.tier]; }
    h.ruler(FB.kingdomCounties('sicily'), 4);
    const count = FB.historicalAmbitionStatus(s, 'sicily');
    const price = FB.rankElevationCost(s, 4, 6);
    const held = purse();
    const refused = FB.completeHistoricalAmbition(s, 'sicily');
    const unchanged = JSON.stringify(purse()) === JSON.stringify(held) && !s.historicalAmbitions.sicily;
    h.ruler(FB.kingdomCounties('sicily'), 6);
    const status = FB.historicalAmbitionStatus(s, 'sicily');
    const before = purse();
    const done = FB.completeHistoricalAmbition(s, 'sicily');
    const after = purse();
    return { countReady:count.ready, countCost:count.cost, countLabels:labels(count), price:price,
      refused:refused, unchanged:unchanged,
      ready:status.ready, rewards:status.rewards, labels:labels(status), cost:status.cost,
      done:done, turn:s.turn, gold:after[0] - before[0], prestige:after[1] - before[1],
      piety:after[2] - before[2], tier:after[3],
      title:[s.realms.player.titleKind, s.realms.player.titleId],
      bonus:FB.historicalAmbitionBonus(s, FB.kingdomCounties('sicily')[0], 'tax'),
      news:h.ambitionNews(), text:h.renderedNews() };
  });
  const shared = ['At peace', 'Independent ruler', 'Adult ruler, alive and at home', 'Free from captivity'];
  expect(result.countReady).toBe(false);
  expect(result.countLabels.slice(4)).toEqual(shared.concat(['Title recognition requirements unmet']));
  expect(result.countCost).toEqual(result.price);
  expect(result.refused).toBeNull();
  expect(result.unchanged).toBe(true);
  expect(result.ready).toBe(true);
  expect(result.rewards).toEqual([]);
  expect(result.labels.slice(0, 3)).toEqual(['Count rank or higher', 'Regional counties: n', 'Island counties: n']);
  expect(result.labels.slice(4)).toEqual(shared);
  expect(result.cost).toEqual({ gold:0, prestige:0, piety:0 });
  expect(result.done).toEqual({ realmId:'player', turn:result.turn, endTurn:result.turn + 1800,
    cost:{ gold:0, prestige:0, piety:0 }, prestige:200 });
  expect([result.gold, result.prestige, result.piety]).toEqual([0, 200, 0]);
  expect(result.tier).toBe(6);
  expect(result.title).toEqual(['kingdom', 'sicily']);
  expect(result.bonus).toBe(0.1);
  expect(result.news).toEqual(['sicily', 'tax_reward']);
  expect(result.text[1]).toContain('+10% county tax income in controlled Sicily counties for 1800 days');
});

/* First configuration: a faith (through its lineage), a holy site and county
   modifier, recognition and knowledge rewards, with no timed bonus. */
const FAITH_MOD = {
  name:'Ambition contract faith and holy site',
  modifiers:{
    ct04_pilgrim_peace:{ name:'Pilgrim Peace', icon:'✡', desc:'Pilgrims keep the roads open.',
      scope:'county', days:720, fx:{ commonVoice:5 } }
  },
  historicalAmbitions:[{ id:'ct04_judah', name:'Restore Judah', desc:'Gather the hill country beneath one court.',
    news:'{realm} restores Judah.', region:'jerusalem', tier:5, capital:'jerusalem', share:0.5,
    prestige:90, bonus:'tax', amount:0, days:360,
    requirements:{ faiths:['jewish'], holySite:'pilgrim_jerusalem_jewish' },
    rewards:{ modifiers:[{ id:'ct04_pilgrim_peace', on:'capital' }], legitimacy:'civic_acceptance',
      technology:'windmill' } }]
};

async function startWithMod(page, testInfo, mod) {
  await openGameWithMods(page, testInfo, [mod]);
  await startDeterministicGame(page);
  await page.evaluate(installHelpers);
}

test('a JSON mod faith and holy site ambition completes for the player with its rewards',
  async function ({ page }, testInfo) {
    await startWithMod(page, testInfo, FAITH_MOD);
    const before = await page.evaluate(function () {
      const s = FB.state, h = window.ct04, me = s.chars[s.player.charId];
      const counties = FB.duchyCounties('jerusalem');
      h.ruler(counties, 4);
      me.religion = 'catholic';
      const christian = FB.historicalAmbitionStatus(s, 'ct04_judah');
      const hidden = FB.historicalAmbitionRelevant(s, 'ct04_judah');
      me.religion = 'rabbanite';
      const holder = s.holder.jerusalem;
      s.holder.jerusalem = h.courts()[0];
      FB.invalidateRealmCache();
      const away = FB.historicalAmbitionStatus(s, 'ct04_judah');
      s.holder.jerusalem = holder;
      FB.invalidateRealmCache();
      const status = FB.historicalAmbitionStatus(s, 'ct04_judah');
      FB.ui.showHistoricalAmbitions();
      function unmet(q) {
        return q.checks.filter(function (check) { return !check.met; }).map(function (check) { return check.label; });
      }
      return { counties:counties.length, lineage:FB.faithLineage('rabbanite', s),
        hidden:hidden, christian:unmet(christian), away:unmet(away), ready:status.ready,
        unmet:unmet(status), rewards:status.rewards,
        // The county bears the name its ruling culture uses (data/place_names.js).
        county:FB.world.byId.jerusalem.name,
        known:FB.hasTech(s, 'windmill', 'player') };
    });
    expect(before.counties).toBeGreaterThanOrEqual(2);
    expect(before.lineage).toContain('jewish');
    expect(before.hidden).toBe(false);
    expect(before.christian).toContain('Ruler of faith: ' + 'Judaism');
    expect(before.away).toContain('Control the holy site in ' + before.county);
    expect(before.unmet).toEqual([]);
    expect(before.ready).toBe(true);
    expect(before.known).toBe(false);
    expect(before.rewards).toEqual(['Pilgrim Peace in ' + before.county, 'Recognition as Civic acceptance',
      'Knowledge of Wind-Powered Milling']);
    const card = page.locator('[data-ambition-card="ct04_judah"]');
    await expect(card.locator('.ambition-requirements')).toContainText('Also grants Pilgrim Peace in ' + before.county);
    await card.locator('[data-ambition-complete]').click();
    await expect(page.locator('#ambition-continue')).toBeVisible();
    const after = await page.evaluate(function () {
      let s = FB.state;
      const h = window.ct04;
      function facts() {
        return { record:s.historicalAmbitions.ct04_judah.realmId, tier:s.player.tier,
          modifier:FB.hasModifier(s, 'ct04_pilgrim_peace', 'jerusalem'),
          recognized:FB.political.legitimacy(s, FB.political.realmReference('player'))
            .filter(function (row) { return row.source === 'civic_acceptance'; })
            .map(function (row) { return row.issuer; }),
          tech:FB.hasTech(s, 'windmill', 'player') };
      }
      const live = facts(), news = h.ambitionNews(), text = h.renderedNews();
      const bonus = FB.historicalAmbitionBonus(s, 'jerusalem', 'tax');
      FB.save.restore(JSON.parse(FB.save.serialize()));
      s = FB.state;
      return { live:live, restored:facts(), news:news, text:text, bonus:bonus,
        repeat:FB.completeHistoricalAmbition(s, 'ct04_judah') };
    });
    expect(after.live).toEqual({ record:'player', tier:5, modifier:true,
      recognized:[{ kind:'county', id:'jerusalem' }], tech:true });
    expect(after.restored).toEqual(after.live);
    expect(after.bonus).toBe(0);
    expect(after.repeat).toBeNull();
    expect(after.news).toEqual(['legitimacy_reward', 'technology_reward', 'ct04_judah', 'prestige_reward']);
    expect(after.text[1]).toContain('Wind-Powered Milling');
    expect(after.text[3]).toContain('The foundation grants 90 prestige.');
  });

test('a JSON mod faith and holy site ambition completes for an AI ruler', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, FAITH_MOD);
  const result = await page.evaluate(function () {
    const s = FB.state, h = window.ct04;
    h.quiet();
    h.keepRows(FBDATA.historicalAmbitions, ['ct04_judah']);
    const rid = h.courts()[0], realm = s.realms[rid];
    h.give(rid, FB.duchyCounties('jerusalem'));
    h.stage(rid, 1);
    realm.ruler.religion = 'catholic';
    realm.religion = 'catholic';
    const christian = FB.historicalAmbitionRelevant(s, 'ct04_judah', rid);
    h.season();
    const early = !!s.historicalAmbitions.ct04_judah;
    realm.ruler.religion = 'rabbanite';
    realm.religion = 'rabbanite';
    const known = FB.hasTech(s, 'windmill', rid);
    const rng = FB.getRngState();
    h.season();
    return { christian:christian, early:early, known:known, rng:rng === FB.getRngState(),
      record:s.historicalAmbitions.ct04_judah && s.historicalAmbitions.ct04_judah.realmId, rid:rid,
      modifier:FB.hasModifier(s, 'ct04_pilgrim_peace', 'jerusalem'),
      recognized:FB.political.legitimacy(s, FB.political.realmReference(rid))
        .filter(function (row) { return row.source === 'civic_acceptance'; }).length,
      tech:FB.hasTech(s, 'windmill', rid),
      title:[realm.titleKind, realm.titleId], news:h.ambitionNews() };
  });
  expect(result.christian).toBe(false);
  expect(result.early).toBe(false);
  expect(result.known).toBe(false);
  expect(result.record).toBe(result.rid);
  expect(result.modifier).toBe(true);
  expect(result.recognized).toBe(1);
  expect(result.tech).toBe(true);
  expect(result.title).toEqual(['duchy', 'jerusalem']);
  expect(result.rng).toBe(true);
  expect(result.news).toEqual(['ct04_judah']);
});

/* Second configuration: a county and an empire foundation with the remaining
   requirements and declared AI chance and cost. */
const TERMS_MOD = {
  name:'Ambition contract county and empire terms',
  modifiers:{
    ct04_palace_order:{ name:'Palace Order', icon:'🏛', desc:'Royal officers keep the peace.',
      scope:'county', days:360, fx:{ commonVoice:2 } }
  },
  historicalAmbitions:[
    { id:'ct04_palace', name:'Hold the palace county', desc:'Keep the palace and its household.',
      news:'{realm} holds the palace county.', region:'aachen', tier:4, share:1,
      prestige:40, bonus:'levy', amount:0.05, days:360,
      requirements:{ cultures:['gothic'], eras:['early_medieval'], yearMin:800, yearMax:900,
        governmentForms:['territorial'], governmentLabel:'A territorial lordship',
        landmark:'palatine_chapel', buildingRole:'worship', vassals:1, treasury:50 },
      rewards:{ tradition:'byzantine' },
      ai:{ cost:100 } },
    { id:'ct04_crown', name:'Crown the West', desc:'Gather the western lands beneath one crown.',
      news:'{realm} takes the western crown.', region:'francia', tier:7, share:0.5,
      prestige:300, bonus:'tax', amount:0.1, days:720,
      rewards:{ modifiers:[{ id:'ct04_palace_order', on:'held' }] },
      ai:{ chance:1, cost:900, governmentForms:{ territorial:{ chance:0.5, cost:200 } } } }
  ]
};

function empireCounties() {
  return FB.empireKingdoms('francia').reduce(function (all, kid) {
    return all.concat(FB.kingdomCounties(kid));
  }, []);
}

test('AI rulers pay declared ambition terms for county and empire foundations', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, TERMS_MOD);
  await page.evaluate('window.ct04Empire = ' + empireCounties.toString());
  const result = await page.evaluate(function () {
    const s = FB.state, h = window.ct04;
    h.quiet();
    const rows = FBDATA.historicalAmbitions;
    h.keepRows(rows, ['ct04_palace']);
    const pool = h.courts();
    const count = pool.filter(function (id) { return !FB.realmDirectVassals(s, id).length; })[0];
    const others = pool.filter(function (id) { return id !== count; });
    const crown = others[0], vassal = others[1];
    const court = s.realms[count];
    h.give(count, ['aachen']);
    h.stage(count, 1);
    court.ruler.culture = 'burgundian';
    s.buildings.aachen = [];
    FB.invalidateBuildingIndex(s, 'aachen');
    court.treasury.militaryAccrued = 0;
    court.treasury.gold = 60;
    const unmet = function () {
      return FB.historicalAmbitionStatus(s, 'ct04_palace', count).checks
        .filter(function (check) { return !check.met; }).map(function (check) { return check.label; });
    };
    const bare = unmet();
    s.buildings.aachen = [{ s:0, id:'palatine_chapel' }];
    FB.invalidateBuildingIndex(s, 'aachen');
    s.realms[vassal].liege = count;
    FB.invalidateRealmCache();
    const poor = unmet();
    h.season();
    const unpaid = { record:!!s.historicalAmbitions.ct04_palace, gold:court.treasury.gold,
      direct:FB.completeHistoricalAmbition(s, 'ct04_palace', count) };
    court.treasury.gold = 500;
    let rng = FB.getRngState();
    h.season();
    const palace = { record:s.historicalAmbitions.ct04_palace, gold:court.treasury.gold,
      rng:rng === FB.getRngState(), style:court.nameStyle,
      bonus:FB.historicalAmbitionBonus(s, 'aachen', 'levy'),
      tradition:FB.techTraditionsForRealm(s, count).indexOf('byzantine') >= 0 };

    h.keepRows(rows, ['ct04_crown']);
    const ruler = s.realms[crown];
    const lands = window.ct04Empire().filter(function (pid) { return pid !== 'aachen'; });
    h.give(crown, lands);
    h.stage(crown, 2);
    h.quiet();
    ruler.treasury.militaryAccrued = 0;
    ruler.treasury.gold = 1000;
    const terms = FB.agencyAmbitionTerms(s, FBDATA.historicalAmbitions.filter(function (d) {
      return d.id === 'ct04_crown';
    })[0], crown);
    rng = FB.getRngState();
    let seasons = 0, chargedEarly = false;
    while (!s.historicalAmbitions.ct04_crown && seasons < 40) {
      h.season();
      seasons++;
      if (!s.historicalAmbitions.ct04_crown && ruler.treasury.gold !== 1000) chargedEarly = true;
    }
    const drawn = rng !== FB.getRngState();
    const quiet = FB.getRngState();
    const never = FB.agencyAmbitionPursues({ chance:0, cost:5 });
    return { bare:bare, poor:poor, unpaid:unpaid, palace:palace, count:count, crown:crown,
      terms:terms, drawn:drawn, chargedEarly:chargedEarly, never:never, neverDrew:quiet !== FB.getRngState(),
      record:s.historicalAmbitions.ct04_crown, gold:ruler.treasury.gold,
      tier:FB.realmRank.tier(ruler, s), title:[ruler.titleKind, ruler.titleId],
      modified:lands.every(function (pid) { return FB.hasModifier(s, 'ct04_palace_order', pid); }),
      elsewhere:FB.hasModifier(s, 'ct04_palace_order', 'aachen'),
      bonus:FB.historicalAmbitionBonus(s, lands[0], 'tax'), news:h.ambitionNews() };
  });
  expect(result.bare).toContain('Hold the completed Palatine Chapel of Aachen in Aachen');
  expect(result.bare.some(function (label) { return label.indexOf('Direct ') === 0; })).toBe(true);
  expect(result.poor).toHaveLength(1);
  expect(result.poor[0]).toContain('Treasury of at least');
  expect(result.unpaid).toEqual({ record:false, gold:60, direct:null });
  expect(result.palace.record.realmId).toBe(result.count);
  expect(result.palace.record.cost).toEqual({ gold:100, prestige:0, piety:0 });
  expect(result.palace.gold).toBe(400);
  expect(result.palace.rng).toBe(true);
  expect(result.palace.style).toEqual({ kind:'realm', place:'Aachen' });
  expect(result.palace.bonus).toBe(0.05);
  expect(result.palace.tradition).toBe(true);
  expect(result.terms).toEqual({ chance:0.5, cost:200 });
  expect(result.drawn).toBe(true);
  expect(result.chargedEarly).toBe(false);
  expect(result.never).toBe(false);
  expect(result.neverDrew).toBe(false);
  expect(result.record.realmId).toBe(result.crown);
  expect(result.record.cost).toEqual({ gold:200, prestige:0, piety:0 });
  expect(result.gold).toBe(800);
  expect(result.tier).toBe(7);
  expect(result.title).toEqual(['empire', 'francia']);
  expect(result.modified).toBe(true);
  expect(result.elsewhere).toBe(false);
  expect(result.bonus).toBe(0.1);
  expect(result.news).toEqual(['ct04_palace', 'ct04_crown']);
});

test('the player founds the county and empire ambitions without paying AI terms', async function ({ page }, testInfo) {
  await startWithMod(page, testInfo, TERMS_MOD);
  await page.evaluate('window.ct04Empire = ' + empireCounties.toString());
  const result = await page.evaluate(function () {
    const s = FB.state, h = window.ct04, me = s.chars[s.player.charId];
    s.buildings.aachen = [];
    FB.invalidateBuildingIndex(s, 'aachen');
    h.ruler(['aachen'], 4);
    me.culture = 'burgundian';
    s.realms[h.courts()[0]].liege = 'player';
    FB.invalidateRealmCache();
    const bare = FB.historicalAmbitionStatus(s, 'ct04_palace').checks
      .filter(function (check) { return !check.met; }).map(function (check) { return check.label; });
    s.buildings.aachen = [{ s:0, id:'palatine_chapel' }];
    FB.invalidateBuildingIndex(s, 'aachen');
    const palace = FB.historicalAmbitionStatus(s, 'ct04_palace');
    let gold = s.player.gold;
    const palaceDone = FB.completeHistoricalAmbition(s, 'ct04_palace');
    const county = { ready:palace.ready, rewards:palace.rewards,
      unmet:palace.checks.filter(function (check) { return !check.met; }).map(function (check) { return check.label; }),
      done:!!palaceDone, paid:gold - s.player.gold, tier:s.player.tier,
      place:s.realms.player.nameStyle.place };
    const lands = window.ct04Empire();
    h.ruler(lands, 6);
    me.religion = 'catholic';
    const crown = FB.historicalAmbitionStatus(s, 'ct04_crown');
    const price = FB.rankElevationCost(s, 6, 7);
    gold = s.player.gold;
    const done = FB.completeHistoricalAmbition(s, 'ct04_crown');
    return { bare:bare, county:county, ready:crown.ready,
      shown:FB.renderTitleSnapshot(crown.elevation.titleData),
      price:price, done:done, paid:gold - s.player.gold, tier:s.player.tier,
      title:[s.realms.player.titleKind, s.realms.player.titleId],
      modified:FB.hasModifier(s, 'ct04_palace_order', lands[0]), news:h.ambitionNews() };
  });
  expect(result.bare).toEqual(['Hold the completed Palatine Chapel of Aachen in Aachen',
    'Own a building that serves as a house of prayer']);
  expect(result.county.unmet).toEqual([]);
  expect(result.county.ready).toBe(true);
  expect(result.county.rewards).toHaveLength(1);
  expect(result.county.done).toBe(true);
  expect(result.county.paid).toBe(0);
  expect(result.county.tier).toBe(4);
  expect(result.county.place).toBe('Aachen');
  expect(result.ready).toBe(true);
  expect(result.shown).toContain('Francia');
  expect(result.done.cost).toEqual(result.price);
  expect(result.paid).toBe(result.price.gold);
  expect(result.tier).toBe(7);
  expect(result.title).toEqual(['empire', 'francia']);
  expect(result.modified).toBe(true);
  expect(result.news).toContain('modifier_reward');
  expect(result.news).toContain('ct04_crown');
});

test('contract fields reject unsupported values without changing data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function () {
    const base = { id:'ct04_probe', name:'Probe', desc:'Probe.', news:'{realm} probes.', region:'jerusalem',
      tier:5, share:0.5, prestige:1, bonus:'tax', amount:0, days:1 };
    function errors(patch) {
      return FB.mods.validate({ name:'Ambition contract rejection',
        historicalAmbitions:[Object.assign({}, base, patch)] });
    }
    const cases = [
      [{ tier:8 }, '.region'],
      [{ tier:4, region:'francia' }, '.region'],
      [{ tier:7, region:'syria' }, '.region'],
      [{ requirements:{ dynasty:'x' } }, '.requirements.dynasty'],
      [{ requirements:{ faiths:['missing_faith'] } }, '.requirements.faiths'],
      [{ requirements:{ cultures:[] } }, '.requirements.cultures'],
      [{ requirements:{ eras:['missing_era'] } }, '.requirements.eras'],
      [{ requirements:{ yearMin:900, yearMax:800 } }, '.requirements.yearMin'],
      [{ requirements:{ governmentForms:['territorial'] } }, '.requirements.governmentLabel'],
      [{ requirements:{ holySite:'study_roma' } }, '.requirements.holySite'],
      [{ requirements:{ landmark:'missing_building' } }, '.requirements.landmark'],
      [{ requirements:{ buildingRole:'missing_role' } }, '.requirements.buildingRole'],
      [{ requirements:{ vassals:0 } }, '.requirements.vassals'],
      [{ requirements:{ treasury:-1 } }, '.requirements.treasury'],
      [{ rewards:{ modifiers:[{ id:'missing_modifier', on:'capital' }] } }, '.rewards.modifiers[0].id'],
      [{ rewards:{ modifiers:[{ id:'civic_guarantees', on:'everywhere' }] } }, '.rewards.modifiers[0].on'],
      [{ rewards:{ legitimacy:'army_acclamation' } }, '.rewards.legitimacy'],
      [{ rewards:{ technology:'missing_technology' } }, '.rewards.technology'],
      [{ rewards:{ tradition:'missing_tradition' } }, '.rewards.tradition'],
      [{ rewards:{ title:'yes' } }, '.rewards.title'],
      [{ ai:{ chance:2 } }, '.ai.chance'],
      [{ ai:{} }, '.ai requires'],
      [{ ai:{ governmentForms:{ missing_form:{ cost:1 } } } }, '.ai.governmentForms.missing_form']
    ];
    const probe = function () {
      return [JSON.stringify(FBDATA.historicalAmbitions), FB.getRngState(), FB.getUidCounter()].join('|');
    };
    const before = probe();
    const missed = cases.filter(function (row) {
      return !errors(row[0]).some(function (error) {
        return error.indexOf('historicalAmbitions.ct04_probe' + row[1]) >= 0;
      });
    }).map(function (row) { return row[1] + ': ' + errors(row[0]).join(' / '); });
    return { valid:errors({}), missed:missed, pure:probe() === before };
  });
  expect(result.valid).toEqual([]);
  expect(result.missed).toEqual([]);
  expect(result.pure).toBe(true);
});
