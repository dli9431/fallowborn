'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['index.html', 'data/actions.js', 'data/action_roles.js', 'js/actions.js',
  'js/action_conditions.js', 'js/mods.js', 'js/schema.js', 'js/station.js', 'js/model.js', 'js/economy.js',
  'js/mobile_confederations.js', 'js/save.js', 'js/save_v4.js', 'js/main.js', 'js/ui_topbar.js',
  'data/bookmarks.js', 'data/starts.js', 'data/bookmark_1096.js', 'data/starts_western_rulers_1096.js',
  'data/bookmark_1241.js', 'data/starts_1241.js', 'data/bookmark_451.js', 'data/starts_451.js',
  'data/bookmark_451_governments.js', 'data/mobile_confederations.js']);
dependsOnRuntime(__filename, ['tests/e2e/fixtures/authoring/focus-successor-hall.json',
  'tests/e2e/fixtures/authoring/focus-successor-almonry.json']);
dependsOnRuntime(__filename, ['data/actions_1241.js', 'data/actions_451.js', 'data/actions_1066.js']);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { beginRuler1096 } = require('../support/game/rulers-1096');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');
const { openGameWithMods } = require('../support/game/stored-mod');
const { waitForUiRefresh } = require('../support/game/ui');

/* Keep the faith and Rest and mend stay the commoner's. Gentry, landed rulers,
   clergy and church office holders, and leaders of a following each get their
   own devotion and rest, and FBDATA.focusSuccessors moves a saved pray or rest
   to the version of the player's current role. */

test.describe.configure({ mode:'parallel' });

const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };
const KNIGHT_1066 = { bookmark:'1066', scenario:'knight', code:'PARITY-1066-knight-london-m-Parity' };
const MONK_1066 = { bookmark:'1066', scenario:'monk', code:'PARITY-1066-monk-london-m-Parity' };
const BATU = { bookmark:'1241', code:'CAMP-1241-batu_1241-volodymyr-m-Batu-standard-0-mongol_1241.tengri' };
const ATTILA = { bookmark:'451',
  code:'CAMP-451-attila_451-sirmium-m-Attila-standard-0-hunnic_451.hunnic_court_practices_451' };

// The devotion and rest of each role, sorted.
const VERSIONS = {
  commoner:['pray', 'rest'],
  gentry:['gentry_devotion', 'gentry_hunt'],
  ruler:['ruler_devotion', 'ruler_hunt'],
  clergy:['clergy_devotion', 'clergy_retreat'],
  leader:['camp_rest', 'leader_devotion']
};
const ALL_VERSIONS = [].concat(VERSIONS.commoner, VERSIONS.gentry, VERSIONS.ruler, VERSIONS.clergy,
  VERSIONS.leader);
const LABELS = {
  pray:'🙏 Keep the faith', rest:'🛌 Rest and mend',
  gentry_devotion:'🕯 Lead the household’s prayers', gentry_hunt:'🦌 Ride to the hunt',
  ruler_devotion:'👑 Keep the court’s devotions', ruler_hunt:'🦅 Hunt with the court',
  clergy_devotion:'📿 Keep the hours of prayer', clergy_retreat:'🌿 Withdraw in retreat',
  leader_devotion:'🔥 Lead the camp’s rites', camp_rest:'🏕 Rest in camp'
};
// The successor ids this card ships, in order.
const SHIPPED_SUCCESSORS = ['devotion_of_rule', 'devotion_of_gentry', 'devotion_of_clergy',
  'devotion_of_camp', 'devotion_of_commoner', 'rest_of_rule', 'rest_of_gentry', 'rest_of_clergy',
  'rest_of_camp', 'rest_of_commoner'];
// Content ids this spec adds through its imported mods.
const MOD_IDS = ['market_to_hall', 'almonry_rounds', 'bad_successor', 'dup_successor'];

function fixture(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/focus-successor-' + name + '.json'), 'utf8');
}

// In the page: the offered Daily Focus choices with whether each can be taken and its label.
function focusFacts() {
  const s = FB.state, out = {};
  FB.listFocusChoices(s).forEach(function (status) {
    out[status.action.id] = { can:!!status.can, label:FB.focusLabel(s, status.action) };
  });
  return out;
}

function expectRole(focuses, role, labels) {
  const offered = Object.keys(focuses).filter(function (id) { return ALL_VERSIONS.indexOf(id) >= 0; }).sort();
  expect(offered, role).toEqual(VERSIONS[role]);
  VERSIONS[role].forEach(function (id) {
    expect(focuses[id], id).toEqual({ can:true, label:(labels && labels[id]) || LABELS[id] });
  });
}
// The 1241 steppe command's own wording of the leader's rites and rest
// (data/actions_1241.js).
const STEPPE_LEADER_LABELS = { leader_devotion:'🌌 Honor Eternal Heaven', camp_rest:'⛺ Rest in the ordu' };

/* In the page: one focus's daily tick on a detached copy of the campaign,
   with the player's piety, prestige and health before and after. */
function tickCopy(id) {
  const copy = JSON.parse(JSON.stringify(FB.state)), rng = FB.getRngState(), uid = FB.getUidCounter();
  const me = copy.chars[copy.player.charId];
  const before = { piety:copy.player.piety, prestige:copy.player.prestige, health:me.health };
  FB.focuses.find(function (f) { return f.id === id; }).tick(copy);
  const after = { piety:copy.player.piety, prestige:copy.player.prestige, health:me.health };
  FB.setRngState(rng); FB.setUidCounter(uid);
  return { copy:copy, before:before, after:after };
}

test('a freeholder keeps Keep the faith and Rest and mend, and a rank or office change moves them to the role’s version',
  async function ({ page }, info) {
    await startParityGame(page, info, FARMER_1066);
    const result = await page.evaluate(function (input) {
      const read = new Function('return (' + input.facts + ')();');
      const s = FB.state, p = s.player, c = s.chars[p.charId];
      function stage(tier) { p.tier = tier; FB.actionRoles.invalidate(); }
      function successor(from) { p.focus = from; p.focusBack = null; FB.validateFocus(s); return p.focus; }
      const commoner = { roles:FB.actionRoles(s).slice(), focuses:read() };
      stage(2);
      const gentry = { roles:FB.actionRoles(s).slice(), focuses:read(), pray:successor('pray'),
        rest:successor('rest'), kept:successor('gentry_devotion') };
      stage(1);
      const lowered = { devotion:successor('gentry_devotion'), rest:successor('gentry_hunt') };
      // A monk who holds a see, staged on the same household.
      p.profession = 'monk';
      c.career = { profession:'monk', rank:'master', chosen:true, experience:12,
        startedYear:s.date.year - 12, guildRank:'none', guildStanding:0 };
      c.religion = 'catholic';
      c.bishopric = { seeProvinceId:p.provinceId, appointedTurn:s.turn, previousTier:1,
        appointerKind:'legacy', appointerId:null, investiturePolicy:'canonical' };
      FB.actionRoles.invalidate();
      const bishop = { roles:FB.actionRoles(s).slice(), focuses:read(), pray:successor('pray'),
        rest:successor('rest') };
      return { commoner:commoner, gentry:gentry, lowered:lowered, bishop:bishop,
        successors:FBDATA.focusSuccessors.map(function (row) { return row.id; }), faults:FB.validateActionData() };
    }, { facts:focusFacts.toString() });
    expect(result.faults).toEqual([]);
    expect(result.successors).toEqual(SHIPPED_SUCCESSORS);
    expect(result.commoner.roles).toEqual(['free_commoner']);
    expectRole(result.commoner.focuses, 'commoner');
    expect(result.gentry.roles).toContain('unlanded_gentry');
    expectRole(result.gentry.focuses, 'gentry');
    expect([result.gentry.pray, result.gentry.rest, result.gentry.kept])
      .toEqual(['gentry_devotion', 'gentry_hunt', 'gentry_devotion']);
    expect(result.lowered).toEqual({ devotion:'pray', rest:'rest' });
    expect(result.bishop.roles).toEqual(expect.arrayContaining(['church_office', 'cloistered']));
    expectRole(result.bishop.focuses, 'clergy');
    expect([result.bishop.pray, result.bishop.rest]).toEqual(['clergy_devotion', 'clergy_retreat']);
  });

test('a save made as gentry with Keep the faith loads into the gentry devotion and its scene',
  async function ({ page }, info) {
    await startParityGame(page, info, KNIGHT_1066);
    const before = await page.evaluate(function (input) {
      const read = new Function('return (' + input.facts + ')();');
      const s = FB.state, p = s.player, me = s.chars[p.charId], D = 90;
      const rate = FBDATA.balance.focusSkillGainRate === undefined ? 1 : FBDATA.balance.focusSkillGainRate;
      const devotion = FB.focuses.find(function (f) { return f.id === 'gentry_devotion'; }).preview(s);
      const hunt = FB.focuses.find(function (f) { return f.id === 'gentry_hunt'; }).preview(s);
      const focuses = read();
      // A save from before the role versions: the gentry household kept Keep the faith.
      p.focus = 'pray';
      p.focusBack = null;
      return {
        focuses:focuses, prayShown:FB.focusStatus(s, 'pray').shown, saved:FB.save.serialize(),
        devotion:devotion, hunt:hunt,
        expected:{
          devotion:{ seasonal:[{ type:'piety', amount:3 + FB.traitMechanic(me, 'prayerPiety', true), reward:true }],
            daily:[], training:[], notes:['Standing with your lord or patron: 2 per season'] },
          hunt:{ seasonal:[{ type:'prestige', amount:0.5, reward:true }],
            daily:[{ type:'health', amount:FB.clamp(me.health + 0.012, 0, 10) - me.health }],
            training:[{ skill:'mar', dailyChance:0.15 * rate / D, seasonChance:1 - Math.pow(1 - 0.15 * rate / D, D) }],
            notes:[] }
        }
      };
    }, { facts:focusFacts.toString() });
    expectRole(before.focuses, 'gentry');
    expect(before.prayShown).toBe(false);
    expect(before.devotion).toEqual(before.expected.devotion);
    expect(before.hunt).toEqual(before.expected.hunt);

    await restoreBookmark(page, before.saved);
    expect(await page.evaluate(function () {
      return { focus:FB.state.player.focus, back:FB.state.player.focusBack, scenario:FB.state.start.scenarioId };
    })).toEqual({ focus:'gentry_devotion', back:null, scenario:'knight' });
    await page.evaluate(function () { FB.ui.refresh(); });
    await waitForUiRefresh(page);
    const art = page.locator('#btn-endturn #focus-art');
    await expect(art).toHaveAttribute('data-focus-art', 'prayer');
    await page.evaluate(function () { FB.setFocus(FB.state, 'gentry_hunt'); });
    await waitForUiRefresh(page);
    await expect(art).toHaveAttribute('data-focus-art', 'woodland');
  });

test('a monk keeps the hours of prayer and withdraws in retreat',
  async function ({ page }, info) {
    await startParityGame(page, info, MONK_1066);
    const result = await page.evaluate(function (input) {
      const read = new Function('return (' + input.facts + ')();');
      const tick = new Function('return (' + input.tick + ').apply(null, arguments);');
      const s = FB.state, me = s.chars[s.player.charId];
      const ran = tick('clergy_devotion');
      return { focuses:read(), gained:ran.after.piety - ran.before.piety,
        expected:(5 + FB.traitMechanic(me, 'prayerPiety', true)) / 90,
        notes:FB.focuses.find(function (f) { return f.id === 'clergy_devotion'; }).preview(s).notes,
        retreat:FB.focuses.find(function (f) { return f.id === 'clergy_retreat'; }).gain(s) };
    }, { facts:focusFacts.toString(), tick:tickCopy.toString() });
    expectRole(result.focuses, 'clergy');
    expect(result.gained).toBeCloseTo(result.expected, 12);
    expect(result.notes).toEqual(['Standing with your local bishop: 1 per season']);
    expect(result.retreat).toEqual({ piety:1 });
  });

test('a landed count keeps the court’s devotions and wins Standing with the head of his faith',
  async function ({ page }, info) {
    await beginRuler1096(page, info, 'raymond_1096');
    const result = await page.evaluate(function (input) {
      const read = new Function('return (' + input.facts + ')();');
      const tick = new Function('return (' + input.tick + ').apply(null, arguments);');
      const s = FB.state, me = s.chars[s.player.charId];
      const head = FB.religiousHeadSnapshot(s, me.religion);
      const ref = head ? FB.political.realmReference(head.id) : null;
      const standingBefore = ref ? FB.standingOf(s, ref) : null;
      const ran = tick('ruler_devotion');
      return { focuses:read(), head:head && head.id,
        standing:ref ? FB.standingOf(ran.copy, ref) - standingBefore : null,
        piety:ran.after.piety - ran.before.piety,
        expectedPiety:(4 + FB.traitMechanic(me, 'prayerPiety', true)) / 90,
        prestige:ran.after.prestige - ran.before.prestige,
        notes:FB.focuses.find(function (f) { return f.id === 'ruler_devotion'; }).preview(s).notes,
        hunt:FB.focuses.find(function (f) { return f.id === 'ruler_hunt'; }).gain(s) };
    }, { facts:focusFacts.toString(), tick:tickCopy.toString() });
    expectRole(result.focuses, 'ruler');
    expect(result.head).toBe('papacy_1096');
    expect(result.standing).toBeCloseTo(2 / 90, 9);
    expect(result.piety).toBeCloseTo(result.expectedPiety, 12);
    expect(result.prestige).toBeCloseTo(1 / 90, 12);
    expect(result.notes).toEqual(['Standing with the head of your faith or your local bishop: 2 per season']);
    expect(result.hunt).toEqual({ prestige:1 });
  });

test('Batu leads the camp’s rites and rests in camp; his command keeps no member support',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, BATU);
    const result = await page.evaluate(function (input) {
      const read = new Function('return (' + input.facts + ')();');
      const s = FB.state, rid = FB.mobile.headedFollowing(s);
      const before = JSON.stringify(s);
      return { focuses:read(), headed:!!rid, shifted:FB.mobile.changeMemberSupport(s, rid, 1),
        unchanged:before === JSON.stringify(s),
        notes:FB.focuses.find(function (f) { return f.id === 'camp_rest'; }).preview(s).notes };
    }, { facts:focusFacts.toString() });
    expectRole(result.focuses, 'leader', STEPPE_LEADER_LABELS);
    expect(result).toMatchObject({ headed:true, shifted:null, unchanged:true,
      notes:['Member support does not apply: your following does not track it.'] });
  });

test('Attila rests in camp and his coalition’s members gain support',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ATTILA);
    const result = await page.evaluate(function (input) {
      const read = new Function('return (' + input.facts + ')();');
      const tick = new Function('return (' + input.tick + ').apply(null, arguments);');
      const s = FB.state, rid = FB.mobile.headedFollowing(s);
      function supports(state) {
        const row = FB.mobile.row(state, rid);
        const out = {};
        row.members.forEach(function (m) { out[m.id] = { support:m.support, player:m.principal.id === state.player.charId }; });
        return out;
      }
      const before = supports(s), council = FB.mobile.councilSupportMembers(s, rid) || [];
      const ran = tick('camp_rest');
      const after = supports(ran.copy);
      const changes = Object.keys(before).map(function (id) {
        return { player:before[id].player, council:council.indexOf(id) >= 0,
          change:after[id].support - before[id].support, start:before[id].support };
      });
      return { focuses:read(), headed:!!rid, changes:changes,
        health:ran.after.health - ran.before.health, startHealth:ran.before.health };
    }, { facts:focusFacts.toString(), tick:tickCopy.toString() });
    expectRole(result.focuses, 'leader');
    expect(result.headed).toBe(true);
    // The shared command step moves the members who can sit in council: not the player or a captain.
    const council = result.changes.filter(function (row) { return row.council; });
    expect(council.length).toBeGreaterThan(0);
    council.forEach(function (row) {
      expect(row.player).toBe(false);
      expect(row.change).toBeCloseTo(Math.min(100, row.start + 1 / 90) - row.start, 12);
    });
    result.changes.filter(function (row) { return row.player; }).forEach(function (row) {
      expect(row.change).toBe(0);
    });
    expect(result.health).toBeCloseTo(Math.min(10, result.startHealth + 0.014) - result.startHealth, 12);
  });

test('the hall import adds a successor that sends market work to the lord’s hall for a new gentleman',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixture('hall')]);
    await startPreparedParityGame(page, FARMER_1066);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, c = s.chars[p.charId];
      function successor(from, sex) {
        c.sex = sex; p.tier = 2; FB.actionRoles.invalidate();
        p.focus = from; p.focusBack = null; FB.validateFocus(s);
        return { focus:p.focus, fallback:FB.defaultFocus(s) };
      }
      return { man:successor('market', 'm'), woman:successor('market', 'f'), pray:successor('pray', 'm'),
        last:FBDATA.focusSuccessors[FBDATA.focusSuccessors.length - 1], count:FBDATA.focusSuccessors.length };
    });
    expect(result.man).toEqual({ focus:'serve_lord', fallback:'manage_manor' });
    expect(result.woman).toEqual({ focus:'manage_manor', fallback:'manage_manor' });
    expect(result.pray.focus).toBe('gentry_devotion');
    expect(result.last).toEqual({ id:'market_to_hall', from:['market'], focus:'serve_lord', conditions:{ sex:'m' } });
    expect(result.count).toBe(SHIPPED_SUCCESSORS.length + 1);
  });

test('the almonry import replaces the gentry devotion successor in place with its own focus',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixture('almonry')]);
    await startPreparedParityGame(page, FARMER_1066);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      p.tier = 2; FB.actionRoles.invalidate();
      p.focus = 'pray'; p.focusBack = null; FB.validateFocus(s);
      const fromPray = p.focus;
      p.focus = 'rest'; FB.validateFocus(s);
      return { fromPray:fromPray, fromRest:p.focus, art:FB.focusVariantArt(s, 'almonry_rounds'),
        ids:FBDATA.focusSuccessors.map(function (row) { return row.id; }),
        replaced:FBDATA.focusSuccessors[1] };
    });
    expect(result).toEqual({ fromPray:'almonry_rounds', fromRest:'gentry_hunt', art:'faithful',
      ids:SHIPPED_SUCCESSORS,
      replaced:{ id:'devotion_of_gentry', from:['pray', 'ruler_devotion'], focus:'almonry_rounds' } });
  });

test('malformed focus successors and scenes are rejected before anything changes',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (input) {
      function successors(rows) { return { name:'Malformed successors', focusSuccessors:rows }; }
      function row(fields) { return Object.assign({ id:'bad_successor', from:['pray'], focus:'rest' }, fields); }
      const cases = {
        unknownFocus:[successors([row({ focus:'no_such_focus' })]), 'focus names no focus'],
        unknownFrom:[successors([row({ from:['no_such_focus'] })]), 'from[0] names no focus'],
        self:[successors([row({ from:['rest'] })]), 'must not name its own focus'],
        emptyFrom:[successors([row({ from:[] })]), '].from.'],
        repeatFrom:[successors([row({ from:['pray', 'pray'] })]), '].from.'],
        badCondition:[successors([row({ conditions:{ wealthMin:5 } })]), 'wealthMin is not recognized'],
        extraKey:[successors([row({ label:'Rest' })]), '].label'],
        badId:[successors([row({ id:'Bad-Successor' })]), 'lowercase'],
        duplicate:[successors([row({ id:'dup_successor' }), row({ id:'dup_successor' })]), 'repeat dup_successor'],
        badArt:[{ name:'Malformed scene', focuses:[{ id:'bad_scene', handler:'declarative_focus', label:'Bad scene',
          desc:'Never listed.', order:9502, contexts:['home'], art:'disco', seasonal:{ piety:1 } }] },
          'art must name a daily focus scene']
      };
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter(), FB.mods.sig()]);
      }
      const before = snapshot(), rows = {};
      Object.keys(cases).forEach(function (id) {
        const errors = FB.mods.validate(JSON.parse(JSON.stringify(cases[id][0])));
        let applied = 'accepted';
        try { FB.mods.apply(JSON.parse(JSON.stringify(cases[id][0]))); } catch (error) { applied = error.message; }
        rows[id] = { rejected:errors.length > 0, named:errors.join(' ').indexOf(cases[id][1]) >= 0,
          applyRejected:applied !== 'accepted' };
      });
      const unchanged = before === snapshot();
      const accepted = input.fixtures.map(function (text) { return FB.mods.validate(JSON.parse(text)); });
      return { rows:rows, unchanged:unchanged, accepted:accepted, stillUnchanged:before === snapshot(),
        present:input.ids.filter(function (id) {
          return FBDATA.focuses.some(function (r) { return r.id === id; }) ||
            FBDATA.focusSuccessors.some(function (r) { return r.id === id; });
        }) };
    }, { fixtures:[fixture('hall'), fixture('almonry')], ids:MOD_IDS });
    Object.keys(result.rows).forEach(function (id) {
      expect(result.rows[id], id).toEqual({ rejected:true, named:true, applyRejected:true });
    });
    expect(result.unchanged).toBe(true);
    expect(result.accepted).toEqual([[], []]);
    expect(result.stillUnchanged).toBe(true);
    expect(result.present).toEqual([]);
  });
