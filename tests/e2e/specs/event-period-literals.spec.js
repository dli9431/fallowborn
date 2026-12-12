'use strict';

const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const {
  V1_EVENT_PACKS,
  evaluatePackLiterals,
  gameRoot,
  loadEventPack,
  parseEventPackSource,
  scanEventsForPeriodLiterals
} = require('../support/event-text');

dependsOnRuntime(__filename, V1_EVENT_PACKS.map(function (pack) {
  return 'data/events_' + pack + '.js';
}));

const { test, expect } = require('../support/fixture');

const fixtureDir = path.resolve(__dirname, '..', 'fixtures', 'event-literals');

function readPackFixture(pack) {
  const filePath = path.join(fixtureDir, pack + '.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

test('v1 event pack display text stays within per-pack period literal ceilings',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Static event-pack scan reads files in Node and runs once.');

    const existingFixtures = fs.readdirSync(fixtureDir)
      .filter(function (name) { return name.endsWith('.json'); })
      .sort();
    const expectedFixtures = V1_EVENT_PACKS.map(function (pack) {
      return pack + '.json';
    }).sort();
    expect(existingFixtures, 'Fixture files must match the 18 v1 event packs').toEqual(expectedFixtures);

    const problems = [];
    const summary = {};
    let totalEvents = 0;
    let totalLiterals = 0;

    for (let i = 0; i < V1_EVENT_PACKS.length; i++) {
      const pack = V1_EVENT_PACKS[i];
      const events = loadEventPack(pack);
      expect(events.length, 'Expected parsed events in pack ' + pack).toBeGreaterThan(0);
      const fixture = readPackFixture(pack);
      const result = evaluatePackLiterals(pack, events, fixture);
      totalEvents += result.eventCount;
      totalLiterals += result.total;
      summary[pack] = {
        eventCount:result.eventCount,
        total:result.total,
        counts:result.counts
      };
      problems.push.apply(problems, result.problems);
    }

    testInfo.annotations.push({
      type:'v1 period literals',
      description:String(totalLiterals) + ' across ' + String(totalEvents) + ' events in ' + String(V1_EVENT_PACKS.length) + ' packs'
    });
    await testInfo.attach('event-period-literals-summary', {
      body:JSON.stringify(summary, null, 2),
      contentType:'application/json'
    });

    expect(problems, problems.join('\n')).toEqual([]);
  });

test('tonsure, exile and church porch scenes spell no period word outside lexicon terms',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Static event-pack scan reads files in Node and runs once.');

    const scenes = {
      common:['rd11_cloister_deposition', 'rd11_byzantine_exile'],
      intrigue:['east_plot_new_monk'],
      war:['prison_treatment_cloister'],
      settlements:['local_folk_south_church']
    };
    Object.keys(scenes).forEach(function (pack) {
      const events = loadEventPack(pack).filter(function (ev) {
        return scenes[pack].indexOf(ev.id) >= 0;
      });
      expect(events.length, pack).toBe(scenes[pack].length);
      expect(scanEventsForPeriodLiterals(events).rawCounts, pack).toEqual({});
    });
  });

test('parser reads all display fields including forms and faith-keyed objects while ignoring placeholders, ids, triggers and comments',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Static source parser check runs once.');

    const source = [
      '/* pope crusade vassal */',
      '// knight bishop parliament',
      'FBDATA.events.push(',
      '  {',
      "    id: 'bishop_knight_parliament_event',",
      "    trigger: { flags: ['vassal_fief', 'serfdom'], professions: ['priest'], custom: 'abbot_joust' },",
      "    participants: [{ slot: 'bishop', role: 'knight' }],",
      '    title: { forms: { select: \'value\', param: \'parliament\', cases: {',
      "      crusade: 'A {term:liege} meets the Sheriff.',",
      "      other: 'The {Term:vassal.other} ride to a Tourney.'",
      '    } } },',
      '    text: {',
      "      default: 'Meet the {bishop} at the manor.',",
      "      muslim: 'Speak to {holy} by the {temple}.',",
      '      catholic: { forms: { select: \'value\', param: \'era\', cases: {',
      "        late_antique: 'A {term:monk} enters.',",
      "        other: 'Two monks and a nun arrive.'",
      '      } } }',
      '    },',
      "    desc: 'Ignoring {serf} and {term:tithe.other}, keep plough ready.',",
      '    options: [',
      '      {',
      "        label: 'Pay the tithe to {liege}\u2019s reeve.',",
      "        desc: 'Not knighthood or archbishop or barony or manorial or papacy or parliamentary.',",
      "        effects: { custom: 'excommunicate_baron', setFlag: 'abbey_plough', log: 'Paid tithes to the church.' },",
      '        success: {',
      "          text: 'The abbot and abbess bless the parish.',",
      "          effects: { log: 'Visited two parishes and an abbey.' }",
      '        },',
      '        failure: {',
      "          text: 'The papal herald warns of excommunication.',",
      "          effects: { log: 'Barons and knights grumble about the fief.' }",
      '        }',
      '      }',
      '    ]',
      '  }',
      ');'
    ].join('\n');

    const events = parseEventPackSource(source, 'staged/events_synthetic.js');
    expect(events.length).toBe(1);
    const scan = scanEventsForPeriodLiterals(events);
    expect(scan.rawCounts).toEqual({
      abbess:1,
      abbey:1,
      abbot:1,
      barons:1,
      church:1,
      excommunication:1,
      fief:1,
      herald:1,
      knights:1,
      manor:1,
      monks:1,
      nun:1,
      papal:1,
      parish:1,
      parishes:1,
      plough:1,
      reeve:1,
      sheriff:1,
      tithe:1,
      tithes:1,
      tourney:1
    });
  });

test('staged extra period literal fails the pack ratchet and reports the responsible event',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Static ratchet regression check runs once.');

    const nobleSource = fs.readFileSync(path.join(gameRoot, 'data', 'events_noble.js'), 'utf8');
    const nobleFixture = readPackFixture('noble');
    const baselineEvents = parseEventPackSource(nobleSource, 'data/events_noble.js');
    const baseline = evaluatePackLiterals('noble', baselineEvents, nobleFixture);
    expect(baseline.problems).toEqual([]);

    const stagedSource = nobleSource + '\n' + [
      'FBDATA.events.push({',
      "  id: 'staged_extra_literal_probe',",
      "  title: 'A Knight\u2019s Demand',",
      "  text: 'The vassal petitions the bishop over a fief.',",
      '  options: [',
      "    { label: 'Answer the vassal', effects: { log: 'Settled the vassal dispute.' } }",
      '  ]',
      '});'
    ].join('\n');

    const stagedEvents = parseEventPackSource(stagedSource, 'data/events_noble.js');
    const staged = evaluatePackLiterals('noble', stagedEvents, nobleFixture);
    expect(staged.problems.length).toBe(4);

    function findProblem(word) {
      return staged.problems.find(function (line) {
        return line.indexOf('word "' + word + '" exceeded ceiling:') >= 0;
      });
    }

    const expectedDelta = { bishop:1, fief:1, knight:1, vassal:3 };
    Object.keys(expectedDelta).forEach(function (word) {
      const before = nobleFixture.counts[word] || 0;
      const after = before + expectedDelta[word];
      const line = findProblem(word);
      expect(line, 'Expected failure for ' + word).toBeTruthy();
      expect(line).toContain(String(before) + ' -> ' + String(after));
      expect(line).toContain('staged_extra_literal_probe:' + String(expectedDelta[word]));
    });

    const tutorialSource = fs.readFileSync(path.join(gameRoot, 'data', 'events_tutorial.js'), 'utf8');
    const tutorialFixture = readPackFixture('tutorial');
    const stagedZeroSource = tutorialSource + '\n' +
      "FBDATA.events.push({ id: 'staged_tutorial_plough', title: 'Plough Day', text: 'Mend the plough.', options: [] });";
    const stagedZero = evaluatePackLiterals(
      'tutorial',
      parseEventPackSource(stagedZeroSource, 'data/events_tutorial.js'),
      tutorialFixture
    );
    const ploughProblem = stagedZero.problems.find(function (line) {
      return line.indexOf('word "plough" exceeded ceiling:') >= 0;
    });
    expect(ploughProblem).toContain('0 -> 2');
    expect(ploughProblem).toContain('staged_tutorial_plough:2');
  });

test('allowlist exempts documented event-word pairs while rejecting invalid or stale entries',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Static allowlist check runs once.');

    const events = [
      {
        id:'dated_crusade',
        title:'The Crusade Calls',
        text:'A crusader rides beneath the cross in this crusade.',
        options:[]
      },
      {
        id:'neutral_council',
        title:'Council Business',
        text:'The assembly meets before the {term:liege}.',
        options:[]
      }
    ];

    const allowlistedFixture = {
      pack:'war',
      counts:{ crusader:2 },
      allowlist:[
        { event:'dated_crusade', word:'crusade', reason:'Dated Christian crusade text.' }
      ]
    };
    const ok = evaluatePackLiterals('war', events, allowlistedFixture);
    expect(ok.problems).toEqual([]);
    expect(ok.counts).toEqual({ crusader:1 });

    const withRegression = events.concat([
      { id:'unlisted_crusade', title:'Another Crusade', text:'Unreviewed crusade.', options:[] }
    ]);
    const regressed = evaluatePackLiterals('war', withRegression, allowlistedFixture);
    expect(regressed.problems).toEqual([
      'pack "war" word "crusade" exceeded ceiling: 0 -> 2 (events: unlisted_crusade:2)'
    ]);

    const badFixture = {
      pack:'wrong_pack',
      counts:{ bogus_word:1, knight:-1 },
      allowlist:[
        { event:'missing_event', word:'crusade', reason:'Unknown event.' },
        { event:'dated_crusade', word:'not_a_word', reason:'Unknown word.' },
        { event:'dated_crusade', word:'crusade', reason:'   ' },
        { event:'dated_crusade', word:'crusade', reason:'Valid entry.' },
        { event:'dated_crusade', word:'crusade', reason:'Duplicate entry.' },
        { event:'neutral_council', word:'knight', reason:'Stale zero-match entry.' }
      ]
    };
    const bad = evaluatePackLiterals('war', events, badFixture);
    expect(bad.problems).toContain('pack "war": fixture pack mismatch (wrong_pack)');
    expect(bad.problems).toContain('pack "war": unknown word in counts: bogus_word');
    expect(bad.problems).toContain('pack "war": invalid count ceiling for "knight": -1');
    expect(bad.problems).toContain('pack "war": allowlist[0] names unknown event "missing_event"');
    expect(bad.problems).toContain('pack "war": allowlist[1] names unknown word "not_a_word"');
    expect(bad.problems).toContain('pack "war": allowlist[2] (dated_crusade/crusade) needs a reason');
    expect(bad.problems).toContain('pack "war": duplicate allowlist entry for dated_crusade/crusade');
    expect(bad.problems).toContain('pack "war": stale allowlist entry for neutral_council/knight (0 matches)');
  });
