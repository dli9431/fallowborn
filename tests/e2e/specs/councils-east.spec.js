'use strict';
/* Economy as data: the East period councils and assemblies. Every East row
   validates; on each start date the eastern rulers and the sworn lords under
   eastern lieges are offered the period council or assembly their culture,
   faith and date call for, through the availability rows; a crowned ruler's
   start opens the court offices; and seeded council and assembly sessions run
   with the declared seat bonuses, crown authority and bloc weights, which a
   JSON mod can replace. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/councils_east.js',
  'data/systems.js',
  'data/institution_rules.js',
  'data/starts_laskaris_1204.js',
  'js/council.js',
  'js/parliament.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules, useReviewStartRules } = require('../support/game/released-starts');
const { beginBookmark, beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

/* Every case boots its own page and begins its own campaign. */
test.describe.configure({ mode:'parallel' });

/* The East ids this block of content ships. Other regions add their own. */
const COUNCILS = ['east_consistory', 'east_byzantine_court', 'east_boyar_council', 'east_prince_council',
  'east_ducal_council', 'east_eristavi_council', 'east_darbazi', 'east_nakharar_council', 'east_kurultai',
  'east_chiefs_council'];
const ASSEMBLIES = ['east_veche', 'east_boyar_assembly', 'east_wiec', 'east_darbazi_assembly',
  'east_nakharar_assembly', 'east_kurultai_assembly', 'east_folk_assembly'];
const RULES = ['east_imperial_court_rules', 'east_noble_council_rules', 'east_free_council_rules',
  'east_veche_rules', 'east_boyar_rules', 'east_wiec_rules', 'east_darbazi_rules', 'east_nakharar_rules',
  'east_kurultai_rules', 'east_folk_rules'];
const AVAILABILITY = ['east_greek_consistory', 'east_greek_court', 'east_georgian_eristavis',
  'east_georgian_darbazi_court', 'east_armenian_council', 'east_rus_council', 'east_varangian_council',
  'east_slavic_early_council', 'east_slavic_boyar_council', 'east_slavic_pagan_council',
  'east_slavic_ducal_council', 'east_northern_chiefs', 'east_steppe_sky_council',
  'east_steppe_early_council', 'east_steppe_later_council', 'east_darbazi_sitting',
  'east_armenian_assembly', 'east_rus_veche', 'east_varangian_veche', 'east_slavic_boyar_assembly',
  'east_slavic_veche', 'east_slavic_wiec', 'east_northern_assembly', 'east_steppe_sky_assembly',
  'east_steppe_early_assembly', 'east_steppe_later_assembly'];
/* The stable council seat ids, in order, and the bonus each keeps. */
const SEATS = ['seneschal:tax', 'constable:levy', 'treasurer:build', 'almoner:piety', 'chamberlain:plot'];

/* Rulers each date must reach by name, and the council each is offered. */
const DATES = {
  '451':{ east_451:'east_consistory' },
  '476':{},
  '493':{ east_493:'east_consistory' },
  '568':{ east_568:'east_consistory' },
  '634':{ byzantium_634:'east_consistory' },
  '711':{ byzantium_711:'east_byzantine_court' },
  '800':{ byzantium:'east_byzantine_court' },
  '867':{ byzantium:'east_byzantine_court', bulgaria:'east_boyar_council', georgia:'east_darbazi',
    armenia:'east_nakharar_council', magyars:'east_kurultai', khazaria:'east_kurultai',
    rus_kiev:'east_prince_council', rus_novgorod:'east_prince_council' },
  '1066':{ byzantium_1066:'east_byzantine_court', georgia_1066:'east_darbazi',
    kiev_1066:'east_prince_council', cumans_1066:'east_kurultai' },
  '1096':{ byzantium_1096:'east_byzantine_court' },
  '1204':{ nicaea_1204:'east_byzantine_court' },
  '1241':{ vladimir_1241:'east_prince_council', mongol_western_command_1241:'east_kurultai' }
};

test('every East council, assembly, rule and availability row validates',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (input) {
      const faults = [].concat(FB.institutionRuleFaults(FBDATA), FB.councilEligibilityFaults(FBDATA),
        FB.periodInstitutionFaults(FBDATA));
      const candidate = { name:'East rows', periodCouncils:{}, periodAssemblies:{}, institutionRules:{},
        institutionAvailability:{} };
      function take(root, ids) {
        ids.forEach(function (id) {
          if (!FBDATA[root][id]) faults.push('missing ' + root + ' ' + id);
          else candidate[root][id] = FBDATA[root][id];
        });
      }
      take('periodCouncils', input.councils);
      take('periodAssemblies', input.assemblies);
      take('institutionRules', input.rules);
      take('institutionAvailability', input.availability);
      const seats = {};
      input.councils.forEach(function (id) {
        const table = FBDATA.periodCouncils[id].seats;
        seats[id] = Object.keys(table).map(function (seat) { return seat + ':' + table[seat].bonusKey; });
      });
      const opened = {};
      input.availability.forEach(function (id) {
        const row = FBDATA.institutionAvailability[id];
        if (row) opened[row.institution] = row.kind;
      });
      const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      const imported = FB.mods.validate(JSON.parse(JSON.stringify(candidate)));
      return { faults:faults, imported:imported, seats:seats, opened:opened,
        pure:JSON.stringify([JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()]) ===
          JSON.stringify(before),
        review:FBDATA.techImpactReviews.features.east_period_councils };
    }, { councils:COUNCILS, assemblies:ASSEMBLIES, rules:RULES, availability:AVAILABILITY });
    expect(result.faults).toEqual([]);
    expect(result.imported).toEqual([]);
    expect(result.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    const seats = {}, opened = {};
    COUNCILS.forEach(function (id) { seats[id] = SEATS; opened[id] = 'council'; });
    ASSEMBLIES.forEach(function (id) { opened[id] = 'assembly'; });
    expect(result.seats).toEqual(seats);
    expect(result.opened, 'an availability row opens every East council and assembly').toEqual(opened);
    expect(result.review.mode).toBe('none');
  });

/* Runs in the page on a fresh campaign. Every living realm of the date is read
   as the player's own realm (its council) and as the player's liege (its
   assembly), and compared with what its culture, faith and date call for. */
function walkDate(input) {
  const s = FB.state, year = s.date.year, problems = [], named = {};
  let courts = 0, assemblies = 0;

  function expected(culture, faith, form) {
    let council = null, assembly = null;
    const sky = faith === 'tengri';
    if (culture === 'greek') {
      if (['chalcedonian', 'nicene', 'miaphysite', 'orthodox', 'eastern'].indexOf(faith) >= 0) {
        council = year < 650 ? 'east_consistory' : 'east_byzantine_court';
      }
    } else if (culture === 'georgian') {
      council = year < 800 ? 'east_eristavi_council' : 'east_darbazi';
      assembly = 'east_darbazi_assembly';
    } else if (culture === 'armenian') {
      council = 'east_nakharar_council';
      assembly = 'east_nakharar_assembly';
    } else if (culture === 'rus' ||
        culture === 'norse' && (faith === 'slavic_pagan' || faith === 'orthodox') && year < 1100) {
      council = 'east_prince_council';
      assembly = 'east_veche';
    } else if (culture === 'slavic') {
      if (faith === 'orthodox') { council = 'east_boyar_council'; assembly = 'east_boyar_assembly'; }
      if (faith === 'slavic_pagan') { council = 'east_prince_council'; assembly = 'east_veche'; }
      if (faith === 'catholic') { council = 'east_ducal_council'; assembly = 'east_wiec'; }
      if (year < 650) council = 'east_prince_council';
    } else if (culture === 'baltic' || culture === 'finnic' || culture === 'sami') {
      council = 'east_chiefs_council';
      assembly = 'east_folk_assembly';
    }
    const horse = culture === 'turkic' || culture === 'khazar';
    if (!council && (sky || horse && (year < 900 || faith === 'jewish' || faith === 'orthodox'))) {
      council = 'east_kurultai';
      assembly = 'east_kurultai_assembly';
    }
    assembly = year >= 650 ? assembly : null;
    /* The West block of the availability rows comes first and seats
       territorial Latin Slav and Norse lieges in its own wiec and thing
       (d3640f8d), ahead of the East wiec and Varangian veche rows. */
    if (form === 'territorial' && culture === 'slavic' && faith === 'catholic') assembly = 'west_wiec';
    if (form === 'territorial' && (culture === 'norse' || culture === 'north_germanic_476')) assembly = 'west_thing';
    return { council:council, assembly:assembly };
  }
  function eastern(found, shared) {
    return found && (found.id.indexOf('east_') === 0 || (shared || []).indexOf(found.id) >= 0) ? found.id : null;
  }

  Object.keys(s.realms).sort().forEach(function (rid) {
    const realm = s.realms[rid];
    if (rid === 'player' || !realm.alive) return;
    const ruler = FB.realmRulerCharacterSnapshot(s, rid);
    const culture = ruler && ruler.culture || realm.ruler && realm.ruler.culture || null;
    const faith = FB.realmReligionId(s, rid);
    const government = FB.governments.forRealm(s, rid);
    const want = expected(culture, faith, government && government.id);
    const own = Object.assign({}, s, {
      realms:Object.assign({}, s.realms, { player:Object.assign({}, realm, { religion:faith }) }),
      chars:Object.assign({}, s.chars, { east_probe:{ id:'east_probe', culture:culture, religion:faith } }),
      player:Object.assign({}, s.player, { charId:'east_probe' })
    });
    const sworn = Object.assign({}, s, { player:Object.assign({}, s.player, { liege:rid }) });
    const council = eastern(FB.periodInstitution(own, 'council'));
    const assembly = eastern(FB.periodInstitution(sworn, 'assembly'), ['west_wiec', 'west_thing']);
    if (input.named.indexOf(rid) >= 0) named[rid] = council;
    if (council) courts++;
    if (assembly && assembly.indexOf('east_') === 0) assemblies++;
    if (council !== want.council || assembly !== want.assembly) {
      problems.push(rid + ' (' + culture + '/' + faith + ') has ' + council + ' and ' + assembly);
    }
  });
  return { bookmark:s.start.id, year:year, courts:courts, assemblies:assemblies, named:named,
    faults:[].concat(FB.institutionRuleFaults(FBDATA), FB.councilEligibilityFaults(FBDATA),
      FB.periodInstitutionFaults(FBDATA)),
    problems:problems.slice(0, 20) };
}

Object.keys(DATES).forEach(function (date) {
  test(date + ' eastern rulers and lieges are offered their period council and assembly',
    async function ({ page }, testInfo) {
      await useReviewStartRules(page);
      await beginBookmark(page, testInfo, date);
      const run = await page.evaluate(walkDate, { named:Object.keys(DATES[date]) });
      expect(run.bookmark).toBe(date);
      expect(run.faults, 'every row validates against this date’s catalogue').toEqual([]);
      expect(run.problems).toEqual([]);
      expect(run.named).toEqual(DATES[date]);
      expect(run.courts, 'eastern courts on this date').toBeGreaterThan(0);
      if (run.year >= 650) expect(run.assemblies, 'eastern lieges with an assembly').toBeGreaterThan(0);
    });
});

/* Begins a campaign from a seed code, paused and quiet. */
async function beginCode(page, testInfo, bookmarkId, code) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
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
  expect(await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = false;
    FB.game.uiPrefs.hideTips = true;
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    FB.state.eventQueue = [];
    return FB.state.start.id;
  })).toBe(bookmarkId);
}

/* Public administrations fill public offices and seat no council, so the
   court offices are proven on a crowned emperor under territorial rule. */
test('a crowned eastern emperor’s start opens the Byzantine court offices',
  async function ({ page }, testInfo) {
    await beginCode(page, testInfo, '1204',
      'LASKARIS-1204-laskaris_1204-nicaea-m-Theodore_Laskaris');
    const court = await page.evaluate(function () {
      const s = FB.state;
      const form = FB.governments.forRealm(s, 'player');
      const council = FB.councilEnsure(s);
      const period = FB.periodInstitution(s, 'council');
      return {
        form:form && form.id,
        period:period && period.id,
        authority:council && council.authority,
        offices:FB.councilSeats(s).map(function (seat) {
          return seat.id + ':' + FB.councilSeatName(s, seat.id);
        })
      };
    });
    expect(court).toEqual({ form:'territorial', period:'east_byzantine_court', authority:65,
      offices:['seneschal:Logothete of the Genikon', 'constable:Domestic of the Schools',
        'treasurer:Eparch of the City', 'almoner:Synkellos', 'chamberlain:Logothete of the Course'] });
  });

test('a seeded council session keeps its officers and uses the declared boyar seats and authority',
  async function ({ page }, testInfo) {
    await beginCode(page, testInfo, '867', 'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I');
    const run = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      function land(pid) { const county = FB.world.byId[pid]; return !!county && !county.wasteland; }
      (p.provs || []).filter(function (pid) { return land(pid) && pid !== p.provinceId; }).sort()
        .slice(-3).forEach(function (pid) { if (p.provs.length > 2) FB.grantCounty(s, pid); });
      FB.councilEnsure(s);
      const before = Object.assign({}, s.council.seats);
      const customary = { authority:s.council.authority, period:FB.periodInstitution(s, 'council') };

      /* The crown passes to an Orthodox Slav: the same officers take the
         boyar offices. */
      function rule(culture, faith) {
        s.chars[p.charId].culture = culture;
        s.chars[p.charId].religion = faith;
        if (s.realms.player) s.realms.player.religion = faith;
      }
      rule('slavic', 'orthodox');
      const members = FB.councilMembers(s);
      members.forEach(function (member) {
        FB.adjustStanding(s, { kind:'realm', id:member.rid }, 40, 'test');
      });
      const bonus = {}, declared = {}, amounts = { tax:0.10, levy:0.12, build:0.12, piety:1, plot:0.08 };
      FB.councilSeats(s).forEach(function (seat) {
        bonus[seat.bonusKey] = FB.councilBonus(s, seat.bonusKey);
        declared[seat.bonusKey] = before[seat.id] ? amounts[seat.bonusKey] : 0;
      });
      const kept = members.every(function (member) { return before[member.seat.id] === member.rid; });
      const offices = members.map(function (member) { return FB.councilSeatName(s, member.seat.id); });

      /* A new council starts and drifts under the period's rules. */
      delete s.council;
      const fresh = FB.councilEnsure(s).authority;
      s.council.authority = 80;
      FB.councilYearly(s);
      const fallen = s.council.authority;
      s.council.authority = 30;
      FB.councilYearly(s);
      const risen = s.council.authority;

      rule('greek', 'orthodox');
      delete s.council;
      return { customary:customary, members:members.length, kept:kept, offices:offices, bonus:bonus,
        declared:declared, authority:[fresh, fallen, risen], byzantine:FB.councilEnsure(s).authority };
    });
    expect(run.customary).toEqual({ authority:60, period:null });
    expect(run.members, 'vassals sit on the council').toBeGreaterThanOrEqual(3);
    expect(run.kept, 'every holder keeps the same seat id').toBe(true);
    expect(run.offices.slice(0, 3)).toEqual(['Logofet', 'Kavkhan', 'Protovestiary']);
    expect(run.bonus).toEqual(run.declared);
    expect(run.bonus.levy).toBeCloseTo(0.12, 6);
    expect(run.authority, 'start, yearly fall towards 45 and yearly rise').toEqual([50, 78, 31]);
    expect(run.byzantine).toBe(65);
  });

/* Runs in the page on a fresh 1066 campaign: the player is sworn as a count
   to the prince of Kiev, the veche sits, a redress motion is called and the
   crown bloc alone opposes it. */
function veche(declared) {
  const s = FB.state, p = s.player;
  p.tier = 4;
  p.liege = 'kiev_1066';
  p.gold = 500;
  s.eventQueue = [];
  const period = FB.periodInstitution(s, 'assembly');
  const out = { period:period && period.id, active:FB.parliamentActive(s),
    weights:FB.parliamentBlocWeights(s) };
  FB.parliamentEnsure(s);
  const candidates = FB.parliamentSessionCandidates(s);
  for (let year = 0; year < 40 && !s.eventQueue.length; year++) FB.parliamentYearly(s);
  out.session = s.eventQueue.length === 1 && candidates.indexOf(s.eventQueue[0].id) >= 0;
  s.eventQueue = [];
  out.begun = FB.parliamentBeginMotion(s, 'redress');
  if (!out.begun) return out;
  const pending = s.politics.pendingMotion;
  FB.politicalMotionForecast(s, 'redress').blocs.forEach(function (bloc) {
    pending.pledges[bloc.id] = bloc.archetypeId === 'crown' ? 'oppose' : 'support';
  });
  const forecast = FB.politicalMotionForecast(s, 'redress');
  const tally = FB.parliamentWeightedTally(s, forecast);
  let support = 0, total = 0, weighted = 0;
  forecast.blocs.forEach(function (bloc) {
    const listed = Object.prototype.hasOwnProperty.call(declared, bloc.archetypeId);
    const weight = listed ? declared[bloc.archetypeId] : 1;
    if (listed && bloc.influence > 0) weighted++;
    total += bloc.influence * weight;
    if (bloc.posture === 'support') support += bloc.influence * weight;
  });
  out.weighted = weighted > 0;
  out.tally = [tally.supportWeight, tally.totalWeight];
  out.declared = [support, total];
  out.called = !!FB.parliamentCallVote(s);
  out.passed = pending.result && pending.result.passed;
  out.declaredPass = support > total / 2;
  return out;
}

function expectSitting(run, weights) {
  expect(run.period).toBe('east_veche');
  expect(run.active, 'the count sits in the assembly').toBe(true);
  expect(run.weights).toEqual(weights);
  expect(run.session, 'the assembly is summoned').toBe(true);
  expect(run.begun).toBe(true);
  expect(run.weighted, 'a bloc with a declared weight sits').toBe(true);
  expect(run.tally).toEqual(run.declared);
  expect(run.called).toBe(true);
  expect(run.passed).toBe(run.declaredPass);
}

test('a seeded veche session is tallied with its declared bloc weights',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await beginBookmark(page, testInfo, '1066');
    const weights = { mercantile:2, crown:0.5 };
    expectSitting(await page.evaluate(veche, weights), weights);
  });

/* A second configuration: the Rus court row opens a one-seat town council
   instead, and the veche weighs the crown bloc heavily. */
const MOD = {
  name:'Town council of Rus',
  periodCouncils:{
    probe_town_council:{ name:'Town Council', rules:'probe_town_rules', seats:{
      seneschal:{ name:'Posadnik', desc:'+9% taxes while the holder serves', bonusKey:'tax',
        bonusAmount:0.09, holderEligibility:'direct_vassal' }
    } }
  },
  institutionRules:{
    probe_town_rules:{ institution:'council', balance:{ councilAuthorityStart:30 } },
    east_veche_rules:{ institution:'estates', blocWeights:{ crown:3 } }
  },
  institutionAvailability:{
    east_rus_council:{ institution:'probe_town_council', kind:'council', cultures:['rus'] }
  }
};

test('a JSON mod replaces an East council and the veche’s weights',
  async function ({ page }, testInfo) {
    await useReviewStartRules(page);
    await openGameWithMods(page, testInfo, [JSON.stringify(MOD)]);
    await beginBookmarkFromTitle(page, '1066');
    const weights = { crown:3 };
    expectSitting(await page.evaluate(veche, weights), weights);
    const court = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      s.chars[p.charId].culture = 'rus';
      s.chars[p.charId].religion = 'orthodox';
      p.tier = 6;
      p.liege = null;
      /* The household start holds no realm yet: crown it. */
      FB.foundPlayerRealm(s);
      const period = FB.periodInstitution(s, 'council');
      delete s.council;
      return { period:period && period.id,
        offices:FB.councilSeats(s).map(function (seat) { return FB.councilSeatName(s, seat.id); }),
        authority:FB.institutionValue(s, 'council', 'player', 'councilAuthorityStart') };
    });
    expect(court).toEqual({ period:'probe_town_council', offices:['Posadnik'], authority:30 });
  });
