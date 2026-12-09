'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_church_lands.js', 'js/government_powers.js', 'js/government_ecclesiastical.js',
  'js/ecclesiastical_strategies.js', 'js/ecclesiastical_validation.js', 'js/authority.js', 'js/treasury.js',
  'js/lordships.js', 'js/armies.js', 'js/wars.js', 'js/world.js', 'js/institutions.js', 'js/mods.js', 'js/save.js',
  'js/ui_ecclesiastical.js', 'data/government_powers.js', 'data/government_powers_church.js',
  'data/ecclesiastical_profiles.js', 'data/bookmark_1204.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { applyModViaScreen } = require('../support/game/mod-screen');
const { startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { restoreBookmark } =require('../support/game/bookmark-acceptance');
const { seedLocalInstitution } = require('../fixtures/ecclesiastical-principality');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const ROME = { bookmark:'1204', code:'ECCLESIA-1204-farmer-roma-m-Leo' };
const RIVER = { bookmark:'river_lands_world', code:'RIVER-river_lands_world-river_sister-river_cloister-f-Reader' };
function fixturePath(name) { return path.resolve(__dirname, '../fixtures/authoring/church-lands-' + name + '.json'); }
function fixtureText(name) { return fs.readFileSync(fixturePath(name), 'utf8'); }

/* Page helpers: a local person with a known skill, a season settled without
   the days between, and a chapter that has agreed. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.treasuryInitialize(FB.state);
    window.LANDS = {
      // Does a reviewed deed, or says why it cannot be done.
      must:function (q) {
        if (!FB.churchLands.act(FB.state, q)) throw new Error('Not done: ' + JSON.stringify(q) + ' now ' +
          JSON.stringify(q && FB.churchLands.quote(FB.state, q.realmId, q.deed, q.terms)));
        return true;
      },
      person:function (rid, pid, skill, value) {
        const s = FB.state;
        const c = FB.makeCharacter(s, { name:'Local', sex:'m', culture:FB.ecclesiasticalGovernment.incumbent(s, rid).culture, religion:s.realms[rid].religion,
          born:s.date.year - 35, role:'notable', station:1, quality:0, traitsN:0 });
        c.homeProvinceId = pid;
        c.skills[skill] = value;
        return c.id;
      },
      nextSeason:function () {
        FB.state.turn = (Math.floor(FB.state.turn / 90) + 1) * 90;
        FB.churchLands.season(FB.state);
      },
      // The same turn again, as if a season had passed.
      settle:function (rid) {
        FB.state.churchLands[rid].paid = -1;
        FB.churchLands.season(FB.state);
      },
      assent:function (chapterId, rid) {
        const s = FB.state, row = s.localInstitutions[chapterId];
        row.standing = row.standing || {};
        row.standing['realm:' + rid] = 100;
        // A new ruler would wait a season before asking again.
        if (row.petitions['realm:' + rid]) row.petitions['realm:' + rid].retryTurn = 0;
        const realm = { kind:'realm', id:rid }, terms = { protection:true, courts:true, tolerance:true };
        if (!FB.localInstitutionSettle(s, chapterId, realm, terms))
          throw new Error('The chapter did not agree: ' + ['petition', 'bargain', 'ratify'].map(function (step) {
            return FB.localInstitutionQuote(s, chapterId, realm, step, terms).reason;
          }).join(' / '));
      },
      stamp:function () { return JSON.stringify([FB.state, FB.getRngState(), FB.getUidCounter()]); }
    };
  });
}
async function startRiver(page) {
  await startPreparedParityGame(page, RIVER);
  await addHelpers(page);
}

test('a pope farms one county, sends a steward to another and then leases it, with public money alone',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, L = FB.churchLands, rid = 'papacy_1204';
      s.realms[rid].treasury.gold = 1000;
      const steward = LANDS.person(rid, 'roma', 'ste', 15), captain = LANDS.person(rid, 'roma', 'mar', 10), tenant = L.tenants(s, rid)[0];
      s.realms[tenant].treasury.gold = 1000;
      const household = s.player.gold, before = LANDS.stamp(), poor = L.quote(s, rid, 'land_lease', { provinceId:'spoleto', tenantId:tenant });
      const share = L.quote(s, rid, 'guard_hire', { captain:captain, share:true }).share;
      const farm = L.quote(s, rid, 'land_farm', { provinceId:'benevento' });
      const send = L.quote(s, rid, 'land_steward', { provinceId:'roma', stewardId:steward });
      const away = L.quote(s, rid, 'land_farm', { provinceId:'durham' });
      // The pope holds too much to run it all. Custom brings in almost nothing and a lease still pays.
      const out = { poor:[poor.blocker, poor.receipts < 0.5, poor.rent > poor.receipts + 0.5], reviews:[farm.blocker, send.blocker],
        outside:away, lay:L.view(s, tenant), other:L.quote(s, tenant, 'land_farm', { provinceId:'roma' }) };
      L.stewards(s, rid); L.protectors(s, rid); L.view(s, rid);
      out.pure = before === LANDS.stamp();

      // A quote from another day does nothing.
      s.turn++;
      // Bishops of 1204 keep records of their own; only the pope's counts.
      out.stale = [L.act(s, farm), FB.treasuryAvailable(s, rid), !(s.churchLands && s.churchLands[rid])];
      s.turn--;

      const support = FB.countySupportBase(s, 'benevento');
      LANDS.must(farm); LANDS.must(send);
      out.spent = FB.treasuryAvailable(s, rid) - 1000;
      out.expected = -farm.cost - send.cost;
      out.support = support - FB.countySupportBase(s, 'benevento');
      let gold = FB.treasuryAvailable(s, rid);
      LANDS.nextSeason();
      const rows = s.churchLands[rid].counties;
      out.better = rows.benevento.last > 0 && rows.roma.last > 0;
      out.change = FB.treasuryAvailable(s, rid) - gold - rows.benevento.last - rows.roma.last;
      // A protector's share counts what the lands bring in now.
      out.share = L.quote(s, rid, 'guard_hire', { captain:captain, share:true }).share < share;

      // A lease takes over from the steward.
      const lease = L.quote(s, rid, 'land_lease', { provinceId:'roma', tenantId:tenant }), purse = FB.treasuryAvailable(s, tenant);
      LANDS.must(lease);
      out.fine = purse - FB.treasuryAvailable(s, tenant) - lease.fine;
      out.years = (lease.end - s.turn) / 360;
      out.again = L.quote(s, rid, 'land_lease', { provinceId:'roma', tenantId:tenant });
      out.leased = L.quote(s, rid, 'land_farm', { provinceId:'roma' }).blocker;
      out.recall = [L.quote(s, rid, 'land_recall', { provinceId:'roma' }), L.quote(s, rid, 'land_recall', { provinceId:'benevento' }).ok];
      gold = FB.treasuryAvailable(s, rid);
      const tenantGold = FB.treasuryAvailable(s, tenant);
      LANDS.nextSeason();
      if (!rows.roma) throw new Error('The lease ended: ' + JSON.stringify([lease, s.realms[tenant].alive, s.realms[tenant].treasury,
        FB.ordinaryWarBetween(s, rid, tenant), s.holder.roma, s.turn]));
      out.leaseChange = FB.treasuryAvailable(s, rid) - gold - rows.benevento.last - rows.roma.last;
      out.tenant = FB.treasuryAvailable(s, tenant) > tenantGold;
      const settled = FB.treasuryAvailable(s, rid);
      FB.churchLands.season(s);
      out.once = settled === FB.treasuryAvailable(s, rid);
      s.turn += 90;
      FB.authoritySeason(s);
      out.hook = s.churchLands[rid].paid === Math.floor(s.turn / 90);

      // The lease runs out by itself.
      rows.roma.end = s.turn + 90;
      LANDS.nextSeason();
      out.over = L.view(s, rid).counties.filter(function (c) { return c.id === 'roma'; })[0].row;
      out.household = s.player.gold - household;
      out.reviewsOfTechnology = ['religious_land_management', 'lay_protectors'].map(function (id) { return FBDATA.techImpactReviews.features[id].mode; });
      return out;
    });
    expect(r.reviews).toEqual(['', '']);
    expect(r).toMatchObject({ poor:['', true, true], share:true, outside:null, pure:true, lay:null, other:null, stale:[false, 1000, true], support:10,
      years:10, again:null, recall:[null, true], better:true, tenant:true, once:true, hook:true, over:null, household:0, reviewsOfTechnology:['none', 'none'] });
    expect(r.spent).toBeCloseTo(r.expected, 1);
    expect(r.fine).toBeCloseTo(0, 1);
    expect(r.leased).toContain('Leased until 1214');
    expect(Math.abs(r.change)).toBeLessThan(0.3);
    expect(Math.abs(r.leaseChange)).toBeLessThan(0.3);
  });

test('a bishop’s lease and protector go on through a vacancy, when nothing new is granted, and the king hears an appeal',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    const at = await seedLocalInstitution(page, false);
    await addHelpers(page);
    const r = await page.evaluate(function (at) {
      const s = FB.state, L = FB.churchLands, E = FB.ecclesiasticalGovernment, rid = at.rid, pid = at.pid, out = {};
      s.realms[rid].treasury.gold = 300;
      const captain = LANDS.person(rid, pid, 'mar', 10), other = LANDS.person(rid, pid, 'mar', 8);
      const steward = LANDS.person(rid, pid, 'ste', 15), tenant = L.tenants(s, rid)[0], household = s.player.gold;
      s.realms[tenant].treasury.gold = 1000;
      function blockers() {
        return [L.quote(s, rid, 'land_lease', { provinceId:pid, tenantId:tenant }) || L.quote(s, rid, 'land_farm', { provinceId:pid }),
          L.quote(s, rid, 'guard_hire', { captain:other, share:false }), L.quote(s, rid, 'guard_confirm', {})]
          .map(function (q) { return q && q.blocker; });
      }
      out.unrecognized = blockers()[0];
      if (!E.apply(s, E.review(s, rid, 'recognize', {}))) throw new Error('The bishop was not recognized');
      const chapter = s.localInstitutions[at.chapterId], representative = chapter.representativeId;
      chapter.representativeId = null;
      out.noChapter = [blockers()[0], L.quote(s, rid, 'land_farm', { provinceId:pid }).blocker,
        L.quote(s, rid, 'land_steward', { provinceId:pid, stewardId:steward }).blocker];
      chapter.representativeId = representative;

      const hire = L.quote(s, rid, 'guard_hire', { captain:captain, share:false });
      out.hire = [hire.blocker, hire.men, hire.pay];
      out.acted = [LANDS.must(L.quote(s, rid, 'land_lease', { provinceId:pid, tenantId:tenant })), LANDS.must(L.quote(s, rid, 'guard_hire', hire.terms))];
      out.defence = FB.alliedReinforcement(s, rid).men;
      out.free = L.protectors(s, rid).some(function (who) { return who.captain === captain; });
      out.kept = FB.courtRecordRetained(s, s.chars[captain]);

      if (!E.apply(s, E.review(s, rid, 'resign', { characterId:at.incumbent }))) throw new Error('The bishop did not resign');
      out.vacant = [E.incumbent(s, rid)].concat(blockers());
      const spent = FB.treasuryAvailable(s, rid);
      out.refused = [L.act(s, L.quote(s, rid, 'guard_dismiss', {})), FB.treasuryAvailable(s, rid) === spent];
      s.churchLands[rid].protector.quiet = s.turn + 3600;
      LANDS.nextSeason();
      const v = L.view(s, rid);
      out.vacancy = { tenant:v.counties[0].row.tenant === tenant, settled:Number.isFinite(v.counties[0].row.last), protector:v.protector.who.captain === captain };
      out.change = FB.treasuryAvailable(s, rid) - spent - v.counties[0].row.last + hire.pay;
      out.vacantDefence = FB.alliedReinforcement(s, rid).men;

      // Seat a successor, then stage a seizure for the king to settle.
      LANDS.assent(at.chapterId, rid);
      if (!E.apply(s, E.review(s, rid, 'appoint', { candidateId:at.replacement }))) throw new Error('No successor was seated');
      LANDS.assent(at.chapterId, rid);
      if (!E.recognized(s, rid) && !E.apply(s, E.review(s, rid, 'recognize', {}))) throw new Error('The successor was not recognized');
      const p = s.churchLands[rid].protector;
      p.held = { county:pid, since:s.turn };
      FB.adjustRulerRegard(s, 'england_1204', rid, 100, 'test');
      const appeal = L.quote(s, rid, 'guard_appeal', {});
      out.appeal = [appeal.blocker, appeal.superior, appeal.cost, L.quote(s, rid, 'guard_dismiss', {}).ok];
      const crown = FB.treasuryAvailable(s, appeal.superior);
      out.heard = [L.act(s, appeal), p.held === undefined, Math.round(FB.treasuryAvailable(s, appeal.superior) - crown)];
      out.dismissed = [L.act(s, L.quote(s, rid, 'guard_dismiss', {})), L.view(s, rid).protector, FB.alliedReinforcement(s, rid).men];
      out.household = s.player.gold - household;
      return out;
    }, at);
    expect(r.unrecognized).toContain('recognized first');
    expect(r.noChapter).toEqual(['The chapter has not agreed to new grants.', '', 'The chapter has not agreed to new grants.']);
    expect(r.hire).toEqual(['', 150, 4.5]);
    expect(r).toMatchObject({ acted:[true, true], defence:150, free:false, kept:true, refused:[false, true],
      vacancy:{ tenant:true, settled:true, protector:true }, vacantDefence:150,
      appeal:['', 'england_1204', 20, false], heard:[true, true, 20], dismissed:[true, null, 0], household:0 });
    expect(r.vacant[0]).toBeNull();
    r.vacant.slice(1).forEach(function (blocker) { expect(blocker).toContain('The office is vacant'); });
    expect(Math.abs(r.change)).toBeLessThan(0.3);
  });

test('a mod’s shrine ruler takes a lord as protector, whose men join the host that defends the shrine',
  async function ({ page }, info) {
    await openGame(page, info);
    await applyModViaScreen(page, fixturePath('river'));
    await startRiver(page);
    const r = await page.evaluate(function () {
      const s = FB.state, L = FB.churchLands, E = FB.ecclesiasticalGovernment, rid = 'river_shrine_realm', lord = 'river_ford_realm', out = {};
      s.realms[rid].treasury.gold = 5000;
      out.faith = s.chars[E.incumbent(s, rid).id].religion;
      out.rows = ['church_lands', 'lay_protector'].map(function (power) { return FB.governmentPowers.get(s, rid, power).rowId; });
      out.cloister = FB.governmentPowers.get(s, 'river_cloister_realm', 'church_lands').rowId;
      LANDS.assent('river_keepers', rid);
      out.who = L.protectors(s, rid).filter(function (who) { return who.lord; }).map(function (who) { return who.lord; });
      const household = s.player.gold, hire = L.quote(s, rid, 'guard_hire', { lord:lord, share:true });
      out.hire = [hire.blocker, hire.cost, hire.men === FB.aiBaseHost(s, lord), hire.share > 0, hire.risk];
      out.none = FB.alliedReinforcement(s, rid).men;
      out.hired = L.act(s, hire);
      out.men = [FB.alliedReinforcement(s, rid).men === hire.men, FB.alliedReinforcementSnapshot(s, rid).men === hire.men];
      out.elsewhere = FB.alliedReinforcement(s, 'river_ridge_realm').men;

      out.save = FB.save.serialize();
      out.saved = JSON.stringify(s.churchLands);
      const war = FB.registerOrdinaryWar(s, 'river_ridge_realm', { enemy:rid, target:'river_meadow', legacy:false, casus:{ type:'border' } });
      let host = null;
      for (let day = 0; day < 15 && !host; day++) {
        FB.game.passDay({ deferUi:true });
        host = (s.armies || []).filter(function (army) { return army.realm === rid; })[0] || null;
      }
      out.war = war.status;
      out.host = host && [host.allied.ally, host.allied.men > 0 && host.allied.men <= hire.men, host.men > host.allied.men];

      // A lord with a war of their own sends nobody.
      FB.registerOrdinaryWar(s, 'river_ridge_realm', { enemy:lord, target:'river_grange', legacy:false, casus:{ type:'border' } });
      out.busy = [FB.alliedReinforcement(s, rid).men, L.view(s, rid).protector.serves];
      out.household = s.player.gold - household;
      return out;
    });
    expect(r).toMatchObject({ faith:'river_rite', rows:['river_rite_lands', 'river_rite_protector'], cloister:'religious_lands',
      who:['river_ridge_realm', 'river_ford_realm'], hire:['', 0, true, true, 100], none:0, hired:true, men:[true, true], elsewhere:0,
      war:'active', host:['river_ford_realm', true, true], busy:[0, 0], household:0 });
    await restoreBookmark(page, r.save);
    expect(await page.evaluate(function () { return JSON.stringify(FB.state.churchLands); })).toBe(r.saved);
  });

test('a strong protector treats the land as their own until confirmed, judged or replaced',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('river')]);
    await startRiver(page);
    const r = await page.evaluate(function () {
      const s = FB.state, L = FB.churchLands, rid = 'river_shrine_realm', lord = 'river_ford_realm', out = {}, chance = FB.chance;
      const household = s.player.gold;
      s.realms[rid].treasury.gold = 1000;
      LANDS.assent('river_keepers', rid);
      function hire(terms) {
        const q = L.quote(s, rid, 'guard_hire', terms);
        if (!L.act(s, q)) throw new Error('Not hired: ' + JSON.stringify(q));
        return s.churchLands[rid].protector;
      }
      function rights() {
        return (s.authority.rights || []).filter(function (right) {
          return right.status === 'active' && right.beneficiary && right.beneficiary.id === lord && right.power === 'peace';
        }).length;
      }
      let p = hire({ lord:lord, share:false });
      const none = rights();
      LANDS.nextSeason();
      out.seized = p.held && p.held.county;
      const before = FB.treasuryAvailable(s, rid), income = L.view(s, rid).counties.filter(function (c) { return c.id === 'river_meadow'; })[0].receipts;
      LANDS.settle(rid);
      out.taken = before - FB.treasuryAvailable(s, rid) - p.pay - income * 0.4;
      out.blocked = [L.quote(s, rid, 'guard_dismiss', {}).blocker, L.quote(s, rid, 'guard_appeal', {}).blocker,
        L.quote(s, rid, 'guard_hire', { lord:'river_ridge_realm', share:false }).blocker];

      // Left alone for two years the lord holds court there by custom.
      p.held.since -= 720;
      LANDS.settle(rid);
      out.custom = [rights() - none, L.view(s, rid).protector.court];

      // A charter ends it, at a price.
      const pay = p.pay, charter = L.quote(s, rid, 'guard_confirm', {});
      out.confirmed = [charter.blocker, L.act(s, charter), p.held === undefined, rights() - none, p.pay > pay];
      LANDS.settle(rid);
      out.quiet = [p.held === undefined, L.quote(s, rid, 'guard_confirm', {}).ok];

      // A case can be lost, then heard again after a year and won.
      p.quiet = 0;
      LANDS.settle(rid);
      const regard = FB.rulerRegard(s, lord, rid);
      FB.chance = function () { return false; };
      const lost = L.quote(s, rid, 'guard_court', {});
      out.lost = [lost.blocker, lost.cost, lost.chance > 5, L.act(s, lost), !!p.held, L.quote(s, rid, 'guard_court', {}).ok];
      out.regard = regard - FB.rulerRegard(s, lord, rid);
      p.tried -= 360;
      FB.chance = function () { return true; };
      out.won = [L.act(s, L.quote(s, rid, 'guard_court', {})), p.held === undefined];
      FB.chance = chance;

      // Someone as strong can take their place.
      p.quiet = 0;
      LANDS.settle(rid);
      const again = !!p.held, captain = LANDS.person(rid, 'river_shrine', 'mar', 12);
      p = hire({ captain:captain, share:false });
      out.replaced = [again, L.view(s, rid).protector.who.captain === captain, L.view(s, rid).protector.held];

      // An unpaid captain leaves. An unpaid lord stays, sends nobody and helps themselves.
      s.realms[rid].treasury.gold = 0;
      LANDS.settle(rid);
      out.left = s.churchLands === undefined;
      s.realms[rid].treasury.gold = 1000;
      p = hire({ lord:lord, share:false });
      p.quiet = s.turn + 3600;
      s.realms[rid].treasury.gold = 0;
      LANDS.settle(rid);
      out.unpaid = [p.unpaid, !!p.held, FB.alliedReinforcement(s, rid).men];
      out.household = s.player.gold - household;
      return out;
    });
    expect(r.seized).toBe('river_meadow');
    expect(Math.abs(r.taken)).toBeLessThan(0.3);
    expect(r.blocked[0]).toContain('will not leave');
    expect(r.blocked[1]).toBe('There is no superior to hear you.');
    expect(r.blocked[2]).toContain('at least as strong');
    expect(r).toMatchObject({ custom:[1, true], confirmed:['', true, true, 0, true], quiet:[true, false],
      lost:['', 2, true, true, true, false], regard:5, won:[true, true], replaced:[true, true, null], left:true,
      unpaid:[true, true, 0], household:0 });
  });

test('an abbess leases land and takes a protector on a phone screen, and her household money stays the same',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('river')]);
    await startRiver(page);
    await page.setViewportSize({ width:390, height:844 });
    const before = await page.evaluate(function () {
      const s = FB.state, rid = 'river_cloister_realm', office = 'river_abbess_office', cid = s.player.charId;
      s.religiousHeads[office] = cid;
      s.localInstitutions.river_abbess_seat.representativeId = cid;
      if (s.religiousHeadVacancies) delete s.religiousHeadVacancies[office];
      FB.ecclesiasticalGovernment.sync(s, rid);
      s.realms[rid].treasury.gold = 300;
      s.realms.river_ridge_realm.treasury.gold = 300;
      LANDS.assent('river_sisters', rid);
      FB.ui.showEcclesiasticalGovernment(rid);
      return { ruler:FB.realmIdForRulerCharacter(s, cid), household:s.player.gold, gold:FB.treasuryAvailable(s, rid) };
    });
    expect(before.ruler).toBe('river_cloister_realm');
    await page.locator('#ecclesiastical-lands').click();
    const sheet = page.locator('[data-church-lands]');
    await expect(sheet).toContainText('Never used here');
    await expect(sheet).toContainText('Nobody protects these lands.');
    await page.locator('[data-deed="land_lease"]').click();
    await expect(page.locator('#gm-body')).toContainText('Exact decision terms');
    await expect(page.locator('#gm-body')).toContainText('until 1110');
    await page.locator('#church-lands-confirm-0').click();
    await page.locator('#church-lands-continue').click();
    await expect(sheet).toContainText('Leased to Ridge Court until 1110');
    await expect(page.locator('[data-deed="land_farm"]')).toBeDisabled();
    await page.getByRole('button', { name:/^Take Ridge Court as protector\b/ }).click();
    await page.locator('#church-lands-confirm-0').click();
    await page.locator('#church-lands-continue').click();
    await expect(sheet).toContainText('Ready to defend you now');
    await expect(page.locator('[data-deed="guard_dismiss"]')).toBeEnabled();
    const after = await page.evaluate(function () {
      const s = FB.state, rec = s.churchLands.river_cloister_realm, list = document.querySelector('[data-church-lands]');
      return { household:s.player.gold, gold:FB.treasuryAvailable(s, 'river_cloister_realm'), rent:rec.counties.river_cloister.rent,
        pay:rec.protector.pay, wide:list.scrollWidth > list.clientWidth + 1 };
    });
    expect(after.household).toBe(before.household);
    expect(after.wide).toBe(false);
    // The fine is one season's rent.
    expect(Math.abs(after.gold - before.gold - after.rent + after.pay)).toBeLessThan(0.3);
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();
    await expect(page.locator('#ecclesiastical-lands')).toBeFocused();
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

test('a second mod changes the pope’s leases and ends protectors, and bad numbers are refused untouched',
  async function ({ page }, info) {
    await useReviewStartRules(page);
    await openGameWithMods(page, info, [fixtureText('short-leases')]);
    const checks = await page.evaluate(function (text) {
      const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
      function faults(change) {
        const mod = JSON.parse(text);
        change(mod.governmentPowers.river_rite_lands.numbers, mod.governmentPowers.river_rite_protector.numbers);
        return FB.mods.validate(mod).length > 0;
      }
      const refused = [
        function (lands) { lands.leaseYears = 0; },
        function (lands) { lands.leaseRent = '100'; },
        function (lands) { delete lands.farmFee; },
        function (lands) { lands.tithe = 10; },
        function (lands, guard) { guard.rightBasis = 'no_such_basis'; },
        function (lands, guard) { guard.risk = 101; },
        function (lands, guard) { guard.maxMen = 10.5; }
      ].map(faults);
      return { good:faults(function () {}), refused:refused,
        same:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
    }, fixtureText('river'));
    expect(checks).toEqual({ good:false, refused:Array(7).fill(true), same:true });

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
    quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_church_lands.js'; }))
      .forEach(function (count, key) {
        const id = key.split('\n')[1];
        if (ids.has(id)) quoted.push(id);
      });
    expect(quoted).toEqual([]);

    await startHistoricalGame(page, info, Object.assign({ prepared:true }, ROME));
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, L = FB.churchLands, rid = 'papacy_1204', tenant = L.tenants(s, rid)[0];
      s.realms[rid].treasury.gold = 1000;
      const q = L.quote(s, rid, 'land_lease', { provinceId:'roma', tenantId:tenant });
      const out = { blocker:q.blocker, fine:q.fine, years:(q.end - s.turn) / 360, rent:q.rent - q.worth * 1.5, more:q.worth > q.receipts,
        guarded:L.view(s, rid).guarded, hire:L.quote(s, rid, 'guard_hire', { lord:tenant }), leased:L.act(s, q) };
      // Without its row the office plays as it always did, and the record goes.
      FBDATA.governmentPowers = {};
      const gold = FB.treasuryAvailable(s, rid);
      out.view = L.view(s, rid);
      LANDS.nextSeason();
      out.gone = [!(s.churchLands && s.churchLands[rid]), FB.treasuryAvailable(s, rid) === gold];
      return out;
    });
    expect(r).toMatchObject({ blocker:'', fine:0, years:2, more:true, guarded:false, hire:null, leased:true, view:null, gone:[true, true] });
    expect(Math.abs(r.rent)).toBeLessThan(0.11);
  });
