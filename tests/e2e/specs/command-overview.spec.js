'use strict';
const fs=require('fs');
const path=require('path');
const {test,expect}=require('../support/fixture');
const {startParityGame}=require('../support/game/parity');
const {openGame}=require('../support/game/navigation');
const {openGameWithMods}=require('../support/game/stored-mod');
const {beginBookmarkFromTitle}=require('../support/game/bookmark-acceptance');
const {dependsOnRuntime}=require('../support/runtime-dependencies');

dependsOnRuntime(__filename,['index.html','css/style.css','js/ui_mobile.js','js/ui_misc.js',
  'js/mobile_confederations.js','js/mobile_command.js','js/mobile_columns.js','js/mobile_camps.js','js/mobile_guard.js',
  'js/home_authority.js','js/holywar.js','js/wars.js','js/authority.js','js/portrait.js',
  'data/mobile_confederations.js','data/bookmark_1241_operations.js','data/starts_1241.js',
  'data/starts_mobile_leaders.js','data/bookmark_1204_terrain.js']);

test.describe.configure({mode:'parallel'});

const BATU='mongol_western_command_1241',KOTEN='koten_following_1241',QIPCHAQ='qipchaq_following_1204';
const SIZES=[{width:390,height:844},{width:1280,height:800}];

async function startBatu(page,info) {
  await startParityGame(page,info,{bookmark:'1241',scenario:'batu_1241',declaredOpening:true});
  await page.evaluate(function () {FB.game.setPaused(true);});
}

/* The candidate list of the former single command sheet, rebuilt from its
   default inputs (first column, first camp, camp county, 50 people, profile
   price and days, 10 coins from the player account). Every entry carries the
   same review the sheet ran. Pure; installed once per page. */
function installLegacy() {
  window.commandOverviewLegacy=function (rid) {
    const s=FB.state,M=FB.mobile,r=M.row(s,rid),migration=M.migration(s,rid),profile=M.profile(s,rid);
    const actor={kind:'character',id:s.player.charId},columns=M.columnSnapshot && M.columnSnapshot(s,rid),camps=M.campSnapshot(s,rid);
    const command=r.command ? M.commandSnapshot(s,rid) : null;
    const external=!!(command && command.authority && command.authority.kind==='external_authority');
    const ownMember=M.members(s,rid).filter(function (m) {return m.principal.id===actor.id;})[0],supply=M.supplySnapshot(s,rid);
    const out=[];
    function add(action,terms,fn) {
      const transition=action==='appoint' || action==='recall';
      let permission=action==='load' || action==='unload' || action==='distribute' ? 'trade' : action==='decline' ? 'accept' : action;
      if (fn==='columns') permission=action==='assign' || action==='stop' ? 'march' :
        action==='merge' ? 'demuster' : action==='split' ? 'recruit' : permission;
      if (action==='round') permission='move';
      if (r.command && !transition && command.operations.indexOf(permission)<0) return;
      let q;
      if (transition) {
        const request={realmId:rid,commandId:r.command && r.command.id,action:action,actor:actor};
        if (terms && terms.candidateId) request.candidateId=terms.candidateId;
        q=M.reviewCommand(s,request);fn='command';
      } else q=(fn==='camp' ? M.reviewCamp : fn==='columns' ? M.reviewColumns : M.review)(s,{realmId:rid,action:action,terms:terms || {},actor:actor});
      out.push({fn:fn || 'review',action:action,terms:terms || {},allowed:!!q.review.allowed});
    }
    if (M.guardSnapshot && M.guardSnapshot(s,rid)) out.push({fn:'guard-release',action:'guard-release',terms:{},
      allowed:!!M.reviewGuard(s,{realmId:rid,action:'release',actor:actor}).review.allowed});
    const count=50,destination=migration.at,price=profile.accessPrice,days=profile.accessDays;
    if (M.roundSnapshot(s,rid)) profile.seasonalRound.grounds.forEach(function (g) {
      const access=M.roundAccessTerms(s,rid,g.id);
      add('round',{groundId:g.id});
      if (!M.roundPasture(s,rid,g.countyId).access) {add('propose',{operation:'agreement',proposal:access});add('offer',access);}
    });
    if (s.greatHolyWar && r.command && FB.mobileGreatHolyWarReview) ['join','withdraw'].forEach(function (kind) {
      out.push({fn:'holy',action:kind,terms:{},allowed:!!FB.mobileGreatHolyWarReview(s,rid,actor.id,kind).allowed});
    });
    if (camps) {
      const camp=camps[0].id;
      add('trade',{campId:camp,count:count,direction:'buy'},'camp');add('trade',{campId:camp,count:count,direction:'sell'},'camp');
      add('work',{campId:camp},'camp');add('settle',{campId:camp,count:count},'camp');
    }
    if (columns) {
      const chosen=columns.entries[0].id,other=columns.entries[1].id,unit=FB.unitRoleClass('levy_infantry'),candidate=r.leaderId;
      add('march',{columnId:chosen,countyId:destination},'columns');add('move',{columnId:chosen,countyId:destination},'columns');
      add('stop',{columnId:chosen},'columns');add('assign',{columnId:chosen,candidateId:candidate},'columns');
      add('split',{columnId:chosen,otherColumnId:other,unitId:unit,count:count},'columns');
      add('merge',{columnId:chosen,otherColumnId:other},'columns');add('demuster',{columnId:chosen},'columns');
      add('recruit',{columnId:chosen,unitId:unit,count:count},'columns');
      if (supply) ['trade','load','unload'].forEach(function (action) {
        add(action,M.columnSupplyReview(s,rid,chosen,action,actor).request.terms,'columns');
      });
      add('war',{columnId:chosen,causes:[{type:'aggression',enemy:FB.warTargetDefender(s,rid,destination),target:destination}]},'columns');
    }
    const policy=FB.homeAuthority.fundingPolicy(s,rid);
    if (policy) {
      const fund=function (kind,source) {out.push({fn:'fund',action:kind,terms:{},allowed:!!FB.homeAuthority.fundingQuote(s,
        {source:source,recipientRealmId:rid,amount:10,characterId:s.player.charId}).allowed});};
      if (policy.privateContributions) fund('private',{kind:'private',characterId:s.player.charId});
      if (policy.publicGrants) fund('public',{kind:'public',realmId:'player'});
    }
    if (r.cohesion) r.cohesion.receipts.forEach(function (receipt) {
      ['keep','weight','favor'].forEach(function (mode) {add('distribute',{receiptId:receipt.id,mode:mode,memberIds:[]});});
    });
    if (r.command && command.superior && !external) {
      r.members.forEach(function (m) {add('appoint',{candidateId:m.principal.id});});
      add('recall',{});
    }
    add('work',{});add('join',{countyId:migration.at,count:count});
    if (ownMember) {
      add('pledge',{memberId:ownMember.id,allegiance:!ownMember.allegiance,pledge:ownMember.pledge});
      add('pledge',{memberId:ownMember.id,allegiance:true,pledge:profile.recruitShare});
      add('leave',{memberId:ownMember.id,countyId:migration.at});
    }
    if (r.selection) M.members(s,rid).forEach(function (m) {
      add('support',{candidateId:m.principal.id});add('select',{candidateId:m.principal.id});
    });
    r.members.filter(function (m) {return s.chars[m.principal.id] && s.chars[m.principal.id].dead;}).forEach(function (m) {
      add('replace_member',{memberId:m.id,candidateId:actor.id});
    });
    if (r.decision) {add('assent',{assent:true});add('assent',{assent:false});}
    add('recruit',{count:count,unitId:FB.unitRoleClass('levy_infantry')});add('demuster',{});
    add('move',{countyId:destination});add('march',{countyId:destination});
    add('trade',{countyId:migration.at,count:count,direction:'buy'});
    if (supply) {
      add('trade',supply.purchase);
      if (profile.supplyPolicy.replacement) add('recruit',supply.replacement ||
        (columns ? {columnId:columns.entries[0].id,count:0,provisioning:true} : {provisioning:true}),columns ? 'columns' : undefined);
    }
    add('trade',{countyId:migration.at,count:count,direction:'sell'});
    const access={kind:'access',partnerId:s.owner[destination],countyIds:[destination],capacity:count,allowRecruit:true,price:price,duration:days};
    const tribute={kind:'tribute',partnerId:s.owner[destination],levy:0,price:price,duration:days};
    const protection={kind:'protection',partnerId:s.owner[destination],levy:count,price:price,duration:days};
    [access,tribute,protection].forEach(function (t) {add('propose',{operation:'agreement',proposal:t});add('offer',t);});
    const extraction=profile.extractionPolicy;
    if (extraction && !r.command && !columns && !camps) {
      const both=function (t) {add('propose',{operation:'extraction',proposal:t});add('extract',t);};
      if (extraction.demand) extraction.demand.kinds.forEach(function (kind) {
        both({kind:'demand',countyId:destination,agreementKind:kind,threat:'raid',price:price,duration:days,levy:kind==='protection' ? count : 0});
      });
      if (extraction.raid) both({kind:'raid',countyId:destination});
      if (extraction.hire) extraction.hire.templateIds.forEach(function (id) {both({kind:'hire',partnerId:s.holder[destination],templateId:id});});
    }
    M.agreements(s,rid).forEach(function (a) {
      if (a.status==='offered') add('accept',{agreementId:a.id});
      if (a.status==='offered' && (a.accessOrigin || a.extraction || a.kind==='access')) add('decline',{agreementId:a.id});
      if (a.kind==='protection' && a.status==='active') FB.realmWars(s,a.partnerId).forEach(function (war) {
        add('service',{agreementId:a.id,warId:war.id});
      });
    });
    const warTerms={causes:[{type:'aggression',enemy:FB.warTargetDefender(s,rid,destination),target:destination}]};
    add('propose',{operation:'war',proposal:warTerms});add('war',warTerms);
    FB.realmWars(s,rid).forEach(function (war) {add('propose',{operation:'treaty',proposal:{warId:war.id}});add('peace',{warId:war.id});});
    const land={countyId:destination};
    add('propose',{operation:'land',proposal:land});add('land',land);
    (s.authority.contracts || []).filter(function (c) {return c.status==='offered' && [c.patronRealmId,c.federateRealmId].indexOf(rid)>=0;}).forEach(function (c) {
      const terms=M.contractTerms(s,c.id);
      add('propose',{operation:'contract',proposal:terms});add('contract',terms);
      if (extraction && extraction.hire && extraction.hire.templateIds.indexOf(c.templateId)>=0) {
        add('hire_answer',Object.assign({},terms,{accept:true}));add('hire_answer',Object.assign({},terms,{accept:false}));
      }
    });
    const partial={countyId:destination,count:count,final:false},final={countyId:destination,count:M.total(s,rid),final:true};
    add('propose',{operation:'settle',proposal:partial});add('settle',partial);
    add('propose',{operation:'settle',proposal:final});add('settle',final);
    return out;
  };
  /* Compares the former sheet's allowed actions with the overview model for
     the current acting person: each must stay listed in a sheet the overview
     opens; new allowed entries may only be the other columns and camps that
     the former selector reached by changing its value. */
  window.commandOverviewCompare=function (rid) {
    function canon(v) {
      if (Array.isArray(v)) return '['+v.map(canon).join(',')+']';
      if (v && typeof v==='object') return '{'+Object.keys(v).sort().map(function (k) {return JSON.stringify(k)+':'+canon(v[k]);}).join(',')+'}';
      return JSON.stringify(v);
    }
    function key(e) {return e.fn+'|'+e.action+'|'+canon(JSON.parse(JSON.stringify(e.terms)));}
    const s=FB.state,M=FB.mobile;
    // Each review starts from the former sheet's default inputs so both lists quote the same terms.
    const r=M.row(s,rid),profile=M.profile(s,rid),columnList=M.columnSnapshot && M.columnSnapshot(s,rid);
    const seed={'mobile-county':M.migration(s,rid).at,'mobile-count':50,'mobile-price':profile.accessPrice,
      'mobile-days':profile.accessDays,'mobile-unit':FB.unitRoleClass('levy_infantry'),'mobile-commander':r.leaderId,
      'mobile-funding':10,'mobile-public-source':'player','mobile-favorites':[]};
    if (columnList) seed['mobile-other-column']=columnList.entries[1].id;
    // A first pass settles any lazy read caches before the purity checkpoint.
    window.commandOverviewLegacy(rid);FB.ui.mobileCommandModel(rid,seed);
    const before=JSON.stringify(s),rng=FB.getRngState(),uid=FB.getUidCounter();
    const legacy=window.commandOverviewLegacy(rid),model=FB.ui.mobileCommandModel(rid,seed);
    const columns=M.columnSnapshot && M.columnSnapshot(s,rid),camps=M.campSnapshot(s,rid);
    const first=[columns ? 'column-'+columns.entries[0].id : 'field-host'].concat(camps ? ['camp-'+camps[0].id] : []);
    const allowedBefore=legacy.filter(function (e) {return e.allowed;}).map(key);
    const reachable={};
    model.actions.forEach(function (a) {if (a.allowed && !a.omitted && model.sheets.indexOf(a.sheet)>=0) reachable[key(a)]=true;});
    const extra=model.actions.filter(function (a) {
      return a.allowed && !a.omitted && allowedBefore.indexOf(key(a))<0 &&
        !(/^(column|camp)-/.test(a.sheet) && first.indexOf(a.sheet)<0);
    }).map(key);
    return {allowed:allowedBefore.length,
      missing:allowedBefore.filter(function (k) {return !reachable[k];}),extra:extra,
      omittedAllowed:model.actions.filter(function (a) {return a.omitted && a.allowed;}).map(key),
      omittedReasons:Array.from(new Set(model.actions.filter(function (a) {return a.omitted;}).map(function (a) {return a.reason;}))).sort(),
      structuralListed:model.actions.filter(function (a) {return !a.omitted && /^(column|camp)_operation$/.test(a.reason || '');}).length,
      pure:before===JSON.stringify(s) && rng===FB.getRngState() && uid===FB.getUidCounter()};
  };
}

/* Compares for the current player and for the following's own leader, then
   restores the player. */
async function compareKinds(page,rids) {
  await page.evaluate(installLegacy);
  return page.evaluate(function (rids) {
    const s=FB.state,player=s.player.charId,out={};
    rids.forEach(function (rid) {
      out[rid]={player:window.commandOverviewCompare(rid)};
      const leader=FB.mobile.row(s,rid).leaderId;
      s.player.charId=leader;
      try {out[rid].leader=window.commandOverviewCompare(rid);} finally {s.player.charId=player;}
    });
    return out;
  },rids);
}
function expectKept(result) {
  for (const who of ['player','leader']) {
    expect(result[who].missing,who+' lost allowed actions').toEqual([]);
    expect(result[who].extra,who+' gained unexpected actions').toEqual([]);
    expect(result[who].omittedAllowed).toEqual([]);
    expect(result[who].structuralListed).toBe(0);
    expect(result[who].pure).toBe(true);
  }
}

/* Reads the open overview: its height against the window, the summary labels,
   and whether the commander, the four facts and the first column card show
   without scrolling. */
function overviewFacts() {
  const body=document.getElementById('gm-body'),list=document.querySelector('[data-mobile-overview]');
  const frame=body.getBoundingClientRect(),bottom=Math.min(frame.bottom,window.innerHeight);
  function shown(node) {
    const r=node && node.getBoundingClientRect();
    return !!r && r.height>0 && r.top>=frame.top-1 && r.bottom<=bottom+1;
  }
  const summary=list.querySelector('[data-mobile-summary]'),rows=Array.from(summary.querySelectorAll('.kv'));
  return {height:Math.max(list.scrollHeight,list.getBoundingClientRect().height),screen:window.innerHeight,
    labels:rows.map(function (row) {return row.querySelector('span').textContent;}),
    leader:shown(document.getElementById('mobile-leader')),facts:rows.every(shown),
    column:shown(list.querySelector('[data-mobile-sheet^="column-"]')),
    urgent:list.querySelectorAll('[data-mobile-urgent]').length,
    sideways:body.scrollWidth>body.clientWidth+1 || list.scrollWidth>list.clientWidth+1 ||
      document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
}
/* The open sheet's listed buttons: each review card label, whether it is shown
   and enabled, and any repeated button name. */
function sheetFacts() {
  const body=document.getElementById('gm-body');
  const reviews=Array.from(body.querySelectorAll('[data-mobile-review]')).map(function (b) {
    return {label:b.firstChild.textContent,enabled:!b.disabled,shown:b.getBoundingClientRect().height>0,id:b.id};
  });
  const names=Array.from(body.querySelectorAll('button')).filter(function (b) {
    return !b.classList.contains('settcard-info') && !b.closest('.gm-footer');
  }).map(function (b) {return b.hasAttribute('data-mobile-review') ? b.firstChild.textContent : b.textContent.trim();});
  const view=body.querySelector('[data-mobile-view]');
  return {view:view ? view.getAttribute('data-mobile-view') : null,
    reviews:reviews,repeated:names.filter(function (n,i) {return names.indexOf(n)!==i;}),
    sideways:body.scrollWidth>body.clientWidth+1 || document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
}

test('Batu opens a short overview and reaches every allowed command action within two taps',async function ({page},info) {
  await startBatu(page,info);
  const model=await page.evaluate(function (rid) {return FB.ui.mobileCommandModel(rid);},BATU);
  expect(model.actions.filter(function (a) {return !a.omitted && a.reason==='column_operation';})).toEqual([]);
  await page.setViewportSize(SIZES[0]);
  await page.evaluate(function (rid) {FB.ui.showMobileConfederation(rid);},BATU);
  const facts=await page.evaluate(overviewFacts);
  expect(facts.labels).toEqual(['Fighters','Days of food','Public treasury','Command']);
  expect(facts.height).toBeLessThanOrEqual(2*facts.screen);
  expect({leader:facts.leader,facts:facts.facts,column:facts.column,sideways:facts.sideways}).toEqual({leader:true,facts:true,column:true,sideways:false});
  expect(facts.urgent).toBeLessThanOrEqual(1);
  const cards=page.locator('[data-mobile-overview] [data-mobile-sheet]');
  const keys=await cards.evaluateAll(function (nodes) {return nodes.map(function (n) {return n.getAttribute('data-mobile-sheet');});});
  expect(keys.slice().sort()).toEqual(model.sheets.slice().sort());
  expect(await page.locator('[data-mobile-sheet^="column-"]').count()).toBe(4);
  await expect(page.locator('[data-mobile-overview]')).toContainText('Baidar’s column, ');
  const cardNames=await cards.evaluateAll(function (nodes) {return nodes.map(function (n) {return n.firstChild.textContent;});});
  expect(cardNames.filter(function (n,i) {return cardNames.indexOf(n)!==i;})).toEqual([]);
  // One tap opens each sheet; its allowed actions are enabled and shown, blocked ones wait behind one closed section.
  for (const key of model.sheets) {
    await page.locator('[data-mobile-sheet="'+key+'"]').click();
    await expect(page.locator('[data-mobile-view="'+key+'"]')).toBeVisible();
    const listed=model.actions.filter(function (a) {return a.sheet===key && !a.omitted;});
    let sheet=await page.evaluate(sheetFacts);
    const shown=sheet.reviews.filter(function (r) {return r.shown && r.enabled;}).map(function (r) {return r.label;}).sort();
    expect(shown,key).toEqual(listed.filter(function (a) {return a.allowed;}).map(function (a) {return a.label;}).sort());
    if (await page.locator('#mobile-blocked-toggle').count()) {
      await expect(page.locator('#mobile-blocked-toggle')).toHaveAttribute('aria-expanded','false');
      await page.locator('#mobile-blocked-toggle').click();
      sheet=await page.evaluate(sheetFacts);
    }
    expect(sheet.reviews.map(function (r) {return r.label;}).sort(),key).toEqual(listed.map(function (a) {return a.label;}).sort());
    expect(sheet.repeated,key).toEqual([]);
    expect(sheet.sideways,key).toBe(false);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-mobile-sheet="'+key+'"]')).toBeFocused();
  }
});

test('a Batu column review returns to the same column with focus and open sections',async function ({page},info) {
  await startBatu(page,info);
  // The first column sheet with an available order; its card opens the sheet.
  const target=await page.evaluate(function (rid) {
    const a=FB.ui.mobileCommandModel(rid).actions.filter(function (a) {return /^column-/.test(a.sheet) && a.allowed && !a.omitted;})[0];
    return a ? {key:a.sheet,id:a.id} : null;
  },BATU);
  expect(target).not.toBeNull();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.evaluate(function (rid) {FB.ui.showMobileConfederation(rid);},BATU);
    const facts=await page.evaluate(overviewFacts);
    expect(facts.height).toBeLessThanOrEqual(2*facts.screen);
    expect({leader:facts.leader,facts:facts.facts,column:facts.column,sideways:facts.sideways}).toEqual({leader:true,facts:true,column:true,sideways:false});
    const key=target.key;
    await page.locator('[data-mobile-sheet="'+key+'"]').click();
    const view=page.locator('[data-mobile-view="'+key+'"]');
    await expect(view).toBeVisible();
    await expect(page.locator('#mobile-column-commander')).toBeVisible();
    const toggle=page.locator('#mobile-blocked-toggle');
    if (await toggle.count()) await toggle.click();
    const id=target.id,order=page.locator('#'+id);
    await expect(order).toBeEnabled();
    const details=page.locator('[aria-controls="'+id+'-details"]');
    if (size.width<1100) await details.click();
    await order.click();
    await expect(page.locator('#mobile-confirm')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(view).toBeVisible();
    await expect(page.locator('#'+id)).toBeFocused();
    if (await toggle.count()) await expect(toggle).toHaveAttribute('aria-expanded','true');
    if (size.width<1100) await expect(details).toHaveAttribute('aria-expanded','true');
    expect((await page.evaluate(sheetFacts)).sideways).toBe(false);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-mobile-sheet="'+key+'"]')).toBeFocused();
    await page.evaluate(function () {FB.ui.closeModal();});
    await expect(page.locator('#genmodal')).toBeHidden();
  }
});

test('Batu columns and Koten’s hosted, guarded camps keep every allowed action',async function ({page},info) {
  await startBatu(page,info);
  const result=await compareKinds(page,[BATU,KOTEN]);
  expectKept(result[BATU]);
  expectKept(result[KOTEN]);
  expect(result[BATU].leader.allowed).toBeGreaterThan(0);
  expect(result[BATU].leader.omittedReasons).toEqual(['column_operation']);
  expect(result[KOTEN].leader.omittedReasons.every(function (reason) {return reason==='camp_operation';})).toBe(true);
  const koten=await page.evaluate(function (rid) {
    const model=FB.ui.mobileCommandModel(rid),camps=FB.mobile.campSnapshot(FB.state,rid);
    return {camps:model.sheets.filter(function (k) {return /^camp-/.test(k);}).length,count:camps.length,
      guard:model.actions.filter(function (a) {return a.action==='guard-release';}).map(function (a) {return a.sheet;}),
      host:model.sheets.indexOf('field-host')>=0};
  },KOTEN);
  expect(koten).toEqual({camps:koten.count,count:2,guard:['subject-members'],host:true});
});

test('the Qipchaq coalition without command keeps its actions and shows its members instead of a command',async function ({page},info) {
  // The leader's name is not fixed by the start, so begin through the ordinary picker rather than a start code.
  await openGame(page,info);
  await page.evaluate(function () {FB.ui.closeModal();FB.ui.showScreen('title');});
  const full=page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button',{name:'New Game',exact:true}).click();
  await page.locator('[data-bookmark="1204"]').click();
  await page.locator('[data-scenario="qipchaq_leader_1204"]').click();
  await page.getByRole('button',{name:'Begin Your Story',exact:true}).click();
  await page.getByRole('button',{name:'Begin',exact:true}).click();
  await page.evaluate(function () {FB.game.setPaused(true);});
  const result=await compareKinds(page,[QIPCHAQ]);
  expectKept(result[QIPCHAQ]);
  expect(result[QIPCHAQ].player.allowed).toBeGreaterThan(0);
  expect(result[QIPCHAQ].player.omittedReasons).toEqual([]);
  await page.setViewportSize(SIZES[0]);
  await page.evaluate(function (rid) {FB.ui.showMobileConfederation(rid);},QIPCHAQ);
  const facts=await page.evaluate(overviewFacts);
  expect(facts.labels.filter(function (l) {return l!=='Days of food';})).toEqual(['Fighters','Coalition treasury','Members']);
  expect(facts.height).toBeLessThanOrEqual(2*facts.screen);
  await expect(page.locator('[data-mobile-sheet="field-host"]')).toHaveCount(1);
  await expect(page.locator('[data-mobile-overview]')).not.toContainText('Command');
});

test('an imported pair of local followings keeps its list, actions and overview per following',async function ({page},info) {
  await openGameWithMods(page,info,fs.readFileSync(path.resolve(__dirname,'../fixtures/authoring/local-following-reviews-harbor.json'),'utf8'));
  await page.waitForFunction(function () {return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks.harbor_world;});
  await beginBookmarkFromTitle(page,'harbor_world','harbor_household');
  await page.evaluate(function () {FB.game.setPaused(true);});
  const result=await compareKinds(page,['harbor_following','harbor_second_following']);
  expectKept(result.harbor_following);
  expectKept(result.harbor_second_following);
  await page.setViewportSize(SIZES[0]);
  await page.evaluate(function () {FB.ui.showMobileFollowings();});
  for (const rid of ['harbor_following','harbor_second_following']) {
    await page.locator('[data-mobile-following="'+rid+'"]').click();
    const facts=await page.evaluate(overviewFacts);
    expect(facts.labels).toContain('Public treasury');
    expect(facts.height).toBeLessThanOrEqual(2*facts.screen);
    await page.locator('[data-mobile-sheet="subject-contributions"]').click();
    await expect(page.locator('[data-mobile-view="subject-contributions"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-mobile-sheet="subject-contributions"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#gm-title')).toHaveText('Local followings');
  }
});
