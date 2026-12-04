'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'js/events.js',
  'js/i18n.js',
  'js/rebellions.js',
  'js/wars.js',
  'js/world.js',
  'js/model.js',
  'js/governments.js'
]);
test.describe.configure({ mode: 'parallel' });

async function startCampaignFromSeed(page, info, seedCode, expectedName) {
  await openGame(page, info);
  await page.evaluate(function () {
    FB.startProgression.noteTier(1);
  });
  const fullStartButton = page.locator('#btn-choose-beginning');
  if (await fullStartButton.isVisible()) await fullStartButton.click();
  else await page.getByRole('button', { name: 'New Game', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose a Starting Date', exact: true })).toBeVisible();
  await page.locator('#btn-bm-seed').click();
  await expect(page.getByRole('heading', { name: 'Use a Seed or Start Code', exact: true })).toBeVisible();
  const seedInput = page.locator('#ng-seed');
  await seedInput.fill(seedCode);
  if (await seedInput.inputValue() !== seedCode) await seedInput.fill(seedCode);
  await expect(seedInput).toHaveValue(seedCode);
  await seedInput.press('Enter');

  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await expect(page.locator('#cg-name')).toHaveValue(expectedName);
  await page.getByRole('button', { name: 'Begin Your Story', exact: true }).click({ timeout: 30 * 1000 });

  await expect(page.locator('#game:not(.hidden)')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Story Begins', exact: true })).toBeVisible();
  const storyBegin = page.getByRole('button', { name: 'Begin', exact: true });
  await expect(storyBegin).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await expect.poll(function () {
    return page.evaluate(function (code) {
      return !!(FB.state && FB.state.seed === code && FB.state.player && FB.state.chars[FB.state.player.charId]);
    }, seedCode);
  }).toBe(true);
}

test('476 campaign renders matching era, government, faithFamily, cultureTradition forms and falls back to other', async function ({ page }, info) {
  await startCampaignFromSeed(page, info, 'TEXTCTX-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian', 'Marcus');
  const result = await page.evaluate(function () {
    const s = FB.state;
    const viewer = s.player.charId;
    const gov = FB.eventViewerGovernment(s);
    const govId = gov ? gov.id : null;
    const eraId = FB.campaignEra(s);
    const faithFamily = FB.faithGroup(s.chars[viewer].religion, s);
    const cultureTradition = FB.cultureGroup(s.chars[viewer].culture, s);

    function renderTitle(id, param, cases, ctx) {
      const ev = {
        id: id,
        title: { forms: { select: 'value', param: param, cases: cases } },
        text: 'A messenger arrives at court.',
        trigger: { never: true },
        options: [{ label: 'Acknowledge', effects: {} }]
      };
      return FB.eventText(s, viewer, ev, 'title', ctx);
    }

    const govCases = { other: 'Default Gov' };
    if (govId) govCases[govId] = 'Matched Gov:' + govId;

    return {
      eraId: eraId,
      govId: govId,
      faithFamily: faithFamily,
      cultureTradition: cultureTradition,
      eraMatched: renderTitle('e2e_ctx_era_476', 'era', {
        late_antique: 'Late Antique Court',
        high_medieval: 'High Medieval Court',
        other: 'Default Era'
      }),
      eraFallback: renderTitle('e2e_ctx_era_476_fb', 'era', {
        high_medieval: 'High Medieval Court',
        other: 'Default Era'
      }),
      govMatched: renderTitle('e2e_ctx_gov_476', 'government', govCases),
      govFallback: renderTitle('e2e_ctx_gov_476_fb', 'government', {
        e2e_unmatched_gov: 'Unmatched Gov',
        other: 'Default Gov'
      }),
      faithMatched: renderTitle('e2e_ctx_faith_476', 'faithFamily', {
        christian: 'Christian Rite',
        islam: 'Islamic Rite',
        other: 'Default Faith'
      }),
      faithFallback: renderTitle('e2e_ctx_faith_476_fb', 'faithFamily', {
        islam: 'Islamic Rite',
        other: 'Default Faith'
      }),
      cultureMatched: renderTitle('e2e_ctx_culture_476', 'cultureTradition', {
        west_european: 'West European Custom',
        middle_eastern: 'Middle Eastern Custom',
        other: 'Default Culture'
      }),
      cultureFallback: renderTitle('e2e_ctx_culture_476_fb', 'cultureTradition', {
        middle_eastern: 'Middle Eastern Custom',
        other: 'Default Culture'
      })
    };
  });

  expect(result.eraId).toBe('late_antique');
  expect(result.govId).toBeTruthy();
  expect(result.faithFamily).toBe('christian');
  expect(result.cultureTradition).toBe('west_european');

  expect(result.eraMatched).toBe('Late Antique Court');
  expect(result.eraFallback).toBe('Default Era');
  expect(result.govMatched).toBe('Matched Gov:' + result.govId);
  expect(result.govFallback).toBe('Default Gov');
  expect(result.faithMatched).toBe('Christian Rite');
  expect(result.faithFallback).toBe('Default Faith');
  expect(result.cultureMatched).toBe('West European Custom');
  expect(result.cultureFallback).toBe('Default Culture');
});

test('1066 campaign renders matching era, government, faithFamily, cultureTradition forms and falls back to other', async function ({ page }, info) {
  await startCampaignFromSeed(page, info, 'TEXTCTX-1066-farmer-london-f-Ada', 'Ada');
  const result = await page.evaluate(function () {
    const s = FB.state;
    const viewer = s.player.charId;
    const gov = FB.eventViewerGovernment(s);
    const govId = gov ? gov.id : null;
    const eraId = FB.campaignEra(s);
    const faithFamily = FB.faithGroup(s.chars[viewer].religion, s);
    const cultureTradition = FB.cultureGroup(s.chars[viewer].culture, s);

    function makeEv(id, param, cases) {
      return {
        id: id,
        title: { forms: { select: 'value', param: param, cases: cases } },
        text: 'A messenger arrives at court.',
        trigger: { never: true },
        options: [{ label: 'Acknowledge', effects: {} }]
      };
    }

    const eraEv = makeEv('e2e_ctx_era_1066', 'era', {
      late_antique: 'Late Antique Court',
      high_medieval: 'High Medieval Court',
      other: 'Default Era'
    });
    const govEv = makeEv('e2e_ctx_gov_1066', 'government', {
      territorial: 'Territorial Court',
      imperial_bureaucratic: 'Imperial Court',
      other: 'Default Gov'
    });
    const faithEv = makeEv('e2e_ctx_faith_1066', 'faithFamily', {
      christian: 'Christian Rite',
      islam: 'Islamic Rite',
      other: 'Default Faith'
    });
    const cultureEv = makeEv('e2e_ctx_culture_1066', 'cultureTradition', {
      west_european: 'West European Custom',
      middle_eastern: 'Middle Eastern Custom',
      other: 'Default Culture'
    });

    const msg = FB.eventMessage(s, viewer, eraEv, 'title', {});
    const msgRendered = FB.renderMessage(msg, { state: s, viewer: viewer });

    return {
      eraId: eraId,
      govId: govId,
      faithFamily: faithFamily,
      cultureTradition: cultureTradition,
      eraMatched: FB.eventText(s, viewer, eraEv, 'title', {}),
      eraFallback: FB.eventText(s, viewer, makeEv('e2e_ctx_era_1066_fb', 'era', {
        late_antique: 'Late Antique Court',
        other: 'Default Era'
      }), 'title', {}),
      govMatched: FB.eventText(s, viewer, govEv, 'title', {}),
      govFallback: FB.eventText(s, viewer, makeEv('e2e_ctx_gov_1066_fb', 'government', {
        e2e_unmatched_gov: 'Unmatched Gov',
        other: 'Default Gov'
      }), 'title', {}),
      faithMatched: FB.eventText(s, viewer, faithEv, 'title', {}),
      faithFallback: FB.eventText(s, viewer, makeEv('e2e_ctx_faith_1066_fb', 'faithFamily', {
        islam: 'Islamic Rite',
        other: 'Default Faith'
      }), 'title', {}),
      cultureMatched: FB.eventText(s, viewer, cultureEv, 'title', {}),
      cultureFallback: FB.eventText(s, viewer, makeEv('e2e_ctx_culture_1066_fb', 'cultureTradition', {
        middle_eastern: 'Middle Eastern Custom',
        other: 'Default Culture'
      }), 'title', {}),
      msgRendered: msgRendered,
      ctxPreserved: {
        era: FB.eventText(s, viewer, eraEv, 'title', { era: 'late_antique' }),
        government: FB.eventText(s, viewer, govEv, 'title', { government: 'imperial_bureaucratic' }),
        faithFamily: FB.eventText(s, viewer, faithEv, 'title', { faithFamily: 'islam' }),
        cultureTradition: FB.eventText(s, viewer, cultureEv, 'title', { cultureTradition: 'middle_eastern' })
      }
    };
  });

  expect(result.eraId).toBe('high_medieval');
  expect(result.govId).toBe('territorial');
  expect(result.faithFamily).toBe('christian');
  expect(result.cultureTradition).toBe('west_european');

  expect(result.eraMatched).toBe('High Medieval Court');
  expect(result.eraFallback).toBe('Default Era');
  expect(result.govMatched).toBe('Territorial Court');
  expect(result.govFallback).toBe('Default Gov');
  expect(result.faithMatched).toBe('Christian Rite');
  expect(result.faithFallback).toBe('Default Faith');
  expect(result.cultureMatched).toBe('West European Custom');
  expect(result.cultureFallback).toBe('Default Culture');
  expect(result.msgRendered).toBe('High Medieval Court');

  expect(result.ctxPreserved).toEqual({
    era: 'Late Antique Court',
    government: 'Imperial Court',
    faithFamily: 'Islamic Rite',
    cultureTradition: 'Middle Eastern Custom'
  });
});

test('FB.textParams wrappers in rebellions.js and wars.js pass through context params', async function ({ page }, info) {
  await startCampaignFromSeed(page, info, 'TEXTCTX-1066-farmer-london-f-Ada', 'Ada');
  const result = await page.evaluate(function () {
    const s = FB.state;
    const viewer = s.player.charId;
    const source = {
      forms: {
        select: 'value',
        param: 'era',
        cases: {
          high_medieval: 'Deadline {peaceDeadline} in {era} ({government}, {faithFamily}, {cultureTradition})',
          other: 'Other'
        }
      }
    };
    const warCtx = { demandDeadline: s.turn + 10 };
    const warParams = FB.textParams(s, viewer, source, warCtx, false);

    const revoltSource = {
      forms: {
        select: 'value',
        param: 'cultureTradition',
        cases: {
          west_european: 'Revolt in {cultureTradition}',
          other: 'Other'
        }
      }
    };
    const revoltParams = FB.textParams(s, viewer, revoltSource, { uprisingId: 'missing_uprising' }, false);

    return {
      warParams: warParams,
      revoltParams: revoltParams
    };
  });

  expect(result.warParams.era).toBe('high_medieval');
  expect(result.warParams.government).toBe('territorial');
  expect(result.warParams.faithFamily).toBe('christian');
  expect(result.warParams.cultureTradition).toBe('west_european');
  expect(typeof result.warParams.peaceDeadline).toBe('string');
  expect(result.warParams.peaceDeadline.length).toBeGreaterThan(0);

  expect(result.revoltParams.cultureTradition).toBe('west_european');
});
