'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_church_peace.js', 'js/government_powers.js', 'js/government_ecclesiastical.js',
  'js/ecclesiastical_strategies.js', 'js/ecclesiastical_validation.js', 'js/authority.js', 'js/treasury.js',
  'js/justice.js', 'js/agency.js', 'js/wars.js', 'js/actions.js', 'js/world.js', 'js/institutions.js', 'js/mods.js',
  'js/ui_ecclesiastical.js', 'js/ui_modals.js', 'data/government_powers.js', 'data/government_powers_church.js',
  'data/ecclesiastical_profiles.js', 'data/bookmark_1204.js', 'data/buildings_learning_care.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { startDeterministicGame } = require('../support/game/start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const ROME = { bookmark:'1204', code:'ECCLESIA-1204-farmer-roma-m-Leo' };
const RIVER = { bookmark:'river_lands_world', code:'RIVER-river_lands_world-river_sister-river_cloister-f-Reader' };
function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/church-peace-' + name + '.json'), 'utf8');
}

/* Page helpers: a local person, a season settled without the days between, and
   a stamp that shows nothing was changed or drawn. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.treasuryInitialize(FB.state);
    window.PEACE = {
      must:function (q) {
        if (!FB.churchPeace.act(FB.state, q)) throw new Error('Not done: ' + JSON.stringify(q) + ' now ' +
          JSON.stringify(q && FB.churchPeace.quote(FB.state, q.realmId, q.deed, q.terms)));
        return true;
      },
      person:function (rid, pid, role) {
        const s = FB.state;
        const c = FB.makeCharacter(s, { name:'Local', sex:'m', culture:FB.ecclesiasticalGovernment.incumbent(s, rid).culture,
          religion:s.realms[rid].religion, born:s.date.year - 35, role:'notable', station:1, quality:0, traitsN:0 });
        c.homeProvinceId = pid;
        if (role) c.role = role;
        return c;
      },
      // The pope proclaims by choice in these cases, not by the seeded chance.
      quiet:function () {
        FBDATA.governmentPowers.religious_peace.numbers.aiChance = 0;
        FB.governmentPowers.invalidate();
        const got = FB.governmentPowers.get(FB.state, 'papacy_1204', 'church_peace');
        if (!got || got.numbers.aiChance !== 0) throw new Error('The chance could not be set: ' + JSON.stringify(got));
      },
      align:function () { FB.state.turn = Math.floor(FB.state.turn / 90) * 90; },
      nextSeason:function () {
        FB.state.turn = (Math.floor(FB.state.turn / 90) + 1) * 90;
        FB.churchPeace.season(FB.state);
      },
      stamp:function () { return JSON.stringify([FB.state, FB.getRngState(), FB.getUidCounter()]); }
    };
  });
}

test('a pope’s holy peace covers the lands and agreeing neighbors, costs those who break it, and ends kept or lost',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, C = FB.churchPeace, rid = 'papacy_1204', out = {};
      PEACE.quiet();
      s.realms[rid].treasury.gold = 1000;

      const before = PEACE.stamp(), q =C.quote(s, rid, 'peace_proclaim', {});
      C.view(s, rid); C.fugitives(s, rid); C.guarding(s, 'roma');
      out.pure = before === PEACE.stamp();
      out.quote = [q.blocker, q.own, q.counties.length > q.own, q.cost === 5 * q.counties.length, (q.end - s.turn) / 90];
      const near = q.counties.filter(function (pid) { return s.holder[pid] !== rid; });
      if (!near.length) throw new Error('No neighbor could join: ' + JSON.stringify(q));

      // A quote from another day does nothing.
      const gold = FB.treasuryAvailable(s, rid);
      s.turn++;
      out.stale = [C.act(s, q), FB.treasuryAvailable(s, rid) === gold, s.churchPeace === undefined];
      s.turn--;

      // A neighbor whose lord thinks badly of the pope does not join.
      FB.adjustRulerRegard(s, s.holder[near[0]], rid, -200, 'test');
      const cooler = C.quote(s, rid, 'peace_proclaim', {});
      out.left = [cooler.counties.indexOf(near[0]) < 0, cooler.counties.length <= q.counties.length, cooler.own === q.own];
      PEACE.must(cooler);
      const peace = s.churchPeace[rid].peace;
      out.peace = [peace.counties.length === cooler.counties.length, peace.end === cooler.end, peace.breaches];
      out.spent = gold - FB.treasuryAvailable(s, rid) - cooler.cost;
      out.again = C.quote(s, rid, 'peace_proclaim', {}).blocker;
      out.guard = [C.guarding(s, 'roma').realmId, C.guarding(s, 'durham')];

      // A war for a covered county costs the breaker prestige and regard, and still begins.
      const breaker = Object.keys(s.realms).sort().filter(function (id) {
        const x = s.realms[id];
        return id !== rid && id !== 'player' && x.alive && x.capital && x.liege !== rid && s.realms[rid].liege !== id &&
          !FB.ordinaryWarBetween(s, id, rid);
      });
      if (breaker.length < 2) throw new Error('No realm to break the peace');
      s.realms[breaker[0]].prestige = 50;
      const regard = FB.rulerRegard(s, rid, breaker[0]);
      const war = FB.registerOrdinaryWar(s, breaker[0], { enemy:rid, target:'roma', casus:{ type:'aggression' }, legacy:false });
      if (!war) throw new Error('The war did not begin');
      out.war = [!!FB.ordinaryWarById(s, war.id), peace.breaches, peace.broken[0].by === breaker[0], peace.broken[0].how,
        s.realms[breaker[0]].prestige, regard - FB.rulerRegard(s, rid, breaker[0])];
      // A war of another kind is not a private war and costs nothing.
      FB.registerOrdinaryWar(s, breaker[1], { enemy:rid, target:'roma', casus:{ type:'enforcement' }, legacy:false });
      out.exempt = peace.breaches;

      // Unbroken peaces are kept, and broken ones lost.
      s.turn = peace.end;
      C.season(s);
      out.lost = [s.churchPeace[rid].lost, s.churchPeace[rid].kept || 0, s.churchPeace[rid].peace === undefined];
      const second = C.quote(s, rid, 'peace_proclaim', {});
      out.second = second.blocker;
      PEACE.must(second);
      const prestige = s.realms[rid].prestige || 0, end = s.churchPeace[rid].peace.end;
      s.turn = end;
      C.season(s);
      out.kept = [s.churchPeace[rid].kept, s.churchPeace[rid].lost, (s.realms[rid].prestige || 0) - prestige];

      // Before the Peace of God there is none, and with no row the office plays as before.
      s.date.year = 988;
      out.early = [C.quote(s, rid, 'peace_proclaim', {}), C.view(s, rid).peace];
      s.date.year = 1204;
      PEACE.must(C.quote(s, rid, 'peace_proclaim', {}));
      FBDATA.governmentPowers = {};
      out.none = [C.quote(s, rid, 'peace_proclaim', {}), C.view(s, rid), C.guarding(s, 'roma').realmId];
      out.review = FBDATA.techImpactReviews.features.church_holy_peace.mode;
      return out;
    });
    expect(r.pure).toBe(true);
    expect(r.quote).toEqual(['', expect.any(Number), true, true, 4]);
    expect(r.stale).toEqual([false, true, true]);
    expect(r.left).toEqual([true, true, true]);
    expect(r.peace).toEqual([true, true, 0]);
    expect(Math.abs(r.spent)).toBeLessThan(0.11);
    expect(r.again).toContain('A peace is in force until');
    expect(r.guard).toEqual(['papacy_1204', null]);
    expect(r.war).toEqual([true, 1, true, 'warred', 40, 15]);
    expect(r.exempt).toBe(1);
    expect(r.lost).toEqual([1, 0, true]);
    expect(r.second).toBe('');
    expect(r.kept).toEqual([1, 1, 20]);
    expect(r.early).toEqual([null, false]);
    expect(r.none).toEqual([null, null, 'papacy_1204']);
    expect(r.review).toBe('none');
  });

test('a pope shelters one fugitive from a feud and another from a lord, and turns a third away',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, C = FB.churchPeace, rid = 'papacy_1204', out = {};
      PEACE.quiet();
      s.realms[rid].treasury.gold = 1000;
      FB.setCountySupport(s, 'roma', 50);

      // A neighboring lord's ruler, and a lesser lord with a feud.
      const near = C.quote(s, rid, 'peace_proclaim', {}).counties.filter(function (pid) { return s.holder[pid] !== rid; });
      const lordRealm = Object.keys(s.realms).sort().filter(function (id) {
        const ruler = id !== rid && id !== 'player' && s.realms[id].alive && FB.realmRulerCharacterSnapshot(s, id);
        return !!ruler && !!s.chars[ruler.id] && FB.justiceRulerEligible(s, ruler.id);
      })[0];
      if (!lordRealm) throw new Error('No ruler can pursue anyone');
      const ruler = FB.realmRulerCharacterSnapshot(s, lordRealm);
      const feud = PEACE.person(rid, 'roma', 'lord');
      const hunted = [PEACE.person(rid, 'roma'), PEACE.person(rid, 'benevento'), PEACE.person(rid, 'roma')];
      const rows = [FB.justiceRecordOffense(s, feud.id, hunted[0].id, 'blackmail', 'material', true, null),
        FB.justiceRecordOffense(s, ruler.id, hunted[1].id, 'blackmail', 'material', true, null),
        FB.justiceRecordOffense(s, ruler.id, hunted[2].id, 'blackmail', 'material', true, null)];
      if (rows.some(function (row) { return !row; })) throw new Error('A case was not recorded: ' + JSON.stringify(rows));
      out.near = near.length > 0;

      const before = PEACE.stamp(), now = C.view(s, rid);
      const grants = rows.map(function (row) { return C.quote(s, rid, 'sanctuary_grant', { offenseId:row.id }); });
      const refuses = rows.map(function (row) { return C.quote(s, rid, 'sanctuary_refuse', { offenseId:row.id }); });
      out.pure = before === PEACE.stamp();
      out.listed = [now.fugitives.length, grants.map(function (q) { return q.blocker; }), refuses.map(function (q) { return q.blocker; }),
        grants[0].pursuerRealm, grants[1].pursuerRealm === lordRealm];

      // Nobody may arrest someone who is sheltered. Permission is granted here so the shelter alone decides.
      const permission = FB.political.permission;
      function arrest(actor, target, id) {
        FB.political.permission = function () { return { allowed:true }; };
        try { const p = FB.justiceArrestProjection(s, actor, target, id); return [p.ready, p.blocker]; }
        finally { FB.political.permission = permission; }
      }
      out.open = arrest(feud.id, hunted[0].id, rows[0].id);

      // Shelter the first: the people are glad and a lord is not.
      const support = FB.countySupportBase(s, 'roma'), gold = FB.treasuryAvailable(s, rid);
      PEACE.must(grants[0]);
      out.granted = [FB.countySupportBase(s, 'roma') - support, gold - FB.treasuryAvailable(s, rid) - grants[0].cost,
        !!C.sheltered(s, hunted[0].id), C.view(s, rid).sheltered.length, C.quote(s, rid, 'sanctuary_grant', { offenseId:rows[0].id })];
      out.shelter = arrest(feud.id, hunted[0].id, rows[0].id);

      // Shelter another from a ruling lord, who thinks less of the pope for it.
      const favor = FB.rulerRegard(s, lordRealm, rid);
      PEACE.must(grants[1]);
      out.anger = favor - FB.rulerRegard(s, lordRealm, rid);

      // Turn the third away: the lord is pleased and the people are not.
      const refused = FB.rulerRegard(s, lordRealm, rid), local = FB.countySupportBase(s, 'roma');
      PEACE.must(refuses[2]);
      out.refused = [FB.rulerRegard(s, lordRealm, rid) - refused, local - FB.countySupportBase(s, 'roma'),
        !!C.sheltered(s, hunted[2].id), C.quote(s, rid, 'sanctuary_refuse', { offenseId:rows[2].id }),
        C.fugitives(s, rid).length];
      out.after = arrest(ruler.id, hunted[2].id, rows[2].id);

      // The shelter ends by itself.
      out.until = (s.churchPeace[rid].shelter[rows[0].id].until - s.turn) / 90;
      s.turn = s.churchPeace[rid].shelter[rows[0].id].until;
      C.season(s);
      out.over = [C.sheltered(s, hunted[0].id), C.sheltered(s, hunted[1].id), (s.churchPeace[rid].refused || {})[rows[2].id] !== undefined];
      out.review = FBDATA.techImpactReviews.features.church_sanctuary_shelter.mode;
      return out;
    });
    expect(r.pure).toBe(true);
    expect(r.listed).toEqual([3, ['', '', ''], ['', '', ''], null, true]);
    expect(r.open).toEqual([true, null]);
    expect(r.granted.slice(0, 3)).toEqual([3, expect.any(Number), true]);
    expect(Math.abs(r.granted[1])).toBeLessThan(0.11);
    expect(r.granted[3]).toBe(1);
    expect(r.granted[4]).toBeNull();
    expect(r.shelter).toEqual([false, 'under_shelter']);
    expect(r.anger).toBe(10);
    expect(r.refused.slice(0, 3)).toEqual([5, 3, false]);
    expect(r.refused[3]).toBeNull();
    expect(r.refused[4]).toBe(0);
    expect(r.after[1]).not.toBe('under_shelter');
    expect(r.until).toBe(8);
    expect(r.over).toEqual([null, null, true]);
    expect(r.review).toBe('none');
  });

test('a pope looks after pilgrims only where a see or shrine stands, and the offerings and standing follow',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, C = FB.churchPeace, rid = 'papacy_1204', out = {};
      PEACE.quiet();
      s.realms[rid].treasury.gold = 1000;
      PEACE.align();
      // Start with no shrine building in these two counties and no guesthouse.
      ['roma', 'benevento'].forEach(function (pid) {
        s.buildings = s.buildings || {};
        s.buildings[pid] = (s.buildings[pid] || []).filter(function (b) {
          return ['monastic_house', 'cathedral', 'hospice'].indexOf(typeof b === 'string' ? b : b.id) < 0;
        });
        FB.invalidateBuildingIndex(s, pid);
      });

      // The county of the see is a place. A county with nothing is not.
      const before = PEACE.stamp();
      const none = C.quote(s, rid, 'care_road', { provinceId:'benevento' }), noHostel = C.quote(s, rid, 'care_hostel', { provinceId:'roma' });
      out.blocked = [none.blocker, noHostel.blocker, C.quote(s, rid, 'care_road', { provinceId:'durham' })];
      out.pure = before === PEACE.stamp();
      s.buildings.benevento.push({ s:0, id:'cathedral' });
      s.buildings.roma.push({ s:0, id:'hospice' });
      FB.invalidateBuildingIndex(s, 'benevento'); FB.invalidateBuildingIndex(s, 'roma');
      const places = C.view(s, rid).counties.map(function (c) { return c.id + ':' + c.places; }).sort();
      out.places = places.filter(function (p) { return p === 'roma:1' || p === 'benevento:1'; });
      const road = C.quote(s, rid, 'care_road', { provinceId:'roma' }), hostel = C.quote(s, rid, 'care_hostel', { provinceId:'roma' });
      const festival = C.quote(s, rid, 'care_festival', { provinceId:'roma' });
      out.quotes = [road.blocker, hostel.blocker, festival.blocker, road.cost, hostel.cost, festival.cost, road.pilgrims, road.keep, hostel.keep, festival.standing];

      // Money is the first thing missing.
      const reserve = FB.ecclesiasticalGovernment.profile(s, rid).reserve;
      s.realms[rid].treasury.gold = reserve;
      out.poor = C.quote(s, rid, 'care_road', { provinceId:'roma' }).blocker;
      s.realms[rid].treasury.gold = 1000;

      const gold = FB.treasuryAvailable(s, rid), prestige = s.realms[rid].prestige || 0;
      // Each deed changes what the next would bring, so each is reviewed again.
      PEACE.must(road);
      PEACE.must(C.quote(s, rid, 'care_hostel', { provinceId:'roma' }));
      PEACE.must(C.quote(s, rid, 'care_festival', { provinceId:'roma' }));
      out.paid = gold - FB.treasuryAvailable(s, rid) - (road.cost + hostel.cost + festival.cost);
      out.held = C.view(s, rid).counties.filter(function (c) { return c.id === 'roma'; })[0].held;
      out.again = C.quote(s, rid, 'care_road', { provinceId:'roma' }).blocker;
      out.county = PEACE.stamp().length > 0 && C.quote(s, rid, 'care_road', { provinceId:'benevento' }).ok;

      // Four seasons of offerings, less the hostel, and then it is over.
      const seasons = [];
      for (let i = 0; i < 5; i++) {
        const was = FB.treasuryAvailable(s, rid);
        PEACE.nextSeason();
        seasons.push(Math.round((FB.treasuryAvailable(s, rid) - was) * 10) / 10);
      }
      out.seasons = seasons;
      out.last = C.view(s, rid).counties.filter(function (c) { return c.id === 'roma'; })[0];
      out.standing = (s.realms[rid].prestige || 0) - prestige;
      out.gone = s.churchPeace === undefined;
      out.review = FBDATA.techImpactReviews.features.pilgrim_hostels_roads.mode;
      return out;
    });
    expect(r.blocked[0]).toBe('No shrine or see stands here.');
    expect(r.blocked[1]).toBe('A guesthouse must stand here first.');
    expect(r.blocked[2]).toBeNull();
    expect(r.pure).toBe(true);
    expect(r.places).toEqual(['benevento:1', 'roma:1']);
    // One place: 20 pilgrims at 0.25 gold, with 30, 50 and 60 percent more.
    expect(r.quotes.slice(0, 3)).toEqual(['', '', '']);
    expect(r.quotes.slice(3)).toEqual([15, 20, 25, 26, 0, 2, 5]);
    expect(r.poor).toContain('Requires');
    expect(Math.abs(r.paid)).toBeLessThan(0.11);
    expect(r.held).toEqual({ hostel:true, road:true, festival:true });
    expect(r.again).toContain('Already in place until');
    expect(r.county).toBe(true);
    // 20 x 2.4 = 48 pilgrims leave 12 gold; the hostel costs 2.
    expect(r.seasons.slice(0, 4).every(function (n) { return Math.abs(n - 10) < 0.3; })).toBe(true);
    expect(Math.abs(r.seasons[4])).toBeLessThan(0.11);
    expect(r.last.held).toEqual({ hostel:false, road:false, festival:false });
    expect(r.standing).toBe(20);
    expect(r.gone).toBe(true);
    expect(r.review).toBe('none');
  });

test('a raid on a county under a holy peace costs the raider and still happens',
  async function ({ page }, info) {
    await openTitle(page, info);
    await startDeterministicGame(page);
    const r = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], home = 'london', out = {};
      p.tier = 4; p.liege = null; p.provinceId = home; p.provs = [home]; p.travel = null; p.war = null;
      p.gold = 10000; p.prestige = 100; p.piety = 50;
      me.culture = 'norse'; me.religion = 'norse_pagan'; me.skills.mar = 12; me.skills.ste = 20; me.prowess = 20;
      s.dev[home] = 20; s.buildings[home] = [];
      FB.foundPlayerRealm(s);
      for (let slot = 0; slot < FB.settlementVisibleCount(s, home); slot++) FB.revertSettlementLordship(s, home, slot);
      FB.invalidateBuildingIndex(s, home); FB.invalidateSettlementLordships(s, home);
      if (s.armyDown) delete s.armyDown.player;
      if (s.armyDownSurvival) delete s.armyDownSurvival.player;
      const target = Object.keys(FB.world.adj[home]).find(function (pid) { return FB.world.byId[pid] && !FB.world.byId[pid].wasteland; });
      s.realms.raid_fixture = { id:'raid_fixture', name:'Raid Border County', color:'#775544', rank:1, alive:true, capital:target, liege:null,
        religion:'catholic', ruler:{ name:'Border Defender', sex:'m', culture:FB.world.byId[target].culture, age:40, mar:4, generation:1 } };
      s.owner[target] = 'raid_fixture'; s.holder[target] = 'raid_fixture'; s.dev[target] = 2; s.buildings[target] = [];
      s.alliances = []; s.pacts = {};
      FB.invalidateRealmCache(); FB.invalidateBuildingIndex(s, target); FB.invalidateSettlementLordships(s, target);

      // A peace saved by a ruler who proclaimed it, with the terms it was proclaimed under.
      s.churchPeace = { raid_fixture:{ paid:Math.floor(s.turn / 90), peace:{ start:s.turn, end:s.turn + 360, counties:[target], broken:[], breaches:0,
        terms:{ breakSupport:5, breakPiety:10, breakRegard:15, warCauses:['aggression'] } } } };
      out.guard = FB.churchPeace.guarding(s, target).realmId;
      const support = FB.countySupportBase(s, home);
      const report = FB.executeRaid(s, target, 'sack', p.charId, 'settle');
      const peace = s.churchPeace.raid_fixture.peace;
      out.raid = [!!report, peace.breaches, peace.broken[0].by, peace.broken[0].how, peace.broken[0].county === target];
      out.cost = [50 - p.piety, support - FB.countySupportBase(s, home)];
      // A raid elsewhere costs nothing.
      const other = Object.keys(FB.world.adj[home]).filter(function (pid) { return pid !== target && FB.world.byId[pid] && !FB.world.byId[pid].wasteland; })[0];
      out.elsewhere = other ? FB.churchPeace.guarding(s, other) : null;
      return out;
    });
    expect(r.guard).toBe('raid_fixture');
    expect(r.raid).toEqual([true, 1, 'player', 'raided', true]);
    expect(r.cost).toEqual([10, 5]);
    expect(r.elsewhere).toBeNull();
  });

test('a mod’s shrine keeper proclaims a peace by chance, a neighbor’s war breaks it, and the next is kept',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('river')]);
    await startPreparedParityGame(page, RIVER);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, C = FB.churchPeace, rid = 'river_shrine_realm', out = {};
      s.realms[rid].treasury.gold = 100;
      s.realms.river_ridge_realm.prestige = 50;
      const gold = FB.treasuryAvailable(s, rid);
      PEACE.nextSeason();
      const rec = s.churchPeace && s.churchPeace[rid], peace = rec && rec.peace;
      if (!peace) throw new Error('No peace was proclaimed: ' + JSON.stringify([s.churchPeace, C.quote(s, rid, 'peace_proclaim', {})]));
      out.proclaimed = [peace.counties.indexOf('river_shrine') >= 0, peace.counties.indexOf('river_meadow') >= 0, peace.counties.length <= 5,
        (peace.end - peace.start) / 90, Math.abs(gold - FB.treasuryAvailable(s, rid) - peace.counties.length) < 0.11, peace.terms.breakRegard];

      // The mod's own numbers: a claim or a border war breaks it, and an invasion for another reason does not.
      const regard = FB.rulerRegard(s, rid, 'river_ridge_realm');
      const war = FB.registerOrdinaryWar(s, 'river_ridge_realm', { enemy:rid, target:'river_meadow', casus:{ type:'claims' }, legacy:false });
      if (!war) throw new Error('The war did not begin');
      out.broken = [peace.breaches, s.realms.river_ridge_realm.prestige, regard - FB.rulerRegard(s, rid, 'river_ridge_realm')];
      FB.registerOrdinaryWar(s, 'river_ford_realm', { enemy:rid, target:'river_shrine', casus:{ type:'aggression' }, legacy:false });
      out.other = peace.breaches;

      // It runs out lost. The keeper proclaims again at once, and that one is kept.
      s.turn = peace.end;
      C.season(s);
      out.lost = [s.churchPeace[rid].lost, !!s.churchPeace[rid].peace && s.churchPeace[rid].peace.start === s.turn];
      const prestige = s.realms[rid].prestige || 0;
      s.turn = s.churchPeace[rid].peace.end;
      C.season(s);
      out.kept = [s.churchPeace[rid].kept, (s.realms[rid].prestige || 0) - prestige];
      out.household = s.player.gold;
      return out;
    });
    expect(r.proclaimed.slice(0, 4)).toEqual([true, true, true, 2]);
    expect(r.proclaimed[4]).toBe(true);
    expect(r.proclaimed[5]).toBe(20);
    expect(r.broken).toEqual([1, 46, 20]);
    expect(r.other).toBe(1);
    expect(r.lost).toEqual([1, true]);
    expect(r.kept).toEqual([1, 7]);
  });

test('an abbess proclaims a peace and opens roads for pilgrims on a phone screen, and her household money stays the same',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('river')]);
    await startPreparedParityGame(page, RIVER);
    await addHelpers(page);
    await page.setViewportSize({ width:390, height:844 });
    const before = await page.evaluate(function () {
      const s = FB.state, rid = 'river_cloister_realm', office = 'river_abbess_office', cid = s.player.charId;
      s.religiousHeads[office] = cid;
      s.localInstitutions.river_abbess_seat.representativeId = cid;
      if (s.religiousHeadVacancies) delete s.religiousHeadVacancies[office];
      FB.ecclesiasticalGovernment.sync(s, rid);
      s.realms[rid].treasury.gold = 300;
      FB.ui.showEcclesiasticalGovernment(rid);
      return { ruler:FB.realmIdForRulerCharacter(s, cid), household:s.player.gold, gold:FB.treasuryAvailable(s, rid) };
    });
    expect(before.ruler).toBe('river_cloister_realm');
    await page.locator('#ecclesiastical-peace').click();
    const sheet = page.locator('[data-church-peace]');
    await expect(sheet).toContainText('Never used here');
    await expect(sheet).toContainText('Nobody asks for sanctuary.');
    await expect(sheet).toContainText('Peaces kept');
    await page.locator('[data-deed="peace_proclaim"]').click();
    await expect(page.locator('#gm-body')).toContainText('Exact decision terms');
    await page.locator('#church-peace-confirm').click();
    await page.locator('#church-peace-continue').click();
    await expect(sheet).toContainText('In force until');
    await expect(page.locator('[data-deed="peace_proclaim"]')).toBeDisabled();
    await page.locator('[data-deed="care_road"]').click();
    await page.locator('#church-peace-confirm').click();
    await page.locator('#church-peace-continue').click();
    await expect(sheet).toContainText('Safe roads');
    await expect(page.locator('[data-deed="care_road"]')).toBeDisabled();
    const after = await page.evaluate(function () {
      const s = FB.state, rec = s.churchPeace.river_cloister_realm, list = document.querySelector('[data-church-peace]');
      return { household:s.player.gold, gold:FB.treasuryAvailable(s, 'river_cloister_realm'), peace:!!rec.peace, road:Number.isFinite(rec.care.river_cloister.road),
        wide:list.scrollWidth > list.clientWidth + 1, counties:rec.peace.counties.length };
    });
    expect(after.household).toBe(before.household);
    expect(after.peace && after.road).toBe(true);
    expect(after.wide).toBe(false);
    // Five gold for each county covered and fifteen for the roads.
    expect(Math.abs(before.gold - after.gold - 5 * after.counties - 15)).toBeLessThan(0.3);
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();
    await expect(page.locator('#ecclesiastical-peace')).toBeFocused();
  });

/* The ids of every FBDATA table, collected as content-id-ratchet.spec.js does. */
function collectDataIds() {
  function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
  const out = {};
  function walk(name, value, depth) {
    if (Array.isArray(value)) {
      out[name] = value.filter(function (row) { return plain(row) && typeof row.id === 'string'; })
        .map(function (row) { return row.id; });
      return;
    }
    if (!plain(value)) return;
    const keys = Object.keys(value);
    if (!keys.length) return;
    if (keys.every(function (key) { return plain(value[key]); })) { out[name] = keys; return; }
    if (depth >= 2) return;
    keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
  }
  Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
  return out;
}

test('a second mod shortens the pope’s peace and ends pilgrim care, and bad numbers are refused untouched',
  async function ({ page }, info) {
    await useReviewStartRules(page);
    await openGameWithMods(page, info, [fixtureText('brief')]);
    const checks = await page.evaluate(function (text) {
      const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
      function faults(change) {
        const mod = JSON.parse(text);
        // The mod is already applied, so a candidate adds a row of its own and removes nothing.
        delete mod.governmentPowers.religious_pilgrims;
        mod.governmentPowers.brief_peace_again = mod.governmentPowers.brief_peace_example;
        delete mod.governmentPowers.brief_peace_example;
        change(mod.governmentPowers.brief_peace_again.numbers);
        return FB.mods.validate(mod).length > 0;
      }
      const refused = [
        function (n) { n.seasons = 0; },
        function (n) { n.fee = '1'; },
        function (n) { delete n.reach; },
        function (n) { n.tithe = 10; },
        function (n) { n.warCauses = []; },
        function (n) { n.breakRegard = 101; },
        function (n) { n.reach = 1.5; }
      ].map(faults);
      return { good:faults(function () {}), refused:refused,
        same:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
    }, fixtureText('brief'));
    expect(checks).toEqual({ good:false, refused:Array(7).fill(true), same:true });

    // Bad care and sanctuary numbers are refused too, and an unknown building is not accepted.
    const river = await page.evaluate(function (text) {
      function faults(change) {
        const mod = JSON.parse(text);
        change(mod.governmentPowers);
        return FB.mods.validate(mod).length > 0;
      }
      return [faults(function () {}),
        faults(function (rows) { rows.river_rite_pilgrims.numbers.sites = ['no_such_building']; }),
        faults(function (rows) { rows.river_rite_pilgrims.numbers.hostelBuilding = 'no_such_building'; }),
        faults(function (rows) { rows.river_rite_pilgrims.numbers.offering = -1; }),
        faults(function (rows) { rows.river_rite_sanctuary.numbers.grantAnger = 101; }),
        faults(function (rows) { delete rows.river_rite_sanctuary.numbers.seasons; })];
    }, fixtureText('river'));
    expect(river).toEqual([false, true, true, true, true, true]);

    // The engine file quotes no content id that lacks a review.
    const tables = await page.evaluate(collectDataIds);
    const allowlist = require('../fixtures/engine-ids/content-id-allowlist.json');
    const ignored = allowlist.ignoredTables.map(function (row) { return row.table; });
    const ids = new Set();
    Object.keys(tables).forEach(function (name) {
      if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
      tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) ids.add(id); });
    });
    const quoted = [];
    quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_church_peace.js'; }))
      .forEach(function (count, key) {
        const id = key.split('\n')[1];
        if (ids.has(id)) quoted.push(id);
      });
    expect(quoted).toEqual([]);

    await startHistoricalGame(page, info, Object.assign({ prepared:true }, ROME));
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, C = FB.churchPeace, rid = 'papacy_1204', out = {};
      s.realms[rid].treasury.gold = 1000;
      const q = C.quote(s, rid, 'peace_proclaim', {});
      out.quote = [q.blocker, q.cost, (q.end - s.turn) / 90, q.rules.warCauses, q.counties.length > q.own];
      out.care = [C.quote(s, rid, 'care_road', { provinceId:'roma' }), C.view(s, rid).pilgrims, C.view(s, rid).refuge];
      PEACE.must(q);
      const breaker = Object.keys(s.realms).sort().filter(function (id) {
        const x = s.realms[id];
        return id !== rid && id !== 'player' && x.alive && x.capital && x.liege !== rid && s.realms[rid].liege !== id &&
          !FB.ordinaryWarBetween(s, id, rid);
      });
      // The mod lists only claims, so a war for border land is free and a claim costs thirty.
      FB.registerOrdinaryWar(s, breaker[0], { enemy:rid, target:'roma', casus:{ type:'aggression' }, legacy:false });
      const peace = s.churchPeace[rid].peace, regard = FB.rulerRegard(s, rid, breaker[1]);
      out.free = peace.breaches;
      FB.registerOrdinaryWar(s, breaker[1], { enemy:rid, target:'roma', casus:{ type:'claims' }, legacy:false });
      out.claim = [peace.breaches, regard - FB.rulerRegard(s, rid, breaker[1])];
      // After the mod's years the bundled terms apply again, and the peace already made keeps its own.
      s.date.year = 1250;
      out.late = [C.quote(s, rid, 'peace_proclaim', {}).rules.warCauses.length, C.guarding(s, 'roma').realmId];
      return out;
    });
    expect(r.quote).toEqual(['', 0, 1, ['claims'], true]);
    expect(r.care).toEqual([null, false, true]);
    expect(r.free).toBe(0);
    expect(r.claim).toEqual([1, 30]);
    expect(r.late).toEqual([6, 'papacy_1204']);
  });
