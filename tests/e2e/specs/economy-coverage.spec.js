'use strict';
/* Economy as data: the coverage sweep. The assembled council, assembly, tax,
   market and supply rows validate together and name no missing id; then every
   start date is opened and every living realm is read for its period council
   and assembly, tax sources and supply tradition, and every county for its
   endowments. A realm that a regional table leaves out is a listed gap with
   its reason; an unlisted one fails. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/institution_rules.js',
  'data/councils_west.js',
  'data/councils_east.js',
  'data/councils_south.js',
  'data/tax_sources.js',
  'data/taxes_west.js',
  'data/taxes_east.js',
  'data/taxes_south.js',
  'data/market_profiles.js',
  'data/supply_traditions.js',
  'data/systems.js',
  'js/council.js',
  'js/parliament.js',
  'js/treasury.js',
  'js/market.js',
  'js/logistics.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { activateBookmark } = require('../support/shared-page');

test.describe.configure({ mode:'parallel' });

const DATES = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
/* Each date's own world, and the optional 1066 island world that seats
   Iceland. */
const WORLDS = DATES.map(function (date) { return { name:date, date:date }; })
  .concat([{ name:'1066 islands', date:'1066', revision:'north_atlantic_v1' }]);
const RELEASED = ['867', '1066'];

const ROOTS = ['institutionRules', 'councilEligibility', 'institutionEffects', 'periodCouncils',
  'periodAssemblies', 'institutionAvailability', 'taxSources', 'extraordinaryLevies',
  'supplyTraditions', 'supplyDepots', 'marketTerrainOutput', 'marketDemandProfiles',
  'marketShocks', 'marketEndowmentWorlds'];

/* The intended gaps. Each list may shrink but not grow: a people the sweep
   meets outside it fails, and needs either a row or an entry with its reason.
   A ruler who matches no row keeps the customary council, Estates, revenue
   and supply. */

/* No period council for a ruler whose government holds the royal council,
   written culture/faith. */
const COUNCIL_GAPS = [].concat(
  /* From 650 the Anglo-Saxon, Norse and Celtic crowns keep the customary
     royal council; they have period assemblies. */
  ['brezhon/catholic', 'english/catholic', 'gaelic/catholic', 'norse/catholic', 'norse/norse_pagan'],
  /* Past the last year of the Western court row, or (Hungary) a diet without
     a court; each has a period assembly. */
  ['gallo_roman/catholic', 'lombard/catholic', 'magyar/catholic'],
  /* The kurultai rows cover sky worship and the Turkic and Khazar rulers,
     not the older steppe faith of the Avars, Western Turks and Oghurs, nor
     the Alans. */
  ['avar_568/steppe_traditional_476', 'central_steppe_476/steppe_traditional_476',
    'oghuric_476/steppe_traditional_476', 'alan_476/caucasian_traditional_476', 'alan_476/nicene'],
  /* Forest peoples of late antiquity, whom the chiefs' council row for Balts,
     Finns and Sami does not name. */
  ['dnieper_476/woodland_traditional_476', 'vistula_476/woodland_traditional_476'],
  /* Arabia, North Africa, the Nile, the Horn and the Sahel outside Islam and
     the Ethiopian court. */
  ['arabian_476/arabian_traditional_476', 'arabian_476/east_syriac', 'arabian_476/jewish',
    'arabian_476/miaphysite', 'south_arabian_476/jewish', 'south_arabian_476/miaphysite',
    'berber/berber_traditional', 'moorish/berber_traditional', 'moorish/nicene', 'coptic/eastern',
    'nubian/nile_traditional_476', 'nubian/chalcedonian', 'nubian/miaphysite', 'nubian/eastern',
    'horn_coastal_476/horn_traditional_476', 'sahelian_476/sahel_traditional_476',
    'sahelian_476/sahel_local_practice_1241', 'middle_niger_1066/niger_traditional_1066',
    'middle_niger_1066/niger_traditional_1096'],
  /* Central and South Asian courts, which no region authored. */
  ['bactrian_476/buddhist_476', 'bactrian_476/iranian_traditional_476',
    'sogdian_476/sogdian_traditional_476', 'sogdian_476/iranian_traditional_476',
    'chorasmian/zoroastrian', 'makran_476/iranian_traditional_476', 'indus_476/brahmanical_476',
    'sindhi_711/hindu_711', 'khitan_court_1204/buddhist_476'],
  /* A Greek pope, and an East Syriac Persian lord at Edessa. */
  ['greek/catholic', 'persian/eastern']
);

/* No period assembly for a liege whose government holds the Estates, from
   650. Late antique ladders seat no one, so no date before then is counted. */
const ASSEMBLY_GAPS = [].concat(
  /* The East rows give Byzantine lieges no assembly, and the Greek pope of
     711 matches no row. */
  ['greek/orthodox', 'greek/catholic'],
  /* Africa outside Islam and the Ethiopian court. */
  ['berber/berber_traditional', 'coptic/eastern', 'nubian/eastern',
    'sahelian_476/sahel_traditional_476', 'sahelian_476/sahel_local_practice_1241',
    'middle_niger_1066/niger_traditional_1066', 'middle_niger_1066/niger_traditional_1096'],
  /* Asian lieges no region authored, and the Persian lord at Edessa. */
  ['chorasmian/zoroastrian', 'sindhi_711/hindu_711', 'khitan_court_1204/buddhist_476',
    'persian/eastern']
);

/* Cultures with at least one host on the default supply row. The authored
   traditions cover only the steppe, Muslim public administration, the Roman
   annona, Norse and Arab raiding, Frankish carts and Latin supply by sea. */
const DEFAULT_SUPPLY = [
  'alamannic', 'burgundian', 'elbegermanic_476', 'frisian_476', 'gepid', 'gothic', 'langobard_568',
  'lombard', 'north_germanic_476', 'rugian', 'saxon_476', 'suevic', 'vandal',
  'gallo_roman', 'hispano_roman', 'italian', 'basque', 'iberian', 'brezhon', 'brittonic', 'english',
  'gaelic', 'pictish_476',
  'baltic', 'finnic', 'sami', 'slavic', 'rus', 'dnieper_476', 'vistula_476',
  'alan_476', 'avar_568', 'central_steppe_476', 'oghuric_476', 'hunnic_451', 'armenian', 'georgian',
  'abyssinian', 'aksumite_476', 'arabian_476', 'south_arabian_476', 'coptic', 'moorish', 'nubian',
  'horn_coastal_476', 'sahelian_476', 'middle_niger_1066', 'soninke_1066',
  'bactrian_476', 'sogdian_476', 'chorasmian', 'makran_476', 'indus_476', 'sindhi_711', 'persian',
  'khitan_court_1204'
];

/* Peoples with neither a period tax source nor a period levy, who keep the
   customary revenue alone, written culture/faith. No new standing source may
   reach 867 or 1066, and rates and levies were authored only for the fiscal
   customs the three regions name. */
const CUSTOMARY_TAX = [].concat(
  /* Pagan, early and lesser Western peoples the tithe, census, heregeld and
     leidang rows do not name. */
  ['alamannic/germanic_pagan', 'alamannic/catholic', 'elbegermanic_476/germanic_pagan',
    'elbegermanic_476/nicene', 'frisian_476/germanic_pagan', 'saxon_476/germanic_pagan',
    'saxon_476/nicene', 'german/germanic_pagan', 'north_germanic_476/germanic_pagan',
    'norse/germanic_pagan', 'gepid/homoian', 'rugian/homoian', 'langobard_568/germanic_pagan',
    'langobard_568/homoian', 'gallo_roman/catholic', 'hispano_roman/nicene',
    'brittonic/nicene', 'brittonic/insular_traditional_476', 'gaelic/insular_traditional_476',
    'pictish_476/insular_traditional_476', 'italian/slavic_pagan'],
  /* Eastern European peoples outside the Byzantine, Rus, Bulgarian and
     steppe customs. */
  ['slavic/catholic', 'slavic/slavic_pagan', 'magyar/catholic', 'baltic/baltic_pagan',
    'finnic/baltic_pagan', 'finnic/finnic_traditional_476', 'finnic/slavic_pagan',
    'sami/baltic_pagan', 'sami/finnic_traditional_476', 'sami/norse_pagan',
    'dnieper_476/woodland_traditional_476', 'vistula_476/woodland_traditional_476',
    'vistula_476/baltic_pagan', 'vistula_476/germanic_pagan',
    'hunnic_451/hunnic_court_practices_451'],
  /* The Caucasus and the Alans. */
  ['alan_476/nicene', 'alan_476/caucasian_traditional_476', 'armenian/eastern', 'armenian/orthodox',
    'georgian/caucasian_traditional_476', 'georgian/caucasian_christian_476', 'georgian/orthodox'],
  /* Arabia and Africa outside the South customs. */
  ['arabian_476/arabian_traditional_476', 'arabian_476/east_syriac', 'arabian_476/jewish',
    'arabian_476/miaphysite', 'south_arabian_476/jewish', 'south_arabian_476/miaphysite',
    'berber/berber_traditional', 'moorish/berber_traditional', 'moorish/nicene', 'coptic/eastern',
    'nubian/nile_traditional_476', 'nubian/chalcedonian', 'nubian/miaphysite', 'nubian/eastern',
    'horn_coastal_476/horn_traditional_476', 'sahelian_476/sahel_traditional_476',
    'sahelian_476/sahel_local_practice_1241', 'middle_niger_1066/niger_traditional_1066',
    'middle_niger_1066/niger_traditional_1096', 'soninke_1066/ghana_local_practice_1066',
    'soninke_1066/ghana_local_practice_1096'],
  /* Persian and Asian courts past the Sasanian rows' era or never named. */
  ['persian/zoroastrian', 'persian/eastern', 'persian/tengri', 'turkic/buddhist_711',
    'bactrian_476/buddhist_476', 'bactrian_476/iranian_traditional_476',
    'sogdian_476/sogdian_traditional_476', 'sogdian_476/iranian_traditional_476',
    'chorasmian/zoroastrian', 'makran_476/iranian_traditional_476', 'indus_476/brahmanical_476',
    'sindhi_711/hindu_711', 'khitan_court_1204/buddhist_476']
);

/* Runs in the page: every economy validator over the current catalogue. */
function rowFaults() {
  const out = [], own = Object.prototype.hasOwnProperty, owners = {};
  function add(list) { out.push.apply(out, list); }
  add(FB.institutionRuleFaults(FBDATA));
  add(FB.councilEligibilityFaults(FBDATA));
  add(FB.periodInstitutionFaults(FBDATA));
  Object.keys(FBDATA.institutionEffects).forEach(function (id) {
    const row = FBDATA.institutionEffects[id];
    const name = row && typeof row.handler === 'string' ? row.handler : id;
    if (!own.call(owners, name)) owners[name] = id;
    add(FB.institutionEffectFaults(id, row, FBDATA, owners));
  });
  add(FB.taxSourceFaults(FBDATA));
  add(FB.supplyTraditionFaults(FBDATA));
  add(FB.marketContentFaults(FBDATA));
  add(FB.institutionBalanceFaults(FBDATA.balance));
  add(FB.revenueBalanceFaults(FBDATA.balance, FBDATA.marketGoods));
  add(FB.marketProfileBalanceFaults(FBDATA.balance, FBDATA.marketGoods));
  add(FB.supplyBalanceFaults(FBDATA.balance));
  return out;
}

test('the assembled economy rows validate together and name no missing id',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the content.');
    await openGame(page, testInfo);
    expect(await page.evaluate(rowFaults)).toEqual([]);
    const result = await page.evaluate(function (input) {
      const own = Object.prototype.hasOwnProperty;
      const out = { missing:[], unreachable:[], untagged:{} };
      const candidate = { name:'Assembled economy rows' };
      input.roots.forEach(function (root) { candidate[root] = FBDATA[root]; });
      const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
      out.imported = FB.mods.validate(JSON.parse(JSON.stringify(candidate)));
      out.pure = JSON.stringify([JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()]) ===
        JSON.stringify(before);

      /* Endowments, county by county, in every world. */
      const counties = {}, tagged = {}, world = FB.world;
      input.dates.forEach(function (id) {
        const byId = {};
        FB.bookmark(id).provinces.forEach(function (p) {
          counties[p.id] = true;
          if (!p.wasteland) byId[p.id] = p;
        });
        // The lookup reads only the county records of the world it is asked about.
        FB.world = { byId:byId };
        tagged[id] = {};
        Object.keys(byId).forEach(function (pid) {
          tagged[id][pid] = FB.marketEndowments({ start:{ id:id } }, pid).tags.length;
        });
      });
      FB.world = world;
      out.endowed = input.dates.map(function (id) {
        return Object.keys(tagged[id]).filter(function (pid) { return tagged[id][pid]; }).length;
      });
      input.dates.forEach(function (id) {
        const bare = Object.keys(tagged[id]).filter(function (pid) {
          return !tagged[id][pid] && tagged['867'][pid];
        }).sort();
        if (bare.length) out.untagged[id] = bare;
      });

      /* Ids the validators leave open: county places and terrain names. */
      function county(at, pid) { if (!counties[pid]) out.missing.push(at + ' county ' + pid); }
      Object.keys(FBDATA.marketShocks).forEach(function (id) {
        (FBDATA.marketShocks[id].places || []).forEach(function (pid) {
          county('marketShocks.' + id, pid);
        });
      });
      Object.keys(FBDATA.marketEndowmentWorlds).forEach(function (id) {
        Object.keys(FBDATA.marketEndowmentWorlds[id].counties || {}).forEach(function (pid) {
          county('marketEndowmentWorlds.' + id, pid);
        });
      });
      const terrains = FBDATA.balance.marketTerrainBaseOutput;
      function terrain(at, id) { if (!own.call(terrains, id)) out.missing.push(at + ' terrain ' + id); }
      Object.keys(FBDATA.marketTerrainOutput).forEach(function (id) {
        terrain('marketTerrainOutput', id);
      });
      Object.keys(FBDATA.supplyTraditions).forEach(function (id) {
        const row = FBDATA.supplyTraditions[id];
        Object.keys(row.forage || {}).forEach(function (name) {
          terrain('supplyTraditions.' + id, name);
        });
        (row.pasture && row.pasture.terrains || []).forEach(function (name) {
          terrain('supplyTraditions.' + id, name);
        });
      });

      /* Levies and the deeds that reach them. */
      const reached = {};
      Object.keys(FBDATA.deedRoutines).forEach(function (id) {
        const routine = FBDATA.deedRoutines[id];
        if (routine.operation !== 'extraordinary_levy') return;
        if (!own.call(FBDATA.extraordinaryLevies, routine.extraordinaryLevy))
          out.missing.push('deedRoutines.' + id + ' levy ' + routine.extraordinaryLevy);
        const deed = FBDATA.deeds.filter(function (row) { return row.id === id; })[0];
        if (!deed) { out.missing.push('deedRoutines.' + id + ' deed'); return; }
        reached[routine.extraordinaryLevy] = true;
        (deed.visibility && deed.visibility.bookmarksAny || []).forEach(function (date) {
          if (!own.call(FBDATA.bookmarks, date)) out.missing.push('deeds.' + id + ' bookmark ' + date);
        });
      });
      Object.keys(FBDATA.extraordinaryLevies).forEach(function (id) {
        if (!reached[id]) out.unreachable.push('extraordinaryLevies.' + id);
      });
      /* A period council or assembly no availability row opens. */
      const opened = {};
      Object.keys(FBDATA.institutionAvailability).forEach(function (id) {
        const row = FBDATA.institutionAvailability[id];
        opened[row.kind + ' ' + row.institution] = true;
      });
      [['council', FBDATA.periodCouncils], ['assembly', FBDATA.periodAssemblies]].forEach(function (pair) {
        Object.keys(pair[1]).forEach(function (id) {
          if (!opened[pair[0] + ' ' + id]) out.unreachable.push(pair[0] + ' ' + id);
        });
      });
      return out;
    }, { roots:ROOTS, dates:DATES });
    expect(result.imported).toEqual([]);
    expect(result.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(result.missing).toEqual([]);
    expect(result.unreachable).toEqual([]);
    result.endowed.forEach(function (count, i) {
      expect(count, DATES[i] + ' endowed counties').toBeGreaterThan(150);
    });
    expect(result.untagged, 'counties endowed in 867 and bare elsewhere').toEqual({});
  });

/* Runs in the page on an observed world. Each realm is read as the player's
   own (its council), as the player's liege (the assembly), as a taxpayer and
   as the owner of a host. */
function walkWorld() {
  const s = FB.state, me = s.chars[s.player.charId], governments = s.authority.governments;
  const home = { liege:s.player.liege, charId:s.player.charId, realm:s.realms.player,
    government:governments.player, probe:s.chars.probe };
  const levies = Object.keys(FBDATA.extraordinaryLevies);
  const out = { bookmark:s.start.id, era:FB.campaignEra(s), realms:[], problems:[] };
  const rng = FB.getRngState(), uid = FB.getUidCounter();
  Object.keys(s.realms).sort().forEach(function (rid) {
    const realm = s.realms[rid];
    if (rid === 'player' || !realm.alive) return;
    const ruler = FB.realmRulerCharacterSnapshot(s, rid);
    const culture = ruler && ruler.culture || realm.ruler && realm.ruler.culture || 'none';
    const faith = FB.realmReligionId(s, rid);
    const form = FB.governments.forRealm(s, rid).id;
    const definition = FBDATA.governmentForms[form];
    const disabled = definition.systems && definition.systems.disable || [];
    function keeps(id) {
      return FB.systemEnabled(s, id, { realm:rid }) && disabled.indexOf(id) < 0;
    }
    const row = { rid:rid, culture:culture, faith:faith, form:form,
      strategy:definition.council && definition.council !== 'engine_default'
        ? definition.council : 'royal_council',
      royalCouncil:keeps('royal_council'), estates:keeps('estates') };

    s.player.liege = rid;
    const assembly = FB.periodInstitution(s, 'assembly');
    s.player.liege = home.liege;

    s.realms.player = Object.assign({}, realm, { id:'player', liege:null });
    if (governments[rid]) governments.player = governments[rid];
    else delete governments.player;
    s.chars.probe = { id:'probe', culture:culture, religion:faith };
    s.player.charId = 'probe';
    FB.invalidateRealmCache();
    const council = FB.periodInstitution(s, 'council');
    s.player.charId = home.charId;
    if (home.realm) s.realms.player = home.realm; else delete s.realms.player;
    if (home.government) governments.player = home.government; else delete governments.player;
    if (home.probe) s.chars.probe = home.probe; else delete s.chars.probe;
    FB.invalidateRealmCache();
    row.council = council && council.id;
    row.assembly = assembly && assembly.id;

    const customary = FB.settlementActorFiscal(s, rid, {}).tax;
    const revenue = FB.taxSourceRevenue(s, rid, customary);
    const sources = revenue.lines.map(function (line) { return line.id; });
    if (sources.indexOf('customary_revenue') < 0 || !isFinite(revenue.total) ||
        revenue.lines.some(function (line) { return !isFinite(line.amount); }))
      out.problems.push(rid + ' tax sources ' + JSON.stringify(revenue));
    row.total = revenue.total;
    row.customary = customary;
    row.periodTax = sources.length > 1 || levies.some(function (id) {
      return FB.extraordinaryLevyQuote(s, rid, id).days > 0;
    });

    row.supply = FB.armySupplyTradition(s, { realm:rid, units:{}, men:1000 });
    if (!FBDATA.supplyTraditions[row.supply]) out.problems.push(rid + ' supply ' + row.supply);
    out.realms.push(row);
  });
  Object.keys(s.armies || {}).forEach(function (id) {
    const army = s.armies[id];
    if (army && army.men && !FBDATA.supplyTraditions[FB.armySupplyTradition(s, army)])
      out.problems.push('host ' + id + ' resolves no supply tradition');
  });
  if (rng !== FB.getRngState() || uid !== FB.getUidCounter())
    out.problems.push('reading the economy rows drew from the RNG or minted an id');
  if (me !== s.chars[s.player.charId]) out.problems.push('the watched household was not restored');
  return out;
}

WORLDS.forEach(function (entry) {
  test(entry.name + ' realms resolve their economy rows or a listed gap',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser walks the worlds.');
      await openGame(page, testInfo);
      /* The identities a row may name: those the title catalogue carries. A
         people or faith one dated world adds cannot be written into a row. */
      const core = await page.evaluate(function () {
        return { cultures:Object.keys(FBDATA.cultures), faiths:Object.keys(FBDATA.religions) };
      });
      await page.evaluate(function (date) { FBDATA.bookmarks[date].hidden = false; }, entry.date);
      await activateBookmark(page, entry.date, entry.revision);
      await page.evaluate(function (date) {
        FB.bookmark(date).hidden = false;
        FB.game.pending = { bookmarkId:date, seed:'ECONOMYSWEEP' + date };
        if (FB.game.startObserve() === false) throw new Error('No world for ' + date);
        FB.game.setPaused(true);
      }, entry.date);
      expect.soft(await page.evaluate(rowFaults), 'rows validate in this world').toEqual([]);
      const run = await page.evaluate(walkWorld);
      expect(run.bookmark).toBe(entry.date);
      expect(run.realms.length, 'living realms walked').toBeGreaterThan(10);
      expect.soft(run.problems).toEqual([]);

      const found = { council:{}, assembly:{}, supply:{}, tax:{}, changed:[] };
      let courts = 0, assemblies = 0;
      run.realms.forEach(function (row) {
        const people = row.culture + '/' + row.faith;
        const dated = row.culture !== 'none' && core.cultures.indexOf(row.culture) < 0 ||
          core.faiths.indexOf(row.faith) < 0;
        if (row.council) courts++;
        if (row.assembly) assemblies++;
        /* Listed reasons: a government with its own council; a late antique
           ladder that seats no one in the Estates; a government without
           them; and an identity one dated world alone records. */
        if (!row.council && row.strategy === 'royal_council' && row.royalCouncil && !dated &&
            COUNCIL_GAPS.indexOf(people) < 0) found.council[people + ' ' + row.form] = row.rid;
        if (!row.assembly && run.era !== 'late_antique' && row.estates && !dated &&
            ASSEMBLY_GAPS.indexOf(people) < 0) found.assembly[people + ' ' + row.form] = row.rid;
        if (row.supply === 'customary_supply' && DEFAULT_SUPPLY.indexOf(row.culture) < 0)
          found.supply[row.culture] = row.rid;
        if (!row.periodTax && CUSTOMARY_TAX.indexOf(people) < 0) found.tax[people] = row.rid;
        if (RELEASED.indexOf(entry.date) >= 0 &&
            Math.abs(row.total - row.customary) > 1e-9 * Math.max(1, row.customary))
          found.changed.push(row.rid);
      });
      expect(courts + assemblies, 'realms with a period council or assembly').toBeGreaterThan(0);
      expect.soft(found.council, 'unlisted council gaps').toEqual({});
      expect.soft(found.assembly, 'unlisted assembly gaps').toEqual({});
      expect.soft(found.supply, 'unlisted default supply cultures').toEqual({});
      expect.soft(found.tax, 'unlisted peoples on the customary revenue alone').toEqual({});
      expect(found.changed, '867 and 1066 totals are the customary revenue').toEqual([]);
    });
});
