'use strict';
const fs = require('fs');
const path = require('path');
const {test,expect} = require('../support/fixture');
const {openTitle,prepareGameContent} = require('../support/game/navigation');
const {openGameWithMods} = require('../support/game/stored-mod');
const {startHistoricalGame} = require('../support/game/historical-start');
const {beginBookmarkFromTitle} = require('../support/game/bookmark-acceptance');
const {expectModAdmission} = require('../support/game/mod-admission');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const {routeEagerDocument,gameRoot} = require('../fixtures/bookmark-manifest/eager-document');
const fictional = require('../fixtures/authoring/office-mandates-lantern.json');

dependsOnRuntime(__filename,['js/bookmark_sources.js','js/story_track.js','js/authority.js',
  'js/government_administration.js','js/mods.js','js/lexicon.js','data/lexicons.js',
  'data/events_common.js','data/events_493.js',
  'data/events_568.js','data/events_634.js','data/events_711.js','data/events_800.js',
  'data/events_1096.js','data/events_1204.js','data/events_1241.js','data/bookmark_manifest.js',
  'data/story_households_568_ravenna.js','data/starts_568_ravenna.js']);
test.describe.configure({mode:'parallel'});

async function load(page,ids) {
  await page.evaluate(function (ids) {
    return new Promise(function (resolve,reject) {
      FB.bookmarkSources.loadDates(ids,function (error) {if (error) reject(error); else resolve();});
    });
  },ids);
}
async function catalogue(page) {
  return page.evaluate(function () {
    return {events:FBDATA.events.map(function (row) {return row.id;}),
      packs:Object.keys(FBDATA.eventPacks),chances:Object.keys(FBDATA.eventChances),
      signature:FB.mods.fingerprint([FBDATA.events,FBDATA.eventPacks,FBDATA.eventChances]),
      faults:FB.bookmarkSources.manifestReport().publicFaults};
  });
}

for (const order of [['800','711'],['711','800']]) test('dated declarations retain eager order after loading ' + order.join(' then '),async function ({page,browser},info) {
  test.skip(!info.project.name.endsWith('-served'),'Source interception requires a served origin.');
  const context = await browser.newContext(), eager = await context.newPage();
  try {
    await routeEagerDocument(eager);await openTitle(eager,info);await prepareGameContent(eager);
    const expected = await catalogue(eager);
    await openTitle(page,info);
    expect(await page.evaluate(function () {
      const selected = FB.bookmarkSources.prepareSetup('867');
      if (!selected.published) throw new Error(selected.worldFaults.join(' '));
      return FB.eventById('aachen_report_800');
    })).toBeNull();
    for (const id of order) await load(page,[id]);
    await prepareGameContent(page);
    expect(await page.evaluate(function () {return !!FB.eventById('aachen_report_800');})).toBe(true);
    const actual = await catalogue(page);
    expect(actual).toEqual(expected);
    expect(new Set(actual.events).size).toBe(actual.events.length);
    expect(actual.events.filter(function (id) {return /_711$/.test(id);}).length).toBeGreaterThanOrEqual(12);
    const before = await catalogue(page);
    await load(page,order);expect(await catalogue(page)).toEqual(before);
  } finally {await context.close();}
});

test('native optional story reviews validate without installing their graphs into another selected date',async function ({page},info) {
  test.skip(!info.project.name.endsWith('-served'),'Source interception requires a served origin.');
  const file = 'data/events_568.js', source = fs.readFileSync(path.join(gameRoot,file),'utf8');
  const declaration = {
    id:'source_household_review',pack:'dated_568',title:'Household supplies',text:'Review the household account.',weight:1,
    trigger:{state:[{reader:'active_story_stage',args:{storyId:'ravenna_household_track_568',stage:'supplies'}}]},
    options:[{label:'Review supplies',review:{type:'story_choice',args:{storyId:'ravenna_household_track_568',choiceId:'buy_supplies'},refusalOption:1}},
      {label:'Keep current plans',effects:{}}]
  };
  const at = source.lastIndexOf('\n}, {');
  expect(at).toBeGreaterThan(0);
  await page.route('**/' + file + '*',function (route) {
    return route.fulfill({contentType:'application/javascript',body:source.slice(0,at) +
      '\nFBDATA.events.push(' + JSON.stringify(declaration) + ');' + source.slice(at)});
  });
  await openTitle(page,info);await load(page,['568']);
  const selected = await page.evaluate(function () {
    const report = FB.bookmarkSources.prepareSetup('476');
    return {ready:report.published,faults:report.worldFaults,indexed:!!FB.eventById('source_household_review'),
      optional:!!FBDATA.storyInstances.ravenna_household_track_568};
  });
  expect(selected).toEqual({ready:true,faults:[],indexed:true,optional:false});
  await prepareGameContent(page);
  const result = await page.evaluate(function () {
    const event = FB.eventById('source_household_review');
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const valid = FB.validateEventStateConditions(event,{data:FBDATA});
    const faults = ['absent_story','ravenna_household_track_568'].map(function (id) {
      const changed = JSON.parse(JSON.stringify(event));
      changed.id += '_' + id;
      if (id === 'absent_story') changed.options[0].review.args.storyId = id;
      else changed.options[0].review.args.choiceId = 'absent_choice';
      return FB.mods.validate({name:'Invalid optional review',events:[changed]}).length > 0;
    });
    return {valid:valid,rejected:faults,pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()};
  });
  expect(result).toEqual({valid:[],rejected:[true,true],pure:true});
});

for (const imported of [false,true]) test((imported ? 'ordinary JSON public' : 'native Roman') + ' court availability shares the canonical system gate without allocating state',async function ({page},info) {
  if (imported) {
    await openGameWithMods(page,info,fs.readFileSync(path.resolve(__dirname,'../fixtures/authoring/office-mandates-lantern.json'),'utf8'));
    await expectModAdmission(page,fictional);
    await beginBookmarkFromTitle(page,'mandate_coast','mandate_household');
  } else await startHistoricalGame(page,info,{bookmark:'476',code:'GATE-476-court_service_household_476-split-m-Officer'});
  const result = await page.evaluate(function (imported) {
    const s = FB.state, rid = imported ? 'ridge_court' : 'croatia';
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    const enabled = FB.courtOfficeSystemEnabled(s,rid), missing = FB.courtOfficeSystemEnabled(s,'absent_court');
    const system = imported ? 'public_offices' : 'roman_offices', raw = FBDATA.bookmarks[s.start.id], old = raw.systems;
    raw.systems = Object.assign({},old);raw.systems[system] = false;
    const disabled = FB.courtOfficeSystemEnabled(s,rid);raw.systems = old;
    return {enabled:enabled,missing:missing,disabled:disabled,
      pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter()};
  },imported);
  expect(result).toEqual({enabled:true,missing:false,disabled:false,pure:true});
});

test('common event faith pairs admit Zoroastrian characters and preserve 867 English parity',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'867',code:'COMMON-867-farmer-london-m-Common'});
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], viewer = p.charId;
    const oldReligion = me.religion, oldTier = p.tier, oldGold = p.gold, oldAge = me.age;
    const oldFlags = Object.assign({},p.flags);
    me.age = 24;p.tier = 1;p.gold = 20;delete p.flags.in_prison;

    const drink = FB.eventById('drink_trouble');
    const village = FB.eventById('visit_village');
    const city = FB.eventById('visit_city');
    const oldAgeEv = FB.eventById('old_age_reflection');
    const blessing = FB.eventById('seek_blessing');
    const oath = FB.eventById('rival_peace_oath');

    function pairsFor(faithId) {
      me.religion = faithId;
      const drinkTrigger = Object.assign({},drink.trigger,{chance:1});
      return {
        drink:FB.checkTrigger(s,drinkTrigger,{}),
        village:[
          FB.eventOptionStatus(s,village,village.options[4],{}).visible,
          FB.eventOptionStatus(s,village,village.options[5],{}).visible
        ],
        city:[
          FB.eventOptionStatus(s,city,city.options[7],{}).visible,
          FB.eventOptionStatus(s,city,city.options[8],{}).visible
        ],
        oldAge:[
          FB.eventOptionStatus(s,oldAgeEv,oldAgeEv.options[2],{}).visible,
          FB.eventOptionStatus(s,oldAgeEv,oldAgeEv.options[3],{}).visible
        ]
      };
    }

    const faiths = ['catholic','norse_pagan','jewish','zoroastrian','sunni'];
    const pairResults = {};
    const blessingForms = {};
    const oathForms = {};
    for (let i = 0; i < faiths.length; i++) {
      const f = faiths[i];
      pairResults[f] = pairsFor(f);
      me.religion = f;
      blessingForms[f] = {
        label:FB.eventText(s,viewer,blessing,'options.5.label',{}),
        log:FB.renderMessage(FB.eventLogMessage(s,blessing.options[5].effects,{}),{state:s,viewer:viewer})
      };
      oathForms[f] = FB.eventText(s,viewer,oath,'text',{rival:'Rival'});
    }

    me.religion = 'catholic';
    function logOf(evId,opIdx,branch) {
      const ev = FB.eventById(evId), op = ev.options[opIdx];
      const fx = branch ? op[branch].effects : op.effects;
      return FB.renderMessage(FB.eventLogMessage(s,fx,{}),{state:s,viewer:viewer});
    }
    const parity = {
      weddingGift:FB.eventText(s,viewer,FB.eventById('wedding_gift'),'text',{}),
      annulText:FB.eventText(s,viewer,FB.eventById('annulment_plea'),'text',{spouse:'Aldith'}),
      annulDesc:FB.eventText(s,viewer,FB.eventById('annulment_plea'),'options.0.desc',{marriageGold:10,marriagePiety:20}),
      annulLog:logOf('annulment_plea',0,'success'),
      annulFail:FB.eventText(s,viewer,FB.eventById('annulment_plea'),'options.0.failure.text',{spouse:'Aldith'}),
      farewell:FB.eventText(s,viewer,FB.eventById('station_farewell'),'text',{formerProfession:'priest'}),
      blessingOp4Desc:FB.eventText(s,viewer,blessing,'options.4.desc',{}),
      blessingOp4Log:logOf('seek_blessing',4),
      blessingOp8Label:FB.eventText(s,viewer,blessing,'options.8.label',{}),
      blessingOp8Desc:FB.eventText(s,viewer,blessing,'options.8.desc',{}),
      blessingOp8Log:logOf('seek_blessing',8),
      blessingOp9Desc:FB.eventText(s,viewer,blessing,'options.9.desc',{}),
      blessingOp9Log:logOf('seek_blessing',9),
      rivalScheme:FB.eventText(s,viewer,FB.eventById('rival_scheme'),'text',{societalRole:'gentry',rival:'Wulf'}),
      friendVouch:FB.eventText(s,viewer,FB.eventById('friend_vouch'),'text',{friend:'Edric'}),
      skimSuccess:FB.eventText(s,viewer,FB.eventById('plot_skim_taxes'),'options.0.success.text',{}),
      skimFailure:FB.eventText(s,viewer,FB.eventById('plot_skim_taxes'),'options.0.failure.text',{}),
      rivalClaimant:FB.eventText(s,viewer,FB.eventById('plot_rival_claimant'),'text',{rival:'Wulf'}),
      drinkGentry:FB.eventText(s,viewer,drink,'text',{societalRole:'gentry'}),
      peddlerGentry:FB.eventText(s,viewer,FB.eventById('peddler_knock'),'text',{societalRole:'gentry'}),
      artifactSerf:FB.eventText(s,viewer,FB.eventById('artifact_found'),'text',{societalRole:'serf'}),
      artifactGentry:FB.eventText(s,viewer,FB.eventById('artifact_found'),'text',{societalRole:'gentry'}),
      artifactLord:FB.eventText(s,viewer,FB.eventById('artifact_found'),'text',{societalRole:'lord'}),
      artifactCrowned:FB.eventText(s,viewer,FB.eventById('artifact_found'),'text',{societalRole:'crowned'}),
      villageReeveLabel:FB.eventText(s,viewer,village,'options.6.label',{}),
      villageReeveSuccess:FB.eventText(s,viewer,village,'options.6.success.text',{}),
      townGuildLabel:FB.eventText(s,viewer,FB.eventById('visit_town'),'options.2.label',{}),
      townWineDesc:FB.eventText(s,viewer,FB.eventById('visit_town'),'options.5.desc',{}),
      townGuildsLabel:FB.eventText(s,viewer,FB.eventById('visit_town'),'options.8.label',{}),
      cityClergyDesc:FB.eventText(s,viewer,city,'options.9.desc',{}),
      oldAgeGentry:FB.eventText(s,viewer,oldAgeEv,'text',{societalRole:'gentry'}),
      writText:FB.eventText(s,viewer,FB.eventById('distraint_writ'),'text',{}),
      writOp0Desc:FB.eventText(s,viewer,FB.eventById('distraint_writ'),'options.0.desc',{}),
      seizureTitle:FB.eventText(s,viewer,FB.eventById('distraint_seizure'),'title',{}),
      seizureText:FB.eventText(s,viewer,FB.eventById('distraint_seizure'),'text',{}),
      forfeitTitle:FB.eventText(s,viewer,FB.eventById('manor_forfeit'),'title',{}),
      forfeitText:FB.eventText(s,viewer,FB.eventById('manor_forfeit'),'text',{}),
      forfeitOp0Label:FB.eventText(s,viewer,FB.eventById('manor_forfeit'),'options.0.label',{}),
      forfeitOp0Desc:FB.eventText(s,viewer,FB.eventById('manor_forfeit'),'options.0.desc',{}),
      forfeitOp0Log:logOf('manor_forfeit',0),
      forfeitOp1Desc:FB.eventText(s,viewer,FB.eventById('manor_forfeit'),'options.1.desc',{}),
      bondageText:FB.eventText(s,viewer,FB.eventById('bondage_sentence'),'text',{}),
      bondageOp0Desc:FB.eventText(s,viewer,FB.eventById('bondage_sentence'),'options.0.desc',{}),
      bondageOp1Desc:FB.eventText(s,viewer,FB.eventById('bondage_sentence'),'options.1.desc',{}),
      laborText:FB.eventText(s,viewer,FB.eventById('debt_labor_sentence'),'text',{}),
      laborOp1Desc:FB.eventText(s,viewer,FB.eventById('debt_labor_sentence'),'options.1.desc',{})
    };

    me.religion = oldReligion;p.tier = oldTier;p.gold = oldGold;me.age = oldAge;p.flags = oldFlags;
    return {pairResults:pairResults,blessingForms:blessingForms,oathForms:oathForms,parity:parity};
  });

  const nonAbstaining = {drink:true,village:[true,false],city:[true,false],oldAge:[true,false]};
  const abstaining = {drink:false,village:[false,true],city:[false,true],oldAge:[false,true]};
  expect(result.pairResults).toEqual({
    catholic:nonAbstaining,
    norse_pagan:nonAbstaining,
    jewish:nonAbstaining,
    zoroastrian:nonAbstaining,
    sunni:abstaining
  });

  expect(result.blessingForms.catholic).toEqual({
    label:'Masses sung for your ancestors. (25 piety)',
    log:'Masses were sung for the family dead.'
  });
  for (const faith of ['norse_pagan','jewish','zoroastrian','sunni']) {
    expect(result.blessingForms[faith]).toEqual({
      label:'Prayers offered for your ancestors. (25 piety)',
      log:'Prayers were offered for the family dead.'
    });
  }

  expect(result.oathForms.catholic).toContain('before the altar with an oath and the kiss of peace.');
  expect(result.oathForms.sunni).toContain('proposal of ṣulḥ');
  expect(result.oathForms.norse_pagan).toContain('clasp hands over an oath of peace.');
  expect(result.oathForms.jewish).toContain('comes with elders');
  expect(result.oathForms.zoroastrian).toContain('seal the peace with a sworn oath before witnesses.');
  expect(result.oathForms.zoroastrian).not.toContain('altar');
  expect(result.oathForms.zoroastrian).not.toContain('kiss of peace');

  expect(result.parity.weddingGift).toContain('a pig, a bolt of cloth');
  expect(result.parity.annulText).toContain('before the church:');
  expect(result.parity.annulDesc).toContain('on the church’s judgment.');
  expect(result.parity.annulLog).toBe('The church annulled the marriage.');
  expect(result.parity.annulFail).toContain('The church finds the marriage sound');
  expect(result.parity.farewell).toBe('You once served one altar and the souls gathered before it. Rank and land have widened that charge beyond any parish door.');
  expect(result.parity.blessingOp4Desc).toBe('A good word from the pulpit weighs with the great.');
  expect(result.parity.blessingOp4Log).toBe('The clergy praised your name at the manor.');
  expect(result.parity.blessingOp8Label).toBe('Praise before your liege. (35 piety)');
  expect(result.parity.blessingOp8Desc).toBe('The clergy’s public favor strengthens your standing at court.');
  expect(result.parity.blessingOp8Log).toBe('The clergy praised your rule before the liege.');
  expect(result.parity.blessingOp9Desc).toBe('Let every pulpit commend peace beneath your rule.');
  expect(result.parity.blessingOp9Log).toBe('The clergy offered public prayers for the realm.');
  expect(result.parity.rivalScheme).toContain('from manor to manor.');
  expect(result.parity.friendVouch).toContain('before the manor court');
  expect(result.parity.skimSuccess).toContain('The liege’s clerks');
  expect(result.parity.skimFailure).toContain('The liege’s displeasure');
  expect(result.parity.rivalClaimant).toContain('Council seat');
  expect(result.parity.drinkGentry).toBe('The manor feast runs late. Two guests forget their manners and reach for each other across the board.');
  expect(result.parity.peddlerGentry).toContain('at the manor gate');
  expect(result.parity.artifactSerf).toContain('A plough-share catches;');
  expect(result.parity.artifactGentry).toBe('A tenant’s plough uncovers worked metal, and the reeve carries the find to your manor.');
  expect(result.parity.artifactLord).toContain('Diggers on your demesne');
  expect(result.parity.artifactCrowned).toContain('Scholars and clergy');
  expect(result.parity.villageReeveLabel).toBe('Inspect the reeve’s accounts.');
  expect(result.parity.villageReeveSuccess).toBe('The tallies agree once your eye reaches them. The reeve grows suddenly precise.');
  expect(result.parity.townGuildLabel).toBe('Call at the guild hall.');
  expect(result.parity.townWineDesc).toBe('Useful names are learned over wine.');
  expect(result.parity.townGuildsLabel).toContain('Patronize the guilds.');
  expect(result.parity.cityClergyDesc).toBe('Hear merchants, clergy, and magistrates together.');
  expect(result.parity.oldAgeGentry).toContain('The manor has changed');
  expect(result.parity.writText).toContain('every penny of it, and the law of the manor');
  expect(result.parity.writOp0Desc).toContain('Every penny, here and now');
  expect(result.parity.seizureTitle).toBe('The Bailiffs Come');
  expect(result.parity.seizureText).toContain('the bailiff, two porters, and the reeve');
  expect(result.parity.forfeitTitle).toBe('The Manor Forfeit');
  expect(result.parity.forfeitText).toContain('The bailiffs have taken');
  expect(result.parity.forfeitText).toContain('claims the manor itself.');
  expect(result.parity.forfeitOp0Label).toBe('Surrender the manor.');
  expect(result.parity.forfeitOp0Desc).toBe('The debt is extinguished. Your house falls to Freeholder.');
  expect(result.parity.forfeitOp0Log).toBe('Surrendered the manor for debt.');
  expect(result.parity.forfeitOp1Desc).toContain('into a new parish.');
  expect(result.parity.bondageText).toContain('The bailiffs’ cart is full');
  expect(result.parity.bondageOp0Desc).toBe('The debt is extinguished. Your household becomes Serf.');
  expect(result.parity.bondageOp1Desc).toContain('a new parish');
  expect(result.parity.laborText).toContain('The bailiffs find nothing more');
  expect(result.parity.laborText).toContain('in the demesne fields');
  expect(result.parity.laborOp1Desc).toBe('Remain a serf, but carry the debt and default into a new parish.');
});

test('476 late-antique common events adapt lexicon terms and admit Sasanian Zoroastrian faith pairs',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'476',code:'COMMON-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian'});
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], viewer = p.charId;
    const oldReligion = me.religion, oldTier = p.tier, oldGold = p.gold, oldAge = me.age;
    me.age = 24;p.tier = 1;p.gold = 20;delete p.flags.in_prison;
    me.religion = 'zoroastrian_sasanian_476';

    const drink = FB.eventById('drink_trouble');
    const village = FB.eventById('visit_village');
    const city = FB.eventById('visit_city');
    const oldAgeEv = FB.eventById('old_age_reflection');
    const out = {
      drink:FB.checkTrigger(s,Object.assign({},drink.trigger,{chance:1}),{}),
      village:[
        FB.eventOptionStatus(s,village,village.options[4],{}).visible,
        FB.eventOptionStatus(s,village,village.options[5],{}).visible
      ],
      city:[
        FB.eventOptionStatus(s,city,city.options[7],{}).visible,
        FB.eventOptionStatus(s,city,city.options[8],{}).visible
      ],
      oldAge:[
        FB.eventOptionStatus(s,oldAgeEv,oldAgeEv.options[2],{}).visible,
        FB.eventOptionStatus(s,oldAgeEv,oldAgeEv.options[3],{}).visible
      ],
      blessingOp5:FB.eventText(s,viewer,FB.eventById('seek_blessing'),'options.5.label',{}),
      oathText:FB.eventText(s,viewer,FB.eventById('rival_peace_oath'),'text',{rival:'Rival'}),
      forfeitTitle:FB.eventText(s,viewer,FB.eventById('manor_forfeit'),'title',{}),
      bondageOp0Desc:FB.eventText(s,viewer,FB.eventById('bondage_sentence'),'options.0.desc',{}),
      blessingOp8Label:FB.eventText(s,viewer,FB.eventById('seek_blessing'),'options.8.label',{}),
      friendVouch:FB.eventText(s,viewer,FB.eventById('friend_vouch'),'text',{friend:'Gaius'}),
      artifactSerf:FB.eventText(s,viewer,FB.eventById('artifact_found'),'text',{societalRole:'serf'})
    };

    me.religion = oldReligion;p.tier = oldTier;p.gold = oldGold;me.age = oldAge;
    return out;
  });

  expect(result.drink).toBe(true);
  expect(result.village).toEqual([true,false]);
  expect(result.city).toEqual([true,false]);
  expect(result.oldAge).toEqual([true,false]);
  expect(result.blessingOp5).toBe('Prayers offered for your ancestors. (25 piety)');
  expect(result.oathText).toContain('seal the peace with a sworn oath before witnesses.');
  expect(result.forfeitTitle).toBe('The Villa estate Forfeit');
  expect(result.bondageOp0Desc).toBe('The debt is extinguished. Your household becomes Dependent.');
  expect(result.blessingOp8Label).toBe('Praise before your patron. (35 piety)');
  expect(result.friendVouch).toContain('before the villa estate court');
  expect(result.artifactSerf).toContain('A scratch plough-share catches;');
});
