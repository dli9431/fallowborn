'use strict';
const fs = require('fs');
const path = require('path');
const {applyLaterContributions} = require('../support/game/bookmark-sources-legacy');
const {installRestoreFacts} = require('../support/game/restore-facts');
const {restoreBookmark} = require('../support/game/bookmark-acceptance');
const {test,expect} = require('../support/fixture');
const {openGame} = require('../support/game/navigation');
const {useReleasedStartRules} = require('../support/game/released-starts');
const {dependsOnRuntime} = require('../support/runtime-dependencies');

dependsOnRuntime(__filename,[
  'data/bookmark_1241_core_starts.js','data/story_koten_1241.js',
  'data/bookmark_1241_alexander.js','data/starts_alexander_1241.js','data/story_alexander_1241.js',
  'data/bookmark_1241_operations.js','data/bookmark_church_rulers.js','data/starts_church_rulers.js',
  'js/bookmark_composition.js','index.html','data/bookmark_1241.js','data/bookmark_1241_scaffold_a.js',
  'data/bookmark_1241_scaffold_b.js','data/bookmark_1241_scaffold_c.js','data/bookmark_1241_scaffold_d.js',
  'data/starts_1241.js','data/story_ruler_agendas_1241.js','data/identities_1241.js',
  'data/bookmark_1241_frederick.js',
  'data/story_instances.js','data/story_ruler_agendas.js','data/eras.js','data/government_rollout.js',
  'js/main.js','js/starts.js','js/world.js','js/model.js','js/stories.js',
  'js/story_ruler_agenda.js','js/story_opening_goals.js','js/save.js','js/save_v4.js',
  'js/bookmark_setup.js','js/ui_misc.js','js/ui_modals.js'
]);

const openings = [
  {id:'bela_1241',name:'Bela IV',title:'Bela IV at Obuda',realm:'hungary_1241',county:'szekesfehervar',
    agenda:'bela_agenda_1241',profile:'opening_bela_1241',site:'geo_obuda_3054643',born:1206,
    family:['Coloman','Maria Laskarina','Stephen'],contacts:2},
  {id:'yaroslav_1241',name:'Yaroslav Vsevolodovich',title:'Yaroslav at Vladimir',realm:'vladimir_1241',county:'suzdal',
    agenda:'yaroslav_agenda_1241',profile:'opening_yaroslav_1241',site:'geo_vladimir_473247',born:1191,
    family:['Alexander Yaroslavich','Andrei Yaroslavich','Daughter of Bryachislav','Feodosia'],contacts:3}
];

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

async function beginRuler(page,info,row,code,revision) {
  await useReleasedStartRules(page);
  await openGame(page,info);
  await page.evaluate(function (revision) {
    FB.startProgression.noteTier(3);
    if (revision) FBDATA.bookmarks['1241'].revision = revision;
    const adopt = FB.adoptStartingRealm;
    FB.adoptStartingRealm = function (s,sc,options) {
      const me = s.chars[s.player.charId], realm = s.realms[sc.rulerRealmId];
      window.__rulerBeforeAdoption = JSON.parse(JSON.stringify({me:me,treasury:realm.treasury.gold,
        owned:Object.keys(s.owner).filter(function (id) { return s.owner[id] === sc.rulerRealmId; }).sort(),
        held:Object.keys(s.holder).filter(function (id) { return s.holder[id] === sc.rulerRealmId; }).sort()}));
      FB.adoptStartingRealm = adopt;
      return adopt(s,sc,options);
    };
  },revision || null);
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button',{name:'New Game',exact:true}).click();
  if (code) {
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill('RULER1241-1241-'+row.id+'-'+row.county+'-m-'+row.name.replace(/ /g,'_')+'-standard');
    await page.locator('#ng-seed').press('Enter');
  } else {
    await page.locator('#bookmarklist [data-bookmark="1241"]').click();
    await page.locator('[data-scenario="'+row.id+'"]').click();
  }
  await expect(page.locator('#cg-name')).toHaveValue(row.name);
  await expect(page.locator('#cg-name')).toHaveAttribute('readonly','');
  await expect(page.locator('input[name=cg-family]')).toHaveCount(1);
  await page.getByRole('button',{name:'Begin Your Story',exact:true}).click();
  await page.getByRole('button',{name:'Begin',exact:true}).click();
  await page.evaluate(function () {
    FB.game.setPaused(true); FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true; delete FB.state.player.flags.tutorial;
  });
}

test('the current and retained 1241 revisions validate with separate households and settlement slots',async function ({page},info) {
  await openGame(page,info);
  expect(await page.evaluate(function (rows) {
    const bytes = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const old = FB.bookmark('1241','baseline'), fresh = FB.bookmark('1241');
    const faults = FB.bookmarkRevisions('1241').map(function (b) { return FB.validateBookmark(b); });
    return {revision:fresh.revision,oldLayout:old.settlementLayout,faults:faults,
      facts:rows.map(function (row) {
        const previous = old.realms.find(function (r) { return r.id === row.realm; });
        const current = fresh.realms.find(function (r) { return r.id === row.realm; });
        return {oldCourt:!!previous.royalCourt,newCourt:!!current.royalCourt,
          excluded:old.starts.indexOf(row.id) < 0,head:FBDATA.settlementLayouts[fresh.settlementLayout][row.county][0].site,
          detached:previous !== current && previous.ruler !== current.ruler};
      }),pure:bytes === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
  },openings)).toEqual({revision:'church_rulers_v1',oldLayout:'1241',faults:[[],[],[],[],[],[],[]],pure:true,facts:[
    {oldCourt:false,newCourt:true,excluded:true,head:'geo_obuda_3054643',detached:true},
    {oldCourt:false,newCourt:true,excluded:true,head:'geo_vladimir_473247',detached:true}
  ]});
});

test('1241 Bela, Yaroslav and Batu text says what is going on',async function ({page},info) {
  await openGame(page,info);
  const result = await page.evaluate(function () {
    const processWords = /\b(ordinary|actual|actually|existing|current|original|authored|declared)\b/i;
    const disclaimers = /grants? no |creates? no |Record (a |an )?(costless )?(priority|intention|preference)|Record attention|\bordinary\b|\bactual(ly)?\b|\bexisting\b|\boriginal\b|\bauthored\b|historical opportunity|political opportunity/i;
    const lostApostrophe = /[A-Za-z]\?[A-Za-z]/;
    const limit = 'These priorities shape your court’s story; orders, payments and wars go through Rank & Realm, Land and the map.';
    const faults = [];
    let checked = 0, labels = 0;
    function prose(where, value) {
      checked++;
      if (!value || disclaimers.test(value) || lostApostrophe.test(value) || value.indexOf(String.fromCharCode(8212)) >= 0 || /\bgold\b/i.test(value)) faults.push(where + ': ' + value);
    }
    function sentences(value) { return value.split(/[.!?](?:\s|$)/).filter(Boolean).length; }
    ['bela_agenda_1241','yaroslav_agenda_1241'].forEach(function (id) {
      const d = FBDATA.storyInstances[id];
      prose(id + ' intro', d.intro);
      if (!d.intro.endsWith(limit)) faults.push(id + ' limit sentence');
      d.stages.forEach(function (st) {
        prose(st.id + ' text', st.text);
        st.choices.forEach(function (c) {
          labels++;
          prose(c.id + ' detail', c.detail);
          if (!c.label || c.label.trim().split(/\s+/).length > 8 || processWords.test(c.label) || lostApostrophe.test(c.label)) {
            faults.push(c.id + ' label: ' + c.label);
          }
        });
      });
    });
    ['opening_bela_1241','opening_yaroslav_1241'].forEach(function (id) {
      const d = FBDATA.storyInstances[id];
      prose(id + ' intro', d.intro);
      d.goals.forEach(function (g) { prose(g.id + ' text', g.text); });
      d.contacts.forEach(function (c) { prose(c.id + ' text', c.text); });
    });
    ['bela_1241','yaroslav_1241','batu_1241'].forEach(function (id) {
      const sc = FBDATA.startScenarios.find(function (row) { return row.id === id; });
      prose(id + ' desc', sc.desc);
      prose(id + ' intro', sc.intro);
      prose(id + ' family', sc.familyPresets.standard.desc);
      if (sentences(sc.desc) > 2 || sentences(sc.intro) > 4 || !/^You /.test(sc.intro) || !/ in Deeds/.test(sc.intro)) faults.push(id + ' shape');
    });
    const hosted = FBDATA.storyInstances.bela_agenda_1241.stages.find(function (st) { return st.id === 'bela_hosted_people'; });
    const north = FBDATA.storyInstances.yaroslav_agenda_1241.stages.find(function (st) { return st.id === 'yaroslav_north'; });
    const batu = FBDATA.startScenarios.find(function (row) { return row.id === 'batu_1241'; });
    return {faults:faults,checked:checked,labels:labels,hosted:hosted.text,north:north.text,batu:batu.desc};
  });
  expect(result.faults).toEqual([]);
  expect(result.checked).toBe(72);
  expect(result.labels).toBe(32);
  // The hosted-people review names the people and place and no longer disclaims its own effect.
  for (const name of ['Koten','Cumans','Obuda']) expect(result.hosted).toContain(name);
  expect(result.hosted).not.toMatch(/changes? (none|nothing)|priority changes/i);
  expect(result.north).toContain('Alexander');
  expect(result.batu).toContain('Volodymyr');
  expect(result.batu).not.toMatch(/actual|depends on/i);
});

test('the 1241 ruler and start text changes stay exact against the frozen predecessor sources',async function () {
  const root = path.resolve(__dirname,'../../..');
  const frozen = path.resolve(__dirname,'../fixtures/bookmark-composition/native-before-shared');
  const declarations = {
    'starts_1241.js':[/FBDATA\.startScenarios_1241 = \[[\s\S]*?\n\];\n/],
    'story_ruler_agendas_1241.js':[/FBDATA\.rulerAgendas_1241 = \{[\s\S]*?\n\};\n/,/FBDATA\.openingProfiles_rulers_1241 = \{[\s\S]*?\n\};\n/]
  };
  for (const name of Object.keys(declarations)) {
    const former = fs.readFileSync(path.join(frozen,name),'utf8');
    // Each recorded span must occur exactly once on both sides.
    const applied = applyLaterContributions('data/'+name,former);
    expect(applied,name).not.toBe(former);
    const current = fs.readFileSync(path.join(root,'data',name),'utf8');
    for (const pattern of declarations[name]) expect(applied.match(pattern)[0],name).toBe(current.match(pattern)[0]);
  }
  // These courts changed only in recorded spans: the rest of the file is the
  // frozen text inside today's stage wrapper.
  for (const name of ['bookmark_1241_frederick.js','bookmark_1241_scaffold_d.js']) {
    const former = fs.readFileSync(path.join(frozen,name),'utf8'), applied = applyLaterContributions('data/'+name,former);
    expect(applied,name).not.toBe(former);
    expect(fs.readFileSync(path.join(root,'data',name),'utf8').indexOf(applied),name).toBeGreaterThan(0);
  }
});

for (const row of openings) {
  for (const code of [false,true]) {
    test(row.id+' adopts its existing family through '+(code?'a shared code':'the historical card'),async function ({page},info) {
      await beginRuler(page,info,row,code);
      expect(await evaluateAcrossBookmark(page, function (row) {
        const s = FB.state, me = s.chars[s.player.charId], before = window.__rulerBeforeAdoption;
        const site = FB.settlementsOf(s,row.county)[s.player.homeSettlement];
        const goals = s.stories[row.profile], people = FB.stories.get(row.profile).people(s,goals);
        function identity(c) { return [c.id,c.name,c.born,c.dyn,c.skills,c.spouseId,c.childrenIds]; }
        const save = JSON.parse(FB.save.serialize());
        function snapshot(state) { return [state.start,state.owner,state.holder,state.player,state.chars,state.stories,state.bookmarkSetup]; }
        const saved = window.restoreFacts(s,snapshot);
        window.__startRestoreSave = JSON.stringify(save);
        window.__startRestoreSequence = [FB.getRngState() >>> 0, FB.getUidCounter()];
        FB.activateBookmark('867');
        window.__afterStartRestore = function () {
          return {name:me.name,born:me.born,tier:s.player.tier,rank:s.realms.player.rank,home:s.player.provinceId,site:site.site,
            physical:FB.provinceAtGrid(site.x,site.y).id,
            adopted:JSON.stringify(identity(me)) === JSON.stringify(identity(before.me)),treasury:s.player.gold === before.treasury,
            sourceGone:!s.realms[row.realm],single:Object.values(s.chars).filter(function (c) { return c.name === row.name && !c.dead; }).length,
            owners:JSON.stringify(before.owned) === JSON.stringify(Object.keys(s.owner).filter(function (id) { return s.owner[id] === 'player'; }).sort()),
            holders:JSON.stringify(before.held) === JSON.stringify(Object.keys(s.holder).filter(function (id) { return s.holder[id] === 'player'; }).sort()),
            family:row.family.map(function (name) { return Object.values(s.chars).filter(function (c) { return c.name === name && !c.dead; }).length; }),
            contacts:people.length,linked:people.every(function (p) { return !!p.characterId && !!s.chars[p.characterId]; }),
            agenda:s.stories[row.agenda].subjectId === me.id,restored:saved === window.restoreFacts(FB.state,snapshot)};
        };
      },row)).toEqual({name:row.name,born:row.born,tier:6,rank:3,home:row.county,site:row.site,physical:row.county,
        adopted:true,treasury:true,sourceGone:true,single:1,owners:true,holders:true,family:row.family.map(function () { return 1; }),
        contacts:row.contacts,linked:true,agenda:true,restored:true});
    });
  }

  test(row.id+' follows all eight deferred priorities without money, territory or soldiers',async function ({page},info) {
    await beginRuler(page,info,row,true);
    expect(await page.evaluate(function (row) {
      const s = FB.state, d = FBDATA.rulerAgendas_1241[row.agenda], t = s.stories[row.agenda];
      const checkpoint = JSON.parse(FB.save.serialize());
      const possessions = JSON.stringify([s.owner,s.holder,s.player.gold,s.armies,s.authority.contracts]);
      const progress = [], repeats = [];
      d.stages.forEach(function (stage) {
        s.date = {year:stage.year,season:stage.season,day:1}; s.turn++;
        const choice = stage.choices.filter(function (c) { return c.operation === 'agenda_priority'; }).pop();
        const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
        const quote = FB.stories.quote(s,row.agenda,choice.id);
        if (before !== JSON.stringify(s) || rng !== FB.getRngState() || uid !== FB.getUidCounter()) throw new Error('Impure agenda review');
        progress.push(FB.stories.apply(s,row.agenda,choice.id,quote));
        repeats.push(FB.stories.apply(s,row.agenda,choice.id,quote));
      });
      const result = {progress:progress,repeats:repeats,status:t.status,steps:t.decisions.length,
        noRewards:possessions === JSON.stringify([s.owner,s.holder,s.player.gold,s.armies,s.authority.contracts])};
      FB.save.restore(checkpoint);
      result.stop = FB.stories.apply(FB.state,row.agenda,'agenda_stop_program',FB.stories.quote(FB.state,row.agenda,'agenda_stop_program'));
      const ended = JSON.parse(FB.save.serialize()); FB.save.restore(ended);
      result.stopped = FB.state.stories[row.agenda].status;
      return result;
    },row)).toEqual({progress:Array(8).fill(true),repeats:Array(8).fill(false),status:'agenda_complete',steps:8,noRewards:true,stop:true,stopped:'agenda_stopped'});
  });

  test(row.id+' rejects stale reviews, observes real decisions and ends with its protagonist',async function ({page},info) {
    await beginRuler(page,info,row,true);
    expect(await page.evaluate(function (row) {
      const s = FB.state, first = FBDATA.rulerAgendas_1241[row.agenda].stages[0].choices[0].id;
      const q = FB.stories.quote(s,row.agenda,first); s.player.gold++;
      const bytes = JSON.stringify(s), stale = FB.stories.apply(s,row.agenda,first,q);
      const pure = bytes === JSON.stringify(s);
      const accepted = FB.stories.apply(s,row.agenda,first,FB.stories.quote(s,row.agenda,first));
      const profile = s.stories[row.profile]; FB.stories.get(row.profile).observe(s,profile);
      const goal = profile.goals[row.id === 'bela_1241'?'bela_accounts_goal':'yaroslav_accounts_goal'].status;
      const pending = profile.goals[row.id === 'bela_1241'?'bela_host_payment':'yaroslav_receipt'].status;
      s.chars[s.player.charId].dead = true;
      FB.stories.get(row.agenda).day(s,s.stories[row.agenda]);
      return {stale:stale,pure:pure,accepted:accepted,goal:goal,pending:pending,choices:FB.stories.choices(s,row.agenda).length};
    },row)).toEqual({stale:false,pure:true,accepted:true,goal:'completed',pending:'pending',choices:0});
  });

  test(row.id+' replays one deterministic court and family from its seed',async function ({page},info) {
    async function snapshot() {
      return page.evaluate(function () {
        const s = FB.state;
        return JSON.parse(JSON.stringify([s.start,s.player,s.chars,s.owner,s.holder,s.stories,FB.getRngState() >>> 0,FB.getUidCounter()]));
      });
    }
    await beginRuler(page,info,row,true);
    const first = await snapshot();
    await beginRuler(page,info,row,true);
    expect(await snapshot()).toEqual(first);
  });
}

test('Yaroslav’s family keeps reciprocal parentage, separate homes and one Alexander',async function ({page},info) {
  // The retained royal-household world predates the operational realms.
  await beginRuler(page,info,openings[1],true,'royal_households_v2');
  expect(await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    function person(name) { return Object.values(s.chars).find(function (c) { return c.name === name; }); }
    const mother = person('Feodosia'), alexander = person('Alexander Yaroslavich');
    const wife = person('Daughter of Bryachislav'), andrei = person('Andrei Yaroslavich');
    return {marriage:me.spouseId === mother.id && mother.spouseId === me.id,
      alexanderMarriage:alexander.spouseId === wife.id && wife.spouseId === alexander.id,
      parentage:[alexander,andrei].every(function (c) { return c.fatherId === me.id && c.motherId === mother.id && me.childrenIds.indexOf(c.id) >= 0 && mother.childrenIds.indexOf(c.id) >= 0; }),
      homes:[mother,alexander,wife].map(function (c) { return FB.characterResidence(s,c); }),
      novgorod:FB.realmRulerCharacterSnapshot(s,'novgorod_1241').id !== alexander.id,
      noOperations:!s.realms.mongol_western_command_1241 && !s.realms.koten_following_1241};
  })).toEqual({marriage:true,alexanderMarriage:true,parentage:true,homes:['rostov','rostov','rostov'],novgorod:true,noOperations:true});
});

test('invalid detached ruler and household declarations fail without mutation',async function ({page},info) {
  await openGame(page,info);
  expect(await page.evaluate(function () {
    const bytes = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const results = ['name','born','spouse'].map(function (kind) {
      const b = JSON.parse(JSON.stringify(FB.bookmark('1241')));
      const r = b.realms.find(function (r) { return r.id === 'hungary_1241'; });
      if (kind === 'name') r.ruler.name = 'Another ruler';
      if (kind === 'born') r.royalCourt.members[1].born = 1207;
      if (kind === 'spouse') r.royalCourt.members[0].spouseId = 'missing';
      return FB.validateBookmark(b).length > 0;
    });
    return {results:results,pure:bytes === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
  })).toEqual({results:[true,true,true],pure:true});
});
