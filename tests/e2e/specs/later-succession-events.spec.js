'use strict';
const {test,expect} = require('../support/fixture');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const fixture = require('../fixtures/event-packs/public_life.json');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_institutions.js',
  'data/bookmark_1096.js','data/bookmark_1096_scaffold_d.js','data/bookmark_1204.js',
  'data/bookmark_1241.js','data/starts_frederick_1241.js','data/starts.js','data/eras.js',
  'data/systems.js','data/lexicons.js','js/events.js','js/actions.js','js/government_selection.js',
  'js/government_lineage.js','js/government_recognition.js','js/governments.js','js/station.js',
  'js/world.js','js/model.js'
]);
test.describe.configure({mode:'parallel'});

const KIN = ['later_kin_hearth_question','later_kin_messenger','later_kin_stores','later_kin_two_names',
  'later_kin_child_only','later_kin_refusal_recorded'];
const HEIR = ['later_heir_household_oath','later_heir_two_claims','later_heir_vassal_oath','later_heir_ruler_oath'];
// The elective copies are listed to show that no other court is offered both.
const ELECTIVE = ['later_choice_hearth_question','later_choice_messenger','later_choice_stores',
  'later_choice_two_names','later_crown_oath','later_crown_refusal_recorded'];
const KUMBI = 'KIN-1096-farmer-kumbi_district-m-Review';

async function install(page) {
  await page.evaluate(function (ids) {
    FB.game.setPaused(true);
    FB.ui.coachmarkReset();
    delete FB.state.player.flags.tutorial;
    window.heirCopy=function (source) {
      const s=JSON.parse(JSON.stringify(source||FB.state));
      FB.invalidateRealmCache();
      return s;
    };
    // Which of these events the given campaign could be offered now.
    window.heirOpen=function (source) {
      const s=heirCopy(source);
      return ids.filter(function (id) {
        const ev=FB.eventById(id);
        return FB.eventPeriodEnabled(s,ev)&&FB.systemContentEnabled(s,ev)&&
          FB.checkTrigger(s,ev.trigger,{})&&!!FB.eventContextFor(s,ev,{});
      });
    };
    window.heirText=function (id,source) {
      const s=heirCopy(source),ev=FB.eventById(id);
      return FB.eventText(s,s.player.charId,ev,'text',FB.eventContextFor(s,ev,{}));
    };
    // The direction of each change one option makes on a copy. No choice here
    // moves the court's selection, its ruler or territory.
    window.heirResolve=function (id,index,source) {
      const s=heirCopy(source),p=s.player,c=s.chars[p.charId],ev=FB.eventById(id);
      p.gold=100;p.prestige=100;c.health=5;
      const rid=FB.settlementCountyHolder(s,p.provinceId),ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      const other=ctx.participants&&(ctx.participants.neighbor||ctx.participants.witness);
      const vassals=FB.playerVassals(s);
      function regard(kind,key) {return FB.standingOf(s,{kind:kind,id:key});}
      function facts() {
        return {gold:p.gold,prestige:p.prestige,health:c.health,
          regard:other?regard('character',other):0,
          liege:p.liege?regard('realm',p.liege):0,
          vassals:vassals.reduce(function (sum,key) {return sum+regard('realm',key);},0)};
      }
      function court() {
        return JSON.stringify([s.authority.governments[rid],s.realms[rid].succession&&
          s.realms[rid].succession.rulerMemberId,s.owner,s.holder]);
      }
      const before=facts(),held=court();
      if (!FB.resolveEventOption(s,ev,ev.options[index],ctx,{automated:true})) throw new Error(id+' did not resolve');
      const after=facts(),out={};
      Object.keys(after).forEach(function (key) {out[key]=Math.sign(after[key]-before[key]);});
      out.courtKept=court()===held;
      return out;
    };
  },KIN.concat(HEIR,ELECTIVE));
}

function offered() {return heirOpen();}

const rowIds = KIN.concat(HEIR);
const rows = fixture.rows.filter(function (row) {return rowIds.indexOf(row.eventId)>=0;});
test('every succession event has one reader row',function () {
  expect(rows.map(function (row) {return row.eventId;}).sort()).toEqual(rowIds.slice().sort());
});

for (const code of Array.from(new Set(rows.map(function (row) {return row.code;}))))
  test(code+' reader rows hold their passing and failing cases without mutation',async function ({page},info) {
    const own=rows.filter(function (row) {return row.code===code;});
    await startHistoricalGame(page,info,{bookmark:own[0].bookmark,code:code});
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
    },own);
    expect(faults).toEqual([]);
  });

test('a Wagadu household meets the choosing of a leader from the ruling kin',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1096',code:KUMBI});
  await install(page);
  expect(await page.evaluate(offered)).toEqual(['later_kin_hearth_question']);
  expect(await page.evaluate(function () {
    const s=heirCopy();
    s.date.year=1095;
    return heirOpen(s);
  })).toEqual([]);
  const settled=await page.evaluate(function () {
    return {text:heirText('later_kin_hearth_question'),taught:heirResolve('later_kin_hearth_question',2)};
  });
  expect(settled.text).toContain('leader');
  expect(settled.text).not.toContain('{');
  expect(settled.taught).toMatchObject({gold:1,regard:-1,courtKept:true});

  // Two adult relatives with real people, then an ordinary vacancy.
  await page.evaluate(function () {
    const s=FB.state,S=FB.governmentSelection,rid=FB.settlementCountyHolder(s,s.player.provinceId);
    const king=FB.realmRulerCharacterSnapshot(s,rid);
    [18,17].forEach(function (age) {
      const child=FB.makeCharacter(s,{name:'Royal relative',sex:'m',born:s.date.year-age,culture:king.culture,
        religion:king.religion,dyn:king.dyn,fatherId:king.id,station:1});
      king.childrenIds.push(child.id);
      FB.registerRoyalBirth(s,child,king,null);
    });
    if (!S.apply(s,S.quote(s,rid,{action:'open',actor:{kind:'realm',id:rid},cause:'abdication'})))
      throw new Error('No lawful vacancy');
    FB.realmHeldCounties(s,rid).forEach(function (pid) {FB.setCountySupport(s,pid,40);});
  });
  expect(await page.evaluate(offered)).toEqual(['later_kin_messenger','later_kin_stores','later_kin_two_names']);
  const open=await page.evaluate(function () {
    return {texts:['later_kin_messenger','later_kin_stores','later_kin_two_names'].map(function (id) {return heirText(id);}),
      messenger:heirResolve('later_kin_messenger',1),stores:heirResolve('later_kin_stores',0),
      names:heirResolve('later_kin_two_names',0)};
  });
  for (const text of open.texts) {
    expect(text).toContain('leader');
    expect(text).not.toMatch(/\{|throne/);
  }
  expect(open.messenger).toMatchObject({health:-1,courtKept:true});
  expect(open.stores).toMatchObject({gold:-1,regard:1,courtKept:true});
  expect(open.names).toMatchObject({prestige:-1,regard:1,courtKept:true});

  // Only underage relatives leave no adult to name.
  const young=await page.evaluate(function () {
    const s=heirCopy(),rid=FB.settlementCountyHolder(s,s.player.provinceId),tree=s.realms[rid].succession;
    Object.keys(tree.members).forEach(function (id) {
      const m=tree.members[id];
      if (id===tree.rulerMemberId) return;
      m.born=s.date.year-8;
      if (m.charId&&s.chars[m.charId]) s.chars[m.charId].born=m.born;
    });
    return {open:heirOpen(s),text:heirText('later_kin_child_only',s),
      watch:heirResolve('later_kin_child_only',1,s)};
  });
  expect(young.open).toEqual(['later_kin_messenger','later_kin_stores','later_kin_child_only']);
  expect(young.text).toContain('children');
  expect(young.text).not.toContain('{');
  expect(young.watch).toMatchObject({health:-1,regard:1,courtKept:true});

  // The local households refuse. A household without a voice cannot give one.
  const refused=await page.evaluate(function () {
    const s=FB.state,S=FB.governmentSelection,rid=FB.settlementCountyHolder(s,s.player.provinceId);
    const done=S.apply(s,S.quote(s,rid,{action:'support',
      actor:{kind:'constituency',realmId:rid,id:'county_household_interest'},memberId:'county_household_interest',
      candidateId:S.candidates(s,rid)[0],terms:S.profile(s,rid).terms,withhold:true}));
    if (!done) throw new Error('No local refusal');
    const copy=heirCopy(),ev=FB.eventById('later_kin_refusal_recorded');
    const quote=FB.eventReviews.quote(copy,ev.options[0],FB.eventContextFor(copy,ev,{}));
    return {open:heirOpen(),text:heirText('later_kin_refusal_recorded'),
      voiceless:!(quote&&quote.quote.allowed),quiet:heirResolve('later_kin_refusal_recorded',2)};
  });
  expect(refused.open).toContain('later_kin_refusal_recorded');
  expect(refused.text).not.toContain('{');
  expect(refused.voiceless).toBe(true);
  expect(refused.quiet).toMatchObject({gold:0,prestige:0,health:0,courtKept:true});

  // The outgoing ruler's kin voice, held without a realm, can be reviewed.
  const reviewed=await page.evaluate(function () {
    const s=FB.state,p=s.player,rid=FB.settlementCountyHolder(s,p.provinceId);
    p.charId=FB.realmRulerCharacterSnapshot(s,rid).id;
    FB.invalidateRealmCache();
    const ev=FB.eventById('later_kin_refusal_recorded'),ctx=FB.eventContextFor(s,ev,{});
    const quote=FB.eventReviews.quote(s,ev.options[0],ctx);
    if (!quote||!quote.quote.allowed) throw new Error('No recognition review '+JSON.stringify(quote&&quote.quote));
    const gold=p.gold,ruler=s.realms[rid].succession.rulerMemberId,owners=JSON.stringify([s.owner,s.holder]);
    const done=FB.resolveEventOption(s,ev,ev.options[0],ctx,{reviewed:quote});
    const support=FB.governmentSelection.state(s,rid).vacancy.support;
    const own=support.royal_kin_interest;
    return {done:!!done,forCandidate:!!own&&own.candidateId===quote.quote.review.request.candidateId,
      otherKept:support.county_household_interest.candidateId===null,
      kept:p.gold===gold&&s.realms[rid].succession.rulerMemberId===ruler&&
        JSON.stringify([s.owner,s.holder])===owners};
  });
  expect(reviewed).toEqual({done:true,forCandidate:true,otherKept:true,kept:true});
});

test('a household under a hereditary lord is asked about the heir',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1096',code:'PACK-1096-farmer-verdun-m-Reader'});
  await install(page);
  expect(await page.evaluate(offered)).toEqual(['later_heir_household_oath','later_heir_two_claims']);
  const closed=await page.evaluate(function () {
    const serf=heirCopy();
    serf.player.tier=0;
    const early=heirCopy();
    early.start={id:'1066',era:'high_medieval'};
    return {serf:heirOpen(serf),early:heirOpen(early)};
  });
  expect(closed).toEqual({serf:['later_heir_two_claims'],early:[]});
  const result=await page.evaluate(function () {
    return {texts:['later_heir_household_oath','later_heir_two_claims'].map(function (id) {return heirText(id);}),
      options:['later_heir_household_oath','later_heir_two_claims'].map(function (id) {
        return FB.eventById(id).options.length;}),
      sworn:heirResolve('later_heir_household_oath',0),silent:heirResolve('later_heir_two_claims',2)};
  });
  for (const text of result.texts) expect(text).not.toContain('{');
  expect(result.options).toEqual([3,3]);
  expect(result.sworn).toMatchObject({health:-1,prestige:1,regard:1,courtKept:true});
  expect(result.silent).toMatchObject({prestige:1,regard:-1,courtKept:true});
});

test('a landholder is asked to swear to the ruler’s heir',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1204',code:'WORKS-1204-baron-london-m-Reader'});
  await install(page);
  expect(await page.evaluate(offered)).toEqual(['later_heir_vassal_oath']);
  expect(await page.evaluate(function () {
    const s=heirCopy();
    s.player.liege=null;
    return heirOpen(s);
  })).toEqual([]);
  const result=await page.evaluate(function () {
    return {text:heirText('later_heir_vassal_oath'),sworn:heirResolve('later_heir_vassal_oath',0),
      away:heirResolve('later_heir_vassal_oath',2)};
  });
  expect(result.text).not.toContain('{');
  expect(result.sworn).toMatchObject({health:-1,prestige:1,liege:1,courtKept:true});
  expect(result.away).toMatchObject({prestige:1,liege:-1,courtKept:true});
});

test('a ruler with a young child may have oaths sworn for an heir',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1241',scenario:'frederick_1241',declaredOpening:true});
  await install(page);
  // Stage the child directly: first none under thirteen, then one.
  expect(await page.evaluate(function () {
    const s=FB.state,me=s.chars[s.player.charId];
    me.childrenIds=me.childrenIds.filter(function (id) {
      return !s.chars[id]||FB.ageOf(s.chars[id],s.date.year)>=13;
    });
    return {vassals:FB.playerVassals(s).length>0,open:heirOpen()};
  })).toEqual({vassals:true,open:[]});
  await page.evaluate(function () {
    const s=FB.state,me=s.chars[s.player.charId];
    const child=FB.makeCharacter(s,{name:'Young child',sex:'f',born:s.date.year-4,
      culture:me.culture,religion:me.religion,dyn:me.dyn,station:me.station});
    me.childrenIds.push(child.id);
  });
  expect(await page.evaluate(offered)).toEqual(['later_heir_ruler_oath']);
  const result=await page.evaluate(function () {
    return {text:heirText('later_heir_ruler_oath'),feast:heirResolve('later_heir_ruler_oath',0),
      demand:heirResolve('later_heir_ruler_oath',1)};
  });
  expect(result.text).not.toContain('{');
  expect(result.feast).toMatchObject({gold:-1,prestige:1,vassals:1,courtKept:true});
  expect(result.demand).toMatchObject({prestige:1,vassals:-1,courtKept:true});
});
