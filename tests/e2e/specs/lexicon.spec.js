'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { engineSources, gameRoot, scanSource } = require('../support/source-literals');
const eventPackFiles = fs.readdirSync(path.join(gameRoot, 'data'))
  .filter(function (name) { return /^events_.*\.js$/.test(name); })
  .sort()
  .map(function (name) { return 'data/' + name; });
dependsOnRuntime(__filename, [
  'index.html',
  'js',
  'data/lexicons.js', 'data/eras.js', 'data/cultures.js', 'data/bookmarks.js',
  'data/bookmark_476.js',
  'data/bookmark_476_italy.js', 'data/bookmark_476_dalmatia_east.js',
  'data/bookmark_476_gaul_iberia.js', 'data/bookmark_476_africa.js', 'data/political_institutions.js', 'data/economy.js',
  'data/units.js', 'data/map_data.js', 'data/starts.js'
].concat(eventPackFiles));
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

/* The words the base lexicon reproduces, so a converted string's English can
   be rebuilt independently of the game: {term:vassal.other} -> vassals. */
const BASE_WORDS = {
  vassal:['vassal', 'vassals'], liege:['liege', 'lieges'], fief:['fief', 'fiefs'],
  holding:['holding','holdings'], levy:['levy','levies'], council:['council','councils'],
  estates:['estates','estates','Estates'], county:['county','counties'],
  knight:['knight', 'knights'], baron:['baron', 'barons'], serf:['serf', 'serfs'],
  manor:['manor', 'manors'], crown_authority:['crown authority', 'crown authority', 'Crown Authority'],
  duchy:['duchy','duchies'], kingdom:['kingdom','kingdoms'], empire:['empire','empires'],
  duke:['duke','dukes'], duchess:['duchess','duchesses'], king:['king','kings'],
  queen:['queen','queens'], emperor:['emperor','emperors'], empress:['empress','empresses']
};
const LATE_WORDS = Object.assign({}, BASE_WORDS, {
  vassal:['subordinate','subordinates'], liege:['patron','patrons'], fief:['allotment','allotments'],
  holding:['estate','estates'], levy:['muster','musters'], estates:['curia','curiae','Curia'],
  county:['civitas','civitates'],
  knight:['mounted retainer','mounted retainers'], baron:['decurion','decurions'],
  serf:['dependent','dependents'], manor:['villa estate','villa estates'],
  crown_authority:['public authority','public authority','Public Authority'],
  // This journey's home is governed by the Roman civic lexicon.
  duchy:['province','provinces'], kingdom:['diocese','dioceses'], empire:['prefecture','prefectures'],
  duke:['dux','duces'], duchess:['ducissa','ducissae'], king:['rex','reges'],
  queen:['regina','reginae'], emperor:['augustus','augusti'], empress:['augusta','augustae']
});
const TERM = /\{([Tt])erm:([a-z_]+)(?:\.(one|other|title))?\}/g;
function englishOf(text, late) {
  return text.replace(/\{money:(\d+)\}/g, late ? '$1 s' : '$1 gold').replace(TERM, function (whole, t, id, form) {
    const words = (late ? LATE_WORDS : BASE_WORDS)[id];
    if (!words) return whole;
    let word = form === 'other' ? words[1]
      : form === 'title' ? (words[2] || words[0][0].toUpperCase() + words[0].slice(1))
      : words[0];
    if (t === 'T') word = word[0].toUpperCase() + word.slice(1);
    return word;
  });
}

/* Every engine literal holding a term placeholder. */
function termLiterals() {
  const out = new Set();
  for (const source of engineSources()) {
    for (const literal of source.scan.literals) {
      TERM.lastIndex = 0;
      if (TERM.test(literal.value)) out.add(literal.value);
    }
  }
  return Array.from(out).sort();
}

async function start(page, testInfo, bookmark) {
  await openGame(page, testInfo);
  await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(bookmark === '476'
    ? 'LEXICON-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian'
    : 'LEXICON-' + bookmark + '-serf-london-f-Ada');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  expect(await page.evaluate(function () { return FB.state.start.id; })).toBe(bookmark);
}

async function renderedTerms(page, literals) {
  return page.evaluate(function (list) {
    return list.map(function (text) { return FB.T(text, {}); });
  }, literals);
}

for (const bookmark of ['867', '1066']) {
  test('converted running text renders the same English in ' + bookmark,
    async function ({ page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-served',
        'The string snapshot reads sources in Node and needs one browser target.');
      const literals = termLiterals();
      expect(literals.length).toBeGreaterThan(200);
      await start(page, testInfo, bookmark);
      const rendered = await renderedTerms(page, literals);
      const mismatches = [];
      literals.forEach(function (text, i) {
        if (rendered[i] !== englishOf(text)) {
          mismatches.push(text + '\n  -> ' + rendered[i]);
        }
      });
      expect(mismatches).toEqual([]);
    });
}

test('476 reads its running title terms and period labels from data',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'The string snapshot reads sources in Node and needs one browser target.');
    const literals = termLiterals();
    await start(page, testInfo, '476');
    const rendered = await renderedTerms(page, literals);
    const mismatches = literals.filter(function (text, i) {
      return rendered[i] !== englishOf(text, true);
    });
    expect(mismatches).toEqual([]);
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.player.charId;
      return {
        era:FB.lexicon.context(s).era,
        hooks:typeof FB.stories.text,
        career:FB.dataText(s, me, 'career', 'soldier', FBDATA.careers.soldier, 'name', {}),
        recruit:FB.dataText(s, me, 'career', 'soldier', FBDATA.careers.soldier,
          'ranks.apprentice', {}),
        troops:FB.dataText(s, me, 'unitClass', 'ret', FBDATA.unitClasses.ret, 'name', {}),
        noViewerTroops:FB.dataText(s, null, 'unitClass', 'ret', FBDATA.unitClasses.ret,
          'name', {}),
        holding:FB.dataText(s, me, 'holding', 'good_mail', FBDATA.holdings.good_mail, 'name', {}),
        plainHolding:FB.dataText(s, me, 'holding', 'orchard', FBDATA.holdings.orchard, 'name', {}),
        rank:FB.lexicon.rank(s, 4, { viewer:me }),
        rankF:FB.lexicon.rank(s, 4, { viewer:me, sex:'f' }).word,
        berber:FB.lexicon.rank(s, 4, { faith:'berber_traditional', viewer:null }).word,
        germanic:FB.lexicon.rank(s, 4, { faith:'germanic_pagan', viewer:null }).word,
        snapshot:FB.rankTitleSnapshot(s, 1)
      };
    });
    expect(result.era).toBe('late_antique');
    expect(result.hooks).toBe('undefined');
    expect(result.career).toBe('Federate service');
    expect(result.recruit).toBe('New recruit');
    expect(result.troops).toBe('Bucellarii');
    expect(result.noViewerTroops).toBe('Bucellarii');
    expect(result.holding).toBe('Mail shirt');
    expect(result.plainHolding).toBe('Orchard');
    expect(result.rank).toMatchObject({ source:'governments.roman_civic', word:'Comes', tier:4 });
    expect(result.rankF).toBe('Comitissa');
    expect(result.berber).toBe('Comes');
    expect(result.germanic).toBe('Comes');
    expect(result.snapshot).toMatchObject({ titleLexicon:'governments.roman_civic',
      titleReligion:null, word:'Free Citizen' });
  });

test('867 rank titles keep their faith ladders through the lexicon',
  async function ({ page }, testInfo) {
    await start(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state;
      function word(faith, sex, tier) {
        return FB.lexicon.rank(s, tier, { faith:faith, sex:sex, viewer:null }).word;
      }
      const snapshot = FB.titleSnapshot(s);
      const legacy = Object.assign({}, snapshot, { titleLexicon:undefined,
        titleReligion:'muslim', titleSex:'f', tier:4, word:'Emira' });
      return {
        catholic:[word('catholic', 'm', 4), word('catholic', 'f', 7)],
        sunni:[word('sunni', 'm', 4), word('sunni', 'f', 6)],
        norse:FB.lexicon.rank(s, 4, { faith:'norse_pagan', culture:'norse', sex:'m', viewer:null }).word,
        jewish:word('jewish', 'm', 6),
        zoroastrian:word('zoroastrian', 'f', 7),
        source:FB.lexicon.rank(s, 4, { faith:'sunni', viewer:null }).source,
        base:FB.lexicon.rank(s, 4, { faith:'catholic', viewer:null }).source,
        snapshot:{ lexicon:snapshot.titleLexicon, word:snapshot.word },
        legacy:FB.renderTitleSnapshot(legacy),
        player:FB.titleWordFor(s, 3)
      };
    });
    expect(result.catholic).toEqual(['Count', 'Empress']);
    expect(result.sunni).toEqual(['Emir', 'Sultana']);
    expect(result.norse).toBe('Jarl');
    expect(result.jewish).toBe('Khagan');
    expect(result.zoroastrian).toBe('Banbishnan Banbishn');
    expect(result.source).toBe('faiths.muslim');
    expect(result.base).toBe('base');
    // The player is English, so the rise path names the lower ranks.
    expect(result.snapshot).toEqual({ lexicon:'risePaths.anglo_saxon', word:'Bondwoman' });
    expect(result.legacy).toBe('Emira');
    expect(result.player).toBe('Great Lady');
  });

test('Norse titles belong to Norse people of the old religion, their branches and their rulers',
  async function ({ page }, testInfo) {
    await start(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      function title(culture, faith, sex) {
        const rank = FB.lexicon.rank(s, 4, { culture:culture, faith:faith, sex:sex || 'm', viewer:null });
        return [rank.source, rank.word];
      }
      out.old = [title('norse', 'norse_pagan'), title('norse', 'norse_pagan', 'f')];
      out.others = [title('norse', 'catholic'), title('norse', 'sunni'), title('slavic', 'slavic_pagan'),
        title('sami', 'norse_pagan'), title('turkic', 'tengri')].map(function (row) { return row[1]; });
      FBDATA.cultures.e2e_islanders = Object.assign({}, FBDATA.cultures.norse, { name:'Islanders', parent:'norse' });
      FB.invalidateCultureData();
      try { out.branch = title('e2e_islanders', 'norse_pagan'); } finally {
        delete FBDATA.cultures.e2e_islanders;
        FB.invalidateCultureData();
      }
      // A Norse ruler keeps the title over a county of another people.
      // A territorial government has no rank words of its own.
      const rid = Object.keys(s.realms).sort().find(function (id) {
        return id !== 'player' && s.realms[id].alive && FB.governments.forRealm(s, id).id === 'territorial';
      });
      s.realms[rid].ruler.culture = 'norse';
      function court(faith) {
        return FB.lexicon.rank(s, 4, { realm:rid, culture:'english', faith:faith, sex:'m', viewer:null }).word;
      }
      out.ruler = [court('norse_pagan'), court('catholic')];
      s.realms[rid].ruler.culture = 'english';
      out.ruler.push(court('norse_pagan'));
      // A title saved before the words moved still reads the same.
      out.saved = FB.renderTitleSnapshot({ group:'pagan', religion:'slavic_pagan', titleLexicon:'faiths.pagan',
        titleReligion:'pagan', titleSex:'m', tier:4, word:'Jarl' });
      out.errors = FB.lexicon.validate();
      return out;
    });
    expect(result.old).toEqual([['cultures.norse', 'Jarl'], ['cultures.norse', 'Jarl']]);
    // Other pagans read the shared neutral ladder.
    expect(result.others).toEqual(['Count', 'Emir', 'Great Chief', 'Great Chief', 'Great Chief']);
    expect(result.branch).toEqual(['cultures.norse', 'Jarl']);
    expect(result.ruler).toEqual(['Jarl', 'Count', 'Great Chief']);
    expect(result.saved).toBe('Jarl');
    expect(result.errors).toEqual([]);
  });

test('a JSON mod limits a culture ladder to some faiths and a faulty list is refused',
  async function ({ page }, testInfo) {
    const words = ['One', 'Two', 'Three', 'Four', 'Hill Chief', 'Six', 'Seven', 'Eight'];
    const mod = { name:'Hill titles', lexicons:{ cultures:{ gaelic:{ rank:{ faiths:['christian'], m:words, f:words } } } } };
    await openGameWithMods(page, testInfo, JSON.stringify(mod));
    const result = await page.evaluate(function (mod) {
      const before = JSON.stringify(FBDATA), out = {};
      function word(faith) { return FB.lexicon.rank(null, 4, { culture:'gaelic', faith:faith, viewer:null }).word; }
      function review(edit) {
        const copy = JSON.parse(JSON.stringify(mod));
        edit(copy.lexicons);
        return FB.mods.validate(copy).join(' ');
      }
      out.words = [word('catholic'), word('sunni')];
      out.valid = review(function () {});
      out.refused = [
        review(function (lex) { lex.cultures.gaelic.rank.faiths = []; }),
        review(function (lex) { lex.cultures.gaelic.rank.faiths = ['no_such_faith']; }),
        review(function (lex) { lex.cultures.gaelic.rank.faiths = ['christian', 'christian']; }),
        review(function (lex) { lex.faiths = { muslim:lex.cultures.gaelic }; })
      ].map(function (text) { return text.indexOf('rank.faiths must list known faiths') >= 0; });
      out.pure = before === JSON.stringify(FBDATA);
      return out;
    }, mod);
    expect(result).toEqual({ words:['Hill Chief', 'Emir'], valid:'', refused:[true, true, true, true], pure:true });
  });

test('titles and station permissions use the subject realm or immediate liege rather than the sovereign',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const me = { id:'e2e_player', sex:'m', religion:'catholic', culture:'frankish' };
      const npc = { id:'e2e_npc', sex:'f', religion:'catholic', culture:'frankish',
        homeProvinceId:'e2e_county' };
      const s = { start:{ era:'early_medieval', defaultGovernment:'territorial' },
        player:{ charId:me.id, tier:4, liege:'e2e_local', provinceId:'e2e_county' },
        chars:{ e2e_player:me, e2e_npc:npc },
        realms:{ player:{ id:'player', alive:true, rank:1, liege:'e2e_sovereign' },
          e2e_local:{ id:'e2e_local', alive:true, rank:1, liege:'e2e_sovereign' },
          e2e_sovereign:{ id:'e2e_sovereign', alive:true, rank:3, liege:null } },
        owner:{ e2e_county:'e2e_sovereign' }, holder:{ e2e_county:'e2e_local' },
        authority:{ governments:{ player:{ formId:'roman_civic' },
          e2e_local:{ formId:'regnum' }, e2e_sovereign:{ formId:'territorial' } } } };
      const lex = FBDATA.lexicons, original = lex.governments;
      function labels(word) {
        const rank = JSON.parse(JSON.stringify(lex.base.rank));
        rank.m[4] = rank.f[4] = word;
        return { rank:rank };
      }
      lex.governments = { roman_civic:labels('Civic Magistrate'),
        regnum:labels('Local Ruler'), territorial:labels('Sovereign Ruler') };
      FB.lexicon.reset();
      try {
        const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        const own = [FB.station.context(s.player, s).formId,
          FB.lexicon.context(s).government, FB.titleWordFor(s, 4)];
        const remote = [FB.station.context(npc, s).formId,
          FB.lexicon.context(s, { viewer:npc }).government,
          FB.characterRankTitleSnapshot(s, npc, 4).word];
        const explicit = FB.lexicon.rank(s, 4, { viewer:npc, realm:'e2e_sovereign' }).word;
        const pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
        s.realms.player.alive = false;
        const unlanded = [FB.station.context(s.player, s).formId,
          FB.lexicon.context(s).government, FB.titleWordFor(s, 4)];
        return { own:own, remote:remote, explicit:explicit, pure:pure, unlanded:unlanded };
      } finally { lex.governments = original; FB.lexicon.reset(); }
    });
    expect(result).toEqual({ own:['roman_civic','roman_civic','Civic Magistrate'],
      remote:['regnum','regnum','Local Ruler'], explicit:'Sovereign Ruler', pure:true,
      unlanded:['regnum','regnum','Local Ruler'] });
  });

test('the resolver prefers culture, then faith, then government, then era, then base',
  async function ({ page }, testInfo) {
    await start(page, testInfo, '867');
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const ctx = FB.lexicon.context(s);
      const saved = FBDATA.lexicons;
      const out = { ctx:ctx, steps:[] };
      try {
        FBDATA.lexicons = JSON.parse(JSON.stringify(saved));
        const lex = FBDATA.lexicons;
        function word(label) { return { one:label, other:label + 's' }; }
        lex.eras[ctx.era] = { terms:{ vassal:word('era vassal') } };
        lex.governments[ctx.government] = { terms:{ vassal:word('government vassal') } };
        lex.faiths.christian = { terms:{ vassal:word('ancestor vassal') } };
        lex.faiths[me.religion] = { terms:{ vassal:word('faith vassal') } };
        lex.cultures[me.culture] = { terms:{ vassal:word('culture vassal') } };
        FB.lexicon.reset();
        out.errors = FB.lexicon.validate();
        const order = [
          ['cultures', me.culture], ['faiths', me.religion], ['faiths', 'christian'],
          ['governments', ctx.government], ['eras', ctx.era]
        ];
        for (const step of order) {
          out.steps.push({ word:FB.term(s, 'vassal'),
            source:FB.lexicon.find(s, 'vassal').source });
          delete lex[step[0]][step[1]];
          FB.lexicon.reset();
        }
        out.steps.push({ word:FB.term(s, 'vassal'), source:FB.lexicon.find(s, 'vassal').source });
        lex.eras[ctx.era] = { terms:{ vassal:{ one:'client', other:'clients', title:'Client Lord' } } };
        FB.lexicon.reset();
        out.placeholders = FB.T('Your {term:vassal.other}; {Term:vassal}; {term:vassal.title}; ' +
          '{Term:liege}; {term:crown_authority.title}; {term:nowhere}');
        out.message = FB.renderMessage(FB.msg('news.test.lexicon_term',
          'A {term:vassal} kneels.', {}), { state:s, viewer:s.player.charId });
      } finally {
        FBDATA.lexicons = saved;
        FB.lexicon.reset();
      }
      out.after = FB.T('{Term:vassal.other}');
      return out;
    });
    expect(result.ctx.era).toBe('early_medieval');
    expect(result.ctx.government).toBe('territorial');
    expect(result.ctx.faith[0]).toBeTruthy();
    expect(result.ctx.faith).toContain('christian');
    expect(result.errors).toEqual([]);
    expect(result.steps.map(function (row) { return row.word; })).toEqual([
      'culture vassal', 'faith vassal', 'ancestor vassal', 'government vassal',
      'era vassal', 'vassal'
    ]);
    expect(result.steps[5].source).toBe('base');
    expect(result.placeholders).toBe('Your clients; Client; Client Lord; Liege; Crown Authority; nowhere');
    expect(result.message).toBe('A client kneels.');
    expect(result.after).toBe('Vassals');
  });

test('a rise path names ranks 0 to 3 ahead of every layer except institutional ranks',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const savedPaths = FBDATA.risePaths, savedLexicons = FBDATA.lexicons;
      const me = { id:'e2e_player', sex:'m', religion:'sunni', culture:'arabic' };
      const s = { start:{ id:'867', era:'early_medieval', defaultGovernment:'territorial' },
        date:{ year:867, season:0, day:1 }, player:{ charId:me.id, tier:1, flags:{} },
        chars:{ e2e_player:me }, realms:{} };
      function words(form) {
        return [0, 1, 2, 3, 4].map(function (tier) {
          return FB.lexicon.rank(s, tier, { realm:{ government:form } }).word;
        });
      }
      try {
        FBDATA.lexicons = JSON.parse(JSON.stringify(savedLexicons));
        FBDATA.lexicons.cultures.arabic = { rank:JSON.parse(JSON.stringify(savedLexicons.base.rank)) };
        FBDATA.lexicons.cultures.arabic.rank.m[4] = 'Culture Count';
        FB.lexicon.reset();
        const names = ['Path bound', 'Path free', 'Path notable', 'Path lord'];
        FBDATA.risePaths = { e2e_path:{ priority:1, selector:{ cultures:['arabic'] },
          rank:{ m:names, f:names } } };
        const path = words('territorial'), city = words('city_republic');
        FBDATA.risePaths = {};
        return { path:path, city:city, plain:words('territorial'), plainCity:words('city_republic') };
      } finally {
        FBDATA.risePaths = savedPaths;
        FBDATA.lexicons = savedLexicons;
        FB.lexicon.reset();
      }
    });
    expect(result.path).toEqual(['Path bound', 'Path free', 'Path notable', 'Path lord', 'Culture Count']);
    expect(result.plain).toEqual(['Serf', 'Freeholder', 'Gentry', 'Baron', 'Culture Count']);
    expect(result.city).toEqual(['Dependent', 'Citizen', 'Professional', 'Civic Notable', 'Senior Citizen']);
    expect(result.plainCity).toEqual(result.city);
  });

test('lexicon mods merge by layer and invalid entries are refused',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const out = {};
      function attempt(mod) {
        try { FB.mods.apply(mod); return 'ok'; } catch (error) { return error.message; }
      }
      out.unknownTerm = attempt({ lexicons:{ eras:{ early_medieval:{
        terms:{ thane:{ one:'thane', other:'thanes' } } } } } });
      out.badRank = attempt({ lexicons:{ faiths:{ muslim:{ rank:{ m:['A'], f:['B'] } } } } });
      out.badLayer = attempt({ lexicons:{ dynasty:{} } });
      out.unknownEra = attempt({ lexicons:{ eras:{ bronze_age:{ terms:{} } } } });
      out.applied = attempt({ lexicons:{
        base:{ terms:{ manor:{ one:'estate', other:'estates' } } },
        eras:{ late_antique:{ labels:{ holding:{ warhorse:{ name:'Cavalry mount' } } } } }
      } });
      out.manor = FB.T('Declare the {term:manor}');
      out.keptLabel = FBDATA.lexicons.eras.late_antique.labels.holding.good_mail.name;
      out.newLabel = FBDATA.lexicons.eras.late_antique.labels.holding.warhorse.name;
      out.keptRank = FBDATA.lexicons.eras.late_antique.rank.m[4];
      out.errors = FB.lexicon.validate();
      return out;
    });
    expect(result.unknownTerm).toContain('thane is not a base term');
    expect(result.badRank).toContain('rank needs m and f labels for every used ladder band');
    expect(result.badLayer).toContain('is not a lexicon layer');
    expect(result.unknownEra).toContain('names an unknown eras id');
    expect(result.applied).toBe('ok');
    expect(result.manor).toBe('Declare the estate');
    expect(result.keptLabel).toBe('Mail shirt');
    expect(result.newLabel).toBe('Cavalry mount');
    expect(result.keptRank).toBe('Comes');
    expect(result.errors).toEqual([]);
  });

test('mod words and faith properties win over registered dated words, and validation waits for the faith',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const ctx = { viewer:null, faith:'hindu_711' }, table = FBDATA.faithLexicons, original = table.hindu_711;
      const out = {};
      FB.mods.apply({ lexicons:{ faiths:{ hindu_711:{ terms:{ altar:{ one:'fire altar', other:'fire altars' } } } } } });
      out.altar = FB.term(null, 'altar', ctx);
      out.pulpit = FB.term(null, 'pulpit', ctx);
      out.applied = FB.lexicon.validate();
      const properties = FBDATA.religions.hindu_711.properties, head = properties.head;
      try {
        properties.head = { title:'Acharya' };
        FB.invalidateReligionData();
        out.head = FB.term(null, 'faith_head', ctx);
      } finally { properties.head = head; FB.invalidateReligionData(); }
      try {
        table.e2e_unpublished_faith = { terms:{ e2e_unknown:{ one:'x', other:'x' } } };
        FB.lexicon.reset();
        out.waiting = FB.lexicon.validate();
        table.hindu_711 = { terms:{ e2e_unknown:{ one:'x', other:'x' } } };
        out.unknownTerm = FB.lexicon.validate();
        table.hindu_711 = { terms:{}, rank:{} };
        out.extraField = FB.lexicon.validate();
      } finally {
        delete table.e2e_unpublished_faith;
        table.hindu_711 = original;
        FB.lexicon.reset();
      }
      out.restored = FB.lexicon.validate();
      return out;
    });
    expect(result).toEqual({ altar:'fire altar', pulpit:'recitation platform', applied:[], head:'Acharya',
      waiting:[], unknownTerm:['Lexicon faiths.hindu_711: term e2e_unknown is not a base term.'],
      extraField:['Lexicon faiths.hindu_711: a dated faith entry holds terms only.'], restored:[] });
  });

/* Developer-only or non-display literals that may keep a political word. */
const ALLOWED = new Map([
  ['vassal hierarchy', 'save repair diagnostic label'],
  ['liege edges', 'treasury integrity diagnostic label'],
  [' has missing liege ', 'bookmark validation fault for authors'],
  [' has a liege cycle.', 'bookmark validation fault for authors'],
  ['World annual phase: vassal breakaways', 'profiler phase name'],
  ['Duchy of ', 'legacy realm-name migration prefix'],
  ['Kingdom of ', 'legacy realm-name migration prefix'],
  ['Empire of ', 'legacy realm-name migration prefix'],
  ['duchy ', 'bookmark author diagnostic'],
  ['kingdom ', 'bookmark author diagnostic'],
  [' has invalid duchy ', 'bookmark author diagnostic'],
  [' has invalid kingdom ', 'bookmark author diagnostic'],
  [' has invalid empire ', 'bookmark author diagnostic'],
  ['market endowment duchies must be an object.', 'market schema diagnostic'],
  ['market endowments name unknown duchy ', 'market schema diagnostic'],
  ['market duchy ', 'market schema diagnostic'],
  [' needs an island duchy and unique mainland duchies.', 'ambition schema diagnostic'],
  ['A holy-war story must name an existing kingdom.', 'story schema diagnostic'],
  ['A holy-war story must name existing kingdoms.', 'story schema diagnostic'],
  ['unknown kingdom ', 'bookmark schema diagnostic'],
  ['declare one provinceIds or duchies list.', 'bookmark schema diagnostic'],
  [' greatHolyWar has invalid sacred kingdom ', 'holy-war schema diagnostic'],
  [' greatHolyWar has invalid crisis kingdom ', 'holy-war schema diagnostic'],
  ['must hold whole numbers for min, max, loyaltyMin or loyaltyMax, or household, king or any for of.',
    'rise follower condition schema diagnostic; king is the literal value of the of field'],
  [' kingdom', 'map search keyword, never displayed'],
  [' duchy', 'map search keyword, never displayed'],
  ['governance realm council parliament estates crown authority vassal king emperor',
    'Guide search keywords, never displayed'],
  ['governance realm domain obligations vassals blocs institution political actions castellan',
    'Guide search keywords, never displayed'],
  ['office appointment honor consul mandate claimant emperor legitimacy roman curialis',
    'Guide search keywords, never displayed'],
  ['estates parliament assembly aid scutage vote bloc motion liege service',
    'Guide search keywords, never displayed'],
  ['council officer seneschal constable treasurer almoner chamberlain crown authority charter king',
    'Guide search keywords, never displayed'],
  ['agenda ruler program court review priority stance king step',
    'Guide search keywords, never displayed']
]);
const WORD = /\b(?:vassals?|lieges?|fiefs?|crown authority|knights?|barons?|serfs?|manors?|duchy|duchies|kingdoms?|empires?|dukes?|duchess|duchesses|kings?|queens?|emperors?|empress|empresses)\b/i;

test('engine display text names political terms only through the lexicon',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'The source lint reads files in Node and needs one browser target.');
    const problems = [];
    for (const source of engineSources()) {
      if (source.file === 'js/lexicon.js') continue;
      let changelogEnd = 0;
      if (source.file === 'js/main.js') {
        const startLine = source.lines.findIndex(function (line) {
          return /^FB\.CHANGELOG = \[/.test(line);
        });
        changelogEnd = startLine + source.lines.slice(startLine).findIndex(function (line) {
          return /^\s*\];/.test(line);
        }) + 1;
      }
      for (const literal of source.scan.literals) {
        const value = literal.value;
        if (literal.line <= changelogEnd) continue;
        if (!WORD.test(value.replace(/\{[^{}]*\}/g, ''))) continue;
        /* ids, keys, selectors and markup fragments are not display text */
        if (/^[a-z0-9_.:-]+$/i.test(value) && !/^[A-Z][a-z]+$/.test(value)) continue;
        if (/[<>]|data-|aria-|class=|\bid="|^[.#]|^\s*"/.test(value)) continue;
        if (ALLOWED.has(value)) continue;
        problems.push(source.file + ':' + literal.line + ': ' + value);
      }
    }
    expect(problems).toEqual([]);
  });

test('faith-derived terms resolve from faith properties, inherit lineage, yield to explicit entries, and fall back when absent',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      const me = { id:'e2e_viewer', sex:'m', religion:'catholic', culture:'frankish' };
      const s = {
        start:{ era:'early_medieval', defaultGovernment:'territorial' },
        player:{ charId:me.id, tier:4 },
        chars:{ e2e_viewer:me }
      };
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      function lookup(termId, faith, form, sex) {
        return FB.term(s, termId, { viewer:null, faith:faith, form:form, sex:sex });
      }
      function sourceOf(termId, faith) {
        const found = FB.lexicon.find(s, termId, { viewer:null, faith:faith });
        return found ? found.source : null;
      }
      const derived = {
        cleric:{
          catholic:lookup('cleric', 'catholic'),
          catholicPlural:lookup('cleric', 'catholic', 'other'),
          sunni:lookup('cleric', 'sunni'),
          sunniPlural:lookup('cleric', 'sunni', 'other'),
          ashari:lookup('cleric', 'ashari'),
          zoroastrian:lookup('cleric', 'zoroastrian'),
          jewish:lookup('cleric', 'jewish'),
          karaite:lookup('cleric', 'karaite')
        },
        deity:{
          catholic:lookup('deity', 'catholic'),
          sunni:lookup('deity', 'sunni'),
          ashari:lookup('deity', 'ashari'),
          zoroastrian:lookup('deity', 'zoroastrian'),
          jewish:lookup('deity', 'jewish'),
          norse:lookup('deity', 'norse_pagan')
        },
        temple:{
          catholic:lookup('temple', 'catholic'),
          catholicPlural:lookup('temple', 'catholic', 'other'),
          sunni:lookup('temple', 'sunni'),
          sunniPlural:lookup('temple', 'sunni', 'other'),
          zoroastrian:lookup('temple', 'zoroastrian'),
          jewish:lookup('temple', 'jewish')
        },
        faithHead:{
          catholic:lookup('faith_head', 'catholic'),
          catholicSource:sourceOf('faith_head', 'catholic'),
          sunni:lookup('faith_head', 'sunni'),
          ashari:lookup('faith_head', 'ashari'),
          ashariSource:sourceOf('faith_head', 'ashari'),
          nicene:lookup('faith_head', 'nicene'),
          ibadi:lookup('faith_head', 'ibadi'),
          ibadiSource:sourceOf('faith_head', 'ibadi'),
          eastSyriac:lookup('faith_head', 'east_syriac'),
          eastSyriacSource:sourceOf('faith_head', 'east_syriac'),
          zoroastrian:lookup('faith_head', 'zoroastrian'),
          zoroastrianSource:sourceOf('faith_head', 'zoroastrian')
        },
        monastic:{
          catholicM:lookup('monastic', 'catholic', 'one', 'm'),
          catholicMPlural:lookup('monastic', 'catholic', 'other', 'm'),
          catholicMTitle:lookup('monastic', 'catholic', 'title', 'm'),
          catholicF:lookup('monastic', 'catholic', 'one', 'f'),
          catholicFPlural:lookup('monastic', 'catholic', 'other', 'f'),
          catholicFTitle:lookup('monastic', 'catholic', 'title', 'f'),
          sunni:lookup('monastic', 'sunni', 'one', 'm'),
          sunniPlural:lookup('monastic', 'sunni', 'other', 'm'),
          zoroastrian:lookup('monastic', 'zoroastrian', 'one', 'f'),
          karaite:lookup('monastic', 'karaite', 'one', 'm')
        },
        abbot:{
          catholicM:lookup('abbot', 'catholic', 'one', 'm'),
          catholicMPlural:lookup('abbot', 'catholic', 'other', 'm'),
          catholicF:lookup('abbot', 'catholic', 'one', 'f'),
          catholicFPlural:lookup('abbot', 'catholic', 'other', 'f'),
          sunni:lookup('abbot', 'sunni', 'one', 'm'),
          sunniF:lookup('abbot', 'sunni', 'one', 'f'),
          sunniSource:sourceOf('abbot', 'sunni')
        },
        legacyTokens:{
          catholic:[FB.godWord('catholic', null), FB.holyWord('catholic', null), FB.templeWord('catholic', null)],
          sunni:[FB.godWord('sunni', null), FB.holyWord('sunni', null), FB.templeWord('sunni', null)],
          zoroastrian:[FB.godWord('zoroastrian', null), FB.holyWord('zoroastrian', null), FB.templeWord('zoroastrian', null)]
        },
        placeholders:FB.tsub('{Term:cleric} at the {term:temple} serves {term:deity} under the {term:faith_head}.',
          {}, { state:s, viewer:me })
      };

      const saved = FBDATA.lexicons;
      const overrides = {};
      try {
        FBDATA.lexicons = JSON.parse(JSON.stringify(saved));
        const lex = FBDATA.lexicons;
        lex.eras.early_medieval = { terms:{ faith_head:{ one:'Metropolitan', other:'Metropolitans' } } };
        lex.faiths.muslim.terms = { cleric:{ one:'faqih', other:'faqihs' } };
        lex.faiths.catholic = { terms:{ faith_head:{ one:'Pontiff', other:'Pontiffs' } } };
        lex.cultures.frankish = { terms:{ cleric:{ one:'chaplain', other:'chaplains' } } };
        FB.lexicon.reset();
        overrides.errors = FB.lexicon.validate();
        overrides.ancestorExplicit = lookup('cleric', 'sunni');
        overrides.ancestorExplicitSource = sourceOf('cleric', 'sunni');
        overrides.catholicExplicitHead = lookup('faith_head', 'catholic');
        overrides.catholicExplicitHeadSource = sourceOf('faith_head', 'catholic');
        overrides.sunniDerivedHeadBeatsEra = lookup('faith_head', 'sunni');
        overrides.headNullUsesEra = lookup('faith_head', 'ibadi');
        overrides.headNullEraSource = sourceOf('faith_head', 'ibadi');
        overrides.cultureBeatsFaith = FB.term(s, 'cleric', { viewer:me });
        overrides.cultureSource = FB.lexicon.find(s, 'cleric', { viewer:me }).source;

        lex.faiths.sunni = { terms:{ cleric:{ one:'shaykh', other:'shaykhs' } } };
        FB.lexicon.reset();
        overrides.childExplicitBeatsAncestor = lookup('cleric', 'ashari');
        overrides.childExplicitSource = sourceOf('cleric', 'ashari');
      } finally {
        FBDATA.lexicons = saved;
        FB.lexicon.reset();
      }
      const pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
      return { derived:derived, overrides:overrides, pure:pure };
    });

    expect(result.derived.cleric).toEqual({
      catholic:'priest', catholicPlural:'priests',
      sunni:'imam', sunniPlural:'imams', ashari:'imam',
      zoroastrian:'mobed', jewish:'rabbi', karaite:'teacher'
    });
    expect(result.derived.deity).toEqual({
      catholic:'God', sunni:'Allah', ashari:'Allah',
      zoroastrian:'Ahura Mazda', jewish:'the Lord', norse:'the gods'
    });
    expect(result.derived.temple).toEqual({
      catholic:'church', catholicPlural:'churches',
      sunni:'mosque', sunniPlural:'mosques',
      zoroastrian:'fire temple', jewish:'synagogue'
    });
    expect(result.derived.faithHead).toEqual({
      catholic:'Pope', catholicSource:'religion.catholic',
      sunni:'Caliph', ashari:'Caliph', ashariSource:'religion.sunni',
      nicene:'Bishop of Rome',
      ibadi:'Pope', ibadiSource:'base',
      eastSyriac:'Pope', eastSyriacSource:'base',
      zoroastrian:'Pope', zoroastrianSource:'base'
    });
    expect(result.derived.monastic).toEqual({
      catholicM:'monk', catholicMPlural:'monks', catholicMTitle:'Monk',
      catholicF:'nun', catholicFPlural:'nuns', catholicFTitle:'Nun',
      sunni:'scholar', sunniPlural:'scholars',
      zoroastrian:'herbad', karaite:'student'
    });
    expect(result.derived.abbot).toEqual({
      catholicM:'abbot', catholicMPlural:'abbots',
      catholicF:'abbess', catholicFPlural:'abbesses',
      sunni:'abbot', sunniF:'abbess', sunniSource:'base'
    });
    expect(result.derived.legacyTokens).toEqual({
      catholic:['God', 'priest', 'church'],
      sunni:['Allah', 'imam', 'mosque'],
      zoroastrian:['Ahura Mazda', 'mobed', 'fire temple']
    });
    expect(result.derived.placeholders).toBe('Priest at the church serves God under the Pope.');
    expect(result.overrides).toEqual({
      errors:[],
      ancestorExplicit:'faqih', ancestorExplicitSource:'faiths.muslim',
      catholicExplicitHead:'Pontiff', catholicExplicitHeadSource:'faiths.catholic',
      sunniDerivedHeadBeatsEra:'Caliph',
      headNullUsesEra:'Metropolitan', headNullEraSource:'eras.early_medieval',
      cultureBeatsFaith:'chaplain', cultureSource:'cultures.frankish',
      childExplicitBeatsAncestor:'shaykh', childExplicitSource:'faiths.sunni'
    });
    expect(result.pure).toBe(true);
  });

const TERM_LIKE = /\{[Tt]erm:[^}]*\}/g;
const TERM_VALID = /^\{[Tt]erm:([a-z][a-z0-9_]*)(?:\.(one|other|title))?\}$/;

function checkTermPlaceholdersInText(text, where, baseTerms, problems) {
  let seen = 0;
  TERM_LIKE.lastIndex = 0;
  let match;
  while ((match = TERM_LIKE.exec(text)) !== null) {
    seen++;
    const token = match[0];
    const parsed = TERM_VALID.exec(token);
    if (!parsed) {
      problems.push(where + ': malformed term placeholder ' + token);
    } else if (!baseTerms.has(parsed[1])) {
      problems.push(where + ': unknown lexicon term ' + parsed[1] + ' in ' + token);
    }
  }
  return seen;
}

function checkDisplayValuePlaceholders(value, where, baseTerms, problems) {
  if (typeof value === 'string') {
    return checkTermPlaceholdersInText(value, where, baseTerms, problems);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 0;
  let seen = 0;
  for (const key of Object.keys(value)) {
    if (key === 'select' || key === 'param') continue;
    seen += checkDisplayValuePlaceholders(value[key], where + '.' + key, baseTerms, problems);
  }
  return seen;
}

function checkEventDisplayPlaceholders(events, baseTerms) {
  const problems = [];
  let seen = 0;
  for (const ev of events) {
    const id = ev && ev.id ? ev.id : '<unnamed>';
    seen += checkDisplayValuePlaceholders(ev.title, id + '.title', baseTerms, problems);
    seen += checkDisplayValuePlaceholders(ev.text, id + '.text', baseTerms, problems);
    seen += checkDisplayValuePlaceholders(ev.worldNews, id + '.worldNews', baseTerms, problems);
    for (let i = 0; i < (ev.options || []).length; i++) {
      const opt = ev.options[i];
      const base = id + '.options[' + i + ']';
      seen += checkDisplayValuePlaceholders(opt.label, base + '.label', baseTerms, problems);
      seen += checkDisplayValuePlaceholders(opt.desc, base + '.desc', baseTerms, problems);
      seen += checkDisplayValuePlaceholders(opt.text, base + '.text', baseTerms, problems);
      if (opt.effects) seen += checkDisplayValuePlaceholders(opt.effects.log, base + '.effects.log', baseTerms, problems);
      if (opt.success) {
        seen += checkDisplayValuePlaceholders(opt.success.text, base + '.success.text', baseTerms, problems);
        if (opt.success.effects) {
          seen += checkDisplayValuePlaceholders(opt.success.effects.log, base + '.success.effects.log', baseTerms, problems);
        }
      }
      if (opt.failure) {
        seen += checkDisplayValuePlaceholders(opt.failure.text, base + '.failure.text', baseTerms, problems);
        if (opt.failure.effects) {
          seen += checkDisplayValuePlaceholders(opt.failure.effects.log, base + '.failure.effects.log', baseTerms, problems);
        }
      }
    }
  }
  return { problems:problems, seen:seen };
}

function checkEventSourcePlaceholders(file, text, baseTerms) {
  const problems = [];
  let seen = 0;
  const scan = scanSource(text.replace(/\r\n/g, '\n'));
  for (const literal of scan.literals) {
    seen += checkTermPlaceholdersInText(literal.value, file + ':' + literal.line, baseTerms, problems);
  }
  return { problems:problems, seen:seen };
}

test('every {term:...} and {Term:...} placeholder in data/events_*.js display text names a base term',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'The event-pack scan reads files in Node and needs one browser target.');
    await openGame(page, testInfo);
    const live = await page.evaluate(function () {
      const events = (FBDATA.events || []).map(function (ev) {
        return {
          id:ev.id, title:ev.title, text:ev.text, worldNews:ev.worldNews,
          options:(ev.options || []).map(function (opt) {
            return {
              label:opt.label, desc:opt.desc, text:opt.text,
              effects:opt.effects ? { log:opt.effects.log } : null,
              success:opt.success ? { text:opt.success.text,
                effects:opt.success.effects ? { log:opt.success.effects.log } : null } : null,
              failure:opt.failure ? { text:opt.failure.text,
                effects:opt.failure.effects ? { log:opt.failure.effects.log } : null } : null
            };
          })
        };
      });
      return { baseTerms:Object.keys(FBDATA.lexicons.base.terms), events:events };
    });
    const baseTerms = new Set(live.baseTerms);
    for (const id of ['deity', 'cleric', 'temple', 'faith_head', 'monastic', 'abbot']) {
      expect(baseTerms.has(id), 'missing base term ' + id).toBe(true);
    }

    expect(eventPackFiles.length).toBeGreaterThanOrEqual(30);
    const fileProblems = [];
    let fileSeen = 0;
    for (const relPath of eventPackFiles) {
      const text = fs.readFileSync(path.join(gameRoot, relPath), 'utf8');
      const checked = checkEventSourcePlaceholders(relPath, text, baseTerms);
      fileSeen += checked.seen;
      fileProblems.push.apply(fileProblems, checked.problems);
    }
    expect(fileSeen).toBeGreaterThan(0);
    expect(fileProblems).toEqual([]);

    const liveChecked = checkEventDisplayPlaceholders(live.events, baseTerms);
    expect(liveChecked.problems).toEqual([]);

    const validStaged = checkEventDisplayPlaceholders([{
      id:'staged_valid',
      title:'{Term:cleric} at the {term:temple}',
      text:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'The {term:monastic.other} obey the {term:abbot} under {term:deity}.',
        other:'The {term:faith_head.title} answers the {term:cleric.other}.'
      } } },
      options:[{ label:'Ask the {term:cleric}', desc:'Speak to the {term:abbot.other}.',
        effects:{ log:'Visited the {term:temple.other}.' } }]
    }], baseTerms);
    expect(validStaged.problems).toEqual([]);
    expect(validStaged.seen).toBe(10);

    const invalidStaged = checkEventDisplayPlaceholders([{
      id:'staged_unknown',
      title:'The {term:no_such_term} speaks',
      text:'A {Term:also_unknown.other} waits.',
      options:[{
        label:'Greet the {term:cleric.bogus}',
        desc:'Ask the {term:cleric}',
        success:{ text:'Spoke with {term:missing_in_success}.', effects:{ log:'Logged {Term:missing_log}.' } }
      }]
    }], baseTerms);
    expect(invalidStaged.problems).toEqual([
      'staged_unknown.title: unknown lexicon term no_such_term in {term:no_such_term}',
      'staged_unknown.text: unknown lexicon term also_unknown in {Term:also_unknown.other}',
      'staged_unknown.options[0].label: malformed term placeholder {term:cleric.bogus}',
      'staged_unknown.options[0].success.text: unknown lexicon term missing_in_success in {term:missing_in_success}',
      'staged_unknown.options[0].success.effects.log: unknown lexicon term missing_log in {Term:missing_log}'
    ]);

    const invalidSource = checkEventSourcePlaceholders('data/events_staged.js',
      'FBDATA.events.push({ id:"staged_src", text:"The {term:nonexistent_word} arrives." });', baseTerms);
    expect(invalidSource.problems).toEqual([
      'data/events_staged.js:1: unknown lexicon term nonexistent_word in {term:nonexistent_word}'
    ]);
  });

test('event vocabulary base terms resolve to exact English in a 1066 campaign',
  async function ({ page }, testInfo) {
    const expected = {
      alehouse: { one:'ale-house', other:'ale-houses', title:'Ale-house' },
      almoner: { one:'almoner', other:'almoners', title:'Almoner' },
      altar: { one:'altar', other:'altars', title:'Altar' },
      bailiff: { one:'bailiff', other:'bailiffs', title:'Bailiff' },
      barony: { one:'barony', other:'baronies', title:'Barony' },
      bishop: { one:'bishop', other:'bishops', title:'Bishop' },
      boon_day: { one:'boon-day', other:'boon-days', title:'Boon-day' },
      chamberlain: { one:'chamberlain', other:'chamberlains', title:'Chamberlain' },
      chapel: { one:'chapel', other:'chapels', title:'Chapel' },
      clergy: { one:'clergy', other:'clergy', title:'Clergy' },
      constable: { one:'constable', other:'constables', title:'Constable' },
      count: { one:'count', other:'counts', title:'Count' },
      demesne: { one:'demesne', other:'demesnes', title:'Demesne' },
      enfeoffment: { one:'enfeoffment', other:'enfeoffments', title:'Enfeoffment' },
      exchequer: { one:'exchequer', other:'exchequers', title:'Exchequer' },
      farm_sow: { one:'sow', other:'sows', title:'Sow' },
      freehold: { one:'freehold', other:'freeholds', title:'Freehold' },
      freeholder: { one:'freeholder', other:'freeholders', title:'Freeholder' },
      furlong: { one:'furlong', other:'furlongs', title:'Furlong' },
      gentry: { one:'gentry', other:'gentry', title:'Gentry' },
      guild: { one:'guild', other:'guilds', title:'Guild' },
      guildsman: { one:'guildsman', other:'guildsmen', title:'Guildsman' },
      herald: { one:'herald', other:'heralds', title:'Herald' },
      heraldic_arms: { one:'arms', other:'arms', title:'Arms' },
      hospitality_drink: { one:'wine', other:'wines', title:'Wine' },
      hunt_quarry: { one:'boar', other:'boars', title:'Boar' },
      joust: { one:'joust', other:'jousts', title:'Joust' },
      marshal: { one:'marshal', other:'marshals', title:'Marshal' },
      minor_coin: { one:'penny', other:'pennies', title:'Penny' },
      moot: { one:'moot', other:'moots', title:'Moot' },
      parish: { one:'parish', other:'parishes', title:'Parish' },
      pilgrim: { one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
      pilgrimage: { one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
      plough: { one:'plough', other:'ploughs', title:'Plough' },
      plow: { one:'plow', other:'plows', title:'Plow' },
      prior: { one:'prior', other:'priors', title:'Prior' },
      pulpit: { one:'pulpit', other:'pulpits', title:'Pulpit' },
      reeve: { one:'reeve', other:'reeves', title:'Reeve' },
      sacred_emblem: { one:'relic', other:'relics', title:'Relic' },
      seneschal: { one:'seneschal', other:'seneschals', title:'Seneschal' },
      sergeant: { one:'sergeant', other:'sergeants', title:'Sergeant' },
      serjeant: { one:'serjeant', other:'serjeants', title:'Serjeant' },
      sheriff: { one:'sheriff', other:'sheriffs', title:'Sheriff' },
      skald: { one:'skald', other:'skalds', title:'Skald' },
      steward: { one:'steward', other:'stewards', title:'Steward' },
      tallage: { one:'tallage', other:'tallages', title:'Tallage' },
      tithe: { one:'tithe', other:'tithes', title:'Tithe' },
      tourney: { one:'tourney', other:'tourneys', title:'Tourney' },
      wedding_livestock: { one:'pig', other:'pigs', title:'Pig' }
    };
    await start(page, testInfo, '1066');
    const result = await page.evaluate(function (ids) {
      const s = FB.state;
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const resolved = {};
      for (const id of ids) {
        const found = FB.lexicon.find(s, id);
        resolved[id] = {
          source:found ? found.source : null,
          one:FB.T('{term:' + id + '}'),
          other:FB.T('{term:' + id + '.other}'),
          title:FB.T('{term:' + id + '.title}'),
          cap:FB.T('{Term:' + id + '}')
        };
      }
      return {
        errors:FB.lexicon.validate(),
        totalBaseTerms:Object.keys(FBDATA.lexicons.base.terms).length,
        resolved:resolved,
        pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter()
      };
    }, Object.keys(expected));

    expect(result.errors).toEqual([]);
    expect(result.totalBaseTerms).toBe(77);
    expect(result.pure).toBe(true);
    for (const id of Object.keys(expected)) {
      expect(result.resolved[id]).toEqual({
        source:'base',
        one:expected[id].one,
        other:expected[id].other,
        title:expected[id].title,
        cap:expected[id].title
      });
    }
  });
