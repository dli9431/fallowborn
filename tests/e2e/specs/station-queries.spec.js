'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/eras.js', 'data/government_ladders.js', 'data/political_institutions.js', 'data/starts_1241.js',
  'data/starts_courts_800.js', 'js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { engineSources } = require('../support/source-literals');

const allowlistPath = path.resolve(__dirname, '..', 'fixtures', 'engine-ids',
  'station-allowlist.json');
const kinds = ['save', 'validation'];
const operator = '(?:===?|!==?|<=?|>=?)';
const number = '-?\\d+(?:\\.\\d+)?';
const member = '\\.\\s*(?:tier|rank|station)\\b';
/* x.tier >= 3, (x.rank || 0) < 1, and the reversed 3 <= x.tier. Comments
   and strings are already masked out of the scanned lines. */
const comparisons = [
  new RegExp(member + '\\s*(?:\\|\\|\\s*' + number + '\\s*\\)\\s*)?' + operator + '\\s*' + number),
  new RegExp('(?:^|[^\\w$.])' + number + '\\s*' + operator +
    '\\s*\\(?\\s*[\\w$.\\[\\]()]*' + member),
  new RegExp('FB\\.(?:stationOf|playerStation)\\([^()]*\\)\\s*' + operator + '\\s*' + number)
];

test('bound personal starts require the free unlanded station query without mutating campaign facts', async function ({page}, info) {
  await openGame(page,info);
  expect(await page.evaluate(function () {
    const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
    const query = FB.station.isFreeUnlanded, results = [];
    try {
      for (const kind of ['originalPrincipal','existingPerson']) {
        const scenario = FBDATA.startScenarios.find(function (row) { return row[kind]; });
        const bookmark = FB.bookmark(scenario.bookmarkIds[0]);
        const profile = kind === 'originalPrincipal' ? FB.originalPrincipalStartProfile : FB.existingPersonStartProfile;
        results.push(!!profile(scenario,bookmark));
        for (const tier of [1,2])
          results.push(!!profile(Object.assign({},scenario,{tier:tier}),bookmark));
        for (const tier of [0,3,-1,1.5,'1',null])
          results.push(profile(Object.assign({},scenario,{tier:tier}),bookmark) === null);
        let calls = 0;
        FB.station.isFreeUnlanded = function () { calls++; return false; };
        results.push(profile(scenario,bookmark) === null && calls === 1);
        FB.station.isFreeUnlanded = query;
      }
    } finally { FB.station.isFreeUnlanded = query; }
    return {valid:results.every(Boolean), pure:JSON.stringify(FB.state) === before && FB.getRngState() === rng && FB.getUidCounter() === uid};
  })).toEqual({valid:true,pure:true});
});

/* Every engine line outside js/station.js that compares a .tier, .rank or .station
   member with a number. */
function findings() {
  const out = new Map();
  for (const source of engineSources()) {
    if (source.file === 'js/station.js') continue;
    source.scan.maskedLines.forEach(function (masked, index) {
      if (!comparisons.some(function (pattern) { return pattern.test(masked); })) return;
      const text = source.lines[index].trim();
      const key = source.file + '\n' + text;
      const row = out.get(key) || { file:source.file, source:text, lines:[] };
      row.lines.push(index + 1);
      out.set(key, row);
    });
  }
  return out;
}

test('engine code compares tiers and ranks only through station queries',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'The source lint reads files in Node and needs one browser target.');

    const allowlist = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'));
    const problems = [];
    const allowed = new Map();
    for (const entry of allowlist.entries) {
      const key = entry.file + '\n' + entry.source;
      if (kinds.indexOf(entry.kind) < 0 || !entry.reason) {
        problems.push('allowlist entry needs a known kind and a reason: ' +
          entry.file + ': ' + entry.source);
      }
      if (allowed.has(key)) problems.push('duplicate allowlist entry: ' + entry.file + ': ' + entry.source);
      allowed.set(key, entry);
    }

    const found = findings();
    found.forEach(function (row, key) {
      const entry = allowed.get(key);
      const where = row.file + ':' + row.lines.join(',') + ': ' + row.source;
      if (!entry) {
        problems.push('numeric tier or rank comparison; ask FB.station or FB.realmRank: ' + where);
      } else if (row.lines.length > (entry.count || 1)) {
        problems.push('more occurrences than allowed (' + (entry.count || 1) + '): ' + where);
      }
    });
    allowed.forEach(function (entry, key) {
      const row = found.get(key);
      const seen = row ? row.lines.length : 0;
      if (seen < (entry.count || 1)) {
        problems.push('stale allowlist entry, remove or lower it (' + seen + ' found): ' +
          entry.file + ': ' + entry.source);
      }
    });
    expect(problems, problems.join('\n')).toEqual([]);
  });

test('the lint pattern catches each comparison shape it is meant to reject',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'The source lint pattern needs one browser target.');
    const rejected = [
      'if (p.tier >= 3) x();',
      'return state.player.tier === 0;',
      'if (state.realms[rid].rank < 3) return;',
      'const ok = (realm.rank || 0) < 1;',
      'if (4 <= p.tier) x();',
      'a = s.player.tier!==2;',
      'if (c.station >= 2) x();',
      'if (FB.stationOf(c) < 3) x();',
      'if (FB.playerStation(state) < 2) x();'
    ];
    const accepted = [
      'if (FB.station.isLanded(p)) x();',
      'p.tier = 3;',
      'const index = p.tier + 1;',
      'if (mine.rank < inherited.rank) x();',
      'const scale = [0, 0, 0.05][p.tier] || 0;'
    ];
    rejected.forEach(function (line) {
      expect(comparisons.some(function (pattern) { return pattern.test(line); }), line).toBe(true);
    });
    accepted.forEach(function (line) {
      expect(comparisons.some(function (pattern) { return pattern.test(line); }), line).toBe(false);
    });
  });

test('station and realm rank queries give the feudal ladder answers',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const problems = await page.evaluate(function () {
      const S = FB.station, R = FB.realmRank, out = [];
      const tierRules = {
        isSerf:function (t) { return t === 0; },
        isFreeholder:function (t) { return t === 1; },
        isGentry:function (t) { return t === 2; },
        isBaron:function (t) { return t === 3; },
        isCount:function (t) { return t === 4; },
        isDuke:function (t) { return t === 5; },
        isKing:function (t) { return t === 6; },
        isEmperor:function (t) { return t === 7; },
        isFree:function (t) { return t >= 1; },
        isGentle:function (t) { return t >= 2; },
        isLanded:function (t) { return t >= 3; },
        isFreeUnlanded:function (t) { return t >= 1 && t <= 2; },
        rulesRealm:function (t) { return t >= 4; },
        holdsCounty:function (t) { return t >= 4; },
        sitsInEstates:function (t) { return t >= 3 && t <= 5; },
        isDucal:function (t) { return t >= 5; },
        isRoyal:function (t) { return t >= 6; },
        mayHoldCouncil:function (t) { return t >= 6; },
        isImperial:function (t) { return t >= 7; },
        mayCommand:function (t) { return t >= 3; },
        mayAdministerJustice:function (t) { return t >= 3; },
        mayArrangeDynasticMarriage:function (t) { return t >= 3; },
        maySeekCounty:function () { return false; }
      };
      const rankRules = {
        isCounty:function (r) { return r === 1; },
        isDuchy:function (r) { return r === 2; },
        isKingdom:function (r) { return r === 3; },
        isEmpire:function (r) { return r === 4; },
        isTerritorial:function (r) { return r >= 1; },
        isDucal:function (r) { return r >= 2; },
        isRoyal:function (r) { return r >= 3; },
        isImperial:function (r) { return r >= 4; }
      };
      const roles = ['serf', 'commoner', 'gentry', 'lord', 'lord', 'lord', 'crowned', 'crowned'];
      const tierHelpers = ['reaches','exceeds','societalRole','bandCount','meanings','has',
        'socialClass','realmRank','above','higherTier','same','promotion','next','previous','succession',
        'tierFor','lowerSocialClass','titlesValid','context','definition','validateLadder',
        'usesStanding','subject','rulerRealm','workRoles'];
      const work = ['labor','craft','trading','civic','arms','clergy','cloister','learned','noble'];
      if (JSON.stringify(S.workRoles) !== JSON.stringify(work)) out.push('workRoles ' + S.workRoles);
      /* The realm a household answers to: its own, then its liege, then the
         holder and the owner of its home county. */
      const household = { player:{ provinceId:'home', liege:'liege' }, realms:{ player:{ alive:true } },
        holder:{ home:'holder' }, owner:{ home:'owner' } };
      const answers = [S.rulerRealm(household)];
      household.realms.player.alive = false;
      answers.push(S.rulerRealm(household));
      household.player.liege = null;
      answers.push(S.rulerRealm(household));
      household.holder = {};
      answers.push(S.rulerRealm(household));
      if (answers.join() !== 'player,liege,holder,owner') out.push('rulerRealm ' + answers);

      /* A rank held without land (player.landlessRank) is the person's own and
         counts only while the landed rank is below it. */
      function holder(tier, row) {
        return { player:{ charId:'holder', tier:tier, landlessRank:row }, chars:{ holder:{} },
          realms:{}, start:{} };
      }
      const held = holder(1, { tier:4, charId:'holder' });
      const stored = JSON.stringify(held);
      const rank = S.personalRank(held);
      if (!rank || rank.tier !== 4 || rank.realmId !== null) out.push('personalRank held ' + JSON.stringify(rank));
      if (S.personalSubject(held).tier !== 4 || S.personalSubject(held) === held.player)
        out.push('personalSubject held');
      if (S.personalTier(held) !== 4) out.push('personalTier held');
      if (JSON.stringify(held) !== stored) out.push('personal rank queries changed the state');
      [ holder(1), holder(4, { tier:4, charId:'holder' }), holder(5, { tier:4, charId:'holder' }),
        holder(1, { tier:'4', charId:'holder' }), holder(1, { tier:4, charId:'former' }) ].forEach(function (s, i) {
        if (S.personalRank(s) !== null) out.push('personalRank without a rank ' + i);
        if (S.personalSubject(s) !== s.player) out.push('personalSubject without a rank ' + i);
        if (S.personalTier(s) !== s.player.tier) out.push('personalTier without a rank ' + i);
      });
      /* An heir holds it only while heading the following it names. */
      const headed = FB.mobile.headedFollowing;
      try {
        const heir = holder(1, { tier:4, charId:'former', realmId:'band' });
        FB.mobile.headedFollowing = function () { return 'band'; };
        const inherited = S.personalRank(heir);
        if (!inherited || inherited.realmId !== 'band' || S.personalTier(heir) !== 4) out.push('personalRank heir');
        FB.mobile.headedFollowing = function () { return 'other'; };
        if (S.personalRank(heir) !== null || S.personalTier(heir) !== 1) out.push('personalRank other following');
      } finally { FB.mobile.headedFollowing = headed; }
      tierHelpers.push('personalRank', 'personalSubject', 'personalTier');

      Object.keys(S).forEach(function (name) {
        if (!tierRules[name] && tierHelpers.indexOf(name) < 0) out.push('untested station query ' + name);
      });
      Object.keys(R).forEach(function (name) {
        if (!rankRules[name] && ['tier','above','higherRank','same'].indexOf(name) < 0) out.push('untested realm rank query ' + name);
      });

      for (let t = 0; t <= 7; t++) {
        Object.keys(tierRules).forEach(function (name) {
          const want = tierRules[name](t);
          if (S[name]({ tier:t }) !== want) out.push(name + ' subject tier ' + t);
          if (S[name](t) !== want) out.push(name + ' bare tier ' + t);
        });
        if (S.societalRole(t) !== roles[t]) out.push('societalRole ' + t);
        if (FB.societalRole(t) !== roles[t]) out.push('FB.societalRole ' + t);
        if (S.usesStanding(t, null)) out.push('feudal usesStanding ' + t);
        if (S.usesStanding({ tier:t, era:'late_antique' }, null) !== (t >= 1))
          out.push('late antique usesStanding ' + t);
        const subject = { tier:t };
        if (S.subject(subject, null) !== subject) out.push('subject tier ' + t);
        for (let limit = -1; limit <= 8; limit++) {
          if (S.reaches({ tier:t }, limit) !== (t >= limit)) out.push('reaches ' + t + ' ' + limit);
          if (S.exceeds({ tier:t }, limit) !== (t > limit)) out.push('exceeds ' + t + ' ' + limit);
        }
        if (!S.reaches({ tier:t }, undefined)) out.push('an absent minimum blocks tier ' + t);
        if (S.exceeds({ tier:t }, undefined)) out.push('an absent maximum blocks tier ' + t);
      }
      for (let social = 0; social <= 4; social++) {
        if (S.subject({ station:social }, null).tier !== social)
          out.push('subject social station ' + social);
      }
      for (let r = 0; r <= 4; r++) {
        Object.keys(rankRules).forEach(function (name) {
          const want = rankRules[name](r);
          if (R[name]({ rank:r }) !== want) out.push(name + ' realm rank ' + r);
          if (R[name](r) !== want) out.push(name + ' bare rank ' + r);
        });
      }
      return out;
    });
    expect(problems, problems.join('\n')).toEqual([]);
  });

test('a rank above the player is open on every tier below the emperor and only there', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const answers = await page.evaluate(function () {
    return [0, 1, 2, 3, 4, 5, 6, 7].map(function (tier) {
      const state = { start:{ era:'early_medieval', defaultGovernment:'territorial' },
        player:{ charId:'e2e_viewer', tier:tier }, chars:{}, realms:{} };
      return FB.station.reaches({ tier:tier + 1 }, 0, state);
    });
  });
  expect(answers).toEqual([true, true, true, true, true, true, true, false]);
});
