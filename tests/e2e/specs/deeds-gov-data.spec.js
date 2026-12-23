'use strict';
/* Government and sheet deeds keep their sheets in the engine, but their label,
   description, section and visibility are data. Visibility reads government
   condition fields, each a pure read of the module that owns the government.

   The equivalence cases begin starts exactly as action-lists-parity.spec.js
   does (same start codes) and check that, for every owned deed, the data
   visibility gives the same answer as a frozen copy of the former handler
   checks, and that the listed owned deeds match the recorded baseline. Two
   imported JSON mods narrow, move and widen these deeds, and a protected guard
   still bounds a widened deed. */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const { activateBookmark } = require('../support/shared-page');
const { openGameWithMods } = require('../support/game/stored-mod');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/action_conditions.js', 'js/actions.js', 'data/actions.js', 'js/mods.js',
  'js/station.js', 'js/systems.js', 'js/institutions.js', 'js/parliament.js', 'js/royal_stories.js',
  'js/government_selection.js', 'js/government_elective.js', 'js/government_support.js',
  'js/government_civic.js', 'js/civic_conversion.js', 'js/government_ecclesiastical.js',
  'js/ui_ecclesiastical.js', 'js/government_aristocracy.js', 'js/mobile_confederations.js',
  'tests/e2e/fixtures/action-lists'
]);

test.describe.configure({ mode:'parallel' });

const OWNED = ['governance', 'the_estates', 'royal_council', 'city_dealings', 'offices_legitimacy',
  'local_kingship', 'elective_crown', 'public_administration', 'provincial_continuity', 'mobile_coalition',
  'ecclesiastical_government', 'civic_government', 'civic_constitution', 'community_assembly', 'early_kingdom'];
const NEW_FIELDS = ['governanceEligible', 'estatesSeat', 'cityInstitutions', 'localKingship',
  'electiveSelection', 'electiveConversion', 'communityAssembly', 'localFollowing',
  'ecclesiasticalGovernment', 'civicGovernment', 'civicConstitution', 'royalKingdom', 'provincialContinuity'];
// Western counties an ordinary start prefers, as in action-lists-parity.spec.js.
const WESTERN = ['london', 'winchester', 'lewes', 'paris', 'aachen', 'barcelona'];
const BASELINE_DIRECTORY = path.join(__dirname, '..', 'fixtures', 'action-lists');

// Two independent configurations, imported as stored JSON mods.
const NARROW_CAMP = JSON.stringify({
  name:'Coalition camps only',
  deeds:[
    { id:'mobile_coalition', visibility:{ localFollowing:true, headsFollowing:'coalition' } },
    { id:'ecclesiastical_government', visibility:{ ageMin:0 } }
  ]
});
const STEPPE_CAMP = JSON.stringify({
  name:'Steppe camp review',
  deeds:[
    { id:'mobile_coalition', label:'🐎 Steppe camp…', desc:'Review the camp, its members and its agreements.',
      section:'war', group:'war', visibility:{ localFollowing:true, headsFollowing:'commanded' } }
  ]
});

/* The recorded owned deeds of one start: the baseline, then each changes file
   in card order, where null removes a deed and a record replaces it. */
function baselineDeeds(date, scenario) {
  const key = 'start:' + date + ':' + scenario;
  function lists(name) { return JSON.parse(fs.readFileSync(path.join(BASELINE_DIRECTORY, name), 'utf8')).lists; }
  const list = lists('baseline-' + date + '.json')[key];
  if (!list) throw new Error('No recorded list for ' + date + ' ' + scenario);
  const deeds = Object.assign({}, list.deeds);
  fs.readdirSync(BASELINE_DIRECTORY).filter(function (name) { return /^changes-.+\.json$/.test(name); })
    .sort(function (a, b) { return a.localeCompare(b, 'en', { numeric:true, sensitivity:'base' }); })
    .forEach(function (name) { Object.assign(deeds, (lists(name)[key] || {}).deeds); });
  const out = {};
  OWNED.forEach(function (id) { if (deeds[id]) out[id] = deeds[id]; });
  return out;
}

/* The start code for one start, copied from action-lists-parity.spec.js so the
   begun campaign matches the recorded baseline. */
function startCode(input) {
  const raw = FBDATA.bookmarks[input.bookmark];
  if (!raw) throw new Error('Missing bookmark ' + input.bookmark);
  raw.hidden = false;
  const bookmark = FB.bookmark(input.bookmark);
  if (!bookmark) throw new Error('Withheld ' + input.bookmark + ': ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
  bookmark.hidden = false;
  const row = FBDATA.startScenarios.find(function (s) { return s.id === input.scenario; });
  if (!row) throw new Error('Missing start ' + input.scenario);
  row.hidden = false;
  FB.startProgression.noteTier(Math.max(3, Number(row.tier) || 1));
  const scenario = FB.startIdentity ? FB.startIdentity(row, bookmark) : row;
  const allowed = bookmark.provinces.filter(function (p) { return FB.startProvinceAllowed(scenario, bookmark, p.id); });
  const trackSet = FB.startTrackSet ? FB.startTrackSet(scenario, bookmark) : scenario;
  const locations = trackSet && trackSet.trackLocations || {};
  const storyPlaces = Object.keys(locations).reduce(function (ids, id) { return ids.concat(locations[id]); }, []);
  const special = !!(scenario.rulerRealmId || scenario.existingPerson || scenario.originalPrincipal ||
    scenario.mobilePrincipal);
  function find(id) { return allowed.find(function (p) { return p.id === id; }); }
  const county = (scenario.fixedProvinceId && find(scenario.fixedProvinceId)) ||
    allowed.find(function (p) { return storyPlaces.indexOf(p.id) >= 0; }) ||
    (!special && input.prefer.map(find).find(Boolean)) || allowed[0];
  if (!county) throw new Error('No allowed county for ' + input.scenario + ' in ' + input.bookmark);
  const declared = special ? { culture:scenario.startCulture, religion:scenario.startReligion }
    : FB.provinceCommunities(county).find(function (c) {
      return c.culture === scenario.startCulture && c.religion === scenario.startReligion;
    });
  const family = scenario.familyPresets ? Object.keys(scenario.familyPresets)[0] : 'standard';
  const name = (scenario.characterName || 'Review').replace(/-/g, '').replace(/\s+/g, '_');
  const slot = FB.startSettlementIndex ? FB.startSettlementIndex(scenario, bookmark) : 0;
  if (slot < 0) throw new Error('No home site for ' + input.scenario);
  const code = 'ACTIONLISTS-' + input.bookmark + '-' + row.id + '-' + county.id + '-' + (scenario.sex || 'm') + '-' + name;
  if (special || declared && (declared.culture !== county.culture || declared.religion !== county.religion)) {
    return code + '-' + family + '-' + slot + '-' + declared.culture + '.' + declared.religion;
  }
  if (slot > 0) return code + '-' + family + '-' + slot;
  return family === 'standard' ? code : code + '-' + family;
}

async function bootDate(page, info, date, mods) {
  await useReviewStartRules(page);
  if (mods) await openGameWithMods(page, info, mods);
  else await openGame(page, info);
  await page.evaluate(function (id) {
    if (!FBDATA.bookmarks[id]) throw new Error('Missing bookmark ' + id);
    FBDATA.bookmarks[id].hidden = false;
  }, date);
  await activateBookmark(page, date);
}

async function beginStart(page, date, scenario) {
  const code = await page.evaluate(startCode, { bookmark:date, scenario:scenario, prefer:WESTERN });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seed = page.locator('#ng-seed');
  await seed.fill(code);
  await expect(seed).toHaveValue(code);
  await seed.press('Enter');
  const chargen = page.locator('#chargen:not(.hidden)');
  const rejection = page.locator('#ng-seed-err').filter({ hasText:/\S/ });
  await expect(chargen.or(rejection)).toBeVisible({ timeout:30 * 1000 });
  if (!(await chargen.isVisible())) throw new Error('Start code ' + code + ' rejected: ' + (await rejection.innerText()).trim());
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  const started = await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.game.uiPrefs.hideTips = true; FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    return { bookmark:FB.state.start.id, scenario:FB.state.start.scenarioId };
  });
  expect(started, code).toEqual({ bookmark:date, scenario:scenario });
}

async function discardCampaign(page) {
  await page.evaluate(function () {
    FB.game.paused = true;
    const modal = document.getElementById('genmodal');
    for (let i = 0; i < 6 && modal && !modal.classList.contains('hidden') && FB.ui.closeModalStack; i++) {
      FB.ui.closeModalStack();
    }
    FB.state = null;
    FB.game.toTitle();
  });
  await expect(page.locator('#title:not(.hidden)')).toBeVisible();
}

/* For every owned deed: the former handler check (a frozen copy) and the data
   visibility with its protected guard, both under the deed's systems; the
   listed owned deeds as the parity spec reads them; and whether reading
   changed the campaign. */
function governmentDeedFacts(owned) {
  const s = FB.state, p = s.player, C = FB.actionConditions;
  function seat() { return s.player.liege || s.holder && s.holder[s.player.provinceId]; }
  const former = {
    governance:function () { return FB.governanceEligible && FB.governanceEligible(s); },
    the_estates:function () { return FB.parliamentActive && FB.parliamentActive(s); },
    royal_council:function () { return FB.station.isRoyal(s.player, s); },
    // Since the lists cover the player's own realm, the deed needs a seat there.
    city_dealings:function () {
      return FB.localInstitutionList(s, 'city').some(function (item) {
        const pid = item.def.provinceId;
        return !pid || s.owner[pid] === s.owner[p.provinceId] || FB.settlementCountyHolder(s, pid) === 'player';
      });
    },
    offices_legitimacy:function () { return FB.systemEnabled(s, 'roman_offices'); },
    local_kingship:function () {
      const rid = FB.governmentSelection && FB.governmentSelection.localRealm(s);
      return !!rid && !FB.governmentSelection.profile(s, rid).procedure;
    },
    elective_crown:function () {
      const rid = FB.governmentSelection && FB.governmentSelection.localRealm(s);
      return !!rid && !!FB.governmentSelection.profile(s, rid).procedure || FB.electiveCrown &&
        FB.station.rulesRealm(s.player, s) && !FB.electiveCrown(s, 'player') &&
        FB.electiveConversionTargets(s, 'player').length > 0;
    },
    public_administration:function () { return FB.systemEnabled(s, 'public_offices'); },
    provincial_continuity:function () { return !!(FB.aristocracy && FB.aristocracy.continuityRealm(s)); },
    mobile_coalition:function () { return !!(FB.mobile && FB.mobile.localRealm(s)); },
    ecclesiastical_government:function () {
      const E = FB.ecclesiasticalGovernment;
      return !!(E && (E.localRealm(s) || E.conversionBindings && E.conversionBindings(s, seat()).length));
    },
    civic_government:function () { return !!(FB.civicGovernment && FB.civicGovernment.localRealm(s)); },
    civic_constitution:function () {
      const V = FB.civicGovernment, rid = seat();
      return !!(V && V.conversionApplies && V.conversionApplies(s, rid) && V.conversionProposer(s, rid).allowed);
    },
    community_assembly:function () {
      const support = FB.governments.support, rid = seat();
      return !!(support && support.isDelegated(s, rid) && support.row(s, rid));
    },
    early_kingdom:function () { return !!FB.royalKingdom(s); }
  };
  const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
  const mismatches = [], verdicts = {};
  owned.forEach(function (id) {
    const def = FBDATA.deeds.find(function (row) { return row.id === id; });
    const action = FB.instants.find(function (row) { return row.id === id; });
    const system = FB.systemContentEnabled(s, def);
    const old = system && !!former[id]();
    const data = system && (!def.visibility || C.met(s, def.visibility)) &&
      (typeof action.guard !== 'function' || !!action.guard(s));
    verdicts[id] = data;
    if (old !== data) mismatches.push(id + ': former ' + old + ', data ' + data);
  });
  const pure = before === JSON.stringify(s) && rng === JSON.stringify(FB.getRngState()) &&
    uid === FB.getUidCounter();
  owned.forEach(function (id) {
    if (FB.instantStatus(s, id).shown && !verdicts[id]) mismatches.push(id + ': shown without its data visibility');
  });
  function text(value) {
    return value === undefined || value === null || value === true || value === false ? '' : String(value);
  }
  const listed = {};
  FB.listInstants(s, { deferEligibility:true }).forEach(function (item) {
    const action = item.a;
    if (owned.indexOf(action.id) < 0) return;
    const status = FB.instantStatus(s, action.id, { shown:true, deferPreview:true });
    listed[action.id] = {
      label:text(typeof action.uiLabel === 'function' ? action.uiLabel(s)
        : FB.dataText(s, p.charId, 'action', action.id, action, 'label', {})),
      section:FB.deeds.sectionForAction(action, 'theme') || null,
      typeSection:FB.deeds.sectionForAction(action, 'action-type') || null,
      can:!!status.can, reason:text(status.reason)
    };
  });
  return { mismatches:mismatches, verdicts:verdicts, listed:listed, pure:pure };
}

test('owned deed records carry their availability as data and malformed fields reject the import',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      const C = FB.actionConditions;
      const records = {};
      input.owned.forEach(function (id) {
        const def = FBDATA.deeds.find(function (row) { return row.id === id; });
        const action = FB.instants.find(function (row) { return row.id === id; });
        records[id] = {
          label:typeof def.label === 'string' && def.label.length > 0,
          desc:typeof def.desc === 'string' && def.desc.length > 0,
          section:def.section,
          availability:def.visibility ? 'visibility' : (def.systems || [def.system]).join(','),
          guard:typeof action.guard === 'function'
        };
      });
      const faults = [];
      input.fields.forEach(function (field) {
        const record = {};
        record[field] = true;
        C.validate(record, field, FBDATA, faults, false);
      });
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const cases = {
        notBoolean:[{ name:'Bad camp', deeds:[{ id:'mobile_coalition', visibility:{ localFollowing:'yes' } }] },
          'localFollowing must be boolean'],
        unknownField:[{ name:'Bad court', deeds:[{ id:'civic_government', visibility:{ civicCourt:true } }] },
          'civicCourt is not recognized'],
        nestedAnyOf:[{ name:'Bad crown', deeds:[{ id:'elective_crown', visibility:{ anyOf:[{ anyOf:[
          { electiveSelection:true }] }] } }] }, 'must not appear inside anyOf'],
        handlerField:[{ name:'Bad guard', deeds:[{ id:'ecclesiastical_government', guard:true }] }, 'guard']
      };
      const before = snapshot(), rows = {};
      Object.keys(cases).forEach(function (id) {
        const errors = FB.mods.validate(JSON.parse(JSON.stringify(cases[id][0])));
        let applied = 'accepted';
        try { FB.mods.apply(JSON.parse(JSON.stringify(cases[id][0]))); } catch (error) { applied = error.message; }
        rows[id] = { rejected:errors.length > 0, named:errors.join(' ').indexOf(cases[id][1]) >= 0,
          applyRejected:applied !== 'accepted' };
      });
      const unchanged = before === snapshot();
      const accepted = input.mods.map(function (textValue) { return FB.mods.validate(JSON.parse(textValue)); });
      return { records:records, faults:faults, actions:FB.validateActionData(), rows:rows, unchanged:unchanged,
        accepted:accepted, stillUnchanged:before === snapshot() };
    }, { owned:OWNED, fields:NEW_FIELDS, mods:[NARROW_CAMP, STEPPE_CAMP] });
    expect(result.actions).toEqual([]);
    expect(result.faults).toEqual([]);
    const expected = {};
    OWNED.forEach(function (id) {
      expected[id] = { label:true, desc:true, section:result.records[id].section, availability:'visibility',
        guard:id === 'ecclesiastical_government' };
    });
    expected.offices_legitimacy.availability = 'roman_offices';
    expected.public_administration.availability = 'public_offices';
    expect(result.records).toEqual(expected);
    expect(result.records.governance.section).toBe('realm');
    expect(result.records.city_dealings.section).toBe('cities');
    expect(result.records.offices_legitimacy.section).toBe('offices');
    expect(result.records.public_administration.section).toBe('administration');
    expect(result.records.local_kingship.section).toBe('local_kingship');
    expect(result.records.elective_crown.section).toBe('elective_crown');
    Object.keys(result.rows).forEach(function (id) {
      expect(result.rows[id], id).toEqual({ rejected:true, named:true, applyRejected:true });
    });
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.stillUnchanged).toBe(true);
  });

const GROUPS = [
  { date:'1204', starts:['innocent_1204', 'siwa_delegate_1204'] },
  { date:'1241', starts:['batu_1241', 'koten_1241'] },
  { date:'451', starts:['aetius_451', 'attila_451'] },
  { date:'493', starts:['clovis_493', 'craftsman_493'] },
  { date:'1096', starts:['alexios_1096'] },
  { date:'711', starts:['roderic_711'] }
];

for (const group of GROUPS) {
  test(group.date + ' government deeds read data exactly as the former checks and keep their recorded lists',
    async function ({ page }, info) {
      await bootDate(page, info, group.date);
      for (let i = 0; i < group.starts.length; i++) {
        const scenario = group.starts[i];
        if (i) await discardCampaign(page);
        await beginStart(page, group.date, scenario);
        const facts = await page.evaluate(governmentDeedFacts, OWNED);
        expect(facts.mismatches, scenario).toEqual([]);
        expect(facts.pure, scenario + ' reads change nothing').toBe(true);
        expect(facts.listed, scenario + ' listed owned deeds').toEqual(baselineDeeds(group.date, scenario));
        Object.keys(facts.listed).forEach(function (id) {
          expect(facts.verdicts[id], scenario + ' ' + id).toBe(true);
        });
      }
    });
}

test('a narrowing import hides the camp deed from a commanded leader and a guard bounds a widened deed',
  async function ({ page }, info) {
    await bootDate(page, info, '1241', [NARROW_CAMP]);
    await beginStart(page, '1241', 'batu_1241');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, pid = p.provinceId, C = FB.actionConditions;
      const eccl = FB.instants.find(function (row) { return row.id === 'ecclesiastical_government'; });
      const def = FBDATA.deeds.find(function (row) { return row.id === 'ecclesiastical_government'; });
      const camp = FBDATA.deeds.find(function (row) { return row.id === 'mobile_coalition'; });
      const read = {
        local:C.met(s, { localFollowing:true }), commanded:C.met(s, { headsFollowing:'commanded' }),
        camp:FB.instantStatus(s, 'mobile_coalition').shown, campVisibility:camp.visibility,
        courtGuard:!!eccl.guard(s), widened:FB.instantStatus(s, 'ecclesiastical_government').shown
      };
      const liege = p.liege, hadHolder = Object.prototype.hasOwnProperty.call(s.holder, pid), holder = s.holder[pid];
      p.liege = null;
      delete s.holder[pid];
      const court = !!(FB.ecclesiasticalGovernment.localRealm(s));
      read.withoutCourt = { court:court, visibility:C.met(s, def.visibility), guard:!!eccl.guard(s),
        shown:FB.instantStatus(s, 'ecclesiastical_government').shown };
      p.liege = liege;
      if (hadHolder) s.holder[pid] = holder;
      read.restored = p.liege === liege && s.holder[pid] === holder;
      return read;
    });
    // Batu stands where a court exists, so the widened deed shows only through its guard.
    expect(result).toEqual({
      local:true, commanded:true, camp:false,
      campVisibility:{ localFollowing:true, headsFollowing:'coalition' },
      courtGuard:true, widened:true,
      withoutCourt:{ court:false, visibility:true, guard:false, shown:false },
      restored:true
    });
  });

test('a second import relabels the camp deed and moves it to War & Diplomacy for a commanded leader',
  async function ({ page }, info) {
    await bootDate(page, info, '1241', [STEPPE_CAMP]);
    await beginStart(page, '1241', 'batu_1241');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      const item = FB.listInstants(s).find(function (row) { return row.a.id === 'mobile_coalition'; });
      return item ? {
        label:FB.dataText(s, p.charId, 'action', item.a.id, item.a, 'label', {}),
        desc:item.a.desc(s), section:FB.deeds.sectionForAction(item.a, 'theme'), can:item.can,
        ecclesiastical:FB.instantStatus(s, 'ecclesiastical_government').shown
      } : null;
    });
    expect(result).toEqual({ label:'🐎 Steppe camp…', desc:'Review the camp, its members and its agreements.',
      section:'war', can:true, ecclesiastical:false });
  });
