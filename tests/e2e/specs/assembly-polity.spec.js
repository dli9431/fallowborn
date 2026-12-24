'use strict';
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { startParityGame, advanceTo } = require('../support/game/parity');

dependsOnRuntime(__filename, [
  'index.html', 'data/assembly_polities.js', 'data/bookmark_476_outer.js', 'data/bookmark_476_wider.js',
  'data/lexicons.js', 'data/actions.js', 'data/technology.js', 'data/political_institutions.js',
  'js/government_support.js', 'js/government_collective.js', 'js/government_assembly.js',
  'js/government_continuity.js', 'js/government_levy.js', 'js/government_revenue.js',
  'js/government_selection.js', 'js/government_lineage.js', 'js/mobile_confederations.js',
  'js/government_civic.js', 'js/ecclesiastical_strategies.js',
  'js/governments.js', 'js/authority.js', 'js/world.js', 'js/station.js', 'js/lexicon.js',
  'js/papacy.js', 'data/papacy.js', 'js/treasury.js', 'js/wars.js', 'js/armies.js', 'js/fortifications.js', 'js/events.js', 'js/economy.js',
  'js/modifiers.js', 'js/actions.js', 'js/ui_assembly.js', 'js/ui_misc.js',
  'js/ui_modals.js', 'js/main.js', 'js/save.js', 'js/save_v4.js', 'js/mods.js'
]);

async function start(page, testInfo, fictional) {
  const journey = { bookmark:'476',
    code:'ASSEMBLY-476-farmer_476-tallinn-m-Review-established' };
  await startParityGame(page, testInfo, journey);
  return page.evaluate(function (fictional) {
    const s = FB.state, C = FB.governments.support;
    let rid = 'north_coast_476';
    if (fictional) {
      // A second declaration uses the same engine in this isolated campaign.
      // Its fictional opening is deliberately absent from historical bookmarks.
      const d = FBDATA.assemblyOpenings.federation_example;
      rid = d.id;
      s.realms[rid] = { id:rid, name:d.name, color:d.color, capital:d.capital,
        rank:d.rank, alive:true, liege:null, religion:d.religion, aggression:0,
        ruler:{ name:d.representative.name, born:d.representative.born, age:36, sex:'m', generation:1, mar:3 }, war:null, op:0 };
      s.owner[d.capital] = rid; s.holder[d.capital] = rid;
      FB.invalidateRealmCache();
      if (!FB.authoritySetGovernment(s, rid, d.government)) throw new Error('Fixture form was not installed');
      C.initialize(s, [d]);
      FB.treasuryInitialize(s);
    }
    s.realms[rid].treasury.gold = 100;
    return rid;
  }, !!fictional);
}

async function qualifyPlayer(page, rid) {
  await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, c = s.chars[s.player.charId];
    s.player.provinceId = C.row(s, rid).scopes[0]; s.player.liege = rid;
    s.player.tier = 1; s.player.gold = 100;
    c.homeProvinceId = s.player.provinceId; c.born = s.date.year - 30;
    delete c.unfree;
    FB.SKILLS.forEach(function (k) { c.skills[k] = 10; });
    FB.careerOf(s, c).experience = 3;
  }, rid);
}

async function electPlayer(page, rid) {
  await qualifyPlayer(page, rid);
  await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support;
    C.openVacancy(s, rid, 'resign');
    if (!C.apply(s, C.quote(s, rid, 'nominate', { candidateId:s.player.charId }))) throw new Error('Nomination failed');
    C.members(s, rid).forEach(function (m) {
      if (!C.apply(s, C.quote(s, rid, 'recognize', { memberId:m.id, candidateId:s.player.charId }))) throw new Error('Recognition failed');
    });
    if (!C.apply(s, C.quote(s, rid, 'select', {}))) throw new Error('Selection failed');
  }, rid);
}

for (const fictional of [false, true]) {
  test('typed constituency ' + (fictional ? 'federation' : 'coastal households') + ' has pure reads and bounded public powers', async function ({ page }, testInfo) {
    const rid = await start(page, testInfo, fictional);
    await qualifyPlayer(page, rid);
    const result = await page.evaluate(function (rid) {
      const s = FB.state, C = FB.governments.support, r = C.row(s, rid), p = C.profile(s, rid);
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const people = C.candidates(s, rid), memberCopy = C.members(s, rid);
      memberCopy[0].weight = 10;
      C.quote(s, rid, 'nominate', { candidateId:s.player.charId });
      C.assentQuote(s, rid, 'extraordinary_tax', { amount:2, duration:90 });
      const levy = FB.aiBaseHost(s, rid), income = FB.treasurySnapshot(s).rows[rid].income;
      const delegate = C.delegate(s, rid);
      const coastal = FB.bookmark('476', 'baseline').provinces.find(function (q) { return q.id === 'tallinn'; });
      const noGrant = !FB.political.consent(s, { kind:'character', id:s.player.charId }, 'grant', { provinceId:r.scopes[0] }).allowed;
      const household = C.consent(s, rid, { kind:'character', id:s.player.charId }, 'household', {}).allowed;
      return { errors:FB.governments.validate(), technology:FB.validateTechnologyData(true),
        review:FBDATA.techImpactReviews.features.assembly_delegation.mode,
        pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter(),
        people:people.length, noGrant:noGrant, household:household,
        noCrown:!FB.station.rulesRealm(s.player, s) && !FB.station.maySeekCounty(s.player, s),
        ordinary:!delegate.royalLine && !delegate.dyn && !s.realms[rid].succession,
        influence:r.members.map(function (m) { return m.weight; }), fee:p.selection.nominationCost,
        service:p.eligibility.minServiceYears, term:p.selection.termDays, levy:levy, maxLevy:p.obligations.maxLevy, neutralPapalStrength:FB.papacyRealmStrengthMultiplier(s,rid),
        income:income, maxDues:p.obligations.maxDues,
        coastalCounty:{ inhabited:!coastal.wasteland, realm:coastal.realm },
        visible:FB.instantStatus(s, 'community_assembly').shown };
    }, rid);
    expect(result).toMatchObject({ errors:[], technology:[], review:'none', pure:true, noGrant:true,
      household:true, noCrown:true, ordinary:true, neutralPapalStrength:1,
      coastalCounty:{ inhabited:true, realm:'north_coast_476' }, visible:true,
      influence:fictional ? [2,2,1] : [3,2,1], fee:fictional ? 3 : 0,
      service:fictional ? 2 : 0, term:fictional ? 720 : null });
    expect(result.people).toBeGreaterThanOrEqual(3);
    expect(result.levy).toBeGreaterThanOrEqual(0);
    expect(result.levy).toBeLessThanOrEqual(result.maxLevy);
    expect(result.income).toBeLessThanOrEqual(result.maxDues);
  });
}

test('nomination fees and selection reject stale funds, eligibility and membership without granting a crown', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo, true);
  await qualifyPlayer(page, rid);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid), c = s.chars[s.player.charId];
    const household = JSON.stringify({ plots:s.player.landPlots, dyn:c.dyn, children:c.childrenIds, spouse:c.spouseId });
    C.openVacancy(s, rid, 'resign');
    const first = C.quote(s, rid, 'nominate', { candidateId:c.id });
    s.player.gold++;
    const fundsRejected = !C.apply(s, first), gold = s.player.gold;
    const second = C.quote(s, rid, 'nominate', { candidateId:c.id });
    c.skills.ste++;
    const skillsRejected = !C.apply(s, second) && s.player.gold === gold;
    const third = C.quote(s, rid, 'nominate', { candidateId:c.id });
    c.born = s.date.year - 10;
    const minorRejected = !C.apply(s, third) && C.eligible(s, rid, c.id).reason === 'minor';
    c.born = s.date.year - 30;
    c.career.experience = 0;
    const serviceRejected = C.quote(s, rid, 'nominate', { candidateId:c.id }).reason === 'service';
    c.career.experience = 3;
    const nomination = C.quote(s, rid, 'nominate', { candidateId:c.id });
    const paid = C.apply(s, nomination), repeat = C.apply(s, nomination);
    C.members(s, rid).forEach(function (m) { C.apply(s, C.quote(s, rid, 'recognize', { memberId:m.id, candidateId:c.id })); });
    const selection = C.quote(s, rid, 'select', {});
    r.members[0].weight++;
    const staleMembers = !C.apply(s, selection);
    const current = C.quote(s, rid, 'select', {}), selected = C.apply(s, current);
    const mandate = r.mandate.id, generation = r.mandate.generation;
    r.members[0].weight++;
    return { fundsRejected:fundsRejected, skillsRejected:skillsRejected, minorRejected:minorRejected,
      serviceRejected:serviceRejected, paid:paid, repeat:repeat, fee:gold - s.player.gold,
      staleMembers:staleMembers, selected:selected, replay:!C.apply(s, current) && !C.recognition(s, rid),
      unchanged:r.mandate.id === mandate && r.mandate.generation === generation,
      household:household === JSON.stringify({ plots:s.player.landPlots, dyn:c.dyn, children:c.childrenIds, spouse:c.spouseId }),
      tier:s.player.tier, delegate:C.delegate(s, rid).id === c.id,
      grant:FB.political.consent(s, { kind:'character', id:c.id }, 'grant', {}).allowed,
      ban:FB.political.power(s, { kind:'character', id:c.id }, 'ban', { provinceId:r.scopes[0] }).allowed };
  }, rid);
  expect(result).toEqual({ fundsRejected:true, skillsRejected:true, minorRejected:true, serviceRejected:true,
    paid:true, repeat:false, fee:3, staleMembers:true, selected:true, replay:true, unchanged:true,
    household:true, tier:1, delegate:true, grant:false, ban:true });
});

test('death, justified recall, unavailable interests and term expiry preserve local continuity', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo, true);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid);
    const first = C.delegate(s, rid), generation = r.mandate.generation;
    FB.killChar(s, first);
    const replaced = !!C.delegate(s, rid) && C.delegate(s, rid).id !== first.id && r.mandate.generation === generation + 1;
    const ids = C.members(s, rid).map(function (m) { return m.id; });
    const unjustified = !C.quote(s, rid, 'recall', { reason:'overreach', members:ids }).allowed;
    C.attemptOverreach(s, rid, 'pledge', { amount:10 });
    const recall = C.quote(s, rid, 'recall', { reason:'overreach', members:ids });
    const recalled = C.apply(s, recall), vacancy = !C.delegate(s, rid);
    const defence = C.consent(s, rid, { kind:'realm', id:rid }, 'defence', {}).allowed;
    C.tick(s, rid);
    const current = C.delegate(s, rid), selectionId = r.selection.id, mandateId = r.mandate.id;
    const other = C.candidates(s, rid).find(function (id) { return id !== current.id && id !== s.player.charId; });
    r.members[0].principal = { kind:'character', id:other };
    s.chars[other].dead = true;
    const suspended = !C.delegate(s, rid);
    const repaired = C.apply(s, C.quote(s, rid, 'repair_member', { memberId:r.members[0].id }));
    const notReplayed = r.selection.id === selectionId && r.mandate.id === mandateId && !!C.delegate(s, rid);
    const beforeTerm = r.mandate.id;
    s.turn = r.mandate.endTurn; s.date.year += 2;
    C.day(s);
    const expired = r.mandate.id !== beforeTerm && r.selection.cause === 'term_end';
    C.candidates(s, rid).forEach(function (id) { s.chars[id].born = s.date.year - 5; });
    C.day(s);
    return { replaced:replaced, unjustified:unjustified, recalled:recalled, vacancy:vacancy, defence:defence,
      suspended:suspended, repaired:repaired, notReplayed:notReplayed, expired:expired,
      noAdults:!C.delegate(s, rid) && r.selection.status === 'open', noDynasty:!s.realms[rid].succession,
      valid:C.validate(s) };
  }, rid);
  expect(result).toEqual({ replaced:true, unjustified:true, recalled:true, vacancy:true, defence:true,
    suspended:true, repaired:true, notReplayed:true, expired:true, noAdults:true, noDynasty:true, valid:true });
});

test('collective refusal, bounded dues and public payments share the reviewed transaction', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid), pid = r.scopes[0];
    const partner = Object.keys(s.realms).find(function (id) { return id !== rid && !C.isDelegated(s, id) && FB.treasuryCounterparty(s, id); });
    const terms = { kind:'tribute', externalRealmId:partner, amount:5, duration:360 };
    const wallet = s.player.gold, local = FB.treasuryAvailable(s, rid), outside = FB.treasuryAvailable(s, partner);
    FB.setCountySupport(s, pid, -100);
    const refusal = C.assentQuote(s, rid, 'treaty', terms), refused = !C.assent(s, refusal);
    const durable = r.decisions[0].status === 'refused', serial = r.serial;
    C.assent(s, refusal);
    const once = serial === r.serial;
    FB.setCountySupport(s, pid, 0);
    const q = C.agreementQuote(s, rid, terms);
    r.members[0].weight++;
    const stale = !C.agree(s, q) && local === FB.treasuryAvailable(s, rid);
    r.members[0].weight--;
    const fresh = C.agreementQuote(s, rid, terms), accepted = C.agree(s, fresh);
    const repeated = C.agree(s, fresh);
    const beforeDues = FB.treasurySnapshot(s).rows[rid].income;
    const dues = C.imposeDues(s, C.duesQuote(s, rid, { amount:3, duration:90 }));
    const afterDues = FB.treasurySnapshot(s).rows[rid].income;
    const render = FB.political.renderQuote(s, { kind:'realm', id:rid },
      { provinceId:pid, payerRealmId:partner, amount:100, obligationId:'invented-charge' });
    return { refused:refused, durable:durable, once:once, stale:stale, accepted:accepted, repeated:repeated,
      publicDebit:local - FB.treasuryAvailable(s, rid), publicCredit:FB.treasuryAvailable(s, partner) - outside,
      wallet:s.player.gold === wallet, owner:s.owner[pid] === rid && s.holder[pid] === rid,
      dues:dues, duesGain:afterDues - beforeDues, bounded:afterDues <= C.profile(s, rid).obligations.maxDues,
      duplicateDues:!C.duesQuote(s, rid, { amount:3, duration:90 }).allowed, noInventedRender:render === null,
      pledge:!C.assentQuote(s, rid, 'pledge', { amount:10 }).allowed, valid:C.validate(s) };
  }, rid);
  expect(result).toMatchObject({ refused:true, durable:true, once:true, stale:true, accepted:true, repeated:false,
    publicDebit:5, publicCredit:5, wallet:true, owner:true, dues:true, bounded:true, duplicateDues:true, noInventedRender:true, pledge:true, valid:true });
  expect(result.duesGain).toBeGreaterThan(0);
  expect(result.duesGain).toBeLessThanOrEqual(3);
});

async function provisionPartner(page, rid) {
  return page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support;
    // Stage local service capacity, then invalidate projections warmed at boot.
    C.row(s, rid).scopes.forEach(function (pid) {
      s.dev[pid] = Math.max(6, s.dev[pid] || 1);
      FB.setCountySupport(s, pid, 100);
    });
    FB.invalidateRealmCache();
    // Choose a willing settled partner whose staged source capacity actually
    // musters a surplus. The dated opening does not promise a peaceful court
    // with spare field troops, and a small frontier court may stay at the
    // minimum host however its counties are staged.
    const candidates = Object.keys(s.realms).sort().filter(function (id) {
      const form = FB.governments.forRealm(s, id);
      return id !== rid && form && form.id === 'regnum' && !s.realms[id].liege &&
        FB.treasuryCounterparty(s, id) && !FB.isRealmAtWar(s, id) &&
        FB.recruitmentTerritory(s, id).rally && FB.political.consent(s,
          { kind:'realm', id:id }, 'treaty', { externalRealmId:rid, kind:'protection' }).allowed;
    });
    if (!candidates.length) throw new Error('A peaceful settled treaty partner is required');
    // Field hosts read eligible recruitment counties, including subordinate
    // territory and private sites outside the directly held county list.
    // Provision a bounded surplus against the opening's real garrison costs,
    // restoring each rejected candidate before trying the next.
    const rejected = [];
    const partner = candidates.find(function (id) {
      const territory = FB.recruitmentTerritory(s, id), saved = {};
      territory.eligible.forEach(function (pid) {
        saved[pid] = { dev:s.dev[pid], support:(s.countySupport || {})[pid] };
        s.dev[pid] = Math.max(20, s.dev[pid] || 1);
        FB.setCountySupport(s, pid, 100);
      });
      FB.invalidateRealmCache();
      const capacity = FB.aiBaseHost(s, id);
      if (capacity > 100) return true;
      rejected.push({ realm:id, capacity:capacity, eligible:territory.eligible.map(function (pid) {
        return { id:pid, dev:s.dev[pid], support:FB.countyPopularSupport(s, pid),
          levy:FB.modBonus(s, 'levy', pid), modifiers:FB.countyModifierRecords(s, pid).map(function (m) { return m.id; }) };
      }), blocked:territory.blocked, garrison:FB.fortGarrisonBurden(s, id, id, territory) });
      territory.eligible.forEach(function (pid) {
        if (saved[pid].dev === undefined) delete s.dev[pid]; else s.dev[pid] = saved[pid].dev;
        if (saved[pid].support === undefined) delete s.countySupport[pid]; else s.countySupport[pid] = saved[pid].support;
      });
      FB.invalidateRealmCache();
      return false;
    });
    if (!partner) throw new Error('A staged partner needs more than 100 deployable troops: ' + JSON.stringify(rejected));
    const local = FB.aiBaseHost(s, rid);
    if (local <= 1) throw new Error('The staged community needs spare troops; available: ' + local);
    s.realms[partner].treasury.gold = 1000;
    return partner;
  }, rid);
}

test('service conserves troops and external authority has one declared power and duration', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const partner = await provisionPartner(page, rid);
  const result = await page.evaluate(function (at) {
    const rid = at.rid, partner = at.partner;
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid), pid = r.scopes[0];
    const ownBefore = FB.aiBaseHost(s, rid), otherBefore = FB.aiBaseHost(s, partner);
    const levy = Math.max(1, Math.floor(ownBefore / 2));
    const service = C.agree(s, C.agreementQuote(s, rid, { kind:'service', externalRealmId:partner, amount:0, duration:90, levy:levy }));
    const ownAfter = FB.aiBaseHost(s, rid), otherAfter = FB.aiBaseHost(s, partner);
    const authority = C.agree(s, C.agreementQuote(s, rid,
      { kind:'delegated_authority', externalRealmId:partner, amount:0, duration:90, power:'ban' }));
    const actor = { kind:'realm', id:partner };
    const command = FB.political.power(s, actor, 'ban', { provinceId:pid }).allowed;
    const noRevenue = !FB.political.power(s, actor, 'revenue', { provinceId:pid }).allowed;
    const deniedQuote = C.agreementQuote(s, rid, { kind:'protection', externalRealmId:partner, amount:5, duration:90, levy:10 });
    s.realms[partner].treasury.gold = 0;
    const partnerRefusal = !C.agree(s, deniedQuote) && C.agreementQuote(s, rid,
      { kind:'protection', externalRealmId:partner, amount:5, duration:90, levy:10 }).reason === 'partner_withheld';
    s.turn += 90;
    return { service:service, authority:authority, conserved:Math.abs((ownBefore - ownAfter) - (otherAfter - otherBefore)) <= 1,
      reduced:ownAfter < ownBefore, command:command, noRevenue:noRevenue, partnerRefusal:partnerRefusal,
      expired:!FB.political.power(s, actor, 'ban', { provinceId:pid }).allowed && FB.aiBaseHost(s, rid) === ownBefore };
  }, { rid:rid, partner:partner });
  expect(result).toEqual({ service:true, authority:true, conserved:true, reduced:true, command:true, noRevenue:true, partnerRefusal:true, expired:true });
});

test('protection and occupied autonomy preserve the community and conserve support', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const partner = await provisionPartner(page, rid);
  const result = await page.evaluate(function (at) {
    const rid = at.rid, partner = at.partner;
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid), pid = r.scopes[0];
    const enemy = Object.keys(s.realms).find(function (id) { return id !== rid && id !== partner &&
      s.realms[id].alive && !C.isDelegated(s, id); });
    s.realms[partner].treasury.gold = 1000;
    const mandate = r.mandate.id, wallet = s.player.gold;
    FB.transferProvince(s, pid, partner);
    const autonomy = C.agree(s, C.agreementQuote(s, rid,
      { kind:'protection', externalRealmId:partner, amount:5, duration:90, levy:10, occupationSettlement:true }));
    const local = FB.aiBaseHost(s, rid), outside = FB.aiBaseHost(s, partner);
    const war = FB.registerOrdinaryWar(s, enemy, { enemy:rid, target:pid, legacy:false });
    const gain = FB.aiBaseHost(s, rid) - local, loss = outside - FB.aiBaseHost(s, partner);
    const obligations = C.conversionQuote(s, rid, { formId:'regnum', externalRealmId:partner }).reason;
    // Only a government the assembly form declares may be its settlement.
    const undeclared = C.conversionQuote(s, rid, { formId:'territorial', externalRealmId:partner }).reason;
    return { autonomy:autonomy, localControl:s.owner[pid] === rid && s.holder[pid] === rid,
      mandate:r.mandate.id === mandate, wallet:s.player.gold === wallet, war:!!war,
      gain:gain, loss:loss, obligations:obligations, undeclared:undeclared, valid:C.validate(s) };
  }, { rid:rid, partner:partner });
  expect(result).toMatchObject({ autonomy:true, localControl:true, mandate:true, wallet:true,
    war:true, obligations:'existing_obligations', undeclared:'outside_scope', valid:true });
  expect(result.gain).toBeGreaterThan(0);
  expect(Math.abs(result.gain - result.loss)).toBeLessThanOrEqual(1);
});

test('a protagonist delegate death closes public office before household inheritance', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  await electPlayer(page, rid);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid), me = s.chars[s.player.charId];
    const mandate = r.mandate.id, plots = JSON.stringify(s.player.landPlots);
    me.dead = true; me.died = s.date.year;
    // Mirror the notification boundary used by the protagonist death flow.
    FB.royalCharDied(s, me);
    const next = r.mandate.id, serial = r.serial;
    FB.royalCharDied(s, me);
    return { replaced:next !== mandate && C.delegate(s, rid).id !== me.id,
      once:r.serial === serial && r.mandate.id === next,
      property:plots === JSON.stringify(s.player.landPlots), valid:C.validate(s) };
  }, rid);
  expect(result).toEqual({ replaced:true, once:true, property:true, valid:true });
});

test('offensive declaration needs exact assent while ordinary defence remains available', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo, true);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid);
    const cause = C.frontierCauses(s, rid)[0];
    if (!cause) throw new Error('The federation fixture needs an inhabited frontier');
    const money = FB.treasuryAvailable(s, rid), count = FB.realmWars(s, rid).length;
    const rejected = FB.registerOrdinaryWar(s, rid, { enemy:cause.enemy, target:cause.target, casus:cause, legacy:false }) === null;
    const overreach = r.overreach && FB.realmWars(s, rid).length === count && FB.treasuryAvailable(s, rid) === money;
    const assent = C.assent(s, C.assentQuote(s, rid, 'war', { causes:[cause] }));
    const quote = C.warQuote(s, rid, { causes:[cause] });
    const launched = C.launchWar(s, quote), repeat = C.launchWar(s, quote);
    const w = FB.realmWars(s, rid)[0];
    const peaceBlocked = !FB.settleOrdinaryWar(s, w.id, 'white_peace');
    w.seasons = 4;
    const peace = C.makePeace(s, C.peaceQuote(s, rid, { warId:w.id, kind:'white_peace' }));
    const defence = FB.registerOrdinaryWar(s, cause.enemy, { enemy:rid, target:r.scopes[0], legacy:false });
    return { rejected:rejected, overreach:overreach, assent:assent, launched:launched, repeat:repeat,
      peaceBlocked:peaceBlocked, peace:peace, defended:!!defence && defence.defender === rid,
      defensiveConsent:C.consent(s, rid, { kind:'realm', id:rid }, 'defence', {}).allowed };
  }, rid);
  expect(result).toEqual({ rejected:true, overreach:true, assent:true, launched:true, repeat:false,
    peaceBlocked:true, peace:true, defended:true, defensiveConsent:true });
});

test('occupation preserves ownership rights and requires a distinct reviewed settlement', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid), pid = r.scopes[0];
    const partner = Object.keys(s.realms).find(function (id) { return id !== rid && !C.isDelegated(s, id) && FB.treasuryCounterparty(s, id); });
    const property = JSON.stringify({ plots:s.player.landPlots, communities:s.communities, rights:s.authority.rights });
    FB.transferProvince(s, pid, partner);
    const occupation = s.owner[pid] === partner && s.holder[pid] === rid && s.realms[rid].alive;
    const blocked = !FB.authoritySetGovernment(s, rid, 'regnum');
    const q = C.conversionQuote(s, rid, { formId:'regnum', externalRealmId:partner });
    r.members[0].weight++;
    const stale = !C.acceptConversion(s, q) && C.isDelegated(s, rid);
    r.members[0].weight--;
    const accepted = C.acceptConversion(s, C.conversionQuote(s, rid, { formId:'regnum', externalRealmId:partner }));
    const restored = s.owner[pid] === rid && s.holder[pid] === rid;
    return { occupation:occupation, blocked:blocked, stale:stale, accepted:accepted, restored:restored,
      ended:r.mandate.status === 'ended' && !C.isDelegated(s, rid),
      noReselection:C.quote(s, rid, 'select', {}) === null,
      property:property === JSON.stringify({ plots:s.player.landPlots, communities:s.communities, rights:s.authority.rights }),
      valid:C.validate(s) };
  }, rid);
  expect(result).toEqual({ occupation:true, blocked:true, stale:true, accepted:true, restored:true,
    ended:true, noReselection:true, property:true, valid:true });
});

test('a lost war leaves the community as holder, still saves and lets another realm win control', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const C = FB.governments.support, pid = C.row(FB.state, rid).scopes[0], out = {};
    const rulers = Object.keys(FB.state.realms).sort().filter(function (id) {
      const s = FB.state, realm = s.realms[id];
      return id !== rid && id !== 'player' && realm.alive && !realm.liege && !C.isDelegated(s, id) &&
        FB.realmHeldCounties(s, id).length > 1 && !FB.ordinaryWarBetween(s, id, rid);
    });
    const first = rulers[0], second = rulers.filter(function (id) {
      return id !== first && !FB.ordinaryWarBetween(FB.state, id, first);
    })[0];
    function saved() {
      try { FB.save.serialize(); return true; } catch (error) { return error.message; }
    }
    function facts() {
      const s = FB.state;
      return { owner:s.owner[pid] === first ? 'first' : s.owner[pid] === second ? 'second' : s.owner[pid],
        holder:s.holder[pid] === rid ? 'community' : s.holder[pid], alive:s.realms[rid].alive };
    }
    function win(attacker, defender) {
      const s = FB.state, cause = { type:'aggression', target:pid, enemy:defender };
      const war = FB.registerOrdinaryWar(s, attacker, { enemy:defender, target:pid, legacy:false,
        casus:cause, objectives:[cause] });
      war.occupations[pid] = { occupied:true, progress:0 };
      FB.advanceOrdinaryObjectives(s, war.id);
      return war.result;
    }
    const property = JSON.stringify({ plots:FB.state.player.landPlots, rights:FB.state.authority.rights });
    out.before = [saved(), FB.warTargetDefender(FB.state, first, pid) === rid];
    out.won = [win(first, rid), facts(), saved()];
    // The winner has nothing left to take; anyone else must fight the winner.
    out.again = FB.warTargetDefender(FB.state, first, pid);
    out.other = FB.warTargetDefender(FB.state, second, pid) === first;
    out.retaken = [win(second, first), facts(), saved()];
    out.property = property === JSON.stringify({ plots:FB.state.player.landPlots, rights:FB.state.authority.rights });
    if (out.retaken[2] === true) {
      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.restored = [facts(), C.isDelegated(FB.state, rid), saved()];
    }
    return out;
  }, rid);
  const held = function (owner) { return { owner:owner, holder:'community', alive:true }; };
  expect(result).toEqual({ before:[true, true], won:['victory', held('first'), true], again:null, other:true,
    retaken:['victory', held('second'), true], property:true, restored:[held('second'), true, true] });
});

test('a player who wins a community county controls it without adding it to the household lands', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, pid = C.row(s, rid).scopes[0];
    // A spare county gives the player a realm without emptying its old ruler.
    const home = FB.world.provs.filter(function (p) {
      const holder = s.holder[p.id], realm = s.realms[holder];
      return !p.wasteland && realm && !realm.liege && realm.capital !== p.id && !C.isDelegated(s, holder) &&
        FB.realmHeldCounties(s, holder).length > 2;
    })[0].id;
    s.player.liege = null; s.player.provs = [home]; s.player.provinceId = home; s.player.tier = 4;
    FB.foundPlayerRealm(s);
    const cause = { type:'aggression', target:pid, enemy:rid };
    const war = FB.registerOrdinaryWar(s, 'player', { enemy:rid, target:pid, legacy:false,
      casus:cause, objectives:[cause] });
    war.occupations[pid] = { occupied:true, progress:0 };
    FB.advanceOrdinaryObjectives(s, war.id);
    let saved = true;
    try { FB.save.serialize(); } catch (error) { saved = error.message; }
    return { result:war.result, controlled:s.owner[pid] === 'player', community:s.holder[pid] === rid,
      lands:s.player.provs.slice(), home:home, valid:C.validate(s), saved:saved };
  }, rid);
  expect(result).toEqual({ result:'victory', controlled:true, community:true, lands:[result.home],
    home:result.home, valid:true, saved:true });
});

test('a community that wins its own war recovers its seat, gains prestige and takes no land', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo, true);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, cause = C.frontierCauses(s, rid)[0], pid = cause.target;
    const facts = function () { return JSON.stringify([s.owner[pid], s.holder[pid], C.row(s, rid).scopes,
      s.dev[pid], FB.realmHeldCounties(s, rid)]); };
    const news = function (key) { return JSON.stringify(s).split('"' + key + '"').length - 1; };
    C.assent(s, C.assentQuote(s, rid, 'war', { causes:[cause] }));
    const launched = C.launchWar(s, C.warQuote(s, rid, { causes:[cause] })), war = FB.realmWars(s, rid)[0];
    const before = facts(), prestige = Number(s.realms[rid].prestige) || 0;
    const announced = news('news.war.objective_awarded'), seat = C.row(s, rid).scopes[0];
    // The enemy takes the community's own seat before the war is won.
    FB.transferProvince(s, seat, cause.enemy);
    const lost = s.owner[seat] === cause.enemy;
    war.objectives.push({ type:'aggression', target:seat });
    [pid, seat].forEach(function (id) { war.occupations[id] = { occupied:true, progress:0 }; });
    FB.advanceOrdinaryObjectives(s, war.id);
    let saved = true;
    try { FB.save.serialize(); } catch (error) { saved = error.message; }
    return { launched:launched, result:war.result, seat:[lost, s.owner[seat] === rid, s.holder[seat] === rid],
      unchanged:before === facts(),
      prestige:s.realms[rid].prestige - prestige, news:news('news.war.victory_without_land') > 0,
      claimed:news('news.war.objective_awarded') - announced, valid:C.validate(s), saved:saved };
  }, rid);
  expect(result).toEqual({ launched:true, result:'victory', seat:[true, true, true], unchanged:true, prestige:50, news:true,
    claimed:0, valid:true, saved:true });
});

test('assembly and lineage institutions retain independent mandates across a shared restore', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, S = FB.governmentSelection;
    const lineage = Object.keys(s.realms).find(function (id) { return !!S.state(s, id); });
    if (!lineage) throw new Error('The mixed opening must contain a lineage institution');
    const kin = JSON.stringify(S.state(s, lineage)), kinTree = JSON.stringify(s.realms[lineage].succession);
    C.openVacancy(s, rid, 'resign'); C.tick(s, rid);
    const assembly = JSON.stringify(C.row(s, rid));
    const independent = kin === JSON.stringify(S.state(s, lineage)) && kinTree === JSON.stringify(s.realms[lineage].succession);
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return { independent:independent, assembly:assembly === JSON.stringify(C.row(FB.state, rid)),
      lineage:kin === JSON.stringify(S.state(FB.state, lineage)), delegate:!!C.delegate(FB.state, rid),
      noDynasty:!FB.state.realms[rid].succession, errors:FB.governments.validate() };
  }, rid);
  expect(result).toEqual({ independent:true, assembly:true, lineage:true, delegate:true, noDynasty:true, errors:[] });
});

test('typed mod profiles reject invalid policy without installing content', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const C = FB.governments.support, source = FBDATA.constituencyProfiles.coastal_households;
    const before = JSON.stringify(FBDATA.constituencyProfiles), rng = FB.getRngState(), uid = FB.getUidCounter();
    const changes = [
      function (p) { p.selection.termDays = 1; },
      function (p) { p.members.push(p.members[0]); },
      function (p) { p.members[0].weight = 0; },
      function (p) { p.reserved.push('invented_power'); },
      function (p) { p.eligibility.skills.invented = 1; },
      function (p) { p.obligations.revenueRate = 2; },
      function (p) { p.selection.effect = { gold:100 }; }
    ];
    const rejected = changes.map(function (change) {
      const p = JSON.parse(JSON.stringify(source)); change(p);
      return C.validateProfiles({ example:p }).length > 0;
    });
    return { valid:C.validateProfiles({ example:source }).length === 0, rejected:rejected,
      pure:before === JSON.stringify(FBDATA.constituencyProfiles) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  });
  expect(result).toEqual({ valid:true, rejected:Array(7).fill(true), pure:true });
});

test('save round trips preserve institution ids and malformed records never replace live state', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const current = FB.state, support = FB.governments.support;
    support.assent(current, support.assentQuote(current, rid, 'extraordinary_tax', { amount:2, duration:90 }));
    const source = JSON.parse(FB.save.serialize()), C = FB.governments.support;
    const before = JSON.stringify(C.row(FB.state, rid));
    FB.save.restore(source);
    const restored = before === JSON.stringify(C.row(FB.state, rid));
    const identity = (FB.getRngState() >>> 0) === (source.rng >>> 0) && FB.getUidCounter() === source.uid;
    const mutations = [
      function (s, r) { r.profileId = 'missing_profile'; },
      function (s, r) { r.members.push(r.members[0]); },
      function (s, r) { r.members[0].principal = { kind:'character', id:'missing_person' }; },
      function (s, r) { r.members[0].scope = ['missing_county']; },
      function (s, r) { r.mandate.delegateId = 'missing_delegate'; },
      function (s, r) { r.mandate.generation++; },
      function (s, r) { r.selection.resolvedId = r.selection.id; },
      function (s, r) { r.selection.status = 'open'; r.selection.resolvedId = null; },
      function (s, r) { s.holder[r.scopes[0]] = 'missing_holder'; },
      function (s, r) { r.decisions[0].terms.amount = 'two'; },
      function (s, r) { r.decisions[0].terms.duration = 100000; },
      function (s) { s.governmentSupport.schema = 2; }
    ];
    const rejected = mutations.map(function (change) {
      const input = JSON.parse(JSON.stringify(source)), r = input.state.governmentSupport.polities[rid];
      change(input.state, r);
      const bytes = JSON.stringify(input), live = FB.state, rng = FB.getRngState(), uid = FB.getUidCounter();
      let failed = false;
      try { FB.save.restore(input); } catch (error) { failed = true; }
      return failed && FB.state === live && rng === FB.getRngState() && uid === FB.getUidCounter() && bytes === JSON.stringify(input);
    });
    const absent = JSON.parse(JSON.stringify(source)); delete absent.state.governmentSupport;
    FB.save.restore(absent);
    return { restored:restored, identity:identity, rejected:rejected,
      legacy:!FB.state.governmentSupport && !C.delegate(FB.state, rid) && !FB.state.realms[rid].succession };
  }, rid);
  expect(result).toEqual({ restored:true, identity:true, rejected:Array(12).fill(true), legacy:true });
});

test('repeated terms and selection history stay bounded without a generated dynasty', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo, true);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, r = C.row(s, rid);
    const people = Object.keys(s.chars).length;
    for (let i = 0; i < 8; i++) {
      s.turn = r.mandate.endTurn; s.date.year += 2;
      s.realms[rid].treasury.gold = 100;
      C.day(s);
      if (!C.delegate(s, rid)) throw new Error('Finite-term mandate did not renew');
    }
    const partner = Object.keys(s.realms).find(function (id) { return !C.isDelegated(s, id) && FB.treasuryCounterparty(s, id); });
    for (let i = 1; i <= 30; i++) C.assent(s, C.assentQuote(s, rid, 'treaty',
      { kind:'tribute', externalRealmId:partner, amount:0, duration:i }));
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    for (let i = 0; i < 10; i++) { C.members(s, rid); C.candidates(s, rid); C.delegate(s, rid); }
    return { people:Object.keys(s.chars).length === people, history:r.history.length, decisions:r.decisions.length,
      bytes:JSON.stringify(r).length, valid:C.validate(s), noDynasty:!s.realms[rid].succession,
      pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  }, rid);
  expect(result).toMatchObject({ people:true, decisions:12, valid:true, noDynasty:true, pure:true });
  expect(result.history).toBeLessThanOrEqual(12);
  expect(result.bytes).toBeLessThan(32000);
});

test('a decision taken at once ends like the same decision reviewed first', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo, true);
  const result = await page.evaluate(function (rid) {
    const C = FB.governments.support, saved = FB.save.serialize();
    function run(decide) {
      FB.save.restore(JSON.parse(saved));
      const s = FB.state, answers = {};
      s.realms[rid].treasury.gold = 100;
      C.openVacancy(s, rid, 'resign');
      const ids = C.candidates(s, rid).filter(function (id) { return id !== s.player.charId; });
      answers.nominated = decide(s, 'nominate', { candidateId:ids[0] });
      const settled = JSON.stringify(s);
      answers.twice = decide(s, 'nominate', { candidateId:ids[0] });
      answers.early = decide(s, 'select', {});
      answers.stranger = decide(s, 'recognize', { memberId:'nobody', candidateId:ids[0] });
      answers.refusalsKeepState = settled === JSON.stringify(s);
      answers.votes = C.members(s, rid).every(function (m) { return decide(s, 'recognize', { memberId:m.id, candidateId:ids[0] }); });
      answers.selected = decide(s, 'select', {});
      answers.delegate = C.delegate(s, rid) === s.chars[ids[0]];
      return { answers:answers, state:JSON.stringify(s), rng:FB.getRngState(), uid:FB.getUidCounter() };
    }
    const reviewed = run(function (s, action, terms) { return C.apply(s, C.quote(s, rid, action, terms)); });
    const atOnce = run(function (s, action, terms) { return C.decide(s, rid, action, terms); });
    return { answers:atOnce.answers, sameAnswers:JSON.stringify(atOnce.answers) === JSON.stringify(reviewed.answers),
      sameState:atOnce.state === reviewed.state, sameRng:JSON.stringify(atOnce.rng) === JSON.stringify(reviewed.rng),
      sameUid:atOnce.uid === reviewed.uid, stamped:!!C.quote(FB.state, rid, 'select', {}).stamp };
  }, rid);
  expect(result).toEqual({ answers:{ nominated:true, twice:false, early:false, stranger:false, refusalsKeepState:true,
    votes:true, selected:true, delegate:true }, sameAnswers:true, sameState:true, sameRng:true, sameUid:true, stamped:true });
});

test('an ordinary household replays a season across restore', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const source = await page.evaluate(function () { return JSON.parse(FB.save.serialize()); });
  async function snapshot() {
    return page.evaluate(function (rid) { return { institution:FB.governments.support.row(FB.state, rid),
      owner:FB.state.owner, holder:FB.state.holder, rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(), date:FB.state.date }; }, rid);
  }
  expect((await advanceTo(page, 'season', 100)).stop).toBeNull();
  const first = await snapshot();
  await page.evaluate(function (source) { FB.save.restore(source); }, source);
  expect((await advanceTo(page, 'season', 100)).stop).toBeNull();
  expect(await snapshot()).toEqual(first);
});

{
  test('assembly review retains navigation and rejects stale confirmation on standard', async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:720 });
    const rid = await start(page, testInfo, false);
    await electPlayer(page, rid);
    await page.evaluate(function (rid) { FB.ui.showCommunityAssembly(rid); }, rid);
    const tribute = page.getByRole('button', { name:/^Review tribute/ });
    await expect(tribute).toBeEnabled();
    const id = await tribute.getAttribute('id');
    await page.locator('[aria-controls="' + id + '-details"]').click();
    await tribute.focus();
    const scroll = await page.evaluate(function () { const n = document.getElementById('gm-body'); n.scrollTop = 160; return n.scrollTop; });
    await tribute.click();
    await expect(page.locator('#assembly-confirm')).toContainText('Agree to these terms');
    await page.keyboard.press('Escape');
    await expect(tribute).toBeFocused();
    await expect(page.locator('[aria-controls="' + id + '-details"]')).toHaveAttribute('aria-expanded', 'true');
    expect(await page.evaluate(function () { return document.getElementById('gm-body').scrollTop; })).toBeGreaterThan(0);
    expect(scroll).toBeGreaterThan(0);
    await tribute.click();
    const gold = await page.evaluate(function (rid) {
      const r = FB.governments.support.row(FB.state, rid); r.members[0].weight++;
      return FB.treasuryAvailable(FB.state, rid);
    }, rid);
    await page.locator('#assembly-confirm').click();
    await expect(page.getByRole('heading', { name:'Terms changed', exact:true })).toBeVisible();
    expect(await page.evaluate(function (rid) { return FB.treasuryAvailable(FB.state, rid); }, rid)).toBe(gold);
    await page.locator('#assembly-continue').click();
    await expect(tribute).toBeFocused();
  });
}

test('ruler lookups find the delegate without reviewing other polities', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const result = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support;
    const delegate = C.delegate(s, rid);
    const polities = s.governmentSupport.polities;
    const holders = Object.keys(polities).map(function (id) {
      return polities[id].mandate && polities[id].mandate.delegateId;
    });
    const others = Object.keys(s.chars).filter(function (id) {
      return holders.indexOf(id) < 0 && !s.chars[id].dead;
    }).sort().slice(0, 40);
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    const review = C.delegate;
    let reviews = 0;
    C.delegate = function () { reviews++; return review.apply(this, arguments); };
    let found, foundById, strangers;
    try {
      found = FB.realmIdForRulerCharacter(s, delegate);
      foundById = FB.realmIdForRulerCharacter(s, delegate.id);
      reviews = 0;
      strangers = others.map(function (id) { return FB.realmIdForRulerCharacter(s, id); });
    } finally {
      C.delegate = review;
    }
    return { found:found, foundById:foundById, strangers:strangers.indexOf(rid) < 0,
      checked:others.length > 0, reviews:reviews,
      pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  }, rid);
  expect(result).toEqual({ found:rid, foundById:rid, strangers:true, checked:true, reviews:0, pure:true });
});

test('ruler lookups inside one day match plain ones and follow a new delegate and a new coalition leader', async function ({ page }, testInfo) {
  const rid = await start(page, testInfo);
  const opening = await page.evaluate(function () {
    const s = FB.state, M = FB.mobile, custody = FB.justiceCustodyOf, day = {}, me = s.chars[s.player.charId];
    // Someone free to lead, whoever the opening holds.
    const common = FB.makeCharacter(s, { name:'Common Person', station:1, born:s.date.year - 30,
      culture:me.culture, religion:me.religion, traits:[] });
    const living = Object.keys(s.chars).filter(function (id) { return !s.chars[id].dead; });
    // One who rules nothing is answered with null or undefined.
    function read(token, ids) {
      FB.dayRead = token;
      try { return ids.map(function (id) { return FB.realmIdForRulerCharacter(s, id) || null; }); }
      finally { FB.dayRead = null; }
    }
    const before = JSON.stringify(s), plain = read(null, living), inside = read(day, living);
    const pure = before === JSON.stringify(s);
    const strangers = living.filter(function (id, i) { return plain[i] === null && id !== s.player.charId; });
    let checks = 0;
    FB.justiceCustodyOf = function () { checks++; return custody.apply(this, arguments); };
    try { read(day, strangers); } finally { FB.justiceCustodyOf = custody; }
    // The leader is read live, so the same day sees the next one at once.
    const coalition = Object.keys(s.authority.governments).find(function (id) {
      const row = M.row(s, id), leader = row && !row.command && M.leader(s, id);
      if (!leader || read(null, [leader.id])[0] !== id) return false;
      // One who rules nothing else, so that losing the coalition leaves no realm.
      try { row.leaderId = null; return read(null, [leader.id])[0] === null; }
      finally { row.leaderId = leader.id; }
    });
    const row = coalition && M.row(s, coalition), old = row && row.leaderId;
    const next = common.id;
    let moved = null;
    if (row) {
      try { row.leaderId = next; moved = [read(day, [old, next]), read(null, [old, next])]; }
      finally { row.leaderId = old; }
    }
    window.__lookupDay = day;
    return { same:JSON.stringify(plain) === JSON.stringify(inside), pure:pure, strangers:strangers.indexOf(common.id) >= 0,
      rulers:plain.some(Boolean), checks:checks, coalition:coalition, moved:moved,
      player:read(day, [s.player.charId])[0] };
  });
  expect(opening).toMatchObject({ same:true, pure:true, strangers:true, rulers:true, checks:0 });
  expect(opening.coalition).toBeTruthy();
  expect(opening.moved[0]).toEqual(opening.moved[1]);
  expect(opening.moved[0]).toEqual([null, opening.coalition]);
  expect(opening.player).not.toBe(rid);
  await electPlayer(page, rid);
  const elected = await page.evaluate(function (rid) {
    const s = FB.state, C = FB.governments.support, id = s.player.charId;
    FB.dayRead = window.__lookupDay;
    try {
      const found = FB.realmIdForRulerCharacter(s, id);
      C.openVacancy(s, rid, 'resign');
      return { found:found, resigned:FB.realmIdForRulerCharacter(s, id) };
    } finally { FB.dayRead = null; delete window.__lookupDay; }
  }, rid);
  expect(elected.found).toBe(rid);
  expect(elected.resigned).not.toBe(rid);
});
