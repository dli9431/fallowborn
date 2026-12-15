'use strict';
/* Economy as data: typed taxes and levies. Seeded 867 and 1066 seasons with
   wars and hosts in the field keep the fingerprints recorded from the code
   before tax sources existed, with every realm and the player totalling the
   one default source. Two independent JSON mods then add sources and an
   extraordinary levy: a community tithe, a council-consent levy reached
   through a deed and a revised crisis list for a king in 867, and a retuned
   default with era-limited, market and tribute sources and an
   Estates-consent levy for a duke in 1066. Bad rows are rejected without
   changing anything. */
const crypto = require('crypto');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  DATA_SYSTEM_FILES, dataSystemContentRows, keepDataSystemDefaults
} = require('../support/data-system-defaults');
dependsOnRuntime(__filename, DATA_SYSTEM_FILES.concat([
  'index.html',
  'data/tax_sources.js',
  'data/taxes_west.js',
  'data/taxes_east.js',
  'data/taxes_south.js',
  'data/technology.js',
  'js/balance.js',
  'js/lordships.js',
  'js/population.js',
  'js/council.js',
  'js/parliament.js',
  'js/actions.js',
  'js/government_revenue.js',
  'js/treasury.js',
  'js/fiscal.js',
  'js/mods.js',
  'js/save.js',
  'js/day_phases.js'
]));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { useReleasedStartRules } = require('../support/game/released-starts');

test.describe.configure({ mode:'parallel' });

/* The ids this contract adds to the base catalogue. */
const NEW_IDS = {
  taxSources:['customary_revenue'],
  extraordinaryLevies:[],
  techImpactReviews:['typed_tax_sources', 'extraordinary_levies'],
  deedOperations:['extraordinary_levy'],
  balance:['fiscalCrisisConsequences', 'extraordinaryLevyEstatesConsent']
};

/* Fingerprints recorded from the code before tax sources existed (the
   economy-setup season record). */
const PASSES = [['day', 350], ['day', 351], ['day', 352], ['day', 353], ['day', 354], ['day', 355],
  ['day', 356], ['day', 357], ['day', 358], ['day', 359], ['season', 360], ['day', 361]];
function forkSlices(market, armies, armyLogistics, treasuryAccounting, council, realms, player,
  fiscalCrisis, chars, owner, dev) {
  return { market:market, armies:armies, armyLogistics:armyLogistics,
    treasuryAccounting:treasuryAccounting, council:council, realms:realms, player:player,
    fiscalCrisis:fiscalCrisis, chars:chars, owner:owner, dev:dev };
}
const FORK = {
  '867':{ label:'season', turn:361, date:{ year:868, season:0, day:2 }, rng:2781691202, uid:1662,
    hosts:7, aiHosts:6, wars:5, armiesFnv:1945246399,
    slices:forkSlices(3226289993, 3731164769, 3637113241, 122832441, 3448930103, 3396850467,
      550559406, 2759407169, 2202203336, 868625020, 3846711632),
    facts:{ institution:'council', granted:['bath', 'dorset'], playerWar:['mercia', 'gloucester'],
      aiWars:[['abbasid', 'byzantium', 'caesarea'], ['abyssinia', 'makuria', 'soba']],
      members:[['seneschal', 'd_devon'], ['constable', 'd_kent'], ['treasurer', 'd_sussex'],
        ['almoner', 'pv_bath'], ['chamberlain', 'pv_dorset']] },
    passes:PASSES, stateBytes:2543823,
    sha256:'7d7a49d0a36738aa649b7e0424fca79110cb18412854bc6c671d721cc511d6ad' },
  '1066':{ label:'season', turn:361, date:{ year:1067, season:0, day:2 }, rng:254348522, uid:1703,
    hosts:5, aiHosts:4, wars:3, armiesFnv:3037553307,
    slices:forkSlices(547614838, 1810746176, 3720301079, 1788241966, 1996966820, 4012170910,
      3400310430, 634287013, 1118452230, 3793793656, 303307329),
    facts:{ institution:'estates', granted:[], playerWar:['brittany_1066', 'rennes'],
      aiWars:[['abyssinia_1066', 'makuria_1066', 'soba'], ['alania_1066', 'cumans_1066', 'atil']],
      estates:true, liege:'france' },
    passes:PASSES, stateBytes:2769645,
    sha256:'0646ba4c39460b91dfffc49c763f361ece310a272cc7c487742afc87122f0a75' }
};

/* A crowned king who seats a council, and a duke who sits in his liege's
   Estates. */
const SEASONS = [
  { id:'867', institution:'council', code:'ECONOMY-867-aethelred_wessex_867-winchester-m-Æthelred_I' },
  { id:'1066', institution:'estates', code:'ECONOMY-1066-william_1066-rouen-m-William_the_Bastard' }
];

/* Browser-local automation is not part of a save, so the seasons fix it. */
const AUTOMATION = {
  minor:false, major:false, war:false, all:true, style:'first',
  hosts:'manual', hostResupply:true, buySupplies:true, forceSupplies:false,
  supplyTarget:75, build:false, research:false, researchMode:'cheapest'
};

/* Ordinary JSON mod for the 867 king: a community tithe on his own faith's
   people, a heregeld that needs the council's consent and is levied through
   a deed, and a crisis list that spares support until the second stage. */
const MINSTER = JSON.stringify({
  name:'Typed taxes: minster tithe',
  taxSources:{
    e2e_minster_tithe:{ name:'Minster tithe', basis:'community', rate:2,
      community:{ faith:'catholic' }, eligibility:{ holderFaith:'same' },
      support:-3, standing:-2, collectionCost:0.1 }
  },
  extraordinaryLevies:{
    e2e_heregeld:{ name:'Heregeld', days:180, yield:1.5, standing:-5, support:-4, consent:'council' }
  },
  deeds:[
    { id:'e2e_levy_heregeld', handler:'declarative_deed', label:'Levy the heregeld',
      desc:'Ask the shires for a heregeld against the raiders.', order:4805, group:'realm',
      cooldownDays:0, spendsDay:false, visibility:{ station:'rulesRealm' } }
  ],
  deedRoutines:{ e2e_levy_heregeld:{ operation:'extraordinary_levy', extraordinaryLevy:'e2e_heregeld' } },
  balance:{ fiscalCrisisConsequences:[
    { effect:'support', perStage:-7, fromStage:2 },
    { effect:'standing', targets:['vassals'], perStage:-3 },
    { effect:'authority', perStage:-1 }
  ] }
});

/* Ordinary JSON mod for the 1066 duke: the default row retuned, a hearth
   penny of another era (inert here), a market toll for territorial realms
   of this era, a feudal aid from every direct subject, and a gracious aid
   that needs the Estates' consent and costs prestige. */
const NORMAN = JSON.stringify({
  name:'Typed taxes: Norman customs',
  taxSources:{
    customary_revenue:{ name:'Customary revenue', basis:'development', rate:0.9 },
    e2e_hearth_penny:{ name:'Hearth penny', basis:'population', rate:0.5,
      eligibility:{ eras:['late_antique'] } },
    e2e_market_toll:{ name:'Market toll', basis:'market_flow', rate:0.05, collectionCost:0.2,
      eligibility:{ eras:['early_medieval', 'high_medieval'], governmentForms:['territorial'] } },
    e2e_feudal_aid:{ name:'Feudal aid', basis:'tribute', rate:0.1 }
  },
  extraordinaryLevies:{
    e2e_gracious_aid:{ name:'Gracious aid', days:90, yield:0.5, support:-2, consent:'estates' }
  },
  deeds:[
    { id:'e2e_ask_gracious_aid', handler:'declarative_deed', label:'Ask a gracious aid',
      desc:'Put a gracious aid before the assembly.', order:4806, group:'realm',
      cooldownDays:0, spendsDay:false, visibility:{ station:'rulesRealm' } }
  ],
  deedRoutines:{ e2e_ask_gracious_aid:{ operation:'extraordinary_levy',
    extraordinaryLevy:'e2e_gracious_aid', costs:{ prestige:5 } } },
  balance:{ extraordinaryLevyEstatesConsent:0.95 }
});

async function startRuler(page, testInfo, season, mods) {
  await useReleasedStartRules(page);
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  /* The recorded values hold with only the data-systems default rows. */
  await keepDataSystemDefaults(page);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(season.code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function (automation) {
    FB.game.setPaused(true);
    Object.keys(automation).forEach(function (key) { FB.game.auto[key] = automation[key]; });
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.ui && FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
    return { bookmark:FB.state.start.id, seed:FB.state.seed };
  }, AUTOMATION)).toEqual({ bookmark:season.id, seed:season.code });
  expect(await dataSystemContentRows(page), 'the start kept the default rows').toEqual([]);
}

/* Runs in the page. Stages the economy-setup season exactly (wars, the
   institution, the date), passes twelve days across the season and year
   boundary and records it; then reads the typed tables behind those totals. */
function runTypedSeason(institution) {
  const s = FB.state, p = s.player, G = FB.game;
  G.setPaused(true);
  s.eventQueue = [];
  function fnv(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash >>> 0;
  }
  function plain(value) {
    return value === undefined ? null : JSON.parse(JSON.stringify(value));
  }
  function land(pid) { const pr = FB.world.byId[pid]; return !!pr && !pr.wasteland; }
  function sovereign(rid) { return rid ? FB.topRealm(s, rid) : null; }
  function topOf(pid) { const owner = s.owner && s.owner[pid]; return owner ? sovereign(owner) : null; }
  function countiesOf(rid) {
    return Object.keys(s.owner).filter(function (pid) { return land(pid) && topOf(pid) === rid; }).sort();
  }
  function borderOf(counties, rid, exclude) {
    for (const pid of counties.slice().sort()) {
      for (const next of Object.keys(FB.world.adj[pid] || {}).sort()) {
        if (!land(next) || FB.waterCrossing(pid, next)) continue;
        const other = topOf(next);
        if (!other || other === rid || exclude.indexOf(other) >= 0) continue;
        if (s.realms[other] && s.realms[other].alive) return { enemy:other, target:next };
      }
    }
    return null;
  }
  function record(label) {
    const armies = (s.armies || []).map(function (a) {
      return [a.id, a.realm, a.at, a.men, Math.round((Number(a.supply) || 0) * 1000) / 1000];
    }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    const slices = {};
    ['market', 'armies', 'armyLogistics', 'treasuryAccounting', 'council', 'realms', 'player',
      'fiscalCrisis', 'chars', 'owner', 'dev'].forEach(function (key) {
      slices[key] = fnv(JSON.stringify(s[key] === undefined ? null : s[key]));
    });
    return { label:label, turn:s.turn, date:plain(s.date), rng:FB.getRngState() >>> 0,
      uid:FB.getUidCounter(), hosts:armies.length,
      aiHosts:armies.filter(function (a) { return a[1] !== 'player'; }).length,
      wars:FB.ordinaryWars(s).length, armiesFnv:fnv(JSON.stringify(armies)), slices:slices,
      state:JSON.stringify(s) };
  }

  const offset = (3 * 90 + 80) - (s.date.season * 90 + s.date.day);
  s.turn += offset;
  s.date = { year:s.date.year, season:3, day:80 };

  const facts = { institution:institution, granted:[], playerWar:null, aiWars:[] };
  if (institution === 'council') {
    const own = (p.provs || []).filter(function (pid) {
      return land(pid) && pid !== p.provinceId;
    }).sort();
    for (const pid of own.slice(-3)) {
      if (p.provs.length > 2 && FB.grantCounty(s, pid)) facts.granted.push(pid);
    }
    FB.councilEnsure(s);
    facts.members = FB.councilMembers(s).map(function (m) { return [m.seat.id, m.rid]; });
    s.fiscalCrisis = { basis:40, stage:2, since:s.turn - 200, lowSince:null, active:true,
      recovering:false, lastSeason:Math.floor(s.turn / 90), nextChange:s.turn + 400,
      settlement:null, nextSettlement:0 };
    if (FB.invalidateFiscalSupport) FB.invalidateFiscalSupport();
  } else {
    FB.parliamentEnsure(s);
    facts.estates = !!FB.parliamentActive(s);
    facts.liege = p.liege || null;
  }

  const playerTop = sovereign('player') || 'player';
  const playerWar = borderOf((p.provs || []).filter(land), playerTop, ['player', playerTop]);
  if (playerWar) {
    const war = FB.registerOrdinaryWar(s, 'player', { enemy:playerWar.enemy, target:playerWar.target,
      legacy:false, casus:{ type:'fabricated' } });
    FB.withOrdinaryWar(s, war.id, function () { FB.warFooting(s); });
    facts.playerWar = [playerWar.enemy, playerWar.target];
  }
  const busy = ['player', playerTop].concat(playerWar ? [playerWar.enemy] : []);
  const sovereigns = Object.keys(s.realms).filter(function (id) {
    const realm = s.realms[id];
    return id !== 'player' && realm && realm.alive && !realm.liege;
  }).sort();
  for (const rid of sovereigns) {
    if (facts.aiWars.length >= 2) break;
    if (busy.indexOf(rid) >= 0) continue;
    const border = borderOf(countiesOf(rid), rid, busy);
    if (!border) continue;
    FB.registerOrdinaryWar(s, rid, { enemy:border.enemy, target:border.target,
      legacy:false, casus:{ type:'fabricated' } });
    busy.push(rid, border.enemy);
    facts.aiWars.push([rid, border.enemy, border.target]);
  }

  const passes = [];
  for (let day = 0; day < 12; day++) {
    const result = G.passDay();
    passes.push([result === undefined ? null : result, s.turn]);
  }
  const season = record('season');
  season.facts = plain(facts);
  season.passes = passes;

  /* Every realm the AI treasury accounts for, and the player, total the one
     default source, which is exactly the customary assessment. */
  const typed = { realms:0, mismatched:[] };
  const snapshot = FB.treasurySnapshot(s, {});
  for (const rid of Object.keys(snapshot.rows).sort()) {
    const customary = FB.settlementActorFiscal(s, rid, {}).tax;
    const revenue = FB.taxSourceRevenue(s, rid, customary);
    typed.realms++;
    if (snapshot.rows[rid].tax !== customary || revenue.total !== customary || revenue.tributeOut !== 0 ||
        JSON.stringify(revenue.lines) !== JSON.stringify([{ id:'customary_revenue', amount:customary, share:1 }]))
      typed.mismatched.push(rid);
  }
  const fiscal = FB.settlementActorFiscal(s, 'player', {});
  const parts = FB.playerTaxParts(s);
  const rentLines = FB.incomeBreakdown(s).gold.lines.filter(function (line) {
    return line.label === FB.T('Rents from your lands');
  });
  typed.player = { customary:fiscal.tax, sources:plain(parts.sources), rentBase:parts.rentBase,
    separated:FB.treasurySeparated(s, 'player'), keys:Object.keys(parts).filter(function (key) {
      return key === 'sources' || key === 'tributeDues';
    }),
    rentLine:rentLines.length === 1 ? rentLines[0].amount : null,
    rentExpected:parts.rentBase - parts.countyLoss - parts.settlementLoss };
  typed.vassals = FB.playerVassals(s).map(function (vid) {
    const realm = s.realms[vid], charter = FB.feudalCharterDef(FB.feudalContractOf(s, vid).charterId);
    const expected = FB.governments.call(s, vid, 'revenue', 'remittance', {
      amount:FB.settlementActorFiscal(s, vid).tax, share:charter.taxShare, recipientId:realm.liege, kind:'realm' });
    return FB.vassalTaxContribution(s, vid) === expected;
  });
  return { season:season, typed:typed };
}

function fingerprint(capture) {
  const out = Object.assign({}, capture);
  delete out.state;
  out.stateBytes = Buffer.byteLength(capture.state, 'utf8');
  out.sha256 = crypto.createHash('sha256').update(capture.state).digest('hex');
  return out;
}

for (const season of SEASONS) {
  test(season.id + ' season keeps the fork totals for the player and every AI realm from the default source',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser records the fingerprints.');
      await startRuler(page, testInfo, season);
      const result = await page.evaluate(runTypedSeason, season.institution);
      const print = fingerprint(result.season);
      console.log('TYPED TAX FINGERPRINT ' + season.id + ' ' + JSON.stringify(print));
      expect(print.hosts, 'hosts in the field').toBeGreaterThan(0);
      expect(print.wars, 'wars under way').toBeGreaterThan(0);
      expect(print).toEqual(FORK[season.id]);

      const typed = result.typed;
      expect(typed.realms, 'AI realms with accounts').toBeGreaterThan(10);
      expect(typed.mismatched).toEqual([]);
      const customary = typed.player.customary;
      expect(customary).toBeGreaterThan(0);
      expect(typed.player).toEqual({
        customary:customary,
        sources:[{ id:'customary_revenue', amount:customary, share:1 }],
        rentBase:customary,
        separated:false,
        keys:[],
        rentLine:typed.player.rentExpected,
        rentExpected:typed.player.rentExpected
      });
      expect(typed.vassals.every(Boolean), 'each vassal remits its default total').toBe(true);
    });
}

test('base catalogue carries only the default source and a valid typed tax contract, and bad rows reject purely',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the contract.');
    await openGame(page, testInfo);
    /* Only the default rows: the shipped content rows have their own spec. */
    await keepDataSystemDefaults(page);
    const result = await page.evaluate(function (ids) {
      const out = {};
      out.sources = Object.keys(FBDATA.taxSources);
      out.levies = Object.keys(FBDATA.extraordinaryLevies);
      out.defaultRow = FBDATA.taxSources.customary_revenue;
      out.reviews = ids.techImpactReviews.map(function (id) {
        const review = FBDATA.techImpactReviews.features[id];
        return review ? review.mode : null;
      });
      out.operations = ids.deedOperations.filter(function (id) {
        return FB.deedRoutineOperationKinds().indexOf(id) >= 0;
      });
      out.balance = ids.balance.filter(function (key) {
        return Object.prototype.hasOwnProperty.call(FBDATA.balance, key);
      });
      out.crisisList = FBDATA.balance.fiscalCrisisConsequences;
      out.baseFaults = FB.taxSourceFaults(FBDATA);
      out.crisisFaults = FB.fiscalCrisisConsequenceFaults(FBDATA.balance.fiscalCrisisConsequences);
      out.revenueFaults = FB.revenueBalanceFaults(FBDATA.balance, FBDATA.marketGoods);

      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
      function source(row) { return { name:'Bad typed taxes', taxSources:{ e2e_bad:row } }; }
      function levy(row) { return { name:'Bad typed taxes', extraordinaryLevies:{ e2e_bad:row } }; }
      function routine(row, levies) {
        const mod = { name:'Bad typed taxes',
          deeds:[{ id:'e2e_bad_levy', handler:'declarative_deed', label:'Bad levy', desc:'A bad levy.',
            order:4807, group:'realm', cooldownDays:0, spendsDay:false }],
          deedRoutines:{ e2e_bad_levy:row } };
        if (levies) mod.extraordinaryLevies = levies;
        return mod;
      }
      const goodLevy = { e2e_good:{ name:'Good aid', days:30, yield:1 } };
      const cases = {
        basis:source({ name:'Bad', basis:'plunder', rate:1 }),
        rate:source({ name:'Bad', basis:'land', rate:-1 }),
        name:source({ name:'', basis:'land', rate:1 }),
        field:source({ name:'Bad', basis:'land', rate:1, e2e_extra:1 }),
        cost:source({ name:'Bad', basis:'land', rate:1, collectionCost:1 }),
        support:source({ name:'Bad', basis:'land', rate:1, support:-200 }),
        noCommunity:source({ name:'Bad', basis:'community', rate:1 }),
        strayCommunity:source({ name:'Bad', basis:'land', rate:1, community:{ faith:'catholic' } }),
        faith:source({ name:'Bad', basis:'community', rate:1, community:{ faith:'e2e_no_faith' } }),
        culture:source({ name:'Bad', basis:'community', rate:1, community:{ culture:'e2e_no_culture' } }),
        holderFaith:source({ name:'Bad', basis:'land', rate:1, eligibility:{ holderFaith:'same' } }),
        form:source({ name:'Bad', basis:'land', rate:1, eligibility:{ governmentForms:['e2e_no_form'] } }),
        era:source({ name:'Bad', basis:'land', rate:1, eligibility:{ eras:['e2e_no_era'] } }),
        id:{ name:'Bad typed taxes', taxSources:{ 'Bad-Id':{ name:'Bad', basis:'land', rate:1 } } },
        table:{ name:'Bad typed taxes', taxSources:[] },
        days:levy({ name:'Bad', days:0, yield:1 }),
        yield:levy({ name:'Bad', days:30, yield:0 }),
        consent:levy({ name:'Bad', days:30, yield:1, consent:'e2e_crowd' }),
        levyHolderFaith:levy({ name:'Bad', days:30, yield:1, eligibility:{ holderFaith:'same' } }),
        unknownLevy:routine({ operation:'extraordinary_levy', extraordinaryLevy:'e2e_missing' }),
        missingLevy:routine({ operation:'extraordinary_levy' }, goodLevy),
        strayLevy:routine({ effects:{ prestige:1 }, extraordinaryLevy:'e2e_good' }, goodLevy),
        crisisEffect:{ name:'Bad typed taxes', balance:{ fiscalCrisisConsequences:[{ effect:'plague' }] } },
        crisisTargets:{ name:'Bad typed taxes', balance:{ fiscalCrisisConsequences:[{ effect:'support', targets:['vassals'] }] } },
        crisisStage:{ name:'Bad typed taxes', balance:{ fiscalCrisisConsequences:[{ effect:'authority', fromStage:1.5 }] } },
        crisisNoTargets:{ name:'Bad typed taxes', balance:{ fiscalCrisisConsequences:[{ effect:'standing' }] } },
        estates:{ name:'Bad typed taxes', balance:{ extraordinaryLevyEstatesConsent:2 } }
      };
      out.rejected = {};
      Object.keys(cases).forEach(function (key) { out.rejected[key] = FB.mods.validate(cases[key]); });
      out.accepted = FB.mods.validate({
        name:'Good typed taxes',
        taxSources:{ e2e_good:{ name:'Good tithe', basis:'community', rate:1,
          community:{ faith:'catholic', culture:'english' }, eligibility:{ holderFaith:'other', eras:['high_medieval'] } } },
        extraordinaryLevies:goodLevy,
        deeds:[{ id:'e2e_good_levy', handler:'declarative_deed', label:'Good levy', desc:'A good levy.',
          order:4808, group:'realm', cooldownDays:0, spendsDay:false }],
        deedRoutines:{ e2e_good_levy:{ operation:'extraordinary_levy', extraordinaryLevy:'e2e_good' } },
        balance:{ fiscalCrisisConsequences:[{ effect:'standing', targets:['liege'], fromStage:3 }] }
      });
      out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();

      /* Restore keeps well-formed levy records of known realms, including a
         levy whose row is gone, and drops the rest. */
      const restored = { realms:{ player:{}, wessex:{} }, extraordinaryLevies:{
        player:{ e2e_kept:{ start:1, end:5 }, e2e_gone_row:{ start:2, end:9, extra:true },
          e2e_empty:{ start:5, end:5 }, e2e_text:'soon' },
        e2e_no_realm:{ e2e_kept:{ start:1, end:2 } }, wessex:[] } };
      FB.ensureExtraordinaryLevies(restored);
      out.restored = restored.extraordinaryLevies;
      const emptied = { realms:{ player:{} }, extraordinaryLevies:{ player:{ e2e_empty:{ start:5, end:5 } } } };
      FB.ensureExtraordinaryLevies(emptied);
      out.emptied = Object.prototype.hasOwnProperty.call(emptied, 'extraordinaryLevies');
      return out;
    }, NEW_IDS);
    expect(result.sources).toEqual(NEW_IDS.taxSources);
    expect(result.levies).toEqual(NEW_IDS.extraordinaryLevies);
    expect(result.defaultRow).toEqual({ name:'Customary revenue', basis:'development', rate:1 });
    expect(result.reviews).toEqual(['none', 'none']);
    expect(result.operations).toEqual(NEW_IDS.deedOperations);
    expect(result.balance).toEqual(NEW_IDS.balance);
    expect(result.crisisList).toEqual([{ effect:'support' }, { effect:'standing', targets:['liege', 'vassals'] },
      { effect:'authority' }]);
    expect(result.baseFaults).toEqual([]);
    expect(result.crisisFaults).toEqual([]);
    expect(result.revenueFaults).toEqual([]);
    for (const key of Object.keys(result.rejected)) {
      expect(result.rejected[key].length, key + ' is rejected').toBeGreaterThan(0);
    }
    expect(result.rejected.basis.join(' ')).toMatch(/taxSources\.e2e_bad\.basis/);
    expect(result.rejected.faith.join(' ')).toMatch(/community\.faith/);
    expect(result.rejected.holderFaith.join(' ')).toMatch(/holderFaith/);
    expect(result.rejected.unknownLevy.join(' ')).toMatch(/extraordinaryLevy is unknown/);
    expect(result.rejected.missingLevy.join(' ')).toMatch(/extraordinaryLevy is needed/);
    expect(result.rejected.strayLevy.join(' ')).toMatch(/extraordinaryLevy is needed/);
    expect(result.rejected.crisisEffect.join(' ')).toMatch(/fiscalCrisisConsequences/);
    expect(result.accepted).toEqual([]);
    expect(result.pure).toBe(true);
    expect(result.restored).toEqual({ player:{ e2e_kept:{ start:1, end:5 }, e2e_gone_row:{ start:2, end:9 } } });
    expect(result.emptied).toBe(false);
  });

/* Runs in the page with the minster mod: the tithe at a season boundary and
   in the ledger, player and AI totals from the same rows, its support and
   Standing, the modded crisis list, and the heregeld through its deed. */
function runMinster() {
  const s = FB.state, p = s.player, G = FB.game;
  G.setPaused(true);
  s.eventQueue = [];
  const out = {};
  function plain(value) { return value === undefined ? null : JSON.parse(JSON.stringify(value)); }
  function action(id) { return FB.instants.find(function (a) { return a.id === id; }); }
  function tithe(rid) {
    const holder = FB.realmReligionId(s, rid);
    let sum = 0;
    for (const pid of FB.realmHeldCounties(s, rid)) {
      for (const community of FB.countyCommunities(s, pid)) {
        if (community.religion === 'catholic' && community.religion === holder) sum += community.count;
      }
    }
    let amount = sum / 1000 * 2;
    amount *= 1 - 0.1;
    return amount;
  }
  function close(a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)); }
  // The account a unified ruler's levy is credited to.
  function purse() { return FB.treasurySeparated(s, 'player') ? s.realms.player.treasury : p; }
  out.faith = FB.realmReligionId(s, 'player');

  /* The test date: the last day of a season. The daily loop's seasonal tax
     quote is the typed one. */
  const offset = (3 * 90 + 90) - (s.date.season * 90 + s.date.day);
  s.turn += offset;
  s.date = { year:s.date.year, season:3, day:90 };
  const original = FB.playerTaxParts;
  let seen = null;
  FB.playerTaxParts = function (state) {
    const parts = original.apply(this, arguments);
    if (state === s) seen = parts;
    return parts;
  };
  let boundary;
  try { boundary = G.passDay(); } finally { FB.playerTaxParts = original; }
  out.boundary = { result:boundary === undefined ? null : boundary,
    ids:seen && seen.sources ? seen.sources.map(function (line) { return line.id; }) : null,
    tithe:seen && seen.sources && seen.sources[1] ? seen.sources[1].amount : null,
    sums:!!seen && !!seen.sources && seen.sources.length === 2 &&
      close(seen.rentBase, seen.sources[0].amount + seen.sources[1].amount) };
  s.eventQueue = [];

  /* Player and AI totals from the same rows. */
  const customary = FB.settlementActorFiscal(s, 'player', {}).tax, parts = FB.playerTaxParts(s);
  out.player = { customary:customary, tithe:tithe('player'), sources:plain(parts.sources), rentBase:parts.rentBase };
  const snapshot = FB.treasurySnapshot(s, {});
  out.ai = { checked:0, collecting:0, exempt:0, faults:[] };
  for (const rid of Object.keys(snapshot.rows).sort()) {
    const own = FB.settlementActorFiscal(s, rid, {}).tax, due = tithe(rid);
    out.ai.checked++;
    if (due > 0) out.ai.collecting++;
    else if (FB.realmHeldCounties(s, rid).length) out.ai.exempt++;
    if (!close(snapshot.rows[rid].tax, own + due)) out.ai.faults.push(rid);
  }
  const lines = FB.incomeBreakdown(s).gold.lines;
  function line(label) {
    const found = lines.filter(function (row) { return row.label === label; });
    return found.length === 1 ? found[0].amount : null;
  }
  out.ledger = { tithe:line('Minster tithe'), rents:line(FB.T('Rents from your lands')),
    rentsExpected:parts.rentBase - out.player.tithe - parts.countyLoss - parts.settlementLoss };

  /* Support weighs the tithe by the faith's share of each county; Standing
     with each direct vassal carries the source's cost. */
  const counties = FB.realmHeldCounties(s, 'player').slice().sort();
  out.support = counties.map(function (pid) {
    let all = 0, part = 0;
    for (const community of FB.countyCommunities(s, pid)) {
      all += community.count;
      if (community.religion === 'catholic') part += community.count;
    }
    return close(FB.taxSourceSupport(s, pid), all > 0 ? -3 * part / all : 0);
  });
  const vassals = FB.playerVassals(s).slice().sort();
  out.vassals = vassals.length;
  out.standing = vassals.map(function (vid) { return FB.taxSourceStanding(s, vid); });

  /* The crisis list follows the mod: support from the second stage,
     Standing with direct vassals only, and authority per stage. */
  const crisisBefore = s.fiscalCrisis;
  const pid = counties[0], vassal = vassals[0];
  out.crisis = [1, 2].map(function (stage) {
    s.fiscalCrisis = { basis:40, stage:stage, since:s.turn - 200, lowSince:null, active:true,
      recovering:false, lastSeason:Math.floor(s.turn / 90), nextChange:s.turn + 400,
      settlement:null, nextSettlement:0 };
    return { support:FB.fiscalSupport(s, pid) - FB.taxSourceSupport(s, pid),
      standing:vassal ? FB.fiscalStanding(s, vassal) - FB.taxSourceStanding(s, vassal) : null,
      authority:FB.fiscalAuthority(s) };
  });
  if (crisisBefore === undefined) delete s.fiscalCrisis; else s.fiscalCrisis = crisisBefore;
  if (FB.invalidateFiscalSupport) FB.invalidateFiscalSupport();

  /* The heregeld: refused while the council withholds consent, then
     levied through its deed. */
  const deed = action('e2e_levy_heregeld');
  FB.councilEnsure(s);
  const authority = s.council.authority;
  s.council.authority = 0;
  out.refused = { offered:FB.deeds.offered(s, 'e2e_levy_heregeld'), can:deed.can(s),
    reason:FB.councilConsentReason(s), quote:FB.extraordinaryLevyQuote(s, 'player', 'e2e_heregeld').reason };
  s.council.authority = 100;
  const quote = FB.extraordinaryLevyQuote(s, 'player', 'e2e_heregeld');
  const total = FB.taxSourceRevenue(s, 'player', FB.settlementActorFiscal(s, 'player', {}).tax).total;
  out.quote = { reason:quote.reason, amount:quote.amount, expected:Math.ceil(1.5 * total), days:quote.days,
    standing:quote.standing, support:quote.support, can:deed.can(s),
    notes:deed.preview(s).notes, expectedNotes:FB.extraordinaryLevyNotes(s, quote) };
  const standingBefore = vassals.map(function (vid) { return FB.standingOf(s, FB.political.realmReference(vid)); });
  const supportBefore = FB.taxSourceSupport(s, pid), goldBefore = purse().gold, start = s.turn;
  const before = FB.getRngState();
  out.ran = deed.run(s);
  const entry = s.log[s.log.length - 1];
  out.levied = { gold:purse().gold - goldBefore, record:plain(s.extraordinaryLevies),
    news:entry && entry.msg ? entry.msg.key : null, draws:before === FB.getRngState(),
    standing:vassals.map(function (vid, i) {
      return FB.standingOf(s, FB.political.realmReference(vid)) - standingBefore[i];
    }),
    support:FB.taxSourceSupport(s, pid) - supportBefore,
    again:FB.extraordinaryLevyQuote(s, 'player', 'e2e_heregeld').reason,
    againExpected:FB.T('It is already being collected for {days} more days.', { days:180 }), start:start };

  /* The support cost lasts its days and ends on the day the record ends. */
  s.turn = start + 179;
  FB.fiscalDay(s);
  out.lastDay = { kept:!!(s.extraordinaryLevies && s.extraordinaryLevies.player), support:FB.taxSourceSupport(s, pid) - supportBefore };
  s.turn = start + 180;
  FB.fiscalDay(s);
  out.ended = { kept:Object.prototype.hasOwnProperty.call(s, 'extraordinaryLevies'),
    support:FB.taxSourceSupport(s, pid) - supportBefore };
  s.turn = start;
  s.council.authority = authority;
  return out;
}

test('a JSON mod adds a community tithe, a council-consent levy and a crisis list that apply at a test date',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the import.');
    await startRuler(page, testInfo, SEASONS[0], [MINSTER]);
    const r = await page.evaluate(runMinster);
    expect(r.faith).toBe('catholic');
    expect(r.boundary.result).toBe('season');
    expect(r.boundary.ids).toEqual(['customary_revenue', 'e2e_minster_tithe']);
    expect(r.boundary.tithe).toBeGreaterThan(0);
    expect(r.boundary.sums).toBe(true);

    expect(r.player.tithe).toBeGreaterThan(0);
    expect(r.player.sources.map(function (line) { return line.id; })).toEqual(['customary_revenue', 'e2e_minster_tithe']);
    expect(r.player.sources[0]).toEqual({ id:'customary_revenue', amount:r.player.customary, share:1 });
    expect(r.player.sources[1].share).toBe(0);
    expect(r.player.sources[1].amount).toBeCloseTo(r.player.tithe, 6);
    expect(r.player.rentBase).toBeCloseTo(r.player.customary + r.player.tithe, 6);
    expect(r.ai.checked).toBeGreaterThan(10);
    expect(r.ai.collecting, 'catholic realms collect the tithe').toBeGreaterThan(0);
    expect(r.ai.exempt, 'realms of another faith do not').toBeGreaterThan(0);
    expect(r.ai.faults).toEqual([]);
    expect(r.ledger.tithe).toBeCloseTo(r.player.tithe, 6);
    expect(r.ledger.rents).toBeCloseTo(r.ledger.rentsExpected, 6);

    expect(r.support.length).toBeGreaterThan(0);
    expect(r.support.every(Boolean)).toBe(true);
    expect(r.vassals).toBeGreaterThan(0);
    expect(r.standing.every(function (value) { return value === -2; })).toBe(true);
    expect(r.crisis.map(function (row) { return [row.standing, row.authority]; })).toEqual([[-3, -1], [-6, -2]]);
    expect(r.crisis[0].support).toBeCloseTo(0, 9);
    expect(r.crisis[1].support).toBeCloseTo(-14, 9);

    expect(r.refused.offered).toBe(true);
    expect(typeof r.refused.reason).toBe('string');
    expect(r.refused.can).toBe(r.refused.reason);
    expect(r.refused.quote).toBe(r.refused.reason);
    expect(r.quote.reason).toBe(null);
    expect(r.quote.amount).toBe(r.quote.expected);
    expect(r.quote.amount).toBeGreaterThan(0);
    expect(r.quote).toEqual(expect.objectContaining({ days:180, standing:-5, support:-4, can:true }));
    expect(r.quote.expectedNotes.length).toBe(4);
    expect(r.quote.notes).toEqual(expect.arrayContaining(r.quote.expectedNotes));
    expect(r.ran).toBe(true);
    // The purse may hold fractional gold, so its difference is compared closely.
    expect(r.levied.gold).toBeCloseTo(r.quote.amount, 6);
    expect(r.levied.record).toEqual({ player:{ e2e_heregeld:{ start:r.levied.start, end:r.levied.start + 180 } } });
    expect(r.levied.news).toBe('news.fiscal.levy');
    expect(r.levied.draws).toBe(true);
    expect(r.levied.standing.some(function (delta) { return Math.abs(delta + 5) < 1e-9; })).toBe(true);
    expect(r.levied.standing.every(function (delta) { return delta <= 0; })).toBe(true);
    expect(r.levied.support).toBeCloseTo(-4, 9);
    expect(r.levied.again).toBe(r.levied.againExpected);
    expect(r.lastDay).toEqual({ kept:true, support:r.levied.support });
    expect(r.ended.kept).toBe(false);
    expect(r.ended.support).toBeCloseTo(0, 9);
  });

/* Runs in the page with the Norman mod: every realm's lines from the
   retuned, era-limited, market and tribute rows, the duke's tribute to his
   liege, the default crisis list, and the gracious aid's Estates consent. */
function runNorman() {
  const s = FB.state, p = s.player, G = FB.game;
  G.setPaused(true);
  s.eventQueue = [];
  const out = {};
  function close(a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)); }
  function action(id) { return FB.instants.find(function (a) { return a.id === id; }); }
  function purse() { return FB.treasurySeparated(s, 'player') ? s.realms.player.treasury : p; }
  out.era = FB.campaignEra(s);
  out.liege = p.liege;
  FB.parliamentEnsure(s);
  out.estates = !!FB.parliamentActive(s);
  out.form = FB.governments.forRealm(s, 'player').id;

  /* The test date's market: flows staged in the duke's first county. */
  if (FB.ensureMarket) FB.ensureMarket(s);
  const home = FB.realmHeldCounties(s, 'player').slice().sort()[0];
  const record = s.market && s.market.counties && s.market.counties[home];
  out.market = Array.isArray(record) && Array.isArray(record[2]) && record[2].length >= 2;
  if (out.market) { record[2][0] = 12.5; record[2][1] = -7.5; }

  function flow(rid) {
    let sum = 0;
    for (const pid of FB.realmHeldCounties(s, rid)) {
      const row = s.market && s.market.counties && s.market.counties[pid];
      if (Array.isArray(row) && Array.isArray(row[2])) for (const n of row[2]) sum += Math.abs(Number(n) || 0);
    }
    return sum;
  }
  function expected(rid) {
    const customary = FB.settlementActorFiscal(s, rid, {}).tax;
    const lines = [{ id:'customary_revenue', amount:customary * 0.9 }];
    const form = FB.governments.forRealm(s, rid);
    if (form && form.id === 'territorial') {
      let toll = flow(rid) * 0.05;
      toll *= 1 - 0.2;
      lines.push({ id:'e2e_market_toll', amount:toll });
    }
    let aid = 0;
    for (const vid of FB.realmDirectVassals(s, rid)) aid += FB.settlementActorFiscal(s, vid, {}).tax;
    lines.push({ id:'e2e_feudal_aid', amount:aid * 0.1 });
    const realm = s.realms[rid], liege = realm && realm.liege;
    return { customary:customary, lines:lines,
      tributeOut:liege && s.realms[liege] && s.realms[liege].alive ? customary * 0.1 : 0 };
  }
  function compare(rid, revenue) {
    const want = expected(rid);
    const total = want.lines.reduce(function (sum, row) { return sum + row.amount; }, 0);
    return JSON.stringify(revenue.lines.map(function (row) { return row.id; })) ===
        JSON.stringify(want.lines.map(function (row) { return row.id; })) &&
      revenue.lines.every(function (row, i) { return close(row.amount, want.lines[i].amount); }) &&
      close(revenue.total, total) && close(revenue.tributeOut, want.tributeOut);
  }

  const snapshot = FB.treasurySnapshot(s, {});
  out.ai = { checked:0, tolls:0, aid:0, tribute:0, faults:[] };
  for (const rid of Object.keys(snapshot.rows).sort()) {
    const revenue = FB.taxSourceRevenue(s, rid, FB.settlementActorFiscal(s, rid, {}).tax);
    out.ai.checked++;
    if (revenue.lines.some(function (row) { return row.id === 'e2e_market_toll'; })) out.ai.tolls++;
    if (revenue.lines.some(function (row) { return row.id === 'e2e_feudal_aid' && row.amount > 0; })) out.ai.aid++;
    if (revenue.tributeOut > 0) out.ai.tribute++;
    if (revenue.lines.some(function (row) { return row.id === 'e2e_hearth_penny'; }) ||
        !compare(rid, revenue) || !close(snapshot.rows[rid].tax, revenue.total)) out.ai.faults.push(rid);
  }
  const liegeRow = snapshot.rows[p.liege];
  out.liegeAid = liegeRow ? FB.taxSourceRevenue(s, p.liege, FB.settlementActorFiscal(s, p.liege, {}).tax)
    .lines.filter(function (row) { return row.id === 'e2e_feudal_aid'; })[0].amount : null;
  out.playerShare = FB.settlementActorFiscal(s, 'player', {}).tax * 0.1;

  const parts = FB.playerTaxParts(s), want = expected('player');
  out.player = { ids:parts.sources.map(function (row) { return row.id; }), matches:compare('player', {
    lines:parts.sources, total:parts.sources.reduce(function (sum, row) { return sum + row.amount; }, 0),
    tributeOut:parts.tributeDues }),
    toll:parts.sources.filter(function (row) { return row.id === 'e2e_market_toll'; }).map(function (row) { return row.amount; })[0],
    rentBase:close(parts.rentBase, parts.sources.reduce(function (sum, row) { return sum + row.amount; }, 0)),
    tributeDues:parts.tributeDues, tributeExpected:want.tributeOut,
    liege:close(parts.liege, parts.countyLiege - parts.settlementDues - parts.tributeDues),
    share:parts.sources[0].share };
  const ledger = FB.incomeBreakdown(s).gold.lines;
  out.ledger = ['Market toll', 'Feudal aid', 'Hearth penny'].map(function (label) {
    return ledger.filter(function (row) { return row.label === label; }).length;
  });

  /* The default crisis list stays the fiscalCrisis steps. */
  const crisisBefore = s.fiscalCrisis, steps = FBDATA.balance.fiscalCrisis;
  s.fiscalCrisis = { basis:40, stage:2, since:s.turn - 200, lowSince:null, active:true,
    recovering:false, lastSeason:Math.floor(s.turn / 90), nextChange:s.turn + 400,
    settlement:null, nextSettlement:0 };
  out.crisis = { support:FB.fiscalSupport(s, home), supportExpected:-2 * steps.supportStep,
    liege:FB.fiscalStanding(s, p.liege), liegeExpected:-2 * steps.standingStep };
  if (crisisBefore === undefined) delete s.fiscalCrisis; else s.fiscalCrisis = crisisBefore;
  if (FB.invalidateFiscalSupport) FB.invalidateFiscalSupport();

  /* The gracious aid: refused while the Estates' vote chance is below the
     mod's threshold, then granted under a lower one. */
  const deed = action('e2e_ask_gracious_aid');
  const chance = FB.parliamentVoteChance(s);
  out.refused = { offered:FB.deeds.offered(s, 'e2e_ask_gracious_aid'), can:deed.can(s),
    quote:FB.extraordinaryLevyQuote(s, 'player', 'e2e_gracious_aid').reason,
    expected:FB.T('The {term:estates.title} will not consent: their vote chance is {chance}%, below the {needed}% this needs.',
      { chance:Math.round(chance * 100), needed:95 }),
    costs:deed.preview(s).costs, notes:deed.preview(s).notes,
    consentNote:FB.T('Needs the consent of the {term:estates.title} you sit in.') };
  const threshold = FBDATA.balance.extraordinaryLevyEstatesConsent;
  FBDATA.balance.extraordinaryLevyEstatesConsent = 0.05;
  try {
    const quote = FB.extraordinaryLevyQuote(s, 'player', 'e2e_gracious_aid');
    const goldBefore = purse().gold, home0 = FB.taxSourceSupport(s, home);
    out.granted = { reason:quote.reason, amount:quote.amount,
      expected:Math.ceil(0.5 * FB.taxSourceRevenue(s, 'player', FB.settlementActorFiscal(s, 'player', {}).tax).total) };
    p.prestige = Math.max(p.prestige, 10);
    const prestigeStart = p.prestige;
    out.granted.ran = deed.run(s);
    out.granted.gold = purse().gold - goldBefore;
    out.granted.prestige = p.prestige - prestigeStart;
    out.granted.support = FB.taxSourceSupport(s, home) - home0;
  } finally {
    FBDATA.balance.extraordinaryLevyEstatesConsent = threshold;
  }
  return out;
}

test('a second JSON mod retunes the default and adds era, market and tribute sources and an Estates-consent levy',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the import.');
    await startRuler(page, testInfo, SEASONS[1], [NORMAN]);
    const r = await page.evaluate(runNorman);
    expect(['early_medieval', 'high_medieval']).toContain(r.era);
    expect(r.liege).toBe('france');
    expect(r.estates).toBe(true);
    expect(r.market).toBe(true);

    expect(r.ai.checked).toBeGreaterThan(10);
    expect(r.ai.tolls, 'territorial realms levy the market toll').toBeGreaterThan(0);
    expect(r.ai.aid, 'lieges collect the feudal aid').toBeGreaterThan(0);
    expect(r.ai.tribute, 'subjects owe it').toBeGreaterThan(0);
    expect(r.ai.faults).toEqual([]);
    expect(r.liegeAid).toBeGreaterThanOrEqual(r.playerShare);

    const territorial = r.form === 'territorial';
    expect(r.player.ids).toEqual(territorial ? ['customary_revenue', 'e2e_market_toll', 'e2e_feudal_aid']
      : ['customary_revenue', 'e2e_feudal_aid']);
    expect(r.player.matches).toBe(true);
    if (territorial) expect(r.player.toll, 'the staged flows are tolled').toBeGreaterThan(0);
    expect(r.player.rentBase).toBe(true);
    expect(r.player.tributeDues).toBeGreaterThan(0);
    expect(r.player.tributeDues).toBeCloseTo(r.player.tributeExpected, 6);
    expect(r.player.liege).toBe(true);
    expect(r.player.share).toBeCloseTo(0.9, 12);
    expect(r.ledger).toEqual([territorial ? 1 : 0, r.ledger[1], 0]);

    expect(r.crisis.support).toBe(r.crisis.supportExpected);
    expect(r.crisis.liege).toBe(r.crisis.liegeExpected);

    expect(r.refused.offered).toBe(true);
    expect(r.refused.quote).toBe(r.refused.expected);
    expect(r.refused.can).toBe(r.refused.expected);
    expect(r.refused.costs).toEqual(expect.arrayContaining([expect.objectContaining({ type:'prestige', amount:-5 })]));
    expect(r.refused.notes).toContain(r.refused.consentNote);
    expect(r.granted.reason).toBe(null);
    expect(r.granted.amount).toBe(r.granted.expected);
    expect(r.granted.ran).toBe(true);
    expect(r.granted.gold).toBeCloseTo(r.granted.amount, 6);
    expect(r.granted.prestige).toBe(-5);
    expect(r.granted.support).toBeCloseTo(-2, 9);
  });
