'use strict';
const {test,expect} = require('../support/fixture');
const {openGame} = require('../support/game/navigation');
const {startDeterministicGame} = require('../support/game/start');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');

dependsOnRuntime(__filename,['data/events_peasant.js','data/political_institutions.js','data/mobile_confederations.js',
  'data/starts_mobile_leaders.js','data/bookmark_1204_terrain.js','data/bookmark_476_italy.js','data/starts.js',
  'js/events.js','js/governments.js','js/mobile_confederations.js','js/starts.js','js/climate.js','js/world.js']);
// The following leader's name in the code comes from the culture's name pools.
dependsOnRuntime(__filename,['data/cultures.js','js/model.js']);
dependsOnRuntime(__filename,['data/bookmark_1204.js']);
test.describe.configure({mode:'parallel'});

/* Reads the watermill opening in each calendar season, with and without its
   government condition, so a refusal is known to come from that condition. */
function millSeasons() {
  const s = FB.state, trigger = FB.eventById('mill_will_not_turn').trigger, season = s.date.season;
  const ungated = Object.assign({},trigger);
  delete ungated.notGovernment;
  const out = {gated:[],ungated:[]};
  [0,1,2,3].forEach(function (index) {
    s.date.season = index;
    out.gated.push(FB.checkTrigger(s,trigger,{}));
    out.ungated.push(FB.checkTrigger(s,ungated,{}));
  });
  s.date.season = season;
  out.territory = FB.eventViewerGovernment(s).strategies.territory;
  return out;
}

test('a settled household still meets the stopped mill and its reckoning', async function ({page},info) {
  await openGame(page,info);
  await startDeterministicGame(page);
  const seasons = await page.evaluate(millSeasons);
  expect(seasons.territory).toBe('fixed');
  expect(seasons.gated).toEqual([false,true,true,false]);
  expect(seasons.ungated).toEqual(seasons.gated);

  const result = await page.evaluate(function () {
    const s = FB.state, mill = FB.eventById('mill_will_not_turn'), reckoning = FB.eventById('mill_reckoning');
    s.date.season = 1;
    s.player.gold = 10;
    s.eventQueue = [];
    const random = FB.checkTrigger(s,reckoning.trigger,{});
    FB.resolveEventOption(s,mill,mill.options[1],FB.eventContextFor(s,mill,{}));
    const queued = s.eventQueue.filter(function (item) {return item.id === 'mill_reckoning';});
    const ctx = queued.length ? queued[0].ctx : {};
    return {random:random,gold:s.player.gold,carried:!!s.player.flags.mill_path_carry,queued:queued.length,
      options:reckoning.options.map(function (option) {
        return FB.eventOptionStatus(s,reckoning,option,ctx).visible;
      })};
  });
  expect(result).toEqual({random:false,gold:8,carried:true,queued:1,
    options:[false,false,true,true,false,false,false,false]});
});

test('a mobile following does not meet the stopped mill', async function ({page},info) {
  // The leader's name comes from the 1204 world's seeded stream, so the name
  // in this code is not pinned; the begun code names him.
  await startHistoricalGame(page,info,{bookmark:'1204',seededName:true,
    code:'MILL-1204-qipchaq_leader_1204-lower_syr_darya-m-Yabghu-standard-0-turkic.tengri'});
  expect(await page.evaluate(function () {
    return FB.state.seed.split('-')[5] === FB.state.chars[FB.state.player.charId].name;
  })).toBe(true);
  const result = await page.evaluate(millSeasons);
  expect(result.territory).toBe('coalition_court');
  expect(result.ungated).toContain(true);
  expect(result.gated).toEqual([false,false,false,false]);
});

test('a household answering to a landless host does not meet the stopped mill', async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'476',
    code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian'});
  const settled = await page.evaluate(millSeasons);
  expect(settled.territory).toBe('fixed');
  expect(settled.ungated).toContain(true);
  expect(settled.gated).toEqual(settled.ungated);

  await page.evaluate(function () {FB.state.player.liege = 'federates_476';});
  const hosted = await page.evaluate(millSeasons);
  expect(hosted.territory).toBe('non_territorial');
  expect(hosted.ungated).toEqual(settled.ungated);
  expect(hosted.gated).toEqual([false,false,false,false]);
});
