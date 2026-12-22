'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/economy.js', 'js/politics.js', 'js/institutions.js', 'js/events.js',
  'js/travel.js', 'js/market.js', 'js/ui_modals.js', 'js/wars.js',
  'js/modifiers.js', 'js/model.js', 'js/armies.js', 'js/world.js', 'js/main.js', 'js/actions.js',
  'data/economy.js', 'data/markets.js', 'data/political_institutions.js', 'js/ai_decisions.js',
  'js/systems.js', 'data/policies.js', 'data/modifiers.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.beforeEach(async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  await page.evaluate(function () { FB.game.setPaused(true); });
});

test('quiet finance and politics days skip settled history and retain exact venture deadlines', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state, e = FB.ensureEconomy(s);
    e.investments = [];
    for (let i = 0; i < 300; i++) e.investments.push({ id:i + 1, status:'resolved', kind:'trade_venture' });
    const venture = { id:301, status:'active', kind:'trade_venture', dueTurn:s.turn + 100 };
    e.investments.push(venture);
    FB.politicsDay(s);
    FB.financeDay(s);
    let reads = 0;
    e.investments.slice(0, 300).forEach(function (inv) {
      Object.defineProperty(inv, 'status', { configurable:true, enumerable:true,
        get:function () { reads++; return 'resolved'; } });
    });
    for (let i = 0; i < 90; i++) { s.turn++; FB.politicsDay(s); FB.financeDay(s); }
    const quietReads = reads, calls = [], resolve = FB.resolveTradeVenture;
    FB.resolveTradeVenture = function (state, inv) { calls.push(inv.id); inv.status = 'resolved'; };
    try {
      venture.dueTurn = s.turn;
      FB.financeDay(s);
      FB.financeDay(s);
      e.investments.push({ id:302, status:'active', kind:'trade_venture', dueTurn:s.turn });
      FB.financeDay(s);
      e.investments = [{ id:303, status:'active', kind:'trade_venture', dueTurn:s.turn }];
      FB.financeDay(s);
      e.investments[0].status = 'active';
      FB.ensureEconomy(s); // explicit repair after directly reactivating history
      FB.financeDay(s);
    } finally { FB.resolveTradeVenture = resolve; }
    return { quietReads:quietReads, calls:calls, active:FB.financeInvestmentSchedule(s).activeTrade };
  });
  expect(result).toEqual({ quietReads:0, calls:[301, 302, 303, 303], active:0 });
});

test('institution history is not serialized daily and repairs honor mutations and expiry', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state;
    FB.ensureInstitutions(s);
    s.elections.cooldowns.performance = s.turn + 100;
    FB.ensureInstitutions(s);
    FB.institutionsDay(s);
    const stringify = JSON.stringify, repair = FB.ensureInstitutions;
    let serializations = 0, repairs = 0;
    JSON.stringify = function (value) {
      if ([s.elections, s.privileges, s.realmPolicies, s.collectiveDemands].indexOf(value) >= 0) serializations++;
      return stringify.apply(this, arguments);
    };
    FB.ensureInstitutions = function () { repairs++; return repair.apply(this, arguments); };
    let quietRepairs, expired, mutationRepaired, replacementRepaired;
    try {
      // Stay before the seasonal institution AI, which can change political
      // inputs and legitimately invalidate the daily repair cache.
      for (let i = 0; i < 30; i++) { s.turn++; FB.institutionsDay(s); }
      quietRepairs = repairs;
      s.turn += 70;
      FB.institutionsDay(s);
      expired = !Object.prototype.hasOwnProperty.call(s.elections.cooldowns, 'performance');
      const prior = repairs;
      FB.notePoliticalMistreatment(s, 'religious_persecution', {});
      FB.institutionsDay(s);
      mutationRepaired = repairs > prior;
      const afterMutation = repairs;
      s.elections = JSON.parse(stringify(s.elections));
      FB.institutionsDay(s);
      replacementRepaired = repairs > afterMutation;
    } finally { JSON.stringify = stringify; FB.ensureInstitutions = repair; }
    return { quietRepairs:quietRepairs, serializations:serializations,
      expired:expired, mutationRepaired:mutationRepaired, replacementRepaired:replacementRepaired };
  });
  expect(result).toEqual({ quietRepairs:0, serializations:0, expired:true,
    mutationRepaired:true, replacementRepaired:true });
});

test('institution repair asks which systems are in use only for records that need it', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state, pid = s.player.provinceId, policyId = 'religious_tolerance';
    const enabled = FB.systemEnabled, available = FB.systemAvailable, records = FB.countyModifierRecords;
    FB.addModifier(s, 'market_charter', pid, { silent:true });
    FB.addModifier(s, 'tax_concession', pid, { silent:true });
    s.localInstitutions = s.localInstitutions || {};
    FB.ensureInstitutions(s, { silent:true });
    let asked = [], reads = 0;
    FB.systemEnabled = function (state, id) { asked.push(id); return enabled.apply(this, arguments); };
    FB.systemAvailable = function (state, id) { asked.push(id); return available.apply(this, arguments); };
    FB.countyModifierRecords = function (state, county) {
      if (county === pid) reads++;
      return records.apply(this, arguments);
    };
    function repair() {
      asked = []; reads = 0;
      return FB.ensureInstitutions(s, { silent:true, skipLegacyRepairs:true });
    }
    function charters() {
      return s.privileges.filter(function (row) {
        return row.effectKind === 'modifier' && row.scopeId === pid &&
          ['market_charter', 'tax_concession'].indexOf(row.effectId) >= 0;
      }).map(function (row) { return row.effectId; }).sort();
    }
    const out = {};
    try {
      const ledger = s.localInstitutions, before = JSON.stringify(s), policy = s.realmPolicies[policyId];
      repair();
      out.quiet = before === JSON.stringify(s) && ledger === s.localInstitutions &&
        policy === s.realmPolicies[policyId];
      out.askedCouncil = asked.indexOf('royal_council') >= 0;
      out.reads = reads;
      out.charters = charters();
      asked = [];
      out.ledger = FB.ensureLocalInstitutions(s) === ledger;
      out.ledgerAsked = asked.length;

      // A lapsed effect still ends its own privilege and no other.
      s.modifiers.county[pid] = s.modifiers.county[pid].filter(function (row) { return row.id !== 'market_charter'; });
      repair();
      out.afterLapse = charters();

      // A term on record is still judged by whether the council is in use.
      s.elections.councilTerms.treasurer = { holderKind:'realm', holderId:'no_such_realm',
        startTurn:s.turn, endTurn:s.turn + 100, electionId:null };
      repair();
      out.termAsked = asked.indexOf('royal_council') >= 0;
      out.termRemoved = !s.elections.councilTerms.treasurer === enabled(s, 'royal_council');

      // A damaged policy record is still healed.
      s.realmPolicies[policyId] = { level:'no_such_level', setTurn:'4' };
      repair();
      out.healed = s.realmPolicies[policyId];

      // A campaign without a ledger still asks before it opens one.
      delete s.localInstitutions;
      asked = [];
      FB.ensureLocalInstitutions(s);
      out.openingAsked = asked.length > 0;
    } finally {
      FB.systemEnabled = enabled; FB.systemAvailable = available; FB.countyModifierRecords = records;
    }
    return out;
  });
  expect(result).toEqual({ quiet:true, askedCouncil:false, reads:1,
    charters:['market_charter', 'tax_concession'], ledger:true, ledgerAsked:0,
    afterLapse:['tax_concession'], termAsked:true, termRemoved:true,
    healed:{ level:'confessional_preference', setTurn:0, setYear:0 }, openingAsked:true });
});

test('the modifier tick reads only changed and due lists and matches a full repair', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state, start = s.turn, news = FB.news;
    const pids = Object.keys(FB.world.byId).filter(function (pid) { return !FB.world.byId[pid].wasteland; }).sort();
    const near = pids[0], far = pids[1], slow = pids[2], still = pids[3];
    const rid = Object.keys(s.realms).sort().filter(function (id) { return id !== 'player' && s.realms[id].alive; })[0];
    FBDATA.modifiers.probe_timed = { name:'Timed probe', scope:'county', days:10, fx:{} };
    FBDATA.modifiers.probe_lasting = { name:'Lasting probe', scope:'county', fx:{} };
    FBDATA.modifiers.probe_recovering = { name:'Recovering probe', scope:'county', days:720,
      recoverSupport:true, supportPerStack:-10, fx:{ commonVoice:-10 } };
    FBDATA.modifiers.probe_realm = { name:'Realm probe', scope:'realm', days:7, fx:{} };
    FB.invalidateModifierCatalogue();
    s.greatHolyWar = null;
    // Off the season boundary, so that no conditional row is evaluated.
    s.date.day = 2;

    function run(full) {
      const out = { rows:[], notices:[], bumps:[], reads:[] };
      let reads = 0;
      s.turn = start;
      s.modifiers = { county:{} };
      s.countySupport = {};
      FB.news = function (state, message) { out.notices.push(JSON.stringify(message)); };
      function watch() {
        const list = s.modifiers.county[still];
        let value = list;
        Object.defineProperty(s.modifiers.county, still, { configurable:true, enumerable:true,
          get:function () { reads++; return value; }, set:function (next) { value = next; } });
      }
      function advance(days) {
        s.turn += days;
        if (full) s.modifiers = JSON.parse(JSON.stringify(s.modifiers));
        const before = FB.modifierStateRevision();
        reads = 0;
        FB.modifierTick(s);
        out.reads.push(reads);
        out.bumps.push(FB.modifierStateRevision() - before);
        out.rows.push(JSON.stringify([s.modifiers, s.countySupport]));
      }
      const silent = { silent:true };
      FB.addModifier(s, 'probe_lasting', still, silent);
      FB.addModifier(s, 'probe_lasting', far, silent);
      FB.addModifier(s, 'probe_timed', near, silent);
      FB.addModifier(s, 'probe_recovering', slow, { silent:true, supportDebt:24 });
      FB.addModifier(s, 'probe_realm', rid, silent);
      advance(1);
      if (!full) watch();
      // Support changes make the tick look again, but touch no record.
      FB.setCountySupport(s, near, 5);
      advance(1);
      // A caller may shorten the record it has just granted.
      FB.addModifier(s, 'probe_timed', far, silent);
      FB.countyModifierRecords(s, far).filter(function (r) { return r.id === 'probe_timed'; })[0].endTurn = s.turn + 3;
      advance(2);
      advance(1);
      out.shortened = FB.hasModifier(s, 'probe_timed', far);
      advance(5);
      out.expired = FB.hasModifier(s, 'probe_timed', near);
      // A fallen realm loses its records at the next repair.
      FB.addModifier(s, 'probe_realm', rid, silent);
      advance(1);
      s.realms[rid].alive = false;
      FB.removeModifier(s, 'probe_lasting', far);
      advance(1);
      s.realms[rid].alive = true;
      out.fallen = Object.prototype.hasOwnProperty.call(s.modifiers, 'realm');
      // The first year of recovery, then the end of the record.
      advance(360);
      advance(360);
      return out;
    }
    try {
      const kept = run(false), full = run(true);
      return { kept:kept, full:full };
    } finally { FB.news = news; }
  });
  const kept = result.kept, full = result.full;
  expect(kept.rows).toEqual(full.rows);
  expect(kept.notices).toEqual(full.notices);
  expect(kept.notices).toHaveLength(3);
  expect([kept.shortened, kept.expired, kept.fallen]).toEqual([false, false, false]);
  expect(kept.reads).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  // Only an expiry or a completed year of recovery counts as a change.
  expect(kept.bumps).toEqual([0, 0, 0, 1, 1, 0, 0, 1, 1]);
});

test('simple event receipts match full snapshots without enumerating world characters', async function ({ page }) {
  const result = await page.evaluate(function () {
    const saved = JSON.stringify(FB.state), rng = FB.getRngState();
    const effects = [{ gold:7, prestige:3, piety:2 }, { health:-3 },
      { skills:{ dip:2 }, popularOpinion:4 }];
    let equivalent = true, scans = 0;
    effects.forEach(function (fx) {
      const local = JSON.parse(saved), broad = JSON.parse(saved);
      local.player.travel = null; broad.player.travel = null;
      local.chars = new Proxy(local.chars, { ownKeys:function (target) {
        scans++; return Reflect.ownKeys(target);
      } });
      FB.setRngState(rng);
      const receipt = FB.applyEffects(local, fx), afterRng = FB.getRngState();
      // An unknown key deliberately takes the conservative fallback, with no effect.
      FB.setRngState(rng);
      const full = FB.applyEffects(broad, Object.assign({ performanceFullSnapshot:true }, fx));
      const effectScans = scans;
      equivalent = equivalent && JSON.stringify(receipt) === JSON.stringify(full) &&
        afterRng === FB.getRngState() && JSON.stringify(local) === JSON.stringify(broad);
      scans = effectScans; // serialization of the assertion itself is not engine work
    });
    FB.setRngState(rng);
    return { equivalent:equivalent, scans:scans };
  });
  expect(result).toEqual({ equivalent:true, scans:0 });
});

test('courier batches normalize once and restore each returned gift exactly once', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, gold = p.gold;
    p.giftDeliveries = [null, { giftKind:'broken' }];
    for (let i = 0; i < 40; i++) p.giftDeliveries.push({
      id:'return_' + i, recipientKind:'character', recipientId:p.charId,
      giftKind:'cash', phase:i % 2 ? 'return' : 'outbound', amount:'2', effect:0,
      failedReason:'recipient', destinationId:p.provinceId,
      currentId:p.provinceId, returnHomeId:p.provinceId,
      remainingRoute:[], legDays:3, legDaysLeft:0
    });
    const ensure = FB.giftDeliveryEnsure;
    let normalizations = 0;
    FB.giftDeliveryEnsure = function () { normalizations++; return ensure.apply(this, arguments); };
    let firstPass;
    try {
      FB.giftDeliveryTick(s);
      firstPass = normalizations;
      FB.giftDeliveryTick(s);
    } finally { FB.giftDeliveryEnsure = ensure; }
    return { firstPass:firstPass, payout:p.gold - gold, remaining:p.giftDeliveries.length };
  });
  expect(result).toEqual({ firstPass:1, payout:80, remaining:0 });
});

test('global market shocks equal ordered county expansions without repeated shock scans', async function ({ page }) {
  const result = await page.evaluate(function () {
    const saved = JSON.stringify(FB.state), rng = FB.getRngState();
    const counties = Object.keys(FB.world.byId).filter(function (pid) {
      return !FB.world.byId[pid].wasteland;
    }).sort();
    const a = JSON.parse(saved), b = JSON.parse(saved);
    const goods = FB.ensureMarket(a).goods;
    FB.ensureMarket(b);
    const shocks = [
      { id:'global', production:-0.15, demand:0.12, flow:-0.2, severe:true, remaining:2 },
      { id:'county', provinceId:counties[0], production:0.1, remaining:2 },
      { id:'good', goodId:goods[0], demand:0.05, remaining:2 }
    ];
    a.market.shocks = shocks;
    b.market.shocks = [];
    shocks.forEach(function (shock) {
      (shock.provinceId ? [shock.provinceId] : counties).forEach(function (pid) {
        (shock.goodId ? [shock.goodId] : goods).forEach(function (goodId) {
          b.market.shocks.push(Object.assign({}, shock, { provinceId:pid, goodId:goodId }));
        });
      });
    });
    a.market.lastTurn = -1; b.market.lastTurn = -1;
    // Warm normalization before observing the numerical seasonal path.
    FB.ensureMarket(a);
    let reads = 0;
    a.market.shocks.forEach(function (shock) {
      const pid = shock.provinceId;
      Object.defineProperty(shock, 'provinceId', { configurable:true, enumerable:true,
        get:function () { reads++; return pid; } });
    });
    FB.setRngState(rng); FB.marketSeason(a);
    const aRng = FB.getRngState(), scanReads = reads;
    FB.setRngState(rng); FB.marketSeason(b);
    return { equal:JSON.stringify(a.market.counties) === JSON.stringify(b.market.counties),
      rngEqual:aRng === FB.getRngState(), reads:scanReads, counties:counties.length };
  });
  expect(result.equal).toBe(true);
  expect(result.rngEqual).toBe(true);
  expect(result.reads).toBeLessThan(result.counties);
});

test('conquest rows reuse force projections and rebuild them when reopened', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state;
    s.player.tier = 4;
    const enemy = Object.keys(s.realms).find(function (id) {
      return id !== 'player' && s.realms[id].alive && FB.realmProvinces(s, id).length >= 3;
    });
    const causes = FB.realmProvinces(s, enemy).slice(0, 3).map(function (pid) {
      return { type:'aggression', enemy:enemy, target:pid };
    });
    const names = ['warCauses', 'warJustifications', 'playerLevy', 'realmDefensiveStrength',
      'warCausePreview', 'warCauseBlockedReason', 'warDeclarationPreview', 'playerMusterUpkeepParts'];
    const saved = {};
    names.forEach(function (name) { saved[name] = FB[name]; });
    let levyCalls = 0, defenseCalls = 0, men = 1000;
    FB.warCauses = function () { return causes; };
    FB.warJustifications = function (state, pid) { return causes.filter(function (cause) { return cause.target === pid; }); };
    FB.playerLevy = function () { levyCalls++; return men; };
    FB.realmDefensiveStrength = function () { defenseCalls++; return 500; };
    FB.warCausePreview = function () { return null; };
    FB.warCauseBlockedReason = function () { return ''; };
    FB.warDeclarationPreview = function () { return { ready:false, claims:[] }; };
    FB.playerMusterUpkeepParts = function () { return { total:0 }; };
    let rows, first, second;
    try {
      FB.ui.showWarTargets();
      rows = document.querySelectorAll('.war-target-row').length;
      first = document.getElementById('war-target-list').textContent;
      men = 2000;
      FB.ui.showWarTargets();
      second = document.getElementById('war-target-list').textContent;
    } finally { names.forEach(function (name) { FB[name] = saved[name]; }); }
    return { rows:rows, levyCalls:levyCalls, defenseCalls:defenseCalls, updated:first !== second };
  });
  expect(result).toEqual({ rows:3, levyCalls:2, defenseCalls:2, updated:true });
});

test('seasonal AI reuses border projections and refreshes them for the next decision', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state;
    const realms = Object.keys(s.realms).filter(function (id) {
      return id !== 'player' && s.realms[id].alive && !s.realms[id].liege;
    }).sort();
    const attacker = realms[0], enemy = realms[1], quiet = realms[2];
    let targets;
    const home = Object.keys(FB.world.byId).sort().find(function (pid) {
      const duchy = FB.dejureOf(pid).duchy;
      if (!duchy || FB.world.byId[pid].wasteland) return false;
      const neighbors = Object.keys(FB.world.adj[pid] || {}).filter(function (nb) {
        return !FB.world.byId[nb].wasteland && FB.dejureOf(nb).duchy === duchy;
      }).sort();
      for (const first of neighbors) {
        const second = neighbors.find(function (nb) { return nb !== first && !!FB.world.adj[first][nb]; });
        if (second) { targets = [first, second].sort(); return true; }
      }
      return false;
    });
    if (!home) throw new Error('AI fixture needs two connected border counties in the same duchy.');
    Object.keys(s.realms).forEach(function (id) { s.realms[id].rank = 0; });
    Object.keys(s.owner).forEach(function (pid) { s.owner[pid] = quiet; s.holder[pid] = quiet; });
    s.owner[home] = attacker; s.holder[home] = attacker;
    targets.forEach(function (pid) { s.owner[pid] = enemy; s.holder[pid] = enemy; });
    s.realms[attacker].rank = 2; s.realms[attacker].capital = home;
    s.realms[enemy].capital = targets[0];
    s.wars = {}; s.truces = {}; s.warLaws = {}; s.warAISeason = -1;
    FB.invalidateRealmCache(); FB.repairWars(s);
    const names = ['realmStrength', 'territorialWarRights', 'chance', 'sameFaithHeadWarPolicy', 'areAlliedSnapshot'];
    const saved = {}, strengthReads = {}, rightsReads = {};
    const choose = FB.aiDecisions.choose;
    names.forEach(function (name) { saved[name] = FB[name]; });
    let enemyStrength = 10, rolls = 0;
    FB.realmStrength = function (state, id) {
      strengthReads[id] = (strengthReads[id] || 0) + 1;
      return id === attacker ? 1000 : id === enemy ? enemyStrength : 100000;
    };
    FB.territorialWarRights = function (state, rid, pid) {
      rightsReads[pid] = (rightsReads[pid] || 0) + 1;
      return saved.territorialWarRights(state, rid, pid);
    };
    FB.chance = function (p) { rolls++; saved.chance(p); return true; };
    FB.sameFaithHeadWarPolicy = function () { return null; };
    FB.areAlliedSnapshot = function () { return false; };
    let objectives, firstStrengthReads, firstRightsReads, nextWars;
    FB.aiDecisions.choose = function (state, rid, domain, candidates) {
      if (rid === attacker && domain === 'expansion') {
        // Candidate reuse ends at selection. Commit deliberately reads fresh
        // authority and strength instead of borrowing the advisory snapshot.
        firstStrengthReads = Object.assign({}, strengthReads);
        firstRightsReads = Object.assign({}, rightsReads);
      }
      return choose.apply(this, arguments);
    };
    try {
      FB.generateVassalCampaigns(s);
      const war = FB.realmWars(s, attacker)[0];
      objectives = war && war.objectives.map(function (o) { return o.target; }).sort();
      FB.generateVassalCampaigns(s); // same-turn guard must not roll again
      if (war) FB.settleOrdinaryWar(s, war.id, 'invalid');
      enemyStrength = 100000;
      s.turn += 90;
      FB.generateVassalCampaigns(s);
      nextWars = FB.realmWars(s, attacker).length;
    } finally { names.forEach(function (name) { FB[name] = saved[name]; }); FB.aiDecisions.choose = choose; }
    return { objectives:objectives, expected:targets, strengths:Object.values(firstStrengthReads),
      rights:Object.values(firstRightsReads), attackerReads:strengthReads[attacker],
      enemyReads:strengthReads[enemy], rolls:rolls, nextWars:nextWars };
  });
  expect(result.objectives).toEqual(result.expected);
  expect(result.strengths.every(function (n) { return n === 1; })).toBe(true);
  expect(result.rights).toEqual([1, 1]);
  expect(result.attackerReads).toBe(3);
  expect(result.enemyReads).toBe(3);
  expect(result.rolls).toBe(2);
  expect(result.nextWars).toBe(0);
});

test('local autoresolve skips global reconciliation while custom effects and season boundaries retain it', async function ({ page }) {
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player;
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    const local = { id:'perf_local_event', title:'Local work', text:'A quiet day.',
      options:[{ label:'Work', effects:{ gold:2 } }] };
    const custom = { id:'perf_custom_event', title:'Court business', text:'A distant ruler changes.',
      options:[{ label:'Continue', effects:{ custom:'perf_ruler_change' } }] };
    const rid = Object.keys(s.realms).find(function (id) {
      return id !== 'player' && !!FB.realmRulerCharacterSnapshot(s, id);
    });
    const ruler = FB.realmRulerCharacterSnapshot(s, rid);
    const names = ['eventById', 'syncMaterializedRealmRulers', 'checkTierPromotions'];
    const saved = {}; names.forEach(function (name) { saved[name] = FB[name]; });
    let syncs = 0, promotions = 0;
    FB.eventById = function (id) { return id === local.id ? local : id === custom.id ? custom : saved.eventById(id); };
    FB.syncMaterializedRealmRulers = function (state) { syncs++; return saved.syncMaterializedRealmRulers(state); };
    FB.checkTierPromotions = function (state) { promotions++; return saved.checkTierPromotions(state); };
    let expectedStanding;
    FB.fns.perf_ruler_change = function () {
      ruler.opinion = 17;
      expectedStanding = FB.standingOf(s, { kind:'realm', id:rid });
    };
    let quiet, changed, boundary, defaultCaller, gold;
    try {
      FB.game.afterEvents({ syncRulers:true }); // establish ordinary daily baseline
      syncs = 0; promotions = 0;
      gold = p.gold;
      FB.ui.runEvents([{ id:local.id, ctx:{} }, { id:local.id, ctx:{} }], { syncRulers:false });
      quiet = { syncs:syncs, promotions:promotions, gold:p.gold - gold,
        modal:!document.getElementById('eventmodal').classList.contains('hidden') };
      FB.ui.runEvents([{ id:local.id, ctx:{} }, { id:custom.id, ctx:{} }], { syncRulers:false });
      changed = { syncs:syncs, standing:FB.standingOf(s, { kind:'realm', id:rid }),
        opinion:ruler.opinion, stored:rid === p.liege ? p.liegeOp : p.liegeOps[rid],
        expectedStanding:expectedStanding };
      FB.ui.runEvents([{ id:local.id, ctx:{} }], { syncRulers:true });
      boundary = syncs;
      FB.ui.runEvents([{ id:local.id, ctx:{} }]);
      defaultCaller = syncs;
    } finally {
      names.forEach(function (name) { FB[name] = saved[name]; });
      delete FB.fns.perf_ruler_change;
    }
    return { quiet:quiet, changed:changed, boundary:boundary, defaultCaller:defaultCaller };
  });
  expect(result.quiet).toEqual({ syncs:0, promotions:0, gold:4, modal:false });
  expect(result.changed.syncs).toBe(1);
  expect(result.changed.opinion).toBe(17);
  expect(result.changed.stored).toBe(17);
  expect(result.changed.standing).toBe(result.changed.expectedStanding);
  expect(result.boundary).toBe(2);
  expect(result.defaultCaller).toBe(3);
});
