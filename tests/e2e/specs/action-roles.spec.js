'use strict';
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { startHistoricalGame } = require('../support/game/historical-start');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { beginRuler1096 } = require('../support/game/rulers-1096');
const { openGameWithMods } = require('../support/game/stored-mod');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, ['index.html', 'js/action_conditions.js', 'data/action_roles.js',
  'data/actions.js', 'js/actions.js', 'js/events.js', 'js/mods.js', 'js/schema.js', 'js/station.js',
  'js/model.js', 'js/world.js', 'js/systems.js', 'js/economy.js', 'js/abbeys.js', 'js/papacy.js',
  'js/armies.js', 'js/holywar.js', 'js/progression.js', 'js/rise_followers.js', 'js/starts.js',
  'js/mobile_confederations.js', 'js/bookmark_sources.js', 'data/eras.js', 'data/bookmarks.js',
  'data/starts.js', 'data/starts_451.js', 'data/starts_1241.js', 'data/starts_alexander_1241.js',
  'data/starts_western_rulers_1096.js', 'data/bookmark_451.js', 'data/bookmark_1096.js',
  'data/bookmark_1241.js', 'data/economy.js', 'data/government_ladders.js',
  'data/mobile_confederations.js', 'data/systems.js', 'data/intrigue.js',
  'data/political_institutions.js']);

/* Action roles describe the player's place in society as overlapping data
   records, read through the shared action condition vocabulary. Nothing
   reads them yet; reading never changes the campaign. */

test.describe.configure({ mode:'parallel' });

const SHIPPED_ROLES = ['underage', 'bound', 'free_commoner', 'local_notable', 'unlanded_gentry',
  'landed_ruler', 'church_office', 'secular_clergy', 'cloistered', 'following_leader', 'court_figure',
  'landless_rank_holder'];
const BATU = 'CAMP-1241-batu_1241-volodymyr-m-Batu-standard-0-mongol_1241.tengri';
const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };
const SERF_867 = { bookmark:'867', scenario:'serf', code:'PARITY-867-serf-london-m-Parity' };
// Content ids this spec adds through its imported mods.
const MOD_IDS = ['river_elder', 'keep_river_counsel', 'hold_village_moot'];

function fixture(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/' + name + '.json'), 'utf8');
}

/* The player's roles, read twice, with the headed-following answers. The
   whole state, RNG, id counter and role table must stay unchanged. */
function roleFacts() {
  const s = FB.state, C = FB.actionConditions;
  FB.actionRoles.invalidate();
  const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState());
  const uid = FB.getUidCounter(), table = JSON.stringify(FBDATA.actionRoles);
  const roles = FB.actionRoles(s);
  const again = FB.actionRoles(s);
  const heads = ['any', 'commanded', 'coalition', 'none'].filter(function (kind) {
    return C.met(s, { headsFollowing:kind });
  });
  return {
    roles:roles,
    cached:JSON.stringify(again) === JSON.stringify(roles),
    heads:heads,
    pure:before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) &&
      uid === FB.getUidCounter() && table === JSON.stringify(FBDATA.actionRoles)
  };
}

async function beginFromCard(page, info, date, id) {
  await useReleasedStartRules(page);
  await openGame(page, info);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#bookmarklist [data-bookmark="' + date + '"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
  await page.locator('#scenariolist [data-scenario="' + id + '"]').click();
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await page.evaluate(function () { FB.game.setPaused(true); });
}

test('the shipped role table validates and the routine blocks keep every record',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function () {
      return {
        roles:FBDATA.actionRoles.map(function (row) { return row.id; }),
        faults:FB.actionConditions.roleFaults(FBDATA.actionRoles),
        actions:FB.validateActionData(),
        defaults:FBDATA.focusDefaults,
        focusIds:FBDATA.focuses.map(function (row) { return row.id; }),
        focusRoutines:Object.keys(FBDATA.focusRoutines).sort(),
        deedRoutines:Object.keys(FBDATA.deedRoutines).sort(),
        noRoleOutsideCampaign:FB.actionRoles(null)
      };
    });
    expect(result.roles).toEqual(SHIPPED_ROLES);
    expect(result.faults).toEqual([]);
    expect(result.actions).toEqual([]);
    // Ordered focus defaults are data records now (focus-common-data.spec.js
    // pins the shipped order); each names a shipped focus and a unique id.
    const defaultIds = result.defaults.map(function (row) { return row.id; });
    expect(new Set(defaultIds).size).toBe(defaultIds.length);
    result.defaults.forEach(function (row) { expect(result.focusIds, row.id).toContain(row.focus); });
    // Later focus and deed cards add routines; every record kept here remains.
    expect(result.focusRoutines).toEqual(expect.arrayContaining(['administer_temporalities', 'copy_books',
      'courtly_graces', 'craft_work', 'drill', 'govern', 'keep_house', 'keep_records', 'lead_followers',
      'manage_manor', 'market', 'militia', 'patronize', 'play', 'practice_physic', 'pray', 'rest',
      'scholarly_work', 'serve_church', 'serve_lord', 'shepherd_diocese', 'stand_guard', 'study', 'train_arms',
      'work_land']));
    expect(result.deedRoutines).toEqual(expect.arrayContaining(['convene_synod', 'feast_followers',
      'gift_followers', 'give_alms', 'host_followers_kin', 'mediate', 'squeeze_taxes', 'swear_friend']));
    expect(result.noRoleOutsideCampaign).toEqual([]);
  });

test('tenure selectors match their shared fields exactly as the former tenure matcher did',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function () {
      /* A frozen copy of the former tenure field checks, in their order. */
      function former(state, context, sel) {
        const failed = [];
        function year() {
          if (Number.isInteger(context.year)) return context.year;
          const id = context.bookmarkId || context.bookmark;
          const b = id ? FB.bookmark(id) : null;
          return b && b.date ? b.date.year : null;
        }
        function descends(list, id, isA) {
          return !!id && list.some(function (a) { return a === id || isA(id, a, state); });
        }
        if (sel.yearMin !== undefined || sel.yearMax !== undefined) {
          const y = year();
          if (sel.yearMin !== undefined && !(y !== null && y >= sel.yearMin)) failed.push('yearMin');
          if (sel.yearMax !== undefined && !(y !== null && y <= sel.yearMax)) failed.push('yearMax');
        }
        if (sel.cultureAncestorsAny && !descends(sel.cultureAncestorsAny, context.culture, FB.cultureIsA))
          failed.push('cultureAncestorsAny');
        if (sel.faithLawsAny && sel.faithLawsAny.indexOf(
          FB.faithValue(state, context.faith, 'legalTradition').value) < 0) failed.push('faithLawsAny');
        if (sel.bookmarksAny && sel.bookmarksAny.indexOf(context.bookmarkId || context.bookmark) < 0)
          failed.push('bookmarksAny');
        if (sel.culturesAny && sel.culturesAny.indexOf(context.culture) < 0) failed.push('culturesAny');
        return failed;
      }
      function shared(state, context, sel) {
        return FB.actionConditions.contextFailures(state, context, sel,
          ['yearMin', 'yearMax', 'cultureAncestorsAny', 'faithLawsAny', 'bookmarksAny', 'culturesAny']);
      }
      function run(fn) {
        try { return JSON.stringify(fn()); } catch (error) { return 'error: ' + error.message; }
      }
      const selectors = [];
      Object.keys(FBDATA.tenureArchetypes).forEach(function (id) {
        const sel = FBDATA.tenureArchetypes[id].selector || {};
        selectors.push(sel);
        (sel.anyOf || []).forEach(function (part) { selectors.push(part); });
      });
      function pick(field, limit) {
        const out = [];
        selectors.forEach(function (sel) {
          (sel[field] || []).forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
        });
        return out.slice(0, limit);
      }
      const cultures = pick('culturesAny', 6).concat(pick('cultureAncestorsAny', 6), ['english']);
      const traditions = {};
      const faiths = ['catholic', 'sunni'];
      Object.keys(FBDATA.religions).forEach(function (id) {
        const law = FB.faithValue(null, id, 'legalTradition').value;
        if (law && !traditions[law]) { traditions[law] = 1; faiths.push(id); }
      });
      const bookmarks = [undefined, '451', '867', '1066', '1241'];
      const years = [undefined, 476, 900, 1066, 1300];
      let checked = 0, differences = [], failing = 0, passing = 0;
      const before = JSON.stringify([FBDATA.tenureArchetypes, FB.getRngState(), FB.getUidCounter()]);
      bookmarks.forEach(function (bookmarkId) {
        years.forEach(function (year) {
          cultures.forEach(function (culture) {
            faiths.slice(0, 10).forEach(function (faith) {
              const context = { bookmarkId:bookmarkId, year:year, culture:culture, faith:faith };
              selectors.forEach(function (sel) {
                const a = run(function () { return former(null, context, sel); });
                const b = run(function () { return shared(null, context, sel); });
                checked++;
                if (a !== b && differences.length < 5) differences.push([context, sel, a, b]);
                if (a === '[]') passing++; else failing++;
              });
            });
          });
        });
      });
      return { checked:checked, differences:differences, passing:passing, failing:failing,
        selectors:selectors.length,
        pure:before === JSON.stringify([FBDATA.tenureArchetypes, FB.getRngState(), FB.getUidCounter()]) };
    });
    expect(result.differences).toEqual([]);
    expect(result.selectors).toBeGreaterThan(1);
    expect(result.checked).toBeGreaterThan(1000);
    expect(result.passing).toBeGreaterThan(0);
    expect(result.failing).toBeGreaterThan(0);
    expect(result.pure).toBe(true);
  });

test('Batu holds a commanded following and his rank without land', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'1241', code:BATU });
  await page.evaluate(function () { FB.game.setPaused(true); });
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['free_commoner', 'following_leader', 'landless_rank_holder'],
    cached:true, heads:['any', 'commanded'], pure:true });
});

test('Koten leads his following in his own right', async function ({ page }, info) {
  await beginFromCard(page, info, '1241', 'koten_1241');
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['free_commoner', 'following_leader', 'landless_rank_holder'],
    cached:true, heads:['any', 'coalition'], pure:true });
});

test('Aetius is a court figure holding an office without land', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'451', scenario:'aetius_451', declaredOpening:true });
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['free_commoner', 'court_figure', 'landless_rank_holder'],
    cached:true, heads:['none'], pure:true });
});

test('Alexander is landless gentry at court; his heir keeps only the gentry role', async function ({ page }, info) {
  await beginFromCard(page, info, '1241', 'alexander_1241');
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['unlanded_gentry', 'court_figure', 'landless_rank_holder'],
    cached:true, heads:['none'], pure:true });
  await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    const child = FB.makeCharacter(s, { name:'Later household member', sex:'m', born:s.date.year - 16,
      culture:me.culture, religion:me.religion, station:1 });
    child.fatherId = me.id;
    (me.childrenIds = me.childrenIds || []).push(child.id);
    FB.ui.closeModal();
    FB.game.die('A bounded succession fixture.');
    FB.game.succeedTo(child.id);
  });
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['unlanded_gentry'], cached:true, heads:['none'], pure:true });
});

test('an 867 serf is bound', async function ({ page }, info) {
  await startParityGame(page, info, SERF_867);
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['bound'], cached:true, heads:['none'], pure:true });
});

test('Raymond of Toulouse holds land as a count', async function ({ page }, info) {
  await beginRuler1096(page, info, 'raymond_1096');
  const facts = await page.evaluate(function () {
    return { count:FB.station.isCount(FB.state.player, FB.state) };
  });
  expect(facts).toEqual({ count:true });
  expect(await page.evaluate(roleFacts)).toEqual({
    roles:['landed_ruler'], cached:true, heads:['none'], pure:true });
});

test('a 1066 freeholder, a child, a master craftsman and a monk bishop hold their roles',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_1066);
    expect(await page.evaluate(roleFacts)).toEqual({
      roles:['free_commoner'], cached:true, heads:['none'], pure:true });
    // Only character circumstances are staged; the roles come from the real reads.
    const staged = await page.evaluate(function (input) {
      const s = FB.state, p = s.player, c = s.chars[p.charId];
      function stage(config) {
        p.profession = config.profession || 'farmer';
        c.born = s.date.year - (config.age || 30);
        c.career = { profession:p.profession, rank:config.rank || 'master', chosen:true,
          experience:12, startedYear:s.date.year - 12, guildRank:'none', guildStanding:0 };
        if (config.bishop) {
          c.religion = 'catholic';
          c.bishopric = { seeProvinceId:p.provinceId, appointedTurn:s.turn, previousTier:1,
            appointerKind:'legacy', appointerId:null, investiturePolicy:'canonical' };
        }
        return input.read();
      }
      input.read = new Function('return (' + input.facts + ')();');
      return {
        child:stage({ age:10 }),
        craftsman:stage({ profession:'craftsman' }),
        apprentice:stage({ profession:'craftsman', rank:'apprentice' }),
        bishop:stage({ profession:'monk', bishop:true })
      };
    }, { facts:roleFacts.toString() });
    expect(staged).toEqual({
      child:{ roles:['underage', 'free_commoner'], cached:true, heads:['none'], pure:true },
      craftsman:{ roles:['free_commoner', 'local_notable'], cached:true, heads:['none'], pure:true },
      apprentice:{ roles:['free_commoner'], cached:true, heads:['none'], pure:true },
      bishop:{ roles:['free_commoner', 'church_office', 'cloistered'], cached:true, heads:['none'], pure:true }
    });
  });

test('every condition field reads the player purely, and context fields read the player’s date',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_1066);
    const result = await page.evaluate(function () {
      const s = FB.state, C = FB.actionConditions, ctx = C.playerContext(s);
      const law = FB.faithValue(s, ctx.faith, 'legalTradition').value;
      const standing = FB.standingProgression(s);
      const samples = {
        stationsAll:['isFree', 'isFreeholder'], stationsNone:['isLanded', 'isSerf'],
        careerRolesNone:['clergy'], qualifiedCareers:['farmer'], qualifiedRoles:['labor'],
        qualifiedRolesNone:['arms'], householdServiceActive:false, holdsBishopric:false,
        abbeyHead:false, churchOfficeOnly:false, papalOffice:false, underExcommunication:false,
        sovereign:false, vassalsMin:1, activePlot:false, militaryCommand:false, holyWarHost:false,
        liegeHost:false, headsFollowing:'none', landlessRankMin:0, landlessRankMax:0,
        standingProgression:standing, afield:false, bookmarksAny:['1066'], erasAny:['high_medieval'],
        yearMin:1066, yearMax:1066, culturesAny:[ctx.culture], cultureAncestorsAny:[ctx.culture],
        faithsAny:[ctx.faith], faithAncestorsAny:[ctx.faith], faithLawsAny:[law],
        governmentFormsAny:[ctx.governmentForm], systemsAll:['abbeys'], rolesAny:['free_commoner'],
        rolesNone:['bound'], anyOf:[{ bookmarksAny:['867'] }, { yearMin:1000 }]
      };
      const me = s.chars[s.player.charId];
      /* Fields the faith, realm, war and life deed cards added later. A
         measured field samples a bound the farmer passes or a value read here;
         each flag samples the answer it gives, and the opposite must fail. */
      Object.assign(samples, { goldMin:1, prestigeMin:0, liegeStandingMin:-100,
        primaryCareerRoles:['labor'], faithSystemsAll:['abbeys'], roleStanding:{ role:'lord', min:-100 } });
      const reads = { goldMin:s.player.gold >= 1,
        primaryCareerRoles:FB.professionRole(s.player.profession) === 'labor',
        faithSystemsAll:FB.faithHasSystem(me.religion, 'abbeys', s),
        roleStanding:!!FB.getRole(s, 'lord', false) };
      const laterFlags = ['abbeyOnly', 'bishopricOnly', 'churchOffice', 'cityInstitutions', 'civicConstitution', 'civicGovernment',
        'communityAssembly', 'ecclesiasticalGovernment', 'electiveConversion', 'electiveSelection',
        'episcopalClaimParty', 'estatesSeat', 'governanceEligible', 'heldCaptive', 'householdServiceReady',
        'landlessCountyRoute', 'levyService', 'localFollowing', 'localKingship', 'provincialContinuity',
        'religiousCaseParty', 'restorationRight', 'riseRewardByStanding', 'royalKingdom', 'settlementsHere',
        'synodalFeeAgenda'];
      const oneAnswer = [];
      laterFlags.forEach(function (field) {
        const yes = {}, no = {};
        yes[field] = true; no[field] = false;
        const answer = C.met(s, yes);
        if (answer === C.met(s, no)) oneAnswer.push(field);
        samples[field] = answer;
      });
      const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const met = {}, faults = [];
      Object.keys(samples).forEach(function (field) {
        const record = {};
        record[field] = samples[field];
        C.validate(record, field, FBDATA, faults, false);
        met[field] = C.met(s, record);
      });
      const others = {
        bookmark867:C.met(s, { bookmarksAny:['867'] }),
        lateYear:C.met(s, { yearMin:1100 }),
        earlyEra:C.met(s, { erasAny:['early_medieval'] }),
        noAlternative:C.met(s, { anyOf:[{ bookmarksAny:['867'] }, { yearMax:900 }] }),
        bothNeeded:C.met(s, { yearMin:1000, anyOf:[{ ageMax:5 }] })
      };
      return {
        context:{ bookmarkId:ctx.bookmarkId, year:ctx.year, era:ctx.era,
          form:typeof ctx.governmentForm, culture:ctx.culture === s.chars[s.player.charId].culture },
        fields:Object.keys(samples).sort(), known:C.fields().sort(), faults:faults, met:met,
        systems:FB.systemEnabled(s, 'abbeys'), others:others, reads:reads, oneAnswer:oneAnswer,
        pure:before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) &&
          uid === FB.getUidCounter()
      };
    });
    expect(result.context).toEqual({ bookmarkId:'1066', year:1066, era:'high_medieval', form:'string',
      culture:true });
    expect(result.fields).toEqual(result.known);
    expect(result.faults).toEqual([]);
    const expected = {};
    result.fields.forEach(function (field) { expected[field] = true; });
    expected.vassalsMin = false;
    expected.systemsAll = result.systems;
    Object.assign(expected, result.reads);
    expect(result.oneAnswer).toEqual([]);
    expect(result.met).toEqual(expected);
    expect(result.others).toEqual({ bookmark867:false, lateYear:false, earlyEra:false,
      noAlternative:false, bothNeeded:false });
    expect(result.pure).toBe(true);
  });

test('imported roles and selectors are accepted; malformed ones are rejected before anything changes',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      function role(id, conditions) { return { id:id, conditions:conditions }; }
      function roles(list) { return { name:'Malformed roles', actionRoles:list }; }
      const cases = {
        unknownField:[roles([role('bad_role', { ageMin:20, wealthMin:5 })]), 'wealthMin is not recognized'],
        empty:[roles([role('bad_role', {})]), 'at least one restriction'],
        later:[roles([role('early_role', { rolesAny:['late_role'] }), role('late_role', { ageMin:20 })]),
          'unknown id late_role'],
        unknownNone:[roles([role('bad_role', { rolesNone:['missing_role'] })]), 'unknown id missing_role'],
        badId:[roles([role('Bad-Role', { ageMin:20 })]), 'lowercase'],
        duplicate:[roles([role('dup_role', { ageMin:20 }), role('dup_role', { ageMin:30 })]), 'repeat dup_role'],
        notArray:[{ name:'Malformed roles', actionRoles:{ id:'bad_role' } }, 'must be an array'],
        extraKey:[roles([{ id:'bad_role', conditions:{ ageMin:20 }, label:'Bad' }]), 'actionRoles'],
        reason:[roles([role('bad_role', { reason:'No.', ageMin:20 })]), 'reason is not recognized'],
        bookmark:[roles([role('bad_role', { bookmarksAny:['9999'] })]), 'unknown id 9999'],
        era:[roles([role('bad_role', { erasAny:['bronze_age'] })]), 'unknown id bronze_age'],
        form:[roles([role('bad_role', { governmentFormsAny:['no_such_form'] })]), 'unknown id no_such_form'],
        system:[roles([role('bad_role', { systemsAll:['no_such_system'] })]), 'unknown id no_such_system'],
        years:[roles([role('bad_role', { yearMin:1200, yearMax:1100 })]), 'yearMin must not exceed yearMax'],
        ranks:[roles([role('bad_role', { landlessRankMin:5, landlessRankMax:2 })]),
          'landlessRankMin must not exceed landlessRankMax'],
        heads:[roles([role('bad_role', { headsFollowing:'sometimes' })]), 'headsFollowing must be'],
        nested:[roles([role('bad_role', { anyOf:[{ anyOf:[{ ageMin:1 }] }] })]), 'must not appear inside anyOf'],
        focusRole:[{ name:'Malformed focus', focuses:[{ id:'bad_counsel', handler:'declarative_focus',
          label:'Bad counsel', desc:'Never listed.', order:9101, contexts:['home'],
          visibility:{ rolesAny:['missing_role'] }, seasonal:{ prestige:1 } }] }, 'unknown id missing_role']
      };
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const before = snapshot(), rows = {};
      Object.keys(cases).forEach(function (id) {
        const errors = FB.mods.validate(JSON.parse(JSON.stringify(cases[id][0])));
        let applied = 'accepted';
        try { FB.mods.apply(JSON.parse(JSON.stringify(cases[id][0]))); } catch (error) { applied = error.message; }
        rows[id] = { rejected:errors.length > 0, named:errors.join(' ').indexOf(cases[id][1]) >= 0,
          applyRejected:applied !== 'accepted' };
      });
      const unchanged = before === snapshot();
      const accepted = input.fixtures.map(function (text) { return FB.mods.validate(JSON.parse(text)); });
      return { rows:rows, unchanged:unchanged, accepted:accepted, stillUnchanged:before === snapshot(),
        absent:input.ids.filter(function (id) {
          return FBDATA.actionRoles.some(function (row) { return row.id === id; }) ||
            FBDATA.focuses.some(function (row) { return row.id === id; }) ||
            FBDATA.deeds.some(function (row) { return row.id === id; });
        }) };
    }, { fixtures:[fixture('action-roles-river-elders'), fixture('action-roles-village-notables')],
      ids:MOD_IDS });
    Object.keys(result.rows).forEach(function (id) {
      expect(result.rows[id], id).toEqual({ rejected:true, named:true, applyRejected:true });
    });
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.stillUnchanged).toBe(true);
    expect(result.absent).toEqual([]);
  });

test('an imported elder role shows its own focus only to elders', async function ({ page }, info) {
  await openGameWithMods(page, info, [fixture('action-roles-river-elders')]);
  await startPreparedParityGame(page, FARMER_1066);
  const result = await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId];
    function read(age) {
      c.born = s.date.year - age;
      FB.actionRoles.invalidate();
      return { roles:FB.actionRoles(s), shown:FB.focusStatus(s, 'keep_river_counsel').shown };
    }
    return { table:FBDATA.actionRoles.map(function (row) { return row.id; }).slice(-2),
      elder:read(45), young:read(25) };
  });
  expect(result).toEqual({ table:['landless_rank_holder', 'river_elder'],
    elder:{ roles:['free_commoner', 'river_elder'], shown:true },
    young:{ roles:['free_commoner'], shown:false } });
});

test('an imported notable role replaces the shipped one in place and gates its deed', async function ({ page }, info) {
  await openGameWithMods(page, info, [fixture('action-roles-village-notables')]);
  await startPreparedParityGame(page, FARMER_1066);
  const result = await page.evaluate(function () {
    const s = FB.state, c = s.chars[s.player.charId];
    function read() {
      FB.actionRoles.invalidate();
      return { roles:FB.actionRoles(s), shown:FB.instantStatus(s, 'hold_village_moot').shown };
    }
    const working = read();
    FB.careerOf(s, c).rank = 'apprentice';
    const apprentice = read();
    return { index:FBDATA.actionRoles.map(function (row) { return row.id; }).indexOf('local_notable'),
      count:FBDATA.actionRoles.length, working:working, apprentice:apprentice };
  });
  expect(result).toEqual({ index:3, count:12,
    working:{ roles:['free_commoner', 'local_notable'], shown:true },
    apprentice:{ roles:['free_commoner'], shown:false } });
});
