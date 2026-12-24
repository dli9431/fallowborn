'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js',
  'js/actions.js',
  'js/world.js',
  'js/lordships.js',
  'js/economy.js',
  'js/population.js',
  'js/rebellions.js',
  'js/main.js',
  'js/model.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
});

test('technology search discovers unlocks and locked links follow role access',
  async function ({ page }) {
    await page.evaluate(function () {
      const s = FB.state;
      s.player.tier = 3;
      const record = FB.realmTechRecord(s, FB.techRealmId(s));
      record.completed = record.completed.filter(function (id) {
        return id !== 'horizontal_loom';
      });
      record.active = record.active.filter(function (id) {
        return id !== 'horizontal_loom';
      });
      FB.ui.showTech();
    });

    await page.locator('#tech-search').fill('Workshop');
    const horizontalLoom = page.locator(
      '[data-tech-open="horizontal_loom"]:not(.hidden)');
    await expect(horizontalLoom).toBeVisible();
    await expect(horizontalLoom).toContainText('Horizontal Loom');
    await expect(horizontalLoom).toContainText('Workshop');
    await horizontalLoom.click();
    await expect(page.locator('#gm-body')).toContainText('Requires all');

    await page.evaluate(function () {
      FB.state.dev[FB.state.player.provinceId] = 5;
      FB.ui.showEnterpriseMarket(0);
    });
    const lockedWorkshop = page.locator(
      '[data-enterprise-explain="workshop_business"]');
    await expect(lockedWorkshop).toBeVisible();
    await expect(lockedWorkshop).toContainText('Workshop');
    await expect(lockedWorkshop).toHaveClass(/is-closed/);
    await expect(lockedWorkshop.locator('[data-enterprise-need]')).toContainText('Requires Horizontal Loom');
    await lockedWorkshop.locator('..').hover();
    await expect(page.locator('#tooltip')).toContainText('Requires Horizontal Loom');
    await expect(lockedWorkshop).toHaveAttribute(
      'data-enterprise-available', 'false');
    await expect(lockedWorkshop).toBeEnabled();
    await lockedWorkshop.click();
    await expect(page.getByRole('heading', { name:'Workshop requirements' }))
      .toBeVisible();
    await expect(page.locator('[data-enterprise-blocker="technology"]'))
      .toContainText('Requires Horizontal Loom');
    await page.locator(
      '[data-enterprise-requirement-tech="horizontal_loom"]').click();
    await expect(page.getByRole('heading', { name:/Horizontal Loom/ }))
      .toBeVisible();

    await page.evaluate(function () {
      FB.state.player.tier = 1;
      FB.ui.showEnterpriseMarket(0);
    });
    const commonWorkshop = page.locator(
      '[data-enterprise-explain="workshop_business"]');
    await expect(commonWorkshop).toBeEnabled();
    await expect(commonWorkshop).toHaveAttribute(
      'data-enterprise-available', 'false');
    await expect(commonWorkshop.locator('[data-enterprise-need]')).toContainText('Requires Horizontal Loom');
    await commonWorkshop.focus();
    await expect(page.locator('#tooltip')).toContainText('Requires Horizontal Loom');
    await commonWorkshop.click();
    await expect(page.locator('[data-enterprise-blocker="technology"]'))
      .toContainText('Requires Horizontal Loom');
    await page.locator('[data-enterprise-requirement-tech="horizontal_loom"]').click();
    await expect(page.getByRole('heading', { name:/Horizontal Loom/ })).toBeVisible();
    await expect(page.locator('#tech-start, #tech-switch, #tech-pause, #tech-auto-protection')).toHaveCount(0);
  });

test('locked monopoly deed keeps Guild Charters in its shared details surface',
  async function ({ page }) {
    await page.setViewportSize({ width:1280, height:800 });
    await page.evaluate(function () {
      const s = FB.state;
      s.player.tier = 3;
      const technology = FB.realmTechRecord(s, FB.techRealmId(s));
      technology.completed = technology.completed.filter(function (id) {
        return id !== 'guild_charters';
      });
      technology.active = technology.active.filter(function (id) {
        return id !== 'guild_charters';
      });
      FB.ui.showTab('actions', { history:false });
    });
    const realmGroup = page.locator(
      '#tab-actions [data-action-group="realm"]');
    if (await realmGroup.getAttribute('aria-expanded') !== 'true') {
      await realmGroup.click();
    }

    const grant = page.locator('[data-action-id="grant_monopoly"]');
    const row = grant.locator('..');
    const prerequisite = row.locator(
      '.deed-details [data-action-tech="guild_charters"]');
    await expect(grant).toBeDisabled();
    await expect(prerequisite).toHaveCount(1);
    await expect(page.locator(
      '[data-action-group-body="realm"] > [data-action-tech="guild_charters"]'))
      .toHaveCount(0);

    await row.hover();
    const tooltipPrerequisite = page.locator(
      '#tooltip [data-action-tech="guild_charters"]');
    await expect(tooltipPrerequisite).toBeVisible();
    await expect(tooltipPrerequisite).toContainText(
      'View prerequisite: Guild Charters');
    await tooltipPrerequisite.click();
    await expect(page.getByRole('heading', { name:/Guild Charters/ }))
      .toBeVisible();
    await page.evaluate(function () { FB.ui.closeModal(); });

    await page.setViewportSize({ width:900, height:700 });
    const info = row.locator('.deed-info');
    await expect(info).toBeVisible();
    await info.click();
    await expect(row.locator('.deed-details')).toBeVisible();
    await expect(prerequisite).toBeVisible();
    await prerequisite.click();
    await expect(page.getByRole('heading', { name:/Guild Charters/ }))
      .toBeVisible();
  });

for (const width of [320, 390]) {
  test('enterprise purchase Details clears costs and the footer at width ' + width, async function ({ page }) {
    await page.setViewportSize({ width:width, height:740 });
    const setup = await page.evaluate(function () {
      const s = FB.state;
      const capacity = FB.countyBuildingCapacityBonus(s, s.player.provinceId);
      FB.ui.showEnterpriseMarket(0);
      return { catalogueFaults:FB.validateActionData(),
        buildingCapacityReady:typeof capacity === 'number' && isFinite(capacity) };
    });
    expect(setup).toEqual({ catalogueFaults:[], buildingCapacityReady:true });
    const cards = page.locator('.enterprise-purchase-shell');
    expect(await cards.count()).toBeGreaterThan(0);
    for (let i = 0; i < await cards.count(); i++) {
      const card = cards.nth(i);
      const help = card.locator('.settcard-info');
      await expect(help).toBeVisible();
      // Start with the lower edge clipped when the catalogue has room to scroll.
      await help.evaluate(function (button) {
        const content = button.closest('.enterprise-market-content');
        const viewportBottom = content.getBoundingClientRect().top +
          content.clientTop + content.clientHeight;
        content.scrollTop += Math.round(button.getBoundingClientRect().bottom - viewportBottom - 16);
      });
      await help.scrollIntoViewIfNeeded();
      const bounds = await card.evaluate(function (card) {
        const button = card.querySelector('.settcard-info');
        const info = button.getBoundingClientRect();
        const cost = card.querySelector('.enterprise-purchase-critical').getBoundingClientRect();
        const action = card.querySelector('.enterprise-purchase-option').getBoundingClientRect();
        const content = card.closest('.enterprise-market-content');
        const viewportTop = content.getBoundingClientRect().top + content.clientTop;
        const footer = document.querySelector('#gm-body > .gm-footer').getBoundingClientRect();
        const hit = document.elementFromPoint(info.left + info.width / 2, info.top + info.height / 2);
        const topHit = document.elementFromPoint(info.left + info.width / 2, info.top + 1);
        const bottomHit = document.elementFromPoint(info.left + info.width / 2, info.bottom - 1);
        return { top:info.top, bottom:info.bottom, right:info.right, costBottom:cost.bottom,
          actionBottom:action.bottom, actionRight:action.right, footerTop:footer.top,
          viewportTop:viewportTop, viewportBottom:viewportTop + content.clientHeight,
          reachable:!!hit && button.contains(hit),
          topReachable:!!topHit && button.contains(topHit),
          bottomReachable:!!bottomHit && button.contains(bottomHit),
          bottomHit:bottomHit ? bottomHit.id || bottomHit.className || bottomHit.tagName : null };
      });
      expect(bounds.top).toBeGreaterThanOrEqual(bounds.costBottom);
      expect(bounds.bottom).toBeLessThanOrEqual(bounds.actionBottom - 1);
      expect(bounds.right).toBeLessThanOrEqual(bounds.actionRight);
      // Fractional text layout and rounded scroll offsets can differ by less
      // than one CSS pixel. Hit tests still require access at the center and bottom edge.
      expect(bounds.top).toBeGreaterThanOrEqual(bounds.viewportTop - 1);
      expect(bounds.bottom).toBeLessThanOrEqual(bounds.viewportBottom + 1);
      expect(bounds.bottom).toBeLessThanOrEqual(bounds.footerTop + 1);
      expect(bounds.reachable).toBe(true);
      expect(bounds.topReachable).toBe(true);
      expect(bounds.bottomReachable, JSON.stringify(bounds)).toBe(true);
      await help.click();
      await expect(card.locator('.enterprise-purchase-details')).toBeVisible();
      await expect(help).toHaveAttribute('aria-expanded', 'true');
      await help.click();
      await expect(card.locator('.enterprise-purchase-details')).toBeHidden();
    }
    // A review returns to the same independently scrolling catalogue.
    const blocked = page.locator('[data-enterprise-explain]').last();
    await blocked.scrollIntoViewIfNeeded();
    const scroller = page.locator('.enterprise-market-content');
    const beforeReview = await scroller.evaluate(function (content) { return content.scrollTop; });
    expect(beforeReview).toBeGreaterThan(0);
    await blocked.click();
    await page.locator('#enterprise-requirements-back').click();
    await expect(blocked).toBeFocused();
    await expect.poll(function () {
      return scroller.evaluate(function (content) { return content.scrollTop; });
    }).toBe(beforeReview);
  });
}

test('enterprise catalogue keeps blocked choices explainable and idle warnings actionable',
  async function ({ page }) {
    const fixture = await page.evaluate(function () {
      const s = FB.state;
      const home = s.player.provinceId;
      FBDATA.enterprises.idle_purchase_fixture = {
        name:'Unstaffed Store', icon:'house', cost:1,
        profession:'merchant', yield:1,
        desc:'A fixture that can be bought without a qualified worker.'
      };
      s.player.gold = 50;
      s.dev[home] = 1;
      s.player.enterprises = [];
      for (const worker of FB.householdWorkers(s)) {
        worker.career = {
          profession:'farmer', rank:'journeyman', experience:3,
          startedYear:s.date.year - 3, guildRank:'none',
          guildStanding:0, chosen:true
        };
      }
      const technology = FB.realmTechRecord(s, FB.techRealmId(s));
      technology.completed = technology.completed.filter(function (id) {
        return id !== 'horizontal_loom';
      });
      FB.ui.showLivelihoods();
      return {
        count:Object.keys(FBDATA.enterprises).length,
        settlements:FB.settlementsOf(s, home).length,
        gold:s.player.gold,
        turn:s.turn
      };
    });

    await expect(page.locator('[data-enterprise-settlement]'))
      .toHaveCount(fixture.settlements);
    await page.locator('[data-enterprise-settlement="0"]').click();
    const options = page.locator(
      '[data-enterprise-buy], [data-enterprise-explain]');
    await expect(options).toHaveCount(fixture.count);
    const ordering = await options.evaluateAll(function (nodes) {
      return nodes.map(function (node) {
        return node.classList.contains('blocked') ? 'blocked' : 'available';
      });
    });
    const firstBlocked = ordering.indexOf('blocked');
    expect(firstBlocked).toBeGreaterThan(0);
    expect(ordering.slice(firstBlocked).every(function (state) {
      return state === 'blocked';
    })).toBe(true);

    const blockedWorkshop = page.locator(
      '[data-enterprise-explain="workshop_business"]');
    await expect(blockedWorkshop).toHaveClass(/is-closed/);
    await expect(blockedWorkshop).toContainText('each season');
    await expect(blockedWorkshop.locator('[data-enterprise-need]')).toContainText('Needs county development');
    const blockedCard = blockedWorkshop.locator('..');
    await expect(blockedCard.locator('.enterprise-purchase-state'))
      .toHaveCount(0);
    await blockedCard.hover();
    await expect(page.locator('#tooltip'))
      .toContainText('Needs county development');
    await expect(page.locator('#tooltip'))
      .toContainText('Passes to heirs as family property');
    await expect(page.locator('#tooltip')).not.toContainText('Transfer rule');
    const purchaseTip = page.locator(
      '#tooltip .tooltip-content.enterprise-purchase-details');
    await expect(purchaseTip).toHaveCount(1);
    const purchaseTipType = await purchaseTip.evaluate(function (content) {
      const desc = content.querySelector('.enterprise-purchase-desc');
      const reason = content.querySelector('.enterprise-purchase-reason');
      const root = document.getElementById('tooltip');
      return {
        descDisplay:getComputedStyle(desc).display,
        reasonDisplay:getComputedStyle(reason).display,
        descSize:getComputedStyle(desc).fontSize,
        reasonSize:getComputedStyle(reason).fontSize,
        descColor:getComputedStyle(desc).color,
        reasonColor:getComputedStyle(reason).color,
        reasonMargin:getComputedStyle(reason).marginTop,
        sameFont:getComputedStyle(desc).fontFamily ===
          getComputedStyle(root).fontFamily &&
          getComputedStyle(reason).fontFamily === getComputedStyle(root).fontFamily
      };
    });
    expect(purchaseTipType).toEqual({
      descDisplay:'block',
      reasonDisplay:'block',
      descSize:'13px',
      reasonSize:'13px',
      descColor:'rgb(201, 185, 145)',
      reasonColor:'rgb(215, 149, 121)',
      reasonMargin:'4px',
      sameFont:true
    });
    await blockedWorkshop.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name:'Workshop requirements' }))
      .toBeVisible();
    await expect(page.locator('[data-enterprise-blocker="development"]'))
      .toBeVisible();
    await expect(page.locator('[data-enterprise-blocker="technology"]'))
      .toBeVisible();
    await expect(page.locator('[data-enterprise-blocker="funds"]'))
      .toContainText('short');
    expect(await page.evaluate(function () {
      return { gold:FB.state.player.gold, turn:FB.state.turn };
    })).toEqual({ gold:fixture.gold, turn:fixture.turn });

    await page.locator('#enterprise-requirements-back').click();
    await expect(blockedWorkshop).toBeFocused();

    const idlePurchase = page.locator(
      '[data-enterprise-buy="idle_purchase_fixture"]');
    // One warning speaks for the whole list when everything on offer would stand idle.
    await expect(page.locator('[data-enterprise-idle-warning]')
      .or(idlePurchase.locator('[data-enterprise-idle]'))).toContainText('will be idle');
    await expect(idlePurchase).not.toContainText('eligible for Trade work');
    await idlePurchase.locator('..').hover();
    await expect(page.locator('#tooltip')).toContainText('eligible for Trade work');
    await expect(page.locator('#tooltip')).toContainText('it will stand idle');
    await page.evaluate(function () {
      FB.state.player.gold = 0;
    });
    await idlePurchase.click();
    await expect(page.locator('#toasts'))
      .toContainText('Enterprise requirements changed');
    expect(await page.evaluate(function () {
      return {
        acquired:FB.state.player.enterprises.some(function (entry) {
          return entry.type === 'idle_purchase_fixture';
        }),
        turn:FB.state.turn
      };
    })).toEqual({ acquired:false, turn:fixture.turn });

    await page.evaluate(function () {
      FB.state.player.gold = 50;
      FB.ui.showEnterpriseMarket(0, undefined, true);
    });
    await page.locator('[data-enterprise-buy="idle_purchase_fixture"]').click();
    await expect(page.locator('#gm-title')).toContainText('Enterprise in');
    await expect(page.locator('[data-enterprise-explain="idle_purchase_fixture"]')).toBeVisible();
    await expect(page.locator('[data-enterprise-buy="idle_purchase_fixture"]')).toHaveCount(0);
    await expect.poll(function () {
      return page.evaluate(function () {
        const enterprise = FB.state.player.enterprises.filter(function (entry) {
          return entry.type === 'idle_purchase_fixture';
        })[0];
        return enterprise ? enterprise.workerId : 'missing';
      });
    }).toBeNull();
  });

test('the Guide keeps the role orientations and every deep link',
  async function ({ page }) {
    // no pop-up sheet anymore — the role orientation content lives in the
    // Guide, one tap to expand
    await page.evaluate(function () {
      FB.ui.showGuide();
    });
    await expect(page.getByRole('heading', {
      name:'Guide', exact:true
    })).toBeVisible();
    const freeholder = page.locator('[data-guide-entry="role-tier-1"]');
    await freeholder.click();
    await expect(freeholder).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#guide-entry-detail-role-tier-1'))
      .toContainText('Good first actions');

    await page.evaluate(function () {
      FB.ui.showGuide();
    });
    await expect(page.locator('#genmodal')).toHaveClass(/guide-modal/);
    const guideChrome = await page.locator('#guide-controls').evaluate(function (controls) {
      const search = document.getElementById('guide-search');
      const footer = document.querySelector('#gm-body .gm-footer');
      const controlStyle = getComputedStyle(controls);
      const footerStyle = getComputedStyle(footer);
      return {
        footerBackground:footerStyle.backgroundImage,
        footerBorder:footerStyle.borderTopWidth,
        searchInset:Math.round(search.getBoundingClientRect().left -
          controls.getBoundingClientRect().left),
        toolbarPaddingLeft:controlStyle.paddingLeft,
        toolbarPaddingRight:controlStyle.paddingRight
      };
    });
    expect(guideChrome.footerBackground).toBe('none');
    expect(guideChrome.footerBorder).toBe('1px');
    expect(guideChrome.searchInset).toBe(2);
    expect(guideChrome.toolbarPaddingLeft).toBe('2px');
    expect(guideChrome.toolbarPaddingRight).toBe('2px');
    const guideEntryCount = await page.locator('[data-guide-entry]').count();
    await expect(page.locator('[data-guide-more-info]'))
      .toHaveCount(guideEntryCount);
    const dayDocs = page.locator(
      '#guide-entry-detail-day-to-day [data-guide-more-info]');
    await expect(dayDocs).toHaveAttribute('href',
      'https://github.com/dli9431/fallowborn/blob/main/docs/designs/time.md#daily-time-focuses-and-deeds');
    await expect(dayDocs).toHaveAttribute('target', '_blank');
    await expect(dayDocs).toHaveAttribute('rel', 'noopener');
    const guideDocHrefs = await page.locator('[data-guide-more-info]')
      .evaluateAll(function (links) {
        return links.map(function (link) { return link.getAttribute('href'); });
      });
    expect(guideDocHrefs.every(function (href) {
      return href.indexOf('.md#') >= 0;
    })).toBe(true);
    const exactGuideDocs = {
      resources:'docs/README.md#resources-and-reputation',
      roles:'docs/README.md#the-ladder',
      'role-monk':'docs/README.md#the-religious-ladder',
      'role-priest':'docs/README.md#the-religious-ladder',
      'role-bishop':'docs/designs/papacy.md#bishoprics-and-investiture',
      'role-cardinal':'docs/designs/papacy.md#cardinals',
      'role-pope':'docs/designs/papacy.md#authority-and-governance',
      careers:'docs/designs/characters.md#careers-training-and-work',
      'career-farmer':'docs/designs/characters.md#careers-training-and-work',
      'family-scopes':
        'docs/designs/characters.md#family-house-and-household-scope',
      inheritance:'docs/designs/characters.md#succession-and-inheritance',
      'child-identity':
        'docs/designs/marriage.md#child-culture-faith-and-house',
      'exceptional-sibling-courtship':
        'docs/designs/marriage.md#exceptional-sibling-courtship',
      'settlements-development':
        'docs/designs/development.md#settlements-and-development',
      travel:'docs/designs/travel.md#data-and-destinations',
      war:'docs/designs/war.md#causes-and-defensive-alliances',
      government:'docs/README.md#the-feudal-ladder'
    };
    for (const entryId in exactGuideDocs) {
      await expect(page.locator('#guide-entry-detail-' + entryId +
        ' [data-guide-more-info]')).toHaveAttribute('href',
        'https://github.com/dli9431/fallowborn/blob/main/' +
          exactGuideDocs[entryId]);
    }
    const generatedGuideDocErrors = await page.evaluate(function () {
      const root = 'https://github.com/dli9431/fallowborn/blob/main/';
      const groups = [
        ['[data-guide-entry^="skill-"]',
          root + 'docs/designs/characters.md#skills'],
        ['[data-guide-entry^="role-tier-"]',
          root + 'docs/README.md#the-ladder'],
        ['[data-guide-entry^="career-"]',
          root + 'docs/designs/characters.md#careers-training-and-work']
      ];
      const errors = [];
      groups.forEach(function (group) {
        document.querySelectorAll(group[0]).forEach(function (entry) {
          const detail = document.getElementById(
            entry.getAttribute('aria-controls'));
          const href = detail.querySelector('[data-guide-more-info]')
            .getAttribute('href');
          if (href !== group[1]) errors.push(entry.dataset.guideEntry);
        });
      });
      return errors;
    });
    expect(generatedGuideDocErrors).toEqual([]);
    await expect(page.locator(
      '#guide-entry-detail-role-tier-1 [data-guide-more-info]'))
      .toHaveAttribute('href',
        'https://github.com/dli9431/fallowborn/blob/main/docs/README.md#the-ladder');
    await expect(page.locator(
      '#guide-entry-detail-role-bishop [data-guide-more-info]'))
      .toHaveAttribute('href',
        'https://github.com/dli9431/fallowborn/blob/main/docs/designs/papacy.md#bishoprics-and-investiture');

    await page.locator('#guide-search').fill('religious advancement');
    const learning = page.locator('[data-guide-entry="skill-lea"]');
    await expect(learning).toBeVisible();
    await learning.click();
    await expect(learning).toHaveAttribute('aria-expanded', 'true');
    const learningDetail = page.locator('#guide-entry-detail-skill-lea');
    await expect(learningDetail).toBeVisible();
    await expect(learningDetail).toContainText('national research');
    await expect(learningDetail).toContainText('education and tutoring');
    await expect(learningDetail).toContainText('Papal systems');
    await expect(learningDetail.locator('[data-guide-more-info]'))
      .toHaveAttribute('href',
        'https://github.com/dli9431/fallowborn/blob/main/docs/designs/characters.md#skills');
    await expect(page.locator('#guide-search')).toBeVisible();

    await page.locator('#guide-search').fill('Workshop');
    const technology = page.locator('[data-guide-entry="tech-horizontal_loom"]');
    await expect(technology).toBeVisible();
    await expect(technology).toContainText('Horizontal Loom');
    await expect(page.locator('#guide-category option[value="technology"]')).toHaveCount(1);

    await page.evaluate(function () {
      FB.state.player.tier = 3;
      FB.ui.showGuide();
    });
    await page.locator('#guide-search').fill('Workshop');
    const landedTechnology = page.locator(
      '[data-guide-entry="tech-horizontal_loom"]');
    await expect(landedTechnology).toBeVisible();
    await expect(landedTechnology).toContainText('Horizontal Loom');
    const landedGuideEntryCount = await page.locator('[data-guide-entry]').count();
    await expect(page.locator('[data-guide-more-info]'))
      .toHaveCount(landedGuideEntryCount);
    const landedGuideDocHrefs = await page.locator('[data-guide-more-info]')
      .evaluateAll(function (links) {
        return links.map(function (link) { return link.getAttribute('href'); });
      });
    expect(landedGuideDocHrefs.every(function (href) {
      return href.indexOf('.md#') >= 0;
    })).toBe(true);
    await expect(page.locator(
      '#guide-entry-detail-technology [data-guide-more-info]'))
      .toHaveAttribute('href',
        'https://github.com/dli9431/fallowborn/blob/main/docs/designs/tech.md#research-slots-reserve-and-completion');
    const technologyGuideDocErrors = await page.evaluate(function () {
      const root = 'https://github.com/dli9431/fallowborn/blob/main/' +
        'docs/research/medieval-technology-catalogue.md#';
      const sections = {
        agriculture:'agriculture-and-animal-power-26',
        crafts:'crafts-materials-and-industry-30',
        commerce:'commerce-transport-and-infrastructure-24',
        learning:'learning-medicine-and-natural-knowledge-25',
        governance:'governance-law-and-institutions-25',
        warfare:'warfare-and-fortification-32',
        seafaring:'seafaring-and-navigation-18'
      };
      const errors = [];
      document.querySelectorAll('[data-guide-entry^="tech-"]')
        .forEach(function (entry) {
          const id = entry.dataset.guideEntry.slice(5);
          const detail = document.getElementById(
            entry.getAttribute('aria-controls'));
          const href = detail.querySelector('[data-guide-more-info]')
            .getAttribute('href');
          const def = FBDATA.tech[id];
          if (!def || href !== root + sections[def.domain]) errors.push(id);
        });
      return errors;
    });
    expect(technologyGuideDocErrors).toEqual([]);
    await expect(page.locator(
      '#guide-entry-detail-tech-horizontal_loom [data-guide-more-info]'))
      .toHaveAttribute('href',
        'https://github.com/dli9431/fallowborn/blob/main/docs/research/medieval-technology-catalogue.md#crafts-materials-and-industry-30');
  });

test('succession and child identity explanations use the live family rules',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const spouse = FB.makeCharacter(s, {
        name:'Edwin', sex:'m', born:s.date.year - 24,
        culture:'anglo_saxon', religion:me.religion, dyn:'Otherhouse'
      });
      const child = FB.makeCharacter(s, {
        name:'Beatrice', sex:'f', born:s.date.year - 4,
        culture:me.culture, religion:me.religion, dyn:me.dyn,
        fatherId:spouse.id, motherId:me.id
      });
      const collateralSpouse = FB.makeCharacter(s, {
        name:'Martin', sex:'m', born:s.date.year - 5,
        culture:'frankish', religion:me.religion, dyn:'Martinhouse'
      });
      me.spouseId = spouse.id;
      spouse.spouseId = me.id;
      me.childrenIds.push(child.id);
      spouse.childrenIds.push(child.id);
      FB.touchFamily();

      const review = FB.heirReview(s);
      const line = FB.childIdentityPreview(s, me, spouse, true);
      const collateral = FB.childIdentityPreview(
        s, child, collateralSpouse, false);
      const childRow = review.filter(function (row) {
        return row.character.id === child.id;
      })[0];
      const spouseRow = review.filter(function (row) {
        return row.character.id === spouse.id;
      })[0];
      const daughterEligibility = FB.ui._shared.heirEligibilityText(s, childRow);
      child.sex = 'm';
      const sonEligibility = FB.ui._shared.heirEligibilityText(s, childRow);
      child.sex = 'f';
      return {
        child:{
          id:child.id, eligible:childRow.eligible, code:childRow.code
        },
        spouse:{
          id:spouse.id, eligible:spouseRow.eligible, code:spouseRow.code
        },
        collateralSpouseId:collateralSpouse.id,
        daughterEligibility:daughterEligibility,
        sonEligibility:sonEligibility,
        line:line,
        collateral:collateral
      };
    });

    expect(result.child.eligible).toBe(true);
    expect(result.child.code).toBe('child');
    expect(result.spouse.eligible).toBe(false);
    expect(result.spouse.code).toBe('spouse');
    expect(result.daughterEligibility).toBe(
      'Eligible: living daughter of the current head.');
    expect(result.sonEligibility).toBe(
      'Eligible: living son of the current head.');
    expect(result.line.dynastyParentId).toBe(
      await page.evaluate(function () { return FB.state.player.charId; }));
    expect(result.collateral.cultureParentId).toBe(result.child.id);
    expect(result.collateral.dynastyParentId).toBe(
      result.collateralSpouseId);

    await page.evaluate(function () {
      FB.ui.showHeirPick();
    });
    await expect(page.locator('[data-namedheir]').first())
      .toContainText('Eligible: living daughter');
    await expect(page.locator('.succession-review')).toContainText(
      'marriage joins the household');
    await expect(page.locator('#gm-body > .gm-footer > #hp-cancel'))
      .toHaveText('Close');
  });

test('successor pickers include removed cousins and the full family tree',
  async function ({ page }) {
    const setup = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.childrenIds = [];
      for (let i = 0; i < 7; i++) {
        const child = FB.makeCharacter(s, {
          name:'Child ' + (i + 1), sex:i % 2 ? 'f' : 'm',
          born:s.date.year - 20 - i,
          fatherId:me.sex === 'm' ? me.id : null,
          motherId:me.sex === 'f' ? me.id : null,
          culture:me.culture, religion:me.religion, dyn:me.dyn, traitsN:0
        });
        me.childrenIds.push(child.id);
      }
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

      const review = FB.heirReview(s);
      const cousinRow = review.filter(function (row) {
        return row.character.id === cousin.id;
      })[0];
      const parentRow = review.filter(function (row) {
        return row.character.id === parent.id;
      })[0];
      const grandparentRow = review.filter(function (row) {
        return row.character.id === grandparent.id;
      })[0];
      const removedCousinRow = review.filter(function (row) {
        return row.character.id === removedCousin.id;
      })[0];
      const heirs = FB.heirsOf(s);
      FB.ui.showHeirPick();
      return {
        cousinId:cousin.id,
        removedCousinId:removedCousin.id,
        cousinEligible:cousinRow && cousinRow.eligible,
        cousinCode:cousinRow && cousinRow.code,
        removedCousinEligible:removedCousinRow && removedCousinRow.eligible,
        removedCousinCode:removedCousinRow && removedCousinRow.code,
        parentEligible:parentRow && parentRow.eligible,
        grandparentEligible:grandparentRow && grandparentRow.eligible,
        heirCount:heirs.length,
        cousinIndex:heirs.map(function (c) { return c.id; }).indexOf(cousin.id),
        removedCousinIndex:heirs.map(function (c) {
          return c.id;
        }).indexOf(removedCousin.id)
      };
    });

    expect(setup.cousinEligible).toBe(true);
    expect(setup.cousinCode).toBe('cousins');
    expect(setup.removedCousinEligible).toBe(true);
    expect(setup.removedCousinCode).toBe('extended_family');
    expect(setup.parentEligible).toBe(true);
    expect(setup.grandparentEligible).toBe(true);
    expect(setup.cousinIndex).toBeGreaterThan(6);
    expect(setup.removedCousinIndex).toBeGreaterThan(setup.cousinIndex);
    await expect(page.locator(
      '[data-namedheir="' + setup.cousinId + '"]')).toBeVisible();
    await expect(page.locator(
      '[data-namedheir="' + setup.removedCousinId + '"]'))
      .toContainText('wider family tree');

    await page.evaluate(function () {
      FB.ui.closeModal();
      FB.game.die('Died testing the breadth of the family line.');
    });
    await expect(page.locator('[data-heir]')).toHaveCount(setup.heirCount);
    await expect(page.locator(
      '[data-heir="' + setup.cousinId + '"]')).toBeVisible();
    await expect(page.locator(
      '[data-heir="' + setup.removedCousinId + '"]')).toBeVisible();
  });

test('settlement growth reports every derived threshold and the bookmark baseline',
  async function ({ page }) {
    const rows = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      const original = s.dev[pid];
      const out = [];
      for (const development of [2, 3, 4, 5, 6, 7, 9]) {
        s.dev[pid] = development;
        out.push(FB.settlementDevelopment(s, pid));
      }
      s.dev[pid] = original;
      return out;
    });

    /* London's head settlement is authored as a town, so the dev-4 head-town
       threshold is already satisfied at the baseline and is never promised. */
    expect(rows.map(function (row) {
      return [row.development, row.next, row.change];
    })).toEqual([
      [2, 3, 'founding_capacity'],
      [3, 5, 'founding_capacity'],
      [4, 5, 'founding_capacity'],
      [5, 6, 'second_town'],
      [6, 7, 'head_city'],
      [7, 9, 'founding_capacity'],
      [9, null, null]
    ]);
    expect(rows[0].bookmark).toBeGreaterThan(0);

    await page.evaluate(function () {
      FB.ui.showSettlement(FB.state.player.provinceId, 0);
    });
    await expect(page.locator('.settlement-development-summary'))
      .toContainText('County development');
    const developmentDetails = page.locator('#settlement-development-details');
    await expect(developmentDetails).toBeHidden();
    await page.locator('.settlement-development-summary').hover();
    await expect(page.locator('#tooltip')).toContainText('chronicle began');
    await expect(page.locator('#tooltip')).toContainText('Next at');
    await expect(page.getByRole('button', {
      name:'Guide: settlements and development', exact:true
    })).toBeVisible();
  });
