'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/starts_church_rulers.js', 'data/bookmark_church_rulers.js', 'data/bookmark_manifest.js',
  'data/bookmark_1204.js', 'data/bookmark_1241.js', 'data/ecclesiastical_profiles.js', 'data/government_powers_church.js',
  'data/economy.js', 'data/actions.js', 'js/bookmark_sources.js', 'js/starts.js', 'js/main.js', 'js/papacy.js',
  'js/government_ecclesiastical.js', 'js/ecclesiastical_strategies.js', 'js/local_office_appointments.js',
  'js/government_church_lands.js', 'js/government_church_peace.js', 'js/government_church_factions.js',
  'js/institutions.js', 'js/model.js', 'js/world.js', 'js/governments.js', 'js/mods.js', 'js/save.js',
  'js/ui_ecclesiastical.js', 'js/ui_modals.js', 'js/ui_misc.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { applyModViaScreen } = require('../support/game/mod-screen');
const { advanceTo, startParityGame, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const MOD = path.resolve(__dirname, '../fixtures/church-ruler-starts-mod.json');
const REVISION = 'church_rulers_v1';
const ABBEY = 'zurich_abbey_1241';
/* Each start: its office, ruler, rank and household money, the family name,
   how many brothers and sisters and how many nephews and nieces it declares,
   how many of them are in church service, the deed that opens its powers and
   the words the opening guide points to. */
const STARTS = [
  { scenario:'innocent_1204', bookmark:'1204', rid:'papacy_1204', name:'Innocent III', sex:'m', tier:6, gold:60,
    house:'Conti', kin:[2, 4, 1], deed:'papacy', guide:'Papacy & College', papal:true },
  { scenario:'konrad_cologne_1241', bookmark:'1241', revision:REVISION, rid:'cologne_archbishopric_1241',
    name:'Konrad of Hochstaden', sex:'m', tier:4, gold:45, house:'of Hochstaden', kin:[3, 3, 1],
    deed:'ecclesiastical_government', guide:'Lands and protector' },
  { scenario:'judenta_zurich_1241', bookmark:'1241', revision:REVISION, rid:ABBEY,
    name:'Judenta of Hagenbuch', sex:'f', tier:4, gold:40, house:'of Hagenbuch', kin:[2, 2, 2],
    deed:'ecclesiastical_government', guide:'Lands and protector' }
];

/* Page helpers: the holder's family, the land and public money of the office,
   a stamp that shows nothing was changed or drawn, the clock moved to the last
   days of a season, and one season settled without the days between. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    function all() {
      const s = FB.state;
      return Object.keys(s.chars).map(function (id) { return s.chars[id]; });
    }
    window.OFFICE = {
      // The holder's brothers and sisters, and their children.
      kin:function (hid) {
        const me = FB.state.chars[hid];
        const sibs = all().filter(function (c) { return c.id !== hid && !!me.fatherId && c.fatherId === me.fatherId; });
        const ids = sibs.map(function (c) { return c.id; });
        const young = all().filter(function (c) { return ids.indexOf(c.fatherId) >= 0 || ids.indexOf(c.motherId) >= 0; });
        return { sibs:sibs, young:young };
      },
      // The eldest brother outside church service: the heir every case chooses.
      brother:function (hid) {
        return OFFICE.kin(hid).sibs.filter(function (c) { return c.sex === 'm' && c.role === 'sibling'; })
          .sort(function (a, b) { return a.born - b.born; })[0];
      },
      clerics:function (hid) {
        const k = OFFICE.kin(hid);
        return k.sibs.concat(k.young).filter(function (c) { return FB.professionHasRole(c.role, ['clergy', 'cloister']); });
      },
      lands:function () { return JSON.stringify([FB.state.owner, FB.state.holder]); },
      stamp:function () { return JSON.stringify([FB.state, FB.getRngState(), FB.getUidCounter()]); },
      lateInSeason:function () {
        const s = FB.state, skip = 86 - s.date.day;
        if (skip > 0) {
          const turn = s.turn + skip;
          s.date = FB.dateAtTurn(s, turn);
          s.turn = turn;
        }
        return 91 - s.date.day;
      },
      season:function () {
        const s = FB.state, turn = s.turn + 90;
        s.date = FB.dateAtTurn(s, turn);
        s.turn = turn;
        FB.localInstitutionsSeason(s);
      }
    };
  });
}

STARTS.forEach(function (st) {
  test(st.name + ' opens in office with a family, plays into the next season, dies and goes on as a relative',
    async function ({ page }, info) {
      await startParityGame(page, info, { bookmark:st.bookmark, scenario:st.scenario, declaredOpening:true, revision:st.revision });
      await addHelpers(page);
      const open = await page.evaluate(function (st) {
        const s = FB.state, E = FB.ecclesiasticalGovernment, me = s.chars[s.player.charId], sc = FB.campaignStart(s);
        const kin = OFFICE.kin(me.id), brother = OFFICE.brother(me.id), before = OFFICE.stamp();
        const reads = [FB.startOfficeBound(sc), FB.startOfficeFamilyFault(sc), FB.startOfficeHolder(s, me.id),
          FB.startOfficeFamilyTier(s), FB.heirOutlook(s, brother), FB.game.officeHandoverHeirs(s).length];
        const pure = before === OFFICE.stamp();
        const guide = FB.tutorialStatus(s);
        const now = FB.bookmark(st.bookmark), prior = st.revision ? FB.bookmark(st.bookmark, 'core_starts_v2') : null;
        return {
          holder:[E.incumbent(s, st.rid).id === me.id, me.name, me.sex, FB.realmIdForRulerCharacter(s, me.id)],
          household:[!!(s.realms.player && s.realms.player.alive), s.player.provs.length, s.player.liege, s.player.gold,
            s.player.tier, FB.landPlots(s).length, me.dyn],
          kin:[kin.sibs.length, kin.young.length, OFFICE.clerics(me.id).length],
          home:kin.sibs.concat(kin.young).every(function (c) { return !c.dead && c.homeProvinceId === sc.fixedProvinceId; }) &&
            kin.sibs.every(function (c) { return c.dyn === st.house; }),
          reads:reads, pure:pure,
          deed:FB.instantStatus(s, st.deed).shown,
          pope:[!!s.player.papalOffice, FB.playerPope(s)],
          guide:guide && guide.track.id === 'ruler_play' ? guide.track.note : '',
          // The 1241 starts open only in the revision that adds the church rulers.
          offered:prior ? [s.start.revision, FB.startProvinceAllowed(sc, now, sc.fixedProvinceId),
            FB.startProvinceAllowed(sc, prior, sc.fixedProvinceId), (prior.starts || []).indexOf(st.scenario) < 0] : null,
          review:FBDATA.techImpactReviews.features.church_office_starts.mode
        };
      }, st);
      expect(open.holder).toEqual([true, st.name, st.sex, st.rid]);
      expect(open.household).toEqual([false, 0, st.rid, st.gold, st.tier, 2, st.house]);
      expect(open.kin).toEqual(st.kin);
      expect(open.home).toBe(true);
      expect(open.reads).toEqual([true, '', st.rid, 2, { from:st.tier, tier:2, why:'office_ends' }, 0]);
      expect(open.pure).toBe(true);
      expect(open.deed).toBe(true);
      expect(open.pope).toEqual(st.papal ? [true, true] : [false, false]);
      expect(open.guide).toContain('Your office is not inherited.');
      expect(open.guide).toContain(st.guide);
      expect(open.offered).toEqual(st.revision ? [REVISION, true, false, true] : null);
      expect(open.review).toBe('none');

      // The last days of the season pass through the ordinary daily loop.
      const left = await page.evaluate(function () { return OFFICE.lateInSeason(); });
      expect(await advanceTo(page, 'season', left + 5)).toEqual({ days:left, stop:null });
      expect(await page.evaluate(function (rid) {
        const s = FB.state, c = FB.ecclesiasticalGovernment.incumbent(s, rid);
        return [!!c && c.id === s.player.charId, s.player.provs.length, !!(s.realms.player && s.realms.player.alive), s.date.season];
      }, st.rid)).toEqual([true, 0, false, 1]);

      const ids = await page.evaluate(function (rid) {
        const s = FB.state, me = s.chars[s.player.charId];
        const out = { holder:me.id, brother:OFFICE.brother(me.id).id,
          clerics:OFFICE.clerics(me.id).map(function (c) { return c.id; }), lands:OFFICE.lands(), purse:FB.treasuryAvailable(s, rid) };
        FB.ui.closeModal();
        FB.game.die('A staged death.');
        return out;
      }, st.rid);
      const note = page.locator('[data-office-ends]');
      await expect(note).toContainText('Your office is not inherited.');
      await expect(note).toContainText('keeps its lands');
      const heir = page.locator('[data-heir="' + ids.brother + '"]');
      await expect(heir).toContainText('The church office is not inherited. The family keeps its own rank.');
      await heir.click();

      const after = await page.evaluate(function (input) {
        const s = FB.state, E = FB.ecclesiasticalGovernment, st = input.st, ids = input.ids, rid = st.rid;
        const row = E.row(s, rid), heir = s.chars[s.player.charId], c = E.incumbent(s, rid);
        const out = {
          family:[heir.id === ids.brother, s.player.tier, heir.dyn, !!(s.realms.player && s.realms.player.alive),
            s.player.provs.length, FB.landPlots(s).length],
          lands:OFFICE.lands() === ids.lands, purse:FB.treasuryAvailable(s, rid) === ids.purse,
          office:[!c || c.id !== heir.id, FB.startOfficeHolder(s, heir.id), FB.startOfficeFamilyTier(s)]
        };
        if (st.papal) {
          out.papal = [!!s.papacy.elections[s.papacy.romanObedience], !!s.player.papalOffice, FB.playerPope(s)];
          return out;
        }
        const vacancy = s.religiousHeadVacancies && s.religiousHeadVacancies[row.officeId];
        out.vacancy = [s.religiousHeads[row.officeId], !!vacancy && vacancy.formerHolder === ids.holder];
        // A relative in church service at the see can be chosen, among others.
        const candidates = FB.localOfficeCandidates(s, row.institutionId);
        out.candidates = [ids.clerics.every(function (id) { return candidates.indexOf(id) >= 0; }),
          candidates.length > ids.clerics.length, candidates.indexOf(heir.id) < 0];
        OFFICE.season();
        E.tick(s, rid);
        const next = E.incumbent(s, rid);
        out.next = !!next && [candidates.indexOf(next.id) >= 0, next.id !== heir.id, next.id !== ids.holder, next.sex];
        out.kept = OFFICE.lands() === ids.lands;
        return out;
      }, { st:st, ids:ids });
      expect(after.family).toEqual([true, 2, st.house, false, 0, 2]);
      expect(after.lands).toBe(true);
      expect(after.purse).toBe(true);
      expect(after.office).toEqual([true, null, null]);
      if (st.papal) {
        expect(after.papal).toEqual([true, false, false]);
      } else {
        expect(after.vacancy).toEqual([null, true]);
        expect(after.candidates).toEqual([true, true, true]);
        expect(after.next).toEqual([true, true, true, st.sex]);
        expect(after.kept).toBe(true);
      }
    });
});

test('the abbess of Zürich uses every church power, resigns and hands the house to her brother',
  async function ({ page }, info) {
    await startParityGame(page, info, { bookmark:'1241', scenario:'judenta_zurich_1241', declaredOpening:true, revision:REVISION });
    await addHelpers(page);
    const start = await page.evaluate(function (rid) {
      const me = FB.state.chars[FB.state.player.charId];
      // A save made at the opening keeps her in office with her family behind her.
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.game.setPaused(true);
      const s = FB.state, E = FB.ecclesiasticalGovernment;
      s.realms[rid].treasury.gold = 300;
      const out = { restored:[E.incumbent(s, rid).id === me.id, FB.startOfficeFamilyTier(s), FB.startOfficeHolder(s, me.id)],
        deed:FB.instantStatus(s, 'ecclesiastical_government').shown, holder:me.id, brother:OFFICE.brother(me.id).id,
        household:s.player.gold, lands:OFFICE.lands() };
      FB.ui.showEcclesiasticalGovernment(rid);
      return out;
    }, ABBEY);
    expect(start.restored).toEqual([true, 2, ABBEY]);
    expect(start.deed).toBe(true);
    const resign = page.locator('[data-ecclesiastical-review]').filter({ hasText:'Review resignation' });
    await expect(resign).toBeEnabled();

    // Lands and protector.
    await page.locator('#ecclesiastical-lands').click();
    await expect(page.locator('[data-church-lands]')).toBeVisible();
    expect(await page.locator('[data-church-lands-review]').count()).toBeGreaterThan(0);
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();

    // A holy peace, paid from the public treasury alone.
    await page.locator('#ecclesiastical-peace').click();
    const peace = page.locator('[data-church-peace]');
    await expect(peace).toBeVisible();
    await page.locator('[data-deed="peace_proclaim"]').click();
    await expect(page.locator('#gm-body')).toContainText('Exact decision terms');
    await page.locator('#church-peace-confirm').click();
    await page.locator('#church-peace-continue').click();
    await expect(peace).toContainText('In force until');
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();

    // Trouble at home: the town and the local families.
    await page.locator('#ecclesiastical-factions').click();
    const factions = page.locator('[data-church-factions]');
    await expect(factions).toContainText('The townspeople');
    await expect(factions).toContainText('The local families');
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();
    expect(await page.evaluate(function () { return FB.state.player.gold; })).toBe(start.household);

    // She resigns and lets her brother take over the house at once.
    await resign.click();
    await expect(page.locator('#gm-body')).toContainText('Exact decision terms');
    await page.locator('#ecclesiastical-confirm').click();
    await expect(page.locator('#gm-body')).toContainText('A relative can take over the house now');
    await expect(page.locator('#office-handover-stay')).toBeVisible();
    await page.locator('[data-office-heir="' + start.brother + '"]').click();
    const handed = await page.evaluate(function (input) {
      const s = FB.state, E = FB.ecclesiasticalGovernment, row = E.row(s, input.rid), old = s.chars[input.holder];
      const vacancy = s.religiousHeadVacancies && s.religiousHeadVacancies[row.officeId];
      return { family:[s.player.charId === input.brother, s.player.tier, !!(s.realms.player && s.realms.player.alive), s.player.provs.length],
        former:[!!old.retired, !old.dead, E.incumbent(s, input.rid), !!vacancy && vacancy.formerHolder === input.holder],
        lands:OFFICE.lands() === input.lands, peace:!!(s.churchPeace && s.churchPeace[input.rid] && s.churchPeace[input.rid].peace),
        handover:FB.game.officeHandoverHeirs(s).length };
    }, { rid:ABBEY, holder:start.holder, brother:start.brother, lands:start.lands });
    expect(handed).toEqual({ family:[true, 2, false, 0], former:[true, true, null, true], lands:true, peace:true, handover:0 });
  });

test('a JSON mod’s prioress opens with the family it declares and goes on as her brother, and a wrong family is refused untouched',
  async function ({ page }, info) {
    await openGame(page, info);
    const checks = await page.evaluate(function (text) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      function faults(change) {
        const mod = JSON.parse(text);
        change(mod.startScenarios[1].officeFamily, mod);
        return FB.mods.validate(mod).join(' | ');
      }
      const refused = [
        function (f, mod) { mod.startScenarios[0].officeFamily = f; },
        function (f) { f.tier = 4; },
        function (f) { f.relatives = []; },
        function (f) { f.relatives[0].children[0].age = 30; },
        function (f) { f.relatives[1].married = true; },
        function (f) { f.relatives[1].role = 'priest'; },
        function (f) { f.relatives[1].role = 'farmer'; },
        function (f) { f.lands = 2; }
      ].map(faults);
      return { good:faults(function () {}), refused:refused,
        same:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, fs.readFileSync(MOD, 'utf8'));
    expect(checks.good).toBe('');
    expect(checks.refused).toHaveLength(8);
    checks.refused.forEach(function (fault) { expect(fault).toContain('officeFamily'); });
    expect(checks.same).toBe(true);

    await applyModViaScreen(page, MOD);
    await startPreparedParityGame(page, { bookmark:'fen_priory_world', code:'FEN-fen_priory_world-fen_prioress-fen_priory-f-Hiltrud' });
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, E = FB.ecclesiasticalGovernment, rid = 'fen_priory_realm', me = s.chars[s.player.charId];
      const kin = OFFICE.kin(me.id), farmer = FBDATA.startScenarios.filter(function (sc) { return sc.id === 'fen_farmer'; })[0];
      const out = { holder:[E.incumbent(s, rid).id === me.id, me.name, me.sex, me.dyn, s.player.tier, s.player.liege, s.player.provs.length],
        kin:[kin.sibs.length, kin.young.length, OFFICE.clerics(me.id).length], family:FB.startOfficeFamilyTier(s),
        farmer:FB.startOfficeBound(farmer),
        ids:{ holder:me.id, brother:OFFICE.brother(me.id).id, sister:OFFICE.clerics(me.id)[0].id, lands:OFFICE.lands() } };
      FB.ui.closeModal();
      FB.game.die('A staged death.');
      return out;
    });
    expect(r.holder).toEqual([true, 'Hiltrud', 'f', 'of Fen', 4, 'fen_priory_realm', 0]);
    expect(r.kin).toEqual([2, 2, 1]);
    expect(r.family).toBe(1);
    expect(r.farmer).toBe(false);
    await expect(page.locator('[data-office-ends]')).toContainText('Fen Priory passes by its own rules');
    await page.locator('[data-heir="' + r.ids.brother + '"]').click();
    const after = await page.evaluate(function (ids) {
      const s = FB.state, E = FB.ecclesiasticalGovernment, rid = 'fen_priory_realm', row = E.row(s, rid);
      const candidates = FB.localOfficeCandidates(s, row.institutionId);
      const out = { family:[s.player.charId === ids.brother, s.player.tier, s.chars[s.player.charId].dyn],
        vacancy:[s.religiousHeads[row.officeId], s.religiousHeadVacancies[row.officeId].formerHolder === ids.holder],
        candidates:[candidates.indexOf(ids.sister) >= 0, candidates.length > 1] };
      OFFICE.season();
      E.tick(s, rid);
      const next = E.incumbent(s, rid);
      out.next = !!next && [candidates.indexOf(next.id) >= 0, next.id !== s.player.charId, next.sex];
      out.lands = OFFICE.lands() === ids.lands;
      return out;
    }, r.ids);
    expect(after).toEqual({ family:[true, 1, 'of Fen'], vacancy:[null, true], candidates:[true, true],
      next:[true, true, 'f'], lands:true });
  });
