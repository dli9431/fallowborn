'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/events_common.js', 'data/events_intrigue.js', 'data/events_paths.js',
  'data/traits.js','data/intrigue.js', 'js/events.js',
  'js/justice.js', 'js/intrigue.js', 'js/model.js', 'js/save.js', 'js/main.js', 'js/i18n.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test('battle remembrance preserves friend station checks', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player;
    p.profession = 'soldier'; p.flags.seen_battle = 1;
    const friend = FB.makeCharacter(s, { name:'Campaign Friend',
      born:s.date.year - 30, station:1, traitsN:0 });
    s.roles.friend = friend.id;
    const ev = FB.eventById('wardeath_friend');
    const ctx = FB.eventContextFor(s, ev, {});
    const eligible = FB.checkTrigger(s, ev.trigger, ctx);
    friend.station = 2;
    const before = JSON.stringify({ player:p, friend:friend, rng:FB.getRngState() });
    const blocked = !FB.checkTrigger(s, ev.trigger, ctx);
    const rejected = FB.resolveEventOption(s, ev, ev.options[1], ctx, { automated:true }) === false;
    return { eligible:eligible, blocked:blocked, rejected:rejected,
      unchanged:before === JSON.stringify({ player:p, friend:friend, rng:FB.getRngState() }) };
  });
  expect(result).toEqual({ eligible:true, blocked:true, rejected:true, unchanged:true });
});

test('the camp dice option pays its stake and an unmodded save has no content profile',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await expect(page.locator('#btn-mods')).toBeVisible();
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const event = FB.eventById('first_muster');
      const before = s.player.gold;
      const originalChance = FB.chance;
      let receipt;
      try {
        FB.chance = function () { return true; };
        receipt = FB.resolveEventOption(s, event, event.options[1], {}, { automated:true });
      } finally { FB.chance = originalChance; }
      return {
        resolved:!!receipt, gold:s.player.gold - before, label:event.options[1].label,
        plotAvailable:!!FBDATA.plots.assassination,
        spousePlotAvailable:!!FBDATA.plots.widow_veil,
        traitName:FBDATA.traits.drunkard.name,
        savedProfile:JSON.parse(FB.save.serialize()).mods
      };
    });
    expect(result).toEqual({ resolved:true, gold:3, label:'Dice with the veterans instead.',
      plotAvailable:true, spousePlotAvailable:true, traitName:'Drunkard', savedProfile:'' });
  });

test('hearing text keeps sentence kinds and live custody terms', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, event = FB.eventById('justice_hearing');
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    function text(kind, mode) {
      return FB.eventText(s, s.player.charId, event, 'text', {
        studentId:s.player.charId, sentenceKind:kind, sentenceName:'Imprisonment',
        sentenceCustodyMode:mode || 'initial', sentenceTermDays:540, sentenceRemainingDays:120
      });
    }
    const death = text('death'), corporal = text('corporal');
    const initial = text('custody'), extension = text('custody', 'extension');
    const intrigue = FB.eventById('intrigue_hearing');
    return { selector:event.text.forms.param, death:death, corporal:corporal,
      initial:initial, extension:extension, options:event.options.length,
      intrigue:['execution','blinding_deposition','qisas'].map(function (sentence) {
        return FB.eventText(s, s.player.charId, intrigue, 'text', { sentence:sentence });
      }),
      pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  });
  expect(result).toMatchObject({ selector:'sentenceKind', options:5, pure:true });
  expect(result.initial).toContain('a 540-day prison term');
  expect(result.extension).toContain('add 540 days to your prison term');
  expect(result.initial).toContain('Release is due in 120 days.');
  expect(result.extension).toContain('Release is due in 120 days.');
  expect(result.death).toContain(': death.');
  expect(result.corporal).toContain('permanent injury and deposition');
  expect(result.intrigue[0]).toContain('execution');
  expect(result.intrigue[1]).toContain('blinding and deposition');
  expect(result.intrigue[2]).toContain('qisas');
});
