'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_church_factions.js', 'js/government_church_lands.js', 'js/government_church_peace.js',
  'js/government_powers.js', 'js/government_ecclesiastical.js', 'js/ecclesiastical_strategies.js',
  'js/ecclesiastical_validation.js', 'js/authority.js', 'js/treasury.js', 'js/world.js', 'js/institutions.js', 'js/mods.js',
  'js/ui_ecclesiastical.js', 'js/ui_modals.js', 'data/government_powers.js', 'data/government_powers_church.js',
  'data/ecclesiastical_profiles.js', 'data/bookmark_1204.js', 'data/bookmark_church_rulers.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const ROME = { bookmark:'1204', code:'ECCLESIA-1204-farmer-roma-m-Leo' };
const HILL = { bookmark:'hill_lands_world', code:'HILL-hill_lands_world-hill_sister-hill_cloister-f-Reader' };
function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/church-factions-' + name + '.json'), 'utf8');
}

/* Page helpers: a season settled without the days between, the numbers of the
   bundled row changed where a case needs them, the groups by name, how an
   office stands, and a stamp that shows nothing was changed or drawn. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.treasuryInitialize(FB.state);
    window.TROUBLE = {
      set:function (patch) {
        Object.assign(FBDATA.governmentPowers.religious_factions.numbers, patch);
        FB.governmentPowers.invalidate();
      },
      must:function (q) {
        if (!q || !FB.churchFactions.act(FB.state, q)) throw new Error('Not done: ' + JSON.stringify(q) + ' now ' +
          JSON.stringify(q && FB.churchFactions.quote(FB.state, q.realmId, q.deed, q.terms)));
        return true;
      },
      next:function () {
        const s = FB.state;
        s.turn = (Math.floor(s.turn / 90) + 1) * 90;
        FB.churchFactions.season(s);
      },
      groups:function (rid) {
        const out = {};
        FB.churchFactions.view(FB.state, rid).groups.forEach(function (g) { out[g.id] = g; });
        return out;
      },
      moods:function (rid) {
        const g = TROUBLE.groups(rid);
        return [g.chapter.mood, g.town.mood, g.nobles.mood];
      },
      round:function (n) { return Math.round(n * 10) / 10; },
      // Everything that says the office is still the ruler's.
      office:function (rid) {
        const s = FB.state, E = FB.ecclesiasticalGovernment, c = E.incumbent(s, rid), row = E.row(s, rid);
        return JSON.stringify([c && c.id, (FB.realmRulerCharacterSnapshot(s, rid) || {}).id, row.officeId, s.religiousHeads[row.officeId],
          !!(s.religiousHeadVacancies && s.religiousHeadVacancies[row.officeId]), s.realms[rid].alive, E.controlled(s, rid),
          E.recognized(s, rid), FB.realmIdForRulerCharacter(s, c.id)]);
      },
      stamp:function () { return JSON.stringify([FB.state, FB.getRngState(), FB.getUidCounter()]); }
    };
  });
}

test('a pope grants one group, bargains with another and refuses a third, and pays from the public treasury alone',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, F = FB.churchFactions, rid = 'papacy_1204', out = {};
      TROUBLE.set({ chapterAsks:['office'], townAsks:['charter'], noblesAsks:['dues'], askChance:100 });
      s.realms[rid].treasury.gold = 1000;
      FB.setCountySupport(s, 'roma', 50);
      const view0 = F.view(s, rid);
      out.start = [view0.groups.map(function (g) { return g.stage; }), view0.exile];

      // Each group asks for one thing.
      TROUBLE.next();
      const asked = TROUBLE.groups(rid);
      out.asked = [asked.chapter.ask, asked.town.ask, asked.nobles.ask, asked.town.since === s.turn];

      const before = TROUBLE.stamp();
      const grantTown = F.quote(s, rid, 'answer_grant', { group:'town' }), bargainTown = F.quote(s, rid, 'answer_bargain', { group:'town' });
      const refuseChapter = F.quote(s, rid, 'answer_refuse', { group:'chapter' });
      const grantNobles = F.quote(s, rid, 'answer_grant', { group:'nobles' }), bargainNobles = F.quote(s, rid, 'answer_bargain', { group:'nobles' });
      const playNobles = F.quote(s, rid, 'answer_play', { group:'nobles', against:'town' });
      const grantChapter = F.quote(s, rid, 'answer_grant', { group:'chapter' }), bargainChapter = F.quote(s, rid, 'answer_bargain', { group:'chapter' });
      F.view(s, rid); F.allies(s, rid); F.blocker(s, rid, 'roma'); F.exiled(s, rid);
      out.pure = before === TROUBLE.stamp();
      out.quotes = [
        [grantTown.blocker, grantTown.cost, grantTown.change, grantTown.support, grantTown.quiet],
        [bargainTown.blocker, bargainTown.cost, bargainTown.change, bargainTown.support, bargainTown.quiet],
        [refuseChapter.blocker, refuseChapter.cost, refuseChapter.change, refuseChapter.quiet],
        [grantNobles.cost, grantNobles.cut, grantNobles.seasons, bargainNobles.cut],
        [playNobles.blocker, playNobles.cost, playNobles.change, playNobles.loss],
        [grantChapter.cost, bargainChapter.cost]
      ];
      out.none = [F.quote(s, rid, 'answer_grant', { group:'bogus' }), F.quote(s, rid, 'answer_play', { group:'town', against:'town' }),
        F.quote(s, rid, 'return_deal', {})];

      // A quote from another day does nothing.
      const gold = FB.treasuryAvailable(s, rid);
      s.turn++;
      out.stale = [F.act(s, grantTown), FB.treasuryAvailable(s, rid) === gold];
      s.turn--;

      // Grant the town its charter, bargain with the families over dues and refuse the chapter.
      const household = s.player.gold, support = FB.countySupportBase(s, 'roma');
      TROUBLE.must(grantTown); TROUBLE.must(bargainNobles); TROUBLE.must(refuseChapter);
      const rec = s.churchFactions[rid], now = TROUBLE.groups(rid);
      out.spent = gold - FB.treasuryAvailable(s, rid);
      out.done = [FB.countySupportBase(s, 'roma') - support, s.player.gold - household];
      out.moods = TROUBLE.moods(rid);
      out.rec = [rec.charter === s.turn, rec.dues.cut, (rec.dues.until - s.turn) / 90, rec.dues.group, rec.offices === undefined];
      out.voice = [now.chapter.voice, now.town.voice, now.nobles.voice];
      out.quiet = [(now.chapter.quiet - s.turn) / 90, (now.town.quiet - s.turn) / 90, (now.nobles.quiet - s.turn) / 90];
      out.closed = [F.quote(s, rid, 'answer_grant', { group:'town' }), F.quote(s, rid, 'answer_refuse', { group:'chapter' })];
      out.sore = !!rec.groups.chapter.sore;

      // The next season: the lower dues cost a tenth of what the lands would bring, and the moods ease back.
      const worth = F.view(s, rid).worth, held = FB.treasuryAvailable(s, rid);
      TROUBLE.next();
      out.worth = worth > 1;
      out.dues = Math.abs(held - FB.treasuryAvailable(s, rid) - TROUBLE.round(worth * 10 / 100));
      out.eased = TROUBLE.moods(rid);

      // Before the first row's year, or with no row at all, nothing changes.
      s.date.year = 1069;
      out.early = [F.view(s, rid), F.quote(s, rid, 'answer_refuse', { group:'chapter' })];
      s.date.year = 1204;
      FBDATA.governmentPowers = {};
      FB.governmentPowers.invalidate();
      delete s.churchFactions;
      TROUBLE.next();
      out.none2 = [F.view(s, rid), s.churchFactions === undefined];
      out.review = FBDATA.techImpactReviews.features.church_unrest_exile.mode;
      return out;
    });
    expect(r.start).toEqual([[0, 0, 0], null]);
    expect(r.asked).toEqual(['office', 'charter', 'dues', true]);
    expect(r.pure).toBe(true);
    expect(r.quotes).toEqual([['', 40, 25, 10, 8], ['', 20, 12, 5, 3], ['', 0, -20, 8], [0, 20, 8, 10],
      ['', 5, 12, 15], [15, 7.5]]);
    expect(r.none).toEqual([null, null, null]);
    expect(r.stale).toEqual([false, true]);
    expect(Math.abs(r.spent - 40)).toBeLessThan(0.11);
    expect(r.done).toEqual([10, 0]);
    expect(r.moods).toEqual([50, 95, 82]);
    expect(r.rec).toEqual([true, 10, 8, 'nobles', true]);
    expect(r.voice).toEqual([false, true, false]);
    expect(r.quiet).toEqual([8, 8, 3]);
    expect(r.closed).toEqual([null, null]);
    expect(r.sore).toBe(true);
    expect(r.worth).toBe(true);
    expect(r.dues).toBeLessThan(0.11);
    expect(r.eased).toEqual([50, 85, 72]);
    expect(r.early).toEqual([null, null]);
    expect(r.none2).toEqual([null, true]);
    expect(r.review).toBe('none');
  });

test('a pope whose town is ignored loses money, then the gates, then the see, keeps the office in exile and returns by force or a deal',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, F = FB.churchFactions, E = FB.ecclesiasticalGovernment, P = FB.churchPeace, rid = 'papacy_1204', out = {};
      TROUBLE.set({ askChance:0 });
      s.realms[rid].treasury.gold = 5000;
      s.realms[rid].prestige = 100;
      FB.setCountySupport(s, 'roma', 50);
      const office = TROUBLE.office(rid), household = s.player.gold;
      out.ready = [E.recognized(s, rid), P.quote(s, rid, 'peace_proclaim', {}).ok, F.view(s, rid).allies];

      // The town is angry and the families restless, and neither has been answered.
      s.turn = Math.floor(s.turn / 90) * 90;
      s.churchFactions = {};
      s.churchFactions[rid] = { paid:Math.floor(s.turn / 90), groups:{
        town:{ mood:20, sore:true, hush:s.turn + 3600, low:0 }, nobles:{ mood:30, sore:true, hush:s.turn + 3600, low:0 } } };
      const worth = F.view(s, rid).worth, gold = FB.treasuryAvailable(s, rid), support = FB.countySupportBase(s, 'roma');
      TROUBLE.next();
      const angry = TROUBLE.groups(rid);
      out.angry = [angry.town.stage, angry.nobles.stage, angry.town.gates, Math.abs(gold - FB.treasuryAvailable(s, rid) - TROUBLE.round(worth * 75 / 100)),
        support - FB.countySupportBase(s, 'roma'), F.blocker(s, rid, 'roma').indexOf('shut') >= 0, F.blocker(s, rid, 'benevento')];
      out.worth = worth > 1;

      // The town sinks lower. Two seasons below the line and the pope is driven out.
      s.churchFactions[rid].groups.town.mood = 5;
      TROUBLE.next();
      out.low = [s.churchFactions[rid].groups.town.low, F.exiled(s, rid)];
      TROUBLE.next();
      const ex = F.exiled(s, rid);
      out.exile = [ex.by, (ex.until - ex.start) / 90, !!FB.world.byId[ex.refuge], s.realms[rid].prestige, F.view(s, rid).exile.id === ex.id];

      // The office is still the pope's, whatever the seasons and the tick do.
      out.office = [TROUBLE.office(rid) === office];
      E.tick(s, rid);
      TROUBLE.next();
      E.tick(s, rid);
      out.office.push(TROUBLE.office(rid) === office);
      out.blocked = [P.quote(s, rid, 'peace_proclaim', {}).blocker, F.quote(s, rid, 'answer_grant', { group:'town' })];

      // The rebels keep part of the money, and a failed attempt costs the men and more time.
      const keep = F.view(s, rid).worth, before = FB.treasuryAvailable(s, rid);
      TROUBLE.next();
      out.kept = Math.abs(before - FB.treasuryAvailable(s, rid) - TROUBLE.round(keep * 40 / 100));
      TROUBLE.set({ forceBase:0, forceMax:100 });
      const fail = F.quote(s, rid, 'return_force', {}), held = FB.treasuryAvailable(s, rid), until = F.exiled(s, rid).until;
      out.fail = [fail.blocker, fail.chance, fail.men, fail.cost];
      TROUBLE.must(fail);
      out.failed = [F.exiled(s, rid).failed, F.exiled(s, rid).until - until, Math.abs(held - FB.treasuryAvailable(s, rid) - 40)];

      // A stronger try wins the see back. The groups are quiet, not content.
      TROUBLE.set({ forceBase:100, forceMax:100 });
      const win = F.quote(s, rid, 'return_force', {}), local = FB.countySupportBase(s, 'roma');
      out.win = [win.blocker, win.chance];
      TROUBLE.must(win);
      const rec = s.churchFactions[rid];
      out.back = [F.exiled(s, rid), TROUBLE.moods(rid), rec.exiles, rec.returns, local - FB.countySupportBase(s, 'roma'),
        TROUBLE.office(rid) === office, P.quote(s, rid, 'peace_proclaim', {}).ok];

      // Driven out again, a pope nobody plays makes a deal after half the time.
      rec.groups.town.mood = 5; rec.groups.town.sore = true; rec.groups.town.hush = s.turn + 3600; rec.groups.town.low = 1;
      TROUBLE.next();
      const again = F.exiled(s, rid), log = [!!again];
      for (let i = 0; i < 4; i++) { TROUBLE.next(); log.push(!!F.exiled(s, rid)); }
      out.again = [again.by, log, TROUBLE.moods(rid), rec.exiles, rec.returns, TROUBLE.office(rid) === office];
      out.household = s.player.gold - household;
      return out;
    });
    expect(r.ready).toEqual([true, true, expect.any(Array)]);
    expect(r.worth).toBe(true);
    expect(r.angry.slice(0, 3)).toEqual([3, 2, true]);
    expect(r.angry[3]).toBeLessThan(0.11);
    expect(r.angry.slice(4)).toEqual([3, true, '']);
    expect(r.low).toEqual([1, null]);
    expect(r.exile.slice(0, 3)).toEqual(['town', 8, true]);
    expect(r.exile[3]).toBe(80);
    expect(r.exile[4]).toBe(true);
    expect(r.office).toEqual([true, true]);
    expect(r.blocked[0]).toContain('exile');
    expect(r.blocked[1]).toBeNull();
    expect(r.kept).toBeLessThan(0.11);
    expect(r.fail).toEqual(['', 0, 0, 40]);
    expect(r.failed[0]).toBe(1);
    expect(r.failed[1]).toBe(360);
    expect(r.failed[2]).toBeLessThan(0.11);
    expect(r.win).toEqual(['', 100]);
    expect(r.back).toEqual([null, [30, 30, 30], 1, 1, 5, true, true]);
    expect(r.again).toEqual(['town', [true, true, true, true, false], [50, 50, 50], 2, 2, true]);
    expect(r.household).toBe(0);
  });

test('a bishop’s court answers each demand by what it can pay, and gives a right only to a restless town',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, F = FB.churchFactions, E = FB.ecclesiasticalGovernment, rid = 'trier_archbishopric_1204', out = {};
      if (!s.realms[rid]) throw new Error('No bishop in this world: ' + Object.keys(s.realms).filter(function (id) { return /bishopric/.test(id); }).join(','));
      out.ready = [E.recognized(s, rid), !!F.view(s, rid), FB.governments.forRealm(s, rid).id];
      TROUBLE.set({ chapterAsks:['office'], townAsks:['charter'], noblesAsks:['dues'], askChance:100 });
      s.realms[rid].treasury.gold = 500;
      FB.setCountySupport(s, 'trier', 50);
      const chapterId = FB.localInstitutionDefinitions(s)[E.row(s, rid).institutionId].chapterId, key = 'realm:' + rid;
      s.localInstitutions[chapterId].standing[key] = 0;

      TROUBLE.next();
      const asked = TROUBLE.groups(rid);
      out.asked = [asked.chapter.ask, asked.town.ask, asked.nobles.ask];

      // The next season: an office is granted, dues are lowered, and the town is bargained with.
      const worth = F.view(s, rid).worth, gold = FB.treasuryAvailable(s, rid);
      TROUBLE.next();
      const rec = s.churchFactions[rid];
      const spent = gold - FB.treasuryAvailable(s, rid);
      out.answered = [TROUBLE.groups(rid).chapter.ask, TROUBLE.groups(rid).town.ask, TROUBLE.groups(rid).nobles.ask];
      out.rec = [rec.offices, rec.dues.cut, rec.charter === undefined, rec.say === undefined];
      out.moods = TROUBLE.moods(rid);
      out.spent = [spent > 35, spent - 35 < worth * 0.3 + 0.2];
      out.support = FB.countySupportBase(s, 'trier') - 50;
      out.standing = s.localInstitutions[chapterId].standing[key] > 0;
      out.worth = worth > 1;

      // A restless town is given its charter for good.
      const town = rec.groups.town;
      town.mood = 45; delete town.hush; town.ask = 'charter'; town.since = s.turn - 90;
      const support2 = FB.countySupportBase(s, 'trier'), gold2 = FB.treasuryAvailable(s, rid);
      TROUBLE.next();
      out.charter = [rec.charter === s.turn, TROUBLE.groups(rid).town.voice, FB.countySupportBase(s, 'trier') - support2,
        gold2 - FB.treasuryAvailable(s, rid) >= 40, TROUBLE.groups(rid).town.ask];
      return out;
    });
    expect(r.ready).toEqual([true, true, 'ecclesiastical_principality']);
    expect(r.asked).toEqual(['office', 'charter', 'dues']);
    expect(r.answered).toEqual([null, null, null]);
    expect(r.rec).toEqual([1, 20, true, true]);
    expect(r.moods).toEqual([85, 72, 85]);
    expect(r.spent).toEqual([true, true]);
    expect(r.support).toBe(5);
    expect(r.standing).toBe(true);
    expect(r.worth).toBe(true);
    expect(r.charter).toEqual([true, true, 10, true, null]);
  });

test('a bishop who plays the town against the families and refuses the chapter is driven out, keeps the office and returns with an ally',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, F = FB.churchFactions, E = FB.ecclesiasticalGovernment, P = FB.churchPeace, rid = 'trier_archbishopric_1204', out = {};
      if (!s.realms[rid]) throw new Error('No bishop in this world');
      TROUBLE.set({ chapterAsks:['office'], townAsks:['charter'], noblesAsks:['dues'], askChance:100, refuseLoss:60 });
      s.realms[rid].treasury.gold = 500;
      s.realms[rid].prestige = 100;
      FB.setCountySupport(s, 'trier', 50);
      const office = TROUBLE.office(rid), household = s.player.gold;
      FB.adjustRulerRegard(s, 'hre_1204', rid, 100, 'test');

      TROUBLE.next();
      // Favor the town against the families, and refuse the chapter flatly.
      const play = F.quote(s, rid, 'answer_play', { group:'town', against:'nobles' }), refuse = F.quote(s, rid, 'answer_refuse', { group:'chapter' });
      out.quotes = [play.blocker, play.cost, play.change, play.loss, play.otherMood, refuse.blocker, refuse.change, P.quote(s, rid, 'peace_proclaim', {}).ok];
      TROUBLE.must(play); TROUBLE.must(refuse);
      out.moods = TROUBLE.moods(rid);
      out.sore = !!s.churchFactions[rid].groups.chapter.sore;

      // The families' dues are granted by the court itself. The chapter stays below the line.
      TROUBLE.next();
      const rec = s.churchFactions[rid];
      out.second = [TROUBLE.moods(rid), rec.groups.chapter.low, rec.groups.chapter.stage, rec.dues.cut, F.exiled(s, rid)];
      TROUBLE.next();
      const ex = F.exiled(s, rid);
      out.exile = [ex.by, ex.ask, s.realms[rid].prestige, F.view(s, rid).exile.id === ex.id];

      // Two more seasons of the real season work. The office never leaves the bishop.
      for (let i = 0; i < 2; i++) {
        s.turn = (Math.floor(s.turn / 90) + 1) * 90;
        s.date = FB.dateAtTurn(s, s.turn);
        FB.localInstitutionsSeason(s);
        E.tick(s, rid);
        F.season(s);
      }
      out.office = [TROUBLE.office(rid) === office, !!F.exiled(s, rid)];
      out.blocked = [P.quote(s, rid, 'peace_proclaim', {}).blocker];

      // The emperor restores the bishop for a fee, and nobody else may.
      const view = F.view(s, rid);
      out.allies = [view.allies.indexOf('hre_1204') >= 0, F.quote(s, rid, 'return_ally', { allyId:'england_1204' })];
      const q = F.quote(s, rid, 'return_ally', { allyId:'hre_1204' }), mine = FB.treasuryAvailable(s, rid), theirs = FB.treasuryAvailable(s, 'hre_1204');
      out.fee = [q.blocker, q.cost, q.transfer];
      TROUBLE.must(q);
      out.paid = [Math.abs(mine - FB.treasuryAvailable(s, rid) - 30), Math.abs(FB.treasuryAvailable(s, 'hre_1204') - theirs - 30)];
      out.back = [F.exiled(s, rid), TROUBLE.moods(rid), rec.exiles, rec.returns, TROUBLE.office(rid) === office, P.quote(s, rid, 'peace_proclaim', {}).ok];
      out.household = s.player.gold - household;
      return out;
    });
    expect(r.quotes).toEqual(['', 5, 12, 15, 70, '', -60, true]);
    expect(r.moods).toEqual([10, 82, 55]);
    expect(r.sore).toBe(true);
    expect(r.second).toEqual([[10, 72, 70], 1, 4, 20, null]);
    expect(r.exile).toEqual(['chapter', null, 80, true]);
    expect(r.office).toEqual([true, true]);
    expect(r.blocked[0]).toContain('exile');
    expect(r.allies).toEqual([true, null]);
    expect(r.fee).toEqual(['', 30, true]);
    expect(r.paid[0]).toBeLessThan(0.11);
    expect(r.paid[1]).toBeLessThan(0.11);
    expect(r.back).toEqual([null, [40, 40, 40], 1, 1, true, true]);
    expect(r.household).toBe(0);
  });

test('a mod’s shrine keeper answers by the mod’s numbers, and a player abbess who ignores the town is driven out and returns on a phone screen',
  async function ({ page }, info) {
    await openGameWithMods(page, info, [fixtureText('hill')]);
    await startPreparedParityGame(page, HILL);
    await addHelpers(page);
    await page.setViewportSize({ width:390, height:844 });
    const first = await page.evaluate(function () {
      const s = FB.state, rid = 'hill_cloister_realm', shrine = 'hill_shrine_realm', office = 'hill_abbess_office', cid = s.player.charId, out = {};
      s.religiousHeads[office] = cid;
      s.localInstitutions.hill_abbess_seat.representativeId = cid;
      if (s.religiousHeadVacancies) delete s.religiousHeadVacancies[office];
      FB.ecclesiasticalGovernment.sync(s, rid);
      s.realms[rid].treasury.gold = 1000;
      s.realms[shrine].treasury.gold = 100;
      s.realms[shrine].prestige = 50;
      s.player.prestige = 50;
      TROUBLE.set({ askChance:100, chapterAsks:['say'], townAsks:['charter'], noblesAsks:['dues'] });
      out.numbers = [FB.governmentPowers.get(s, shrine, 'church_factions').numbers.calm, FB.governmentPowers.get(s, rid, 'church_factions').numbers.calm];
      out.ruler = FB.realmIdForRulerCharacter(s, cid);
      TROUBLE.next();
      const kept = TROUBLE.groups(shrine), mine = TROUBLE.groups(rid);
      out.asked = [mine.chapter.ask, mine.town.ask, mine.nobles.ask, kept.chapter.ask, kept.town.ask, ['office', 'dues'].indexOf(kept.nobles.ask) >= 0];
      out.household = s.player.gold;
      return out;
    });
    expect(first.numbers).toEqual([60, 70]);
    expect(first.ruler).toBe('hill_cloister_realm');
    expect(first.asked).toEqual(['say', 'charter', 'dues', 'say', 'charter', true]);

    // The abbess answers the chapter on a phone screen and leaves the others waiting.
    await page.evaluate(function () { FB.ui.showEcclesiasticalGovernment('hill_cloister_realm'); });
    await page.locator('#ecclesiastical-factions').click();
    const sheet = page.locator('[data-church-factions]');
    await expect(sheet).toContainText('Never used here');
    await expect(sheet).toContainText('The townspeople');
    await expect(sheet).toContainText('The local families');
    await expect(sheet).toContainText('A say in who comes next');
    await expect(page.locator('[data-deed="answer_grant"]')).toHaveCount(3);
    await page.locator('[data-deed="answer_grant"]').first().click();
    await expect(page.locator('#gm-body')).toContainText('Exact decision terms');
    await page.locator('#church-factions-confirm').click();
    await page.locator('#church-factions-continue').click();
    await expect(page.locator('[data-deed="answer_grant"]')).toHaveCount(2);
    const said = await page.evaluate(function () {
      const s = FB.state, rec = s.churchFactions.hill_cloister_realm;
      return { say:rec.say && rec.say.chapter === s.turn, prestige:s.player.prestige, household:s.player.gold,
        wide:(function () { const list = document.querySelector('[data-church-factions]'); return list.scrollWidth > list.clientWidth + 1; })() };
    });
    expect(said.say).toBe(true);
    expect(said.prestige).toBe(35);
    expect(said.household).toBe(first.household);
    expect(said.wide).toBe(false);

    // Season after season nobody answers the town or the families. The shrine keeper answers at once.
    const seasons = await page.evaluate(function () {
      const s = FB.state, F = FB.churchFactions, rid = 'hill_cloister_realm', shrine = 'hill_shrine_realm', out = { rows:[] };
      for (let i = 0; i < 6; i++) {
        const worth = F.view(s, rid).worth, gold = FB.treasuryAvailable(s, rid);
        TROUBLE.next();
        const g = TROUBLE.groups(rid), lost = gold - FB.treasuryAvailable(s, rid), share = [0, 0, 50, 75, 75, 75][i];
        out.rows.push([g.town.mood, g.nobles.mood, g.chapter.mood, g.town.stage, Math.abs(lost - TROUBLE.round(worth * share / 100)) < 0.11,
          !!F.exiled(s, rid), F.blocker(s, rid, s.realms[rid].capital) !== '']);
        out.worth = Math.max(out.worth || 0, worth);
        if (i === 0) out.shrine = [TROUBLE.moods(shrine), TROUBLE.groups(shrine).chapter.ask, TROUBLE.groups(shrine).town.ask,
          TROUBLE.groups(shrine).nobles.ask, s.realms[shrine].prestige, !!(s.churchFactions[shrine].say)];
      }
      const ex = F.exiled(s, rid);
      out.exile = [ex.by, ex.ask, (ex.until - ex.start) / 90, s.player.prestige];
      out.office = [E_office(s, rid), FB.realmIdForRulerCharacter(s, s.player.charId)];
      function E_office(state, id) { const c = FB.ecclesiasticalGovernment.incumbent(state, id); return c && c.id === state.player.charId; }
      return out;
    });
    expect(seasons.worth).toBeGreaterThan(0);
    expect(seasons.rows).toEqual([
      [58, 58, 85, 0, true, false, false], [46, 46, 75, 1, true, false, false], [34, 34, 70, 2, true, false, false],
      [22, 22, 70, 3, true, false, true], [10, 10, 70, 4, true, false, true], [0, 0, 70, 4, true, true, true]]);
    expect(seasons.shrine).toEqual([[65, 65, 85], null, null, null, 47.5, false]);
    expect(seasons.exile).toEqual(['town', 'charter', 8, 15]);
    expect(seasons.office).toEqual([true, 'hill_cloister_realm']);

    // The sheet shows the exile, and the abbess returns by a deal that gives the town its charter.
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();
    await page.locator('#ecclesiastical-factions').click();
    await expect(sheet).toContainText('In exile');
    await expect(sheet).toContainText('Still yours');
    await expect(sheet).toContainText('Nobody else is chosen');
    await expect(page.locator('[data-deed="return_ally"]')).toHaveCount(0);
    await expect(page.locator('[data-deed="return_force"]')).toBeEnabled();
    const worn = await page.evaluate(function () {
      const s = FB.state;
      return { gold:FB.treasuryAvailable(s, 'hill_cloister_realm'), support:FB.countySupportBase(s, 'hill_cloister') };
    });
    await page.locator('[data-deed="return_deal"]').click();
    await expect(page.locator('#gm-body')).toContainText('Exact decision terms');
    await page.locator('#church-factions-confirm').click();
    await page.locator('#church-factions-continue').click();
    await expect(sheet).not.toContainText('In exile');
    const back = await page.evaluate(function () {
      const s = FB.state, rid = 'hill_cloister_realm', rec = s.churchFactions[rid], list = document.querySelector('[data-church-factions]');
      return { exile:FB.churchFactions.exiled(s, rid), moods:TROUBLE.moods(rid), charter:Number.isFinite(rec.charter), returns:rec.returns,
        gold:FB.treasuryAvailable(s, rid), support:FB.countySupportBase(s, 'hill_cloister'), household:s.player.gold, prestige:s.player.prestige,
        wide:list.scrollWidth > list.clientWidth + 1, office:FB.realmIdForRulerCharacter(s, s.player.charId) };
    });
    expect(back.exile).toBeNull();
    expect(back.moods).toEqual([50, 50, 50]);
    expect(back.charter).toBe(true);
    expect(back.returns).toBe(1);
    // Twenty for the deal and forty for the charter.
    expect(Math.abs(worn.gold - back.gold - 60)).toBeLessThan(0.3);
    expect(back.support - worn.support).toBe(10);
    expect(back.household).toBe(first.household);
    expect(back.prestige).toBe(15);
    expect(back.wide).toBe(false);
    expect(back.office).toBe('hill_cloister_realm');
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();
    await expect(page.locator('#ecclesiastical-factions')).toBeFocused();
  });

/* The ids of every FBDATA table, collected as content-id-ratchet.spec.js does. */
function collectDataIds() {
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
}

test('a second mod changes the pope’s groups for a few years, and bad numbers are refused untouched',
  async function ({ page }, info) {
    await useReviewStartRules(page);
    await openGameWithMods(page, info, [fixtureText('brief')]);
    const checks = await page.evaluate(function (text) {
      const before = JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]);
      function faults(change) {
        const mod = JSON.parse(text);
        // The mod is already applied, so a candidate adds a row of its own and removes nothing.
        mod.governmentPowers.brief_factions_again = mod.governmentPowers.brief_factions_example;
        delete mod.governmentPowers.brief_factions_example;
        change(mod.governmentPowers.brief_factions_again.numbers);
        return FB.mods.validate(mod).length > 0;
      }
      const refused = [
        function (n) { n.calm = 101; },
        function (n) { n.revoltSeasons = 0; },
        function (n) { n.chapterAsks = ['tax']; },
        function (n) { n.townAsks = ['dues', 'dues']; },
        function (n) { delete n.dealMood; },
        function (n) { n.tithe = 10; },
        function (n) { n.askChance = '3'; },
        function (n) { n.revoltBelow = 60; },
        function (n) { n.forceMight = 101; },
        function (n) { n.duesSeasons = 0; },
        function (n) { n.noblesAsks = ['office', 'dues', 'charter', 'say', 'office']; }
      ].map(faults);
      return { good:faults(function () {}), refused:refused,
        same:before === JSON.stringify([FBDATA.governmentPowers, FB.getRngState(), FB.getUidCounter()]) };
    }, fixtureText('brief'));
    expect(checks).toEqual({ good:false, refused:Array(11).fill(true), same:true });

    // A real world that uses the power validates, and a bad number in it is refused.
    const hill = await page.evaluate(function (text) {
      function faults(change) {
        const mod = JSON.parse(text);
        change(mod.governmentPowers);
        return FB.mods.validate(mod).length > 0;
      }
      return [faults(function () {}),
        faults(function (rows) { rows.hill_rite_factions.numbers.townAsks = ['bribe']; }),
        faults(function (rows) { delete rows.hill_rite_factions.numbers.forceMood; }),
        faults(function (rows) { rows.hill_rite_factions.numbers.exileSeasons = 41; }),
        faults(function (rows) { rows.hill_rite_factions.numbers.gatesBelow = 5; }),
        faults(function (rows) { rows.hill_rite_factions.numbers.allyRegard = -101; })];
    }, fixtureText('hill'));
    expect(hill).toEqual([false, true, true, true, true, true]);

    // The engine file quotes no content id that lacks a review.
    const tables = await page.evaluate(collectDataIds);
    const allowlist = require('../fixtures/engine-ids/content-id-allowlist.json');
    const ignored = allowlist.ignoredTables.map(function (row) { return row.table; });
    const ids = new Set();
    Object.keys(tables).forEach(function (name) {
      if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
      tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) ids.add(id); });
    });
    const quoted = [];
    quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_church_factions.js'; }))
      .forEach(function (count, key) {
        const id = key.split('\n')[1];
        if (ids.has(id)) quoted.push(id);
      });
    expect(quoted).toEqual([]);

    await startHistoricalGame(page, info, Object.assign({ prepared:true }, ROME));
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, F = FB.churchFactions, rid = 'papacy_1204', out = {};
      s.realms[rid].treasury.gold = 1000;
      const n = FB.governmentPowers.get(s, rid, 'church_factions').numbers;
      out.numbers = [n.chapterAsks.length, n.duesCut, n.revoltSeasons, n.calm];
      TROUBLE.next();
      const asked = TROUBLE.groups(rid);
      out.asked = [asked.chapter.ask, asked.town.ask, asked.nobles.ask];
      TROUBLE.next();
      const rec = s.churchFactions[rid];
      // The pope grants lower dues and bargains over the say, which costs nothing here and gives no right.
      out.answered = [TROUBLE.groups(rid).town.ask, TROUBLE.groups(rid).nobles.ask, rec.dues.cut, (rec.dues.until - s.turn) / 90, rec.say === undefined, TROUBLE.moods(rid)];
      // After the mod's years the bundled numbers apply again.
      s.date.year = 1250;
      const later = FB.governmentPowers.get(s, rid, 'church_factions').numbers;
      out.later = [later.revoltSeasons, later.calm, F.view(s, rid).groups.length];
      return out;
    });
    expect(r.numbers).toEqual([0, 10, 1, 70]);
    expect(r.asked).toEqual([null, 'dues', 'say']);
    expect(r.answered).toEqual([null, null, 10, 4, true, [70, 85, 72]]);
    expect(r.later).toEqual([2, 70, 3]);
  });
