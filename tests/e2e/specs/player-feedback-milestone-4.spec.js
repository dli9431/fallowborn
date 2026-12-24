'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'css/style.css',
  'data/actions.js',
  'js/actions.js',
  'js/economy.js',
  'js/main.js',
  'js/save.js',
  'js/model.js',
  'js/localfolk.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'data/economy.js',
  'data/counties.js',
  'data/cultures.js',
  'data/settlements.js',
  'data/starts.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const {
  START_CODE, startDeterministicGame, unlockStartTier
} = require('../support/game/start');
const { describeSharedPage, isSharedPage, activateBookmark } = require('../support/shared-page');

/* Cases that restore a save keep a fresh page. The others share one page per
   group, booted with the 867 world active and reset before each case; each
   case still starts its own campaign. */
const sharedBoot = { boot:async function (page, testInfo) {
  await openGame(page, testInfo);
  await activateBookmark(page, '867');
} };

test.beforeEach(async function ({ page }, testInfo) {
  if (!isSharedPage(page)) await openGame(page, testInfo);
  await unlockStartTier(page, 1);
});

/* Ages the deterministic protagonist past the retirement threshold and gives
   her a same-house child of the requested age. Returns the child's id. */
function arrangeFamily(page, childAge) {
  return page.evaluate(function (childAge) {
    const s = FB.state;
    const me = s.chars[s.player.charId];
    me.born = s.date.year - 55;
    const child = FB.makeCharacter(s, {
      name:'Edwin', sex:'m', culture:me.culture, religion:me.religion,
      born:s.date.year - childAge, motherId:me.id, dyn:me.dyn, traitsN:0
    });
    child.health = 8;
    me.childrenIds.push(child.id);
    FB.touchFamily();
    return child.id;
  }, childAge);
}

describeSharedPage('retirement and rank elevation', sharedBoot, function () {
test('phone rank elevation keeps Freeholder on one line', async function ({ page }) {
  await startDeterministicGame(page);
  await page.evaluate(function () {
    // The ordinary word is under test: a Frankish household has no rise path in 867.
    FB.state.chars[FB.state.player.charId].culture = 'frankish';
    FB.state.player.tier = 1;
    FB.ui.showRankElevation('manor');
  });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width:width, height:740 });
    const current = page.locator('.rank-elevation-path > span').first().locator('b');
    await expect(current).toHaveText('Freeholder');
    const layout = await current.evaluate(function (name) {
      const range = document.createRange();
      range.selectNodeContents(name);
      const lines = Array.from(range.getClientRects());
      const card = name.parentElement.getBoundingClientRect();
      return { lines:lines.length, right:lines[0].right, cardRight:card.right,
        overflow:name.scrollWidth - name.clientWidth };
    });
    expect(layout.lines).toBe(1);
    expect(layout.right).toBeLessThanOrEqual(layout.cardRight);
    expect(layout.overflow).toBeLessThanOrEqual(1);
  }
});

test('blocks retirement while imprisoned, at war, traveling, or on campaign',
  async function ({ page }) {
    await startDeterministicGame(page);
    await arrangeFamily(page, 20);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const deed = FB.instants.filter(function (a) { return a.id === 'retire'; })[0];
      function probe(setup, teardown) {
        setup();
        const preview = FB.game.retirePreview();
        const out = {
          eligible:preview.eligible,
          blockers:preview.blockers,
          can:deed.can(s)
        };
        FB.ui.showRetirement();
        out.modalText = document.getElementById('gm-body').textContent;
        out.exitText = document.getElementById('retire-close').textContent;
        FB.ui.closeModal();
        teardown();
        return out;
      }
      return {
        deedShown: !!deed && deed.show(s),
        prison: probe(function () { s.player.flags.in_prison = 1; },
          function () { delete s.player.flags.in_prison; }),
        war: probe(function () { s.player.war = { enemy:'francia' }; },
          function () { s.player.war = null; }),
        travel: probe(function () { s.player.travel = { purpose:'visit' }; },
          function () { s.player.travel = null; }),
        campaign: probe(function () { s.player.flags.on_campaign = 1; },
          function () { delete s.player.flags.on_campaign; }),
        eligibleAfter: FB.game.retirePreview().eligible
      };
    });

    expect(result.deedShown).toBe(true);
    expect(result.prison.eligible).toBe(false);
    expect(result.prison.can).toMatch(/prisoner/);
    expect(result.prison.modalText).toMatch(/prisoner/);
    expect(result.prison.exitText).toBe('Close');
    expect(result.war.eligible).toBe(false);
    expect(result.war.can).toMatch(/peace/);
    expect(result.travel.eligible).toBe(false);
    expect(result.travel.can).toMatch(/journey/);
    expect(result.campaign.eligible).toBe(false);
    expect(result.campaign.can).toMatch(/campaign/);
    expect(result.eligibleAfter).toBe(true);
    await page.evaluate(function () { FB.ui.showRetirement(); });
    await expect(page.locator('#gm-body > .gm-footer > #retire-cancel'))
      .toHaveText('Close');
  });

test('retirement hands control to an adult heir without death dues',
  async function ({ page }) {
    await startDeterministicGame(page);
    await arrangeFamily(page, 20);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const heir = s.chars[me.childrenIds[me.childrenIds.length - 1]];
      s.player.gold = 500;
      s.player.prestige = 100;
      s.player.flags.story_marker = 1;
      s.player.fired.personal_story = s.turn;
      s.player.cooldowns.personal_story = s.turn;
      s.player.plot = { id:'claim' };
      const preview = FB.game.retirePreview();
      const ok = FB.game.retireTo(heir.id);
      const old = s.chars[me.id];
      return {
        eligible:preview.eligible,
        ok:ok,
        playerCharId:s.player.charId,
        heirId:heir.id,
        oldAlive:!old.dead,
        oldRetired:old.retired === true,
        gold:s.player.gold,
        prestige:s.player.prestige,
        flags:Object.keys(s.player.flags),
        fired:Object.keys(s.player.fired),
        cooldowns:Object.keys(s.player.cooldowns),
        plot:s.player.plot,
        oldIsKin:!!FB.kinOf(s).byId[old.id],
        oldResidence:FB.characterResidence(s, old),
        home:s.player.provinceId,
        oldHousehold:FB.isHouseholdCharacter(s, old.id),
        retirementNews:s.log.some(function (entry) {
          return entry.msg && entry.msg.key === 'news.life.retirement';
        })
      };
    });

    expect(result.eligible).toBe(true);
    expect(result.ok).toBe(true);
    expect(result.playerCharId).toBe(result.heirId);
    expect(result.oldAlive).toBe(true);
    expect(result.oldRetired).toBe(true);
    expect(result.gold).toBe(500); // no 10% death dues on retirement
    expect(result.prestige).toBe(60); // ordinary succession reduction still applies
    expect(result.flags).not.toContain('story_marker');
    expect(result.fired).toEqual([]);
    expect(result.cooldowns).toEqual([]);
    expect(result.plot).toBeNull();
    expect(result.oldIsKin).toBe(true);
    expect(result.oldResidence).toBe(result.home);
    expect(result.oldHousehold).toBe(false);
    expect(result.retirementNews).toBe(true);
  });

test('retirement may hand the house to a first cousin twice removed',
  async function ({ page }) {
    await startDeterministicGame(page);
    const childId = await arrangeFamily(page, 20);
    const result = await page.evaluate(function (childId) {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const grandparent = FB.makeCharacter(s, {
        name:'Aldred', sex:'m', born:me.born - 55,
        culture:me.culture, religion:me.religion, dyn:me.dyn, traitsN:0
      });
      const parent = FB.makeCharacter(s, {
        name:'Baldwin', sex:'m', born:me.born - 28,
        fatherId:grandparent.id,
        culture:me.culture, religion:me.religion, dyn:me.dyn, traitsN:0
      });
      const uncle = FB.makeCharacter(s, {
        name:'Cuthbert', sex:'m', born:me.born - 25,
        fatherId:grandparent.id,
        culture:me.culture, religion:me.religion, dyn:me.dyn, traitsN:0
      });
      const cousin = FB.makeCharacter(s, {
        name:'Dunstan', sex:'m', born:s.date.year - 64,
        fatherId:uncle.id,
        culture:me.culture, religion:me.religion, dyn:'Otherhouse', traitsN:0
      });
      const cousinChild = FB.makeCharacter(s, {
        name:'Edgar', sex:'m', born:s.date.year - 43,
        fatherId:cousin.id,
        culture:me.culture, religion:me.religion, dyn:cousin.dyn, traitsN:0
      });
      const removedCousin = FB.makeCharacter(s, {
        name:'Frith', sex:'f', born:s.date.year - 22,
        fatherId:cousinChild.id,
        culture:me.culture, religion:me.religion, dyn:cousin.dyn, traitsN:0
      });
      grandparent.childrenIds = [parent.id, uncle.id];
      parent.childrenIds = [me.id];
      uncle.childrenIds = [cousin.id];
      cousin.childrenIds = [cousinChild.id];
      cousinChild.childrenIds = [removedCousin.id];
      me.fatherId = parent.id;
      FB.touchFamily();

      const preview = FB.game.retirePreview();
      const heirIds = preview.heirs.map(function (c) { return c.id; });
      const removedCousinRow = preview.review.filter(function (row) {
        return row.character.id === removedCousin.id;
      })[0];
      FB.ui.showRetirement();
      const removedCousinListed = !!document.querySelector(
        '[data-retire-heir="' + removedCousin.id + '"]');
      FB.ui.closeModal();
      const ok = FB.game.retireTo(removedCousin.id);
      return {
        eligible:preview.eligible,
        childEligible:heirIds.indexOf(childId) >= 0,
        cousinEligible:heirIds.indexOf(cousin.id) >= 0,
        removedCousinEligible:heirIds.indexOf(removedCousin.id) >= 0,
        removedCousinCode:removedCousinRow && removedCousinRow.code,
        removedCousinListed:removedCousinListed,
        ok:ok,
        protagonistId:s.player.charId,
        removedCousinId:removedCousin.id,
        removedCousinJoinedHouse:removedCousin.dyn === me.dyn,
        formerRetired:me.retired === true,
        formerStillEligible:FB.heirsOf(s).some(function (candidate) {
          return candidate.id === me.id;
        })
      };
    }, childId);

    expect(result).toEqual({
      eligible:true,
      childEligible:true,
      cousinEligible:true,
      removedCousinEligible:true,
      removedCousinCode:'extended_family',
      removedCousinListed:true,
      ok:true,
      protagonistId:result.removedCousinId,
      removedCousinId:result.removedCousinId,
      removedCousinJoinedHouse:true,
      formerRetired:true,
      formerStillEligible:false
    });
  });

test('refuses retirement when every family successor is a minor or dead',
  async function ({ page }) {
    await startDeterministicGame(page);
    const childId = await arrangeFamily(page, 10);
    const result = await page.evaluate(function (childId) {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      for (const candidate of FB.heirsOf(s)) {
        if (candidate.id !== childId) candidate.dead = true;
      }
      FB.touchFamily();
      const preview = FB.game.retirePreview();
      const ok = FB.game.retireTo(childId);
      return {
        eligible:preview.eligible,
        blockers:preview.blockers,
        heirCount:preview.heirs.length,
        ok:ok,
        playerCharId:s.player.charId,
        meId:me.id,
        retired:me.retired === true
      };
    }, childId);

    expect(result.eligible).toBe(false);
    expect(result.blockers.join(' ')).toMatch(/adult successor/);
    expect(result.heirCount).toBe(0);
    expect(result.ok).toBe(false);
    expect(result.playerCharId).toBe(result.meId);
    expect(result.retired).toBe(false);
  });
});

test('save and restore preserve the retired elder marker',
  async function ({ page }) {
    await startDeterministicGame(page);
    await arrangeFamily(page, 20);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const oldId = s.player.charId;
      const heirId = s.chars[oldId].childrenIds[
        s.chars[oldId].childrenIds.length - 1];
      if (!FB.game.retireTo(heirId)) return { ok:false };
      const saved = JSON.parse(FB.save.serialize());
      FB.save.restore(saved);
      const rs = FB.state;
      const old = rs.chars[oldId];
      return {
        ok:true,
        playerCharId:rs.player.charId,
        heirId:heirId,
        oldRetired:!!old && old.retired === true,
        oldAlive:!!old && !old.dead,
        oldIsKin:!!old && !!FB.kinOf(rs).byId[oldId]
      };
    });

    expect(result.ok).toBe(true);
    expect(result.playerCharId).toBe(result.heirId);
    expect(result.oldRetired).toBe(true);
    expect(result.oldAlive).toBe(true);
    expect(result.oldIsKin).toBe(true);
  });

describeSharedPage('sibling and collateral-household agency', sharedBoot, function () {

  /* Returns the id of a living, unmarried, resident sibling of the
     protagonist, normalizing age and marital state so the manageable-kin
     rule is the only thing under test. */
  function arrangeSibling(page) {
    return page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      let sib = FB.siblingsOf(s, me).filter(function (c) {
        return !c.dead;
      })[0];
      if (!sib) {
        sib = FB.makeCharacter(s, {
          name:'Wulfric', sex:'m', culture:me.culture, religion:me.religion,
          born:s.date.year - 20, role:'sibling', dyn:me.dyn,
          fatherId:me.fatherId, motherId:me.motherId, traitsN:0
        });
        sib.health = 8;
      }
      sib.born = s.date.year - 20;
      sib.spouseId = null;
      sib.career = {
        profession:'farmer', rank:'journeyman', experience:4,
        startedYear:s.date.year - 4, guildRank:'none', guildStanding:0,
        chosen:true
      };
      FB.touchFamily();
      return sib.id;
    });
  }

  test('resident unwed sibling joins the labor pool and accepts work',
    async function ({ page }) {
      await startDeterministicGame(page);
      const sibId = await arrangeSibling(page);
      const result = await page.evaluate(function (sibId) {
        const s = FB.state;
        const sib = s.chars[sibId];
        const enterprise = {
          uid:'sibling_enterprise_fixture',
          type:'orchard_business',
          provinceId:s.player.provinceId,
          settlement:0,
          workerId:null
        };
        s.player.enterprises = [enterprise];
        const assigned = FB.assignEnterprise(s, enterprise.uid, sibId);
        return {
          kind:FB.manageableKinKind(s, sibId),
          blocker:FB.manageableKinBlocker(s, sibId),
          inWorkers:FB.householdWorkers(s).some(function (c) {
            return c.id === sibId;
          }),
          inMembers:FB.householdMembers(s).some(function (c) {
            return c.id === sibId;
          }),
          choices:FB.careerChoices(s, sib).length,
          eligible:FB.enterpriseWorkersFor(s, enterprise).some(
            function (c) { return c.id === sibId; }),
          assigned:assigned,
          workerId:enterprise.workerId
        };
      }, sibId);

      expect(result.kind).toBe('sibling');
      expect(result.blocker).toBeNull();
      expect(result.inWorkers).toBe(true);
      expect(result.inMembers).toBe(false); // labor only, never membership
      expect(result.choices).toBeGreaterThan(0);
      expect(result.eligible).toBe(true);
      expect(result.assigned).toBe(true);
      expect(result.workerId).toBe(sibId);
    });

  test('married, vowed, landed, or absent siblings stay independent',
    async function ({ page }) {
      await startDeterministicGame(page);
      const sibId = await arrangeSibling(page);
      const result = await page.evaluate(function (sibId) {
        const s = FB.state;
        const sib = s.chars[sibId];
        const me = s.chars[s.player.charId];
        function probe() {
          return {
            kind:FB.manageableKinKind(s, sibId),
            blocker:FB.manageableKinBlocker(s, sibId),
            inWorkers:FB.householdWorkers(s).some(function (c) {
              return c.id === sibId;
            }),
            choices:FB.careerChoices(s, sib).length
          };
        }
        const out = { baseline:probe() };
        const spouse = FB.makeCharacter(s, {
          sex:sib.sex === 'm' ? 'f' : 'm',
          culture:me.culture, religion:me.religion,
          born:s.date.year - 20, role:'kinspouse'
        });
        spouse.health = 8;
        sib.spouseId = spouse.id; spouse.spouseId = sib.id;
        FB.touchFamily();
        out.married = probe();
        sib.spouseId = null; spouse.spouseId = null; spouse.dead = true;
        FB.touchFamily();
        out.widowed = probe();
        sib.career.profession = 'monk';
        out.vowed = probe();
        sib.career.profession = 'farmer';
        sib.station = 3;
        out.landed = probe();
        delete sib.station;
        const awayId = FB.world.provs.filter(function (province) {
          return !province.wasteland && province.id !== s.player.provinceId;
        })[0].id;
        sib.homeProvinceId = awayId;
        out.away = probe();
        delete sib.homeProvinceId;
        out.restored = probe();
        return out;
      }, sibId);

      expect(result.baseline.kind).toBe('sibling');
      expect(result.married).toEqual({
        kind:null, blocker:'married', inWorkers:false, choices:0
      });
      expect(result.widowed.kind).toBe('sibling');
      expect(result.vowed).toEqual({
        kind:null, blocker:'vowed', inWorkers:false, choices:0
      });
      expect(result.landed).toEqual({
        kind:null, blocker:'landed', inWorkers:false, choices:0
      });
      expect(result.away).toEqual({
        kind:null, blocker:'away', inWorkers:false, choices:0
      });
      expect(result.restored.kind).toBe('sibling');
    });

  test('marrying a managed sibling strips work and equipment',
    async function ({ page }) {
      await startDeterministicGame(page);
      const sibId = await arrangeSibling(page);
      const result = await page.evaluate(function (sibId) {
        const s = FB.state;
        const sib = s.chars[sibId];
        const me = s.chars[s.player.charId];
        const enterprise = {
          uid:'sibling_wedding_enterprise_fixture',
          type:'orchard_business',
          provinceId:s.player.provinceId,
          settlement:0,
          workerId:null
        };
        s.player.enterprises = [enterprise];
        FB.assignEnterprise(s, enterprise.uid, sibId);
        FB.ensureItems(s);
        s.player.loadouts[sibId] = { chest:'sibling_fixture_item' };
        const spouse = FB.makeCharacter(s, {
          sex:sib.sex === 'm' ? 'f' : 'm',
          culture:me.culture, religion:me.religion,
          born:s.date.year - 20, role:'kinspouse'
        });
        spouse.health = 8;
        const wed = FB.doKinWedding(s, sib, spouse);
        return {
          wed:wed,
          spouseId:sib.spouseId,
          workerId:enterprise.workerId,
          loadoutKept:Object.prototype.hasOwnProperty.call(
            s.player.loadouts, sibId),
          kind:FB.manageableKinKind(s, sibId),
          blocker:FB.manageableKinBlocker(s, sibId),
          inWorkers:FB.householdWorkers(s).some(function (c) {
            return c.id === sibId;
          })
        };
      }, sibId);

      expect(result.wed).toBe(true);
      expect(result.spouseId).toBeTruthy();
      expect(result.workerId).toBeNull();
      expect(result.loadoutKept).toBe(false);
      expect(result.kind).toBeNull();
      expect(result.blocker).toBe('married');
      expect(result.inWorkers).toBe(false);
    });

  test('Household Plan shows the sibling row with scoped cells',
    async function ({ page }) {
      await startDeterministicGame(page);
      const sibId = await arrangeSibling(page);
      /* A minor sibling hits the descent-line gates on the education and
         instruction cells; an adult would show the ordinary Completed
         state instead. */
      await page.evaluate(function (sibId) {
        const s = FB.state;
        s.chars[sibId].born = s.date.year - 12;
        FB.ui.showHouseholdPlan();
      }, sibId);
      const row = page.locator('tr.household-plan-kin' +
        ':has([data-household-plan-cid="' + sibId + '"])');
      await expect(row).toHaveCount(1);
      await expect(row).toContainText('lives with the household');
      await expect(row.locator(
        '[data-household-plan-action="work"]')).toBeVisible();
      await expect(row.locator(
        '[data-household-plan-action="assignment"]')).toBeVisible();
      await expect(row.locator(
        '[data-household-plan-action="equipment"]')).toBeVisible();
      await expect(row).toContainText(
        'Education is managed for resident family dependents');
      await expect(row).toContainText(
        'Matches are arranged for the descent line only');
      await expect(row.locator(
        '[data-household-plan-action="match"]')).toHaveCount(0);
      await expect(row.locator(
        '[data-household-plan-action="education"]')).toHaveCount(0);
      await expect(row.locator(
        '[data-household-plan-action="instruction"]')).toHaveCount(0);
      await page.locator('#household-plan-close').click();
    });

  test('Household Plan keeps Close below its scrolling ledger',
    async function ({ page }) {
      await page.setViewportSize({ width:390, height:740 });
      await startDeterministicGame(page);
      await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        for (let i = 0; i < 4; i++) {
          const child = FB.makeCharacter(s, {
            name:'Ledger child ' + i, sex:i % 2 ? 'f' : 'm',
            culture:me.culture, religion:me.religion,
            born:s.date.year - 12, motherId:me.id, dyn:me.dyn, traitsN:0
          });
          child.health = 8;
          me.childrenIds.push(child.id);
        }
        s.player.enterpriseMigration = 1;
        s.player.enterprises = [{
          uid:'household_plan_footer_fixture', type:'field_strip',
          provinceId:s.player.provinceId, settlement:0, workerId:null
        }];
        FB.touchFamily();
        FB.ui.showHouseholdPlan();
      });

      const layout = await page.evaluate(function () {
        const card = document.querySelector('#genmodal .modalcard');
        const ledger = document.querySelector('.household-plan-content');
        const footer = document.querySelector('#genmodal .gm-footer');
        const cardRect = card.getBoundingClientRect();
        const ledgerRect = ledger.getBoundingClientRect();
        const footerRect = footer.getBoundingClientRect();
        ledger.scrollTop = ledger.scrollHeight;
        const lastRow = ledger.querySelector('.household-plan-table tbody tr:last-child');
        const staff = document.getElementById(
          'household-plan-staff-enterprises');
        const lastRowRect = lastRow.getBoundingClientRect();
        const staffRect = staff.getBoundingClientRect();
        return {
          ledgerScrolls:ledger.scrollHeight > ledger.clientHeight,
          footerBelowLedger:footerRect.top >= ledgerRect.bottom - 1,
          footerAtCardBottom:Math.abs(footerRect.bottom - cardRect.bottom) <= 1,
          finalRowClear:lastRowRect.bottom <= ledgerRect.bottom + 1,
          staffInLedger:ledger.contains(staff),
          staffOutsideFooter:!footer.contains(staff),
          staffBelowTable:staffRect.top >= lastRowRect.bottom - 1,
          footerOnlyClose:!!footer.querySelector('#household-plan-close') &&
            Array.from(footer.querySelectorAll('button')).every(function (button) {
              return button.textContent.trim() === 'Back' || button.textContent.trim() === 'Close';
            })
        };
      });

      expect(layout).toEqual({
        ledgerScrolls:true,
        footerBelowLedger:true,
        footerAtCardBottom:true,
        finalRowClear:true,
        staffInLedger:true,
        staffOutsideFooter:true,
        staffBelowTable:true,
        footerOnlyClose:true
      });
      const staffingEntry = page.locator('.household-plan-staffing-entry');
      await expect(staffingEntry.locator('.settcard-info')).toBeVisible();
      const staffingBounds = await staffingEntry.evaluate(function (entry) {
        const help = entry.querySelector('.settcard-info').getBoundingClientRect();
        const action = entry.querySelector('.actionbtn').getBoundingClientRect();
        const row = entry.getBoundingClientRect();
        const footer = document.querySelector('#gm-body > .gm-footer').getBoundingClientRect();
        return { left:help.left, actionRight:action.right, bottom:help.bottom,
          rowBottom:row.bottom, footerTop:footer.top };
      });
      expect(staffingBounds.left).toBeGreaterThanOrEqual(staffingBounds.actionRight);
      expect(staffingBounds.bottom).toBeLessThanOrEqual(staffingBounds.rowBottom);
      expect(staffingBounds.bottom).toBeLessThanOrEqual(staffingBounds.footerTop);
      await staffingEntry.locator('.settcard-info').click();
      await expect(staffingEntry.locator('.settcard-details')).toContainText(
        'Review household staffing, local hiring, and upgrades');
      await page.locator('#household-plan-close').click();
    });

  test('Household Plan restores the compact character row after Back',
    async function ({ page }) {
      await page.setViewportSize({ width:390, height:740 });
      await startDeterministicGame(page);
      const targetId = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        let targetId = null;
        for (let i = 0; i < 6; i++) {
          const child = FB.makeCharacter(s, {
            name:'Return child ' + i, sex:i % 2 ? 'f' : 'm',
            culture:me.culture, religion:me.religion,
            born:s.date.year - 20, motherId:me.id, dyn:me.dyn, traitsN:0
          });
          child.health = 8;
          me.childrenIds.push(child.id);
          targetId = child.id;
        }
        FB.touchFamily();
        FB.ui.showHouseholdPlan();
        return targetId;
      });
      const action = page.locator(
        '[data-household-plan-action="work"]' +
        '[data-household-plan-cid="' + targetId + '"]');
      await action.scrollIntoViewIfNeeded();
      const before = await page.evaluate(function (targetId) {
        const ledger = document.querySelector('.household-plan-content');
        const row = document.querySelector(
          '[data-household-plan-cid="' + targetId + '"]');
        return {
          offset:row.getBoundingClientRect().top -
            ledger.getBoundingClientRect().top,
          scrollTop:ledger.scrollTop
        };
      }, targetId);
      expect(before.scrollTop).toBeGreaterThan(0);

      await action.click();
      await expect(page.locator('#gm-title')).toContainText('Work of');
      await page.locator('#gm-cancel').click();
      await expect(page.locator('#gm-title')).toContainText('Household Plan');
      await expect.poll(async function () {
        return page.evaluate(function (args) {
          const ledger = document.querySelector('.household-plan-content');
          const row = document.querySelector(
            '[data-household-plan-cid="' + args.targetId + '"]');
          return Math.abs(row.getBoundingClientRect().top -
            ledger.getBoundingClientRect().top - args.offset);
        }, { targetId:targetId, offset:before.offset });
      }).toBeLessThanOrEqual(2);
      await page.locator('#household-plan-close').click();
    });

  test('Household Plan puts compact helper copy behind details disclosures',
    async function ({ page }) {
      await page.setViewportSize({ width:900, height:800 });
      await startDeterministicGame(page);
      const childId = await arrangeFamily(page, 12);
      await page.evaluate(function () { FB.ui.showHouseholdPlan(); });

      const titleInfo = page.locator('.modal-title-info');
      await expect(titleInfo).toBeVisible();
      await expect(page.locator('#gm-title-details')).toBeHidden();
      await titleInfo.click();
      await expect(page.locator('#gm-title-details')).toBeVisible();
      await expect(page.locator('#gm-title-details')).toContainText(
        'Resident family dependents stay with the household through succession');

      const row = page.locator(
        'tr[data-household-plan-cid="' + childId + '"]');
      const education = row.locator(
        '[data-household-plan-action="education"]');
      const cell = education.locator('xpath=..');
      await expect(cell.locator(
        '.household-plan-visible-details')).toBeHidden();
      await expect(cell.locator('.settcard-info')).toBeVisible();
      await expect(cell.locator('.household-plan-details')).toBeHidden();
      await cell.locator('.settcard-info').click();
      await expect(cell.locator('.household-plan-details')).toBeVisible();
      await expect(cell.locator('.household-plan-details')).toContainText(
        'Choose a subject');

      const policy = page.locator('.education-policy-summary');
      await expect(policy.locator(
        '.household-policy-visible-details')).toBeHidden();
      await expect(policy.locator('.settcard-info')).toBeVisible();
      await expect(policy.locator('.household-policy-details')).toBeHidden();
      await policy.locator('.settcard-info').click();
      await expect(policy.locator('.household-policy-details')).toBeVisible();
      await expect(policy.locator('.household-policy-details')).toContainText(
        'Focus chosen manually for each child');

      const missingDisclosures = await page.evaluate(function () {
        return Array.prototype.filter.call(document.querySelectorAll(
          '.household-plan-cell'), function (cell) {
          return cell.querySelector('.household-plan-visible-details') &&
            !cell.querySelector('.settcard-info');
        }).length;
      });
      expect(missingDisclosures).toBe(0);
      await page.locator('#household-plan-close').click();
    });

  test('Household Plan details fit inside their rows on phones', async function ({ page }) {
    await startDeterministicGame(page);
    await arrangeFamily(page, 12);
    await page.evaluate(function () { FB.ui.showHouseholdPlan(); });
    for (const width of [320, 390, 528]) {
      await page.setViewportSize({ width:width, height:800 });
      const cells = page.locator('.household-plan-cell.has-details');
      expect(await cells.count()).toBeGreaterThan(0);
      for (let i = 0; i < await cells.count(); i++) {
        const cell = cells.nth(i);
        const help = cell.locator('.settcard-info');
        await help.scrollIntoViewIfNeeded();
        const bounds = await cell.evaluate(function (cell) {
          const row = cell.getBoundingClientRect();
          const help = cell.querySelector('.settcard-info').getBoundingClientRect();
          const content = cell.firstElementChild.getBoundingClientRect();
          return { bottom:help.bottom, rowBottom:row.bottom, right:help.right,
            rowRight:row.right, left:help.left, contentRight:content.right };
        });
        expect(bounds.bottom).toBeLessThanOrEqual(bounds.rowBottom);
        expect(bounds.right).toBeLessThanOrEqual(bounds.rowRight);
        expect(bounds.contentRight).toBeLessThanOrEqual(bounds.left);
        await help.click();
        await expect(cell.locator('.household-plan-details')).toBeVisible();
        await help.click();
      }
    }
  });

  test('Household Plan keeps actions visibly button-like on phone and tablet',
    async function ({ page }) {
      await page.setViewportSize({ width:390, height:740 });
      await startDeterministicGame(page);
      await page.evaluate(function () { FB.ui.showHouseholdPlan(); });

      for (const viewport of [
        { width:390, height:740 },
        { width:900, height:800 }
      ]) {
        await page.setViewportSize(viewport);
        const appearance = await page.locator(
          '.household-plan-action').first().evaluate(function (button) {
          const style = getComputedStyle(button);
          const readOnly = document.querySelector('.household-plan-static');
          const readOnlyStyle = readOnly ? getComputedStyle(readOnly) : null;
          return {
            backgroundImage:style.backgroundImage,
            borderStyle:style.borderTopStyle,
            borderWidth:parseFloat(style.borderTopWidth),
            boxShadow:style.boxShadow,
            readOnlyBorderWidth:readOnlyStyle
              ? parseFloat(readOnlyStyle.borderTopWidth) : 0
          };
        });
        expect(appearance.backgroundImage).not.toBe('none');
        expect(appearance.borderStyle).toBe('solid');
        expect(appearance.borderWidth).toBeGreaterThan(0);
        expect(appearance.boxShadow).not.toBe('none');
        expect(appearance.borderWidth).toBeGreaterThan(
          appearance.readOnlyBorderWidth);
      }

      await page.locator('#household-plan-close').click();
    });

  test('Education Policy uses shared details and a direct canonical save action',
    async function ({ page }) {
      await startDeterministicGame(page);
      await page.evaluate(function () {
        FB.ui.showEducationPolicy();
      });

      const back = page.locator('#education-policy-back');
      const save = page.locator('#education-policy-save');
      await expect(back).toHaveText('Back');
      await expect(save).toHaveText('Save and apply policy');
      await expect(page.locator('#education-policy-preview')).toHaveCount(0);
      const details = page.locator('.household-policy-inline-preview');
      await details.hover();
      await expect(page.locator('#tooltip')).toBeVisible();
      await expect(page.locator('#tooltip')).toContainText(
        'The fee cap applies separately to each child');
      await expect(page.locator('.gm-footer #education-policy-save')).toHaveCount(0);
      await expect(page.locator('.modal-body-actions #education-policy-save')).toBeVisible();
      await page.setViewportSize({ width:390, height:740 });
      const info = details.locator('.settcard-info');
      await expect(info).toBeVisible();
      await info.click();
      await expect(page.locator('#education-policy-preview-details'))
        .toBeVisible();
      // Expanding details lengthens the body while Back stays in the sticky
      // footer. Bring the body action into view before comparing its position.
      await save.evaluate(function (button) { button.scrollIntoView({ block:'center' }); });
      const saveBox = await save.boundingBox(), backBox = await back.boundingBox();
      expect(saveBox.y).toBeLessThan(backBox.y);
      await page.locator('#education-policy-focus').selectOption('ste');
      await save.click();
      await expect(page.getByRole('heading', { name:/Household Plan/ }))
        .toBeVisible();
      await expect.poll(async function () {
        return page.evaluate(function () {
          return FB.state.player.educationPolicy.focus;
        });
      }).toBe('ste');
    });

  test('a manageable sibling remains an eligible heir',
    async function ({ page }) {
      await startDeterministicGame(page);
      const sibId = await arrangeSibling(page);
      const result = await page.evaluate(function (sibId) {
        const s = FB.state;
        return {
          kind:FB.manageableKinKind(s, sibId),
          heir:FB.heirsOf(s).some(function (candidate) {
            return candidate.id === sibId;
          })
        };
      }, sibId);

      expect(result.kind).toBe('sibling');
      expect(result.heir).toBe(true);
    });
});

describeSharedPage('starting-family presets', sharedBoot, function () {

  /* Drives the shared-code path from its secondary starting-date action:
     paste a start code, reach the character screen, and begin. */
  async function startWithCode(page, code, name) {
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await expect(page.getByRole('heading', {
      name:'Choose a Starting Date', exact:true
    }))
      .toBeVisible();
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill(code);
    await page.locator('#ng-seed').press('Enter');
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
    await expect(page.locator('#cg-name')).toHaveValue(name);
    await page.getByRole('button', {
      name:'Begin Your Story', exact:true
    }).click();
    await expect(page.getByRole('heading', {
      name:'Your Story Begins', exact:true
    })).toBeVisible();
    await page.getByRole('button', { name:'Begin', exact:true }).click();
    await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
    await expect.poll(function () {
      return page.evaluate(function () {
        return !!(FB.state && FB.state.player &&
          FB.state.chars[FB.state.player.charId]);
      });
    }).toBe(true);
  }

  /* The household facts a preset start must guarantee, read back as plain
     data: protagonist age, spouse linkage, and each child's age and links. */
  function familyShape(page) {
    return page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const spouse = me.spouseId ? s.chars[me.spouseId] : null;
      return {
        seed:s.seed,
        seedParts:s.seed.split('-').length,
        age:s.date.year - me.born,
        spouse:spouse ? {
          linkedBoth:spouse.spouseId === me.id,
          role:spouse.role,
          inRoles:s.roles.spouse === spouse.id,
          oppositeSex:spouse.sex !== me.sex,
          health:spouse.health
        } : null,
        kids:me.childrenIds.map(function (id) {
          const c = s.chars[id];
          const father = s.chars[c.fatherId];
          const mother = s.chars[c.motherId];
          return {
            age:s.date.year - c.born,
            houseDyn:c.dyn === FB.childDynastySource(s, me, spouse, true).dyn,
            parents:(c.fatherId === me.id || c.motherId === me.id) &&
              spouse &&
              (c.fatherId === spouse.id || c.motherId === spouse.id),
            fatherLists:!!father && father.childrenIds.indexOf(c.id) >= 0,
            motherLists:!!mother && mother.childrenIds.indexOf(c.id) >= 0,
            health:c.health
          };
        }),
        heirs:FB.heirsOf(s).length
      };
    });
  }

  /* Each code is entered on its own title screen, reset to the booted baseline,
     so the group pays for one complete content preparation. */
  test('a seven-part code with an unknown preset is rejected',
    async function ({ page }) {
      // an unknown preset id must be refused, not silently become another world
      await page.getByRole('button', { name:'New Game', exact:true }).click();
      await expect(page.getByRole('heading', {
        name:'Choose a Starting Date', exact:true
      }))
        .toBeVisible();
      await page.locator('#btn-bm-seed').click();
      await page.locator('#ng-seed').fill('CADENCE-867-farmer-london-f-Ada-nope');
      await page.locator('#ng-seed').press('Enter');
      await expect(page.locator('#ng-seed-err'))
        .toContainText('doesn’t parse');
    });

  // a seven-part code per non-standard preset reaches a pre-filled chargen
  for (const preset of ['established', 'elder']) {
    test('a seven-part ' + preset + ' code preselects its preset',
      async function ({ page }) {
        await page.getByRole('button', { name:'New Game', exact:true }).click();
        await page.locator('#btn-bm-seed').click();
        await page.locator('#ng-seed')
          .fill('CADENCE-867-farmer-london-f-Ada-' + preset);
        await page.locator('#ng-seed').press('Enter');
        await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
        await expect(page.locator(
          'input[name=cg-family][value="' + preset + '"]')).toBeChecked();
      });
  }

  test('a six-part code still parses and implies the standard preset',
    async function ({ page }) {
      await page.getByRole('button', { name:'New Game', exact:true }).click();
      await page.locator('#btn-bm-seed').click();
      await page.locator('#ng-seed').fill(START_CODE);
      await page.locator('#ng-seed').press('Enter');
      await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
      await expect(page.locator('input[name=cg-family][value="standard"]'))
        .toBeChecked();
    });

  test('the character screen picker shows each preset and feeds the start code',
    async function ({ page }) {
      await page.getByRole('button', { name:'New Game', exact:true }).click();
      await page.locator('#btn-bm-seed').click();
      await page.locator('#ng-seed').fill(START_CODE);
      await page.locator('#ng-seed').press('Enter');
      await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
      // the bottom card holds only the start seed
      await expect(page.locator('#cg-summary')).toContainText('World seed');
      await expect(page.locator('#cg-summary')).toContainText('CADENCE');

      await page.locator('input[name=cg-family][value="elder"]').check();
      await expect(page.locator('#cg-family')).toContainText('age 48');
      await expect(page.locator('#cg-family'))
        .toContainText('grown children');

      await page.getByRole('button', {
        name:'Begin Your Story', exact:true
      }).click();
      await expect(page.getByRole('heading', {
        name:'Your Story Begins', exact:true
      })).toBeVisible();
      await page.getByRole('button', { name:'Begin', exact:true }).click();
      await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
      const shape = await familyShape(page);
      expect(shape.age).toBe(48);
      expect(shape.seedParts).toBe(7);
      expect(shape.seed.split('-')[6]).toBe('elder');
    });

  test('the established preset starts married with young children',
    async function ({ page }) {
      await startWithCode(page, 'HOUSE-867-farmer-london-m-Aldred-established',
        'Aldred');
      const shape = await familyShape(page);

      expect(shape.age).toBe(30);
      expect(shape.seedParts).toBe(7);
      expect(shape.seed.split('-')[6]).toBe('established');
      expect(shape.spouse).toEqual({
        linkedBoth:true, role:'spouse', inRoles:true,
        oppositeSex:true, health:8
      });
      expect(shape.kids.length).toBeGreaterThanOrEqual(1);
      expect(shape.kids.length).toBeLessThanOrEqual(2);
      for (const kid of shape.kids) {
        expect(kid.age).toBeGreaterThanOrEqual(1);
        expect(kid.age).toBeLessThan(30 - 16 + 1); // born after either parent turned 16
        expect(kid.houseDyn).toBe(true);
        expect(kid.parents).toBe(true);
        expect(kid.fatherLists).toBe(true);
        expect(kid.motherLists).toBe(true);
        expect(kid.health).toBe(8);
      }
      expect(shape.heirs).toBeGreaterThan(0);
    });

  test('the elder preset starts with an adult heir ready',
    async function ({ page }) {
      await startWithCode(page, 'ELDER-867-farmer-london-f-Ada-elder', 'Ada');
      const shape = await familyShape(page);

      expect(shape.age).toBe(48);
      expect(shape.seedParts).toBe(7);
      expect(shape.seed.split('-')[6]).toBe('elder');
      expect(shape.spouse).toEqual({
        linkedBoth:true, role:'spouse', inRoles:true,
        oppositeSex:true, health:8
      });
      expect(shape.kids.length).toBeGreaterThanOrEqual(2);
      expect(shape.kids.length).toBeLessThanOrEqual(3);
      for (const kid of shape.kids) {
        expect(kid.age).toBeGreaterThanOrEqual(1);
        expect(kid.houseDyn).toBe(true);
        expect(kid.parents).toBe(true);
        expect(kid.fatherLists).toBe(true);
        expect(kid.motherLists).toBe(true);
        expect(kid.health).toBe(8);
      }
      expect(Math.max.apply(null, shape.kids.map(function (kid) {
        return kid.age;
      }))).toBeGreaterThanOrEqual(16);
      expect(shape.heirs).toBeGreaterThan(0);
    });

  test('the standard start keeps the historical family shape and code',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        return {
          seed:s.seed,
          born:me.born,
          expectedBorn:s.start.year - FBDATA.balance.startAge,
          spouseId:me.spouseId,
          children:me.childrenIds.length,
          siblings:FB.siblingsOf(s, me).length,
          heirs:FB.heirsOf(s).length
        };
      });

      expect(result.seed).toBe(START_CODE); // still the old six-part shape
      expect(result.born).toBe(result.expectedBorn);
      expect(result.spouseId).toBeNull();
      expect(result.children).toBe(0);
      expect(result.siblings).toBeGreaterThanOrEqual(1);
      expect(result.heirs).toBeGreaterThan(0);
    });

  test('a seven-part code started twice serializes identically',
    async function ({ browser, page }, testInfo) {
      test.skip(testInfo.project.name !== 'chromium-file' &&
          testInfo.project.name !== 'chromium-served',
        'The preset determinism canary runs against the two Chromium targets.');

      async function fingerprint(targetPage) {
        /* Each browser context owns its progression profile. Normalize the
           shared-code entitlement before comparing deterministic starts. */
        await unlockStartTier(targetPage, 1);
        await startWithCode(targetPage,
          'ELDER-867-farmer-london-f-Ada-elder', 'Ada');
        return targetPage.evaluate(function () {
          const s = FB.state;
          const me = s.chars[s.player.charId];
          const family = {};
          [me.id, me.fatherId, me.motherId, me.spouseId]
            .concat(me.childrenIds)
            .forEach(function (id) {
              const c = s.chars[id];
              if (c) family[id] = JSON.stringify(c);
            });
          return {
            seed:s.seed,
            rng:FB.getRngState(),
            uid:FB.getUidCounter(),
            family:family
          };
        });
      }

      const first = await fingerprint(page);
      const secondContext = await browser.newContext({
        viewport:{ width:1280, height:800 },
        locale:'en-US',
        timezoneId:'UTC'
      });
      try {
        const secondPage = await secondContext.newPage();
        await openGame(secondPage, testInfo);
        const second = await fingerprint(secondPage);
        expect(second).toEqual(first);
      } finally {
        await secondContext.close();
      }
    });
});

describeSharedPage('house renaming', sharedBoot, function () {

  test('renameHouse rewrites every house member and the player realm identity',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        const oldDyn = me.dyn;
        const founderId = s.player.houseFounderId;
        const memberIds = [me].concat(FB.parentsOf(s, me), FB.siblingsOf(s, me))
          .filter(function (c) { return c.dyn === oldDyn; })
          .map(function (c) { return c.id; });
        /* a different house sharing the world must stay untouched */
        const outsider = FB.makeCharacter(s, {
          name:'Marta', sex:'f', culture:me.culture, religion:me.religion,
          born:s.date.year - 30, dyn:'NotTheHouse', traitsN:0
        });
        /* the derived realm identity foundPlayerRealm produces */
        s.realms.player = { id:'player', name:'Realm of ' + oldDyn,
          dynasty:oldDyn, alive:true };
        const res = FB.renameHouse(s, 'Nightingale');
        return {
          ok:res.ok, name:res.name, old:res.old, oldDyn:oldDyn,
          memberCount:memberIds.length,
          membersAfter:memberIds.map(function (id) {
            return s.chars[id].dyn;
          }),
          outsiderAfter:s.chars[outsider.id].dyn,
          realmName:s.realms.player.name,
          realmDynasty:s.realms.player.dynasty,
          founderKept:s.player.houseFounderId === founderId,
          news:s.log.some(function (entry) {
            return entry.msg && entry.msg.key === 'news.house.renamed' &&
              entry.msg.params.dynasty === 'Nightingale' &&
              // The line reads "The house of {old}", so a place name goes in without its "of".
              entry.msg.params.old === (FB.housePlace(oldDyn) || oldDyn);
          })
        };
      });

      expect(result.ok).toBe(true);
      expect(result.old).toBe(result.oldDyn);
      expect(result.memberCount).toBeGreaterThan(2); // parents and siblings share the house
      for (const dyn of result.membersAfter) expect(dyn).toBe('Nightingale');
      expect(result.outsiderAfter).toBe('NotTheHouse');
      expect(result.realmName).toBe('Realm of Nightingale');
      expect(result.realmDynasty).toBe('Nightingale');
      expect(result.founderKept).toBe(true);
      expect(result.news).toBe(true);
    });

  test('house renaming preserves unrelated local households with the same county name',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        const original = me.dyn;
        const father = s.chars[me.fatherId];
        const sibling = FB.siblingsOf(s, me)[0];
        const familyIds = [me.id, father.id, sibling.id];
        for (const member of FB.familyTreeMembers(s)) {
          if (member.c.dyn === original) member.c.dyn = 'of Caen';
        }
        me.dyn = 'of Caen';
        father.dead = true; // deceased house members still carry the new name
        function child(parent, name, dyn, adopted) {
          const c = FB.makeCharacter(s, {
            name:name, sex:'m', culture:me.culture, religion:me.religion,
            born:s.date.year - 18, dyn:dyn, traitsN:0,
            fatherId:adopted ? null : parent.id
          });
          parent.childrenIds.push(c.id);
          return c;
        }
        const nephew = child(sibling, 'Nephew', me.dyn, false);
        const greatNephew = child(nephew, 'Great Nephew', me.dyn, false);
        const adopted = child(me, 'Adopted Child', me.dyn, true);
        const otherHouse = child(me, 'Other House Child', 'Other House', false);
        familyIds.push(nephew.id, greatNephew.id, adopted.id);
        FB.localFolkEnsure(s, 'caen');
        const folk = FB.localFolkAt(s, 'caen');
        const before = folk.map(function (c) { return JSON.stringify(c); });
        const namesakes = folk.filter(function (c) { return c.dyn === me.dyn; });
        const outsider = FB.makeCharacter(s, {
          name:'Unrelated Namesake', sex:'m', culture:me.culture,
          religion:me.religion, born:s.date.year - 30, dyn:me.dyn, traitsN:0
        });
        FB.touchFamily();
        const renamed = FB.renameHouse(s, 'Nightingale');
        const first = familyIds.map(function (id) { return s.chars[id].dyn; });
        const outsiderFirst = outsider.dyn;
        // Repeated renames must not absorb a different house with the new label.
        outsider.dyn = 'Nightingale';
        FB.touchFamily();
        const again = FB.renameHouse(s, 'Lark');
        return {
          ok:renamed.ok && again.ok,
          namesakes:namesakes.length,
          folkUnchanged:folk.every(function (c, i) {
            return JSON.stringify(c) === before[i];
          }),
          first:first,
          outsiderFirst:outsiderFirst,
          second:familyIds.map(function (id) { return s.chars[id].dyn; }),
          outsider:outsider.dyn,
          otherHouse:otherHouse.dyn
        };
      });
      expect(result.ok).toBe(true);
      expect(result.namesakes).toBeGreaterThan(0);
      expect(result.folkUnchanged).toBe(true);
      expect(result.first).toEqual(Array(6).fill('Nightingale'));
      expect(result.outsiderFirst).toBe('of Caen');
      expect(result.second).toEqual(Array(6).fill('Lark'));
      expect(result.outsider).toBe('Nightingale');
      expect(result.otherHouse).toBe('Other House');
    });

  test('older parentless saves still rename recorded siblings without renaming local namesakes',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        const siblings = FB.siblingsOf(s, me);
        delete s.chars[me.fatherId];
        delete s.chars[me.motherId];
        me.fatherId = null; me.motherId = null;
        s.generation = 1;
        s.player.houseFounderId = me.id;
        delete s.player.familyParentMigration;
        const folk = FB.localFolkAt(s, s.player.provinceId);
        folk.forEach(function (c) { c.dyn = me.dyn; });
        const original = me.dyn;
        FB.touchFamily();
        const renamed = FB.renameHouse(s, 'Nightingale');
        return {
          ok:renamed.ok,
          siblings:siblings.map(function (c) { return c.dyn; }),
          folkCount:folk.length,
          folkUnchanged:folk.every(function (c) { return c.dyn === original; })
        };
      });
      expect(result.ok).toBe(true);
      expect(result.siblings.length).toBeGreaterThan(0);
      result.siblings.forEach(function (dyn) { expect(dyn).toBe('Nightingale'); });
      expect(result.folkCount).toBeGreaterThan(0);
      expect(result.folkUnchanged).toBe(true);
    });

  test('renameHouse rejects invalid names without mutating anything',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        const dyn = me.dyn;
        const logLen = s.log.length;
        function probe(name) {
          const res = FB.renameHouse(s, name);
          return { ok:res.ok, reason:res.ok ? null : res.reason,
            dynKept:me.dyn === dyn };
        }
        const out = {
          empty:probe(''),
          whitespace:probe('   '),
          short:probe('A'),
          long:probe('Abcdefghijklmnopqrstuvw'), // 23 letters
          digits:probe('Ada2'),
          emoji:probe('House 😀'),
          punctuation:probe('O’Brien!'),
          unchanged:probe(dyn)
        };
        /* the inverse canary: apostrophes, hyphens, and spaces are legal */
        const valid = FB.renameHouse(s, 'O’Brien-Wells');
        out.valid = { ok:valid.ok, dyn:me.dyn };
        out.logDelta = s.log.length - logLen;
        return out;
      });

      expect(result.empty).toEqual({ ok:false, reason:'empty', dynKept:true });
      expect(result.whitespace).toEqual({ ok:false, reason:'empty', dynKept:true });
      expect(result.short).toEqual({ ok:false, reason:'short', dynKept:true });
      expect(result.long).toEqual({ ok:false, reason:'long', dynKept:true });
      expect(result.digits).toEqual({ ok:false, reason:'chars', dynKept:true });
      expect(result.emoji).toEqual({ ok:false, reason:'chars', dynKept:true });
      expect(result.punctuation).toEqual({ ok:false, reason:'chars', dynKept:true });
      expect(result.unchanged).toEqual({ ok:false, reason:'unchanged', dynKept:true });
      expect(result.valid).toEqual({ ok:true, dyn:'O’Brien-Wells' });
      expect(result.logDelta).toBe(1); // only the accepted rename records news
    });

  test('a byname still shadows the renamed house in fullName',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        me.byname = 'Andersdatter'; // patronymic-style personal surname
        const res = FB.renameHouse(s, 'Hrafn');
        return {
          ok:res.ok,
          dyn:me.dyn,
          byname:me.byname,
          fullName:FB.fullName(me),
          expected:me.name + ' Andersdatter'
        };
      });

      expect(result.ok).toBe(true);
      expect(result.dyn).toBe('Hrafn'); // the house identity still moved
      expect(result.byname).toBe('Andersdatter');
      expect(result.fullName).toBe(result.expected);
    });

  test('the Self tab renames the house through the modal',
    async function ({ page }) {
      await startDeterministicGame(page);
      const oldDyn = await page.evaluate(function () {
        FB.ui.showTab('char');
        return FB.state.chars[FB.state.player.charId].dyn;
      });

      const renameButton = page.locator('#self-rename-house');
      await expect(renameButton).toBeVisible();
      await expect(renameButton).toHaveAccessibleName('Rename house');
      await expect(renameButton).toHaveAttribute('title', 'Rename house');
      await expect(page.locator('.dynasty-house-row #self-rename-house')).toHaveCount(1);
      const renameButtonStyle = await renameButton.evaluate(function (button) {
        const style = getComputedStyle(button);
        return {
          alignItems:style.alignItems,
          border:style.borderTopWidth,
          display:style.display,
          justifyContent:style.justifyContent
        };
      });
      expect(renameButtonStyle).toEqual({
        alignItems:'center', border:'1px', display:'flex', justifyContent:'center'
      });
      await renameButton.click();
      await expect(page.locator('#genmodal')).not.toHaveClass(/hidden/);
      const input = page.locator('#rename-house-name');
      await expect(input).toHaveValue(oldDyn);
      await expect(page.locator('#gm-body .modal-actions')).toHaveCount(0);
      await expect(page.locator('#gm-body .modal-body-actions [data-rename-house="confirm"]'))
        .toHaveCount(1);
      /* Back and Close leave the sheet; the act stays closed until the name is new */
      await expect(page.locator('[data-rename-house="cancel"]')).toHaveCount(0);
      await expect(page.locator('[data-rename-house="confirm"]')).toBeDisabled();
      await expect(page.locator('[data-rename-house="confirm"]')).toContainText('already the name');

      /* an invalid name keeps the dialog open and explains itself */
      await input.fill('Ada2');
      await page.locator('[data-rename-house="confirm"]').click();
      await expect(page.locator('#genmodal')).not.toHaveClass(/hidden/);
      await expect(page.locator('#rename-house-err'))
        .toContainText('letters, spaces, hyphens, and apostrophes');

      await input.fill('Nightingale');
      await page.locator('[data-rename-house="confirm"]').click();
      await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
      const houseRow = page.locator(
        '#tab-char .kv:has(span:text-is("House")) b');
      await expect(houseRow).toHaveText('Nightingale');
      const stateDyn = await page.evaluate(function () {
        return FB.state.chars[FB.state.player.charId].dyn;
      });
      expect(stateDyn).toBe('Nightingale');
    });
});

// Restoring a save keeps its own fresh page.
test.describe('house renaming', function () {
  test('save and restore preserve the renamed house',
    async function ({ page }) {
      await startDeterministicGame(page);
      const result = await page.evaluate(function () {
        const s = FB.state;
        const me = s.chars[s.player.charId];
        const siblingIds = FB.siblingsOf(s, me).map(function (c) {
          return c.id;
        });
        FB.renameHouse(s, 'Nightingale');
        const saved = JSON.parse(FB.save.serialize());
        FB.save.restore(saved);
        const rs = FB.state;
        const rme = rs.chars[rs.player.charId];
        return {
          dyn:rme.dyn,
          fullName:FB.fullName(rme),
          siblingsRestored:siblingIds.map(function (id) {
            return rs.chars[id] ? rs.chars[id].dyn : null;
          })
        };
      });

      expect(result.dyn).toBe('Nightingale');
      expect(result.fullName).toContain('Nightingale');
      for (const dyn of result.siblingsRestored) {
        expect(dyn).toBe('Nightingale');
      }
    });
});
