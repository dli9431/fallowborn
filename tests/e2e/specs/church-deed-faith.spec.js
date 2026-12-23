'use strict';
const { test, expect } = require('../support/fixture');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { startHistoricalGame } = require('../support/game/historical-start');
const { waitForUiRefresh } = require('../support/game/ui');
dependsOnRuntime(__filename, [
  'index.html', 'data/actions.js', 'data/cultures.js', 'data/eras.js', 'data/systems.js',
  'data/political_institutions.js', 'data/bookmark_476.js', 'data/bookmark_476_italy.js',
  'data/bookmark_476_dalmatia_east.js', 'data/bookmark_476_gaul_iberia.js',
  'data/bookmark_476_africa.js', 'data/bookmark_476_outer.js', 'data/bookmark_476_wider.js',
  'data/bookmark_476_wider_identities.js',
  'js/institutions.js', 'js/actions.js', 'js/model.js', 'js/systems.js',
  'js/ui_modals.js', 'js/ui_panels.js', 'js/ui_misc.js', 'css/style.css'
]);

for (const phone of [false, true]) {
  test('Bishoprics follows personal faith in both Deeds layouts on a ' + (phone ? 'phone' : 'desktop'),
    async function ({ page }, testInfo) {
      if (phone) await page.setViewportSize({ width:390, height:844 });
      await startHistoricalGame(page, testInfo, { bookmark:'476',
        code:'CHURCHFAITH-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian' });
      for (const actionType of [false, true]) {
        for (const faith of ['homoian', 'nicene', 'miaphysite', 'zoroastrian', 'germanic_pagan']) {
          // Miaphysite sees exist in this campaign, but none in the realm that holds Ravenna.
          const eligible = ['homoian', 'nicene'].includes(faith);
          const result = await page.evaluate(function (input) {
            const s = FB.state;
            s.chars[s.player.charId].religion = input.faith;
            FB.game.uiPrefs.groupDeedsByActionType = input.actionType;
            const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
            const all = FB.localInstitutionList(s, 'church');
            const personal = FB.playerChurchInstitutions(s);
            const status = FB.instantStatus(s, 'church_dealings');
            const defs = FB.localInstitutionDefinitions(s);
            const expected = Object.keys(defs).filter(function (id) {
              const def = defs[id];
              return s.localInstitutions[id] && def.religion === input.faith &&
                (def.officeId || def.kind === 'congregation') &&
                (!def.provinceId || s.owner[def.provinceId] === s.owner.ravenna);
            }).sort();
            // Lists are detached reads even when the caller edits the returned rows.
            if (personal.length) personal[0].record.demands.length = 0;
            const pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
            FB.ui.refresh();
            FB.ui.revealDeedAction('church_dealings');
            return { shown:status.shown, pure:pure, expected:expected,
              ownCongregation:all.some(function (item) {
                return item.def.kind === 'congregation' && item.def.religion === input.faith;
              }),
              ownOffice:all.some(function (item) {
                return !!item.def.officeId && item.def.religion === input.faith;
              }),
              foreignRetained:all.some(function (item) { return item.def.religion !== input.faith; }) };
          }, { faith:faith, actionType:actionType });
          expect(result.shown, faith).toBe(eligible);
          expect(result.pure, faith).toBe(true);
          expect(result.foreignRetained, faith).toBe(true);
          await waitForUiRefresh(page);
          const deed = page.locator('#tab-actions [data-action-id="church_dealings"]');
          if (!eligible) {
            if (faith === 'zoroastrian') expect(result.ownCongregation).toBe(true);
            if (faith === 'miaphysite') expect(result.ownOffice).toBe(true);
            await expect(deed).toHaveCount(0);
            await page.evaluate(function () {
              FB.runInstant(FB.state, 'church_dealings');
              FB.ui.showLocalInstitutions('church');
            });
            await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
            continue;
          }
          await expect(deed).toBeVisible();
          await deed.click();
          const cards = page.locator('#gm-body [data-local-institution]');
          expect(await cards.evaluateAll(function (nodes) {
            return nodes.map(function (node) { return node.dataset.localInstitution; }).sort();
          }), faith).toEqual(result.expected);
          if (faith === 'homoian') {
            await expect(page.locator('[data-local-institution="ravenna_homoian_see"]')).toHaveCount(1);
            await expect(page.locator('[data-local-institution="ravenna_see"]')).toHaveCount(0);
          }
          if (faith === 'nicene') {
            await expect(page.locator('[data-local-institution="carthage_see"]')).toHaveCount(0);
            await expect(page.locator('[data-local-institution="ravenna_homoian_see"]')).toHaveCount(0);
            const review = page.locator('[data-local-institution="capua_see"] [data-local-action="mediate"]');
            // Each seat is one row; all of them open make the list scroll.
            await cards.evaluateAll(function (nodes) {
              nodes.forEach(function (node) {
                const row = node.querySelector('[data-fold]');
                if (row.getAttribute('aria-expanded') === 'false') row.click();
              });
            });
            await review.scrollIntoViewIfNeeded();
            await review.focus();
            const scroll = await page.locator('#gm-body').evaluate(function (node) { return node.scrollTop; });
            expect(scroll).toBeGreaterThan(0);
            await review.press('Enter');
            await page.locator('[data-modal-nav="back"]').click();
            await expect(review).toBeFocused();
            expect(Math.abs(await page.locator('#gm-body').evaluate(function (node) { return node.scrollTop; }) - scroll)).toBeLessThan(3);
            expect(await cards.evaluateAll(function (nodes) {
              return nodes.map(function (node) { return node.dataset.localInstitution; }).sort();
            })).toEqual(result.expected);
          }
          await page.locator('[data-modal-nav="close"]').click();
        }
      }
    });
}

test('Councils and Bishoprics list the seats of the realm the household lives in', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'476',
    code:'CHURCHFAITH-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian' });
  function cards() {
    return page.locator('#gm-body [data-local-institution]').evaluateAll(function (nodes) {
      return nodes.map(function (node) { return node.dataset.localInstitution; }).sort();
    });
  }
  async function open(kind, home, faith) {
    await page.evaluate(function (input) {
      const s = FB.state;
      s.player.provinceId = input.home;
      s.chars[s.player.charId].religion = input.faith;
      FB.ui.showLocalInstitutions(input.kind);
    }, { kind:kind, home:home, faith:faith });
    return cards();
  }
  const councils = await open('city', 'ravenna', 'nicene');
  expect(councils).toEqual(expect.arrayContaining(['ravenna_council', 'rome_senate']));
  expect(await page.evaluate(function (ids) {
    const s = FB.state, defs = FB.localInstitutionDefinitions(s);
    const complete = FB.localInstitutionList(s, 'city').map(function (item) { return item.id; });
    return { local:ids.every(function (id) { return s.owner[defs[id].provinceId] === s.owner.ravenna; }),
      foreignExist:complete.length > ids.length };
  }, councils)).toEqual({ local:true, foreignExist:true });
  // The refusal most seats give is said once; only the home council can be petitioned and starts open.
  await expect(page.locator('[data-local-refusal]')).toHaveCount(1);
  await expect(page.locator('[data-local-demands]')).toContainText('Protection');
  const home = page.locator('[data-local-institution="ravenna_council"]');
  await expect(home.locator('[data-local-action="petition"]')).toBeVisible();
  const rome = page.locator('[data-local-institution="rome_senate"]');
  await expect(rome.locator('.fold-row-body')).toBeHidden();
  await expect(rome.locator('[data-local-action="petition"]')).toHaveCount(0);

  // Moving home moves the list with it; a vacant see still has its card.
  expect(await open('church', 'tunis', 'nicene')).not.toContain('rome_see');
  const vacant = page.locator('[data-local-institution="carthage_see"]');
  await expect(vacant).toContainText('Vacant');
  await expect(vacant.locator('[data-local-action="mediate"]')).toBeDisabled();
  const eastern = await open('church', 'antioch', 'miaphysite');
  expect(eastern).toContain('antioch_see');
  expect(eastern).not.toContain('rome_see');

  // An unfinished petition keeps a seat in reach until it lapses or is settled.
  expect(await page.evaluate(function () {
    const s = FB.state, key = 'character:' + s.player.charId;
    s.player.provinceId = 'ravenna';
    function ids() { return FB.playerCityInstitutions(s).map(function (item) { return item.id; }); }
    const near = ids();
    const far = FB.localInstitutionList(s, 'city').filter(function (item) {
      return near.indexOf(item.id) < 0;
    })[0].id;
    const petitions = s.localInstitutions[far].petitions;
    petitions[key] = { stage:'petition', expiresTurn:s.turn + 10 };
    const open = ids().indexOf(far) >= 0;
    petitions[key].expiresTurn = s.turn;
    const lapsed = ids().indexOf(far) < 0;
    petitions[key] = { stage:'ratified', expiresTurn:s.turn + 10 };
    const settled = ids().indexOf(far) < 0;
    return { open:open, lapsed:lapsed, settled:settled };
  })).toEqual({ open:true, lapsed:true, settled:true });
});
