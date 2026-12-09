'use strict';
const {expectModAdmission}=require('../support/game/mod-admission');
const fs=require('fs');
const path=require('path');
const {test,expect}=require('../support/fixture');
const {openGame}=require('../support/game/navigation');
const {openGameWithMods}=require('../support/game/stored-mod');
const {applyModViaScreen}=require('../support/game/mod-screen');
const {beginBookmarkFromTitle}=require('../support/game/bookmark-acceptance');
const {describeSharedPage,isSharedPage,activateBookmark}=require('../support/shared-page');
const {dependsOnRuntime}=require('../support/runtime-dependencies');

test.describe.configure({mode:'parallel'});

dependsOnRuntime(__filename,['index.html','css/style.css','data/actions.js','data/mobile_confederations.js',
  'js/actions.js','js/ui_mobile.js','js/ui_misc.js','js/ui_panels.js','js/ui_modals.js','js/keys.js',
  'js/mobile_confederations.js','js/mobile_command.js','js/mobile_columns.js','js/mobile_camps.js',
  'js/home_authority.js','js/treasury.js','js/authority.js','js/governments.js','js/government_continuity.js',
  'js/government_selection.js','js/government_civic.js','js/civic_transactions.js','js/population.js',
  'js/market.js','js/armies.js','js/mods.js','js/world.js','js/bookmark_setup.js','js/starts.js','js/main.js']);

function firstId(prefix) {return prefix==='harbor' ? 'harbor_following' : 'dune_coalition';}
function secondId(prefix) {return prefix+'_second_following';}
function choice(page,rid) {return page.locator('[data-mobile-following="'+rid+'"]');}
function action(page,label) {return page.locator('#mobile-list').getByRole('button',{name:label});}
function back(page) {return page.locator('.gm-footer').getByRole('button',{name:'Back',exact:true}).click();}
function close(page) {return page.locator('.gm-footer').getByRole('button',{name:'Close',exact:true}).click();}
// The command overview opens one sheet per subject; blocked actions sit in a closed section.
function sheet(page,key) {return page.locator('[data-mobile-sheet="'+key+'"]').dispatchEvent('click');}
async function showBlocked(page) {
  const toggle=page.locator('#mobile-blocked-toggle');
  if (await toggle.count() && await toggle.getAttribute('aria-expanded')!=='true') await toggle.click();
}
async function deed(page) {
  const revealed=await page.evaluate(function () {
    const s=FB.state,before=JSON.stringify(s),rng=FB.getRngState(),uid=FB.getUidCounter();
    FB.ui._shared.markActionsDirty();FB.ui._shared.renderActions();
    // Ruler starts need not have a waiting story opening this accordion.
    const found=FB.ui.revealDeedAction('mobile_coalition');
    return {found:found,unchanged:before===JSON.stringify(s)&&rng===FB.getRngState()&&uid===FB.getUidCounter()};
  });
  expect(revealed).toEqual({found:true,unchanged:true});
  await expect(page.locator('[data-action-id="mobile_coalition"]')).toBeVisible();
  await page.locator('[data-action-id="mobile_coalition"]').click();
}
function exampleFile(prefix) {
  return path.resolve(__dirname,'../fixtures/authoring/local-following-reviews-'+prefix+'.json');
}
/* Admission against the unmodded catalogue and the Mods file picker import
   have their own case per example, which proves the reload stores exactly the
   example. Every review group stores that file text and boots it once, proving
   it publishes, instead of preparing the unmodded catalogue first. Its cases
   share that page with the example's world active, reset before each case,
   and each case begins its own start. */
async function pickerImport(page,info,prefix) {
  await openGame(page,info);
  await expectModAdmission(page,require('../fixtures/authoring/local-following-reviews-'+prefix+'.json'));
  await applyModViaScreen(page,exampleFile(prefix));
}
async function bootExample(page,info,prefix) {
  await openGameWithMods(page,info,fs.readFileSync(exampleFile(prefix),'utf8'));
}
function sharedExample(prefix,context) {
  return {context:context,boot:async function (page,info) {
    await bootExample(page,info,prefix);
    await activateBookmark(page,prefix+'_world');
  }};
}
async function start(page,info,prefix,home) {
  if (!isSharedPage(page)) await bootExample(page,info,prefix);
  await page.waitForFunction(function (prefix) {return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks[prefix+'_world'];},prefix);
  if (!home) {await beginBookmarkFromTitle(page,prefix+'_world',prefix+'_household');return;}
  const code=await page.evaluate(function (prefix) {
    const sc=FBDATA.startScenarios.find(function (sc) {return sc.id===prefix+'_home_start';});
    return 'FOLLOWINGREVIEW-'+prefix+'_world-'+sc.id+'-'+sc.fixedProvinceId+'-'+sc.sex+'-'+sc.characterName.replace(/ /g,'_')+'-standard';
  },prefix);
  const full=page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button',{name:'New Game',exact:true}).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button',{name:'Begin Your Story',exact:true}).click();
  await page.getByRole('button',{name:'Begin',exact:true}).click();
  await page.evaluate(function () {FB.game.setPaused(true);FB.game.uiPrefs.hideTips=true;});
}
async function accounts(page,prefix) {
  return page.evaluate(function (prefix) {
    const s=FB.state;
    return [s.player.gold,FB.treasuryAvailable(s,'player'),FB.treasuryAvailable(s,prefix==='harbor'?'harbor_following':'dune_coalition'),
      FB.treasuryAvailable(s,prefix+'_second_following')];
  },prefix);
}
async function treasuries(page) {
  return page.evaluate(function () {
    const s=FB.state,publicAccounts={};
    Object.keys(s.realms).forEach(function (rid) {
      if (s.realms[rid].treasury) publicAccounts[rid]=s.realms[rid].treasury;
    });
    return {privateGold:s.player.gold,separated:FB.treasurySeparated(s,'player'),
      playerPublic:FB.treasuryPublicAccountSnapshot(s,'player'),publicAccounts:publicAccounts};
  });
}
async function localAtHome(page,prefix) {
  await page.evaluate(function (prefix) {
    const s=FB.state;
    [prefix==='harbor'?'harbor_following':'dune_coalition',prefix+'_second_following'].forEach(function (rid) {
      const m=FB.mobile.migration(s,rid),host=FB.mobile.host(s,rid);
      m.at=s.player.provinceId;host.at=m.at;host.from=m.at;host.path=[];host.goal=null;host.moveLeft=0;
    });
  },prefix);
}

for (const prefix of ['harbor','dune']) {
  test(prefix+' example is admitted against the unmodded catalogue and imports through the Mods file picker',async function ({page},info) {
    await pickerImport(page,info,prefix);
    expect(await page.evaluate(function () {
      return {count:FB.mods.count(),stored:JSON.parse(localStorage.getItem(FB.storageKey('fb_mods')) || '[]').map(function (text) {return JSON.parse(text);})};
    })).toEqual({count:1,stored:[require('../fixtures/authoring/local-following-reviews-'+prefix+'.json')]});
  });

  describeSharedPage(prefix+' following reviews',sharedExample(prefix),function () {
  test(prefix+' actual deed selects both imported commands without authority or side effects',async function ({page},info) {
    await start(page,info,prefix);
    const before=await page.evaluate(function () {return [JSON.stringify(FB.state),FB.getRngState(),FB.getUidCounter()];});
    await deed(page);
    await expect(choice(page,firstId(prefix))).toBeVisible();
    await expect(choice(page,secondId(prefix))).toBeVisible();
    for (const rid of [firstId(prefix),secondId(prefix)]) {
      if (prefix==='dune') await choice(page,rid).press('Enter');
      else await choice(page,rid).click();
      const name=await page.evaluate(function (rid) {return FB.state.realms[rid].name;},rid);
      await expect(page.locator('#mobile-list')).toContainText(name);
      expect(await page.evaluate(function (rid) {
        return FB.ui.mobileCommandModel(rid).actions.filter(function (a) {return !a.omitted && a.label==='Accept as the outside court';}).length;
      },rid)).toBe(0);
      await sheet(page,'field-host');
      await showBlocked(page);
      await expect(action(page,'Recruit fighters')).toBeDisabled();
      await expect(action(page,'Accept as the outside court')).toHaveCount(0);
      await back(page);
      await back(page);
    }
    expect(await page.evaluate(function () {return [JSON.stringify(FB.state),FB.getRngState(),FB.getUidCounter()];})).toEqual(before);
    await close(page);
    await expect(page.locator('[data-action-id="mobile_coalition"]')).toBeFocused();
  });

  for (const home of [false,true]) {
  test(prefix+' private funding confirms the chosen recipient and preserves exact conservation'+(home?' with a separate home treasury':''),async function ({page},info) {
    await start(page,info,prefix,home);
    if (home) await localAtHome(page,prefix);
    await deed(page);
    await choice(page,secondId(prefix)).click();
    await sheet(page,'subject-contributions');
    await action(page,'Contribute private funds').click();
    await page.locator('#mobile-funding').fill('7');
    await expect(page.locator('#mobile-confirm')).toBeEnabled();
    const before=await accounts(page,prefix);
    const exact=await treasuries(page);
    expect(exact.separated).toBe(home);
    if (home) expect(exact.playerPublic).not.toBeNull();
    else {
      expect(exact.playerPublic).toBeNull();
      expect(before[1]).toBe(before[0]);
    }
    await expect(page.locator('#gm-body')).toContainText(prefix==='harbor'?'Willow Company':'Copper Caravan');
    await expect(page.locator('#gm-body')).toContainText('Your private purse');
    // Reordering live definitions must never change the captured recipient.
    await page.evaluate(function () {
      const table=FB.state.authority.governments,keys=Object.keys(table).reverse(),next={};
      keys.forEach(function (id) {next[id]=table[id];});FB.state.authority.governments=next;
    });
    await page.locator('#mobile-confirm').click();
    await expect(page.locator('#gm-title')).toHaveText('Decision recorded');
    const after=await accounts(page,prefix);
    // Without a separate public account, the player quote aliases private cash.
    expect(after).toEqual([before[0]-7,before[1]-(home?0:7),before[2],before[3]+7]);
    exact.privateGold-=7;
    exact.publicAccounts[secondId(prefix)].gold+=7;
    expect(await treasuries(page)).toEqual(exact);
    await page.locator('#mobile-continue').click();
    const contribution=action(page,'Contribute private funds');
    await expect(contribution).toBeFocused();
    if (home) {
      // Six private coins remain; public funds cannot finance a repeat gift of the kept seven.
      await contribution.press('Enter');
      await expect(page.locator('#mobile-funding')).toHaveValue('7');
      await expect(page.locator('#mobile-funding-error')).toContainText('The most you can choose now is');
      await expect(page.locator('#mobile-confirm')).toBeDisabled();
    } else {
      await expect(contribution).toBeEnabled();
      await contribution.press('Enter');
      await expect(page.locator('#mobile-funding')).toHaveValue('7');
      await expect(page.locator('#mobile-confirm')).toBeEnabled();
    }
    await page.keyboard.press('Escape');
    await expect(contribution).toBeFocused();
    await back(page);
    await back(page);
    await choice(page,firstId(prefix)).click();
    if (await page.locator('[data-mobile-sheet="subject-contributions"]').count()) {
      await sheet(page,'subject-contributions');
      await showBlocked(page);
    }
    await expect(action(page,'Contribute private funds')).toHaveCount(prefix==='harbor'?1:0);
  });
  }

  test(prefix+' public grants use the selected command and lawful separate home account',async function ({page},info) {
    await start(page,info,prefix,true);
    await localAtHome(page,prefix);
    await deed(page);
    await choice(page,secondId(prefix)).click();
    await sheet(page,'subject-contributions');
    await action(page,'Grant public funds').click();
    await page.locator('#mobile-public-source').selectOption('player');
    await page.locator('#mobile-funding').fill('3');
    await expect(page.locator('#mobile-confirm')).toBeEnabled();
    const before=await accounts(page,prefix);
    const exact=await treasuries(page);
    expect(exact.separated).toBe(true);
    expect(exact.playerPublic).not.toBeNull();
    await expect(page.locator('#gm-body')).toContainText('Public treasury of');
    await expect(page.locator('#gm-body')).toContainText(prefix==='harbor'?'Willow Company':'Copper Caravan');
    await page.locator('#mobile-confirm').click();
    await expect(page.locator('#gm-title')).toHaveText('Decision recorded');
    const after=await accounts(page,prefix);
    expect(after).toEqual([before[0],before[1]-3,before[2],before[3]+3]);
    exact.publicAccounts.player.gold-=3;
    exact.playerPublic.gold-=3;exact.playerPublic.available-=3;
    exact.publicAccounts[secondId(prefix)].gold+=3;
    expect(await treasuries(page)).toEqual(exact);
  });

  test(prefix+' outside ruler selects the second offer and consents only to its exact payment',async function ({page},info) {
    await start(page,info,prefix,true);
    await localAtHome(page,prefix);
    const unconsented=await treasuries(page);
    const offers=await page.evaluate(function (prefix) {
      const s=FB.state,M=FB.mobile;
      return [prefix==='harbor'?'harbor_following':'dune_coalition',prefix+'_second_following'].map(function (rid,index) {
        const actor={kind:'character',id:M.leader(s,rid).id};
        return M.commit(s,M.review(s,{realmId:rid,action:'offer',actor:actor,
          terms:{kind:'access',partnerId:'player',countyIds:[s.player.provinceId],capacity:40,allowRecruit:false,price:index+1,duration:20}}));
      });
    },prefix);
    expect(offers).toEqual([true,true]);
    expect(await treasuries(page)).toEqual(unconsented);
    const before=await accounts(page,prefix);
    const exact=await treasuries(page);
    expect(exact.separated).toBe(true);
    expect(exact.playerPublic).not.toBeNull();
    await deed(page);
    await choice(page,secondId(prefix)).click();
    await sheet(page,'subject-agreements');
    await action(page,'Accept as the outside court').click();
    await expect(page.locator('#gm-body')).toContainText(prefix==='harbor'?'Willow Company':'Copper Caravan');
    const offered=await page.evaluate(function (prefix) {
      const s=FB.state,M=FB.mobile;
      return {turn:s.turn,agreements:[prefix==='harbor'?'harbor_following':'dune_coalition',prefix+'_second_following'].map(function (rid) {
        return M.row(s,rid).agreements;
      })};
    },prefix);
    await page.locator('#mobile-confirm').click();
    await expect(page.locator('#gm-title')).toHaveText('Decision recorded');
    expect(await accounts(page,prefix)).toEqual([before[0],before[1]+2,before[2],before[3]-2]);
    exact.publicAccounts.player.gold+=2;
    exact.playerPublic.gold+=2;exact.playerPublic.available+=2;
    exact.publicAccounts[secondId(prefix)].gold-=2;
    expect(await treasuries(page)).toEqual(exact);
    expect(await page.evaluate(function (prefix) {
      const s=FB.state,M=FB.mobile;
      return [prefix==='harbor'?'harbor_following':'dune_coalition',prefix+'_second_following'].map(function (rid) {
        return M.row(s,rid).agreements.slice(-1)[0].status;
      });
    },prefix)).toEqual(['offered','active']);
    const accepted=offered.agreements[1][offered.agreements[1].length-1];
    accepted.status='active';accepted.startTurn=offered.turn;accepted.endTurn=offered.turn+accepted.duration;
    expect(await page.evaluate(function (prefix) {
      const s=FB.state,M=FB.mobile;
      return [prefix==='harbor'?'harbor_following':'dune_coalition',prefix+'_second_following'].map(function (rid) {
        return M.row(s,rid).agreements;
      });
    },prefix)).toEqual(offered.agreements);
    await page.locator('#mobile-continue').click();
    await expect(action(page,'Accept as the outside court')).toHaveCount(0);
    await back(page);
    await expect(page.locator('[data-mobile-sheet="subject-agreements"]')).toBeFocused();
    await back(page);
    await expect(choice(page,secondId(prefix))).toBeFocused();
    await close(page);
    await expect(page.locator('[data-action-id="mobile_coalition"]')).toBeFocused();
  });
  });
}

describeSharedPage('harbor reviewed target changes',sharedExample('harbor'),function () {
for (const change of ['moved','removed','replaced','ended']) {
  test('a '+change+' reviewed target cannot receive a gift or silently switch to another following',async function ({page},info) {
    await start(page,info,'harbor');
    await deed(page);
    await choice(page,secondId('harbor')).click();
    await sheet(page,'subject-contributions');
    await action(page,'Contribute private funds').click();
    await page.evaluate(function (change) {
      const s=FB.state,rid='harbor_second_following',table=s.authority.governments;
      if (change==='moved') FB.mobile.migration(s,rid).at='harbor_ridge';
      if (change==='removed') delete table[rid];
      if (change==='replaced') table[rid]=JSON.parse(JSON.stringify(table[rid]));
      if (change==='ended') s.realms[rid].alive=false;
    },change);
    const before=await page.evaluate(function () {return JSON.stringify(FB.state);});
    await page.locator('#mobile-confirm').click();
    await expect(page.locator('#gm-title')).toHaveText('Terms changed');
    expect(await page.evaluate(function () {return JSON.stringify(FB.state);})).toBe(before);
    await page.locator('#mobile-continue').click();
    if (change!=='replaced') await expect(page.locator('#gm-title')).toHaveText('Following unavailable');
    // The overview between the sheet and the list is rebuilt too, and refuses a changed target the same way.
    await back(page);
    if (change!=='replaced') await expect(page.locator('#gm-title')).toHaveText('Following unavailable');
    await back(page);
    await expect(page.locator('#gm-title')).toHaveText('Local followings');
  });
}

test('a moved list target is rejected before opening and the remaining single following opens directly',async function ({page},info) {
  await start(page,info,'harbor');
  await deed(page);
  await page.evaluate(function () {FB.mobile.migration(FB.state,'harbor_second_following').at='harbor_ridge';});
  await choice(page,secondId('harbor')).click();
  await expect(page.locator('#gm-title')).toHaveText('Following unavailable');
  await back(page);
  await close(page);
  await deed(page);
  await expect(page.locator('#mobile-list')).toContainText('Reed Following');
  await expect(page.locator('#mobile-followings')).toHaveCount(0);
  await expect(page.locator('.gm-footer').getByRole('button',{name:'Back',exact:true})).toBeDisabled();
});
});

test('the locality query preserves unrelated-household and member-principal eligibility without mutation',async function ({page},info) {
  await start(page,info,'dune');
  expect(await page.evaluate(function () {
    const s=FB.state,M=FB.mobile,home=s.player.provinceId,cid=s.player.charId;
    const before=JSON.stringify(s),rng=FB.getRngState(),uid=FB.getUidCounter();
    const local=M.localRealms(s),first=M.localRealm(s);
    const pure=before===JSON.stringify(s)&&rng===FB.getRngState()&&uid===FB.getUidCounter();
    s.player.provinceId='dune_pass';const away=M.localRealms(s);
    s.player.charId=M.members(s,'dune_second_following')[0].principal.id;
    const principal=M.localRealms(s);s.player.charId=cid;s.player.provinceId=home;
    return {local:local,first:first,pure:pure,away:away,principal:principal};
  })).toEqual({local:['dune_coalition','dune_second_following'],first:'dune_coalition',pure:true,away:[],principal:['dune_second_following']});
});

// Each route group boots at the size its case sets before the first boot.
for (const phone of [false,true]) describeSharedPage((phone?'phone':'desktop')+' selector return routes',
  sharedExample('harbor',{viewport:phone?{width:390,height:600}:{width:1100,height:600}}),function () {
for (const route of ['Back','Escape','phone Back','phone Escape','phone footer Back']) {
  if ((route.indexOf('phone')===0)!==phone) continue;
  test(route+' retains selector disclosure, scroll, exact target controls and originating focus',async function ({page},info) {
    await page.setViewportSize(route.indexOf('phone')===0?{width:390,height:600}:{width:1100,height:600});
    await start(page,info,'harbor');
    await deed(page);
    // Bound the content viewport so both real imported rows exercise nonzero
    // scroll at every browser size without adding fake people or actions.
    await page.locator('#mobile-followings').evaluate(function (list) {list.style.maxHeight='90px';list.style.overflowY='auto';});
    const details=page.locator('#mobile-followings .settcard-info').first();
    await details.dispatchEvent('click');
    await choice(page,secondId('harbor')).focus();
    const scroll=await page.locator('#mobile-followings').evaluate(function (list) {list.scrollTop=70;return list.scrollTop;});
    expect(scroll).toBeGreaterThan(0);
    await choice(page,secondId('harbor')).dispatchEvent('click');
    await sheet(page,'subject-contributions');
    const funding=action(page,'Contribute private funds');
    const fundingDetails=funding.locator('..').locator('.settcard-info');
    await fundingDetails.dispatchEvent('click');
    await funding.focus();
    const bodyScroll=await page.locator('#gm-body').evaluate(function (body) {return body.scrollTop;});
    const listScroll=await page.locator('#mobile-list').evaluate(function (list) {return list.scrollTop;});
    await funding.dispatchEvent('click');
    await page.locator('#mobile-funding').fill('6');
    if (route.indexOf('Escape')>=0) await page.keyboard.press('Escape');
    else if (route==='phone Back') await page.evaluate(function () {history.back();});
    else await back(page);
    await expect(funding).toBeFocused();
    await expect(fundingDetails).toHaveAttribute('aria-expanded','true');
    expect(await page.locator('#gm-body').evaluate(function (body) {return body.scrollTop;})).toBe(bodyScroll);
    expect(await page.locator('#mobile-list').evaluate(function (list) {return list.scrollTop;})).toBe(listScroll);
    // The amount entered in the contribution review is kept for that review.
    await funding.dispatchEvent('click');
    await expect(page.locator('#mobile-funding')).toHaveValue('6');
    if (route.indexOf('Escape')>=0) await page.keyboard.press('Escape');
    else if (route==='phone Back') await page.evaluate(function () {history.back();});
    else await back(page);
    await expect(funding).toBeFocused();
    if (route.indexOf('Escape')>=0) await page.keyboard.press('Escape');
    else if (route==='phone Back') await page.evaluate(function () {history.back();});
    else await back(page);
    // The same route first returns to the overview with the subject row focused.
    await expect(page.locator('[data-mobile-sheet="subject-contributions"]')).toBeFocused();
    if (route.indexOf('Escape')>=0) await page.keyboard.press('Escape');
    else if (route==='phone Back') await page.evaluate(function () {history.back();});
    else await back(page);
    await expect(page.locator('#gm-title')).toHaveText('Local followings');
    await expect(choice(page,secondId('harbor'))).toBeFocused();
    await expect(page.locator('#mobile-followings .settcard-info').first()).toHaveAttribute('aria-expanded','true');
    await expect.poll(function () {return page.locator('#mobile-followings').evaluate(function (list) {return list.scrollTop;});}).toBe(scroll);
    await choice(page,secondId('harbor')).dispatchEvent('click');
    await sheet(page,'subject-contributions');
    await action(page,'Contribute private funds').click();
    const before=await accounts(page,'harbor');
    await close(page);
    await expect(page.locator('[data-action-id="mobile_coalition"]')).toBeFocused();
    expect(await accounts(page,'harbor')).toEqual(before);
  });
}
});

describeSharedPage('harbor stale confirmations',sharedExample('harbor'),function () {
test('a single following stays a root after a recorded gift and rejects its old confirmation',async function ({page},info) {
  await start(page,info,'harbor');
  await page.evaluate(function () {FB.mobile.migration(FB.state,'harbor_second_following').at='harbor_ridge';});
  await deed(page);
  await sheet(page,'subject-contributions');
  await action(page,'Contribute private funds').click();
  await page.evaluate(function () {window.__followingConfirm=document.getElementById('mobile-confirm').onclick;});
  await page.locator('#mobile-confirm').click();
  const after=await accounts(page,'harbor');
  await page.locator('#mobile-continue').click();
  // Continue returns to the contributions sheet; its overview is still the root.
  await back(page);
  await expect(page.locator('[data-mobile-overview]')).toBeVisible();
  await expect(page.locator('.gm-footer').getByRole('button',{name:'Back',exact:true})).toBeDisabled();
  await page.evaluate(function () {window.__followingConfirm();});
  await expect(page.locator('#gm-title')).toHaveText('Terms changed');
  expect(await accounts(page,'harbor')).toEqual(after);
});

test('a changed outside offer cannot be accepted through the selected stale confirmation',async function ({page},info) {
  await start(page,info,'harbor',true);
  await localAtHome(page,'harbor');
  expect(await page.evaluate(function () {
    const s=FB.state,M=FB.mobile,rid='harbor_second_following';
    return M.commit(s,M.review(s,{realmId:rid,action:'offer',actor:{kind:'character',id:M.leader(s,rid).id},
      terms:{kind:'access',partnerId:'player',countyIds:[s.player.provinceId],capacity:20,allowRecruit:false,price:2,duration:20}}));
  })).toBe(true);
  await deed(page);
  await choice(page,secondId('harbor')).click();
  await sheet(page,'subject-agreements');
  await action(page,'Accept as the outside court').click();
  await expect(page.locator('#gm-body')).toContainText('Willow Company');
  await page.evaluate(function () {FB.mobile.row(FB.state,'harbor_second_following').agreements.slice(-1)[0].price=5;});
  const before=await page.evaluate(function () {return JSON.stringify(FB.state);});
  await page.locator('#mobile-confirm').click();
  await expect(page.locator('#gm-title')).toHaveText('Terms changed');
  expect(await page.evaluate(function () {return JSON.stringify(FB.state);})).toBe(before);
  await page.locator('#mobile-continue').click();
  await expect(action(page,'Accept as the outside court')).toBeFocused();
  await back(page);
  await expect(page.locator('[data-mobile-sheet="subject-agreements"]')).toBeFocused();
  await back(page);
  await expect(choice(page,secondId('harbor'))).toBeFocused();
  await close(page);
  await expect(page.locator('[data-action-id="mobile_coalition"]')).toBeFocused();
});
});
