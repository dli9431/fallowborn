'use strict';
/* Economy as data: the South period councils and assemblies. The rows
   validate and survive a JSON mod import; in every start each Muslim,
   Sasanian and Ethiopian realm opens its council and assembly through the
   availability rows with the declared vote weights; a king seats vassals in
   the offices of each South court in turn; and a seeded Estates session under
   a Muslim liege tallies a vote with the majlis weights. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/council.js',
  'js/parliament.js',
  'js/politics.js',
  'js/mods.js',
  'data/institution_rules.js',
  'data/councils_south.js',
  'data/systems.js',
  'data/cultures.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { activateBookmark } = require('../support/shared-page');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

const COUNCILS = ['islamic_diwan', 'fatimid_diwan', 'sasanian_offices', 'ethiopian_court'];
const ASSEMBLIES = ['islamic_majlis', 'sasanian_grandees', 'ethiopian_gathering'];
const AVAILABILITY = ['south_fatimid_council', 'south_fatimid_shia_council', 'south_diwan_council',
  'south_sasanian_council', 'south_ethiopian_council', 'south_majlis_assembly',
  'south_sasanian_assembly', 'south_ethiopian_assembly'];
const RULES = ['islamic_majlis_vote', 'sasanian_grandees_vote', 'ethiopian_gathering_vote'];
const KINDS = ['muslim_jurist', 'mazdean_priest'];
const WEIGHTS = {
  islamic_majlis:{ crown:1.5, magnate:1, mercantile:1, independent:0.5 },
  sasanian_grandees:{ crown:1, magnate:1.75, mercantile:0.5, independent:0.75 },
  ethiopian_gathering:{ crown:1.5, magnate:1.25, mercantile:0.5, independent:0.75 }
};
const SEATS = ['seneschal', 'constable', 'treasurer', 'almoner', 'chamberlain'];
const DIWAN = ['Wazir', 'Sahib al-shurta', 'Katib', 'Qadi', 'Hajib'];
const FATIMID = ['Wazir', 'Amir al-juyush', 'Sahib bayt al-mal', 'Qadi al-qudat', 'Sahib al-bab'];
const SASANIAN = ['Wuzurg framadar', 'Eran-spahbed', 'Wastryoshan salar', 'Mowbedan mowbed',
  'Darigbed'];
const ETHIOPIAN = ['Bitwoded', 'Ras', 'Bajerond', 'Aqabe sa’at', 'Azaj'];

/* The South councils each start must open for at least one of its realms. */
const DATES = {
  '451':['sasanian_offices', 'ethiopian_court'],
  '476':['sasanian_offices', 'ethiopian_court'],
  '493':['sasanian_offices', 'ethiopian_court'],
  '568':['sasanian_offices', 'ethiopian_court'],
  '634':['sasanian_offices', 'ethiopian_court', 'islamic_diwan'],
  '711':['islamic_diwan'],
  '800':['islamic_diwan'],
  '867':['islamic_diwan'],
  '1066':['islamic_diwan', 'fatimid_diwan'],
  '1096':['islamic_diwan', 'fatimid_diwan'],
  '1204':['islamic_diwan'],
  '1241':['islamic_diwan']
};

test('every South council, assembly and availability row validates and imports',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (ids) {
      function pick(table, names) {
        const out = {};
        names.forEach(function (id) { if (table[id]) out[id] = table[id]; });
        return out;
      }
      const mod = JSON.parse(JSON.stringify({ name:'South councils',
        periodCouncils:pick(FBDATA.periodCouncils, ids.councils),
        periodAssemblies:pick(FBDATA.periodAssemblies, ids.assemblies),
        institutionAvailability:pick(FBDATA.institutionAvailability, ids.availability),
        institutionRules:pick(FBDATA.institutionRules, ids.rules),
        councilEligibility:pick(FBDATA.councilEligibility, ids.kinds) }));
      const before = JSON.stringify(FBDATA.periodCouncils);
      return {
        counts:[mod.periodCouncils, mod.periodAssemblies, mod.institutionAvailability,
          mod.institutionRules, mod.councilEligibility].map(function (table) {
          return Object.keys(table).length;
        }),
        faults:FB.institutionRuleFaults(FBDATA).concat(FB.councilEligibilityFaults(FBDATA),
          FB.periodInstitutionFaults(FBDATA)),
        mod:FB.mods.validate(mod),
        pure:JSON.stringify(FBDATA.periodCouncils) === before,
        seats:ids.councils.map(function (id) { return Object.keys(FBDATA.periodCouncils[id].seats); })
      };
    }, { councils:COUNCILS, assemblies:ASSEMBLIES, availability:AVAILABILITY, rules:RULES,
      kinds:KINDS });
    expect(result.counts).toEqual([COUNCILS.length, ASSEMBLIES.length, AVAILABILITY.length,
      RULES.length, KINDS.length]);
    expect(result.faults).toEqual([]);
    expect(result.mod).toEqual([]);
    expect(result.pure).toBe(true);
    /* The core seat ids are what keeps a saved holder in the matching office. */
    COUNCILS.forEach(function (id, i) { expect(result.seats[i], id).toEqual(SEATS); });
  });

/* Runs in the page on an observed world of one start. Every realm is read in
   turn as the player's own (the council) and as the player's liege (the
   assembly), with only the South availability rows in force. */
function walkDate(input) {
  FB.game.pending = { bookmarkId:input.date, seed:'COUNCILSOUTH' + input.date };
  FB.game.startObserve();
  FB.game.setPaused(true);
  const s = FB.state, me = s.chars[s.player.charId];
  const table = FBDATA.institutionAvailability, only = {};
  input.availability.forEach(function (id) { only[id] = table[id]; });
  FBDATA.institutionAvailability = only;
  function family(faith, root) {
    const seen = {};
    let id = faith;
    while (id && !seen[id]) {
      if (id === root) return true;
      seen[id] = true;
      const def = FB.religionOf(id, s);
      id = def && (def.parent || def.group);
    }
    return false;
  }
  function expected(faith, culture) {
    if (family(faith, 'muslim')) {
      const year = s.date.year;
      const fatimid = year <= 1171 && (faith === 'ismaili_fatimid' && year >= 909 ||
        faith === 'shia' && culture === 'arabic' && year >= 1096);
      return [fatimid ? 'fatimid_diwan' : 'islamic_diwan', 'islamic_majlis'];
    }
    if (family(faith, 'zoroastrian') && culture === 'persian') {
      return ['sasanian_offices', 'sasanian_grandees'];
    }
    if (culture === 'abyssinian' || culture === 'aksumite_476') {
      return ['ethiopian_court', 'ethiopian_gathering'];
    }
    return null;
  }
  const out = { bookmark:s.start.id, councils:{}, problems:[] };
  const culture0 = me.culture;
  try {
    Object.keys(s.realms).sort().forEach(function (rid) {
      const realm = s.realms[rid];
      if (rid === 'player' || !realm.alive || !realm.ruler) return;
      const ruler = FB.realmRulerCharacterSnapshot(s, rid);
      const culture = ruler && ruler.culture || realm.ruler.culture;
      const faith = FB.realmReligionId(s, rid);
      const want = expected(faith, culture);
      s.player.liege = rid;
      const assembly = FB.periodInstitution(s, 'assembly');
      const weights = FB.parliamentBlocWeights(s);
      me.culture = culture;
      s.realms.player = Object.assign({}, realm, { id:'player', liege:null, religion:faith });
      const council = FB.periodInstitution(s, 'council');
      delete s.realms.player;
      me.culture = culture0;
      s.player.liege = null;
      const got = [council && council.id, assembly && assembly.id];
      if (!want) {
        if (got[0] || got[1]) out.problems.push(rid + ' ' + faith + ' ' + culture + ' opened ' + got);
        return;
      }
      out.councils[want[0]] = (out.councils[want[0]] || 0) + 1;
      if (got[0] !== want[0] || got[1] !== want[1] ||
          JSON.stringify(weights) !== JSON.stringify(input.weights[want[1]])) {
        out.problems.push(rid + ' ' + faith + ' ' + culture + ' wanted ' + want + ' got ' + got +
          ' ' + JSON.stringify(weights));
      }
    });
  } finally {
    FBDATA.institutionAvailability = table;
    FB.state = null;
    FB.game.toTitle();
  }
  return out;
}

[['451', '476'], ['493', '568'], ['634', '711'], ['800', '867'], ['1066', '1096'],
  ['1204', '1241']].forEach(function (dates) {
  test('South realms open their council and assembly in ' + dates.join(' and '),
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser walks the worlds.');
      await openGame(page, testInfo);
      const problems = [];
      for (const date of dates) {
        await page.evaluate(function (id) { FBDATA.bookmarks[id].hidden = false; }, date);
        await activateBookmark(page, date);
        const result = await page.evaluate(walkDate, { date:date, availability:AVAILABILITY,
          weights:WEIGHTS });
        if (result.bookmark !== date) problems.push(date + ' began ' + result.bookmark);
        result.problems.forEach(function (text) { problems.push(date + ' ' + text); });
        DATES[date].forEach(function (id) {
          if (!result.councils[id]) problems.push(date + ' has no realm for ' + id);
        });
      }
      expect(problems).toEqual([]);
    });
});

test('a king seats vassals in each South court and keeps a saved holder in office',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await beginBookmark(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], year = s.date.year;
      /* An Arab Muslim king on the era's ordinary government. */
      p.tier = 6;
      p.liege = null;
      p.provs = [p.provinceId];
      me.culture = 'arabic';
      me.religion = 'sunni';
      FB.foundPlayerRealm(s);
      const sworn = Object.keys(s.realms).sort().filter(function (rid) {
        return rid !== 'player' && s.realms[rid].alive && s.realms[rid].ruler;
      }).slice(0, 6);
      sworn.forEach(function (rid) {
        s.realms[rid].liege = 'player';
        s.realms[rid].religion = 'sunni';
      });
      FB.invalidateRealmCache();
      /* A council seated before these rows: the holder sits under the core id. */
      const saved = sworn[5];
      s.council = { authority:80, seats:{ seneschal:saved } };
      FB.adjustStanding(s, { kind:'realm', id:saved }, 100, 'test');
      function read() {
        FB.councilEnsure(s);
        const opened = FB.periodInstitution(s, 'council');
        return {
          opened:opened && opened.id,
          names:FB.councilSeats(s).map(function (seat) { return FB.councilSeatName(s, seat.id); }),
          kept:s.council.seats.seneschal === saved
        };
      }
      const out = { diwan:read() };
      out.filled = FB.councilMembers(s).map(function (m) { return m.seat.id; });
      out.tax = FB.councilBonus(s, 'tax');
      const qadi = FB.councilSeat('almoner', s), wazir = FB.councilSeat('seneschal', s);
      const stranger = s.council.seats.almoner;
      s.realms[stranger].religion = 'nicene';
      out.qadi = [FB.councilHolderEligible(s, qadi, stranger, false),
        FB.councilHolderEligible(s, wazir, stranger, false)];
      s.realms[stranger].religion = 'shia';
      out.qadi.push(FB.councilHolderEligible(s, qadi, stranger, false));
      FB.councilYearly(s);
      out.authority = s.council.authority;
      function as(culture, faith, date) {
        me.culture = culture;
        me.religion = faith;
        s.realms.player.religion = faith;
        s.realms.player.ruler.culture = culture;
        s.date.year = date;
        return read();
      }
      out.fatimid = as('arabic', 'ismaili_fatimid', 1066);
      out.sasanian = as('persian', 'zoroastrian_sasanian_476', year);
      out.ethiopian = as('abyssinian', 'miaphysite', year);
      as('arabic', 'sunni', year);
      FB.ui.showCouncil();
      return out;
    });
    expect(result.diwan).toEqual({ opened:'islamic_diwan', names:DIWAN, kept:true });
    expect(result.filled).toEqual(SEATS);
    expect(result.tax).toBeCloseTo(0.1, 6);
    expect(result.qadi, 'the qadi needs a Muslim vassal; the wazir does not').toEqual([false, true, true]);
    expect(result.authority).toBe(78);
    expect(result.fatimid).toEqual({ opened:'fatimid_diwan', names:FATIMID, kept:true });
    expect(result.sasanian).toEqual({ opened:'sasanian_offices', names:SASANIAN, kept:true });
    expect(result.ethiopian).toEqual({ opened:'ethiopian_court', names:ETHIOPIAN, kept:true });
    for (const name of DIWAN) await expect(page.locator('#genmodal')).toContainText(name);
  });

test('a seeded session under a Muslim liege votes with the majlis weights',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the campaign.');
    await beginBookmark(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      p.tier = 4;
      p.gold = 1000;
      /* The Muslim realm with the most sworn lords whose Estates still sit. */
      const lieges = Object.keys(s.realms).filter(function (rid) {
        const realm = s.realms[rid];
        if (rid === 'player' || !realm.alive || !realm.ruler ||
            FB.realmReligionId(s, rid) !== 'sunni') return false;
        p.liege = rid;
        return FB.systemEnabled(s, 'estates') && FB.parliamentActive(s);
      }).sort(function (a, b) {
        return FB.realmDirectVassals(s, b).length - FB.realmDirectVassals(s, a).length ||
          (a < b ? -1 : a > b ? 1 : 0);
      });
      if (!lieges.length) return { liege:null };
      p.liege = lieges[0];
      p.provinceId = s.realms[p.liege].capital;
      const out = { liege:p.liege, assembly:FB.periodInstitution(s, 'assembly').id,
        weights:FB.parliamentBlocWeights(s) };
      FB.parliamentEnsure(s);
      s.eventQueue = [];
      const agendas = FB.parliamentSessionCandidates(s);
      for (let year = 0; year < 40 && !s.eventQueue.length; year++) FB.parliamentYearly(s);
      out.session = !!s.eventQueue.length && agendas.indexOf(s.eventQueue[0].id) >= 0;
      s.eventQueue = [];
      const motion = FB.policyList(s).map(function (entry) { return entry.id; }).filter(function (id) {
        return FB.parliamentMotionStatus(s, id).ready;
      })[0];
      out.begun = !!motion && FB.parliamentBeginMotion(s, motion);
      if (!out.begun) return out;
      const pending = s.politics.pendingMotion;
      FB.politicalMotionForecast(s, motion).blocs.forEach(function (bloc) {
        pending.pledges[bloc.id] = bloc.archetypeId === 'crown' ? 'support' : 'oppose';
      });
      const forecast = FB.politicalMotionForecast(s, motion);
      const tally = FB.parliamentWeightedTally(s, forecast);
      let support = 0, total = 0, plain = 0;
      forecast.blocs.forEach(function (bloc) {
        const w = out.weights[bloc.archetypeId] === undefined ? 1 : out.weights[bloc.archetypeId];
        plain += bloc.influence;
        total += bloc.influence * w;
        if (bloc.posture === 'support') support += bloc.influence * w;
      });
      out.tally = [tally.supportWeight, tally.totalWeight];
      out.declared = [support, total];
      out.weighted = total !== plain;
      FB.parliamentCallVote(s);
      out.passed = pending.result.passed === (support > total / 2);
      out.queued = s.eventQueue.length > 0;
      return out;
    });
    expect(result.liege, 'a Muslim realm with sitting Estates').not.toBeNull();
    expect(result.assembly).toBe('islamic_majlis');
    expect(result.weights).toEqual(WEIGHTS.islamic_majlis);
    expect(result.session, 'a yearly session raises an agenda').toBe(true);
    expect(result.begun).toBe(true);
    expect(result.tally).toEqual(result.declared);
    expect(result.weighted, 'the weights change the count').toBe(true);
    expect(result.passed).toBe(true);
    expect(result.queued).toBe(true);
  });
