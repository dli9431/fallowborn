'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/bookmark_church_rulers.js', 'data/bookmark_manifest.js', 'data/government_powers_church.js',
  'data/ecclesiastical_profiles.js', 'data/religious_activities.js', 'data/bookmark_1096_mainz.js', 'data/bookmark_1096_pilgrim.js',
  'data/bookmark_1204_terrain.js', 'data/bookmark_1241_core_starts.js', 'data/realm_names_starts.js',
  'js/bookmark_sources.js', 'js/institutions.js',
  'js/government_church_lands.js', 'js/government_ecclesiastical.js', 'js/ecclesiastical_validation.js',
  'js/ecclesiastical_strategies.js', 'js/local_office_appointments.js', 'js/story_household_refuge.js', 'js/authority.js',
  'js/treasury.js', 'js/model.js', 'js/world.js', 'js/mods.js', 'js/save.js', 'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { applyModViaScreen } = require('../support/game/mod-screen');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { beginBookmarkFromTitle, restoreBookmark, facts } = require('../support/game/bookmark-acceptance');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const REVISION = 'church_rulers_v1';
const MOD = path.resolve(__dirname, '../fixtures/church-rulers-mod.json');
/* Each date: the revision it builds on, then realm id, county, liege, ruler and
   the county whose lord protects the land. */
const DATES = {
  '1096':{ prior:'pilgrim_followings_v1', rulers:[
    ['liege_bishopric_1096', 'liege', 'hre_1096', 'Otbert', 'aachen'],
    ['utrecht_bishopric_1096', 'utrecht', 'hre_1096', 'Conrad of Swabia', 'amsterdam'],
    ['bamberg_bishopric_1096', 'bamberg', 'hre_1096', 'Rupert', 'erfurt'],
    ['bremen_archbishopric_1096', 'bremen', 'hre_1096', 'Liemar', 'groningen']] },
  '1204':{ prior:'inhabited_v2', rulers:[
    ['trier_archbishopric_1204', 'trier', 'hre_1204', 'John', 'luxembourg'],
    ['liege_bishopric_1204', 'liege', 'hre_1204', 'Hugh of Pierrepont', 'aachen'],
    ['utrecht_bishopric_1204', 'utrecht', 'hre_1204', 'Dirk van Are', 'amsterdam'],
    ['wurzburg_bishopric_1204', 'wurzburg', 'hre_1204', 'Heinrich', 'erfurt'],
    ['salzburg_archbishopric_1204', 'salzburg', 'hre_1204', 'Eberhard of Regensberg', 'klagenfurt'],
    ['durham_bishopric_1204', 'durham', 'england_1204', 'Philip of Poitou', 'bamburgh']] },
  '1241':{ prior:'core_starts_v2', rulers:[
    ['cologne_archbishopric_1241', 'cologne', 'hre_1241', 'Konrad of Hochstaden', 'koblenz'],
    ['mainz_archbishopric_1241', 'mainz', 'hre_1241', 'Siegfried of Eppstein', 'worms'],
    ['trier_archbishopric_1241', 'trier', 'hre_1241', 'Dietrich of Wied', 'luxembourg'],
    ['liege_bishopric_1241', 'liege', 'hre_1241', 'Robert of Thourotte', 'aachen'],
    ['utrecht_bishopric_1241', 'utrecht', 'hre_1241', 'Otto of Holland', 'amsterdam'],
    ['wurzburg_bishopric_1241', 'wurzburg', 'hre_1241', 'Hermann of Lobdeburg', 'erfurt'],
    ['salzburg_archbishopric_1241', 'salzburg', 'hre_1241', 'Eberhard of Regensberg', 'munich'],
    ['zurich_abbey_1241', 'zurich', 'hre_1241', 'Judenta of Hagenbuch', 'konstanz']] }
};
const ABBEY = 'zurich_abbey_1241';

/* One refused date can take others down with it, so a refusal names its fault. */
async function openDates(page, info) {
  await openGame(page, info);
  expect(await page.evaluate(function () {
    return FB.bookmarkCompositions.sourceReports().filter(function (row) { return row.bookmarkId && !row.published; }).map(function (row) {
      const starts = row.starts.filter(function (unit) { return unit.faults.length; }).map(function (unit) { return unit.id + ': ' + unit.faults[0]; });
      return row.bookmarkId + ': ' + row.worldFaults.concat(starts.slice(0, 3)).join(' | ').slice(0, 600);
    });
  })).toEqual([]);
}
async function activate(page, id, revision) {
  await page.evaluate(function (input) {
    if (input.revision) FBDATA.bookmarks[input.id].revision = input.revision;
    return new Promise(function (resolve, reject) {
      FB.activateBookmark(input.id, null, function (error) { if (error) reject(error); else resolve(); });
    });
  }, { id:id, revision:revision });
}

/* Page helpers: how a church ruler stands, and a ruler's death with the two
   seasons that seat and recognize the next one. No day passes in between. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const E = FB.ecclesiasticalGovernment;
    function season() {
      const s = FB.state;
      s.turn = (Math.floor(s.turn / 90) + 1) * 90;
      s.date = FB.dateAtTurn(s, s.turn);
      FB.localInstitutionsSeason(s);
    }
    window.CHURCH = {
      stands:function (rid) {
        const s = FB.state, realm = s.realms[rid], row = E.row(s, rid), c = E.incumbent(s, rid);
        const def = FB.localInstitutionDefinitions(s)[row.institutionId], chapter = s.localInstitutions[def.chapterId];
        const p = s.churchLands && s.churchLands[rid] && s.churchLands[rid].protector;
        return { form:FB.governments.forRealm(s, rid).id, counties:FB.realmHeldCounties(s, rid), liege:realm.liege,
          land:FB.realmHeldCounties(s, rid).every(function (pid) { return s.owner[pid] === FB.topRealm(s, rid); }),
          ruler:c && [c.name, c.sex, realm.ruler.officeHolderId === c.id, FB.realmIdForRulerCharacter(s, c.id) === rid],
          recognized:E.recognized(s, rid), title:FB.realmRankTitle(s, realm), office:FB.localInstitutionName(row.institutionId, s),
          chapter:!!chapter && FB.religiousOfficeHolderEligible(s, row.officeId, chapter.representativeId),
          protector:p ? p.lord : null, men:!!p && p.men > 0 && p.men <= 600,
          share:!!p && p.share >= 1 && p.share <= 30, quiet:p ? (p.quiet - s.turn) / 360 : null };
      },
      service:function (rid) {
        const s = FB.state;
        return { host:FB.aiBaseHost(s, FB.topRealm(s, rid)), dues:FB.treasurySnapshot(s).rows[rid].duesOut,
          levy:E.decision(s, rid, 'levy').allowed, revenue:E.decision(s, rid, 'revenue').allowed };
      },
      succeed:function (rid) {
        const s = FB.state, row = E.row(s, rid), old = E.incumbent(s, rid), holders = JSON.stringify([s.owner, s.holder]);
        const out = { seated:CHURCH.service(rid) };
        FB.killChar(s, old);
        out.vacant = [E.incumbent(s, rid), E.recognized(s, rid)];
        out.vacancy = CHURCH.service(rid);
        season();
        const candidates = FB.localOfficeCandidates(s, row.institutionId), people = FB.getUidCounter();
        E.tick(s, rid);
        const next = E.incumbent(s, rid);
        out.next = !!next && [next.id !== old.id, candidates.indexOf(next.id) >= 0, next.sex, E.recognized(s, rid), FB.getUidCounter() - people];
        season();
        E.tick(s, rid);
        out.recognized = E.recognized(s, rid) && E.incumbent(s, rid).id === next.id;
        out.land = holders === JSON.stringify([s.owner, s.holder]);
        out.valid = E.validate(s);
        return out;
      }
    };
  });
}

Object.keys(DATES).forEach(function (id) {
  const date = DATES[id];
  test('the church rulers of ' + id + ' hold their office and land, and the chapter’s next choice serves the same ruler',
    async function ({ page }, info) {
      await openDates(page, info);
      await beginBookmarkFromTitle(page, id);
      await addHelpers(page);
      const r = await page.evaluate(function (input) {
        const s = FB.state, now = FB.bookmark(input.id), before = FB.bookmark(input.id, input.prior);
        const ids = input.rulers.map(function (row) { return row[0]; }), counties = input.rulers.map(function (row) { return row[1]; });
        function others(world) { return JSON.stringify(world.provinces.filter(function (p) { return counties.indexOf(p.id) < 0; })); }
        // Only a date's fresh revision has the newer realm names (data/realm_names_starts.js).
        function nameless(realms) {
          return JSON.stringify(realms.map(function (realm) { const row = Object.assign({}, realm); delete row.name; return row; }));
        }
        const stamp = JSON.stringify([s, FBDATA.bookmarks[input.id]]), rng = FB.getRngState(), uid = FB.getUidCounter();
        const out = { revision:s.start.revision, faults:FB.validateBookmark(now), old:FB.validateBookmark(before),
          // Nothing else about the date changes but those names.
          rest:[others(now) === others(before), nameless(now.realms.slice(0, before.realms.length)) === nameless(before.realms),
            now.realms.slice(before.realms.length).map(function (realm) { return realm.id; })],
          lords:input.rulers.map(function (row) { return s.holder[row[4]]; }) };
        out.stands = ids.map(CHURCH.stands);
        out.pure = stamp === JSON.stringify([s, FBDATA.bookmarks[input.id]]) && rng === FB.getRngState() && uid === FB.getUidCounter();
        out.activities = [FBDATA.religiousActivities, FBDATA.religiousPatronage].every(function (table) {
          return Object.keys(table).every(function (key) {
            function offered(revision) { return (table[key].openings || []).some(function (o) { return o.id === input.id && o.revision === revision; }); }
            return offered(input.prior) === offered(s.start.revision);
          });
        });
        out.review = FBDATA.techImpactReviews.features.church_ruler_openings.mode;
        return out;
      }, { id:id, prior:date.prior, rulers:date.rulers });
      expect(r).toMatchObject({ revision:REVISION, faults:[], old:[], pure:true, activities:true, review:'none' });
      expect(r.rest).toEqual([true, true, date.rulers.map(function (row) { return row[0]; })]);
      expect(r.stands).toEqual(date.rulers.map(function (row, index) {
        const abbey = row[0] === ABBEY;
        return { form:'ecclesiastical_principality', counties:[row[1]], liege:row[2], land:true,
          ruler:[row[3], abbey ? 'f' : 'm', true, true], recognized:true, title:abbey ? 'Abbess' : 'Bishop',
          office:expect.stringMatching(abbey ? /^Abbey of / : /^See of /), chapter:true,
          protector:r.lords[index], men:true, share:true, quiet:5 };
      }));

      // The abbess at 1241, the king’s bishop at 1204, an emperor’s bishop at 1096.
      const last = date.rulers[date.rulers.length - 1];
      const next = await page.evaluate(function (rid) { return CHURCH.succeed(rid); }, last[0]);
      expect(next).toMatchObject({ vacant:[null, false], next:[true, true, last[0] === ABBEY ? 'f' : 'm', false, 0],
        recognized:true, land:true, valid:true, seated:{ levy:true, revenue:true }, vacancy:{ levy:true, revenue:true } });
      expect(next.vacancy.host).toBe(next.seated.host);
      expect(next.seated.dues).toBeGreaterThan(0);
      expect(next.vacancy.dues).toBeGreaterThan(0);
    });

  test('a ' + id + ' campaign saved before the church rulers loads with its own map', async function ({ page }, info) {
    await openDates(page, info);
    await page.evaluate(function (input) { FBDATA.bookmarks[input.id].revision = input.prior; }, { id:id, prior:date.prior });
    await beginBookmarkFromTitle(page, id);
    const before = await facts(page), saved = await page.evaluate(function () { return FB.save.serialize(); });
    // The current world is on screen when the older campaign is opened.
    await activate(page, id, REVISION);
    await restoreBookmark(page, saved);
    expect(await facts(page)).toEqual(before);
    expect(await page.evaluate(function (rulers) {
      const s = FB.state;
      return { revision:s.start.revision, lands:s.churchLands === undefined,
        absent:rulers.every(function (row) {
          return !s.realms[row[0]] && !(s.localInstitutions && s.localInstitutions[row[0]]) && !!s.holder[row[1]];
        }) };
    }, date.rulers)).toEqual({ revision:date.prior, lands:true, absent:true });
  });
});

test('the Mainz household still opens under its lay custodian, whose shelter can still be asked for', async function ({ page }, info) {
  await openDates(page, info);
  await beginBookmarkFromTitle(page, '1096', 'mainz_jewish_household_1096');
  expect(await page.evaluate(function () {
    const s = FB.state, me = s.player.charId;
    const q = FB.householdRefuges.review(s, 'mainz_refuge_1096', 'request', me, { partyId:'mainz_party_1096', personIds:[me] });
    return { revision:s.start.revision, home:s.player.provinceId, holder:s.holder.mainz, form:FB.governments.forRealm(s, s.holder.mainz).id,
      bishop:FB.religiousOfficeSnapshot(s, 'mainz_archbishop_1096').name, provider:q.facts.provider.allowed,
      tracks:['mainz_household_track_1096', 'mainz_party_1096', 'mainz_refuge_1096'].every(function (id) { return !!s.stories[id]; }) };
  })).toEqual({ revision:REVISION, home:'mainz', holder:'mainz_custody_1096', form:'territorial', bishop:'Ruthard', provider:true, tracks:true });
});

test('an emperor the player controls has the same bishops, abbess and protectors', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1241', scenario:'frederick_1241',
    code:'FREDERICK-1241-frederick_1241-ravenna-m-Frederick_II-standard-0-german.catholic' });
  await addHelpers(page);
  const r = await page.evaluate(function (ids) { return ids.map(CHURCH.stands); }, DATES['1241'].rulers.map(function (row) { return row[0]; }));
  r.forEach(function (row) { expect(row).toMatchObject({ liege:'player', recognized:true, chapter:true, men:true }); });
});

test('a mod’s prior opens recognized and protected, and a wrong opening is refused untouched', async function ({ page }, info) {
  await openDates(page, info);
  const checks = await page.evaluate(function (text) {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    function faults(change) {
      const mod = JSON.parse(text), realms = mod.bookmarks.hill_priory_world.realms;
      change(realms[2].churchOpening, mod, realms);
      return FB.mods.validate(mod).length > 0;
    }
    const refused = [
      function (o) { o.protector = 'hill_nowhere'; },
      function (o) { o.protector = 'hill_priory'; },
      function (o) { o.recognized = 'yes'; },
      function (o) { o.share = 10; },
      function (o, mod) { mod.ecclesiasticalProfiles.hill_priory_lordship.layRecognition = false; },
      function (o, mod, realms) { realms[1].churchOpening = { protector:'hill_crown' }; }
    ].map(faults);
    return { good:faults(function () {}), refused:refused,
      same:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  }, fs.readFileSync(MOD, 'utf8'));
  expect(checks).toEqual({ good:false, refused:Array(6).fill(true), same:true });

  await applyModViaScreen(page, MOD);
  await startPreparedParityGame(page, { bookmark:'hill_priory_world', code:'HILL-hill_priory_world-hill_farmer-hill_crown-m-Reader' });
  await addHelpers(page);
  const rid = 'hill_priory_realm';
  const r = await page.evaluate(function (rid) {
    const s = FB.state, out = { stands:CHURCH.stands(rid), off:!FB.systemEnabled(s, 'episcopal_sees', { province:'hill_priory' }) };
    const news = s.log.length;
    out.next = CHURCH.succeed(rid);
    // A ruler elsewhere who agrees with their own chapter makes no news here.
    out.quiet = s.log.slice(news).every(function (row) { return JSON.stringify(row).indexOf('news.institution.bargain') < 0; });
    out.lands = JSON.stringify(s.churchLands);
    out.save = FB.save.serialize();
    return out;
  }, rid);
  expect(r.stands).toMatchObject({ counties:['hill_priory'], liege:'hill_crown_realm', ruler:['Wido', 'm', true, true], recognized:true,
    title:'Abbot', office:'Abbey of Hill Priory', chapter:true, protector:'hill_ward_realm', men:true });
  expect(r).toMatchObject({ off:true, quiet:true, next:{ next:[true, true, 'm', false, 0], recognized:true, land:true, valid:true } });
  await restoreBookmark(page, r.save);
  expect(await page.evaluate(function () { return JSON.stringify(FB.state.churchLands); })).toBe(r.lands);
});

test('a watched world opens with the same church ruler', async function ({ page }, info) {
  await openGameWithMods(page, info, [fs.readFileSync(MOD, 'utf8')]);
  await activate(page, 'hill_priory_world');
  await page.evaluate(function () {
    FB.game.pending = { seed:'HILL-WATCHER' };
    if (FB.game.startObserve() === false) throw new Error('The watcher opening was rejected.');
  });
  await addHelpers(page);
  expect(await page.evaluate(function () { return CHURCH.stands('hill_priory_realm'); }))
    .toMatchObject({ recognized:true, chapter:true, protector:'hill_ward_realm', men:true });
});
