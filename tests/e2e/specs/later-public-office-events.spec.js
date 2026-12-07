'use strict';
const {test,expect} = require('../support/fixture');
const {beginBookmark} = require('../support/game/bookmark-acceptance');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const fixture = require('../fixtures/event-packs/public_life.json');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_institutions.js',
  'data/government_rollout.js','data/aristocratic_courts.js','data/systems.js',
  'data/bookmark_711.js','data/bookmark_800.js','data/bookmark_1096_scaffold_b.js',
  'js/events.js','js/schema.js','js/authority.js','js/government_administration.js',
  'js/government_recognition.js','js/governments.js','js/systems.js','js/treasury.js'
]);
test.describe.configure({mode:'parallel'});

const serving = ['later_office_private_seal','later_office_assessment_hearing',
  'later_office_collection_share','later_office_muster_names','later_office_rival_complaint'];
const all = serving.concat(['later_office_arrears_short','later_office_arrears_in_hand',
  'later_office_seal_questioned','later_office_seal_ended','later_office_next_reign']).sort();

/* Move the household to a county the court holds directly and appoint it
   through the court's own quote. Every case then works on a detached copy. */
async function commission(page,info,bookmark,realm) {
  await beginBookmark(page,info,bookmark);
  await page.evaluate(function (rid) {
    FB.game.setPaused(true);
    const s=FB.state,p=s.player,c=s.chars[p.charId];
    const county=[s.realms[rid].capital].concat(Object.keys(s.holder)).filter(function (id) {
      return FB.settlementCountyHolder(s,id)===rid;
    })[0];
    if (!county) throw new Error('The court holds no county directly.');
    FB.setPlayerTier(s,2,{attachLiege:false,formTenure:false,stationFarewell:false});
    p.provinceId=county;p.liege=rid;p.travel=null;p.gold=1000;p.prestige=1000;
    c.homeProvinceId=county;c.born=s.date.year-30;delete c.unfree;
    FB.SKILLS.forEach(function (skill) {c.skills[skill]=20;});
    function person(name) {
      const made=FB.makeCharacter(s,{name:name,sex:'m',culture:c.culture,religion:c.religion,
        born:s.date.year-30,station:1,traits:[]});
      made.homeProvinceId=county;
      FB.SKILLS.forEach(function (skill) {made.skills[skill]=20;});
      return made.id;
    }
    s.roles.friend=person('Friend');s.roles.rival=person('Rival');
    // Only this county's incumbents make way; other courts and counties stay.
    s.authority.appointments=s.authority.appointments.filter(function (r) {
      return !(r.institutionId===rid&&r.scope.kind==='county'&&r.scope.id===county);
    });
    s.realms[rid].treasury.gold=1000;
    function appoint(state,holderId,officeId) {
      const quote=FB.publicAppointmentQuote(state,{kind:'realm',id:rid},{institutionId:rid,officeId:officeId,
        holderId:holderId,provinceId:county,scope:{kind:'county',id:county}});
      if (!FB.publicAppoint(state,quote)) throw new Error('Appointment refused: '+quote.reason);
    }
    appoint(s,p.charId,FB.administrationProfile(s,rid).governor);
    const colleague=person('Colleague');
    window.OFFICE={rid:rid,county:county,colleague:colleague};
    window.officeCopy=function () {return JSON.parse(JSON.stringify(FB.state));};
    window.officeRow=function (state) {
      return state.authority.appointments.filter(function (r) {
        return r.holder.id===state.player.charId&&r.institutionId===rid&&r.publicTerms;
      })[0];
    };
    window.officeColleague=function (state) {
      appoint(state,colleague,FB.administrationProfile(state,rid).fiscal);
    };
    window.officeEligible=function (state,id) {
      const copy=JSON.parse(JSON.stringify(state)),ev=FB.eventById(id);
      return FB.eventPeriodEnabled(copy,ev)&&FB.systemContentEnabled(copy,ev)&&
        FB.checkTrigger(copy,ev.trigger,{})&&!!FB.eventContextFor(copy,ev,{});
    };
  },realm);
}

test('the shared public life rows for the office events hold on detached states',async function ({page},info) {
  const rows=fixture.rows.filter(function (row) {return all.indexOf(row.eventId)>=0;});
  expect(rows.map(function (row) {return row.eventId;}).sort()).toEqual(all);
  await startHistoricalGame(page,info,{bookmark:'800',code:rows[0].code});
  const result=await page.evaluate(function (rows) {
    const original=JSON.stringify(FB.state);
    return rows.map(function (row) {
      const ev=FB.eventById(row.eventId);
      return {id:row.eventId,
        readers:ev.trigger.state.map(function (call) {return call.reader;}).sort(),
        actual:row.cases.map(function (example) {
          const state=JSON.parse(original);
          example.patches.forEach(function (change) {
            let target=state;
            change.path.slice(0,-1).forEach(function (key) {target=target[key];});
            target[change.path[change.path.length-1]]=JSON.parse(JSON.stringify(change.value));
          });
          return FB.eventPeriodEnabled(state,ev)&&FB.checkTrigger(state,ev.trigger,{});
        })};
    });
  },rows);
  expect(result).toEqual(rows.map(function (row) {
    return {id:row.eventId,readers:row.readers.slice().sort(),
      actual:row.cases.map(function (example) {return example.expected;})};
  }));
});

test('each later office event has an eligible and an ineligible commission state',async function ({page},info) {
  await commission(page,info,'800','byzantium');
  const result=await page.evaluate(function () {
    function state(change) {const s=officeCopy();if (change) change(s);return s;}
    const active=state();
    const colleague=state(officeColleague);
    const removed=state(function (s) {officeRow(s).status='removed';});
    const contested=state(function (s) {officeRow(s).status='contested';});
    const short=state(function (s) {officeRow(s).publicTerms.arrears=50;s.player.gold=1;});
    const inHand=state(function (s) {officeRow(s).publicTerms.arrears=50;s.player.gold=100;});
    const cases={
      later_office_private_seal:[active,removed],
      later_office_assessment_hearing:[active,removed],
      later_office_collection_share:[active,inHand],
      later_office_arrears_short:[short,inHand],
      later_office_arrears_in_hand:[inHand,short],
      later_office_seal_questioned:[contested,active],
      later_office_seal_ended:[removed,active],
      later_office_next_reign:[colleague,removed],
      later_office_muster_names:[active,contested],
      later_office_rival_complaint:[active,removed]
    };
    const out={};
    Object.keys(cases).forEach(function (id) {
      out[id]=cases[id].map(function (s) {return officeEligible(s,id);});
    });
    return {out:out,declared:FBDATA.events.filter(function (ev) {
      return ev.id.indexOf('later_office_')===0&&ev.pack==='later_life';
    }).map(function (ev) {return ev.id;}).sort()};
  });
  expect(result.declared).toEqual(all);
  expect(Object.keys(result.out).sort()).toEqual(all);
  for (const id of all) expect([id].concat(result.out[id])).toEqual([id,true,false]);
});

test('each later office event resolves a choice through the ordinary owners',async function ({page},info) {
  await commission(page,info,'800','byzantium');
  const result=await page.evaluate(function () {
    function resolve(id,index,change) {
      const s=officeCopy();if (change) change(s);
      const ev=FB.eventById(id),option=ev.options[index],ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      const me=s.chars[s.player.charId];
      function facts() {
        const row=officeRow(s);
        return {gold:s.player.gold,prestige:s.player.prestige,health:me.health===undefined?8:me.health,
          status:row&&row.status,arrears:row&&row.publicTerms.arrears,remittance:row&&row.publicTerms.remittance};
      }
      const before=facts();
      let meta={automated:true};
      if (option.review) {
        const quote=FB.eventReviews.quote(s,option,ctx);
        if (!quote||!quote.quote.allowed) throw new Error(id+' review unavailable: '+(quote&&quote.quote.reason));
        meta={reviewed:quote};
      }
      if (!FB.resolveEventOption(s,ev,option,ctx,meta)) throw new Error(id+' did not resolve');
      const votes=s.authority.governments[OFFICE.rid].recognition||{};
      return {before:before,after:facts(),voted:Object.keys(votes).some(function (key) {
        return votes[key].principal.id===s.player.charId;
      })};
    }
    const owing=function (s) {officeRow(s).publicTerms.arrears=50;s.player.gold=100;};
    return {
      seal:resolve('later_office_private_seal',2),
      hearing:resolve('later_office_assessment_hearing',1),
      share:resolve('later_office_collection_share',2),
      short:resolve('later_office_arrears_short',1,function (s) {officeRow(s).publicTerms.arrears=50;s.player.gold=1;}),
      repay:resolve('later_office_arrears_in_hand',0,owing),
      questioned:resolve('later_office_seal_questioned',1,function (s) {officeRow(s).status='contested';}),
      ended:resolve('later_office_seal_ended',2,function (s) {officeRow(s).status='removed';}),
      reign:resolve('later_office_next_reign',2,function (s) {
        officeColleague(s);
        const R=FB.governmentRecognition;
        if (!R.nominate(s,R.nominationQuote(s,{kind:'realm',id:OFFICE.rid},OFFICE.rid,OFFICE.colleague)))
          throw new Error('Nomination refused');
      }),
      muster:resolve('later_office_muster_names',0),
      complaint:resolve('later_office_rival_complaint',2)
    };
  });
  expect(result.seal.after.prestige).toBeGreaterThan(result.seal.before.prestige);
  expect(result.hearing.after.gold).toBeLessThan(result.hearing.before.gold);
  expect(result.share.before.remittance).toBe(1);
  expect(result.share.after.remittance).toBe(0.75);
  expect(result.short.after.gold).toBeGreaterThan(result.short.before.gold);
  expect(result.short.after.arrears).toBe(50);
  expect(result.repay.after.arrears).toBe(0);
  expect(result.repay.before.gold-result.repay.after.gold).toBe(50);
  expect(result.questioned.after.gold).toBeLessThan(result.questioned.before.gold);
  expect(result.questioned.after.status).toBe('contested');
  expect(result.ended.after.status).toBe('active');
  expect(result.reign.before.status).toBe('active');
  expect(result.reign.voted).toBe(true);
  expect(result.muster.after.health).toBeLessThan(result.muster.before.health);
  expect(result.complaint.after.prestige).toBeGreaterThan(result.complaint.before.prestige);
});

for (const court of [
  {bookmark:'711',realm:'byzantium_711',reaffirms:true},
  {bookmark:'711',realm:'umayyad_711',reaffirms:false},
  {bookmark:'800',realm:'abbasid',reaffirms:false},
  {bookmark:'1096',realm:'byzantium_1096',reaffirms:true}
]) test(court.bookmark+' '+court.realm+' officers receive the events and other courts and dates do not',async function ({page},info) {
  await commission(page,info,court.bookmark,court.realm);
  const result=await page.evaluate(function (input) {
    const s=FB.state,rid=OFFICE.rid;
    const active=input.serving.filter(function (id) {return officeEligible(s,id);});
    const colleague=officeCopy();officeColleague(colleague);
    const reign=officeEligible(colleague,'later_office_next_reign');
    const succeeded=officeCopy();
    succeeded.realms[rid].ruler.generation=FB.realmRulerGeneration(succeeded,rid)+1;
    const questioned=officeEligible(succeeded,'later_office_seal_questioned');
    function closed(change) {
      const copy=JSON.parse(JSON.stringify(colleague));change(copy);
      return input.all.filter(function (id) {return officeEligible(copy,id);});
    }
    // A court that decides its succession by royal recognition fails the guard
    // on the succession event, without naming any form in the event itself.
    const guard={state:FB.eventById('later_office_next_reign').trigger.state.filter(function (row) {
      return row.reader==='royal_recognition';
    })};
    const royal=officeCopy();
    royal.authority.governments[rid]={formId:'aristocratic_monarchy',sinceTurn:0,aristocracy:{interests:[]}};
    return {active:active,reign:reign,questioned:questioned,
      territorial:closed(function (copy) {copy.authority.governments[rid]={formId:'territorial',sinceTurn:0};}),
      early:closed(function (copy) {copy.start={id:'867',era:'early_medieval'};}),
      late:closed(function (copy) {copy.start={id:'1066',era:'high_medieval'};}),
      guardOpen:FB.checkTrigger(s,guard,{}),guardRoyal:FB.checkTrigger(royal,guard,{})};
  },{serving:serving,all:all});
  expect(result.active).toEqual(serving);
  expect(result.reign).toBe(true);
  expect(result.questioned).toBe(court.reaffirms);
  expect(result.territorial).toEqual([]);
  expect(result.early).toEqual([]);
  expect(result.late).toEqual([]);
  expect(result.guardOpen).toBe(true);
  expect(result.guardRoyal).toBe(false);
});
