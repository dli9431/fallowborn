'use strict';
const {test,expect} = require('../support/fixture');
const {beginBookmark} = require('../support/game/bookmark-acceptance');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const fixture = require('../fixtures/event-packs/public_life.json');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_institutions.js',
  'data/bookmark_634.js','data/bookmark_634_courts.js','data/starts_634_medina.js','data/starts_634_rulers.js',
  'data/bookmark_711.js','data/starts.js','data/eras.js','data/systems.js','data/lexicons.js',
  'js/events.js','js/government_selection.js','js/government_elective.js','js/government_recognition.js',
  'js/governments.js','js/station.js','js/world.js','js/lordships.js','js/institutions.js','js/model.js'
]);
test.describe.configure({mode:'parallel'});

const SHARED = ['_choice_hearth_question','_choice_messenger','_choice_stores','_choice_two_names'];
const LATE = SHARED.map(function (id) {return 'late'+id;}).concat(['late_pledge_absent']);
const LATER = SHARED.map(function (id) {return 'later'+id;}).concat(['later_crown_oath','later_crown_refusal_recorded']);

async function install(page) {
  await page.evaluate(function (ids) {
    FB.game.setPaused(true);
    FB.ui.coachmarkReset();
    delete FB.state.player.flags.tutorial;
    // Which of the new events the given campaign could be offered now.
    window.choiceOpen=function (state) {
      const s=JSON.parse(JSON.stringify(state));
      FB.invalidateRealmCache();
      return ids.filter(function (id) {
        const ev=FB.eventById(id);
        return FB.eventPeriodEnabled(s,ev)&&FB.systemContentEnabled(s,ev)&&
          FB.checkTrigger(s,ev.trigger,{})&&!!FB.eventContextFor(s,ev,{});
      });
    };
    window.choiceText=function (id) {
      const s=JSON.parse(JSON.stringify(FB.state)),ev=FB.eventById(id);
      FB.invalidateRealmCache();
      return FB.eventText(s,s.player.charId,ev,'text',FB.eventContextFor(s,ev,{}));
    };
    // The direction of each change one option makes on a copy. A household
    // choice must leave the court's selection, ruler and territory alone.
    window.choiceResolve=function (id,index) {
      const s=JSON.parse(JSON.stringify(FB.state)),p=s.player,c=s.chars[p.charId],ev=FB.eventById(id);
      FB.invalidateRealmCache();
      p.gold=100;p.prestige=100;c.health=5;
      const rid=FB.settlementCountyHolder(s,p.provinceId),ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      const other=ctx.participants&&(ctx.participants.neighbor||ctx.participants.witness);
      function facts() {
        return {gold:p.gold,prestige:p.prestige,health:c.health,
          regard:other?FB.standingOf(s,{kind:'character',id:other}):0};
      }
      function court() {
        return JSON.stringify([s.authority.governments[rid],s.realms[rid].succession.rulerMemberId,s.owner,s.holder]);
      }
      const before=facts(),held=court();
      if (!FB.resolveEventOption(s,ev,ev.options[index],ctx,{automated:true})) throw new Error(id+' did not resolve');
      const after=facts(),out={};
      Object.keys(after).forEach(function (key) {out[key]=Math.sign(after[key]-before[key]);});
      out.courtKept=court()===held;
      return out;
    };
    // Ordinary selection transactions: a lawful vacancy and admitted names.
    window.choiceVacancy=function () {
      const s=FB.state,S=FB.governmentSelection,rid=FB.settlementCountyHolder(s,s.player.provinceId);
      if (!S.apply(s,S.quote(s,rid,{action:'open',actor:{kind:'realm',id:rid},cause:'abdication'})))
        throw new Error('No lawful vacancy');
      FB.realmHeldCounties(s,rid).forEach(function (pid) {FB.setCountySupport(s,pid,40);});
    };
    window.choiceNominate=function (culture,religion,station) {
      const s=FB.state,S=FB.governmentSelection,rid=FB.settlementCountyHolder(s,s.player.provinceId);
      const c=FB.makeCharacter(s,{name:'Qualified person',sex:'m',born:s.date.year-30,culture:culture,
        religion:religion,station:station,role:'notable',traits:[]});
      c.homeProvinceId=s.player.provinceId;
      FB.SKILLS.forEach(function (skill) {c.skills[skill]=20;});
      const voice=S.constituency(s,rid).filter(function (m) {return m.active;})[0];
      const quote=S.quote(s,rid,{action:'nominate',actor:{kind:'constituency',realmId:rid,id:voice.id},
        memberId:voice.id,characterId:c.id});
      if (!S.apply(s,quote)) throw new Error('Nomination refused '+quote.reasonId);
    };
  },LATE.concat(LATER));
}

function offered() {return choiceOpen(FB.state);}
function atTier(tier) {
  const s=JSON.parse(JSON.stringify(FB.state));
  s.player.tier=tier;
  return choiceOpen(s);
}

for (const start of [{bookmark:'634',ids:LATE},{bookmark:'711',ids:LATER}])
  test(start.bookmark+' reader rows hold their passing and failing cases without mutation',async function ({page},info) {
    const rows=fixture.rows.filter(function (row) {return start.ids.indexOf(row.eventId)>=0;});
    expect(rows.map(function (row) {return row.eventId;})).toEqual(start.ids);
    await startHistoricalGame(page,info,{bookmark:start.bookmark,code:rows[0].code});
    const faults=await page.evaluate(function (rows) {
      const out=[],original=JSON.stringify(FB.state);
      rows.forEach(function (row) {
        const ev=FB.eventById(row.eventId);
        out.push.apply(out,FB.validateEventStateConditions(ev));
        FB.validateEventParticipants(ev);
        if (FB.validateEventPeriod(ev,FBDATA.eventPacks)) out.push(row.eventId+': period');
        if (JSON.stringify(ev.trigger.state.map(function (c) {return c.reader;}).sort())!==
            JSON.stringify(row.readers.slice().sort())) out.push(row.eventId+': reader inventory');
        row.cases.forEach(function (example,index) {
          const state=JSON.parse(original);
          example.patches.forEach(function (patch) {
            let target=state;
            patch.path.slice(0,-1).forEach(function (key) {target=target[key];});
            target[patch.path[patch.path.length-1]]=JSON.parse(JSON.stringify(patch.value));
          });
          const before=JSON.stringify(state);
          FB.invalidateRealmCache();
          const actual=FB.eventPeriodEnabled(state,ev)&&FB.checkTrigger(state,ev.trigger,{});
          if (actual!==example.expected) out.push(row.eventId+': case '+index);
          if (before!==JSON.stringify(state)) out.push(row.eventId+': mutated '+index);
        });
      });
      return out;
    },rows);
    expect(faults).toEqual([]);
  });

test('a Medinan household meets the choosing of a leader as neighbors and witnesses',async function ({page},info) {
  await beginBookmark(page,info,'634','medina_household_634');
  await install(page);
  expect(await page.evaluate(offered)).toEqual(['late_choice_hearth_question','late_pledge_absent']);
  expect(await page.evaluate(atTier,0)).toEqual(['late_choice_hearth_question']);
  expect(await page.evaluate(atTier,6)).toEqual([]);
  const settled=await page.evaluate(function () {
    return {texts:['late_choice_hearth_question','late_pledge_absent'].map(choiceText),
      hearth:choiceResolve('late_choice_hearth_question',2),
      pledge:choiceResolve('late_pledge_absent',0)};
  });
  expect(settled.hearth).toMatchObject({gold:1,regard:-1,courtKept:true});
  expect(settled.pledge).toMatchObject({gold:-1,prestige:1,regard:1,courtKept:true});

  // Umar's declared sons already stand as candidates when the seat falls
  // vacant (declared court of the Medinan Caliphate), so the second name
  // appears with the first nomination. The events follow the candidate count.
  const names=function () {
    const s=FB.state;
    return FB.governmentSelection.candidates(s,FB.settlementCountyHolder(s,s.player.provinceId)).length;
  };
  await page.evaluate(function () {choiceVacancy();});
  const declared=await page.evaluate(names);
  expect(declared).toBeGreaterThan(0);
  expect(await page.evaluate(offered)).toEqual(declared>1
    ?['late_choice_messenger','late_choice_stores','late_choice_two_names']
    :['late_choice_messenger','late_choice_stores']);
  await page.evaluate(function () {choiceNominate('arabic','early_islam_634',1);});
  expect(await page.evaluate(names)).toBeGreaterThan(declared);
  expect(await page.evaluate(offered)).toEqual(['late_choice_messenger','late_choice_stores','late_choice_two_names']);
  await page.evaluate(function () {choiceNominate('arabic','early_islam_634',1);});
  expect(await page.evaluate(names)).toBeGreaterThan(declared+1);
  expect(await page.evaluate(offered)).toEqual(['late_choice_messenger','late_choice_stores','late_choice_two_names']);
  const open=await page.evaluate(function () {
    return {texts:['late_choice_messenger','late_choice_stores','late_choice_two_names'].map(choiceText),
      messenger:choiceResolve('late_choice_messenger',0),
      stores:choiceResolve('late_choice_stores',1),
      names:choiceResolve('late_choice_two_names',0)};
  });
  expect(open.messenger).toMatchObject({gold:-1,prestige:1,courtKept:true});
  expect(open.stores).toMatchObject({gold:-1,health:1,regard:-1,courtKept:true});
  expect(open.names).toMatchObject({prestige:-1,regard:1,courtKept:true});
  const texts=settled.texts.concat(open.texts);
  expect(texts).toHaveLength(LATE.length);
  for (const text of texts) {
    expect(text).toContain('leader');
    expect(text).not.toMatch(/\{|\bking\b|\brex\b|throne/i);
  }
});

test('the Medinan ruler is offered none of the household events',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'634',scenario:'umar_634',declaredOpening:true});
  await install(page);
  // The court and its selection are there, so only the ruler's station closes
  // the household events.
  expect(await page.evaluate(function () {
    const s=FB.state;
    return {rules:FB.station.rulesRealm(s.player,s),
      succession:FB.eventViewerGovernment(s).strategies.succession,
      selecting:FB.eventStateReaders.test(s,[{reader:'political_selection',args:{status:'active'}}],{})};
  })).toEqual({rules:true,succession:'crown_election',selecting:true});
  expect(await page.evaluate(offered)).toEqual([]);
});

test('a Toledo household and a seated delegate meet the choosing of a king',async function ({page},info) {
  await beginBookmark(page,info,'711','toledo_household_711');
  await install(page);
  expect(await page.evaluate(offered)).toEqual(['later_choice_hearth_question','later_crown_oath']);
  expect(await page.evaluate(atTier,0)).toEqual(['later_choice_hearth_question']);
  expect(await page.evaluate(atTier,6)).toEqual([]);
  // Later-start copies and Gothic events stay out of the default period starts.
  expect(await page.evaluate(function () {
    const s=JSON.parse(JSON.stringify(FB.state));
    s.start={id:'867',era:'early_medieval'};
    return choiceOpen(s);
  })).toEqual([]);
  const settled=await page.evaluate(function () {
    return {hearth:choiceText('later_choice_hearth_question'),oath:choiceText('later_crown_oath'),
      sworn:choiceResolve('later_crown_oath',0),taught:choiceResolve('later_choice_hearth_question',2)};
  });
  expect(settled.hearth).toContain('throne');
  expect(settled.oath).toContain('king');
  expect(settled.oath).not.toContain('{');
  expect(settled.sworn).toMatchObject({health:-1,prestige:1,regard:1,courtKept:true});
  expect(settled.taught).toMatchObject({gold:1,regard:-1,courtKept:true});

  await page.evaluate(function () {
    choiceVacancy();
    choiceNominate('gothic','catholic',2);choiceNominate('gothic','catholic',2);
  });
  expect(await page.evaluate(offered)).toEqual(['later_choice_messenger','later_choice_stores','later_choice_two_names']);
  const open=await page.evaluate(function () {
    return {texts:['later_choice_messenger','later_choice_stores','later_choice_two_names'].map(choiceText),
      messenger:choiceResolve('later_choice_messenger',2),
      stores:choiceResolve('later_choice_stores',0),
      names:choiceResolve('later_choice_two_names',2)};
  });
  expect(open.texts[0]).toContain('throne');
  expect(open.texts[1]).toContain('king');
  expect(open.texts[2]).toContain('throne');
  expect(open.messenger).toMatchObject({gold:1,prestige:-1,courtKept:true});
  expect(open.stores).toMatchObject({gold:-1,regard:1,courtKept:true});
  expect(open.names).toMatchObject({prestige:1,regard:-1,courtKept:true});

  // Seat the household in one interest, then let the other interest refuse.
  const seated=await page.evaluate(function () {
    const s=FB.state,S=FB.governmentSelection,p=s.player,c=s.chars[p.charId];
    const rid=FB.settlementCountyHolder(s,p.provinceId);
    FB.setPlayerTier(s,2,{attachLiege:false,formTenure:false,stationFarewell:false});
    c.born=s.date.year-30;c.station=2;c.sex='m';c.culture='gothic';c.religion='catholic';
    const members=S.state(s,rid).members;
    const own=members.filter(function (m) {return m.id==='palace_interest';})[0];
    s.localInstitutions[own.principal.id].representativeId=c.id;
    const unrefused=choiceOpen(s).indexOf('later_crown_refusal_recorded');
    const refused=S.apply(s,S.quote(s,rid,{action:'support',
      actor:{kind:'constituency',realmId:rid,id:'clerical_interest'},memberId:'clerical_interest',
      candidateId:S.candidates(s,rid)[0],terms:S.profile(s,rid).terms,withhold:true}));
    return {unrefused:unrefused,refused:!!refused,open:choiceOpen(s)};
  });
  expect(seated.unrefused).toBe(-1);
  expect(seated.refused).toBe(true);
  expect(seated.open).toContain('later_crown_refusal_recorded');
  const reviewed=await page.evaluate(function () {
    const s=FB.state,p=s.player,rid=FB.settlementCountyHolder(s,p.provinceId);
    const ev=FB.eventById('later_crown_refusal_recorded'),ctx=FB.eventContextFor(s,ev,{});
    const quote=FB.eventReviews.quote(s,ev.options[0],ctx);
    if (!quote||!quote.quote.allowed) throw new Error('No recognition review');
    const gold=p.gold,ruler=s.realms[rid].succession.rulerMemberId,owners=JSON.stringify([s.owner,s.holder]);
    const done=FB.resolveEventOption(s,ev,ev.options[0],ctx,{reviewed:quote});
    const vote=FB.governmentSelection.state(s,rid).vacancy.support.palace_interest;
    return {done:!!done,ownVote:!!vote&&vote.principal.id===p.charId,
      forCandidate:!!vote&&vote.candidateId===quote.quote.review.request.candidateId,
      kept:p.gold===gold&&s.realms[rid].succession.rulerMemberId===ruler&&
        JSON.stringify([s.owner,s.holder])===owners};
  });
  expect(reviewed).toEqual({done:true,ownVote:true,forCandidate:true,kept:true});
});
