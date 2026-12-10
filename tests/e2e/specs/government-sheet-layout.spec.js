'use strict';
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { startParityGame } = require('../support/game/parity');

dependsOnRuntime(__filename, [
  'index.html', 'css/style.css', 'data/civic_profiles.js', 'data/bookmark_1204.js', 'data/bookmark_1241_operations.js',
  'data/bookmark_1241_core_starts.js', 'data/mobile_confederations.js',
  'js/ui_misc.js', 'js/ui_mobile.js', 'js/ui_civic.js', 'js/ui_modals.js', 'js/portrait.js',
  'js/government_civic.js', 'js/civic_transactions.js', 'js/civic_validation.js', 'js/civic_conversion.js',
  'js/mobile_confederations.js', 'js/mobile_command.js', 'js/mobile_columns.js', 'js/mobile_camps.js',
  'js/government_support.js', 'js/main.js'
]);

test.describe.configure({ mode:'parallel' });

const SIZES = [{ width:390, height:844 }, { width:1280, height:800 }];

/* Reads the open sheet and returns every layout fault: a label that is not
   above its own control, a label or control that overlaps another control,
   rows closer than 8px in one column, a label with no control, and any
   sideways scroll. */
function layoutFaults() {
  const faults = [];
  const body = document.getElementById('gm-body');
  const rows = Array.from(body.querySelectorAll('.form-row'));
  if (!rows.length) faults.push('no form rows in the open sheet');
  const controls = Array.from(body.querySelectorAll('select, input, textarea')).filter(function (c) {
    return c.getBoundingClientRect().width > 0;
  });
  rows.forEach(function (row) {
    const label = row.querySelector('label.form-row-label');
    const control = label && document.getElementById(label.getAttribute('for'));
    if (!label || !control) { faults.push('row ' + row.getAttribute('data-form-row') + ' lacks its label or control'); return; }
    if (!row.contains(control)) faults.push(control.id + ' is outside its row');
    const l = label.getBoundingClientRect(), c = control.getBoundingClientRect();
    if (l.bottom > c.top + 1) faults.push('label of ' + control.id + ' is not above its control');
    if (c.width < 100) faults.push(control.id + ' is narrower than 100px');
    controls.forEach(function (other) {
      const o = other.getBoundingClientRect();
      const overlap = Math.min(l.right, o.right) - Math.max(l.left, o.left) > 1 &&
        Math.min(l.bottom, o.bottom) - Math.max(l.top, o.top) > 1;
      if (overlap) faults.push('label of ' + control.id + ' overlaps ' + other.id);
    });
  });
  rows.forEach(function (a) {
    rows.forEach(function (b) {
      if (a === b) return;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      const sameColumn = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 1;
      if (sameColumn && rb.top >= ra.bottom - 1 && rb.top < ra.bottom + 7) {
        faults.push('rows ' + a.getAttribute('data-form-row') + ' and ' + b.getAttribute('data-form-row') + ' are closer than 8px');
      }
    });
  });
  if (body.scrollWidth > body.clientWidth + 1) faults.push('modal body scrolls sideways');
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) faults.push('page scrolls sideways');
  body.querySelectorAll('[data-modal-scroll]').forEach(function (list) {
    if (list.scrollWidth > list.clientWidth + 1) faults.push('sheet list scrolls sideways');
  });
  return faults;
}

async function expectLayout(page) {
  expect(await page.evaluate(layoutFaults)).toEqual([]);
}

/* Every .pface canvas in the open sheet has at least one painted pixel. The
   portrait queue paints later keys on following frames, so wait for it. */
async function expectPortraits(page, minimum) {
  await page.waitForFunction(function (minimum) {
    const list = Array.from(document.querySelectorAll('#gm-body canvas.pface'));
    if (list.length < minimum) return false;
    return list.every(function (canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) return true;
      return false;
    });
  }, minimum, { timeout:15000 });
}

async function closeSheet(page) {
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(function () {
      const modal = document.getElementById('genmodal');
      if (!modal || modal.classList.contains('hidden')) return false;
      FB.ui.closeModal();
      return true;
    });
    if (!open) break;
  }
  await expect(page.locator('#genmodal')).toBeHidden();
}

/* Opens the first openable mobile command review using one of the named
   forms on the open sheet, opening the unavailable section when it holds it. */
async function openFormReview(page, rid, forms, sheet) {
  const id = await page.evaluate(function (input) {
    const a = FB.ui.mobileCommandModel(input.rid).actions.filter(function (a) {
      return input.forms.indexOf(a.form) >= 0 && a.openable && !a.omitted && (!input.sheet || a.sheet === input.sheet);
    }).sort(function (a, b) { return input.forms.indexOf(a.form) - input.forms.indexOf(b.form); })[0];
    return a ? a.id : null;
  }, { rid:rid, forms:forms, sheet:sheet || null });
  expect(id, forms.join(' or ')).toBeTruthy();
  const button = page.locator('[id="' + id + '"]');
  if (!(await button.isVisible()) && await page.locator('#mobile-blocked-toggle').count()) await page.locator('#mobile-blocked-toggle').click();
  await button.click();
  await expect(page.locator('#mobile-review [data-mobile-fields]')).toBeVisible();
}

async function startCivic(page, info) {
  await startParityGame(page, info, { bookmark:'1204', code:'CIVIC-1204-farmer-venezia-m-Leo' });
  return page.evaluate(function () {
    const s = FB.state, V = FB.civicGovernment, rid = 'venice_1204';
    s.realms[rid].treasury.gold = 200;
    const row = FB.governments.support.row(s, rid);
    row.scopes.forEach(function (pid) { FB.setCountySupport(s, pid, 0); });
    s.player.provinceId = row.scopes[0]; s.player.liege = rid;
    const c = s.chars[s.player.charId];
    s.player.tier = 1; s.player.gold = 100; c.born = s.date.year - 30; delete c.unfree;
    c.homeProvinceId = s.player.provinceId; c.sex = 'm';
    FB.SKILLS.forEach(function (k) { c.skills[k] = 10; }); FB.careerOf(s, c).experience = 5;
    const o = V.row(s, rid).offices[0];
    if (V.profile(s, rid).eligibility.membership &&
        !V.officeApply(s, V.officeQuote(s, rid, o.id, 'admit', { candidateId:c.id }))) throw new Error('Admission failed');
    FB.game.setPaused(true);
    return rid;
  });
}

test('the Batu command sheet lays out its inputs and paints every portrait', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1241', scenario:'batu_1241', declaredOpening:true });
  const rid = await page.evaluate(function () {
    FB.game.setPaused(true);
    return FB.mobile.localRealms(FB.state)[0];
  });
  expect(rid).toBeTruthy();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.evaluate(function (rid) { FB.ui.showMobileConfederation(rid); }, rid);
    // The overview paints the commander; the Agreements sheet itself asks for nothing.
    await expectPortraits(page, 1);
    await page.locator('[data-mobile-sheet="subject-agreements"]').click();
    await expect(page.locator('#gm-body .form-row')).toHaveCount(0);
    await page.keyboard.press('Escape');
    // The first review that asks for an amount lays out its own labelled fields.
    const counted = await page.evaluate(function (rid) {
      const a = FB.ui.mobileCommandModel(rid).actions.filter(function (a) {
        return a.openable && !a.omitted && a.fields.some(function (f) { return f.id === 'mobile-count'; }) &&
          a.fields.every(function (f) { return ['mobile-commander', 'mobile-favorites'].indexOf(f.id) < 0; });
      })[0];
      return a ? { sheet:a.sheet, form:a.form, fields:a.fields.map(function (f) { return f.id; }) } : null;
    }, rid);
    expect(counted).toBeTruthy();
    await page.locator('[data-mobile-sheet="' + counted.sheet + '"]').click();
    await expect(page.locator('#gm-body .form-row')).toHaveCount(0);
    await openFormReview(page, rid, [counted.form], counted.sheet);
    await expectLayout(page);
    // The retained ids and the redraw on a changed field are unchanged.
    for (const id of counted.fields) {
      await expect(page.locator('#' + id)).toHaveCount(1);
    }
    await page.locator('#mobile-count').fill('60');
    await expect(page.locator('#mobile-count')).toHaveValue('60');
    await expectLayout(page);
    // A column sheet carries its commander's portrait; its march order asks for the destination.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const column = await page.evaluate(function (rid) {
      const a = FB.ui.mobileCommandModel(rid).actions.filter(function (a) {
        return a.form === 'column-order' && a.openable && !a.omitted;
      })[0];
      return a ? a.sheet : null;
    }, rid);
    expect(column).toBeTruthy();
    await page.locator('[data-mobile-sheet="' + column + '"]').click();
    await expect(page.locator('[data-mobile-view="' + column + '"]')).toBeVisible();
    await expect(page.locator('#gm-body .form-row')).toHaveCount(0);
    await expectPortraits(page, 1);
    await openFormReview(page, rid, ['column-order'], column);
    await expectLayout(page);
    await expectPortraits(page, 0);
    await closeSheet(page);
  }
});

test('the Civic constitution sheet and its review lay out their inputs and paint portraits', async function ({ page }, info) {
  const rid = await startCivic(page, info);
  const setup = await page.evaluate(function (rid) {
    const s = FB.state, V = FB.civicGovernment, oldId = 'fixture_old_court', cap = 'genoa';
    s.realms[oldId] = { id:oldId, name:'Existing local court', color:'#658b95', capital:cap, rank:1, alive:true, liege:null,
      religion:'catholic', aggression:0, op:0, war:null, ruler:{ name:'Existing ruler', sex:'m', born:1164, age:40, mar:4, generation:3 } };
    s.authority.governments[oldId] = { formId:'territorial', sinceTurn:0 }; s.owner[cap] = oldId; s.holder[cap] = oldId;
    FB.governments.invalidate(); FB.invalidateRealmCache(); FB.ensureRealmSuccession(s, oldId); FB.materializeRealmRuler(s, oldId); FB.treasuryInitialize(s);
    s.realms[oldId].treasury.gold = 90;
    s.player.provinceId = cap; s.player.liege = oldId;
    const founders = [s.player.charId];
    while (founders.length < 3) {
      const c = FB.makeCharacter(s, { name:'Existing resident ' + founders.length, sex:'f', born:1174, culture:FB.world.byId[cap].culture, religion:'catholic', station:1, quality:1, traitsN:1 });
      c.homeProvinceId = cap; c.skills.dip = 10; FB.careerOf(s, c).experience = 5; founders.push(c.id);
    }
    // Only the court's ruler or one of its officeholders may propose a constitution.
    if (!FB.authorityAppoint(s, { officeId:'civic_delegate', institutionId:oldId, appointer:{ kind:'realm', id:oldId },
      holder:{ kind:'character', id:s.player.charId }, scope:{ kind:'county', id:cap } })) throw new Error('Proposer office fixture unavailable');
    return { oldId:oldId, profileId:'civic_service_city', founders:founders, venice:rid };
  }, rid);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.evaluate(function (input) {
      FB.ui.showCivicConstitution(input.oldId, { profileId:input.profileId, nominees:input.founders });
    }, setup);
    await expect(page.locator('#civic-profile')).toBeAttached();
    await expectLayout(page);
    await expectPortraits(page, 0);
    for (const id of ['civic-profile', 'civic-founder-0', 'civic-founder-1', 'civic-founder-2']) {
      await expect(page.locator('#' + id)).toHaveCount(1);
    }
    await page.evaluate(function () { document.getElementById('civic-conversion-review').click(); });
    await expect(page.locator('#civic-convert')).toBeAttached();
    await expectPortraits(page, 3);
    await closeSheet(page);
  }
});

test('the Civic government sheet lays out its counterpart selectors and paints every portrait', async function ({ page }, info) {
  const rid = await startCivic(page, info);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.evaluate(function (rid) { FB.ui.showCivicGovernment(rid); }, rid);
    await expect(page.locator('#civic-partner')).toBeAttached();
    await expectLayout(page);
    await expectPortraits(page, 1);
    await expect(page.locator('#civic-county')).toHaveCount(1);
    await expect(page.locator('label[for="civic-partner"]')).toHaveText('Other polity');
    await closeSheet(page);
  }
});
