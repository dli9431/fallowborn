'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/events_common.js', 'data/eras.js', 'js/events.js', 'js/i18n.js',
  'js/model.js', 'js/station.js', 'js/util.js', 'js/world.js', 'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');

// Stages a ten-year-old of gentle standing, then reads both childhood events.
function readChildhood() {
  const s = FB.state, p = s.player, me = s.chars[p.charId];
  p.tier = 2;
  me.born = s.date.year - 10;
  const out = {};
  ['child_page', 'child_lineage_arms'].forEach(function (id) {
    const ev = FB.eventById(id), ctx = FB.eventContextFor(s, ev, {});
    const text = function (path) { return FB.eventText(s, p.charId, ev, path, ctx); };
    const eligible = FB.checkTrigger(s, ev.trigger, ctx);
    me.born = s.date.year - 16;
    const grown = FB.checkTrigger(s, ev.trigger, ctx);
    me.born = s.date.year - 10;
    p.tier = 1;
    const humble = FB.checkTrigger(s, ev.trigger, ctx);
    p.tier = 2;
    out[id] = { open:FB.eventPeriodEnabled(s, ev), eligible:eligible, grown:grown,
      humble:humble, title:text('title'), text:text('text') };
  });
  const page = FB.eventById('child_page');
  out.caught = FB.eventText(s, p.charId, page, 'options.1.failure.text',
    FB.eventContextFor(s, page, {}));
  return out;
}

const shared = { open:true, eligible:true, grown:false, humble:false };

test('476 childhood attends a patron and learns the family names', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, {
    bookmark:'476', code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian'
  });
  const result = await page.evaluate(readChildhood);
  expect(result).toEqual({
    child_page:Object.assign({}, shared, {
      title:'In a Patron’s House',
      text:'A child of your standing attends in a patron’s household before heading one: pouring, running errands, and above all listening.'
    }),
    child_lineage_arms:Object.assign({}, shared, {
      title:'The Names of Your House',
      text:'An elder recites the names of your forebears and sets the family signet in your palm, then asks what duty such a lineage lays upon you.'
    }),
    caught:'Caught lingering behind a door curtain. The steward’s cuff rings your ear.'
  });

  const resolved = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId];
    function resolve(id, index) {
      const ev = FB.eventById(id);
      return !!FB.resolveEventOption(s, ev, ev.options[index], FB.eventContextFor(s, ev, {}));
    }
    const prestige = p.prestige;
    const lineage = resolve('child_lineage_arms', 0);
    const gained = p.prestige - prestige;
    me.health = 8;
    const chance = FB.chance;
    let listened;
    try {
      FB.chance = function () { return false; };
      listened = resolve('child_page', 1);
    } finally { FB.chance = chance; }
    return { lineage:lineage, gained:gained, listened:listened, health:me.health };
  });
  expect(resolved).toEqual({ lineage:true, gained:4, listened:true, health:7 });
});

test('867 childhood keeps the hall, the page and the painted arms', async function ({ page }, testInfo) {
  await startParityGame(page, testInfo, {
    bookmark:'867', code:'PERIOD-867-farmer-london-m-Period'
  });
  const result = await page.evaluate(readChildhood);
  expect(result).toEqual({
    child_page:Object.assign({}, shared, {
      title:'A Page in the Hall',
      text:'A child of your standing serves at the high table before ruling from behind it: pouring, carrying, and above all listening.'
    }),
    child_lineage_arms:Object.assign({}, shared, {
      title:'Names Upon the Wall',
      text:'Painted arms and remembered names line the hall. An elder points from one ancestor to the next, then asks what duty such a lineage lays upon you.'
    }),
    caught:'Caught lingering behind the arras. The steward’s cuff rings your ear.'
  });
});
