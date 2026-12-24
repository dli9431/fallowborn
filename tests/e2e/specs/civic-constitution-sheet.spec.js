'use strict';
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { startParityGame } = require('../support/game/parity');

dependsOnRuntime(__filename, [
  'index.html', 'css/style.css', 'data/civic_profiles.js', 'data/bookmark_1204.js', 'data/actions.js',
  'data/political_institutions.js', 'data/economy.js', 'data/bookmark_1241_operations.js',
  'data/bookmark_1241_core_starts.js', 'data/mobile_confederations.js',
  'js/civic_conversion.js', 'js/government_civic.js', 'js/government_support.js', 'js/civic_strategies.js',
  'js/civic_transactions.js', 'js/civic_validation.js', 'js/governments.js', 'js/authority.js',
  'js/office_mandates.js', 'js/wars.js', 'js/actions.js', 'js/economy.js', 'js/mobile_confederations.js',
  'js/ui_civic.js', 'js/ui_misc.js', 'js/ui_modals.js', 'js/portrait.js', 'js/main.js'
]);

test.describe.configure({ mode:'parallel' });

/* An independent landed court at Genoa with the player as a qualified
   resident. opts.dips gives one generated resident per entry with every skill
   at that value; opts.office gives the player a public appointment from the court. */
async function stage(page, info, opts) {
  await startParityGame(page, info, { bookmark:'1204', code:'CIVIC-1204-farmer-venezia-m-Leo' });
  return page.evaluate(function (opts) {
    const s = FB.state, oldId = 'fixture_old_court', cap = 'genoa';
    FB.game.setPaused(true);
    s.realms[oldId] = { id:oldId, name:'Existing local court', color:'#658b95', capital:cap, rank:1, alive:true, liege:null,
      religion:'catholic', aggression:0, op:0, war:null, ruler:{ name:'Existing ruler', sex:'m', born:1164, age:40, mar:4, generation:3 } };
    s.authority.governments[oldId] = { formId:'territorial', sinceTurn:0 }; s.owner[cap] = oldId; s.holder[cap] = oldId;
    FB.governments.invalidate(); FB.invalidateRealmCache(); FB.ensureRealmSuccession(s, oldId); FB.materializeRealmRuler(s, oldId); FB.treasuryInitialize(s);
    s.realms[oldId].treasury.gold = 90;
    s.player.provinceId = cap; s.player.liege = oldId;
    const me = s.chars[s.player.charId];
    s.player.tier = 1; s.player.gold = 100; me.born = s.date.year - 30; delete me.unfree; me.homeProvinceId = cap; me.sex = 'm';
    FB.SKILLS.forEach(function (k) { me.skills[k] = 10; }); FB.careerOf(s, me).experience = 5;
    const residents = (opts.dips || [10, 10]).map(function (dip, i) {
      const c = FB.makeCharacter(s, { name:'Existing resident ' + (i + 1), sex:'f', born:1174, culture:FB.world.byId[cap].culture,
        religion:'catholic', station:1, quality:1, traitsN:1 });
      c.homeProvinceId = cap; FB.SKILLS.forEach(function (k) { c.skills[k] = dip; }); FB.careerOf(s, c).experience = 5;
      return c.id;
    });
    let office = null;
    if (opts.office) {
      office = FB.authorityAppoint(s, { officeId:'civic_delegate', institutionId:oldId, appointer:{ kind:'realm', id:oldId },
        holder:{ kind:'character', id:s.player.charId }, scope:{ kind:'county', id:cap } });
      if (!office) throw new Error('Proposer office fixture unavailable');
    }
    const head = FB.realmRulerCharacterSnapshot(s, oldId);
    return { oldId:oldId, cap:cap, residents:residents, me:s.player.charId, office:office && office.id, ruler:head && head.id,
      founders:[s.player.charId].concat(residents.slice(0, 2)) };
  }, opts || {});
}

function deedShown() { return FB.deeds.action('civic_constitution').show(FB.state); }

async function closeSheet(page) {
  await page.evaluate(function () { FB.ui.closeModal(); });
  await expect(page.locator('#genmodal')).toBeHidden();
}

test('a commoner and a household servant are refused; a castellan adopts and a lost castellany is stale', async function ({ page }, info) {
  const ids = await stage(page, info, {});
  const result = await page.evaluate(function (ids) {
    const s = FB.state, V = FB.civicGovernment, terms = { profileId:'civic_service_city', incumbents:ids.founders };
    const before = JSON.stringify(s), rng = FB.getRngState() >>> 0, uid = FB.getUidCounter();
    const commoner = { shown:FB.deeds.action('civic_constitution').show(s), reason:V.conversionQuote(s, ids.oldId, terms).reason };
    V.conversionApplies(s, ids.oldId); V.conversionProposer(s, ids.oldId); V.conversionObligations(s, ids.oldId);
    V.conversionPeople(s, ids.oldId, terms.profileId);
    const pure = before === JSON.stringify(s) && rng === (FB.getRngState() >>> 0) && uid === FB.getUidCounter();
    s.player.householdService = { v:1, charId:s.player.charId, roleId:Object.keys(FBDATA.householdServiceRoles)[0], status:'active',
      employerId:ids.ruler, serial:1, experience:{}, held:{}, workedDays:0 };
    const servant = { record:!!FB.householdServiceRecord(s), shown:FB.deeds.action('civic_constitution').show(s),
      reason:V.conversionQuote(s, ids.oldId, terms).reason };
    delete s.player.householdService;
    s.player.castellany = { provinceId:ids.cap, appointerId:ids.oldId, holderCharId:s.player.charId, tenure:'life',
      grantTurn:s.turn, expiryTurn:null, renewal:null, previousTier:2 };
    const castellan = { shown:FB.deeds.action('civic_constitution').show(s), allowed:V.conversionQuote(s, ids.oldId, terms).allowed,
      ending:V.conversionQuote(s, ids.oldId, terms).ending };
    return { commoner:commoner, pure:pure, servant:servant, castellan:castellan };
  }, ids);
  expect(result).toEqual({ commoner:{ shown:false, reason:'proposer' }, pure:true,
    servant:{ record:true, shown:false, reason:'proposer' }, castellan:{ shown:true, allowed:true, ending:[] } });

  await page.evaluate(function () { const d = FB.deeds.action('civic_constitution'); d.run(FB.state); });
  await expect(page.locator('[data-civic-proposer]')).toContainText('castellan of');
  await page.locator('#civic-conversion-review').click();
  await expect(page.locator('#civic-convert')).toContainText('Adopt the constitution');
  // Losing the castellany between review and confirmation makes the review stale.
  const saved = await page.evaluate(function () { const k = FB.state.player.castellany; delete FB.state.player.castellany; return k; });
  await page.locator('#civic-convert').click();
  await expect(page.locator('#gm-body')).toContainText('Review current terms again. Nothing was spent.');
  expect(await page.evaluate(function (id) { return FB.civicGovernment.row(FB.state, id); }, ids.oldId)).toBeNull();
  await page.locator('#civic-conversion-continue').click();
  await expect(page.locator('#civic-conversion-review')).toBeDisabled();
  await expect(page.locator('#civic-conversion-review')).toContainText('Only the court’s ruler or one of its officeholders may propose a constitution.');
  // Without a proposer the rule stands as a warning, not as the name of one.
  await expect(page.locator('[data-civic-proposer] .warnote')).toHaveText('Only the court’s ruler or one of its officeholders may propose a constitution.');
  await expect(page.locator('[data-civic-proposer]')).not.toContainText('Proposed by');
  await page.evaluate(function (k) { FB.state.player.castellany = k; FB.ui.showCivicConstitution('fixture_old_court'); }, saved);
  await page.locator('#civic-conversion-review').click();
  await page.locator('#civic-convert').click();
  await expect(page.locator('#gm-body')).toContainText('The civic institution now holds public authority.');
  const after = await page.evaluate(function (ids) {
    const s = FB.state, V = FB.civicGovernment;
    return { civic:!!V.row(s, ids.oldId), castellany:!!FB.castellanyOf(s), valid:V.validate(s) };
  }, ids);
  expect(after).toEqual({ civic:true, castellany:true, valid:true });
});

test('an appointed officer adopts once and a refused or stale confirmation ends nothing', async function ({ page }, info) {
  const ids = await stage(page, info, { office:true });
  expect(await page.evaluate(deedShown)).toBe(true);
  await page.evaluate(function () { FB.deeds.action('civic_constitution').run(FB.state); });
  await expect(page.locator('[data-civic-proposer]')).toContainText('Civic delegate');
  await expect(page.locator('[data-civic-proposer]')).toContainText('Ends on adoption');
  await expect(page.locator('#civic-conversion-review')).toBeEnabled();

  // Another holder's appointment still refuses the change and is named.
  const other = await page.evaluate(function (ids) {
    const s = FB.state, row = FB.authorityAppoint(s, { officeId:'judicial_vicar', institutionId:ids.oldId, appointer:{ kind:'realm', id:ids.oldId },
      holder:{ kind:'character', id:ids.residents[0] }, scope:{ kind:'county', id:ids.cap } });
    FB.ui.showCivicConstitution(ids.oldId);
    return { id:row && row.id, name:FB.fullName(s.chars[ids.residents[0]]),
      reason:FB.civicGovernment.conversionQuote(s, ids.oldId, { profileId:'civic_service_city', incumbents:ids.founders }).reason };
  }, ids);
  expect(other.reason).toBe('existing_obligations');
  await expect(page.locator('[data-civic-obligations]')).toContainText(other.name);
  await expect(page.locator('#civic-conversion-review')).toBeDisabled();
  await expect(page.locator('#civic-conversion-review')).toContainText('The appointment of ' + other.name + ' as Judicial vicar must end first.');

  // A person with two offices from this court is one row naming both.
  const second = await page.evaluate(function (input) {
    const s = FB.state, first = s.authority.appointments.find(function (a) { return a.id === input.first; });
    const copy = JSON.parse(JSON.stringify(first));
    copy.id = 'fixture_second_office'; copy.officeId = 'defensor_civitatis';
    s.authority.appointments.push(copy);
    FB.ui.showCivicConstitution(input.oldId);
    return FB.officeText(s, 'defensor_civitatis', 'name');
  }, { first:other.id, oldId:ids.oldId });
  const holder = page.locator('[data-civic-obligations] .review-person').filter({ hasText:other.name });
  await expect(holder).toHaveCount(1);
  await expect(holder).toContainText('Judicial vicar, ' + second);
  await page.evaluate(function () {
    const a = FB.state.authority;
    a.appointments = a.appointments.filter(function (row) { return row.id !== 'fixture_second_office'; });
  });
  expect(await page.evaluate(function (ids) {
    return FB.state.authority.appointments.filter(function (a) { return a.id === ids.office; })[0].status;
  }, ids)).toBe('active');
  await page.evaluate(function (input) {
    FB.authorityAppointmentTransition(FB.state, input.id, 'remove'); FB.ui.showCivicConstitution(input.oldId, { nominees:input.founders });
  }, { id:other.id, oldId:ids.oldId, founders:ids.founders });

  // A stale confirmation ends nothing; Continue returns to the sheet.
  await page.locator('#civic-conversion-review').click();
  await expect(page.locator('#gm-body')).toContainText('Ends on adoption');
  await page.evaluate(function (id) { FB.state.realms[id].treasury.gold++; }, ids.oldId);
  await page.locator('#civic-convert').click();
  await expect(page.locator('#gm-body')).toContainText('Review current terms again. Nothing was spent.');
  const stale = await page.evaluate(function (ids) {
    const s = FB.state;
    return { status:s.authority.appointments.filter(function (a) { return a.id === ids.office; })[0].status,
      civic:!!FB.civicGovernment.row(s, ids.oldId) };
  }, ids);
  expect(stale).toEqual({ status:'active', civic:false });
  await page.locator('#civic-conversion-continue').click();
  await expect(page.locator('#civic-conversion-review')).toBeEnabled();

  await page.locator('#civic-conversion-review').click();
  const reviewed = await page.evaluate(function (ids) {
    return FB.civicGovernment.conversionQuote(FB.state, ids.oldId, { profileId:'civic_service_city', incumbents:ids.founders });
  }, ids);
  expect(reviewed).toMatchObject({ allowed:true, ending:[ids.office] });
  await page.locator('#civic-convert').click();
  await expect(page.locator('#gm-body')).toContainText('The civic institution now holds public authority.');
  const after = await page.evaluate(function (input) {
    const s = FB.state, V = FB.civicGovernment, own = s.authority.appointments.filter(function (a) {
      return a.institutionId === input.ids.oldId && a.holder.kind === 'character' && a.holder.id === input.ids.me;
    });
    const repeat = !V.convert(s, input.reviewed);
    return { statuses:own.map(function (a) { return a.status; }), repeat:repeat, civic:!!V.row(s, input.ids.oldId),
      shown:FB.deeds.action('civic_constitution').show(s), valid:V.validate(s) };
  }, { ids:ids, reviewed:reviewed });
  expect(after).toEqual({ statuses:['removed'], repeat:true, civic:true, shown:false, valid:true });
});

test('a court at war still offers the deed and names the war; a vassal court and Batu do not', async function ({ page }, info) {
  const ids = await stage(page, info, { office:true });
  const war = await page.evaluate(function (ids) {
    const s = FB.state, enemy = 'venice_1204';
    FB.registerOrdinaryWar(s, ids.oldId, { enemy:enemy, target:s.realms[enemy].capital });
    FB.ui.showCivicConstitution(ids.oldId);
    return { name:s.realms[enemy].name, shown:FB.deeds.action('civic_constitution').show(s),
      reason:FB.civicGovernment.conversionQuote(s, ids.oldId, { profileId:'civic_service_city', incumbents:ids.founders }).reason };
  }, ids);
  expect(war).toMatchObject({ shown:true, reason:'existing_obligations' });
  await expect(page.locator('[data-civic-obligations]')).toContainText('War with ' + war.name);
  await expect(page.locator('#civic-conversion-review')).toContainText('End the war with ' + war.name + ' first.');
  await closeSheet(page);
  const vassal = await page.evaluate(function (ids) {
    const s = FB.state; s.realms[ids.oldId].liege = 'venice_1204'; FB.invalidateRealmCache();
    return { shown:FB.deeds.action('civic_constitution').show(s), applies:FB.civicGovernment.conversionApplies(s, ids.oldId),
      reason:FB.civicGovernment.conversionQuote(s, ids.oldId, { profileId:'civic_service_city', incumbents:ids.founders }).reason };
  }, ids);
  expect(vassal).toEqual({ shown:false, applies:false, reason:'outside_scope' });
});

test('Batu is not offered the civic constitution', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1241', scenario:'batu_1241', declaredOpening:true });
  const result = await page.evaluate(function () {
    const s = FB.state, V = FB.civicGovernment, rid = s.player.liege || s.holder[s.player.provinceId];
    FB.game.setPaused(true);
    const command = FB.mobile.localRealms(s)[0];
    const q = V.conversionQuote(s, rid, { profileId:'civic_service_city', incumbents:[s.player.charId] });
    return { shown:FB.deeds.action('civic_constitution').show(s), applies:V.conversionApplies(s, rid),
      command:!!command && V.conversionApplies(s, command), refused:!q || q.reason === 'outside_scope' };
  });
  expect(result).toEqual({ shown:false, applies:false, command:false, refused:true });
});

test('offices start with the best qualified, a person serves once and an empty office says why', async function ({ page }, info) {
  const ids = await stage(page, info, { office:true, dips:[10, 10, 10, 10] });
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(function (ids) {
    // The fourth resident has no public service, so the person list gives that reason.
    FB.careerOf(FB.state, FB.state.chars[ids.residents[3]]).experience = 0;
    FB.ui.showCivicConstitution(ids.oldId);
  }, ids);
  await expect(page.locator('[data-civic-terms]')).toContainText('2 years');
  await expect(page.locator('[data-civic-terms]')).toContainText('1 year');
  await expect(page.locator('[data-civic-terms]')).toContainText('They also need 1 year of public service.');
  await expect(page.locator('[data-civic-terms]')).not.toContainText('1 years');
  const face = await page.evaluate(function (ids) {
    const body = document.getElementById('gm-body'), offices = Array.from(body.querySelectorAll('[data-civic-office]'));
    const people = FB.civicGovernment.conversionPeople(FB.state, ids.oldId, 'civic_service_city');
    const zero = Array.from(body.querySelectorAll('#civic-conversion-review-details .kv')).filter(function (row) {
      return /retained/.test(row.firstChild.textContent) && /^0(\D|$)/.test(row.lastChild.textContent.trim());
    }).length;
    return { offices:offices.length, filled:offices.map(function (o) { return !!o.querySelector('.review-person'); }),
      names:offices.map(function (o) { const p = o.querySelector('.large-list-row-title'); return p ? p.textContent : ''; }),
      best:people.filter(function (x) { return x.allowed; }).slice(0, 3).map(function (x) { return FB.fullName(FB.state.chars[x.id]); }),
      ruler:people.some(function (x) { return x.id === ids.ruler && x.head; }), zero:zero, wide:body.scrollWidth > body.clientWidth + 1 };
  }, ids);
  expect(face.offices).toBe(3);
  expect(face.filled).toEqual([true, true, true]);
  expect(face.names).toEqual(face.best);
  expect(new Set(face.names).size).toBe(3);
  expect(face.ruler).toBe(true);
  expect(face.zero).toBe(0);
  expect(face.wide).toBe(false);

  // A repeated choice in the view is not kept twice.
  const repeated = await page.evaluate(function (ids) {
    FB.ui.showCivicConstitution(ids.oldId, { nominees:[ids.residents[0], ids.residents[0], ids.residents[0]] });
    return Array.from(document.querySelectorAll('[data-civic-office] .large-list-row-title')).map(function (n) { return n.textContent; });
  }, ids);
  expect(repeated.length).toBe(3);
  expect(new Set(repeated).size).toBe(3);

  // The person list: the qualified first, the taken marked, the unqualified with a reason, and the ruler listed.
  const saved = await page.evaluate(function () {
    const body = document.getElementById('gm-body'); body.scrollTop = 160;
    const scroll = body.scrollTop; document.getElementById('civic-founder-0').click(); return scroll;
  });
  expect(saved).toBeGreaterThan(0);
  await expect(page.locator('[data-civic-picker="0"]')).toBeVisible();
  await expect(page.locator('[data-civic-picker-count]')).toContainText('people of this court are listed');
  await expect(page.locator('[data-civic-taken="1"]')).toHaveCount(2);
  for (const button of await page.locator('[data-civic-taken="1"]').all()) await expect(button).toBeDisabled();
  await expect(page.locator('[data-civic-unqualified] [data-civic-candidate="' + ids.residents[3] + '"]')).toBeDisabled();
  await expect(page.locator('[data-civic-unqualified]')).toContainText('More years of public service are required.');
  await expect(page.locator('[data-civic-candidate="' + ids.ruler + '"]')).toContainText('Present ruler');
  expect(await page.evaluate(function () {
    const body = document.getElementById('gm-body'); return body.scrollWidth > body.clientWidth + 1;
  })).toBe(false);
  const free = await page.evaluate(function () {
    const b = Array.from(document.querySelectorAll('[data-civic-qualified] [data-civic-candidate]')).filter(function (n) {
      return !n.disabled && n.getAttribute('aria-pressed') !== 'true';
    })[0];
    return b ? { id:b.getAttribute('data-civic-candidate'), name:FB.fullName(FB.state.chars[b.getAttribute('data-civic-candidate')]) } : null;
  });
  expect(free).toBeTruthy();
  await page.locator('[data-civic-candidate="' + free.id + '"]').click();
  await expect(page.locator('#civic-person-0')).toContainText(free.name);
  const returned = await page.evaluate(function () {
    return { scroll:document.getElementById('gm-body').scrollTop, focus:document.activeElement && document.activeElement.id };
  });
  expect(Math.abs(returned.scroll - saved)).toBeLessThanOrEqual(2);
  expect(returned.focus).toBe('civic-founder-0');

  // Back from the list changes nothing.
  const kept = await page.locator('#civic-person-1').textContent();
  await page.locator('#civic-founder-1').click();
  await expect(page.locator('[data-civic-picker="1"]')).toBeVisible();
  await page.locator('#gm-body [data-modal-nav="back"]').click();
  await expect(page.locator('#civic-person-1')).toHaveText(kept);
  await expect(page.locator('#civic-person-0')).toContainText(free.name);

  // With too few qualified people the last office stays empty and says why.
  await page.evaluate(function (ids) {
    const s = FB.state;
    Object.keys(s.chars).forEach(function (id) {
      const c = s.chars[id];
      if (id !== ids.me && id !== ids.residents[0] && !c.dead && (c.homeProvinceId === ids.cap || id === ids.ruler)) FB.careerOf(s, c).experience = 0;
    });
    FB.ui.showCivicConstitution(ids.oldId);
  }, ids);
  await expect(page.locator('[data-civic-office="2"] [data-civic-office-empty]')).toContainText('No other qualified person lives here.');
  await expect(page.locator('[data-civic-office="2"] [data-civic-office-empty]')).toContainText('would qualify');
  await expect(page.locator('#civic-conversion-review')).toBeDisabled();
  await expect(page.locator('#civic-conversion-review')).toContainText('No qualified person can serve as Defence magistrate.');
  const empty = await page.evaluate(function () {
    return Array.from(document.querySelectorAll('[data-civic-office]')).every(function (o) {
      const why = o.querySelector('[data-civic-office-empty]');
      return !!o.querySelector('.review-person') || !!why && why.textContent.trim().length > 20;
    });
  });
  expect(empty).toBe(true);
  await closeSheet(page);
});
