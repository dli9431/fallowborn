'use strict';
const {test,expect}=require('../support/fixture');
const {openGame}=require('../support/game/navigation');
const {openGameWithMods}=require('../support/game/stored-mod');
const {beginBookmarkFromTitle}=require('../support/game/bookmark-acceptance');
const {startParityGame}=require('../support/game/parity');
const {dependsOnRuntime}=require('../support/runtime-dependencies');
const harbor=require('../fixtures/authoring/captain-loyalty-harbor.json');
const dune=require('../fixtures/authoring/captain-loyalty-dune.json');

dependsOnRuntime(__filename,['index.html','css/style.css','data/mobile_confederations.js','data/technology.js',
  'data/bookmark_1241_operations.js','data/starts_1241.js','data/starts_mobile_leaders.js',
  'js/mobile_columns.js','js/mobile_confederations.js','js/mobile_command.js','js/mobile_camps.js','js/mobile_guard.js',
  'js/ui_mobile.js','js/ui_misc.js','js/armies.js','js/fortifications.js','js/authority.js','js/population.js',
  'js/market.js','js/mods.js','js/schema.js','js/save.js','js/save_v4.js','js/government_selection.js',
  'js/day_phases.js','js/main.js','js/actions.js','js/util.js']);

test.describe.configure({mode:'parallel'});

const BATU='mongol_western_command_1241';

/* Each imported example starts from its household; the following's own AI
   stays on its current season unless a case lets it review. */
async function start(page,info,input,prefix) {
  await openGameWithMods(page,info,input);
  await page.waitForFunction(function (prefix) {return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks[prefix+'_world'];},prefix);
  await beginBookmarkFromTitle(page,prefix+'_world',prefix+'_household');
  await page.evaluate(function () {
    const M=FB.mobile,rid=FB.campaignBookmark(FB.state).realms.find(function (r) {return r.mobile;}).id;
    const first=M.row(FB.state,rid),captainId=first.columns.entries.find(function (c) {return c.commanderId!==first.leaderId;}).id;
    window.captainTest={rid:rid,
      row:function () {return M.row(FB.state,rid);},
      column:function () {return this.row().columns.entries.find(function (c) {return c.id===captainId;});},
      leaderColumn:function () {const r=this.row();return r.columns.entries.find(function (c) {return c.commanderId===r.leaderId;});},
      host:function (c) {return FB.state.armies.find(function (a) {return a.id===c.hostId;}) || null;},
      read:function () {return M.captainLoyalty(FB.state,rid,captainId);},
      leader:function () {return {kind:'character',id:this.row().leaderId};},
      review:function (action,terms,actor) {return M.reviewColumns(FB.state,{realmId:rid,action:action,terms:terms,actor:actor || this.leader()});},
      // Stages one mobile day at the given turn; the date follows the turn.
      day:function (turn) {
        const s=FB.state;s.date=FB.dateAtTurn(s,turn);s.turn=turn;this.row().lastAI=Math.floor(turn/90);M.day(s);
      },
      // Ordinary lawful access at camp, offered by the command and accepted by the local holder.
      access:function () {
        const s=FB.state,at=M.migration(s,rid).at,terms={kind:'access',partnerId:s.holder[at],countyIds:[at],
          capacity:Math.floor(s.population.counties[at].count*0.15),allowRecruit:true,price:0,duration:270};
        if (!M.commit(s,M.review(s,{realmId:rid,action:'offer',terms:terms,actor:{kind:'realm',id:rid}}))) throw new Error('Access offer refused');
        const a=this.row().agreements.slice(-1)[0];
        if (!M.commit(s,M.review(s,{realmId:rid,action:'accept',terms:{agreementId:a.id},actor:{kind:'realm',id:a.partnerId}}))) throw new Error('Access refused');
        return M.provisioningAccess(s,rid,at);
      },
      conserved:function () {
        const s=FB.state,a=this.row().accounting;
        return a.initial+a.arrivals-a.dead-a.settled-a.dispersed===M.total(s,rid);
      }
    };
  });
}

test('captain policies validate purely and reject unsafe numbers',async function ({page},info) {
  await openGame(page,info);
  const result=await page.evaluate(function (inputs) {
    const before=JSON.stringify([FBDATA.mobileProfiles,FB.state,FB.getRngState(),FB.getUidCounter()]);
    const bad=[function (p) {p.initial=101;},function (p) {p.bands={strained:20,lowest:40};},function (p) {p.waitDays=0;},
      function (p) {p.readiness=1;},function (p) {p.hunger={days:0,loyalty:-1};},function (p) {p.defeat=3;},
      function (p) {p.schema=2;},function (p) {p.defectTo='enemy';}].map(function (edit) {
      const d=JSON.parse(JSON.stringify(inputs[0]));edit(d.mobileProfiles.harbor_compact.captainPolicy);return FB.mods.validate(d).length>0;
    });
    return {valid:inputs.map(function (d) {return FB.mods.validate(d);}),native:FB.mobile.validateProfiles(),bad:bad,
      pure:before===JSON.stringify([FBDATA.mobileProfiles,FB.state,FB.getRngState(),FB.getUidCounter()]),
      technology:FBDATA.techImpactReviews.features.mobile_captain_loyalty.mode};
  },[harbor,dune]);
  expect(result).toEqual({valid:[[],[]],native:[],bad:Array(8).fill(true),pure:true,technology:'none'});
});

/* The same receipt, victory, defeat, outside change and hungry season give
   each imported policy its own numbers, band, readiness and request. */
const CAUSES={
  harbor:{input:harbor,initial:30,band:'strained',readiness:0.2,penalty:0.2,values:[34,39,30,32,18],season:'lowest',
    causes:['shared_receipt','victory','defeat','council_focus','hunger','idleness'],request:{turn:90,refused:false,dueTurn:120}},
  dune:{input:dune,initial:45,band:'steady',readiness:0,penalty:0,values:[51,61,49,51,48],season:'steady',
    causes:['shared_receipt','victory','defeat','council_focus','hunger'],request:null}
};
for (const prefix of Object.keys(CAUSES)) {
  test(prefix+' declared causes move loyalty, a strained host loses readiness and the lowest band asks at the season',async function ({page},info) {
    const expected=CAUSES[prefix];
    await start(page,info,expected.input,prefix);
    const result=await page.evaluate(function () {
      const C=captainTest,s=FB.state,M=FB.mobile,rid=C.rid,c=C.column(),host=C.host(c),lead=C.host(C.leaderColumn());
      const before=JSON.stringify(s),fresh=M.captainLoyalty(s,rid,c.id);
      const pure=before===JSON.stringify(s) && c.loyalty===undefined;
      const penalty=FB.fortBattleBonus(s,host.at,lead)-FB.fortBattleBonus(s,host.at,host);
      const values=[];
      M.recordReceipt(s,rid,'raid','captain-test',12,0);values.push(C.read().value);
      M.cohesionBattle(s,[host],true);values.push(C.read().value);
      M.cohesionBattle(s,[host],false);values.push(C.read().value);
      // Another owner changes loyalty through the one change function with its own cause.
      M.changeCaptainLoyalty(s,rid,c.id,2,'council_focus');values.push(C.read().value);
      host.mobileFood=0;C.day(90);
      const season=C.read();values.push(season.value);
      return {initial:fresh.value,band:fresh.band,readiness:fresh.readiness,penalty:Math.round(penalty*1000)/1000,pure:pure,
        values:values,causes:season.reasons.map(function (x) {return x.cause;}),season:season.band,request:season.request,
        leader:M.columnReadiness(s,lead),valid:M.validate(s)};
    });
    expect(result).toEqual({initial:expected.initial,band:expected.band,readiness:expected.readiness,penalty:expected.penalty,pure:true,
      values:expected.values,causes:expected.causes,season:expected.season,request:expected.request,leader:0,valid:true});
  });
}

test('harbor answers: raw replacement stays blocked, the AI leader folds the column back and the leader can reassign it',async function ({page},info) {
  await start(page,info,harbor,'harbor');
  const result=await page.evaluate(function () {
    const C=captainTest,M=FB.mobile,rid=C.rid,id=C.column().id;
    let s=FB.state;
    const captainId=C.column().commanderId,name=s.chars[captainId].name;
    M.changeCaptainLoyalty(s,rid,id,-10,'defeat');C.day(90);
    const pending=C.read(),urgent=FB.ui.mobileCommandModel(rid).urgent;
    const raw=[C.review('assign',{columnId:id,candidateId:C.row().leaderId}),C.review('merge',{columnId:C.leaderColumn().id,otherColumnId:id}),
      C.review('demuster',{columnId:id})].map(function (q) {return q.review.reason;});
    const wrong=[C.review('relieve',{columnId:id,intoCamp:true},{kind:'character',id:captainId}),
      C.review('request_recall',{columnId:id,intoCamp:true}),C.review('relieve',{columnId:C.leaderColumn().id,intoCamp:true})]
      .map(function (q) {return q.review.reason;});
    const base=FB.save.serialize();
    // The AI leader reviews an open request on the tenth day after it.
    C.day(99);
    const waited=!!C.read().request;
    const people=M.total(s,rid);
    C.day(100);
    const folded={status:C.column().status,loyalty:C.column().loyalty===undefined,
      member:C.row().members.some(function (m) {return m.principal.id===captainId;}),
      men:C.host(C.leaderColumn()).men,people:M.total(s,rid)===people && C.conserved(),valid:M.validate(s)};
    FB.save.restore(JSON.parse(base));s=FB.state;
    const q=C.review('relieve',{columnId:id,candidateId:C.row().leaderId}),committed=M.commit(s,q),repeat=!M.commit(s,q);
    const after=FB.ui.mobileCommandModel(rid).urgent;
    const reassigned={allowed:q.review.allowed,inner:q.review.relief.action,standing:q.review.standing===undefined,committed:committed,
      repeat:repeat,commander:C.column().commanderId===C.row().leaderId,schema:C.row().columns.schema,loyalty:C.column().loyalty===undefined,
      member:C.row().members.some(function (m) {return m.principal.id===captainId;}),urgent:!!after && after.indexOf('relieved')>=0,
      valid:M.validate(s)};
    return {value:pending.value,band:pending.band,request:pending.request,named:urgent.indexOf(name+' asks to be relieved of ')===0,
      days:urgent.indexOf('Days left to answer: 30.')>0,raw:raw,wrong:wrong,waited:waited,folded:folded,reassigned:reassigned};
  });
  expect(result).toEqual({value:14,band:'lowest',request:{turn:90,refused:false,dueTurn:120},named:true,days:true,
    raw:['captain_request','captain_request','captain_request'],wrong:['command','no_superior','relief_request'],waited:true,
    folded:{status:'retired',loyalty:true,member:true,men:160,people:true,valid:true},
    reassigned:{allowed:true,inner:'assign',standing:true,committed:true,repeat:true,commander:true,schema:2,loyalty:true,
      member:true,urgent:false,valid:true}});
});

test('a refused harbor captain without lawful access at camp stays with the column suspended until loyalty recovers',async function ({page},info) {
  await start(page,info,harbor,'harbor');
  const result=await page.evaluate(function () {
    const C=captainTest,M=FB.mobile,rid=C.rid,s=FB.state,c=C.column(),r=C.row(),leaderId=r.leaderId;
    M.changeCaptainLoyalty(s,rid,c.id,-10,'defeat');C.day(90);
    const refuse=C.review('refuse_relief',{columnId:c.id}),refused=M.commit(s,refuse);
    const again=C.review('refuse_relief',{columnId:c.id}).review.reason,afterRefusal=C.read();
    const people=M.total(s,rid);
    C.day(91);C.day(95);
    const blocked=C.read().blocked,effective=M.columnSnapshot(s,rid).entries.find(function (e) {return e.id===c.id;}).effective;
    const orders=[C.review('march',{columnId:c.id,countyId:C.host(c).at},{kind:'character',id:c.commanderId}),
      C.review('assign',{columnId:c.id,candidateId:leaderId})].map(function (q) {return q.review.reason;});
    const relief=C.review('relieve',{columnId:c.id,candidateId:leaderId}).review.allowed;
    const urgent=FB.ui.mobileCommandModel(rid).urgent;
    const stayed={members:r.members.length,status:c.status,people:M.total(s,rid)===people,host:!!C.host(c)};
    const value=M.changeCaptainLoyalty(s,rid,c.id,20,'council_focus'),recovered=C.read();
    C.day(96);
    return {cost:refuse.review.loyalty,refused:refused,again:again,value:afterRefusal.value,due:afterRefusal.departureDue,
      dueTurn:afterRefusal.request.dueTurn,blocked:blocked,effective:effective,orders:orders,relief:relief,
      urgent:urgent.indexOf('departure is blocked')>=0,stayed:stayed,recovered:{value:value,band:recovered.band,request:recovered.request,
        blocked:recovered.blocked,effective:M.columnSnapshot(s,rid).entries.find(function (e) {return e.id===c.id;}).effective,
        members:r.members.length},conserved:C.conserved(),valid:M.validate(s)};
  });
  expect(result).toEqual({cost:-6,refused:true,again:'relief_request',value:8,due:true,dueTurn:90,blocked:{turn:91,reason:'access'},
    effective:false,orders:['command','command'],relief:true,urgent:true,stayed:{members:2,status:'active',people:true,host:true},
    recovered:{value:28,band:'strained',request:null,blocked:null,effective:true,members:2},conserved:true,valid:true});
});

test('a refused dune captain leaves with the column through the ordinary departure review',async function ({page},info) {
  await start(page,info,dune,'dune');
  const result=await page.evaluate(function () {
    const C=captainTest,M=FB.mobile,rid=C.rid,s=FB.state,c=C.column(),r=C.row(),at=M.migration(s,rid).at;
    M.changeCaptainLoyalty(s,rid,c.id,-35,'defeat');C.day(90);
    const refuse=C.review('refuse_relief',{columnId:c.id}),refused=M.commit(s,refuse),value=C.read().value;
    // The command declares leave, but the captain's departure is reviewed the same way without it.
    const access=C.access();
    const departing=r.members.find(function (m) {return m.principal.id===c.commanderId;}),host=C.host(c);
    const leaving=departing.civilians.concat(departing.reserve).reduce(function (n,x) {return n+x.count;},0)+host.men;
    const local=s.population.counties[at].count,stock=FB.marketProvisionSnapshot(s,at).stock,captainId=c.commanderId;
    const armies=s.armies.length,wars=JSON.stringify(s.wars),realms=Object.keys(s.realms).length;
    C.day(91);
    return {cost:refuse.review.loyalty,refused:refused,value:value,access:access,members:r.members.length,status:c.status,
      loyalty:c.loyalty,former:c.commanderId===captainId,settled:s.population.counties[at].count-local===leaving,host:!C.host(c),
      armies:s.armies.length===armies-1,wars:JSON.stringify(s.wars)===wars,realms:Object.keys(s.realms).length===realms,
      market:FB.marketProvisionSnapshot(s,at).stock>stock,conserved:C.conserved(),valid:M.validate(s)};
  });
  expect(result).toEqual({cost:-15,refused:true,value:0,access:true,members:1,status:'retired',loyalty:{departed:91},former:true,
    settled:true,host:true,armies:true,wars:true,realms:true,market:true,conserved:true,valid:true});
});

test('a harbor save made without captain loyalty loads and plays into a season',async function ({page},info) {
  await start(page,info,harbor,'harbor');
  const result=await page.evaluate(function () {
    const C=captainTest,M=FB.mobile;
    C.row().columns.entries.forEach(function (e) {delete e.loyalty;});
    const old=FB.save.serialize();
    FB.save.restore(JSON.parse(old));
    let s=FB.state;
    const restored=M.validate(s),read=C.read().value,absent=C.column().loyalty===undefined;
    s.date=FB.dateAtTurn(s,89);s.turn=89;C.row().lastAI=1;
    FB.game.passDay({deferUi:true});
    s=FB.state;
    const created=JSON.parse(JSON.stringify(C.column().loyalty));
    FB.save.restore(JSON.parse(FB.save.serialize()));
    return {restored:restored,read:read,absent:absent,turn:FB.state.turn,created:created,
      kept:JSON.stringify(C.column().loyalty)===JSON.stringify(created),valid:M.validate(FB.state)};
  });
  expect(result).toEqual({restored:true,read:30,absent:true,turn:90,created:{value:30,gainTurn:90,reasons:[]},kept:true,valid:true});
});

test('dune recall by the commissioning superior, the longer wait before an unanswered departure, and recovery from a blocked one',async function ({page},info) {
  await start(page,info,dune,'dune');
  const result=await page.evaluate(function () {
    const C=captainTest,M=FB.mobile,rid=C.rid,id=C.column().id;
    let s=FB.state;
    M.changeCaptainLoyalty(s,rid,id,-35,'defeat');C.day(90);
    const pending=C.read(),base=FB.save.serialize(),leaderId=C.row().leaderId,superior=M.commandIssuer(s,rid);
    const recall=C.review('request_recall',{columnId:id,candidateId:leaderId}),recalled=M.commit(s,recall);
    const reassigned={allowed:recall.review.allowed,inner:recall.review.relief.action,standing:recall.review.standing===undefined,
      committed:recalled,commander:C.column().commanderId===leaderId,members:C.row().members.length,
      loyalty:C.column().loyalty===undefined,valid:M.validate(s)};
    FB.save.restore(JSON.parse(base));s=FB.state;
    const camp=C.review('request_recall',{columnId:id,intoCamp:true}),returned=M.commit(s,camp);
    const toCamp={inner:camp.review.relief.action,committed:returned,status:C.column().status,members:C.row().members.length,
      conserved:C.conserved(),valid:M.validate(s)};
    FB.save.restore(JSON.parse(base));s=FB.state;
    C.access();
    C.day(209);
    const early=C.row().members.length;
    C.day(210);
    const unanswered={early:early,members:C.row().members.length,status:C.column().status,loyalty:C.column().loyalty,
      conserved:C.conserved(),valid:M.validate(FB.state)};
    FB.save.restore(JSON.parse(base));s=FB.state;
    const host=C.host(C.column());host.at='dune_pass';host.from=host.at;
    C.day(210);
    const blocked=C.read().blocked,suspended=!M.columnSnapshot(s,rid).entries.find(function (e) {return e.id===id;}).effective;
    const value=M.changeCaptainLoyalty(s,rid,id,10,'council_focus'),recovered=C.read();
    const recovery={blocked:blocked,suspended:suspended,value:value,request:recovered.request,cleared:recovered.blocked,
      effective:M.columnSnapshot(s,rid).entries.find(function (e) {return e.id===id;}).effective,members:C.row().members.length,
      valid:M.validate(s)};
    return {pending:{value:pending.value,band:pending.band,dueTurn:pending.request.dueTurn},superior:!!superior.characterId,
      reassigned:reassigned,toCamp:toCamp,unanswered:unanswered,recovery:recovery};
  });
  expect(result).toEqual({pending:{value:10,band:'lowest',dueTurn:210},superior:true,
    reassigned:{allowed:true,inner:'assign',standing:true,committed:true,commander:true,members:2,loyalty:true,valid:true},
    toCamp:{inner:'demuster',committed:true,status:'retired',members:2,conserved:true,valid:true},
    unanswered:{early:2,members:1,status:'retired',loyalty:{departed:210},conserved:true,valid:true},
    recovery:{blocked:{turn:210,reason:'deployed'},suspended:true,value:20,request:null,cleared:null,effective:true,members:2,valid:true}});
});

test('Batu’s command shows a captain’s loyalty, names the request and grants relief through the column sheet',async function ({page},info) {
  await startParityGame(page,info,{bookmark:'1241',scenario:'batu_1241',declaredOpening:true});
  await page.evaluate(function () {FB.game.setPaused(true);});
  const staged=await page.evaluate(function (rid) {
    const s=FB.state,M=FB.mobile,r=M.row(s,rid);
    const c=r.columns.entries.find(function (v) {return !!M.captainLoyalty(s,rid,v.id);}),host=s.armies.find(function (a) {return a.id===c.hostId;});
    const lead=s.armies.find(function (a) {return a.id===r.columns.entries.find(function (v) {return v.commanderId===r.leaderId;}).hostId;});
    const fresh=M.captainLoyalty(s,rid,c.id);
    M.changeCaptainLoyalty(s,rid,c.id,-50,'defeat');
    c.loyalty.request={turn:s.turn};
    const model=FB.ui.mobileCommandModel(rid);
    const find=function (action) {return model.actions.find(function (a) {return a.action===action && a.sheet==='column-'+c.id;}) || null;};
    const relieve=find('relieve'),refuse=find('refuse_relief');
    return {columnId:c.id,captainId:c.commanderId,name:s.chars[c.commanderId].name,fresh:fresh.value,band:fresh.band,
      penalty:Math.round((FB.fortBattleBonus(s,host.at,lead)-FB.fortBattleBonus(s,host.at,host))*1000)/1000,
      urgent:model.urgent,relieve:relieve && {allowed:relieve.allowed,id:relieve.id},refuse:refuse && refuse.allowed,recall:!!find('request_recall'),
      recallReason:M.reviewColumns(s,{realmId:rid,action:'request_recall',terms:{columnId:c.id,intoCamp:true},
        actor:{kind:'character',id:s.player.charId}}).review.reason,
      standing:FB.standingOf(s,{kind:'character',id:c.commanderId})};
  },BATU);
  expect({fresh:staged.fresh,band:staged.band,penalty:staged.penalty,relieve:staged.relieve && staged.relieve.allowed,refuse:staged.refuse,
    recall:staged.recall,recallReason:staged.recallReason}).toEqual({fresh:60,band:'steady',penalty:0.1,relieve:true,refuse:true,
    recall:false,recallReason:'no_superior'});
  expect(staged.urgent.indexOf(staged.name+' asks to be relieved of ')).toBe(0);
  expect(staged.urgent).toContain('Days left to answer: 90.');
  await page.evaluate(function (rid) {FB.ui.showMobileConfederation(rid);},BATU);
  const key='column-'+staged.columnId,card=page.locator('[data-mobile-sheet="'+key+'"]');
  await expect(card).toContainText('Loyalty: 10, Breaking point. Relief requested.');
  await expect(page.locator('[data-mobile-urgent]')).toContainText(staged.name+' asks to be relieved of ');
  // Roomy layouts show the card's details as a focus tooltip; compact ones use the ? disclosure.
  const details=page.locator('#mobile-sheet-'+key+'-details'),info2=page.locator('[aria-controls="mobile-sheet-'+key+'-details"]');
  await expect(card).toHaveAttribute('aria-describedby','mobile-sheet-'+key+'-details');
  await expect(details).toContainText('Recent causes');
  await expect(details).toContainText('Defeat');
  if (await info2.isVisible()) {
    await info2.click();
    await expect(details).toBeVisible();
  } else {
    await card.focus();
    await expect(page.locator('#tooltip')).toBeVisible();
    await expect(page.locator('#tooltip')).toContainText('Recent causes');
  }
  await card.click();
  const view=page.locator('[data-mobile-view="'+key+'"]');
  await expect(view).toContainText('Captain’s loyalty');
  await expect(view).toContainText('10, Breaking point');
  await expect(view).toContainText('10% less battle strength');
  await expect(view).toContainText('Open; days left to answer: 90');
  const grant=page.locator('#'+staged.relieve.id);
  await expect(grant).toContainText('Standing with '+staged.name+': -5.');
  await grant.click();
  await expect(page.locator('#mobile-confirm')).toBeEnabled();
  await page.locator('#mobile-confirm').click();
  await expect(page.locator('#gm-body')).toContainText('The decision is recorded.');
  const after=await page.evaluate(function (input) {
    const s=FB.state,M=FB.mobile,r=M.row(s,input.rid),e=r.columns.entries.find(function (v) {return v.id===input.columnId;});
    const urgent=FB.ui.mobileCommandModel(input.rid).urgent;
    return {relieved:e.status==='retired' || e.commanderId!==input.captainId,loyalty:e.loyalty===undefined,
      member:r.members.some(function (m) {return m.principal.id===input.captainId;}),
      standing:FB.standingOf(s,{kind:'character',id:input.captainId}),urgent:!!urgent && urgent.indexOf('relieved')>=0,valid:M.validate(s)};
  },{rid:BATU,columnId:staged.columnId,captainId:staged.captainId});
  expect({relieved:after.relieved,loyalty:after.loyalty,member:after.member,urgent:after.urgent,valid:after.valid})
    .toEqual({relieved:true,loyalty:true,member:true,urgent:false,valid:true});
  expect(after.standing).toBeLessThan(staged.standing);
});
