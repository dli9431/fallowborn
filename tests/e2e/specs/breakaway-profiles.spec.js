'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/breakaway_profiles.js',
  'data/events_noble.js',
  'data/technology.js',
  'js/justice.js',
  'js/mods.js',
  'js/world.js',
  'js/wars.js',
  'js/authority.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { unlockStartTier } = require('../support/game/start');

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

/* FB.vassalRises as it was before breakaway profiles. Everything the profiles
   added to js/justice.js sits inside one labelled region. */
const EARLIER_RISES = [
  '  /* A vassal realm renounces its lords and fights the sovereign for its',
  '     independence. The caller gives the reason and records the offense. */',
  '  FB.vassalRises = function (s, rid, rebelId) {',
  '    var r = s.realms[rid], territory = FB.realmTerritory(s, rid).slice();',
  '    var top = FB.topRealm(s, rid), formerLiege = r.liege;',
  '    if (FB.ordinaryWarBetween(s, rid, top)) return false;',
  '    r.liege = null;',
  '    territory.forEach(function (pid) { s.owner[pid] = rid; });',
  '    FB.invalidateRealmCache();',
  '    if (FB.mergeRealmTech) FB.mergeRealmTech(s, rid, top);',
  "    if (top === 'player') {",
  "      FB.registerOrdinaryWar(s, 'player', { enemy:rid, target:null, wins:0, losses:0,",
  "        seasons:0, defending:true, casus:{ type:'independence', rebel:rid,",
  '          formerLiege:formerLiege, rebelCharId:rebelId } });',
  '      FB.warFooting(s);',
  '      FB.announcePlayerDefense(s);',
  '    } else if (s.realms[top]) {',
  '      FB.registerOrdinaryWar(s, top, { enemy:rid, years:0, captures:0,',
  "        casus:{ type:'independence', rebel:rid, formerLiege:formerLiege, rebelCharId:rebelId } });",
  '    }',
  '    return true;',
  '  };',
  ''
].join('\n');

function earlierJustice() {
  const text = source('js/justice.js');
  const begin = '  /* ===== Revolts and descent: breakaway profiles =====';
  const end = '  /* ===== end breakaway profiles ===== */\n';
  expect(text.split(begin).length, 'one breakaway region').toBe(2);
  expect(text.split(end).length, 'one breakaway region end').toBe(2);
  return text.slice(0, text.indexOf(begin)) + EARLIER_RISES + text.slice(text.indexOf(end) + end.length);
}

async function serveEarlierSources(page) {
  function script(body) {
    return function (route) { return route.fulfill({ contentType:'application/javascript', body:body }); };
  }
  await page.route('**/js/justice.js', script(earlierJustice()));
  await page.route('**/data/breakaway_profiles.js', script(''));
}

async function startSeeded(page, code) {
  await unlockStartTier(page, 3);
  const fullStartButton = page.locator('#btn-choose-beginning');
  if (await fullStartButton.isVisible()) await fullStartButton.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seedInput = page.locator('#ng-seed');
  await seedInput.fill(code);
  await expect(seedInput).toHaveValue(code);
  await seedInput.press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await expect(page.getByRole('button', { name:'Begin', exact:true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await expect.poll(function () {
    return page.evaluate(function (wanted) {
      return !!(FB.state && FB.state.seed === wanted && FB.state.player && FB.state.chars[FB.state.player.charId]);
    }, code);
  }).toBe(true);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    if (FB.ui && FB.ui.coachmarkReset) FB.ui.coachmarkReset();
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
  });
}

/* AI realms sworn directly to an AI sovereign that is at peace with them, in
   id order. Runs in the page. */
function swornRealms() {
  const s = FB.state;
  FB.ensureWars(s);
  return Object.keys(s.realms).sort().filter(function (id) {
    const r = s.realms[id];
    if (id === 'player' || !r.alive || !r.liege || r.liege === 'player') return false;
    const top = FB.topRealm(s, id);
    return top === r.liege && top !== 'player' && !FB.isRealmAtWar(s, top) && !FB.isRealmAtWar(s, id) &&
      !FB.truceExpiry(s, id, top) && FB.realmTerritory(s, id).length > 0 &&
      !(FB.intrigueRealmRulerCaptive && FB.intrigueRealmRulerCaptive(s, id));
  });
}

async function installPageHelpers(page) {
  await page.evaluate(function (text) {
    window.__breakawaySworn = new Function('return (' + text + ');')();
  }, swornRealms.toString());
}

/* Two yearly passes with many breakaways, then one direct rising. */
function playBreakaways() {
  const s = FB.state;
  FBDATA.balance.breakawayChance = 0.5;
  function sworn() {
    return Object.keys(s.realms).filter(function (id) { return s.realms[id].alive && s.realms[id].liege; });
  }
  const before = sworn();
  FB.worldTick(s);
  FB.worldTick(s);
  const left = before.filter(function (id) { return s.realms[id].alive && !s.realms[id].liege; }).length;
  const breakawayWars = Object.keys(s.wars || {}).filter(function (id) {
    const cause = s.wars[id].casus;
    return !!cause && cause.label === 'Breakaway war';
  }).length;
  const rid = window.__breakawaySworn()[0];
  const rose = !!rid && FB.vassalRises(s, rid, null);
  return { state:JSON.stringify(FB.state), rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(),
    left:left, breakawayWars:breakawayWars, rose:rose, rid:rid,
    profiles:!!(FBDATA.breakawayProfiles && FBDATA.breakawayProfiles['default']),
    code:typeof FB.breakawayYear === 'function' };
}

async function seededBreakaways(page, testInfo, code, earlier) {
  if (earlier) await serveEarlierSources(page);
  await openGame(page, testInfo);
  await startSeeded(page, code);
  await installPageHelpers(page);
  const run = await page.evaluate(playBreakaways);
  run.sha256 = crypto.createHash('sha256').update(run.state).digest('hex');
  delete run.state;
  await testInfo.attach((earlier ? 'earlier' : 'current') + '-breakaways', {
    body:JSON.stringify(run, null, 2), contentType:'application/json'
  });
  expect(run.left, 'sworn realms left in the yearly passes').toBeGreaterThan(0);
  expect(run.breakawayWars, 'the yearly pass declared breakaway wars').toBeGreaterThan(0);
  expect(run.rose, 'the direct rising started').toBe(true);
  expect({ profiles:run.profiles, code:run.code }).toEqual({ profiles:!earlier, code:!earlier });
  delete run.profiles;
  delete run.code;
  return run;
}

const SEEDS = { '867':'BREAKAWAY-867-farmer-london-f-Ada', '1066':'BREAKAWAY-1066-farmer-london-f-Ada' };
const earlierRuns = {};
Object.keys(SEEDS).forEach(function (bookmark) {
  test.describe.serial(bookmark + ' seeded yearly breakaway', function () {
    test(bookmark + ' breakaways under the earlier sources', async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
      earlierRuns[bookmark] = await seededBreakaways(page, testInfo, SEEDS[bookmark], true);
    });
    test(bookmark + ' breakaways under the default profile have the identical state hash',
      async function ({ page }, testInfo) {
        test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
        expect(earlierRuns[bookmark], 'the earlier run came first').toBeTruthy();
        const current = await seededBreakaways(page, testInfo, SEEDS[bookmark], false);
        expect(current).toEqual(earlierRuns[bookmark]);
        const table = await page.evaluate(function () {
          const s = FB.state, sworn = window.__breakawaySworn();
          return {
            faults:FB.breakawayProfileFaults(FBDATA.breakawayProfiles, FBDATA),
            review:FBDATA.techImpactReviews.features.breakaway_profiles.mode,
            sworn:sworn.length,
            other:sworn.filter(function (id) {
              const row = FB.breakawayProfileFor(s, id);
              return row.rowId !== 'default' || !row.plain ||
                FB.vassalBreakawayChance(s, id) !== FB.breakawayChanceFor(s, id);
            })
          };
        });
        expect(table.faults).toEqual([]);
        expect(table.review).toBe('none');
        expect(table.sworn).toBeGreaterThan(0);
        expect(table.other).toEqual([]);
      });
  });
});

test('a JSON mod imports a profile and a subject secedes for a saved tribute',
  async function ({ page }, testInfo) {
    const mod = { name:'Tributary subjects', breakawayProfiles:{ 'default':{
      mode:'tributary_secession', revoltEvent:'vassal_revolt', events:['subject_renounces'],
      conditions:{ capitalDistance:{ min:1, chanceMultiplier:2 } },
      tribute:{ perCounty:3, years:5 } } } };
    await openGameWithMods(page, testInfo, [JSON.stringify(mod)]);
    const admission = await page.evaluate(function () {
      function snapshot() {
        return JSON.stringify([FBDATA, FB.getRngState(), FB.getUidCounter()]);
      }
      function refused(rows) {
        return FB.mods.validate({ name:'Bad profile', breakawayProfiles:rows }).join(' ');
      }
      const before = snapshot();
      const out = {
        accepted:FB.mods.validate({ name:'Claimants', breakawayProfiles:{ 'default':{
          mode:'usurpation', overrides:[{ eras:[Object.keys(FBDATA.eras)[0]], mode:'fission',
            fission:{ share:0.4 } }] } } }),
        mode:refused({ 'default':{ mode:'vanish' } }),
        form:refused({ no_such_form:{ mode:'fission' } }),
        event:refused({ 'default':{ events:['no_such_event'] } }),
        condition:refused({ 'default':{ conditions:{ capitalDistance:{ min:0 } } } }),
        override:refused({ 'default':{ overrides:[{ mode:'fission' }] } }),
        field:refused({ 'default':{ chance:2 } })
      };
      out.pure = before === snapshot();
      out.row = FBDATA.breakawayProfiles['default'];
      return out;
    });
    expect(admission.accepted).toEqual([]);
    expect(admission.mode).toContain('breakawayProfiles.default.mode');
    expect(admission.form).toContain('breakawayProfiles.no_such_form');
    expect(admission.event).toContain('breakawayProfiles.default.events');
    expect(admission.condition).toContain('capitalDistance.min');
    expect(admission.override).toContain('overrides.0');
    expect(admission.field).toContain('breakawayProfiles.default.chance');
    expect(admission.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(admission.row).toEqual(mod.breakawayProfiles['default']);

    await startSeeded(page, 'BREAKAWAY-867-farmer-london-f-Ada');
    await installPageHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, sworn = window.__breakawaySworn();
      const rid = sworn[0], other = sworn[1], top = FB.topRealm(s, rid);
      const counties = FB.realmTerritory(s, rid).length;
      // The mod's distance condition doubles the ordinary chance.
      const chance = FB.breakawayChanceFor(s, rid), yearlyWar = FB.vassalBreakawayChance(s, rid);
      const row = FBDATA.breakawayProfiles['default'], conditions = row.conditions;
      delete row.conditions;
      FB.breakawayProfilesReset();
      const plainChance = FB.breakawayChanceFor(s, rid);
      row.conditions = conditions;
      FB.breakawayProfilesReset();

      if (s.realms[rid].treasury) s.realms[rid].treasury.gold = 100000;
      const rose = FB.vassalRises(s, rid, null);
      function obligations() {
        return FB.state.authority.contracts.filter(function (row) {
          return row.patronRealmId === rid && row.federateRealmId === top;
        });
      }
      const signed = obligations().map(function (row) {
        return { status:row.status, pay:row.payPerSeason, days:row.endTurn - s.turn };
      });
      const out = {
        counties:counties, chance:chance, plainChance:plainChance, yearlyWar:yearlyWar, rose:rose,
        liege:s.realms[rid].liege, owned:FB.realmTerritory(s, rid).every(function (pid) { return s.owner[pid] === rid; }),
        war:!!FB.ordinaryWarBetween(s, rid, top), truceDays:FB.truceExpiry(s, rid, top) - s.turn, signed:signed
      };

      s.turn += 90;
      FB.authoritySeason(s);
      out.paid = obligations().map(function (row) {
        return { status:row.status, current:row.paidThroughPeriod === Math.floor(s.turn / 90) };
      });

      // vassal_revolt behind a system this date lacks: the profile's event stands in.
      const revolt = FB.eventById('vassal_revolt'), systems = revolt.systems;
      revolt.systems = Object.keys(FBDATA.systems).filter(function (id) {
        return !FB.systemContentEnabled(s, { systems:[id] });
      }).slice(0, 1);
      out.gated = revolt.systems.length === 1 && !FB.systemContentEnabled(s, revolt);
      const queued = FB.queueEvent(s, 'vassal_revolt', { rid:other });
      out.queued = queued && { id:queued.id, rid:queued.ctx.rid === other };
      revolt.systems = systems;
      s.eventQueue = s.eventQueue.filter(function (item) { return item !== queued; });

      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.restored = { liege:FB.state.realms[rid].liege, obligations:obligations().length,
        mode:FB.breakawayProfileFor(FB.state, rid).mode };
      return out;
    });
    expect(result.plainChance).toBeGreaterThan(0);
    expect(result.chance).toBeCloseTo(Math.min(1, result.plainChance * 2), 12);
    expect(result.yearlyWar, 'the yearly war never takes a secession').toBe(0);
    expect(result.rose).toBe(true);
    expect(result.liege).toBeNull();
    expect(result.owned).toBe(true);
    expect(result.war).toBe(false);
    expect(result.truceDays).toBe(1800);
    expect(result.signed).toEqual([{ status:'active', pay:3 * result.counties, days:1800 }]);
    expect(result.paid).toEqual([{ status:'active', current:true }]);
    expect(result.gated).toBe(true);
    expect(result.queued).toEqual({ id:'subject_renounces', rid:true });
    expect(result.restored).toEqual({ liege:null, obligations:1, mode:'tributary_secession' });
  });

test('test profiles split a realm among kin and claim the sovereign title',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startSeeded(page, 'BREAKAWAY-867-farmer-london-f-Ada');
    await installPageHelpers(page);

    const chances = await page.evaluate(function () {
      const s = FB.state, rid = window.__breakawaySworn()[0];
      const form = FB.governments.forRealm(s, rid).id, culture = s.realms[rid].ruler.culture;
      function chance(row) {
        FBDATA.breakawayProfiles[form] = row;
        FB.breakawayProfilesReset();
        return FB.vassalBreakawayChance(s, rid);
      }
      const base = FB.vassalBreakawayChance(s, rid);
      const chief = FB.materializeRealmRuler(s, rid).culture || culture;
      const out = { base:base,
        scaled:chance({ chanceMultiplier:2 }),
        blocked:chance({ conditions:{ capitalDistance:{ min:1000, required:true } } }),
        override:chance({ chanceMultiplier:2, overrides:[{ cultures:[chief], chanceMultiplier:0 }] }) };
      delete FBDATA.breakawayProfiles[form];
      FB.breakawayProfilesReset();
      return out;
    });
    expect(chances.base).toBeGreaterThan(0);
    expect(chances.scaled).toBeCloseTo(Math.min(1, chances.base * 2), 12);
    expect(chances.blocked).toBe(0);
    expect(chances.override).toBe(0);

    const fission = await page.evaluate(function () {
      const s = FB.state, year = s.date.year;
      FBDATA.balance.breakawayChance = 0.5;
      const rid = window.__breakawaySworn().filter(function (id) {
        const family = FB.ensureRealmSuccession(s, id);
        const heir = family && family.members[family.order[0]];
        const person = heir && heir.charId && s.chars[heir.charId];
        return !!heir && heir.alive !== false && !heir.branchRef &&
          !(person && (person.dead || FB.isReigningRealmRuler(s, person))) &&
          FB.realmStrength(s, FB.topRealm(s, id)) >= 8;
      })[0];
      const r = s.realms[rid], top = FB.topRealm(s, rid), liege = r.liege;
      // A test realm: two more directly held counties and a grown kinsman.
      Object.keys(s.owner).sort().filter(function (pid) {
        return s.owner[pid] === top && (s.holder[pid] || top) === top && pid !== s.realms[top].capital &&
          pid !== s.player.provinceId;
      }).slice(0, 2).forEach(function (pid) { s.holder[pid] = rid; });
      FB.invalidateRealmCache();
      const family = FB.ensureRealmSuccession(s, rid);
      const kin = family.members[family.order[0]];
      kin.born = Math.min(kin.born, year - 30);
      const before = FB.realmTerritory(s, rid).slice().sort();
      const form = FB.governments.forRealm(s, rid).id;
      FBDATA.breakawayProfiles[form] = { mode:'fission', chanceMultiplier:100 };
      FB.breakawayProfilesReset();
      const left = FB.breakawayYear(s);
      const id = 'kin_' + rid + '_1', made = s.realms[id];
      const out = { left:left, made:!!made, before:before };
      if (made) {
        const chief = FB.realmRulerCharacterSnapshot(s, id);
        out.splinter = { liege:made.liege, alive:made.alive, ruler:!!chief && chief.id === kin.charId,
          form:FB.governments.forRealm(s, id).id === form,
          holds:s.holder[made.capital] === id && s.owner[made.capital] === id };
        out.after = FB.realmTerritory(s, rid).concat(FB.realmTerritory(s, id)).sort();
        out.parent = { liege:r.liege === liege, capital:FB.realmTerritory(s, rid).indexOf(r.capital) >= 0 };
      }
      delete FBDATA.breakawayProfiles[form];
      FB.breakawayProfilesReset();
      FB.save.serialize();
      return out;
    });
    expect(fission.left).toBeGreaterThan(0);
    expect(fission.made).toBe(true);
    expect(fission.splinter).toEqual({ liege:null, alive:true, ruler:true, form:true, holds:true });
    expect(fission.after, 'no county is gained or lost').toEqual(fission.before);
    expect(fission.parent).toEqual({ liege:true, capital:true });

    const usurped = await page.evaluate(function () {
      const s = FB.state;
      function claim(rid) {
        const form = FB.governments.forRealm(s, rid).id;
        FBDATA.breakawayProfiles[form] = { mode:'usurpation' };
        FB.breakawayProfilesReset();
        const rebel = FB.materializeRealmRuler(s, rid);
        const rose = FB.vassalRises(s, rid, rebel && rebel.id);
        delete FBDATA.breakawayProfiles[form];
        FB.breakawayProfilesReset();
        const war = Object.keys(s.wars).map(function (id) { return s.wars[id]; }).filter(function (w) {
          return w.status === 'active' && w.casus && w.casus.usurpation && w.casus.usurpation.claimant === rid;
        })[0];
        return { rose:rose, war:war };
      }
      function title(realm) {
        return realm.nameStyle ? realm.nameStyle.kind + ':' + realm.nameStyle.place : realm.name;
      }
      const sworn = window.__breakawaySworn();
      const winner = sworn[0], top = FB.topRealm(s, winner);
      const loser = sworn.filter(function (id) { return FB.topRealm(s, id) !== top; })[0];
      const otherTop = FB.topRealm(s, loser), otherLiege = s.realms[loser].liege;

      const first = claim(winner);
      const oldTitle = title(s.realms[top]);
      const subjects = FB.realmDirectVassals(s, top).slice();
      const out = { rose:first.rose, war:first.war && { attacker:first.war.attacker === winner,
        defender:first.war.defender === top, seat:s.owner[first.war.casus.target] === top } };
      FB.save.serialize();
      FB.settleOrdinaryWar(s, first.war.id, 'victory');
      out.won = { liege:s.realms[winner].liege, former:s.realms[top].liege === winner,
        subjects:subjects.every(function (id) { return !s.realms[id].alive || s.realms[id].liege === winner; }),
        land:Object.keys(s.owner).filter(function (pid) { return s.owner[pid] === top; }).length,
        title:title(s.realms[winner]) === oldTitle, changed:title(s.realms[top]) !== oldTitle };

      const second = claim(loser);
      const land = FB.realmTerritory(s, loser).slice();
      FB.settleOrdinaryWar(s, second.war.id, 'white_peace');
      out.failed = { rose:second.rose, liege:s.realms[loser].liege === otherLiege,
        land:land.every(function (pid) { return s.owner[pid] === otherTop; }),
        offence:s.justice.offenses.some(function (row) {
          return row.sourceId.indexOf('usurpation:' + loser + ':') === 0;
        }) };
      return out;
    });
    expect(usurped.rose).toBe(true);
    expect(usurped.war).toEqual({ attacker:true, defender:true, seat:true });
    expect(usurped.won).toEqual({ liege:null, former:true, subjects:true, land:0, title:true, changed:true });
    expect(usurped.failed).toEqual({ rose:true, liege:true, land:true, offence:true });

    const againstPlayer = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      const rid = window.__breakawaySworn()[0];
      // A test crown for the player, with one AI subject.
      s.owner[home] = 'player';
      s.holder[home] = 'player';
      s.player.provs = [home];
      FB.foundPlayerRealm(s);
      s.realms.player.liege = null;
      s.realms.player.capital = home;
      FB.changePlayerLiege(s, null, 'test');
      FB.realmTerritory(s, rid).slice().forEach(function (pid) { s.owner[pid] = 'player'; });
      s.realms[rid].liege = 'player';
      FB.invalidateRealmCache();
      FBDATA.breakawayProfiles['default'] = { mode:'usurpation' };
      FB.breakawayProfilesReset();
      const rose = FB.vassalRises(s, rid, null);
      const war = FB.ordinaryWarBetween(s, rid, 'player');
      const out = { rose:rose, war:war && { attacker:war.attacker === rid, defender:war.defender === 'player',
        claim:!!(war.casus && war.casus.usurpation) } };
      FB.settleOrdinaryWar(s, war.id, 'victory');
      out.liege = s.player.liege === rid;
      out.realm = s.realms.player.liege === rid;
      out.home = s.owner[home] === rid && s.holder[home] === 'player';
      return out;
    });
    expect(againstPlayer.rose).toBe(true);
    expect(againstPlayer.war).toEqual({ attacker:true, defender:true, claim:true });
    expect({ liege:againstPlayer.liege, realm:againstPlayer.realm, home:againstPlayer.home })
      .toEqual({ liege:true, realm:true, home:true });
  });
