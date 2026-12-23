'use strict';
/* A deed is offered to the people it can serve. A ruler who began with land has
   no former calling, only a holder of a Roman office may become Augustus, a
   bound tenant holds no office, a church ruler looks for no servant's post, and
   a household whose faith is on neither side of a holy war is not called to it.
   Swearing fealty is covered in fealty-rank.spec.js and asking a lord for
   relief in weather-actions.spec.js. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js', 'data/eras.js', 'js/abbeys.js', 'js/action_conditions.js', 'js/actions.js',
  'js/economy.js', 'js/holywar.js', 'js/progression.js', 'js/station.js', 'js/ui_modals.js', 'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { startHistoricalGame } = require('../support/game/historical-start');

test.describe.configure({ mode:'parallel' });

async function begin(page, testInfo, bookmark, scenario) {
  await startHistoricalGame(page, testInfo, { bookmark:bookmark, scenario:scenario, declaredOpening:true });
  await page.evaluate(function () { FB.game.setPaused(true); FB.ui.closeModal(); });
}

const BAR = 'No rank above king is open to you by recognition.';

test('Clovis has no former calling and cannot petition to become Augustus', async function ({ page }, testInfo) {
  await begin(page, testInfo, '493', 'clovis_493');
  const seen = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], before = JSON.stringify(s);
    function seek() { const q = FB.instantStatus(s, 'seek_station'); return [q.shown, q.can, q.reason]; }
    const out = { deed:seek(), quote:FB.standingElevationStatus(s).reason, former:FB.playerFormerCalling(s) };
    // A Roman appointment, also one a new emperor has yet to confirm, opens the way.
    const real = FB.political.offices;
    out.offices = [['authority.appointments', 'active'], ['authority.appointments', 'contested'],
      ['authority.appointments', 'expired'], ['religiousHeads', 'active']].map(function (row) {
      FB.political.offices = function () { return [{ ref:{ source:row[0], officeId:'patricius' }, status:row[1], terms:{} }]; };
      try { return seek()[1]; } finally { FB.political.offices = real; }
    });
    out.pure = before === JSON.stringify(s);
    // Years of work before the throne, or a trade set aside, are a former calling.
    const career = me.career, history = me.careerHistory;
    function with_(patch, past) {
      me.career = Object.assign({}, career, patch); me.careerHistory = past || {};
      try { return FB.playerFormerCalling(s); } finally { me.career = career; me.careerHistory = history; }
    }
    out.worked = [with_({ profession:'craftsman', experience:3 }), with_({ profession:'priest', experience:3 }),
      with_({ experience:3 }), with_({}, { farmer:{ profession:'farmer', rank:'journeyman' } })];
    return out;
  });
  expect(seen.deed).toEqual([true, false, BAR]);
  expect(seen.quote).toBe(BAR);
  expect(seen.offices).toEqual([true, true, false, false]);
  expect(seen.pure).toBe(true);
  expect(seen.former).toBe(false);
  expect(seen.worked).toEqual([true, false, false, true]);

  await page.evaluate(function () { FB.ui.showTab('char'); });
  const work = page.locator('#self-work');
  await expect(work).toHaveText('🧰 Work and enterprises…');
  await work.click();
  const own = page.locator('[data-list-section="household-work"] [data-career]').filter({ hasText:'(you)' });
  await expect(own).toContainText('No occupation');
  await expect(page.locator('#gm-body')).not.toContainText('Former calling');
  await page.evaluate(function () { FB.ui.showCareerPicker(FB.state.player.charId); });
  await expect(page.locator('[data-career-current]')).toContainText('None');
  await expect(page.locator('#genmodal')).not.toContainText('Former calling');
});

test('Julius Nepos, who rules by a Roman office, may seek recognition as Augustus', async function ({ page }, testInfo) {
  await begin(page, testInfo, '476', 'nepos_476');
  const seen = await page.evaluate(function () {
    const s = FB.state, q = FB.instantStatus(s, 'seek_station');
    return { deed:[q.shown, q.can], target:FB.standingElevationStatus(s).targetTier, bar:FB.standingElevationBar(s) };
  });
  expect(seen).toEqual({ deed:[true, true], target:7, bar:'' });
});

test('a bound tenant sees why offices are closed, and a free one can open them', async function ({ page }, testInfo) {
  await begin(page, testInfo, '476', 'colonus_476');
  const seen = await page.evaluate(function () {
    const s = FB.state, p = s.player;
    return [0, 1].map(function (tier) {
      p.tier = tier;
      const q = FB.instantStatus(s, 'offices_legitimacy');
      return [q.shown, q.can, q.reason];
    });
  });
  expect(seen).toEqual([[true, false, 'You must be free to hold an office.'], [true, true, '']]);
});

test('an archbishop is not offered a post as a servant', async function ({ page }, testInfo) {
  await begin(page, testInfo, '1241', 'konrad_cologne_1241');
  const seen = await page.evaluate(function () {
    const s = FB.state;
    return { office:FB.playerHoldsChurchOffice(s), service:FB.instantStatus(s, 'household_service').shown,
      work:FB.instantStatus(s, 'livelihoods').shown };
  });
  expect(seen).toEqual({ office:true, service:false, work:true });
});

test('a Jewish household in Mainz is called to neither side of the crusade', async function ({ page }, testInfo) {
  await begin(page, testInfo, '1096', 'mainz_jewish_household_1096');
  const seen = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], faith = me.religion, sides = {};
    ['jewish', 'sunni', 'catholic'].forEach(function (id) {
      me.religion = id;
      sides[id] = [FB.playerGreatHolyWarJoinCamp(s), FB.instantStatus(s, 'join_great_holy_war').shown];
    });
    me.religion = faith;
    const before = JSON.stringify(s);
    return { faith:faith, sides:sides, joined:[FB.joinGreatHolyWar(s), FB.joinGreatHolyWar(s, 'defenders')],
      same:before === JSON.stringify(s), read:FB.instantStatus(s, 'great_holy_war_status').can };
  });
  expect(seen).toEqual({ faith:'jewish', joined:[false, false], same:true, read:true,
    sides:{ jewish:[null, false], sunni:['defenders', true], catholic:['attackers', true] } });

  await page.evaluate(function () { FB.ui.showGreatHolyWarPanel(); });
  const body = page.locator('#gm-body');
  await expect(body.locator('.kv').filter({ hasText:'Your side' })).toContainText('None');
  await expect(body).toContainText('Your household is not called to either side.');
});
