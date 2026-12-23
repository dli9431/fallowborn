'use strict';
/* Screens name things the way a player reads them: a house made from a place, a
   settlement of any kind, a council seat that belongs to an interest, a decision
   that costs nothing, and holy wars only of the faith the player leads. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/bookmark_1204.js', 'data/bookmark_634_courts.js', 'data/settlement_kinds.js',
  'js/actions.js', 'js/council.js', 'js/main.js', 'js/market.js', 'js/model.js', 'js/systems.js',
  'js/ui_misc.js', 'js/ui_modals.js', 'js/ui_panels.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { startHistoricalGame } = require('../support/game/historical-start');

test.describe.configure({ mode:'parallel' });

test('houses, settlement kinds, counts and costs read as whole phrases', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const seen = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], SH = FB.ui._shared, before = JSON.stringify(s);
    function news() {
      return (s.news || []).concat(FB.chronicleEntries(s)).map(function (entry) { return FB.newsText(entry, s); })
        .filter(function (text) { return text.indexOf('The chronicle of') >= 0; });
    }
    function kind(id) { return SH.settlementKindIcon(id) + ' ' + SH.settlementKindName(id); }
    function iconFaults(icon) {
      return FB.settlementKinds.faults(Object.assign({}, FBDATA, {
        settlementKinds:Object.assign({}, FBDATA.settlementKinds, { wording_kind:{ name:'Mill', rank:1, icon:icon } })
      }));
    }
    const out = {
      dyn:me.dyn, news:news(),
      places:['of London', 'Conti', 'ofgard', '', null].map(FB.housePlace),
      titles:['of London', 'Conti'].map(function (dyn) { return [SH.houseTitle(dyn), SH.chronicleTitle(dyn)]; }),
      kinds:['village', 'town', 'city', 'emporium', 'burh', 'unlisted_kind'].map(kind),
      faults:['⚙', '', 7, 'far too long'].map(iconFaults),
      counts:[1, 2].map(function (n) {
        return [SH.countyCountText(s, n), SH.plotCountText(s, n), SH.rulerCountText(s, n), SH.yearCountText(s, n),
          SH.dayCountText(s, n), SH.ofCountiesText(s, 1, n)];
      }),
      costs:[{ gold:40, prestige:5, piety:3 }, { prestige:5 }, {}].map(FB.rankElevationCostValue)
    };
    out.pure = before === JSON.stringify(s);
    return out;
  });
  expect(seen.dyn).toBe('of London');
  expect(seen.news.length).toBeGreaterThan(0);
  for (const line of seen.news) expect(line).toContain('The chronicle of the House of London begins in London, 867 AD.');
  expect(seen.places).toEqual(['London', '', '', '', '']);
  expect(seen.titles).toEqual([['House of London', 'Chronicle of the House of London'], ['Conti', 'Chronicle of Conti']]);
  expect(seen.kinds).toEqual(['🏡 Village', '🏘 Town', '🏙 City', '⚓ Emporium', '🏘 Burh', '🏡 Village']);
  const fault = ['settlementKinds.wording_kind.icon must be one symbol of at most 8 characters.'];
  expect(seen.faults).toEqual([[], fault, fault, fault]);
  expect(seen.counts).toEqual([
    ['1 county', '1 plot', '1 ruler', '1 year', '1 day', '1 of 1 county'],
    ['2 counties', '2 plots', '2 rulers', '2 years', '2 days', '1 of 2 counties']
  ]);
  expect(seen.costs).toEqual(['40 gold · 5 prestige · 3 piety', '5 prestige', 'None']);
  expect(seen.pure).toBe(true);

  await page.evaluate(function () { FB.ui.showTab('log'); });
  await expect(page.locator('#tab-log .panelh').first()).toHaveText('Chronicle of the House of London');
});

test('a magnate court names its seats, and a dismissal names the person and no payment', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'568', scenario:'khosrow_568', declaredOpening:true });
  const seats = await page.evaluate(function () {
    const s = FB.state;
    FB.game.setPaused(true);
    FB.ui.closeModal();
    return FB.councilSeats(s).map(function (seat) {
      return [seat.id, FB.councilSeatIcon(s, seat.id) + ' ' + FB.councilSeatName(s, seat.id)];
    });
  });
  expect(seats).toEqual([
    ['ray', '🏛 Ray provincial interest'],
    ['hamadan', '🏛 Hamadan provincial interest'],
    ['dvin', '🏛 Dvin provincial interest']
  ]);

  await page.evaluate(function () { FB.ui.showAdministration({}); });
  const body = page.locator('#gm-body');
  await expect(body).not.toContainText('Payment: 0');
  expect(await body.innerText()).not.toMatch(/\d\.\d{3,}%/);
  const dismissal = page.locator('[data-public-review$="-remove"]');
  await expect(dismissal).toHaveCount(1);
  await expect(dismissal).toContainText('End jurisdiction and future pay.');
  const before = await page.evaluate(function () { return JSON.stringify(FB.state); });
  // The officers of a public court are named people of this seed.
  const officers = await page.evaluate(function () {
    const s = FB.state;
    return s.authority.appointments.filter(function (row) { return row.status === 'active' && row.holder.kind === 'character'; })
      .map(function (row) { return 'Dismiss ' + s.chars[row.holder.id].name; });
  });
  await dismissal.click();
  const confirm = page.locator('#public-confirm');
  await expect(confirm).toHaveText(/^Dismiss .+End jurisdiction and future pay\./);
  const asked = (await confirm.textContent()).split('End jurisdiction')[0];
  expect(officers).toContain(asked);
  await expect(body.locator('.kv').filter({ hasText:'Payment' })).toContainText('None');
  await expect(body.locator('canvas.pface')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dismissal).toBeFocused();
  expect(await page.evaluate(function () { return JSON.stringify(FB.state); })).toBe(before);
});

test('in 1204 only Catholics have the papacy, and Innocent calls only a Crusade', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'1204', scenario:'innocent_1204', declaredOpening:true });
  const seen = await page.evaluate(function () {
    const s = FB.state;
    FB.game.setPaused(true);
    FB.ui.closeModal();
    const out = { pope:!!FB.playerPope(s),faiths:['catholic', 'sunni'].map(function (faith) {
      return FB.systemEnabled(s, 'papacy', { faith:faith });
    }) };
    FB.ui.showGreatHolyWarTargets();
    return out;
  });
  expect(seen).toEqual({ pope:true, faiths:[true, false] });
  const calls = page.locator('#gm-body .actionbtn');
  await expect(calls.first()).toContainText('To win:');
  for (const text of await calls.allInnerTexts()) expect(text).toContain('Crusade for');
});
