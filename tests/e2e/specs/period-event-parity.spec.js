'use strict';
const {test,expect} = require('../support/fixture');
const {startParityGame} = require('../support/game/parity');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const fs = require('node:fs');
const path = require('node:path');
const fixtureDir = path.join(__dirname, '../fixtures/event-packs');
const readerEventIds = new Set();
for (const name of fs.readdirSync(fixtureDir).filter(name => name.endsWith('.json'))) {
  const fixture = JSON.parse(fs.readFileSync(path.join(fixtureDir, name), 'utf8'));
  for (const row of fixture.rows) readerEventIds.add(row.eventId);
}
// State-gated events of the church ruler, early kings and conversion packs
// that no reader fixture records yet.
for (const id of ['church_rulers_altar_refuge','church_rulers_canons_vote','church_rulers_chapter_split',
  'church_rulers_charter_meeting','church_rulers_church_grain','church_rulers_fugitive_altar',
  'church_rulers_hard_winter','church_rulers_new_tenant','church_rulers_peace_oath','church_rulers_pilgrims_pass',
  'church_rulers_protector_men','church_rulers_protector_stays','church_rulers_relics','church_rulers_town_charter',
  'early_kings_daughters_part','early_kings_dead_share','early_kings_dukes_bargain','early_kings_food_rent',
  'early_kings_heirs_quarrel','early_kings_heirs_warriors','early_kings_hostess','early_kings_hungry_host',
  'early_kings_old_dish','early_kings_treasury_keys',
  'rise_conversion_church_dues','rise_conversion_court_post','rise_conversion_head_tax','rise_conversion_lord_asked',
  'rise_conversion_lord_tenants','rise_conversion_muslim_dues','rise_conversion_new_judge','rise_conversion_old_list',
  'rise_conversion_old_sanctuary','rise_conversion_patron','rise_conversion_prayer_ground','rise_conversion_priest_plot',
  'rise_conversion_split_house','rise_conversion_white_shirt']) readerEventIds.add(id);
dependsOnRuntime(__filename,['js/events.js','js/schema.js','js/governments.js','js/authority.js',
  'js/federates.js','js/mobile_confederations.js','js/religious_institutions.js','js/industry_laws.js',
  'js/episcopal_claims.js','js/religious_cases.js','js/story_track.js','js/systems.js',
  'data/events_common.js','data/systems.js','data/technology.js',
  'data/events_church_rulers.js','data/events_early_kings.js','data/events_rise_conversion.js']);

for (const bookmark of ['867','1066']) test(bookmark + ' fixed-seed event selection matches the pre-observation catalogue without reader work',async function ({page},info) {
  await startParityGame(page,info,{bookmark:bookmark,code:'PERIOD-'+bookmark+'-farmer-london-m-Period'});
  const result = await page.evaluate(function () {
    const s=FB.state,all=FBDATA.events,baseline=JSON.stringify(s),uid=FB.getUidCounter();
    const additions=all.filter(function (e) {return !!(e.trigger && e.trigger.state);});
    // Life under a converting court belongs to these eras too, so its state
    // events are period-enabled; every other state-gated addition is not.
    const converting=function (e) {return e.id.indexOf('rise_conversion_')===0;};
    const excluded=additions.every(function (e) {return converting(e)?FB.eventPeriodEnabled(s,e):!FB.eventPeriodEnabled(s,e);});
    let reads=0;const native=FB.eventStateReaders.test;
    FB.eventStateReaders.test=function () {reads++;return native.apply(this,arguments);};
    function sequence(events) {
      const state=JSON.parse(baseline);FBDATA.events=events;FB.invalidateEventIndex();
      FB.setRngState(8671066);FB.setUidCounter(uid);
      const rows=[];
      // Repeated selection passes only: no daily simulation or effect replay.
      for (let i=0;i<24;i++) {
        state.eventQueue=[];state.slotDays=[state.date.day];
        rows.push({events:FB.pickDailyEvents(state),rng:FB.getRngState(),uid:FB.getUidCounter()});
      }
      return rows;
    }
    // The converting-court events read their court in both catalogues, so
    // only the out-of-period additions are left out of the control.
    const control=sequence(all.filter(function (e) {return additions.indexOf(e)<0||converting(e);}));
    const controlReads=reads;reads=0;
    const current=sequence(all);
    FB.eventStateReaders.test=native;FBDATA.events=all;FB.invalidateEventIndex();
    return {control:control,current:current,excluded:excluded,additions:additions.map(function (e) {return e.id;}),
      reads:reads-controlReads,converting:additions.filter(converting).length};
  });
  expect(result.additions.sort()).toEqual([...readerEventIds].sort());
  expect(result.excluded).toBe(true);
  expect(result.converting).toBe(14);
  expect(result.reads).toBe(0);
  expect(result.current).toEqual(result.control);
});
