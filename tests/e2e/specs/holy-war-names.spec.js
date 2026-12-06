'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/holywar.js', 'js/model.js', 'js/messages.js',
  'js/i18n.js', 'data/cultures.js', 'data/events_war.js', 'js/ui_modals.js', 'js/ui_panels.js',
  'js/lexicon.js', 'data/lexicons.js']);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test('campaign names follow the calling faith in UI, saved messages, and events', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const rows = await page.evaluate(function () {
    const s = FB.state;
    return ['catholic', 'orthodox', 'sunni', 'shia', 'norse_pagan', 'slavic_pagan', 'unknown-faith'].map(function (id) {
      const type = FB.holyWarCampaignType(s, id);
      const ctx = { campaignType:type, caller:'Test caller', leader:'Test leader', kingdom:'Test kingdom' };
      const message = FB.msg('news.test.holywar_name', '{campaign}', {
        campaign:FB.holyWarNameParam(s, id)
      });
      return { name:FB.holyWarName(s, id),
        saved:FB.renderMessage(JSON.parse(JSON.stringify(message)), { state:s }),
        call:FB.eventText(s, s.player.charId, FB.eventById('ghw_called'), 'title', ctx),
        muster:FB.eventText(s, s.player.charId, FB.eventById('ghw_muster_complete'), 'title', ctx),
        text:FB.eventText(s, s.player.charId, FB.eventById('ghw_called'), 'text', ctx) };
    });
  });
  const names = ['Crusade', 'Crusade', 'Jihad', 'Jihad', 'Sacred War', 'Sacred War', 'Holy War'];
  rows.forEach(function (row, index) {
    expect(row.name).toBe(names[index]);
    expect(row.saved).toBe(names[index]);
    expect(row.call).toContain(names[index]);
    expect(row.muster).toContain(names[index]);
    expect(row.text).not.toContain('{kingdom}');
  });
  expect(rows[1].text).not.toContain('Latin realms');
  expect(rows[4].text).toContain('Sacred War');
});

test('great holy war field and call events resolve lexicon terms with 867 parity and era adaptation',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const oldReligion = me.religion;
      const pilgrims = FB.eventById('ghw_pilgrims_under_arms');
      const swords = FB.eventById('ghw_swords_seeking_banner');
      const called = FB.eventById('ghw_called');
      const late = JSON.parse(JSON.stringify(s));
      late.start = Object.assign({}, s.start, {
        id:'period_476_probe', era:'late_antique', year:476
      });
      const out = {};
      try {
        me.religion = 'catholic';
        out.pilgrimsTitle = FB.eventText(s, s.player.charId, pilgrims, 'title', {});
        out.pilgrimsText = FB.eventText(s, s.player.charId, pilgrims, 'text', {});
        out.pilgrimsDesc = FB.eventText(s, s.player.charId, pilgrims, 'options.0.desc', {});
        out.pilgrimsLog = FB.eventText(s, s.player.charId, pilgrims, 'options.0.effects.log', {});
        out.swordsCatholicLabel = FB.eventText(s, s.player.charId, swords, 'options.1.label', {});
        out.swordsCatholicLog = FB.eventText(s, s.player.charId, swords, 'options.1.effects.log', {});
        out.calledDesc = FB.eventText(s, s.player.charId, called, 'options.0.desc', {});

        me.religion = 'sunni';
        out.swordsMuslimLabel = FB.eventText(s, s.player.charId, swords, 'options.1.label', {});
        out.swordsMuslimLog = FB.eventText(s, s.player.charId, swords, 'options.1.effects.log', {});

        me.religion = 'norse_pagan';
        out.swordsPaganLabel = FB.eventText(s, s.player.charId, swords, 'options.1.label', {});
        out.swordsPaganLog = FB.eventText(s, s.player.charId, swords, 'options.1.effects.log', {});

        late.chars[late.player.charId].religion = 'catholic';
        out.latePilgrimsDesc = FB.eventText(late, late.player.charId, pilgrims, 'options.0.desc', {});
        out.lateSwordsLabel = FB.eventText(late, late.player.charId, swords, 'options.1.label', {});
      } finally {
        me.religion = oldReligion;
      }
      return out;
    });

    Object.keys(result).forEach(function (key) {
      expect(result[key], key).not.toMatch(/\{[Tt]erm:/);
    });
    expect(result.pilgrimsTitle).toBe('Pilgrims Under Arms');
    expect(result.pilgrimsText).toMatch(/^Pilgrims, penitents, and younger sons/);
    expect(result.pilgrimsDesc).toContain('120 volunteers join as levy');
    expect(result.pilgrimsLog).toBe('Accepted armed pilgrims into the holy war host.');
    expect(result.swordsCatholicLabel).toContain('Take the landless knights into service.');
    expect(result.swordsCatholicLog).toBe('Took landless knights into service for the holy war.');
    expect(result.swordsMuslimLabel).toContain('Take the landless horsemen into service.');
    expect(result.swordsMuslimLog).toBe('Took landless horsemen into service for the holy war.');
    expect(result.swordsPaganLabel).toContain('Take the landless champions into service.');
    expect(result.swordsPaganLog).toBe('Took landless champions into service for the holy war.');
    expect(result.calledDesc).toContain('Eligible freeholders and rulers');
    expect(result.latePilgrimsDesc).toContain('120 volunteers join as muster');
    expect(result.lateSwordsLabel).toContain('Take the landless mounted retainers into service.');
  });
