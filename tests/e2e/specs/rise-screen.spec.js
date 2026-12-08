'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'css/style.css', 'js/rise_paths.js', 'js/rise_followers.js', 'js/rise_herds.js', 'js/rise_freedom.js',
  'js/progression.js', 'js/station.js', 'js/actions.js', 'js/events.js', 'js/main.js', 'js/lordships.js', 'js/economy.js',
  'js/travel.js', 'js/household_party_travel.js', 'js/keys.js', 'js/ui_misc.js', 'js/ui_panels.js', 'js/ui_topbar.js',
  'js/ui_modals.js', 'data/actions.js', 'data/economy.js', 'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { FRESH_JOURNEYS, startPreparedParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* The norse culture leads a band, a sunni frankish household seeks a sunni
   ruler, and two flags choose a court post and the ordinary rules. */
const HOUSEHOLDS = {
  name:'Screen households',
  governmentForms:{
    screen_crown:{ holders:'direct', succession:'dynastic', territory:'fixed', consent:'territorial', riseRewards:['office'] }
  },
  risePaths:{
    band_screen:{
      priority:50, selector:{ cultures:['norse'] },
      rank:{ m:['Band thrall', 'Band farmer', 'Band guest', 'Band chief'], f:['Band thrall', 'Band farmer', 'Band guest', 'Band chief'] },
      steps:{
        1:{ routes:{
          table:{ requires:{ followers:{ count:5 } }, cost:{ gold:10, prestige:0, piety:0 } },
          fame:{ requires:{ prestige:900 }, cost:{ gold:20, prestige:40, piety:0 } }
        } },
        2:{ rewards:['followers', 'notable'], routes:{
          host:{ requires:{ followers:{ count:8 } }, cost:{ gold:20, prestige:5, piety:0 } }
        } }
      },
      inheritance:{ 2:'followers', 3:'followers' },
      followers:{ cap:12, war:5, upkeep:0.5, stay:{ 2:4, 3:6 } },
      herds:{ kinds:['cattle'], cap:10 }
    },
    chapel_screen:{
      priority:50, selector:{ cultures:['frankish'], faiths:['sunni'] },
      rank:{ m:['Chapel bondman', 'Chapel farmer', 'Chapel clerk', 'Chapel lord'],
        f:['Chapel bondwoman', 'Chapel farmer', 'Chapel clerk', 'Chapel lady'] },
      steps:{ 1:{ routes:{
        chapel:{ ruler:{ faiths:['sunni'] }, requires:{ prestige:5 }, cost:{ gold:1, prestige:1, piety:0 } }
      } } }
    },
    post_screen:{
      priority:60, selector:{ flag:'post_screen' },
      rank:{ m:['Bondsman', 'Townsman', 'Court clerk', 'Court lord'], f:['Bondswoman', 'Townswoman', 'Court clerk', 'Court lady'] },
      steps:{ 2:{ rewards:['office'], routes:{
        post:{ requires:{ prestige:40 }, cost:{ gold:70, prestige:30, piety:0 } }
      } } }
    },
    plain_screen:{
      priority:60, selector:{ flag:'plain_screen' },
      rank:{ m:['Tied hand', 'Own farmer', 'Hill squire', 'Hill master'], f:['Tied hand', 'Own farmer', 'Hill squire', 'Hill mistress'] },
      steps:{
        0:{ routes:{ price:{ rule:'freedom' } } },
        1:{ routes:{ estate:{ rule:'manor' } } },
        2:{ routes:{ charter:{ rule:'barony' } } }
      }
    }
  }
};

/* Page helpers. SC.set stages the same adult head at one rank. */
async function installTools(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const SC = window.SC = { depth:0 };
    SC.set = function (tier, options) {
      const s = FB.state, p = s.player, me = s.chars[p.charId], want = options || {};
      me.born = s.date.year - 45;
      me.culture = want.culture || 'frankish';
      me.religion = want.religion || 'catholic';
      ['post_screen', 'plain_screen'].forEach(function (key) { delete p.flags[key]; });
      if (want.flag) p.flags[want.flag] = 1;
      s.eventQueue = [];
      if (tier) {
        p.tier = tier;
        delete me.unfree;
      } else {
        FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
        FB.ensureSerfTenure(s, 'rank_change');
      }
      me.station = tier;
      Object.assign(p, { gold:300, prestige:100, piety:100, travel:null, war:null, cooldowns:{}, lineDepth:1,
        freeholderGeneration:0, gentryGeneration:0, landPlotMigration:1, landPlots:[] });
      FB.getRole(s, 'lord', true);
      return s;
    };
    SC.quietly = function (read) {
      const before = JSON.stringify(FB.state), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(FB.state) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
    // A county whose count and sovereign are not those of the household's home.
    SC.elsewhere = function () {
      const s = FB.state, home = s.player.provinceId;
      return FB.world.provs.filter(function (pr) {
        return !pr.wasteland && s.realms[s.holder[pr.id]] && s.realms[s.owner[pr.id]] &&
          s.holder[pr.id] !== s.holder[home] && s.owner[pr.id] !== s.owner[home];
      })[0].id;
    };
  });
}

async function startHousehold(page, testInfo) {
  await openGameWithMods(page, testInfo, HOUSEHOLDS);
  await startDeterministicGame(page);
  await installTools(page);
}

/* Stage a household and open the climb as the Deeds entry does. */
async function climb(page, tier, options) {
  await page.evaluate(function () { FB.ui.closeModal(); });
  // A phone leaves the closed sheet's history entries before the next opens.
  await page.waitForFunction(function () { return (history.state && history.state.depth || 0) <= SC.depth; });
  await page.evaluate(function (args) {
    SC.set(args.tier, args.options);
    FB.ui.showClimb();
  }, { tier:tier, options:options || null });
  await expect(page.locator('#gm-title')).toHaveText('Your climb');
}

function route(page, id) { return page.locator('[data-climb-route="' + id + '"]'); }

test('a Western household sees the ordinary ranks, each route with what is missing and no path extras',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    await climb(page, 0);
    const ranks = page.locator('[data-climb-rank]');
    const ordinary = await page.evaluate(function () {
      return [0, 1, 2, 3].map(function (rank) { return FB.titleWordFor(FB.state, rank); });
    });
    await expect(ranks.locator('b')).toHaveText(ordinary);
    await expect(ranks.locator('span')).toHaveText(['You are here', 'Next', 'Later', 'Later']);
    await expect(page.locator('[data-climb-rank][aria-current="step"]')).toHaveAttribute('data-climb-rank', '0');
    await expect(route(page, 'purchase').locator('[data-rank-requirement="price"]')).toBeVisible();
    await expect(route(page, 'manumission').locator('[data-rank-requirement="patron"]')).toBeVisible();
    await expect(route(page, 'flight')).toContainText('By chance');
    // Every way to freedom shares one review.
    await expect(page.locator('[data-climb-open]')).toHaveCount(1);
    await expect(page.locator('[data-climb-decider]')).toHaveCount(3);

    await climb(page, 1);
    await expect(ranks.locator('span')).toHaveText(['Below you', 'You are here', 'Next', 'Later']);
    await expect(page.locator('[data-climb-route]')).toHaveCount(1);
    await expect(route(page, 'manor').locator('[data-rank-requirement="plots"]')).toHaveAttribute('data-met', 'false');
    await expect(route(page, 'manor').locator('[data-rank-requirement="generation"]')).toHaveAttribute('data-met', 'true');
    await expect(page.locator('[data-climb-next]')).toContainText('Soldiering and religious service can also raise you.');
    await expect(page.locator('[data-climb-heir]')).not.toBeEmpty();
    for (const part of ['[data-climb-holdings]', '[data-climb-closed]', '[data-climb-note]'])
      await expect(page.locator(part)).toHaveCount(0);
    await page.locator('[data-climb-open="manor"]').click();
    await expect(page.locator('[data-rank-elevation-sheet="manor"]')).toBeVisible();
    await expect(page.locator('#rank-elevation-confirm')).toHaveText('Declare the manor');

    await climb(page, 2);
    await expect(route(page, 'barony').locator('[data-rank-requirement="prestige"]')).toHaveAttribute('data-met', 'false');
    await expect(route(page, 'founding')).toBeVisible();
    await expect(route(page, 'command')).toHaveCount(0);
    await page.evaluate(function () {
      FB.state.player.gentryGeneration = 1;
      FB.ui.closeModal();
      FB.ui.showClimb();
    });
    await expect(route(page, 'command')).toContainText('Ask for a command in Deeds.');
  });

test('a follower household sees its own ranks, its followers and what its heir would keep',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    await climb(page, 1, { culture:'norse' });
    await expect(page.locator('[data-climb-rank] b')).toHaveText(['Band thrall', 'Band farmer', 'Band guest', 'Band chief']);
    await expect(page.locator('[data-climb-holdings]')).toHaveCount(0);
    await expect(route(page, 'table').locator('.op-bad')).toHaveText(['✗ Not met']);

    const band = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      FB.ui.closeModal();
      const child = FB.makeCharacter(s, { name:'Heir', sex:'m', born:s.date.year - 20, culture:me.culture,
        religion:me.religion, motherId:me.id, dyn:me.dyn, traitsN:0, station:1 });
      me.childrenIds.push(child.id);
      FB.touchFamily();
      FB.riseFollowers.apply(s, { count:6 });
      FB.ui.showClimb();
      return FB.riseFollowers.tally(s);
    });
    expect(band.count).toBe(6);
    await expect(page.locator('[data-climb-followers]')).toContainText('6');
    await expect(page.locator('[data-climb-followers]')).toContainText(band.loyalty + ' of 100');
    await expect(route(page, 'table').locator('[data-met="false"]')).toHaveCount(0);
    await expect(route(page, 'fame').locator('[data-met="false"]')).toHaveCount(1);
    await expect(page.locator('[data-climb-heir]')).toContainText('Heir');
    await expect(page.locator('[data-climb-heir]')).toContainText('Followers who would stay:');
    for (const part of ['[data-climb-herds]', '[data-climb-patron]']) await expect(page.locator(part)).toHaveCount(0);

    await page.evaluate(function () {
      const s = FB.state, lord = FB.getRole(s, 'lord', true);
      FB.riseHerds.add(s, 'cattle', 3);
      FB.riseFreedom.tieView = function () { return { patron:lord, standing:12.4, dutyDays:30 }; };
      FB.ui.closeModal();
      FB.ui.showClimb();
    });
    await expect(page.locator('[data-climb-herds]')).toContainText('3');
    await expect(page.locator('[data-climb-patron]')).toContainText('In 30 days');
    await page.locator('[data-climb-open="standing:table"]').click();
    await expect(page.locator('[data-rank-elevation-sheet="standing"]')).toBeVisible();
  });

test('an office household sees the post it would gain and a late antique one sees each civic route',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    await page.evaluate(function () {
      const s = SC.set(2, { flag:'post_screen' });
      FB.authoritySetGovernment(s, FB.station.rulerRealm(s), 'screen_crown');
      FB.ui.showClimb();
    });
    await expect(page.locator('[data-climb-next]')).toContainText('Court lady');
    await expect(page.locator('[data-climb-next]')).toContainText('The post is yours alone and brings no land.');
    await expect(route(page, 'post').locator('[data-met="false"]')).toHaveCount(0);
    await page.locator('[data-climb-open="standing:post"]').click();
    await expect(page.locator('#rank-elevation-confirm')).not.toHaveAttribute('aria-disabled', 'true');
    const held = await page.evaluate(function () {
      const s = FB.state, quote = FB.rankElevationStatus(s, null, { route:'standing' });
      FB.claimRankElevation(s, FB.rankElevationContext(s, quote), { combinedResult:true });
      FB.ui.closeModal();
      const view = FB.risePaths.climb(s);
      return { lordship:FB.risePaths.landless(s), shown:FB.ui.showClimb(), answer:!!(view.routes.length || view.note) };
    });
    expect(held).toEqual({ lordship:'office', shown:true, answer:true });
    await expect(page.locator('[data-climb-rank="3"]')).toContainText('You are here');
  });

test('a late antique household sees every civic route with its own conditions', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, HOUSEHOLDS);
  await startPreparedParityGame(page, FRESH_JOURNEYS.find(function (j) { return j.scenario === 'curialis_476'; }));
  const expected = await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.ui.closeModal();
    const s = FB.state, rule = FB.station.promotion(s.player, s);
    FB.ui.showClimb();
    return { route:rule.route, routes:rule.paths.length };
  });
  expect(expected.route).toBe('standing');
  await expect(page.locator('[data-climb-route]')).toHaveCount(expected.routes);
  for (let i = 1; i <= expected.routes; i++)
    expect(await route(page, 'ladder_' + i).locator('[data-rank-requirement]').count()).toBeGreaterThan(0);
  // One sheet quotes them all.
  await expect(page.locator('[data-climb-open]')).toHaveCount(1);
  await page.locator('[data-climb-open="standing"]').click();
  await expect(page.locator('[data-rank-elevation-sheet="standing"]')).toBeVisible();
});

test('a ruler who closes the path’s route is named as the reason and the ordinary route stays listed',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    await climb(page, 1, { religion:'sunni' });
    await expect(page.locator('[data-climb-closed]')).toContainText('Your ruler keeps the routes of your own people closed.');
    await expect(page.locator('[data-climb-route]')).toHaveCount(2);
    await expect(route(page, 'manor')).toHaveAttribute('data-closed', 'false');
    await expect(route(page, 'chapel')).toHaveAttribute('data-closed', 'true');
    await expect(route(page, 'chapel')).toContainText('Closed to you now. It needs:');
    await expect(route(page, 'chapel').locator('[data-rank-requirement]')).toHaveCount(1);
    await expect(route(page, 'chapel').locator('button')).toHaveCount(0);

    await page.evaluate(function () {
      const s = FB.state;
      s.realms[FB.station.rulerRealm(s)].religion = 'sunni';
      FB.ui.closeModal();
      FB.ui.showClimb();
    });
    await expect(page.locator('[data-climb-closed]')).toHaveCount(0);
    await expect(page.locator('[data-climb-route]')).toHaveCount(1);
    await expect(route(page, 'chapel')).toHaveAttribute('data-closed', 'false');
    await expect(route(page, 'chapel').locator('button')).toBeVisible();
  });

test('reading the climb and previewing a change draw no random number and save nothing',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const rows = await page.evaluate(function () {
      const out = {}, kinds = { plain:{}, band:{ culture:'norse' }, chapel:{ religion:'sunni' }, post:{ flag:'post_screen' } };
      Object.keys(kinds).forEach(function (kind) {
        [1, 2, 3, 0].forEach(function (tier) {
          const s = SC.set(tier, kinds[kind]), away = SC.elsewhere();
          const read = SC.quietly(function () {
            const view = FB.risePaths.climb(s);
            FB.risePaths.changeLines(s, { religion:'sunni' });
            FB.risePaths.changeLines(s, { culture:'norse' });
            FB.risePaths.changeLines(s, { home:away });
            FB.ui.showClimb();
            return !!(view.routes.length || view.note);
          });
          out[kind + tier] = [read.value, read.pure];
          FB.ui.closeModal();
        });
      });
      return out;
    });
    expect(Object.keys(rows)).toHaveLength(16);
    Object.keys(rows).forEach(function (key) { expect(rows[key], key).toEqual([true, true]); });
  });

test('keyboard use on a phone keeps the list position and the opener on every way back',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    await page.setViewportSize({ width:320, height:568 });
    await page.evaluate(function () { SC.set(2); FB.ui.refresh(); });
    await page.locator('[data-tab="actions"]').click();
    const section = page.locator('[data-action-group="realm"]');
    if (await section.getAttribute('aria-expanded') !== 'true') await section.click();
    // Opening a tab is its own history entry on a phone.
    await page.evaluate(function () { SC.depth = history.state && history.state.depth || 0; });
    const entry = page.locator('[data-action-group-body="realm"] [data-climb-entry]');
    await entry.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#gm-title')).toHaveText('Your climb');
    const fits = await page.evaluate(function () {
      const body = document.getElementById('gm-body');
      return { body:body.scrollWidth - body.clientWidth, page:document.documentElement.scrollWidth - window.innerWidth,
        targets:Array.from(body.querySelectorAll('[data-climb-open]')).every(function (button) {
          return button.getBoundingClientRect().height >= 44;
        }) };
    });
    expect(fits.body).toBeLessThanOrEqual(0);
    expect(fits.page).toBeLessThanOrEqual(0);
    expect(fits.targets).toBe(true);
    await page.locator('[data-modal-nav="close"]').click();
    await expect(entry).toBeFocused();

    const trips = [
      [2, 'barony', '[data-rank-elevation-sheet="barony"]', 'back'],
      [2, 'barony', '[data-rank-elevation-sheet="barony"]', 'escape'],
      [2, 'barony', '[data-rank-elevation-sheet="barony"]', 'browser'],
      [2, 'founding', '[data-founding-review]', 'escape'],
      [0, 'freedom', '[data-rank-details-surface]', 'back'],
      [0, 'freedom', '[data-rank-details-surface]', 'browser'],
      [1, 'manor', '[data-rank-elevation-sheet="manor"]', 'browser']
    ];
    for (const trip of trips) {
      const name = trip[1] + ' ' + trip[3];
      await climb(page, trip[0]);
      const opener = page.locator('[data-climb-open="' + trip[1] + '"]');
      const top = await opener.evaluate(function (button) {
        const body = document.getElementById('gm-body');
        body.scrollTop += button.getBoundingClientRect().top - body.getBoundingClientRect().top - 120;
        button.focus({ preventScroll:true });
        return body.scrollTop;
      });
      expect(top, name).toBeGreaterThan(0);
      await page.keyboard.press('Enter');
      await expect(page.locator(trip[2]), name).toBeVisible();
      if (trip[3] === 'back') await page.locator('[data-modal-nav="back"]').click();
      else if (trip[3] === 'escape') await page.keyboard.press('Escape');
      else await page.goBack();
      await expect(page.locator('[data-climb]'), name).toBeVisible();
      await expect(opener, name).toBeFocused();
      expect(await page.locator('#gm-body').evaluate(function (body) { return body.scrollTop; }), name).toBe(top);
      await expect(page.locator('[data-modal-nav="back"]'), name).toBeDisabled();
    }
  });

test('conversion and move reviews show a changed next step before the player confirms',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    await page.evaluate(function () {
      const s = SC.set(1), p = s.player;
      Object.assign(p, { piety:3000, prestige:3000, encounteredFaiths:{ sunni:1, orthodox:1 }, encounteredCultures:{ norse:1, german:1 } });
      FB.ui.showConversionPicker('faith');
    });
    const change = page.locator('[data-climb-change]');
    async function review(target) {
      await page.locator('.conversion-card[data-conv-target="' + target + '"]').press('Enter');
      await expect(page.locator('#conv-confirm')).toBeVisible();
    }
    await review('sunni');
    await expect(change).toContainText('Your next rank would be Chapel clerk instead of');
    await expect(change).toContainText('would be closed. It needs:');
    await expect(change).toContainText('You keep your present rank.');
    await page.locator('#conv-cancel').click();
    await review('orthodox');
    await expect(change).toHaveCount(0);

    await page.evaluate(function () { FB.ui.closeModal(); FB.ui.showConversionPicker('culture'); });
    await review('norse');
    await expect(change).toContainText('Your next rank would be Band guest instead of');
    await page.locator('#conv-cancel').click();
    await review('german');
    await expect(change).toHaveCount(0);

    const moved = await page.evaluate(function () {
      FB.ui.closeModal();
      const s = SC.set(1, { religion:'sunni' }), p = s.player, away = SC.elsewhere(), out = {};
      const eligible = FB.travelSettlementEligible;
      FB.travelSettlementEligible = function () { return true; };
      function read() {
        p.travel = { phase:'arrived', destinationId:away, currentId:away };
        const party = FB.householdParties.journeys.describe(s, {}, { action:'party_settle', people:[], excluded:[], cost:0 });
        const lines = FB.risePaths.changeLines(s, { home:away });
        FB.ui.showTravelSettlement();
        const part = document.querySelector('[data-climb-change]');
        p.travel = null;
        return { text:part ? part.textContent : '', party:lines.every(function (line) { return party.indexOf(line) >= 0; }),
          lines:lines.length };
      }
      // Both counties have catholic rulers at first.
      [s.holder[away], s.owner[away], s.holder[p.provinceId], s.owner[p.provinceId]].forEach(function (id) {
        s.realms[id].religion = 'catholic';
      });
      out.same = read();
      FB.ui.closeModal();
      [s.holder[away], s.owner[away]].forEach(function (id) { s.realms[id].religion = 'sunni'; });
      out.open = read();
      FB.travelSettlementEligible = eligible;
      return out;
    });
    expect(moved.same).toEqual({ text:'', party:true, lines:0 });
    expect(moved.open.text).toContain('Your next rank would still be Chapel clerk, but the ways to reach it change.');
    expect(moved.open.party).toBe(true);
    expect(moved.open.lines).toBeGreaterThan(1);
  });

test('rank messages, hints and deeds use the path’s words and stay ordinary without a path',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const ordinaryWords = /\b(serfs?|manors?|baron(y|ies|s)?|gentry|freeholders?)\b/i;
    for (const tier of [0, 1, 2, 3]) {
      await climb(page, tier, { flag:'plain_screen' });
      await expect(page.locator('[data-climb-next]'), 'rank ' + tier).not.toContainText(ordinaryWords);
    }
    await climb(page, 1, { flag:'plain_screen' });
    await page.locator('[data-climb-open="manor"]').click();
    await expect(page.locator('#rank-elevation-confirm')).toHaveText('Have your land recognized');
    await expect(page.locator('#gm-body')).not.toContainText(ordinaryWords);

    const words = await page.evaluate(function () {
      FB.ui.closeModal();
      const toast = FB.ui.toast, news = FB.news, note = FB.startProgression.noteTier, out = {};
      FB.startProgression.noteTier = function () { return { startsChanged:true }; };
      [['path', 'plain_screen'], ['plain', null]].forEach(function (row) {
        const s = SC.set(1, { flag:row[1] }), said = out[row[0]] = { news:[], toast:[] };
        said.deed = FB.instantStatus(s, 'declare_manor').action.uiLabel(s);
        FB.ui.toast = function (text, params) { if (params && params.station) said.toast.push(params.station); };
        FB.news = function (state, message) { said.news.push(FB.renderMessage(message)); };
        FB.setPlayerTier(s, 2);
        FB.fns.bondage_submit(s);
        FB.ui.toast = toast;
        FB.news = news;
        said.tier = s.player.tier;
      });
      FB.startProgression.noteTier = note;
      return out;
    });
    expect(words.path.toast).toEqual(['Hill squire']);
    expect(words.path.deed).toContain('Have your land recognized');
    expect(words.path.news.join(' ')).toContain('falls to the rank of Own farmer.');
    expect(words.path.news.join(' ')).not.toMatch(ordinaryWords);
    expect(words.plain.toast).toEqual(['Gentry']);
    expect(words.plain.deed).toContain('Declare a manor');
    expect(words.plain.news.join(' ')).toContain('the family falls to freeholder.');
    expect([words.path.tier, words.plain.tier]).toEqual([1, 1]);

    await page.evaluate(function () { SC.set(1, { flag:'plain_screen' }); FB.ui.refresh(); });
    await page.locator('[data-tab="actions"]').click();
    const hint = page.locator('#tab-actions .path-hint');
    await expect(hint).toContainText('Next rank: Hill squire.');
    await expect(hint).not.toContainText(ordinaryWords);
    // A closed section builds none of its deeds.
    const section = page.locator('[data-action-group="realm"]');
    if (await section.getAttribute('aria-expanded') !== 'true') await section.click();
    await expect(page.locator('#tab-actions [data-action-id="declare_manor"]')).toContainText('Have your land recognized');
  });
