'use strict';
/* Economy as data: the West period councils and assemblies. Every row
   validates against the complete catalogue and keeps the customary seat
   numbers; at each of the twelve start dates every Western realm gets a period
   court (late antique dates) or a period assembly (711 and later) wherever its
   form keeps the royal council or the Estates; a seeded 476 court keeps its
   offices; seeded sessions at 867 and 1241 weigh a called vote as declared;
   and a JSON mod adds a court and replaces a bundled weighting. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/council.js',
  'js/parliament.js',
  'js/politics.js',
  'js/systems.js',
  'js/governments.js',
  'js/model.js',
  'js/mods.js',
  'data/institution_rules.js',
  'data/councils_west.js',
  'data/systems.js',
  'data/cultures.js',
  'data/political_blocs.js',
  'data/political_institutions.js',
  'data/bookmark_1066_north_atlantic.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmark } = require('../support/game/bookmark-acceptance');
const { useReleasedStartRules } = require('../support/game/released-starts');

test.describe.configure({ mode:'parallel' });

const COUNCILS = ['west_late_roman_court', 'west_successor_palace', 'west_royal_hall',
  'west_frankish_palace', 'west_high_household', 'west_imperial_household',
  'west_iberian_household'];
/* Each assembly's declared weights; null keeps the customary vote. */
const ASSEMBLIES = {
  west_field_assembly:{ magnate:1.5, mercantile:0.5 },
  west_host_assembly:{ magnate:1.25, independent:1.25, mercantile:0.5 },
  west_early_witan:{ magnate:1.5, mercantile:0.75 },
  west_witan:null,
  west_placitum:null,
  west_thing:{ independent:1.5, magnate:0.75, mercantile:0.75 },
  west_althing:{ independent:1.5, crown:0 },
  west_oenach:{ magnate:1.25, independent:1.25, mercantile:0.5 },
  west_wiec:{ magnate:1.25, independent:1.25 },
  west_hungarian_council:{ magnate:1.5 },
  west_golden_bull_diet:{ independent:1.5, magnate:1.25 },
  west_cortes:{ mercantile:1.75, magnate:1.25 },
  west_great_council:{ magnate:1.5, mercantile:0.75 },
  west_royal_court:{ magnate:1.25, mercantile:0.75 },
  west_imperial_diet:{ magnate:1.75, mercantile:0.5 },
  west_parlamento:{ mercantile:1.5, magnate:0.75 }
};

/* Courts and assemblies each date's world must seat over at least one living
   realm. Late antique dates seat courts and no assembly. */
const LATE_COURTS = ['west_successor_palace', 'west_frankish_palace', 'west_royal_hall'];
const FEUDAL_COURTS = ['west_high_household', 'west_imperial_household', 'west_iberian_household'];
const DATES = {
  '451':{ councils:LATE_COURTS },
  '476':{ councils:['west_late_roman_court'].concat(LATE_COURTS) },
  '493':{ councils:LATE_COURTS },
  '568':{ councils:LATE_COURTS },
  '634':{ councils:LATE_COURTS },
  '711':{ councils:['west_frankish_palace', 'west_successor_palace'],
    assemblies:['west_host_assembly', 'west_field_assembly'] },
  '800':{ councils:['west_frankish_palace'], assemblies:['west_field_assembly'] },
  '867':{ councils:['west_frankish_palace'],
    assemblies:['west_witan', 'west_placitum', 'west_thing'] },
  '1066':{ councils:FEUDAL_COURTS,
    assemblies:['west_witan', 'west_placitum', 'west_wiec', 'west_hungarian_council'] },
  /* Iceland's commonwealth is seated by the optional island world. */
  '1066 islands':{ date:'1066', revision:'north_atlantic_v1', councils:FEUDAL_COURTS,
    assemblies:['west_althing'] },
  '1096':{ councils:FEUDAL_COURTS,
    assemblies:['west_royal_court', 'west_imperial_diet', 'west_wiec', 'west_hungarian_council'] },
  '1204':{ councils:FEUDAL_COURTS,
    assemblies:['west_royal_court', 'west_imperial_diet', 'west_cortes'] },
  '1241':{ councils:FEUDAL_COURTS,
    assemblies:['west_royal_court', 'west_imperial_diet', 'west_cortes', 'west_golden_bull_diet'] }
};

async function startRuler(page, code) {
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = false;
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    FB.state.eventQueue = [];
  });
}

/* Runs in the page. Loads one date's world and reads, for every living realm,
   the assembly its Estates would attend and the court it would keep if it
   were the player's. */
function survey(input) {
  const date = input.date;
  FB.bookmark(date).hidden = false;
  FBDATA.bookmarks[date].hidden = false;
  return new Promise(function (resolve, reject) {
    const opened = function (error) {
      if (error) { reject(error); return; }
      if (FB.game.startObserve() === false) { reject(new Error('No world for ' + date)); return; }
      FB.game.setPaused(true);
      const s = FB.state, governments = s.authority.governments;
      const home = { liege:s.player.liege, charId:s.player.charId, realm:s.realms.player,
        government:governments.player, probe:s.chars.probe };
      const out = { western:0, noCourt:[], noAssembly:[], councils:{}, assemblies:{} };
      Object.keys(s.realms).sort().forEach(function (rid) {
        const realm = s.realms[rid];
        if (rid === 'player' || !realm.alive) return;
        const ruler = FB.realmRulerCharacterSnapshot(s, rid);
        const culture = ruler && ruler.culture || realm.ruler && realm.ruler.culture;
        if (!culture) return;
        const faith = FB.realmReligionId(s, rid);
        const form = FB.governments.forRealm(s, rid);
        const systems = FBDATA.governmentForms[form.id].systems;
        const keeps = function (id) {
          return FB.systemEnabled(s, id, { realm:rid }) &&
            (systems && systems.disable || []).indexOf(id) < 0;
        };
        const estates = keeps('estates'), royalCouncil = keeps('royal_council');

        s.player.liege = rid;
        const assembly = FB.periodInstitution(s, 'assembly');
        s.player.liege = home.liege;

        s.realms.player = Object.assign({}, realm, { id:'player', liege:null });
        if (governments[rid]) governments.player = governments[rid];
        else delete governments.player;
        s.chars.probe = { id:'probe', culture:culture, religion:faith };
        s.player.charId = 'probe';
        FB.invalidateRealmCache();
        const court = FB.periodInstitution(s, 'council');
        s.player.charId = home.charId;

        const bundled = function (row) { return !!row && row.id.indexOf('west_') === 0; };
        if (bundled(assembly)) out.assemblies[assembly.id] = true;
        if (bundled(court)) out.councils[court.id] = true;
        /* The traditions of the West, and the Latin Slavs and Magyars. */
        const western = ['west_european', 'celtic', 'romance']
          .indexOf(FB.cultureOf(culture, s).tradition) >= 0 ||
          faith === 'catholic' && (FB.cultureIsA(culture, 'slavic', s) || culture === 'magyar');
        if (!western || !(estates || royalCouncil)) return;
        out.western++;
        const label = [rid, culture, faith, form.id].join(' ');
        if (royalCouncil && !bundled(court)) out.noCourt.push(label);
        if (estates && !bundled(assembly)) out.noAssembly.push(label);
      });
      if (home.realm) s.realms.player = home.realm; else delete s.realms.player;
      if (home.government) governments.player = home.government; else delete governments.player;
      if (home.probe) s.chars.probe = home.probe; else delete s.chars.probe;
      FB.invalidateRealmCache();
      resolve(out);
    };
    FB.activateBookmark(date, null, opened,
      input.revision ? { revision:input.revision } : undefined);
  });
}

/* Runs in the page. Swears the protagonist to the first realm (by id) that
   seats the named assembly, sits one seeded session and carries one motion
   to its vote. */
function session(input) {
  const s = FB.state, p = s.player;
  const home = p.liege;
  const liege = Object.keys(s.realms).sort().filter(function (rid) {
    if (rid === 'player' || !s.realms[rid].alive) return false;
    p.liege = rid;
    const row = FB.periodInstitution(s, 'assembly');
    p.liege = home;
    return !!row && row.id === input.assembly;
  })[0];
  if (!liege) return { liege:null };
  p.tier = 4;
  p.liege = liege;
  if (s.realms.player) s.realms.player.liege = liege;
  p.gold = Math.max(p.gold, 200);
  if (FB.invalidateRealmCache) FB.invalidateRealmCache();
  const row = FB.periodInstitution(s, 'assembly');
  const rule = FB.institutionRule(s, 'estates', liege);
  const out = { liege:liege, assembly:row && row.id, rule:rule && rule.id,
    active:FB.parliamentActive(s), weights:FB.parliamentBlocWeights(s) };
  FB.parliamentEnsure(s);
  out.session = null;
  for (let year = 0; year < 20 && !out.session; year++) {
    s.eventQueue = [];
    FB.parliamentYearly(s);
    if (s.eventQueue.length) out.session = s.eventQueue[0].id;
  }
  s.eventQueue = [];
  /* Which blocs the liege's houses join follows the seeded world. The player's
     house sits as an independent bloc, which both tested assemblies weigh.
     The new liege's court is formed first, since forming it resets every bloc. */
  FB.ensurePolitics(s);
  s.politics.allegiances.player = { blocId:'independent:player', reviewedYear:s.date.year };
  FB.invalidatePoliticsState();
  out.status = FB.parliamentMotionStatus(s, 'redress');
  out.begun = FB.parliamentBeginMotion(s, 'redress');
  const pending = s.politics.pendingMotion;
  if (!pending) return out;
  FB.politicalMotionForecast(s, 'redress').blocs.forEach(function (bloc) {
    pending.pledges[bloc.id] = bloc.archetypeId === 'independent' ? 'support' : 'oppose';
  });
  const forecast = FB.politicalMotionForecast(s, 'redress');
  const tally = FB.parliamentWeightedTally(s, forecast);
  let support = 0, total = 0, weighted = 0;
  forecast.blocs.forEach(function (bloc) {
    const weight = out.weights && out.weights[bloc.archetypeId] !== undefined
      ? out.weights[bloc.archetypeId] : 1;
    if (weight !== 1 && bloc.influence > 0) weighted++;
    total += bloc.influence * weight;
    if (bloc.posture === 'support') support += bloc.influence * weight;
  });
  out.weighted = weighted;
  out.tally = tally && [tally.supportWeight, tally.totalWeight];
  out.declared = [support, total];
  FB.parliamentCallVote(s);
  out.passed = pending.result && pending.result.passed;
  out.declaredPass = support > total / 2;
  return out;
}

function expectDeclaredSession(result, assembly, rule) {
  expect(result.assembly).toBe(assembly);
  expect(result.rule).toBe(rule);
  expect(result.active).toBe(true);
  expect(result.weights).toEqual(ASSEMBLIES[assembly]);
  expect(result.session, 'a session sits').toBeTruthy();
  expect(result.status).toEqual(expect.objectContaining({ ready:true }));
  expect(result.begun).toBe(true);
  expect(result.weighted, 'a weighted bloc sits').toBeGreaterThan(0);
  expect(result.tally).toEqual(result.declared);
  expect(result.passed).toBe(result.declaredPass);
}

test('every West council, assembly and availability row validates and keeps the customary seats',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (ids) {
      const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      const faults = FB.institutionRuleFaults(FBDATA)
        .concat(FB.councilEligibilityFaults(FBDATA), FB.periodInstitutionFaults(FBDATA));
      const numbers = function (seats) {
        return Object.keys(seats).map(function (id) {
          const seat = seats[id];
          return [id, seat.bonusKey, seat.bonusAmount, seat.station, seat.tierMin, seat.holderEligibility];
        });
      };
      const named = {};
      Object.keys(FBDATA.institutionAvailability).forEach(function (id) {
        if (id.indexOf('west_') === 0) named[FBDATA.institutionAvailability[id].institution] = true;
      });
      const weights = {}, tiers = {};
      ids.assemblies.forEach(function (id) {
        const row = FBDATA.periodAssemblies[id];
        tiers[id] = row.tiers;
        weights[id] = row.rules ? FBDATA.institutionRules[row.rules].blocWeights : null;
      });
      return { faults:faults,
        customary:numbers(FBDATA.councilSeats),
        councils:ids.councils.map(function (id) { return numbers(FBDATA.periodCouncils[id].seats); }),
        unopened:ids.councils.concat(ids.assemblies).filter(function (id) { return !named[id]; }),
        weights:weights, tiers:tiers,
        pure:JSON.stringify([JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()]) ===
          JSON.stringify(before) };
    }, { councils:COUNCILS, assemblies:Object.keys(ASSEMBLIES) });
    expect(result.faults).toEqual([]);
    result.councils.forEach(function (seats, i) {
      expect(seats, COUNCILS[i]).toEqual(result.customary);
    });
    expect(result.unopened, 'every institution has a row').toEqual([]);
    expect(result.weights).toEqual(ASSEMBLIES);
    Object.keys(result.tiers).forEach(function (id) {
      expect(result.tiers[id], id).toEqual([3, 4, 5]);
    });
    expect(result.pure).toBe(true);
  });

[['451', '476', '493'], ['568', '634'], ['711', '800', '867'], ['1066', '1066 islands', '1096'],
  ['1204', '1241']]
  .forEach(function (group) {
    test('Western realms get period courts and assemblies at ' + group.join(', '),
      async function ({ page }, testInfo) {
        test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser reads the worlds.');
        await openGame(page, testInfo);
        for (const date of group) {
          const expected = DATES[date];
          const result = await page.evaluate(survey,
            { date:expected.date || date, revision:expected.revision });
          expect.soft(result.western, date + ' has Western courts').toBeGreaterThan(0);
          expect.soft(expected.councils.filter(function (id) { return !result.councils[id]; }),
            date + ' courts ' + Object.keys(result.councils).join(', ')).toEqual([]);
          if (expected.assemblies) {
            expect.soft(result.noAssembly, date + ' realms without an assembly').toEqual([]);
            expect.soft(expected.assemblies.filter(function (id) { return !result.assemblies[id]; }),
              date + ' assemblies ' + Object.keys(result.assemblies).join(', ')).toEqual([]);
          } else {
            expect.soft(result.noCourt, date + ' realms without a court').toEqual([]);
            expect.soft(Object.keys(result.assemblies), date + ' assemblies').toEqual([]);
          }
        }
      });
  });

test('a seeded 476 Roman court keeps the customary numbers under period offices',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await useReleasedStartRules(page);
    await openGame(page, testInfo);
    await startRuler(page, 'WEST-476-syagrius_476-laon-m-Syagrius-standard');
    const court = await page.evaluate(function () {
      const s = FB.state;
      const row = FB.periodInstitution(s, 'council');
      return { id:row && row.id,
        seats:FB.councilSeats(s).map(function (seat) {
          return [seat.id, FB.councilSeatName(s, seat.id), seat.bonusKey, seat.bonusAmount];
        }) };
    });
    expect(court.id).toBe('west_late_roman_court');
    expect(court.seats).toEqual([
      ['seneschal', 'Praetorian Prefect', 'tax', 0.1],
      ['constable', 'Master of Soldiers', 'levy', 0.1],
      ['treasurer', 'Count of the Sacred Largesses', 'build', 0.15],
      ['almoner', 'Court Bishop', 'piety', 1],
      ['chamberlain', 'Master of Offices', 'plot', 0.08]
    ]);
  });

test('a seeded 867 thing weighs its vote', async function ({ page }, testInfo) {
  test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
  await beginBookmark(page, testInfo, '867');
  await page.evaluate(function () { FB.game.auto.all = false; FB.state.eventQueue = []; });
  const result = await page.evaluate(session, { assembly:'west_thing' });
  expectDeclaredSession(result, 'west_thing', 'west_thing_weights');
});

test('a seeded 1241 Diet of the Golden Bull weighs its vote', async function ({ page }, testInfo) {
  test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
  await beginBookmark(page, testInfo, '1241');
  await page.evaluate(function () { FB.game.auto.all = false; FB.state.eventQueue = []; });
  const result = await page.evaluate(session, { assembly:'west_golden_bull_diet' });
  expectDeclaredSession(result, 'west_golden_bull_diet', 'west_golden_bull_weights');
});

test('a JSON mod adds an English court and replaces the witan', async function ({ page }, testInfo) {
  test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
  const mod = {
    name:'West council rows proof',
    institutionRules:{ mod_witan_weights:{ institution:'estates', blocWeights:{ independent:3 } } },
    periodCouncils:{ mod_west_saxon_court:{ name:'West Saxon Court', seats:{
      seneschal:{ name:'Dish Thegn', bonusKey:'tax', bonusAmount:0.2, holderEligibility:'direct_vassal',
        station:'mayHoldCouncil', tierMin:6 }
    } } },
    periodAssemblies:{ west_witan:{ name:'Witan', tiers:[3, 4, 5], rules:'mod_witan_weights' } },
    institutionAvailability:{ mod_west_saxon_row:{ institution:'mod_west_saxon_court', kind:'council',
      cultures:['english'], yearMax:900 } }
  };
  await useReleasedStartRules(page);
  await openGameWithMods(page, testInfo, [JSON.stringify(mod)]);
  await startRuler(page, 'WEST-867-aethelred_wessex_867-winchester-m-Æthelred_I');
  const result = await page.evaluate(function () {
    const s = FB.state;
    const seats = FB.councilSeats(s).map(function (seat) {
      return [seat.id, FB.councilSeatName(s, seat.id), seat.bonusAmount];
    });
    const home = s.player.liege;
    s.player.liege = 'player';
    const row = FB.periodInstitution(s, 'assembly');
    const weights = FB.parliamentBlocWeights(s);
    s.player.liege = home;
    return { seats:seats, assembly:row && row.id, weights:weights };
  });
  expect(result).toEqual({ seats:[['seneschal', 'Dish Thegn', 0.2]], assembly:'west_witan',
    weights:{ independent:3 } });
});
