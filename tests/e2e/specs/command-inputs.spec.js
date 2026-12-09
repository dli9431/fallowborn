'use strict';
const {test,expect}=require('../support/fixture');
const {startParityGame}=require('../support/game/parity');
const {openGameWithMods}=require('../support/game/stored-mod');
const {beginBookmarkFromTitle}=require('../support/game/bookmark-acceptance');
const {dependsOnRuntime}=require('../support/runtime-dependencies');

dependsOnRuntime(__filename,['index.html','css/style.css','data/mobile_confederations.js','data/units.js','data/technology.js',
  'data/bookmark_1241_operations.js','data/starts_1241.js','data/starts_mobile_leaders.js',
  'js/ui_mobile.js','js/ui_misc.js','js/ui_modals.js','js/mobile_confederations.js','js/mobile_command.js',
  'js/mobile_columns.js','js/mobile_camps.js','js/home_authority.js','js/armies.js','js/technology.js','js/treasury.js',
  'js/market.js','js/population.js','js/authority.js','js/governments.js','js/mods.js','js/world.js','js/starts.js',
  'js/bookmark_setup.js','js/main.js']);

test.describe.configure({mode:'parallel'});

const BATU='mongol_western_command_1241';
const PHONE={width:390,height:844},DESKTOP={width:1280,height:800};

async function startBatu(page,info) {
  await startParityGame(page,info,{bookmark:'1241',scenario:'batu_1241',declaredOpening:true});
  await page.evaluate(function () {FB.game.setPaused(true);});
}
/* Begins an imported example as its following's leader and returns the following. */
async function startExample(page,info,fixture,prefix) {
  await openGameWithMods(page,info,require('../fixtures/authoring/'+fixture+'.json'));
  await page.waitForFunction(function (prefix) {return window.FB && FB.game && FB.game.bootReady && FBDATA.bookmarks[prefix+'_world'];},prefix);
  await beginBookmarkFromTitle(page,prefix+'_world',prefix+'_household');
  return page.evaluate(function () {
    const s=FB.state,rid=FB.campaignBookmark(s).realms.find(function (r) {return r.mobile;}).id;
    FB.game.setPaused(true);
    s.player.charId=FB.mobile.row(s,rid).leaderId;
    // Each commit records the reviewed terms it received, before it runs.
    const M=FB.mobile,commit=M.commit;window.commandInputsCommits=[];
    M.commit=function (state,reviewed) {
      const entry={terms:JSON.parse(JSON.stringify(reviewed && reviewed.request ? reviewed.request.terms : null))};
      window.commandInputsCommits.push(entry);entry.ok=!!commit.apply(this,arguments);return entry.ok;
    };
    return rid;
  });
}

/* The open review: its form, the field rows it shows, its confirmation, any
   repeated button name, destination choices and layout faults (a label not
   above its control, a narrow field, a small step button, sideways scroll). */
function reviewFacts() {
  const body=document.getElementById('gm-body'),review=document.getElementById('mobile-review'),faults=[];
  const rows=Array.from(review.querySelectorAll('[data-mobile-fields] [data-form-row]'));
  rows.forEach(function (row) {
    const id=row.getAttribute('data-form-row'),label=row.querySelector('.form-row-label');
    const controls=Array.from(row.querySelectorAll('input, select, button')).filter(function (c) {return c.getBoundingClientRect().width>0;});
    if (!label || !controls.length) {faults.push(id+' lacks its label or control');return;}
    const l=label.getBoundingClientRect();
    controls.forEach(function (c) {
      const r=c.getBoundingClientRect();
      if (l.bottom>r.top+1) faults.push('label of '+id+' is not above '+(c.id || c.tagName));
      if (c.classList.contains('form-row-step') && (r.width<44 || r.height<44)) faults.push(c.getAttribute('aria-label')+' is smaller than 44px');
      if ((c.tagName==='SELECT' || c.type==='number' || c.type==='search') && r.width<100) faults.push(c.id+' is narrower than 100px');
    });
  });
  if (body.scrollWidth>body.clientWidth+1) faults.push('modal body scrolls sideways');
  if (document.documentElement.scrollWidth>document.documentElement.clientWidth+1) faults.push('page scrolls sideways');
  const names=Array.from(body.querySelectorAll('button')).filter(function (b) {
    return !b.classList.contains('settcard-info') && !b.closest('.gm-footer');
  }).map(function (b) {return (b.getAttribute('aria-label') || b.textContent).trim();});
  const confirm=document.getElementById('mobile-confirm'),county=document.getElementById('mobile-county');
  return {form:review.getAttribute('data-mobile-form'),fields:rows.map(function (row) {return row.getAttribute('data-form-row');}).sort(),
    confirm:confirm ? confirm.firstChild.textContent.trim() : null,repeated:names.filter(function (n,i) {return names.indexOf(n)!==i;}),
    destinations:county ? county.options.length : 0,faults:faults};
}
function expectedFields(action) {
  const ids=action.fields.map(function (f) {return f.id;});
  if (ids.indexOf('mobile-county')>=0) ids.push('mobile-county-search');
  return ids.sort();
}
/* The current model's action using a form, on a sheet when given. Each
   opening seed is tried in turn; the first whose review allows its terms is
   returned with that seed. */
async function pick(page,rid,form,sheet,seeds) {
  const found=await page.evaluate(function (input) {
    for (const seed of input.seeds) {
      const a=FB.ui.mobileCommandModel(input.rid,seed).actions.filter(function (a) {
        return a.form===input.form && !a.omitted && (!input.sheet || a.sheet===input.sheet);
      })[0];
      if (a && a.allowed) return {seed:seed,id:a.id,sheet:a.sheet,label:a.label,terms:a.terms,fields:a.fields};
    }
    return null;
  },{rid:rid,form:form,sheet:sheet || null,seeds:seeds || [{}]});
  expect(found,form+' is available in this example').not.toBeNull();
  return found;
}
function field(action,id) {return action.fields.filter(function (f) {return f.id===id;})[0];}
async function openCommand(page,rid,seed) {
  await page.evaluate(function (input) {FB.ui.closeModal();FB.ui.showMobileConfederation(input.rid,input.seed);},{rid:rid,seed:seed || {}});
  await expect(page.locator('[data-mobile-overview]')).toBeVisible();
}
/* Presses Tab until the matching element has focus. */
async function tabTo(page,selector) {
  for (let i=0;i<150;i++) {
    if (await page.evaluate(function (selector) {const a=document.activeElement;return !!a && a.matches(selector);},selector)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab never reached '+selector);
}
/* From the overview, opens the sheet and then the action's review by keyboard alone. */
async function openByKeyboard(page,action) {
  await tabTo(page,'[data-mobile-sheet="'+action.sheet+'"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-mobile-view="'+action.sheet+'"]')).toBeVisible();
  // The sheet itself asks for nothing.
  expect(await page.locator('#mobile-list').evaluate(function (list) {
    return list.querySelectorAll('input, select, textarea, .form-row').length;
  })).toBe(0);
  if (!(await page.locator('[id="'+action.id+'"]').isVisible())) {
    await tabTo(page,'#mobile-blocked-toggle');
    await page.keyboard.press('Enter');
  }
  await tabTo(page,'[id="'+action.id+'"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('#mobile-review')).toBeVisible();
  const facts=await page.evaluate(reviewFacts);
  expect(facts.fields,action.label).toEqual(expectedFields(action));
  expect(facts.repeated,action.label).toEqual([]);
  expect(facts.faults,action.label).toEqual([]);
}
async function typeNumber(page,id,value) {
  await tabTo(page,'#'+id);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(String(value));
  await expect(page.locator('#'+id)).toHaveValue(String(value));
  await expect(page.locator('#'+id)).toBeFocused();
}
async function typeCounty(page,countyId) {
  const name=await page.evaluate(function (pid) {return FB.world.byId[pid].name;},countyId);
  await tabTo(page,'#mobile-county-search');
  await page.keyboard.type(name);
  await expect(page.locator('#mobile-county')).toHaveValue(countyId);
  await expect(page.locator('#mobile-county-search')).toBeFocused();
}
/* Confirms the open review by keyboard; returns the terms it committed. The
   confirmation's own name is its first text, before its note. */
async function confirmByKeyboard(page,name) {
  const confirm=page.locator('#mobile-confirm');
  await expect(confirm).toBeEnabled();
  const label=await confirm.evaluate(function (button) {return button.firstChild.textContent.trim();});
  if (name instanceof RegExp) expect(label).toMatch(name);
  else expect(label).toBe(name);
  const index=await page.evaluate(function () {return window.commandInputsCommits.length;});
  await tabTo(page,'#mobile-confirm');
  await page.keyboard.press('Enter');
  await expect(page.locator('#gm-title')).toHaveText('Decision recorded');
  await tabTo(page,'#mobile-continue');
  await page.keyboard.press('Enter');
  await expect(page.locator('#mobile-review')).toHaveCount(0);
  const committed=await page.evaluate(function (index) {return window.commandInputsCommits[index];},index);
  expect(committed.ok).toBe(true);
  return committed.terms;
}

test('the limit, class and destination reads are pure, bounded and refuse every amount outside them',async function ({page},info) {
  await startBatu(page,info);
  const result=await page.evaluate(function (rid) {
    const s=FB.state,M=FB.mobile,r=M.row(s,rid),moving=M.migration(s,rid),actor={kind:'character',id:r.leaderId};
    const c=M.columnSnapshot(s,rid).entries.filter(function (e) {return e.host;})[0];
    const before=JSON.stringify(s),rng=FB.getRngState(),uid=FB.getUidCounter();
    const units=M.trainableUnits(s,rid);
    const near=M.nearbyCounties(s,c.host.at,{limit:12,army:c.host}),steps=M.nearbyCounties(s,moving.at,{limit:5,includeOrigin:true});
    let tested=0;
    const none=M.nearbyCounties(s,moving.at,{limit:12,accept:function () {tested++;return false;}});
    const unit=Object.keys(c.host.units).filter(function (id) {return c.host.units[id]>0;})[0];
    const split=M.columnTermLimits(s,rid,'split',{columnId:c.id,otherColumnId:c.id,unitId:unit,count:1}).count;
    const recruit=M.columnTermLimits(s,rid,'recruit',{columnId:c.id,unitId:units.trainable[0],count:1}).count;
    const offer=M.termLimits(s,rid,'offer',{kind:'access',partnerId:s.owner[moving.at],countyIds:[moving.at],capacity:1,allowRecruit:true,price:0,duration:1});
    const candidates=M.columnCommanderCandidates(s,rid,c.id);
    function refused(action,terms) {return !M.reviewColumns(s,{realmId:rid,action:action,terms:terms,actor:actor}).review.allowed;}
    const outside=[refused('split',{columnId:c.id,otherColumnId:c.id,unitId:unit,count:split.min-1}),
      refused('split',{columnId:c.id,otherColumnId:c.id,unitId:unit,count:split.max+1}),
      refused('recruit',{columnId:c.id,unitId:units.trainable[0],count:recruit.max+1})];
    const pure=before===JSON.stringify(s) && rng===FB.getRngState() && uid===FB.getUidCounter();
    return {pure:pure,outside:outside,
      disjoint:units.missing.every(function (m) {return units.trainable.indexOf(m.unitId)<0;}),
      missingUnmet:units.missing.every(function (m) {return !FB.techRequirementMet(s,m.requiresTech,rid);}),
      trainableUnlocked:units.trainable.every(function (id) {return FB.unitClassUnlocked(s,id,rid);}),
      near:near.length>0 && near.length<=12 && near.every(function (n,i) {
        return n.countyId!==c.host.at && !!s.owner[n.countyId] && !FB.world.byId[n.countyId].wasteland &&
          typeof n.days==='number' && (!i || near[i-1].days<=n.days);
      }),
      steps:steps.length<=5 && steps.every(function (n) {return n.days===null;}) &&
        (s.owner[moving.at] ? steps[0].countyId===moving.at : steps.every(function (n) {return n.countyId!==moving.at;})),
      bounded:none.length===0 && tested<=72,
      limits:{split:typeof split.min==='number',recruit:recruit.min>=1,duration:offer.duration.max===1440,
        capacity:offer.capacity.min===1},
      candidates:candidates.every(function (id) {return id!==c.commanderId && !!s.chars[id];})};
  },BATU);
  expect(result).toEqual({pure:true,outside:[true,true,true],disjoint:true,missingUnmet:true,trainableUnlocked:true,near:true,
    steps:true,bounded:true,limits:{split:true,recruit:true,duration:true,capacity:true},candidates:true});
});

test('Batu sheets ask for nothing and each review shows only its own fields without quoting every route',async function ({page},info) {
  await startBatu(page,info);
  await page.setViewportSize(PHONE);
  const model=await page.evaluate(function (rid) {return FB.ui.mobileCommandModel(rid);},BATU);
  const column=model.sheets.filter(function (k) {return /^column-/.test(k);})[0];
  const sheets=model.sheets.filter(function (k) {return !/^column-/.test(k) || k===column;});
  await page.evaluate(function (rid) {
    // Counts the whole-route quotes a sheet runs as it opens.
    const plan=FB.armyOrderPlan;window.commandInputsRoutes={};
    FB.armyOrderPlan=function (s,army,destination) {window.commandInputsRoutes[destination]=true;return plan.apply(this,arguments);};
    FB.ui.showMobileConfederation(rid);
  },BATU);
  let reviews=0;
  for (const key of sheets) {
    await page.evaluate(function () {window.commandInputsRoutes={};});
    await page.locator('[data-mobile-sheet="'+key+'"]').click();
    await expect(page.locator('[data-mobile-view="'+key+'"]')).toBeVisible();
    expect(await page.locator('#mobile-list').evaluate(function (list) {
      return list.querySelectorAll('input, select, textarea, .form-row').length;
    }),key).toBe(0);
    expect(await page.evaluate(function () {return Object.keys(window.commandInputsRoutes).length;}),key).toBeLessThan(20);
    for (const action of model.actions.filter(function (a) {return a.sheet===key && !a.omitted && a.form && a.openable;})) {
      const card=page.locator('[id="'+action.id+'"]');
      if (!(await card.isVisible())) await page.locator('#mobile-blocked-toggle').click();
      await card.click();
      const facts=await page.evaluate(reviewFacts);
      expect(facts.form,action.label).toBe(action.form);
      expect(facts.fields,action.label).toEqual(expectedFields(action));
      expect(facts.repeated,action.label).toEqual([]);
      expect(facts.faults,action.label).toEqual([]);
      expect(facts.destinations,action.label).toBeLessThanOrEqual(13);
      expect(facts.confirm,action.label).not.toBe('');
      expect(facts.confirm,action.label).not.toBe('Confirm');
      // A refused amount names its reason beside its own field and keeps Confirm disabled.
      for (const f of action.fields.filter(function (f) {return f.error;})) {
        await expect(page.locator('#'+f.id+'-error'),action.label).toHaveText(f.error);
        await expect(page.locator('#mobile-confirm')).toBeDisabled();
      }
      reviews++;
      await page.keyboard.press('Escape');
      await expect(card).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-mobile-sheet="'+key+'"]')).toBeFocused();
  }
  expect(reviews).toBeGreaterThan(4);
});

test('Batu column and agreement reviews lay out their fields at 1280 pixels',async function ({page},info) {
  await startBatu(page,info);
  await page.setViewportSize(DESKTOP);
  const model=await page.evaluate(function (rid) {return FB.ui.mobileCommandModel(rid);},BATU);
  const column=model.sheets.filter(function (k) {return /^column-/.test(k);})[0];
  const actions=model.actions.filter(function (a) {
    return (a.sheet===column || a.sheet==='subject-agreements') && !a.omitted && a.form && a.openable;
  });
  expect(actions.length).toBeGreaterThan(2);
  await page.evaluate(function (rid) {FB.ui.showMobileConfederation(rid);},BATU);
  for (const key of [column,'subject-agreements']) {
    await page.locator('[data-mobile-sheet="'+key+'"]').click();
    for (const action of actions.filter(function (a) {return a.sheet===key;})) {
      const card=page.locator('[id="'+action.id+'"]');
      if (!(await card.isVisible())) await page.locator('#mobile-blocked-toggle').click();
      await card.click();
      const facts=await page.evaluate(reviewFacts);
      expect(facts.fields,action.label).toEqual(expectedFields(action));
      expect(facts.faults,action.label).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(card).toBeFocused();
    }
    await page.keyboard.press('Escape');
  }
});

test('a reunion, division and commander change work from their own reviews by keyboard at phone size',async function ({page},info) {
  await page.setViewportSize(PHONE);
  const rid=await startExample(page,info,'mobile-columns-dune','dune');
  const ids=await page.evaluate(function (rid) {return FB.mobile.row(FB.state,rid).columns.entries.map(function (c) {return c.id;});},rid);
  expect(ids.length).toBe(2);
  const sheet='column-'+ids[0];

  // Reunite the second column into the first; the other column is its only field.
  const reunite=await pick(page,rid,'column-reunite',sheet);
  expect(field(reunite,'mobile-other-column').value).toBe(ids[1]);
  await openCommand(page,rid);
  await openByKeyboard(page,reunite);
  await tabTo(page,'#mobile-other-column');
  await expect(page.locator('#mobile-other-column')).toHaveValue(ids[1]);
  const reunited=await confirmByKeyboard(page,/^Reunite .+ into /);
  expect(reunited).toEqual({columnId:ids[0],otherColumnId:ids[1]});
  expect(await page.evaluate(function (rid) {return FB.mobile.row(FB.state,rid).columns.entries[1].status;},rid)).toBe('retired');

  // Divide the least lawful number into the retired column.
  const divide=await pick(page,rid,'column-divide',sheet);
  const count=field(divide,'mobile-count');
  await page.keyboard.press('Escape');
  await openByKeyboard(page,divide);
  await typeNumber(page,'mobile-count',count.min);
  await expect(page.locator('#mobile-count')).toHaveAttribute('min',String(count.min));
  await expect(page.locator('#mobile-count')).toHaveAttribute('max',String(count.max));
  const divided=await confirmByKeyboard(page,new RegExp('^Move '+count.min+' fighters? into '));
  expect(divided).toEqual({columnId:ids[0],otherColumnId:ids[1],unitId:field(divide,'mobile-unit').value,count:count.min});
  expect(await page.evaluate(function (rid) {
    const s=FB.state,c=FB.mobile.row(s,rid).columns.entries[1];
    return s.armies.filter(function (a) {return a.id===c.hostId;})[0].men;
  },rid)).toBe(count.min);

  // Assign another existing member as the first column's commander.
  const assign=await pick(page,rid,'column-assign',sheet);
  const candidate=field(assign,'mobile-commander').value;
  await page.keyboard.press('Escape');
  await openByKeyboard(page,assign);
  await tabTo(page,'[data-mobile-candidate="'+candidate+'"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-mobile-candidate="'+candidate+'"]')).toHaveAttribute('aria-pressed','true');
  const assigned=await confirmByKeyboard(page,/^Make .+ commander of /);
  expect(assigned).toEqual({columnId:ids[0],candidateId:candidate});
  expect(await page.evaluate(function (rid) {return FB.mobile.row(FB.state,rid).columns.entries[0].commanderId;},rid)).toBe(candidate);
});

test('a column recruitment, march order and camp move work from their own reviews by keyboard at phone size',async function ({page},info) {
  await page.setViewportSize(PHONE);
  const rid=await startExample(page,info,'mobile-columns-dune','dune');
  const setup=await page.evaluate(function (rid) {
    const s=FB.state,M=FB.mobile,r=M.row(s,rid),[a,b]=r.columns.entries,actor={kind:'character',id:r.leaderId};
    // Return the second column's fighters to camp so it can be raised again.
    const demustered=M.commit(s,M.reviewColumns(s,{realmId:rid,action:'demuster',terms:{columnId:b.id},actor:actor}));
    const units=M.trainableUnits(s,rid);
    return {first:a.id,second:b.id,demustered:demustered,trainable:units.trainable,
      missing:units.missing.map(function (m) {return FB.dataText(s,null,'unitClass',m.unitId,FBDATA.unitClasses[m.unitId],'name',{});})};
  },rid);
  expect(setup.demustered).toBe(true);

  // Recruitment lists only trainable classes and names those still missing technology.
  const recruit=await pick(page,rid,'column-train','column-'+setup.second,[{},{'mobile-unit':'arch'}]);
  const count=field(recruit,'mobile-count');
  await openCommand(page,rid,recruit.seed);
  await openByKeyboard(page,recruit);
  const options=await page.locator('#mobile-unit option').evaluateAll(function (nodes) {return nodes.map(function (n) {return n.value;});});
  expect(options.filter(function (id) {return setup.trainable.indexOf(id)<0;})).toEqual([]);
  for (const name of setup.missing) await expect(page.locator('#mobile-review-live')).toContainText(name);
  await expect(page.locator('label[for="mobile-count"]')).toHaveText('Fighters to train');
  await typeNumber(page,'mobile-count',count.min);
  const recruited=await confirmByKeyboard(page,new RegExp('^Train '+count.min+' fighters? as .+ for '));
  expect(recruited).toEqual({columnId:setup.second,unitId:field(recruit,'mobile-unit').value,count:count.min});

  // Agree lawful passage, then order the column without the court and move the camp with the other.
  const roles=await page.evaluate(function (rid) {
    const s=FB.state,M=FB.mobile,r=M.row(s,rid);
    const offer=M.review(s,{realmId:rid,action:'offer',actor:{kind:'realm',id:rid},
      terms:{kind:'access',partnerId:'dune_oasis',countyIds:['dune_well','dune_flats'],capacity:M.total(s,rid),allowRecruit:false,price:0,duration:20}});
    const agreed=M.commit(s,offer) && M.commit(s,M.review(s,{realmId:rid,action:'accept',
      terms:{agreementId:r.agreements[r.agreements.length-1].id},actor:{kind:'realm',id:'dune_oasis'}}));
    const court=M.columnCampHost(s,rid),entries=r.columns.entries;
    const escort=entries.filter(function (c) {return court && c.hostId===court.id;})[0] || entries[0];
    const ordered=entries.filter(function (c) {return c!==escort;})[0];
    return {agreed:agreed,escort:escort.id,order:ordered.id,
      origin:s.armies.filter(function (a) {return a.id===ordered.hostId;})[0].at};
  },rid);
  expect(roles.agreed).toBe(true);
  const order=await pick(page,rid,'column-order','column-'+roles.order,[{'mobile-county':'dune_flats'}]);
  await openCommand(page,rid);
  await openByKeyboard(page,order);
  // An order never starts on the column's own county.
  await expect(page.locator('#mobile-county option[value="'+roles.origin+'"]')).toHaveCount(0);
  await typeCounty(page,'dune_flats');
  const ordered=await confirmByKeyboard(page,/^Send .+ to /);
  expect(ordered).toEqual({columnId:roles.order,countyId:'dune_flats'});

  const move=await pick(page,rid,'column-escort','column-'+roles.escort,[{'mobile-county':'dune_flats'}]);
  await openCommand(page,rid);
  await openByKeyboard(page,move);
  await typeCounty(page,'dune_flats');
  const moved=await confirmByKeyboard(page,/^Move the camp with .+ to /);
  expect(moved).toEqual({columnId:roles.escort,countyId:'dune_flats'});
});

test('a food purchase, access offer and recruitment take their own amounts, keep them on Back and refuse amounts above the limit',async function ({page},info) {
  await page.setViewportSize(PHONE);
  const rid=await startExample(page,info,'expedition-supply-harbor','harbor');
  // Each limit is enforced by its own review: one past it is refused.
  const limits=await page.evaluate(function (rid) {
    const s=FB.state,M=FB.mobile,at=M.migration(s,rid).at,actor={kind:'character',id:s.player.charId};
    const before=JSON.stringify(s),rng=FB.getRngState(),uid=FB.getUidCounter();
    const trade=M.termLimits(s,rid,'trade',{countyId:at,count:1,direction:'buy'}).count;
    const unit=M.trainableUnits(s,rid).trainable[0];
    const recruit=M.termLimits(s,rid,'recruit',{count:1,unitId:unit}).count;
    function refused(action,terms) {return !M.review(s,{realmId:rid,action:action,terms:terms,actor:actor}).review.allowed;}
    const outside=[refused('trade',{countyId:at,count:trade.max+1,direction:'buy'}),refused('trade',{countyId:at,count:0,direction:'buy'}),
      refused('recruit',{count:recruit.max+1,unitId:unit})];
    return {outside:outside,pure:before===JSON.stringify(s) && rng===FB.getRngState() && uid===FB.getUidCounter()};
  },rid);
  expect(limits).toEqual({outside:[true,true,true],pure:true});

  // Food: an amount above the limit names it beside the field and cannot be confirmed.
  const buy=await pick(page,rid,'food-buy','subject-supplies');
  const amount=field(buy,'mobile-count');
  await openCommand(page,rid);
  await openByKeyboard(page,buy);
  await expect(page.locator('label[for="mobile-count"]')).toHaveText('Food to buy');
  await expect(page.locator('#mobile-count-hint')).not.toHaveText('');
  await typeNumber(page,'mobile-count',amount.max+1);
  await expect(page.locator('#mobile-count-error')).toContainText('The most you can choose now is');
  await expect(page.locator('#mobile-count')).toHaveAttribute('aria-invalid','true');
  await expect(page.locator('#mobile-confirm')).toBeDisabled();
  // Back keeps the entered amount and its reason.
  await page.keyboard.press('Escape');
  await expect(page.locator('[id="'+buy.id+'"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#mobile-count')).toHaveValue(String(amount.max+1));
  await expect(page.locator('#mobile-count-error')).toContainText('The most you can choose now is');
  // The cost follows the amount while focus stays in the field.
  const over=await page.locator('#mobile-review-live').textContent();
  const wanted=Math.min(3,amount.max);
  await typeNumber(page,'mobile-count',wanted);
  await expect(page.locator('#mobile-count-error')).toHaveText('');
  expect(await page.locator('#mobile-review-live').textContent()).not.toBe(over);
  const bought=await confirmByKeyboard(page,'Buy '+wanted+' food');
  expect(bought).toEqual(Object.assign({},buy.terms,{count:wanted}));

  // Access: the county, people hosted, payment and term are the offer's own fields.
  const offer=await pick(page,rid,'offer-access','subject-agreements');
  const hosted=field(offer,'mobile-count');
  await page.keyboard.press('Escape');
  await openByKeyboard(page,offer);
  if (hosted.max!==null) {
    await typeNumber(page,'mobile-count',hosted.max+1);
    await expect(page.locator('#mobile-count-error')).toContainText('The most you can choose now is');
    await expect(page.locator('#mobile-confirm')).toBeDisabled();
  }
  await typeNumber(page,'mobile-count',hosted.min);
  const offered=await confirmByKeyboard(page,/^Offer access in .+ to /);
  expect(offered).toEqual(Object.assign({},offer.terms,{capacity:hosted.min}));

  // Recruitment into the field host.
  const recruit=await pick(page,rid,'host-train','field-host',[{},{'mobile-unit':'arch'}]);
  const fighters=field(recruit,'mobile-count'),wantedMen=Math.min(10,fighters.max);
  await openCommand(page,rid,recruit.seed);
  await openByKeyboard(page,recruit);
  await typeNumber(page,'mobile-count',wantedMen);
  const recruited=await confirmByKeyboard(page,new RegExp('^Recruit '+wantedMen+' fighters? as '));
  expect(recruited).toEqual({count:wantedMen,unitId:field(recruit,'mobile-unit').value});
});
