'use strict';

/* Seeded drift canary. Many specs pin values the seeded worlds produce: state
   hashes, uids, rolled skills, begun start codes. A change to world creation or
   to a bookmark's court data can move those values for starts it never meant to
   touch, and nothing noticed until a full run. This spec begins each pinned
   start once, fingerprints it in sections (player, household, each realm's ruler
   and court, start code leaders, settlements, other population, uid ranges, the
   shared random stream) and compares the sections with
   fixtures/seed-drift/sections.json. A moved section fails with the specs that
   pin values in it, from fixtures/seed-drift/specs.json. README.md in that
   directory says how to re-record. The spec reads the game only through the
   page; it never runs game scripts as Node modules. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { dependsOnFixtureGuard } = require('../support/runtime-dependencies');
const { openGame, openTitle } = require('../support/game/navigation');
const { useReviewStartRules } = require('../support/game/released-starts');
const recorded = require('../fixtures/seed-drift/sections.json');
const specMap = require('../fixtures/seed-drift/specs.json');

dependsOnFixtureGuard(__filename);

const SHOWN_REALMS = 6;
const groups = [];
recorded.journeys.forEach(function (journey) {
  if (groups.indexOf(journey.group) < 0) groups.push(journey.group);
});

// Runs in the page. Plain facts only; no game state is changed except the pause.
function capture(input) {
  const s = FB.state, p = s.player, chars = s.chars;
  FB.game.setPaused(true);
  function fnv(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return ('00000000' + (hash >>> 0).toString(16)).slice(-8);
  }
  function canon(value) {
    if (value === undefined || value === null) return 'null';
    if (typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(canon).join(',') + ']';
    return '{' + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ':' + canon(value[key]);
    }).join(',') + '}';
  }
  function person(c) {
    if (!c) return null;
    return { id:c.id, name:c.name, byname:c.byname, sex:c.sex, born:c.born, culture:c.culture,
      religion:c.religion, dyn:c.dyn, role:c.role, station:c.station, traits:c.traits,
      skills:c.skills, fatherId:c.fatherId, motherId:c.motherId, spouseId:c.spouseId,
      childrenIds:c.childrenIds };
  }
  function range(ids) {
    const numbers = [];
    ids.forEach(function (id) {
      const match = /^c(\d+)$/.exec(id);
      if (match) numbers.push(Number(match[1]));
    });
    if (!numbers.length) return '-';
    return 'c' + Math.min.apply(null, numbers) + '-c' + Math.max.apply(null, numbers);
  }
  const all = Object.keys(chars).sort();
  const claimed = {};
  const me = chars[p.charId] || null;
  if (me) claimed[me.id] = 'player';

  const house = {};
  function addKin(id) {
    if (typeof id === 'string' && chars[id] && !claimed[id]) house[id] = true;
  }
  if (me) {
    addKin(me.fatherId); addKin(me.motherId); addKin(me.spouseId);
    (me.childrenIds || []).forEach(addKin);
    all.forEach(function (id) {
      const c = chars[id];
      if (c && id !== me.id && (me.fatherId && c.fatherId === me.fatherId ||
          me.motherId && c.motherId === me.motherId)) addKin(id);
    });
  }
  (p.inheritedHouseholdIds || []).forEach(addKin);
  (p.retainers || []).forEach(function (r) {
    addKin(typeof r === 'string' ? r : r && (r.id || r.charId));
  });
  const houseIds = Object.keys(house).sort();
  houseIds.forEach(function (id) { claimed[id] = 'household'; });

  const realms = {}, courtIds = [];
  Object.keys(s.realms || {}).sort().forEach(function (rid) {
    const r = s.realms[rid];
    if (!r) return;
    const ids = [];
    if (r.ruler && typeof r.ruler.charId === 'string') ids.push(r.ruler.charId);
    if (r.succession && r.succession.members) {
      Object.keys(r.succession.members).forEach(function (mid) {
        const m = r.succession.members[mid];
        if (m && typeof m.charId === 'string') ids.push(m.charId);
      });
    }
    ids.sort();
    ids.forEach(function (id) {
      if (chars[id] && !claimed[id]) { claimed[id] = 'court'; courtIds.push(id); }
    });
    realms[rid] = fnv(canon({ ruler:r.ruler, dynasty:r.dynasty, rank:r.rank, liege:r.liege,
      succession:r.succession, people:ids.filter(function (id) { return chars[id]; })
        .map(function (id) { return person(chars[id]); }) }));
  });
  // Watched realms keep their own fingerprint so a failure names them; every
  // other realm joins one combined fingerprint (realms.rest).
  const rest = {}, watched = {};
  Object.keys(realms).forEach(function (rid) {
    if (input.watch.indexOf(rid) >= 0) watched[rid] = realms[rid];
    else rest[rid] = realms[rid];
  });
  watched.rest = fnv(canon(rest)) + ' n=' + Object.keys(rest).length;
  const popIds = all.filter(function (id) { return !claimed[id]; });
  const counties = s.population && s.population.counties ? Object.keys(s.population.counties).length : 0;

  const sections = {
    player:fnv(canon({ person:person(me), tier:p.tier, profession:p.profession,
      provinceId:p.provinceId, homeSettlement:p.homeSettlement, gold:p.gold,
      prestige:p.prestige, piety:p.piety })),
    household:fnv(canon(houseIds.map(function (id) { return person(chars[id]); }))) + ' n=' + houseIds.length,
    realms:watched,
    settlements:fnv(canon({ home:[p.provinceId, p.homeSettlement], population:s.population,
      owner:s.owner, holder:s.holder, buildings:s.buildings, localFolk:s.localFolk })) +
      ' counties=' + counties,
    population:fnv(canon(popIds.map(function (id) {
      const c = chars[id];
      return [id, c.name, c.sex, c.born, c.culture, c.religion];
    }))) + ' n=' + popIds.length,
    uids:'next=' + FB.getUidCounter() + ' player=' + range(me ? [me.id] : []) +
      ' household=' + range(houseIds) + ' court=' + range(courtIds) + ' population=' + range(popIds),
    rng:String(FB.getRngState() >>> 0)
  };
  if (input.leader) sections.leaders = s.seed;
  return { turn:s.turn, bookmark:s.start && s.start.id, seed:s.seed, sections:sections };
}

async function begin(page, journey) {
  await page.evaluate(function (input) {
    FB.startProgression.noteTier(3);
    const row = FBDATA.bookmarks[input.bookmark];
    if (!row) throw new Error('Missing prepared bookmark ' + input.bookmark);
    row.hidden = false;
    const current = FB.bookmark(input.bookmark);
    if (current) current.hidden = false;
  }, journey);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seedInput = page.locator('#ng-seed');
  await seedInput.fill(journey.code);
  await expect(seedInput).toHaveValue(journey.code);
  await seedInput.press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible({ timeout:20 * 1000 });
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await expect(page.getByRole('button', { name:'Begin', exact:true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
}

function flatten(sections) {
  const out = {};
  Object.keys(sections || {}).forEach(function (key) {
    if (key === 'realms') {
      Object.keys(sections.realms).forEach(function (rid) { out['realms.' + rid] = sections.realms[rid]; });
    } else out[key] = sections[key];
  });
  return out;
}

function kindOf(key) { return key.indexOf('realms.') === 0 ? 'realms' : key; }

function movedKeys(before, after) {
  const a = flatten(before), b = flatten(after), keys = {};
  Object.keys(a).concat(Object.keys(b)).forEach(function (key) { keys[key] = true; });
  return Object.keys(keys).sort().filter(function (key) { return a[key] !== b[key]; });
}

function specsFor(bookmark, keys) {
  const names = {};
  keys.forEach(function (key) {
    const entry = specMap.sections[kindOf(key)];
    ((entry && entry.specs[bookmark]) || []).forEach(function (name) { names[name] = true; });
  });
  return Object.keys(names).sort();
}

function describeKeys(keys) {
  const plain = keys.filter(function (key) { return key.indexOf('realms.') !== 0; });
  const realms = keys.filter(function (key) { return key.indexOf('realms.') === 0; })
    .map(function (key) { return key.slice(7); });
  const parts = plain.slice();
  if (realms.length) {
    parts.push('realms (' + realms.length + ': ' + realms.slice(0, SHOWN_REALMS).join(', ') +
      (realms.length > SHOWN_REALMS ? ', ...' : '') + ')');
  }
  return parts.join(', ');
}

for (const group of groups) {
  test('seeded start group ' + group + ' keeps its section fingerprints', async function ({ page }, info) {
    await useReviewStartRules(page);
    await openGame(page, info);
    const problems = [];
    for (const journey of recorded.journeys.filter(function (row) { return row.group === group; })) {
      const began = Date.now();
      let live = null, failure = null;
      try {
        await begin(page, journey);
        live = await page.evaluate(capture, { leader:!!journey.leader, watch:recorded.watch[journey.bookmark] || [] });
        if (live.turn !== 0) failure = 'the start was captured on day ' + live.turn + ', not at creation';
        else if (live.bookmark !== journey.bookmark) failure = 'the start began bookmark ' + live.bookmark;
      } catch (error) {
        failure = String(error && error.message || error).split('\n')[0].slice(0, 300);
      }
      try {
        await page.evaluate(function () { FB.ui.closeModal(); FB.game.toTitle(); });
      } catch (error) { /* the next journey reports a page that did not recover */ }
      console.log('SEED_DRIFT_TIME ' + journey.id + ' ' + (Date.now() - began) + 'ms');
      if (failure) {
        problems.push(journey.id + ' (' + journey.code + '): ' + failure);
        continue;
      }
      if (!journey.sections) {
        console.log('SEED_DRIFT_LIVE ' + JSON.stringify({ id:journey.id, sections:live.sections }));
        problems.push(journey.id + ': no recorded sections. Copy its SEED_DRIFT_LIVE line into ' +
          'tests/e2e/fixtures/seed-drift/sections.json (see README.md there).');
        continue;
      }
      const moved = movedKeys(journey.sections, live.sections);
      if (!moved.length) continue;
      console.log('SEED_DRIFT_LIVE ' + JSON.stringify({ id:journey.id, sections:live.sections }));
      const specs = specsFor(journey.bookmark, moved);
      problems.push('Start ' + journey.bookmark + ' ' + journey.id + ' (' + journey.code + ') moved: ' +
        describeKeys(moved) + '. ' + (specs.length
          ? 'Re-record the values these specs pin: ' + specs.join(', ') + '.'
          : 'No existing spec pins these sections; re-record the canary fixture only.'));
    }
    expect(problems.length, 'Seeded values moved. If the change is intended, re-record the canary ' +
      'fixture and the listed specs (tests/e2e/fixtures/seed-drift/README.md). Otherwise scope the ' +
      'change so it consumes nothing from the shared stream.\n' + problems.join('\n')).toBe(0);
  });
}

/* Runs in the page. Stores an ordinary JSON mod that replaces the 867 world
   with a copy whose current revision declares a ruler and a court for one
   realm. Only that realm's own section may answer to it. The baseline stays as
   shipped, since some starts have an identity per revision; the retained
   review revisions are left out to keep the stored text small. */
function storeDeclaredCourt(input) {
  const world = JSON.parse(JSON.stringify(FBDATA.bookmarks[input.bookmark]));
  const current = world.revisions[world.revision];
  world.revisions = { baseline:world.revisions.baseline };
  world.revisions[world.revision] = current;
  const realm = current.realms.find(function (row) { return row.id === input.realm; });
  if (!realm || realm.royalCourt) throw new Error('The case needs a realm with a generated court.');
  const seat = FB.bookmark(input.bookmark).provinces.find(function (row) { return row.id === realm.capital; });
  const kin = { culture:seat.culture, religion:realm.religion || seat.religion };
  realm.ruler = { name:'Testking', sex:'m', culture:kin.culture, born:828, mar:7, trait:'brave' };
  realm.royalCourt = { dynasty:'Testline', founderId:'father', rulerFatherId:'father', members:[
    Object.assign({ id:'father', name:'Testfather', sex:'m', born:800, alive:false, died:854 }, kin),
    Object.assign({ id:'brother', name:'Testbrother', sex:'m', born:835, fatherId:'father' }, kin),
    Object.assign({ id:'eldest', name:'Testheir', sex:'m', born:852, fatherId:'ruler' }, kin),
    Object.assign({ id:'younger', generated:true, sex:'f', born:856, fatherId:'ruler' }, kin)
  ] };
  const mod = { name:'Declared court isolation', bookmarks:{} };
  mod.bookmarks[input.bookmark] = world;
  const text = JSON.stringify(mod), faults = FB.mods.validate(JSON.parse(text));
  if (faults.length) throw new Error(faults.join('\n'));
  localStorage.setItem('fb_mods', JSON.stringify([text]));
}

/* Both cases compare with the journey's recorded sections, which its own start
   group proves for the shipped world, so neither begins that world again. */
const COURT_JOURNEY = recorded.journeys.find(function (row) { return row.id === '867-cadence'; });
const COURT_REALM = 'denmark';

async function courtSections(page) {
  const watch = recorded.watch[COURT_JOURNEY.bookmark];
  expect(watch).toContain(COURT_REALM);
  await begin(page, COURT_JOURNEY);
  const live = await page.evaluate(capture, { leader:false, watch:watch });
  expect(live.turn).toBe(0);
  return { sections:live.sections, declared:await page.evaluate(function (rid) {
    return !!FB.state.realms[rid].succession.authoredCourt;
  }, COURT_REALM) };
}

test('adding one declared court moves only that realm', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(storeDeclaredCourt, { bookmark:COURT_JOURNEY.bookmark, realm:COURT_REALM });
  await openGame(page, info);
  const added = await courtSections(page);
  expect(added.declared).toBe(true);
  expect(movedKeys(COURT_JOURNEY.sections, added.sections)).toEqual(['realms.' + COURT_REALM]);
});

test('removing a declared court restores every section', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await page.evaluate(storeDeclaredCourt, { bookmark:COURT_JOURNEY.bookmark, realm:COURT_REALM });
  // The stored mod is all that outlasts a page, and the case above proves its
  // effect on the world, so this visit stops at the title.
  await openTitle(page, info);
  expect(await page.evaluate(function () { return FB.mods.count(); })).toBe(1);
  await page.evaluate(function () { localStorage.removeItem('fb_mods'); });
  await openGame(page, info);
  const removed = await courtSections(page);
  expect(removed.declared).toBe(false);
  expect(movedKeys(COURT_JOURNEY.sections, removed.sections)).toEqual([]);
});

test('the section map names real specs and covers every recorded start', async function () {
  const problems = [];
  const sectionNames = Object.keys(specMap.sections);
  const starts = {};
  recorded.journeys.forEach(function (journey) {
    starts[journey.bookmark] = true;
    if (journey.sections) {
      Object.keys(journey.sections).forEach(function (name) {
        if (sectionNames.indexOf(name) < 0) problems.push(journey.id + ' records section ' + name + ' that specs.json lacks');
      });
    }
  });
  sectionNames.forEach(function (name) {
    Object.keys(starts).forEach(function (start) {
      const list = specMap.sections[name].specs[start];
      if (!Array.isArray(list)) problems.push(name + ' has no spec list for start ' + start);
      else list.forEach(function (spec) {
        if (!fs.existsSync(path.join(__dirname, spec + '.spec.js'))) problems.push(name + ' ' + start + ' names missing spec ' + spec);
      });
    });
  });
  const covered = ['451', '476', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
  covered.forEach(function (start) {
    if (!starts[start]) problems.push('no journey begins start ' + start);
  });
  expect(problems).toEqual([]);
});
