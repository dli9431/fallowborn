'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_powers.js', 'js/government_warband.js', 'js/government_court_travel.js',
  'js/government_division.js', 'js/royal_stories.js', 'js/ui_government_powers.js', 'js/rise_followers.js',
  'js/actions.js', 'js/ui_misc.js', 'js/ui_modals.js', 'js/ui_panels.js', 'data/actions.js',
  'data/government_powers.js', 'data/government_powers_kings.js', 'data/events_early_kings.js',
  'data/starts_clovis_493.js', 'data/starts_rulers_568.js', 'data/bookmark_493.js', 'data/bookmark_568.js',
  'data/bookmark_1204.js', 'data/bookmark_1204_terrain.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReleasedStartRules } = require('../support/game/released-starts');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

// Every kingdom of these peoples also holds the choices of kings nobody plays.
const CHOICES = 'early_king_choices';
const FRANKS = { brother_kings:'frankish_brother_kings', realm_division:'frankish_division', king_choices:CHOICES,
  royal_warband:'early_royal_warband', shared_spoils:'early_shared_spoils', travelling_court:'early_travelling_court' };
const GOTHS = { royal_warband:'gothic_court_warriors', shared_spoils:'gothic_royal_treasure', king_choices:CHOICES };
const LOMBARDS = { royal_warband:'lombard_kings_men', shared_spoils:'lombard_dukes_share', king_choices:CHOICES };
const ENGLISH = { royal_warband:'english_hall_warriors', shared_spoils:'early_shared_spoils', travelling_court:'english_food_rents',
  king_choices:CHOICES };
const KHWARAZM = 'KHWARAZM-1204-muhammad_1204-gurganj_district-m-Muhammad_II';

/* KT.rows(rid) names the row behind each power of a realm. */
async function installHelpers(page) {
  await page.evaluate(function () {
    window.KT = {
      rows:function (rid) {
        const powers = FB.governmentPowers.forRealm(FB.state, rid), out = {};
        Object.keys(powers).forEach(function (power) { out[power] = powers[power].rowId; });
        return out;
      },
      quietly:function (read) {
        const s = FB.state, before = JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]);
        const value = read();
        return { value:value, pure:before === JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]) };
      },
      child:function (name, age) {
        const s = FB.state, me = s.chars[s.player.charId];
        const c = FB.makeCharacter(s, { name:name, sex:'m', culture:me.culture, religion:me.religion,
          born:s.date.year - age, dyn:me.dyn, station:4, fatherId:me.id });
        me.childrenIds.push(c.id);
        FB.touchFamily();
        return c.id;
      }
    };
  });
}

async function beginRuler(page, testInfo, code) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
  await page.evaluate(function () {
    FBDATA.bookmarks['493'].hidden = false;
    FBDATA.startScenarios.forEach(function (row) { if (row.id === 'clovis_493') row.hidden = false; });
    FB.startProgression.noteTier(3);
  });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#game:not(.hidden)')).toBeVisible();
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    delete FB.state.player.flags.tutorial;
    FB.ui.closeModal();
    FB.ui.refresh();
  });
  await installHelpers(page);
}

async function observe(page, testInfo, bookmark) {
  await openGame(page, testInfo);
  await page.evaluate(function (bookmark) {
    return new Promise(function (resolve, reject) {
      FB.activateBookmark(bookmark, null, function (error) { if (error) reject(error); else resolve(); });
    });
  }, bookmark);
  await page.evaluate(function () {
    FB.game.pending = { seed:'EARLY-KINGDOMS' };
    if (FB.game.startObserve() === false) throw new Error(JSON.stringify(FB.bookmarkRuntimeDiagnostics()));
    FB.game.setPaused(true);
  });
  await installHelpers(page);
}

function part(page, id) { return page.locator('[data-kingdom-part="' + id + '"]'); }

async function openKingdomDeed(page) {
  await page.locator('#sidetabs [data-tab="actions"]').click();
  const deed = page.locator('[data-action-id="early_kingdom"]');
  if (!await deed.isVisible()) await page.locator('[data-action-group="realm"]').click();
  await deed.click();
  await expect(page.locator('[data-kingdom]')).toBeVisible();
}

test('in 568 every people has its own customs and other courts have none', async function ({ page }, testInfo) {
  await observe(page, testInfo, '568');
  const result = await page.evaluate(function () {
    const ids = {}, kings = ['austrasia_568', 'neustria_568', 'burgundy_568', 'visigoths_568', 'suebi_568', 'lombards_568',
      'kent_568', 'wessex_568', 'cantabrian_568', 'western_arabia_568', 'kartli_568', 'sasanian_568', 'east_568'];
    ['cultures', 'cultureTraditions', 'religions', 'governmentForms', 'governmentPowers', 'bookmarks', 'eventPacks'].forEach(function (table) {
      Object.keys(FBDATA[table]).forEach(function (id) { ids[id] = true; });
    });
    FBDATA.events.concat(FBDATA.deeds).forEach(function (row) { ids[row.id] = true; });
    Object.keys(FB.state.realms).concat(Object.keys(FB.world.byId)).forEach(function (id) { if (id !== 'player') ids[id] = true; });
    const N = FBDATA.governmentPowers;
    return { faults:FB.governmentPowers.faults(FBDATA.governmentPowers),
      rows:KT.quietly(function () { return kings.map(KT.rows); }),
      // The numbers that make the peoples differ.
      spoils:['early_shared_spoils', 'gothic_royal_treasure', 'lombard_dukes_share'].map(function (id) { return N[id].numbers.custom; }),
      feast:[N.gothic_court_warriors, N.early_royal_warband, N.english_hall_warriors].map(function (row) { return row.numbers.gifts.feast.loyalty; }),
      most:[N.lombard_kings_men.numbers.most, N.early_royal_warband.numbers.most],
      food:[N.early_travelling_court.numbers.food, N.english_food_rents.numbers.food],
      review:FBDATA.techImpactReviews.features.early_kingdom_customs.mode, ids:Object.keys(ids) };
  });
  expect(result.faults).toEqual([]);
  expect(result.rows).toEqual({ pure:true, value:[FRANKS, FRANKS, FRANKS, GOTHS, GOTHS, LOMBARDS, ENGLISH, ENGLISH, {}, {}, {}, {}, {}] });
  expect(result.spoils).toEqual(['to_warriors', 'keep_all', 'to_great_men']);
  expect(result.feast).toEqual([6, 10, 14]);
  expect(result.most).toEqual([120, 200]);
  expect(result.food).toEqual([75, 100]);
  expect(result.review).toBe('none');

  // The shared engine files name no people, realm, county, power row or event.
  const ids = new Set(result.ids), quoted = [];
  quotedCounts(engineSources().filter(function (source) {
    return source.file === 'js/royal_stories.js' || source.file === 'js/ui_government_powers.js';
  })).forEach(function (count, key) { if (ids.has(key.split('\n')[1])) quoted.push(key); });
  expect(quoted).toEqual([]);
});

test('no realm of 1204 has an early king’s power', async function ({ page }, testInfo) {
  await observe(page, testInfo, '1204');
  // A church court has powers of its own, so only these five count.
  const result = await page.evaluate(function (powers) {
    const s = FB.state;
    return { kings:['khwarazm_1204', 'karakhanid_1204', 'makuria_1204'].map(function (rid) {
      return [s.realms[rid].alive, FB.governments.forRealm(s, rid).id, KT.rows(rid)];
    }), others:Object.keys(s.realms).filter(function (rid) {
      const rows = KT.rows(rid);
      return s.realms[rid].alive && powers.some(function (power) { return !!rows[power]; });
    }) };
  }, Object.keys(FRANKS));
  expect(result).toEqual({ kings:[[true, 'regnum', {}], [true, 'regnum', {}], [true, 'regnum', {}]], others:[] });
});

test('Muhammad II of Khwarazm has no kingdom screen', async function ({ page }, testInfo) {
  await beginRuler(page, testInfo, KHWARAZM);
  expect(await page.evaluate(function () {
    const s = FB.state;
    return [s.start.rulerRealmId, KT.rows('player'), FB.royalKingdom(s), FB.instantStatus(s, 'early_kingdom').shown, FB.ui.showKingdom()];
  })).toEqual(['khwarazm_1204', {}, false, false, false]);
  await expect(page.locator('[data-kingdom]')).toHaveCount(0);
});

test('Clovis holds the Frankish powers and can plan shares before 511', async function ({ page }, testInfo) {
  await beginRuler(page, testInfo, 'CLOVIS-493-clovis_493-laon-m-Clovis-standard-0-frankish.germanic_pagan');
  const result = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], out = { start:s.start.rulerRealmId, rows:KT.rows('player') };
    me.born = s.date.year - 45;
    KT.child('Chlodomer', 20);
    KT.child('Childebert', 18);
    out.shared = FB.realmDivision.review(s).heirs.length > 1;
    const year = s.date.year;
    s.date.year = 511;
    out.later = KT.rows('player');
    s.date.year = year;
    out.others = Object.keys(s.realms).filter(function (rid) { return rid !== 'player' && KT.rows(rid).realm_division === 'clovis_heirs_divide'; });
    return out;
  });
  expect(result).toEqual({ start:'franks_493', shared:true, later:FRANKS, others:[],
    rows:Object.assign({}, FRANKS, { realm_division:'clovis_heirs_divide', brother_kings:'clovis_heirs_as_kings' }) });
  await openKingdomDeed(page);
  await expect(page.locator('#kingdom-shares')).toBeVisible();
  await expect(part(page, 'brothers')).toContainText('No other ruler shares an old realm with your family.');
});

test('Guntram’s kingdom screen shows each power, and a Gothic king’s screen is different', async function ({ page }, testInfo) {
  await beginRuler(page, testInfo, 'GUNTRAM568-568-guntram_568-orleans-m-Guntram-standard');
  const start = await page.evaluate(function () {
    const s = FB.state, shown = KT.quietly(function () { return [FB.royalKingdom(s), FB.instantStatus(s, 'early_kingdom').shown]; });
    s.chars[s.player.charId].born = s.date.year - 50;
    KT.child('Theudo', 22);
    KT.child('Merovin', 18);
    const drawn = KT.quietly(function () { return FB.ui.showKingdom(); });
    return { realm:s.start.rulerRealmId, rows:KT.rows('player'), shown:shown, drawn:drawn };
  });
  expect(start).toEqual({ realm:'burgundy_568', rows:FRANKS, shown:{ value:[true, true], pure:true }, drawn:{ value:true, pure:true } });
  await expect(part(page, 'sworn-men')).toContainText('Nobody has sworn to you yet.');
  await expect(part(page, 'shares')).toContainText('Theudo');
  await expect(part(page, 'shares')).toContainText('Merovin');
  await expect(part(page, 'shares')).toContainText('By custom your heirs divide the realm like this.');
  await expect(page.locator('#kingdom-court')).toBeVisible();

  // The same seat with a Visigothic king on it.
  expect(await page.evaluate(function () {
    const s = FB.state;
    FB.ui.closeModal();
    s.chars[s.player.charId].culture = FB.governmentPowers.rulerOf(s, 'visigoths_568').cultureId;
    FB.ui.showKingdom();
    return KT.rows('player');
  })).toEqual(GOTHS);
  await expect(page.locator('#kingdom-warband')).toBeVisible();
  await expect(page.locator('#kingdom-spoils')).toBeVisible();
  await expect(part(page, 'court')).toContainText('By custom your court does not travel.');
  await expect(part(page, 'shares')).toContainText('By custom the realm is not divided between heirs.');
  await expect(page.locator('#kingdom-court')).toHaveCount(0);
  await expect(page.locator('#kingdom-shares')).toHaveCount(0);
});

test('Sigebert acts from the kingdom screen and comes back to the same place', async function ({ page }, testInfo) {
  await page.setViewportSize({ width:390, height:850 });
  await beginRuler(page, testInfo, 'SIGEBERT568-568-sigebert_568-metz-m-Sigebert_I-standard');
  const start = await page.evaluate(function () {
    const s = FB.state, out = { realm:s.start.rulerRealmId, rows:KT.rows('player') };
    s.chars[s.player.charId].born = s.date.year - 50;
    s.eventQueue = [];
    // His sons divide the realm, and the eldest plays on.
    const eldest = KT.child('Theudo', 26);
    KT.child('Merovin', 24);
    KT.child('Samson', 4);
    FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(eldest); FB.ui.closeModal();
    FB.game.setPaused(true);
    s.player.gold = 5000;
    out.kings = FB.realmDivision.brotherKings(s, 'player')[0].kings.map(function (row) { return row.name; });
    FB.ui.showKingdom();
    return out;
  });
  expect(start).toEqual({ realm:'austrasia_568', rows:FRANKS, kings:['Merovin', 'Samson'] });
  await expect(part(page, 'sworn-men')).toContainText('0 of ');
  await expect(part(page, 'court')).toContainText('At home, every county pays its usual tax.');
  await expect(part(page, 'brothers')).toContainText('You hold 1 of 3 shares');
  await expect(part(page, 'brothers')).toContainText('Merovin');
  await expect(part(page, 'brothers')).toContainText('Samson');
  await expect(part(page, 'brothers')).toContainText('A child of 4.');

  // A feast changes the facts on the kingdom screen.
  await page.locator('#kingdom-warband').click();
  await page.locator('[data-division-decision="feast"]').click();
  await page.locator('#division-confirm').click();
  await page.locator('#division-continue').click();
  await expect(page.locator('[data-warband]')).toContainText('4 of ');
  await page.evaluate(function () { FB.ui.backModal(); });
  await expect(part(page, 'sworn-men')).toContainText('4 of ');
  await expect(part(page, 'sworn-men')).toContainText('60 of 100');
  await expect(page.locator('#kingdom-warband')).toBeFocused();

  for (const sheet of [['kingdom-spoils', '[data-spoils-sheet]'], ['kingdom-court', '[data-court-travel-sheet]'],
    ['kingdom-shares', '[data-kingdom]'], ['kingdom-brothers', '[data-brother-kings]']]) {
    await page.locator('#' + sheet[0]).click();
    if (sheet[0] === 'kingdom-shares') await expect(page.locator(sheet[1])).toHaveCount(0);
    else await expect(page.locator(sheet[1])).toBeVisible();
    await page.evaluate(function () { FB.ui.backModal(); });
    await expect(page.locator('[data-kingdom]')).toBeVisible();
    await expect(page.locator('#' + sheet[0])).toBeFocused();
    await expect(page.locator('#' + sheet[0])).toBeInViewport();
  }
  expect(await page.evaluate(function () {
    const body = document.getElementById('gm-body');
    return body.scrollWidth <= body.clientWidth + 1;
  })).toBe(true);
  await page.locator('#kingdom-close').click();
  await expect(page.locator('#genmodal')).toBeHidden();
});
