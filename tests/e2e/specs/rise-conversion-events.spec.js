'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/events_rise_conversion.js', 'data/court_changes.js', 'data/cultures.js', 'data/systems.js',
  'js/court_change.js', 'js/events.js', 'js/schema.js', 'js/actions.js', 'js/systems.js', 'js/station.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startParityGame, startPreparedParityGame, FRESH_JOURNEYS } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const START_867 = { bookmark:'867', code:'COURT-867-serf-london-m-Osric' };
const IDS = ['priest_plot', 'church_dues', 'white_shirt', 'old_sanctuary', 'muslim_dues', 'prayer_ground', 'head_tax',
  'old_list', 'new_judge', 'court_post', 'patron', 'split_house', 'lord_asked', 'lord_tenants'];

/* One court and household that meets each event: the old and the new religion
   of the court, its step, and the head's rank and religion. */
const STAGED = {
  priest_plot:['norse_pagan', 'catholic', 0, 1, 'norse_pagan'],
  church_dues:['norse_pagan', 'catholic', 1, 1, 'norse_pagan'],
  white_shirt:['norse_pagan', 'catholic', 0, 1, 'norse_pagan'],
  old_sanctuary:['norse_pagan', 'catholic', 0, 1, 'norse_pagan'],
  muslim_dues:['sunni', 'catholic', 1, 1, 'sunni'],
  prayer_ground:['catholic', 'sunni', 0, 1, 'catholic'],
  head_tax:['catholic', 'sunni', 1, 1, 'catholic'],
  old_list:['catholic', 'sunni', 1, 1, 'sunni'],
  new_judge:['norse_pagan', 'catholic', 3, 1, 'norse_pagan'],
  court_post:['norse_pagan', 'catholic', 3, 2, 'norse_pagan'],
  patron:['norse_pagan', 'catholic', 0, 1, 'catholic'],
  split_house:['norse_pagan', 'catholic', 0, 1, 'norse_pagan'],
  lord_asked:['norse_pagan', 'catholic', 0, 3, 'norse_pagan'],
  lord_tenants:['norse_pagan', 'catholic', 0, 3, 'catholic']
};

/* Page helpers. RC.head stages an adult head of one rank and religion under the
   county's ruler, and RC.court puts that ruler's court at one step of a change.
   RC.open lists the events whose conditions hold, by their short names. */
function install(ids) {
  const s = FB.state, p = s.player, me = s.chars[p.charId];
  const above = p.liege || s.holder[p.provinceId] || s.owner[p.provinceId];
  const liege = p.liege || null;
  s.eventQueue = [];
  me.born = s.date.year - 30;
  FB.getRole(s, 'lord', true);
  const RC = window.RC = {
    above:above,
    event:function (name) { return FB.eventById('rise_conversion_' + name); },
    head:function (tier, religion) {
      p.tier = tier;
      p.liege = tier >= 3 ? above : liege;
      me.religion = religion;
    },
    court:function (from, to, stage, rowId) {
      delete s.courtChanges;
      if (!from) return null;
      if (rowId) {
        s.courtChanges = {};
        s.courtChanges[above] = { rowId:rowId, fromFaithId:from, toFaithId:to, stage:stage || 0, days:0,
          direction:1, since:s.turn, turn:s.turn };
      } else if (!FB.courtChanges.converted(s, above, from, to)) throw new Error('No court change ' + from + ' to ' + to);
      s.courtChanges[above].stage = stage || 0;
      return s.courtChanges[above];
    },
    open:function () {
      return ids.filter(function (name) {
        const ev = RC.event(name), trigger = Object.assign({}, ev.trigger);
        delete trigger.chance;
        return FB.eventPeriodEnabled(s, ev) && FB.systemContentEnabled(s, ev) && FB.checkTrigger(s, trigger, {});
      });
    },
    // Everything open to one head over all the steps of one change.
    over:function (tier, religion, from, to, rowId) {
      const row = FBDATA.courtChanges[rowId || RC.court(from, to, 0).rowId], seen = {};
      for (let stage = 0; stage < row.stages.length; stage++) {
        RC.court(from, to, stage, rowId);
        RC.head(tier, religion);
        RC.open().forEach(function (name) { seen[name] = true; });
      }
      return ids.filter(function (name) { return seen[name]; });
    },
    ranks:function (religion, from, to, rowId) {
      return [0, 1, 2, 3].map(function (tier) { return RC.over(tier, religion, from, to, rowId); });
    }
  };
}

async function start(page, testInfo) {
  await startParityGame(page, testInfo, START_867);
  await page.evaluate(install, IDS);
}

test('each side of a Christian or Muslim court change gets its own events at every rank', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    return {
      paganToChristian:[RC.ranks('norse_pagan', 'norse_pagan', 'catholic'), RC.ranks('catholic', 'norse_pagan', 'catholic')],
      muslimToChristian:[RC.ranks('sunni', 'sunni', 'catholic'), RC.ranks('catholic', 'sunni', 'catholic')],
      christianToMuslim:[RC.ranks('catholic', 'catholic', 'sunni'), RC.ranks('sunni', 'catholic', 'sunni')],
      paganToMuslim:[RC.ranks('norse_pagan', 'norse_pagan', 'sunni'), RC.ranks('sunni', 'norse_pagan', 'sunni')],
      third:RC.ranks('sunni', 'norse_pagan', 'catholic')
    };
  });
  const patron = [['patron'], ['patron'], ['patron'], ['lord_tenants']];
  const listed = [['old_list', 'patron'], ['old_list', 'patron'], ['old_list', 'patron'], ['lord_tenants']];
  expect(result.paganToChristian).toEqual([[
    ['church_dues', 'white_shirt', 'split_house'],
    ['priest_plot', 'church_dues', 'white_shirt', 'old_sanctuary', 'new_judge', 'split_house'],
    ['priest_plot', 'old_sanctuary', 'new_judge', 'court_post', 'split_house'],
    ['old_sanctuary', 'new_judge', 'split_house', 'lord_asked']
  ], patron]);
  expect(result.muslimToChristian).toEqual([[
    ['muslim_dues', 'split_house'],
    ['priest_plot', 'muslim_dues', 'new_judge', 'split_house'],
    ['priest_plot', 'muslim_dues', 'new_judge', 'court_post', 'split_house'],
    ['new_judge', 'split_house', 'lord_asked']
  ], patron]);
  expect(result.christianToMuslim).toEqual([[
    ['head_tax', 'split_house'],
    ['prayer_ground', 'head_tax', 'new_judge', 'split_house'],
    ['prayer_ground', 'head_tax', 'new_judge', 'court_post', 'split_house'],
    ['prayer_ground', 'new_judge', 'split_house', 'lord_asked']
  ], listed]);
  expect(result.paganToMuslim).toEqual([[
    ['split_house'],
    ['prayer_ground', 'new_judge', 'split_house'],
    ['prayer_ground', 'new_judge', 'court_post', 'split_house'],
    ['prayer_ground', 'new_judge', 'split_house', 'lord_asked']
  ], patron]);
  // A household of neither religion is on no side of the change.
  expect(result.third).toEqual([[], [], [], []]);
});

test('the events wait for a court change above the household and follow its steps', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = {};
    function everyone() {
      const seen = [];
      ['norse_pagan', 'catholic', 'sunni'].forEach(function (religion) {
        [0, 1, 2, 3].forEach(function (tier) {
          RC.head(tier, religion);
          seen.push.apply(seen, RC.open());
        });
      });
      return seen;
    }
    RC.court(null);
    out.quiet = everyone();
    RC.court('norse_pagan', 'catholic', 3).direction = -1;
    out.turningBack = everyone();
    const other = Object.keys(s.realms).filter(function (id) {
      return s.realms[id].alive && FB.liegeChain(s, RC.above).indexOf(id) < 0;
    })[0];
    const record = RC.court('norse_pagan', 'catholic', 3);
    s.courtChanges = {};
    s.courtChanges[other] = record;
    out.elsewhere = everyone();
    out.steps = [0, 1, 2, 3, 4].map(function (stage) {
      RC.court('norse_pagan', 'catholic', stage);
      RC.head(1, 'norse_pagan');
      return RC.open();
    });
    // Reading the conditions changes nothing and draws no random number.
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    RC.open();
    out.pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
    out.churches = [RC.ranks('orthodox', 'orthodox', 'catholic', 'between_churches'),
      RC.ranks('catholic', 'orthodox', 'catholic', 'between_churches')];
    out.custom = RC.ranks('catholic', 'catholic', 'norse_pagan', 'to_custom');
    // A ruler hears nothing here about their own court.
    delete s.courtChanges;
    RC.head(4, 'norse_pagan');
    p.liege = null;
    p.provs = [p.provinceId];
    s.realms.player = { id:'player', name:'Testdom', alive:true, rank:1, capital:p.provinceId, religion:'norse_pagan' };
    FB.courtChanges.converted(s, 'player', 'norse_pagan', 'catholic');
    out.own = [!!s.courtChanges.player, RC.open()];
    return out;
  });
  expect(result.quiet).toEqual([]);
  expect(result.turningBack).toEqual([]);
  expect(result.elsewhere).toEqual([]);
  expect(result.steps).toEqual([
    ['priest_plot', 'white_shirt', 'old_sanctuary', 'split_house'],
    ['priest_plot', 'church_dues', 'white_shirt', 'old_sanctuary', 'split_house'],
    ['church_dues', 'white_shirt', 'old_sanctuary', 'split_house'],
    ['church_dues', 'white_shirt', 'old_sanctuary', 'new_judge', 'split_house'],
    ['church_dues', 'white_shirt', 'old_sanctuary', 'new_judge', 'split_house']
  ]);
  expect(result.pure).toBe(true);
  const neutral = [['split_house'], ['split_house'], ['court_post', 'split_house'], ['split_house', 'lord_asked']];
  expect(result.churches).toEqual([neutral, [['patron'], ['patron'], ['patron'], ['lord_tenants']]]);
  expect(result.custom).toEqual(neutral);
  expect(result.own).toEqual([true, []]);
});

test('both going along and refusing help a household rise, and no choice changes its religion',
  async function ({ page }, testInfo) {
    await start(page, testInfo);
    const result = await page.evaluate(function (input) {
      const ids = input.ids, s = FB.state, p = s.player, me = s.chars[p.charId], odds = FB.namedChance;
      const out = { gains:[], stuck:[], closed:[], failed:[], moved:[], late:[], rose:{} };
      function stage(name) {
        const row = input.staged[name];
        RC.court(row[0], row[1], row[2]);
        RC.head(row[3], row[4]);
      }
      function answer(ev, option) {
        return !!FB.resolveEventOption(s, ev, option, FB.eventContext(s, { protagonistId:p.charId }));
      }
      function gain(effects) {
        return effects.prestige > 0 || effects.gold > 0 || effects.popularOpinion > 0 || effects.opinionLiege > 0 ||
          !!effects.opinion && effects.opinion.amt > 0 || !!effects.skills;
      }
      ids.forEach(function (name) {
        const ev = RC.event(name);
        if (!ev.options.some(function (option) { return !option.require; })) out.stuck.push(name);
        // The first two choices of an old-side event go along and hold back.
        if (name === 'old_list' || name === 'patron' || name === 'lord_tenants') return;
        ev.options.slice(0, 2).forEach(function (option, i) {
          if (option.require || !gain((option.success || option).effects)) out.gains.push(name + ':' + i);
        });
      });
      const kept = function () { return JSON.stringify([me.religion, p.tier, p.liege, s.courtChanges, s.realms[RC.above].religion]); };
      ids.forEach(function (name) {
        const ev = RC.event(name);
        stage(name);
        if (RC.open().indexOf(name) < 0) out.closed.push(name);
        ev.options.forEach(function (option, i) {
          [1, 0].forEach(function (certain) {
            if (!certain && !option.chance) return;
            stage(name);
            p.gold = 500; p.prestige = 200; p.piety = 200;
            const before = kept();
            FB.namedChance = function () { return certain; };
            try {
              if (!answer(ev, option)) out.failed.push(name + ':' + i);
            } finally { FB.namedChance = odds; }
            if (kept() !== before) out.moved.push(name + ':' + i);
          });
        });
        // An event still waiting when the change ends can no longer be answered.
        RC.court(null);
        if (answer(ev, ev.options[ev.options.length - 1])) out.late.push(name);
      });
      // The two answers to one ruler's question, as played.
      stage('lord_asked');
      const liege = FB.political.realmReference(p.liege);
      [0, 1].forEach(function (index) {
        const ev = RC.event('lord_asked');
        p.prestige = 200;
        FB.adjustStanding(s, liege, -FB.standingOf(s, liege), 'test:rise_conversion');
        const standing = FB.standingOf(s, liege);
        answer(ev, ev.options[index]);
        out.rose[index] = [p.prestige > 200, Math.sign(FB.standingOf(s, liege) - standing)];
      });
      return out;
    }, { ids:IDS, staged:STAGED });
    expect(result).toEqual({ gains:[], stuck:[], closed:[], failed:[], moved:[], late:[],
      rose:{ 0:[true, 1], 1:[true, -1] } });
  });

test('changing religion by the ordinary deed moves a household to the other side', async function ({ page }, testInfo) {
  await start(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {};
    RC.court('norse_pagan', 'catholic', 1);
    RC.head(0, 'norse_pagan');
    out.before = RC.open();
    s.player.piety = 1000;
    out.applied = FB.applyConversion(s, 'faith', 'catholic', 'self');
    out.after = RC.open();
    return out;
  });
  expect(result).toEqual({ before:['church_dues', 'white_shirt', 'split_house'], applied:true, after:['patron'] });
});

test('the events pass their checks in a late antique campaign and stay quiet there', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startPreparedParityGame(page, FRESH_JOURNEYS.find(function (row) { return row.scenario === 'curialis_476'; }));
  await page.evaluate(install, IDS);
  const result = await page.evaluate(function (ids) {
    const events = ids.map(function (name) { return RC.event(name); });
    let faults = FB.validateEventChances(FBDATA.eventChances, events);
    events.forEach(function (ev) {
      faults = faults.concat(FB.validateEventStateConditions(ev), FB.validateEventPeriod(ev, FBDATA.eventPacks) || [],
        FB.eventTriggerFaults(ev.trigger, ev.id, { event:ev }));
    });
    RC.head(1, 'norse_pagan');
    const quiet = RC.open();
    RC.court('norse_pagan', 'catholic', 0);
    return { faults:faults, packs:events.filter(function (ev) { return ev.pack !== 'rise_conversion'; }).length,
      quiet:quiet, changing:RC.open() };
  }, IDS);
  expect(result).toEqual({ faults:[], packs:0, quiet:[],
    changing:['priest_plot', 'white_shirt', 'old_sanctuary', 'split_house'] });
});
