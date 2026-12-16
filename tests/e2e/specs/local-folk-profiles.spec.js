'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/local_folk.js',
  'data/local_folk_west.js',
  'data/local_folk_east.js',
  'data/local_folk_south.js',
  'data/events_settlements.js',
  'data/technology.js',
  'js/economy.js',
  'js/events.js',
  'js/localfolk.js',
  'js/mods.js',
  'js/ui_modals.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { engineSources, scanSource } = require('../support/source-literals');
const { quotedCounts, reviewProblems } = require('../support/content-id-reviews');

test.describe.configure({ mode:'parallel' });

const FARMER_867 = { bookmark:'867', scenario:'farmer', code:'PARITY-867-farmer-london-m-Parity' };
const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };
const BUILT_IN = ['commons', 'work', 'worship', 'hospitality'];

/* The home county households the engine generates without profiles:
   settlement slot, then each member's sex, age, station, freedom, culture,
   faith, career, rank and household role. Names are content and left out. A
   child's name avoids every living name of the same house, so a change to the
   seeded world can add a draw and move the members after it. */
const HOME = {
  '867':[
    '0:m,25,1,free,english,catholic,craftsman,journeyman,adult;f,30,1,free,english,catholic,merchant,journeyman,adult;' +
      'm,0,1,free,english,catholic,farmer,unassigned,child;m,8,1,free,english,catholic,farmer,unassigned,child',
    '1:m,24,1,free,english,catholic,craftsman,journeyman,adult;f,27,0,unfree,english,catholic,farmer,journeyman,adult;' +
      'm,5,1,free,english,catholic,farmer,unassigned,child',
    '2:m,25,1,free,english,catholic,farmer,journeyman,adult'
  ],
  '1066':[
    '0:m,42,2,free,english,catholic,merchant,journeyman,adult;f,38,1,free,english,catholic,craftsman,journeyman,adult;' +
      'm,5,2,free,english,catholic,farmer,unassigned,child;f,5,2,free,english,catholic,farmer,unassigned,child',
    '1:m,47,0,unfree,english,catholic,farmer,journeyman,adult;f,48,1,free,english,catholic,craftsman,journeyman,adult;' +
      'm,7,1,free,english,catholic,farmer,unassigned,child;m,2,1,free,english,catholic,farmer,unassigned,child',
    '2:m,36,0,unfree,english,catholic,farmer,journeyman,adult'
  ]
};
/* Which households' residents were offered the market, not the hearth. */
const MARKET = { '867':[true, false, false], '1066':[true, true, false] };

function venueRows(market) {
  return market.map(function (atMarket) {
    return [
      'commons|The commons|local_folk_commons|30',
      'work|Shared work|local_folk_work|30',
      'worship|The church|local_folk_worship|30',
      'hospitality|' + (atMarket ? 'Market' : 'Hearth') + ' and hospitality|local_folk_hospitality|30'
    ];
  });
}

/* In-page helpers over the home county. */
function installProbe() {
  function home() { return FB.state.localFolk[FB.state.player.provinceId]; }
  window.folkProbe = {
    home:home,
    rebuild:function () {
      const s = FB.state, pid = s.player.provinceId;
      FB.localFolkAt(s, pid).forEach(function (c) { delete s.chars[c.id]; });
      delete s.localFolk[pid];
      if (FB.touchFamily) FB.touchFamily();
      FB.localFolkEnsure(s, pid);
    },
    rows:function () {
      const s = FB.state, year = s.date.year;
      return home().households.map(function (household) {
        return household.settlement + ':' + household.memberIds.map(function (id) {
          const c = s.chars[id];
          return [c.sex, year - c.born, c.station, c.unfree ? 'unfree' : 'free', c.culture, c.religion,
            c.career.profession, c.career.rank, c.localFolk.role].join(',');
        }).join(';');
      });
    },
    members:function () {
      const s = FB.state, year = s.date.year;
      return home().households.map(function (household) {
        return household.memberIds.map(function (id) {
          const c = s.chars[id];
          return { role:c.localFolk.role, sex:c.sex, age:year - c.born, station:c.station, unfree:!!c.unfree,
            work:FB.professionRole(c.career.profession), rank:c.career.rank, settlement:household.settlement };
        });
      });
    },
    venues:function () {
      const s = FB.state;
      return home().households.map(function (household) {
        return ['commons', 'work', 'worship', 'hospitality'].map(function (venue) {
          const status = FB.localFolkActivityStatus(s, household.memberIds[0], venue);
          return [status.venue.id, status.venue.label, status.venue.eventId, status.cooldown].join('|');
        });
      });
    }
  };
}

async function startProbe(page, testInfo, journey) {
  await startParityGame(page, testInfo, journey);
  await page.evaluate(installProbe);
}

async function expectDefaultHome(page, testInfo, journey) {
  await startProbe(page, testInfo, journey);
  const result = await page.evaluate(function () {
    const faults = FB.localFolkFaults(FBDATA);
    // Later content may add profiles; the default is what remains without them.
    FBDATA.localFolkProfiles = {};
    FBDATA.localFolkVenues = {};
    folkProbe.rebuild();
    const bare = { households:folkProbe.rows(), venues:folkProbe.venues() };
    // Rows for another culture or era must not move a single draw.
    FBDATA.localFolkProfiles = {
      probe_far_culture:{ match:{ cultures:['norse'] }, professions:['trading'], households:5 },
      probe_far_era:{ match:{ cultures:['english'], eras:['late_antique'] }, professions:['trading'], households:5 }
    };
    const rng = FB.getRngState();
    folkProbe.rebuild();
    return {
      faults:faults, bare:bare, unmatched:{ households:folkProbe.rows(), venues:folkProbe.venues() },
      rngKept:FB.getRngState() === rng,
      ids:FB.localFolkVenueIds(FB.state, folkProbe.home().households[0].memberIds[0]),
      tables:FB.localFolkTables(FB.state, FB.state.player.provinceId, 'english', 'catholic').id
    };
  });
  const expected = { households:HOME[journey.bookmark], venues:venueRows(MARKET[journey.bookmark]) };
  expect(result.faults).toEqual([]);
  expect(result.bare).toEqual(expected);
  expect(result.unmatched).toEqual(expected);
  expect(result.rngKept).toBe(true);
  expect(result.ids).toEqual(BUILT_IN);
  expect(result.tables).toBe(null);
}

test('the default profile keeps the seeded 867 home county households and venues',
  async function ({ page }, testInfo) {
    await expectDefaultHome(page, testInfo, FARMER_867);
  });

test('the default profile keeps the seeded 1066 home county households and venues',
  async function ({ page }, testInfo) {
    await expectDefaultHome(page, testInfo, FARMER_1066);
  });

test('a profile changes livelihoods, stations, household shape and rank names for its culture and era only',
  async function ({ page }, testInfo) {
    await startProbe(page, testInfo, FARMER_867);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      const me = s.chars[s.player.charId];
      const ownTitle = FB.careerTitle(s, me);
      FBDATA.localFolkProfiles = {
        probe_english_early:{
          match:{ eras:['early_medieval'], cultures:['english'] },
          households:4, familyHouseholds:1, settlementSlots:1, adultAge:14,
          ages:{ head:[30, 30], spouseOffset:[2, 2], spouse:[20, 48], childMax:5, parentAtBirth:17, sibling:[25, 25] },
          sizes:{ children:[2, 2], siblings:[2, 2] },
          professions:['trading', 'labor'], unfreeLabourChance:1, traderStationChance:1,
          rankNames:{ journeyman:'Freedman' }
        },
        probe_english_high:{ match:{ eras:['high_medieval'], cultures:['english'] }, households:1 }
      };
      folkProbe.rebuild();
      const shaped = folkProbe.members();
      const titles = folkProbe.home().households[0].memberIds.map(function (id) {
        return FB.careerTitle(s, s.chars[id]);
      });
      const playerTitleKept = FB.careerTitle(s, me) === ownTitle;
      const child = s.chars[folkProbe.home().households[0].memberIds[2]];
      child.born = s.date.year - 14;
      FB.localFolkYear(s);
      const promoted = [child.localFolk.role, child.career.rank];

      // The same household fields under another era, then another culture.
      const row = FBDATA.localFolkProfiles.probe_english_early;
      FBDATA.localFolkProfiles = { probe_wrong_era:Object.assign({}, row,
        { match:{ eras:['high_medieval'], cultures:['english'] } }) };
      folkProbe.rebuild();
      const wrongEra = folkProbe.rows();
      FBDATA.localFolkProfiles = { probe_wrong_culture:Object.assign({}, row,
        { match:{ eras:['early_medieval'], cultures:['norse'] } }) };
      folkProbe.rebuild();
      const wrongCulture = folkProbe.rows();

      // A weight record draws from the household's own seeded stream.
      FBDATA.localFolkProfiles = { probe_weighted:{ match:{ cultures:['english'] },
        professions:{ craft:1, learned:1 } } };
      folkProbe.rebuild();
      const weighted = folkProbe.rows(), weightedWork = folkProbe.members().reduce(function (all, household) {
        return all.concat(household.map(function (member) { return member.work; }));
      }, []);
      folkProbe.rebuild();
      const weightedAgain = folkProbe.rows();

      // Precedence: more lists, then the nearer culture; kinds fall back by rank.
      FBDATA.cultures.probe_fen = { name:'Fen', parent:'english' };
      FB.invalidateCultureData();
      FBDATA.localFolkProfiles = {
        probe_line:{ match:{ cultures:['english'] } },
        probe_near:{ match:{ cultures:['probe_fen'] } },
        probe_faithful:{ match:{ cultures:['english'], faiths:['catholic'] } }
      };
      function chosen(culture, faith) { return FB.localFolkTables(s, pid, culture, faith).id; }
      const precedence = [chosen('probe_fen', 'norse_pagan'), chosen('english', 'norse_pagan'),
        chosen('english', 'catholic'), chosen('probe_fen', 'catholic'), chosen('norse', 'catholic')];
      FBDATA.localFolkProfiles = { probe_village:{ match:{ kinds:['village'] } } };
      const settlementsOf = FB.settlementsOf;
      const kinds = [];
      try {
        FB.settlementsOf = function () { return [{ kind:'castle' }]; };
        kinds.push(chosen('english', 'catholic'));
        FBDATA.localFolkProfiles.probe_castle = { match:{ kinds:['castle'] } };
        kinds.push(chosen('english', 'catholic'));
      } finally {
        FB.settlementsOf = settlementsOf;
      }
      return {
        shaped:shaped, titles:titles, playerTitleKept:playerTitleKept, promoted:promoted,
        wrongEra:wrongEra, wrongCulture:wrongCulture, weighted:weighted, weightedAgain:weightedAgain,
        weightedWork:weightedWork, precedence:precedence, kinds:kinds
      };
    });

    function member(role, sex, age, work, station, rank) {
      return { role:role, sex:sex, age:age, station:station, unfree:station === 0, work:work, rank:rank, settlement:0 };
    }
    expect(result.shaped.length).toBe(4);
    const family = result.shaped[0];
    expect(family.length).toBe(4);
    expect(family.slice(0, 2)).toEqual([
      member('adult', 'm', 30, 'trading', 2, 'journeyman'),
      member('adult', 'f', 32, 'labor', 0, 'journeyman')
    ]);
    expect(family.slice(2).map(function (m) { return [m.role, m.work, m.station, m.unfree, m.rank, m.age <= 5]; }))
      .toEqual([['child', 'trading', 2, false, 'unassigned', true], ['child', 'labor', 2, false, 'unassigned', true]]);
    result.shaped.slice(1).forEach(function (household) {
      expect(household.map(function (m) { return [m.role, m.age, m.work, m.station, m.unfree, m.settlement]; }))
        .toEqual([['sibling', 25, 'trading', 2, false, 0], ['sibling', 25, 'labor', 0, true, 0]]);
    });
    expect(result.titles.slice(0, 2)).toEqual(['Freedman', 'Freedman']);
    expect(result.titles.slice(2)).not.toContain('Freedman');
    expect(result.playerTitleKept).toBe(true);
    expect(result.promoted).toEqual(['adult', 'journeyman']);
    expect(result.wrongEra).toEqual(HOME['867']);
    expect(result.wrongCulture).toEqual(HOME['867']);
    expect(result.weightedAgain).toEqual(result.weighted);
    result.weightedWork.forEach(function (work) { expect(['craft', 'learned']).toContain(work); });
    expect(result.precedence).toEqual(['probe_near', 'probe_line', 'probe_faithful', 'probe_faithful', null]);
    expect(result.kinds).toEqual(['probe_village', 'probe_castle']);
  });

test('a registry venue appears only where its kind, era, culture and faith gates fit, on its own wait',
  async function ({ page }, testInfo) {
    await startProbe(page, testInfo, FARMER_867);
    const result = await page.evaluate(function () {
      const s = FB.state, pid = s.player.provinceId;
      function venue(label, gates) {
        return Object.assign({ label:label, event:'local_folk_commons' }, gates);
      }
      FBDATA.localFolkVenues = {
        probe_alehouse:venue('The ale house', {
          desc:'Share a bench by the fire and hear village news.',
          kinds:['village'], eras:['early_medieval'], cooldownDays:45
        }),
        probe_moot:venue('The moot', { cultures:['english'], faiths:['catholic'] }),
        probe_high_hall:venue('The high hall', { eras:['high_medieval'], cultures:['english'] }),
        probe_norse_hall:venue('The hall', { cultures:['norse'] }),
        probe_shrine:venue('The shrine', { faiths:['norse_pagan'] })
      };
      const sites = FB.settlementsOf(s, pid);
      const offered = folkProbe.home().households.map(function (household) {
        return { kind:sites[household.settlement].kind, ids:FB.localFolkVenueIds(s, household.memberIds[0]) };
      });
      const households = folkProbe.home().households;
      const townsman = households[0].memberIds[0], villager = households[1].memberIds[0];
      const refused = {
        venue:FB.localFolkVenue(s, townsman, 'probe_alehouse'),
        ready:FB.localFolkActivityStatus(s, townsman, 'probe_alehouse').ready,
        begun:FB.beginLocalFolkActivity(s, townsman, 'probe_alehouse'),
        wrongEra:FB.localFolkVenue(s, villager, 'probe_high_hall')
      };
      function waits(daysAgo) {
        s.player.localActivityTurns[villager] = s.turn - daysAgo;
        return ['commons', 'probe_alehouse'].map(function (id) {
          const status = FB.localFolkActivityStatus(s, villager, id);
          return [status.ready, status.cooldown, status.remaining];
        });
      }
      s.player.localActivityTurns = {};
      const early = waits(35), late = waits(50);
      const card = FB.ui.characterInteractionCard(s, villager);
      const sheetActions = card.actions.map(function (action) {
        return { id:action.id, detail:action.detail };
      });
      const alehouse = FB.localFolkVenue(s, villager, 'probe_alehouse');
      s.eventQueue = [];
      const begun = FB.beginLocalFolkActivity(s, villager, 'probe_alehouse');
      const item = s.eventQueue[0];
      const queued = { id:item.id, venue:item.ctx.localFolkVenue, valid:FB.localFolkActivityContextValid(s, item.ctx) };
      // Without a profile naming requests, a shared activity queues nothing further.
      FB.resolveLocalFolkActivity(s, item.ctx);
      return { offered:offered, refused:refused, early:early, late:late,
        label:alehouse.label, desc:alehouse.desc, sheetActions:sheetActions, begun:begun,
        queued:queued, queueLength:s.eventQueue.length };
    });

    const kinds = result.offered.map(function (row) { return row.kind; });
    expect(kinds).toContain('village');
    expect(kinds.some(function (kind) { return kind !== 'village'; })).toBe(true);
    result.offered.forEach(function (row) {
      expect(row.ids, row.kind).toEqual(BUILT_IN.concat(
        row.kind === 'village' ? ['probe_alehouse', 'probe_moot'] : ['probe_moot']));
    });
    expect(result.refused).toEqual({ venue:null, ready:false, begun:false, wrongEra:null });
    expect(result.early).toEqual([[true, 30, 0], [false, 45, 10]]);
    expect(result.late).toEqual([[true, 30, 0], [true, 45, 0]]);
    expect(result.label).toBe('The ale house');
    expect(result.desc).toBe('Share a bench by the fire and hear village news.');
    expect(result.sheetActions.map(function (action) { return action.id; })).toEqual(
      BUILT_IN.concat(['probe_alehouse', 'probe_moot']).map(function (id) {
        return 'local-folk.activity.' + id;
      }));
    expect(result.sheetActions[4].detail).toBe('Share a bench by the fire and hear village news.');
    // A venue row without its own description gets a line naming the venue.
    expect(result.sheetActions[5].detail).toBe('Meet at The moot for a local scene with this resident.');
    expect(result.begun).toBe(true);
    expect(result.queued).toEqual({ id:'local_folk_commons', venue:'probe_alehouse', valid:true });
    expect(result.queueLength).toBe(1);
  });

function probeEvent(id, validator) {
  return {
    id:id, title:'A Probe', trigger:{ never:true }, contextValidator:validator,
    participants:[{ slot:'resident', source:'context', required:true }],
    text:'{resident} has a word with you.',
    options:[{ label:'Listen.', effects:validator === 'local_folk_activity_valid'
      ? { custom:'local_folk_activity_resolve' } : {} }]
  };
}

const FOLK_MOD = {
  name:'Local folk probe',
  localFolkProfiles:{
    probe_english_crafts:{
      match:{ kinds:['city'], eras:['high_medieval'], cultures:['english'] },
      households:2, familyHouseholds:0, sizes:{ children:[1, 1], siblings:[2, 2] },
      professions:['craft'], rankNames:{ journeyman:'Burgess' },
      requests:{ craft:{ event:'local_folk_probe_request' } }
    }
  },
  localFolkVenues:{
    probe_guildhall:{
      label:'The guildhall',
      desc:'Sit with the city craftsfolk and talk over the season’s work.',
      event:'local_folk_probe_hall',
      kinds:['town', 'city'], eras:['high_medieval'], cooldownDays:10
    },
    probe_late_only:{
      label:'The old forum',
      event:'local_folk_probe_hall',
      eras:['late_antique']
    }
  },
  events:[
    probeEvent('local_folk_probe_hall', 'local_folk_activity_valid'),
    probeEvent('local_folk_probe_request', 'local_folk_request_valid')
  ]
};

test('a JSON mod adds a profile and a venue that a new campaign plays with',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(FOLK_MOD)]);
    await startPreparedParityGame(page, FARMER_1066);
    await page.evaluate(installProbe);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const households = folkProbe.home().households;
      const resident = households[0].memberIds[0];
      const members = folkProbe.members();
      const titles = households[0].memberIds.map(function (id) { return FB.careerTitle(s, s.chars[id]); });
      const ids = FB.localFolkVenueIds(s, resident);
      s.eventQueue = [];
      s.player.localActivityTurns = {};
      const begun = FB.beginLocalFolkActivity(s, resident, 'probe_guildhall');
      const meeting = s.eventQueue[0];
      FB.fns.local_folk_activity_resolve(s, meeting.ctx);
      const request = s.eventQueue[1];
      const waits = ['commons', 'probe_guildhall'].map(function (id) {
        return FB.localFolkActivityStatus(s, resident, id).remaining;
      });
      return {
        resident:resident,
        members:members, titles:titles, ids:ids, begun:begun, meeting:meeting.id, waits:waits,
        request:request && { id:request.id, resident:request.ctx.participants.resident === resident,
          valid:FB.eventContextStillValid(s, FB.eventById(request.id), request.ctx) }
      };
    });

    expect(result.members.map(function (household) {
      return household.map(function (m) { return [m.role, m.work, m.rank]; });
    })).toEqual([0, 1].map(function () {
      return [['sibling', 'craft', 'journeyman'], ['sibling', 'craft', 'journeyman']];
    }));
    expect(result.titles).toEqual(['Burgess', 'Burgess']);
    expect(result.ids).toEqual(BUILT_IN.concat(['probe_guildhall', 'west_moot']));
    expect(result.begun).toBe(true);
    expect(result.meeting).toBe('local_folk_probe_hall');
    expect(result.waits).toEqual([30, 10]);
    expect(result.request).toEqual({ id:'local_folk_probe_request', resident:true, valid:true });

    // A row on cooldown shows its blocker instead of its description, so end the wait first.
    await page.evaluate(function (cid) {
      FB.state.player.localActivityTurns = {};
      FB.ui.showCharModal(cid);
    }, result.resident);
    const modVenue = page.locator('[data-interaction-action="local-folk.activity.probe_guildhall"]');
    await expect(modVenue).toBeEnabled();
    await expect(modVenue).toContainText('The guildhall');
    await expect(page.locator('#interaction-action-details-local-folk-activity-probe_guildhall'))
      .toContainText('Sit with the city craftsfolk');
    await expect(page.locator('[data-interaction-action="local-folk.activity.probe_late_only"]')).toHaveCount(0);
  });

test('faulty profile and venue rows are rejected whole and change nothing',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const english = { cultures:['english'] };
    function profile(row) { return { localFolkProfiles:{ probe:row } }; }
    function venue(id, row) {
      const rows = {};
      rows[id] = row;
      return { localFolkVenues:rows };
    }
    const cases = [
      [profile({ match:english, mood:1 }), 'localFolkProfiles.probe.mood is not recognized.'],
      [profile({ match:{}, households:2 }), 'localFolkProfiles.probe.match needs at least one list'],
      [profile({ match:{ cultures:['atlantean'] } }), 'match.cultures names an unknown id atlantean.'],
      [profile({ match:english, households:20 }),
        'Balance key localFolkHouseholds must be a whole number from 0 to 12.'],
      [profile({ match:english, professions:['sorcery'] }), 'Balance key localFolkProfessionPools'],
      [profile({ match:english, professions:{ labor:0 } }), 'map career roles to weights above 0.'],
      [profile({ match:english, rankNames:{ unassigned:'Idler' } }), 'rankNames.unassigned is not recognized.'],
      [profile({ match:english, requests:{ craft:{ event:'local_folk_commons' } } }),
        'needs an event whose contextValidator is local_folk_request_valid.'],
      [{ localFolkProfiles:{ probe_a:{ match:english }, probe_b:{ match:{ eras:['early_medieval'] } } } },
        'probe_b.match is as specific as probe_a'],
      [venue('probe', { event:'local_folk_commons' }), 'localFolkVenues.probe.label must be non-empty text.'],
      [venue('probe', { label:'Nowhere', desc:'   ', event:'local_folk_commons' }),
        'localFolkVenues.probe.desc must be non-empty text.'],
      [venue('probe', { label:'Nowhere', event:'probe_no_such_event' }), 'localFolkVenues.probe.event names no event.'],
      [venue('probe', { label:'Nowhere', event:'local_folk_commons', eras:['bronze_age'] }),
        'localFolkVenues.probe.eras names an unknown id bronze_age.'],
      [venue('commons', { eras:['high_medieval'] }), 'localFolkVenues.commons is offered everywhere'],
      [venue('commons', { faiths:['catholic'] }), 'localFolkVenues.commons is offered everywhere'],
      [{ localFolkVenues:[] }, 'Mod data localFolkVenues must be an object keyed by id.']
    ];
    // The example printed for mod authors is a real import.
    const guide = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', 'docs', 'MODDING.md'), 'utf8')
      .replace(/\r\n/g, '\n');
    const section = guide.slice(guide.indexOf('### Local folk profiles and venues\n'));
    const example = JSON.parse(section.slice(section.indexOf('```json\n') + 8, section.indexOf('\n```\n')));
    expect(Object.keys(example)).toEqual(['name', 'localFolkProfiles', 'localFolkVenues', 'events']);
    const result = await page.evaluate(function (input) {
      const mods = input.mods;
      function snapshot() {
        return JSON.stringify(FBDATA) + '|' + FB.getRngState() + '|' + FB.getUidCounter() + '|' + FB.mods.count();
      }
      const before = snapshot();
      const messages = mods.map(function (mod) {
        return FB.mods.validate(Object.assign({ name:'Faulty folk' }, mod));
      });
      // Rows may name what the same mod adds, and a built-in venue's wait may change.
      const sound = FB.mods.validate({ name:'Sound folk',
        cultures:{ probe_fen:{ name:'Fen', parent:'english' } },
        localFolkProfiles:{ probe_fen_folk:{ match:{ cultures:['probe_fen'] }, households:2 } },
        localFolkVenues:{
          work:{ cooldownDays:5 },
          probe_fen_hall:{ label:'The fen hall', desc:'Meet by the fen dike.',
            event:'local_folk_commons', eras:['early_medieval', 'high_medieval'],
            cultures:['probe_fen'] }
        } });
      return { messages:messages, sound:sound, documented:FB.mods.validate(input.example),
        pure:snapshot() === before };
    }, { mods:cases.map(function (row) { return row[0]; }), example:example });
    cases.forEach(function (row, i) {
      expect(result.messages[i], row[1]).toEqual([expect.stringContaining(row[1])]);
    });
    expect(result.sound).toEqual([]);
    expect(result.documented).toEqual([]);
    expect(result.pure).toBe(true);
  });

test('the files that resolve local folk quote content ids only within their reviewed counts',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served', 'The audit reads data ids from one browser target.');
    await openGame(page, testInfo);
    // Ids as content-id-ratchet.spec.js collects them.
    const tables = await page.evaluate(function () {
      function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
      const out = {};
      function walk(name, value, depth) {
        if (Array.isArray(value)) {
          out[name] = value.filter(function (row) { return plain(row) && typeof row.id === 'string'; })
            .map(function (row) { return row.id; });
          return;
        }
        if (!plain(value)) return;
        const keys = Object.keys(value);
        if (!keys.length) return;
        if (keys.every(function (key) { return plain(value[key]); })) { out[name] = keys; return; }
        if (depth >= 2) return;
        keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
      }
      Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
      return out;
    });
    const allowlist = JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '..', 'fixtures', 'engine-ids', 'content-id-allowlist.json'), 'utf8'));
    const owners = new Map();
    Object.keys(tables).forEach(function (name) {
      const ignored = allowlist.ignoredTables.some(function (entry) {
        return name === entry.table || name.indexOf(entry.table + '.') === 0;
      });
      if (!ignored) tables[name].forEach(function (id) {
        if (id.length >= 3) owners.set(id, [name]);
      });
    });
    const file = 'js/localfolk.js';
    const sources = engineSources();
    const problems = reviewProblems(sources, new Set(), owners, allowlist.hooks).filter(function (problem) {
      return problem.indexOf(file) >= 0;
    });
    const reviewed = new Set(allowlist.hooks.map(function (entry) { return entry.id; }));
    quotedCounts(sources).forEach(function (count, key) {
      const source = key.split('\n')[0], id = key.split('\n')[1];
      if (source === file && owners.has(id) && !reviewed.has(id)) {
        problems.push('Unreviewed content id in ' + file + ': ' + id);
      }
    });
    // js/mods.js is shared by every contract, so only this contract's region is read here.
    const mods = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', 'js', 'mods.js'), 'utf8')
      .replace(/\r\n/g, '\n');
    const first = mods.indexOf('/* ===== Local life: local folk profile and venue validator ===== */');
    const last = mods.indexOf('/* ===== end local folk profile and venue validator ===== */');
    expect(first).toBeGreaterThan(0);
    expect(last).toBeGreaterThan(first);
    scanSource(mods.slice(first, last)).literals.forEach(function (row) {
      if (owners.has(row.value)) problems.push('Content id in the local folk validator region: ' + row.value);
    });
    expect(problems, problems.join('\n')).toEqual([]);
  });
