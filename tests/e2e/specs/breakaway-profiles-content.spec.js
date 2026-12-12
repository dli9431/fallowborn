'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/breakaway_profiles.js',
  'data/events_noble.js',
  'js/justice.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { unlockStartTier } = require('../support/game/start');

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const SEEDS = { '867':'BREAKAWAY-867-farmer-london-f-Ada', '1066':'BREAKAWAY-1066-farmer-london-f-Ada' };

/* The government forms shared by every start, with the mode each row takes
   for a subject no override names. territorial is the feudal form and has no
   row. */
const FORM_MODES = {
  administrative_monarchy:'usurpation',
  lineage_kingship:'independence_war',
  assembly_polity:'tributary_secession',
  aristocratic_monarchy:'usurpation',
  elective_monarchy:'usurpation',
  roman_civic:'usurpation',
  regnum:'independence_war',
  federate_polity:'independence_war',
  mobile_confederation:'independence_war',
  hosted_following:'independence_war',
  expedition_command:'independence_war',
  city_republic:'independence_war',
  ecclesiastical_principality:'tributary_secession'
};

async function startSeeded(page, code) {
  await unlockStartTier(page, 3);
  const fullStartButton = page.locator('#btn-choose-beginning');
  if (await fullStartButton.isVisible()) await fullStartButton.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seedInput = page.locator('#ng-seed');
  await seedInput.fill(code);
  await expect(seedInput).toHaveValue(code);
  await seedInput.press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await expect(page.getByRole('button', { name:'Begin', exact:true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await expect.poll(function () {
    return page.evaluate(function (wanted) {
      return !!(FB.state && FB.state.seed === wanted && FB.state.player && FB.state.chars[FB.state.player.charId]);
    }, code);
  }).toBe(true);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.ui && FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
  });
}

/* AI realms sworn directly to an AI sovereign that is at peace with them, in
   id order. Runs in the page. */
function swornRealms() {
  const s = FB.state;
  FB.ensureWars(s);
  return Object.keys(s.realms).sort().filter(function (id) {
    const r = s.realms[id];
    if (id === 'player' || !r.alive || !r.liege || r.liege === 'player') return false;
    const top = FB.topRealm(s, id);
    return top === r.liege && top !== 'player' && !FB.isRealmAtWar(s, top) && !FB.isRealmAtWar(s, id) &&
      !FB.truceExpiry(s, id, top) && FB.realmTerritory(s, id).length > 0 &&
      !(FB.intrigueRealmRulerCaptive && FB.intrigueRealmRulerCaptive(s, id));
  });
}

async function installPageHelpers(page) {
  await page.evaluate(function (text) {
    window.__breakawaySworn = new Function('return (' + text + ');')();
  }, swornRealms.toString());
}

/* The table without the by-government rows. */
function withoutFormRows() {
  const text = fs.readFileSync(path.join(gameRoot, 'data/breakaway_profiles.js'), 'utf8').replace(/\r\n/g, '\n');
  const begin = '  /* ----- Breakaway profiles by government form ----- */\n';
  const end = '  /* ----- end breakaway profiles by government form ----- */\n';
  expect(text.split(begin).length, 'one by-government block').toBe(2);
  expect(text.split(end).length, 'one by-government block end').toBe(2);
  return text.slice(0, text.indexOf(begin)) + text.slice(text.indexOf(end));
}

/* Two yearly passes with many breakaways, then one direct rising. */
function playBreakaways() {
  const s = FB.state;
  const opening = window.__breakawaySworn();
  const otherRows = opening.filter(function (id) { return FB.breakawayProfileFor(s, id).rowId !== 'default'; });
  FBDATA.balance.breakawayChance = 0.5;
  const before = Object.keys(s.realms).filter(function (id) { return s.realms[id].alive && s.realms[id].liege; });
  FB.worldTick(s);
  FB.worldTick(s);
  const left = before.filter(function (id) { return s.realms[id].alive && !s.realms[id].liege; }).length;
  const rid = window.__breakawaySworn()[0];
  const rose = !!rid && FB.vassalRises(s, rid, null);
  return { state:JSON.stringify(FB.state), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
    opening:opening.length, otherRows:otherRows, left:left, rose:rose,
    rows:Object.keys(FBDATA.breakawayProfiles).length,
    faults:FB.breakawayProfileFaults(FBDATA.breakawayProfiles, FBDATA) };
}

async function seededBreakaways(page, testInfo, code, stripped) {
  if (stripped) {
    const body = withoutFormRows();
    await page.route('**/data/breakaway_profiles.js', function (route) {
      return route.fulfill({ contentType:'application/javascript', body:body });
    });
  }
  await openGame(page, testInfo);
  await startSeeded(page, code);
  await installPageHelpers(page);
  const run = await page.evaluate(playBreakaways);
  run.sha256 = crypto.createHash('sha256').update(run.state).digest('hex');
  delete run.state;
  await testInfo.attach((stripped ? 'default-only' : 'with-form-rows') + '-breakaways', {
    body:JSON.stringify(run, null, 2), contentType:'application/json'
  });
  return run;
}

const defaultOnlyRuns = {};
Object.keys(SEEDS).forEach(function (bookmark) {
  test.describe.serial(bookmark + ' seeded breakaways with and without the form rows', function () {
    test(bookmark + ' breakaways with only the default row', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      const run = await seededBreakaways(page, testInfo, SEEDS[bookmark], true);
      expect(run.rows).toBe(1);
      expect(run.left, 'sworn realms left in the yearly passes').toBeGreaterThan(0);
      expect(run.rose, 'the direct rising started').toBe(true);
      defaultOnlyRuns[bookmark] = run;
    });
    test(bookmark + ' breakaways with the form rows have the identical state hash',
      async function ({ page }, testInfo) {
        test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
        const earlier = defaultOnlyRuns[bookmark];
        expect(earlier, 'the default-only run came first').toBeTruthy();
        const run = await seededBreakaways(page, testInfo, SEEDS[bookmark], false);
        expect(run.faults, 'every id in the table exists at this date').toEqual([]);
        expect(run.rows).toBe(1 + Object.keys(FORM_MODES).length);
        expect(run.opening).toBeGreaterThan(0);
        expect(run.otherRows, 'every sworn subject at the opening is feudal').toEqual([]);
        expect({ sha256:run.sha256, rng:run.rng, uid:run.uid })
          .toEqual({ sha256:earlier.sha256, rng:earlier.rng, uid:earlier.uid });
      });
  });
});

test('every government form resolves its own profile unless it is feudal',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startSeeded(page, SEEDS['867']);
    await installPageHelpers(page);

    const result = await page.evaluate(function (ids) {
      const s = FB.state, rid = window.__breakawaySworn()[0];
      const ruler = FB.materializeRealmRuler(s, rid);
      const era = s.start.era;
      s.authority = s.authority ||
        { nextId:1, appointments:[], recognitions:[], contracts:[], rights:[], receipts:[], governments:{} };
      function resolve(formId) {
        s.authority.governments[rid] = { formId:formId, sinceTurn:s.turn };
        const form = FB.governments.forRealm(s, rid);
        const row = FB.breakawayProfileFor(s, rid);
        return { form:form && form.id, rowId:row.rowId, mode:row.mode, plain:row.plain,
          events:row.events, tribute:row.tribute, conditions:Object.keys(row.conditions).sort() };
      }
      function feudal(formId) {
        const systems = FBDATA.governmentForms[formId].systems;
        return !!systems && (systems.enable || []).indexOf('feudal_service') >= 0;
      }
      // Identities no override names.
      ruler.culture = 'greek';
      s.realms[rid].religion = 'orthodox';
      const forms = {};
      ids.concat(['territorial']).forEach(function (id) {
        forms[id] = Object.assign({ feudal:feudal(id) }, resolve(id));
      });

      const overrides = {};
      s.realms[rid].religion = 'sunni';
      overrides.governor = resolve('administrative_monarchy');
      s.realms[rid].religion = 'orthodox';
      ['frankish', 'gothic'].forEach(function (culture) {
        ruler.culture = culture;
        overrides[culture] = resolve('regnum');
      });
      ruler.culture = 'greek';
      s.start.era = 'high_medieval';
      overrides.commune = resolve('city_republic');
      s.start.era = era;
      return { era:era, forms:forms, overrides:overrides,
        standIn:!!FB.eventById('subject_renounces') };
    }, Object.keys(FORM_MODES));

    expect(result.era).toBe('early_medieval');
    expect(result.forms.territorial).toMatchObject(
      { feudal:true, form:'territorial', rowId:'default', mode:'independence_war', plain:true });
    Object.keys(FORM_MODES).forEach(function (id) {
      expect(result.forms[id], id).toMatchObject(
        { feudal:false, form:id, rowId:id, mode:FORM_MODES[id], plain:false, events:['subject_renounces'] });
    });
    expect(result.standIn, 'the stand-in event exists').toBe(true);
    expect(result.overrides.governor).toMatchObject(
      { rowId:'administrative_monarchy', mode:'tributary_secession', tribute:{ perCounty:3, years:20 } });
    expect(result.overrides.frankish).toMatchObject({ rowId:'regnum', mode:'usurpation' });
    expect(result.overrides.gothic).toMatchObject({ rowId:'regnum', mode:'usurpation' });
    expect(result.forms.city_republic.conditions).toEqual(['liegeWeakness']);
    expect(result.overrides.commune).toMatchObject(
      { rowId:'city_republic', mode:'independence_war', conditions:['capitalDistance', 'liegeWeakness'] });
  });

test('subjects of three government forms break away in their profile mode',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startSeeded(page, SEEDS['867']);
    await installPageHelpers(page);

    const result = await page.evaluate(function () {
      const s = FB.state, used = [];
      const ordinaryChance = FBDATA.balance.breakawayChance;
      function spare(top) {
        return Object.keys(s.owner).sort().filter(function (pid) {
          return s.owner[pid] === top && (s.holder[pid] || top) === top && pid !== s.realms[top].capital &&
            pid !== s.player.provinceId;
        });
      }
      /* A test subject: an opening vassal given the form and two more
         directly held counties, under a sovereign not yet used. */
      function stage(formId) {
        const rid = window.__breakawaySworn().filter(function (id) {
          const top = FB.topRealm(s, id);
          return used.indexOf(top) < 0 && spare(top).length >= 2 && FB.realmStrength(s, top) >= 8;
        })[0];
        const top = FB.topRealm(s, rid);
        used.push(top);
        spare(top).slice(0, 2).forEach(function (pid) { s.holder[pid] = rid; });
        FB.invalidateRealmCache();
        if (s.realms[rid].treasury) s.realms[rid].treasury.gold = 100000;
        const set = FB.authoritySetGovernment(s, rid, formId);
        return { rid:rid, top:top, set:set, form:FB.governments.forRealm(s, rid).id,
          counties:FB.realmTerritory(s, rid).length };
      }
      /* One yearly pass in which the profile's subject is sure to leave. */
      function breakAway() {
        FBDATA.balance.breakawayChance = 1;
        const left = FB.breakawayYear(s);
        FBDATA.balance.breakawayChance = ordinaryChance;
        return left;
      }
      const out = {};

      // A kinsman of the overking: the row doubles the ordinary chance, and
      // the subject leaves by war.
      const kin = stage('lineage_kingship');
      const rebel = FB.materializeRealmRuler(s, kin.rid);
      const lord = FB.materializeRealmRuler(s, kin.top);
      rebel.dyn = 'Outlander';
      lord.dyn = 'Overking';
      const stranger = FB.breakawayChanceFor(s, kin.rid);
      rebel.dyn = 'Overking';
      out.lineage = { set:kin.set, form:kin.form, mode:FB.breakawayProfileFor(s, kin.rid).mode,
        stranger:stranger, kinsman:FB.breakawayChanceFor(s, kin.rid),
        yearly:FB.vassalBreakawayChance(s, kin.rid), rose:FB.vassalRises(s, kin.rid, rebel.id) };
      const independence = FB.ordinaryWarBetween(s, kin.rid, kin.top);
      out.lineage.free = s.realms[kin.rid].liege === null;
      out.lineage.cause = !!independence && independence.casus.type;

      const governor = stage('administrative_monarchy');
      s.realms[governor.rid].religion = 'sunni';
      out.governor = { set:governor.set, form:governor.form,
        mode:FB.breakawayProfileFor(s, governor.rid).mode, left:breakAway() };
      const contracts = s.authority.contracts.filter(function (row) {
        return row.patronRealmId === governor.rid && row.federateRealmId === governor.top;
      });
      out.governor.free = s.realms[governor.rid].liege === null;
      out.governor.war = !!FB.ordinaryWarBetween(s, governor.rid, governor.top);
      out.governor.tribute = contracts.map(function (row) {
        return { status:row.status, pay:row.payPerSeason, days:row.endTurn - s.turn };
      });
      out.governor.counties = governor.counties;

      const antiKing = stage('elective_monarchy');
      out.antiKing = { set:antiKing.set, form:antiKing.form,
        mode:FB.breakawayProfileFor(s, antiKing.rid).mode, left:breakAway() };
      const war = FB.ordinaryWarBetween(s, antiKing.rid, antiKing.top);
      out.antiKing.war = !!war && war.attacker === antiKing.rid && war.defender === antiKing.top;
      out.antiKing.claim = !!war && !!war.casus.usurpation && war.casus.usurpation.claimant === antiKing.rid;

      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.restored = {
        lineage:!!FB.ordinaryWarBetween(FB.state, kin.rid, kin.top),
        governor:FB.state.realms[governor.rid].liege,
        claim:!!FB.ordinaryWarBetween(FB.state, antiKing.rid, antiKing.top)
      };
      return out;
    });

    expect(result.lineage).toMatchObject({ set:true, form:'lineage_kingship', mode:'independence_war',
      rose:true, free:true, cause:'independence' });
    expect(result.lineage.stranger).toBeGreaterThan(0);
    expect(result.lineage.kinsman).toBeCloseTo(result.lineage.stranger * 2, 12);
    expect(result.lineage.yearly, 'the yearly war takes this profile').toBe(result.lineage.kinsman);
    expect(result.governor).toMatchObject({ set:true, form:'administrative_monarchy',
      mode:'tributary_secession', left:1, free:true, war:false });
    expect(result.governor.tribute).toEqual(
      [{ status:'active', pay:3 * result.governor.counties, days:7200 }]);
    expect(result.antiKing).toEqual({ set:true, form:'elective_monarchy', mode:'usurpation', left:1,
      war:true, claim:true });
    expect(result.restored).toEqual({ lineage:true, governor:null, claim:true });
  });
