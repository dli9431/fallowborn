'use strict';
const {installRestoreFacts} = require('../support/game/restore-facts');
const { test, expect } = require('../support/fixture');
const { openGame,openTitle } = require('../support/game/navigation');
const { startParityGame } = require('../support/game/parity');
const { beginBookmark, restoreBookmark } = require('../support/game/bookmark-acceptance');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html','data/starts.js','data/starts_silesia_1241.js','data/story_silesia_1241.js',
  'data/bookmark_1241.js','data/bookmark_1241_scaffold_a.js','data/bookmark_1241_scaffold_b.js',
  'data/bookmark_1241_scaffold_c.js','data/bookmark_1241_scaffold_d.js','data/identities_1241.js',
  'data/story_instances.js','data/eras.js','data/political_institutions.js','data/cultures.js',
  'js/starts.js','js/world.js','js/model.js','js/main.js','js/stories.js',
  'js/story_ruler_agenda.js','js/story_opening_goals.js','js/government_support.js',
  'js/government_lineage.js','js/government_selection.js','js/treasury.js',
  'js/save.js','js/save_v4.js','js/ui_misc.js','js/ui_modals.js','js/wars.js',
  'js/mobile_columns.js','js/mobile_confederations.js','js/mobile_command.js','js/bookmark_setup.js',
  'js/bookmark_sources.js','js/bookmark_composition.js','data/bookmark_1241_operations.js'
]);

// Keep activation outside the synchronous restore guard, then resume the proof.
async function evaluateAcrossBookmark(page, compute, argument) {
  await installRestoreFacts(page);
  await page.evaluate(compute, argument);
  const checkpoint = await page.evaluate(function () { return window.__startRestoreSave; });
  await restoreBookmark(page, checkpoint);
  expect(await page.evaluate(function () {
    return [FB.getRngState() >>> 0, FB.getUidCounter()];
  })).toEqual(await page.evaluate(function () { return window.__startRestoreSequence; }));
  return page.evaluate(function () { return window.__afterStartRestore(); });
}

async function startHenry(page, info) {
  await startParityGame(page, info, {bookmark:'1241',scenario:'henry_pious_1241',declaredOpening:true});
}

test('Henry can save from a cold bookmark selection with existing mobile wars and restore compact provenance',async function ({page},info) {
  await openTitle(page,info);
  await page.locator('#btn-newgame').click();
  await page.locator('[data-bookmark="1241"]').click();
  await expect(page.locator('#newgame:not(.hidden)')).toBeVisible();
  expect(await page.evaluate(function () { return FB.game.contentReady; })).toBe(false);
  await page.locator('[data-scenario="henry_pious_1241"]').click();
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.locator('#btn-cg-start').click();
  await expect(page.locator('#game:not(.hidden)')).toBeVisible();
  await expect(page.getByText(/Save failed:/)).toHaveCount(0);
  const result = await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, rid = 'mongol_western_command_1241', mobile = FB.mobile.row(s,rid);
    const opening = mobile.openingCampaigns.entries.find(function (row) { return row.opponent.declaredRealmId === 'silesia_1241'; });
    const war = s.wars[opening.warId];
    FB.mobile.validate(s);
    const saved = JSON.parse(FB.save.serialize()), wireBefore = JSON.stringify(saved);
    const compact = !Object.prototype.hasOwnProperty.call(saved.state.chars[opening.opponent.characterId],'id');
    FB.mobile.validate(saved.state);
    const invalid = JSON.parse(wireBefore);
    invalid.state.wars[opening.warId].objectives[0].enemy = 'silesia_1241';
    let rejected = false;
    try { FB.mobile.validate(invalid.state); } catch (error) { rejected = true; }
    const before = JSON.stringify([mobile,s.wars,s.armies,s.authority.migrations]);
    FB.save.restore(saved);
    return {declared:opening.opponent.declaredRealmId,opponent:opening.opponent.characterId === s.player.charId,
      defender:war.defender,causeEnemy:war.casus.enemy,objectiveEnemy:war.objectives[0].enemy,
      compact:compact,rejected:rejected,wirePure:wireBefore === JSON.stringify(saved),
      retained:before === JSON.stringify([FB.mobile.row(FB.state,rid),FB.state.wars,FB.state.armies,FB.state.authority.migrations]),
      valid:FB.save.v4.validatePlatform(FB.state)};
  });
  expect(result).toEqual({declared:'silesia_1241',opponent:true,defender:'player',causeEnemy:'player',objectiveEnemy:'player',
    compact:true,rejected:true,wirePure:true,retained:true,valid:true});
});

test('Henry is offered only at the dated Wroclaw court and validates without changing definitions', async function ({page}, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const sc = FBDATA.startScenarios.find(function (row) { return row.id === 'henry_pious_1241'; });
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const b = FB.bookmark('1241'), r = b.realms.find(function (row) { return row.id === sc.rulerRealmId; });
    const faults = FB.validateBookmark(b);
    return {faults:faults, home:FB.startProvinceAllowed(sc,b,'wroclaw'),
      away:FB.startProvinceAllowed(sc,b,'krakow'),
      tracks:FB.startTracks(sc,'wroclaw'), ruler:r.ruler.name,
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
  });
  expect(result).toEqual({faults:[],home:true,away:false,
    tracks:['silesia_agenda_1241','opening_silesia_1241'],ruler:'Henry II the Pious',pure:true});
});

test('adoption preserves one Henry, Anna, all declared children and the existing public account', async function ({page}, info) {
  await openGame(page, info);
  await page.evaluate(function () {
    const adopt = FB.adoptStartingRealm;
    FB.adoptStartingRealm = function (s, sc, options) {
      const me = s.chars[s.player.charId], r = s.realms[sc.rulerRealmId];
      window.__henryBefore = {id:me.id,spouse:me.spouseId,children:me.childrenIds.slice(),gold:r.treasury.gold,
        owners:JSON.parse(JSON.stringify(s.owner)),holders:JSON.parse(JSON.stringify(s.holder))};
      FB.adoptStartingRealm = adopt;
      return adopt(s,sc,options);
    };
    FBDATA.bookmarks['1241'].hidden = false;
    FB.startProgression.noteTier(3);
  });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button',{name:'New Game',exact:true}).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill('SILESIA-1241-henry_pious_1241-wroclaw-m-Henry_II_the_Pious-standard');
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#cg-name')).toHaveValue('Henry II the Pious');
  await expect(page.locator('#cg-name')).toHaveAttribute('readonly','');
  await page.getByRole('button',{name:'Begin Your Story',exact:true}).click();
  await page.getByRole('button',{name:'Begin',exact:true}).click();
  const result = await evaluateAcrossBookmark(page, function () {
    FB.game.setPaused(true);
    const s = FB.state, me = s.chars[s.player.charId], before = window.__henryBefore;
    const spouse = s.chars[me.spouseId];
    const children = me.childrenIds.map(function (id) {
      const c = s.chars[id];
      return [c.name,c.born,c.fatherId === me.id,c.motherId === spouse.id];
    }).sort(function (a,b) { return a[1]-b[1]; });
    function mapped(old, current) { return Object.keys(old).every(function (pid) {
      return current[pid] === (old[pid] === 'silesia_1241' ? 'player' : old[pid]);
    }); }
    const profile = FB.stories.get('opening_silesia_1241'), rec = s.stories.opening_silesia_1241;
    const people = profile.people(s,rec).map(function (p) { return p.characterId; });
    const facts = {name:me.name,born:me.born,culture:me.culture,faith:me.religion,tier:s.player.tier,
      location:s.player.provinceId,settlement:s.player.homeSettlement,
      single:Object.values(s.chars).filter(function (c) {return !c.dead && c.name === me.name;}).length,
      samePerson:before.id === me.id,adopted:!s.realms.silesia_1241 && s.start.rulerRealmId === 'silesia_1241',
      sameFamily:me.spouseId === before.spouse && JSON.stringify(me.childrenIds) === JSON.stringify(before.children),
      spouse:[spouse.name,spouse.born,spouse.spouseId === me.id],children:children,
      oneAccount:s.player.gold === before.gold,owners:mapped(before.owners,s.owner),holders:mapped(before.holders,s.holder),
      holdings:[s.owner.wroclaw,s.owner.krakow],
      contacts:people.length === 1 && s.chars[people[0]].name === 'Wenceslas I' &&
        people[0] === FB.realmRulerCharacterSnapshot(s,'bohemia_1241').id};
    const saved = JSON.parse(FB.save.serialize());
    const snapshotProject = function (s) { const me = s.chars[s.player.charId]; return [s.player,s.realms.player,s.owner,s.holder,s.stories,me.spouseId,me.childrenIds]; };
    const snapshot = window.restoreFacts(s,snapshotProject);
    FBDATA.bookmarks['1241'].hidden = true;
    window.__startRestoreSave = JSON.stringify(saved);
    window.__startRestoreSequence = [FB.getRngState() >>> 0, FB.getUidCounter()];
    FB.activateBookmark('867');
    window.__afterStartRestore = function () {
      const restored = FB.state, actor = restored.chars[restored.player.charId];
      facts.retained = snapshot === window.restoreFacts(FB.state,snapshotProject);
      facts.valid = FB.save.v4.validatePlatform(restored);
      return facts;
    };
  });
  expect(result).toEqual({name:'Henry II the Pious',born:1200,culture:'slavic',faith:'catholic',tier:5,
    location:'wroclaw',settlement:0,single:1,samePerson:true,adopted:true,sameFamily:true,
    spouse:['Anna of Bohemia',1204,true],children:[
      ['Gertrude of Silesia',1219,true,true],['Constance of Silesia',1221,true,true],
      ['Boleslaw',1223,true,true],['Mieszko',1225,true,true],['Elisabeth',1228,true,true],
      ['Henry III',1229,true,true],['Conrad',1230,true,true],['Agnes of Silesia',1231,true,true],
      ['Wladyslaw',1236,true,true],['Hedwig of Silesia',1238,true,true]],
    oneAccount:true,owners:true,holders:true,holdings:['player','player'],contacts:true,retained:true,valid:true});
});

for (const closing of ['henry_continue_court','henry_finish_reviews']) {
test(closing + ' completes eight reviews with no invasion, reward, free preparations or scheduled death', async function ({page}, info) {
  await startHenry(page,info);
  const result = await page.evaluate(function (closing) {
    const s = FB.state, id = 'silesia_agenda_1241', t = s.stories[id], story = FB.stories.get(id);
    const snapshot = function () {return JSON.stringify([s.owner,s.holder,s.armies,s.wars,s.authority.contracts,
      s.player.gold,s.realms.player.treasury]);};
    const initial = snapshot(), before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    FB.stories.cards(s); FB.stories.choices(s,id); FB.stories.get('opening_silesia_1241').people(s,s.stories.opening_silesia_1241);
    const pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
    const results = story.declaration.stages.map(function (st) {
      s.date = {year:st.year,season:st.season,day:1}; s.turn++;
      const c = st.id === 'continuing_court' ? st.choices.find(function (row) {return row.id === closing;}) :
        st.choices.find(function (row) {return row.operation === 'agenda_priority';});
      return FB.stories.apply(s,id,c.id,FB.stories.quote(s,id,c.id));
    });
    const profile = FB.stories.get('opening_silesia_1241'), profileRecord = s.stories.opening_silesia_1241;
    profile.day(s,profileRecord);
    s.date = {year:1241,season:1,day:30}; story.day(s,t);
    const record = JSON.stringify([t,profileRecord]), saved = JSON.parse(FB.save.serialize());
    FB.save.restore(saved);
    return {results:results,pure:pure,status:t.status,choices:t.decisions.length,unchanged:initial === snapshot(),
      living:!s.chars[s.player.charId].dead && !s.player.dead,
      goals:Object.keys(profileRecord.goals).map(function (key) {return profileRecord.goals[key].status;}),
      retained:record === JSON.stringify([FB.state.stories[id],FB.state.stories.opening_silesia_1241])};
  },closing);
  expect(result).toEqual({results:[true,true,true,true,true,true,true,true],pure:true,status:'agenda_complete',
    choices:8,unchanged:true,living:true,goals:['completed','completed','completed'],retained:true});
});
}

for (const code of ['SILESIA-1204-henry_pious_1241-wroclaw-m-Henry-standard',
  'SILESIA-1241-henry_pious_1241-krakow-m-Henry-standard']) {
  test('the ordinary code gate rejects ' + code, async function ({page}, info) {
    await openGame(page,info);
    const full = page.locator('#btn-choose-beginning');
    if (await full.isVisible()) await full.click();
    else await page.getByRole('button',{name:'New Game',exact:true}).click();
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill(code);
    await page.locator('#ng-seed').press('Enter');
    await expect(page.locator('#ng-seed-err')).not.toBeEmpty();
    await expect(page.locator('#chargen:not(.hidden)')).toHaveCount(0);
  });
}

test('stale reviews, repeated choices and future review gates preserve the account', async function ({page}, info) {
  await startHenry(page,info);
  const result = await page.evaluate(function () {
    const s = FB.state, id = 'silesia_agenda_1241', choice = 'henry_review_holdings';
    const stale = FB.stories.quote(s,id,choice); s.player.gold = 0;
    const before = JSON.stringify(s), refused = !FB.stories.apply(s,id,choice,stale);
    const pure = before === JSON.stringify(s);
    const q = FB.stories.quote(s,id,choice), accepted = FB.stories.apply(s,id,choice,q);
    const repeated = FB.stories.apply(s,id,choice,q);
    const def = FB.stories.get(id).declaration;
    def.stages.slice(1,7).forEach(function (st) {
      const c = st.choices[0]; FB.stories.apply(s,id,c.id,FB.stories.quote(s,id,c.id));
    });
    const future = FB.stories.quote(s,id,'henry_finish_reviews').allowed;
    const stopped = FB.stories.apply(s,id,'agenda_stop_program',FB.stories.quote(s,id,'agenda_stop_program'));
    return {refused:refused,pure:pure,accepted:accepted,repeated:repeated,future:future,stopped:stopped,
      status:s.stories[id].status,gold:s.player.gold};
  });
  expect(result).toEqual({refused:true,pure:true,accepted:true,repeated:false,future:false,stopped:true,status:'agenda_stopped',gold:0});
});

for (const boundary of ['death','succession','jurisdiction']) {
  test(boundary + ' interrupts the original program without rewarding or replacing its people', async function ({page}, info) {
    await startHenry(page,info);
    const result = await page.evaluate(function (boundary) {
      const s = FB.state, id = 'silesia_agenda_1241', t = s.stories[id];
      const gold = s.player.gold, chars = Object.keys(s.chars).join();
      if (boundary === 'death') s.chars[s.player.charId].dead = true;
      else if (boundary === 'succession') s.realms.player.ruler.generation = FB.realmRulerGeneration(s,'player') + 1;
      else ['wroclaw','krakow'].forEach(function (pid) {FB.transferProvince(s,pid,'bohemia_1241');});
      FB.stories.get(id).day(s,t);
      return {status:t.status,allowed:FB.stories.quote(s,id,'henry_review_holdings').allowed,
        gold:s.player.gold === gold,people:Object.keys(s.chars).join() === chars,choices:t.decisions.length};
    },boundary);
    expect(result).toEqual({status:'agenda_interrupted',allowed:false,gold:true,people:true,choices:0});
  });
}

test('Henry’s agenda, goals and start name the Mongol columns and Little Poland without disclaimers', async function ({page}, info) {
  await openGame(page, info);
  const result = await page.evaluate(function () {
    const banned = /grants? no |creates? no |Record (a |an )?(costless )?(priority|intention|preference)|Record attention|\bordinary\b|\bactual(ly)?\b|\bexisting\b|\boriginal\b|\bauthored\b|historical opportunity|political opportunity/i;
    const labelWords = /\b(ordinary|actual|actually|existing|current|original|authored|declared)\b/i;
    const faults = [];
    function check(owner, field, value, prose) {
      if (typeof value !== 'string' || !value) { faults.push(owner + ' ' + field + ' is missing'); return; }
      if (/[A-Za-z]\?[A-Za-z]/.test(value)) faults.push(owner + ' ' + field + ' has a lost apostrophe');
      if (value.indexOf('—') >= 0 || /\bgold\b/i.test(value)) faults.push(owner + ' ' + field + ' has an em dash or gold');
      if (prose && banned.test(value)) faults.push(owner + ' ' + field + ' uses boilerplate: ' + value);
    }
    const declaration = function (id) { const story = FB.stories.get(id); return FBDATA.storyInstances[id] || story && story.declaration; };
    const agenda = declaration('silesia_agenda_1241'), opening = declaration('opening_silesia_1241');
    const sc = FBDATA.startScenarios.find(function (row) { return row.id === 'henry_pious_1241'; });
    check('agenda', 'title', agenda.title, false);
    check('agenda', 'intro', agenda.intro, true);
    let choices = 0;
    const details = [];
    agenda.stages.forEach(function (st) {
      check(st.id, 'name', st.name, false);
      check(st.id, 'text', st.text, true);
      st.choices.forEach(function (c) {
        choices++;
        check(c.id, 'label', c.label, false);
        check(c.id, 'detail', c.detail, true);
        details.push(c.detail);
        if (c.label.trim().split(/\s+/).length > 8 || labelWords.test(c.label)) faults.push(c.id + ' label: ' + c.label);
      });
    });
    check('opening', 'title', opening.title, false);
    check('opening', 'intro', opening.intro, true);
    opening.goals.forEach(function (g) { check(g.id, 'goal name', g.name, false); check(g.id, 'goal text', g.text, true); });
    opening.contacts.forEach(function (c) { check(c.id, 'contact label', c.label, false); check(c.id, 'contact text', c.text, true); });
    check(sc.id, 'desc', sc.desc, true);
    check(sc.id, 'intro', sc.intro, true);
    check(sc.id, 'family', sc.familyPresets.standard.desc, true);
    const sentences = function (value) { return value.split(/[.!?](?:\s|$)/).filter(Boolean).length; };
    if (sentences(sc.desc) > 2 || sentences(sc.intro) > 4 || !/^You /.test(sc.intro)) faults.push('start shape');
    const information = agenda.stages.find(function (st) { return st.id === 'ducal_information'; });
    return {faults:faults, counts:[agenda.stages.length, choices, opening.goals.length, opening.contacts.length],
      title:agenda.title, name:sc.name, information:information.text,
      nothing:details.filter(function (d) { return /\b(no|nothing|without|unchanged|none)\b/i.test(d); }),
      limit:/These priorities shape your court’s story; orders, payments and wars go through Rank & Realm, Land and the map\.$/.test(agenda.intro),
      begin:/Open your court agenda in Deeds to begin\.$/.test(sc.intro)};
  });
  expect(result.faults).toEqual([]);
  expect(result.counts).toEqual([8, 16, 3, 1]);
  expect([result.title, result.name]).toEqual(['Henry: a continuing ducal court', 'Henry the Pious: the Silesian court']);
  expect(result.information).toContain('Mongol columns');
  expect(result.information).toContain('Little Poland');
  expect(result.nothing).toEqual([]);
  expect(result.limit).toBe(true);
  expect(result.begin).toBe(true);
});

test('the Henry text changes stay exact against the frozen predecessor sources', async function () {
  const fs = require('fs');
  const path = require('path');
  const {applyLaterContributions} = require('../support/game/bookmark-sources-legacy');
  const root = path.resolve(__dirname, '../../..');
  const frozen = path.resolve(__dirname, '../fixtures/bookmark-composition/native-before-shared');
  for (const name of ['story_silesia_1241.js', 'starts_silesia_1241.js']) {
    const former = fs.readFileSync(path.join(frozen, name), 'utf8');
    // Each recorded span occurs exactly once on both sides.
    const applied = applyLaterContributions('data/' + name, former);
    expect(applied, name).not.toBe(former);
    // Only the source staging wrapper lines differ afterwards.
    const lines = fs.readFileSync(path.join(root, 'data', name), 'utf8').split('\n');
    expect(applied, name).toBe(lines.slice(1, lines.length - 2).join('\n') + '\n');
  }
});

test('a neighboring household receives no ducal agenda or personal goals', async function ({page}, info) {
  await beginBookmark(page,info,'1241','hungarian_village_household_1241');
  expect(await page.evaluate(function () {
    return !FB.state.stories.silesia_agenda_1241 && !FB.state.stories.opening_silesia_1241;
  })).toBe(true);
});
