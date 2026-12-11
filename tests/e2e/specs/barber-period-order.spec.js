'use strict';
/* The barber lists the look resolver's typical hair and facial-hair styles
   for the protagonist's culture or faith and year first and marks them,
   while every style stays a paid choice. Two imported JSON mods supply the
   grooming data: one by culture and period, one by faith. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/items.js',
  'js/portrait.js',
  'js/portrait_looks.js',
  'js/mods.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'css/style.css',
  'data/looks.js',
  'data/cultures.js',
  'data/traits.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { beginBookmarkFromTitle } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

const cultureMod = {
  name:'Barber order by culture and period',
  lookCultures:{
    english:{ profiles:[
      { basis:'attested', yearMax:900,
        hairStyles:{ m:['longLoose', 'sidePart'] },
        beardKinds:{ m:['long', 'full'] },
        beardCuts:{ m:['forked', 'spade'] } },
      { basis:'attested', yearMin:901,
        hairStyles:{ m:{ bowl:2, crop:1 } },
        beardKinds:{ m:['none'] },
        beardCuts:{ m:['full'] } }
    ] },
    frankish:{ profiles:[
      { basis:'attested', typical:1,
        hairStyles:{ m:['sidePart'] },
        beardKinds:{ m:['short'] },
        beardCuts:{ m:['stache', 'stacheHandlebar'] } }
    ] }
  }
};

const faithMod = {
  name:'Barber order by faith',
  lookFaiths:{
    catholic:{ profiles:[
      { basis:'attested',
        hairStyles:{ m:['tiedBack'] },
        beardKinds:{ m:['full'] },
        beardCuts:{ m:['square'] } }
    ] }
  }
};

/* Boots with the stored mod and prepared content, then starts the 867
   bookmark through the ordinary seed path. */
async function startWithMod(page, testInfo, mod) {
  await openGameWithMods(page, testInfo, [mod]);
  await beginBookmarkFromTitle(page, '867');
  expect(await page.evaluate(function () {
    FB.mods.assertReady();
    return FB.mods.count();
  }), 'grooming mod imported').toBe(1);
}

/* Stages an adult male protagonist with no saved appearance. */
function stageProtagonist(page, setup) {
  return page.evaluate(function (setup) {
    const s = FB.state, me = s.chars[s.player.charId];
    me.sex = 'm'; me.born = s.date.year - 28; delete me.appearance;
    me.culture = setup.culture; me.religion = setup.religion; me.traits = setup.traits;
    s.player.tier = 3; s.player.gold = 500;
    return { id:me.id, year:s.date.year, cost:FB.barberCost(s),
      blocked:FB.equipmentBlockedReason(s) || null };
  }, setup);
}

/* A partition check: the typical ids first in the given order, then every
   other id of the unmarked list in its order. */
function expectTypicalFirst(list, control, typical) {
  expect(list.ids).toEqual(typical.concat(control.filter(function (id) {
    return typical.indexOf(id) < 0;
  })));
  expect(list.typical).toEqual(typical);
}

test('culture and period reorder and mark the barber lists and every style stays choosable',
  async function ({ page }, testInfo) {
    await startWithMod(page, testInfo, cultureMod);
    await stageProtagonist(page, { culture:'english', religion:'catholic', traits:[] });
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], baseYear = s.date.year;
      function lists(culture, year) {
        me.culture = culture;
        s.date.year = year; me.born = year - 28;
        const options = FB.barberOptions(s, me.id);
        function shape(rows) {
          return {
            ids:rows.map(function (row) { return row.id; }),
            typical:rows.filter(function (row) { return row.typical; })
              .map(function (row) { return row.id; }),
            flags:rows.every(function (row) {
              return row.typical === true || !('typical' in row);
            })
          };
        }
        return { options:options, hair:shape(options.hair), families:shape(options.beardFamilies),
          styles:shape(options.beardStyles), period:options.period };
      }
      lists('english', 867);
      const rng = JSON.stringify(FB.getRngState()), uid = FB.getUidCounter();
      const before = JSON.stringify(me);
      const english867 = lists('english', 867);
      const afterRead = JSON.stringify(me);
      const english1066 = lists('english', 1066);
      const frankish867 = lists('frankish', 867);
      /* Control: with every culture, tradition and faith look record set aside
         only the general look remains, which marks nothing. */
      const records = { cultures:FBDATA.lookCultures, traditions:FBDATA.lookTraditions,
        faiths:FBDATA.lookFaiths, base:FBDATA.looks.baseCultures };
      let control;
      try {
        FBDATA.lookCultures = {}; FBDATA.lookTraditions = {}; FBDATA.lookFaiths = {};
        FBDATA.looks.baseCultures = {};
        control = lists('english', 867);
      } finally {
        FBDATA.lookCultures = records.cultures; FBDATA.lookTraditions = records.traditions;
        FBDATA.lookFaiths = records.faiths; FBDATA.looks.baseCultures = records.base;
      }
      const pure = JSON.stringify(FB.getRngState()) === rng && FB.getUidCounter() === uid &&
        before === afterRead;

      /* Every listed style can still be chosen and priced. */
      lists('english', 867);
      const options = english867.options;
      const hairChosen = options.hair.every(function (row) {
        const status = FB.barberStatus(s, me.id, { hairStyle:row.id });
        return status.code !== 'invalid_selection' && status.selection.hairStyle === row.id &&
          status.cost === FB.barberCost(s);
      });
      const stylesChosen = options.beardStyles.every(function (row) {
        const status = FB.barberStatus(s, me.id, { hairStyle:'crop', beardFamily:row.family,
          beardStyle:row.id });
        return status.code !== 'invalid_selection' && status.selection.beardStyle === row.id &&
          status.selection.beardFamily === row.family;
      });
      const familiesChosen = options.beardFamilies.every(function (row) {
        const first = options.beardStyles.filter(function (style) {
          return style.family === row.id;
        })[0];
        const status = FB.barberStatus(s, me.id, { hairStyle:'crop', beardFamily:row.id,
          beardStyle:first.id });
        return status.code !== 'invalid_selection' && status.selection.beardFamily === row.id;
      });
      s.date.year = baseYear; me.born = baseYear - 28;
      function strip(entry) {
        return { hair:entry.hair, families:entry.families, styles:entry.styles, period:entry.period };
      }
      return {
        english867:strip(english867), english1066:strip(english1066),
        frankish867:strip(frankish867), control:strip(control),
        faith:me.religion, pure:pure, hairChosen:hairChosen, stylesChosen:stylesChosen,
        familiesChosen:familiesChosen
      };
    });

    const control = result.control;
    expect(control.period).toBeNull();
    expect(control.hair.typical).toEqual([]);
    expect(control.families.typical).toEqual([]);
    expect(control.styles.typical).toEqual([]);
    expect(control.hair.ids.slice(0, 3)).toEqual(['crop', 'sidePart', 'curly']);
    expect(control.styles.ids[0]).toBe('clean');

    const english = result.english867;
    expectTypicalFirst(english.hair, control.hair.ids, ['sidePart', 'longLoose']);
    expectTypicalFirst(english.families, control.families.ids, ['beardMoustache']);
    expectTypicalFirst(english.styles, control.styles.ids,
      ['comboFullSpade', 'comboLongSpade', 'comboFullForked', 'comboLongForked']);
    expect(english.period).toEqual({ year:867, culture:'english', faith:result.faith,
      hair:'culture', beard:'culture' });

    const later = result.english1066;
    expectTypicalFirst(later.hair, control.hair.ids, ['crop', 'bowl']);
    expectTypicalFirst(later.families, control.families.ids, ['none']);
    expectTypicalFirst(later.styles, control.styles.ids, ['clean']);
    expect(later.period).toEqual({ year:1066, culture:'english', faith:result.faith,
      hair:'culture', beard:'culture' });

    const frankish = result.frankish867;
    expectTypicalFirst(frankish.hair, control.hair.ids, ['sidePart']);
    expectTypicalFirst(frankish.families, control.families.ids, ['moustache']);
    expectTypicalFirst(frankish.styles, control.styles.ids,
      ['moustacheNatural', 'moustacheHandlebar']);
    expect(frankish.period.culture).toBe('frankish');

    [english, later, frankish, control].forEach(function (entry) {
      expect(entry.hair.flags && entry.families.flags && entry.styles.flags).toBe(true);
    });
    expect(result.pure).toBe(true);
    expect(result.hairChosen).toBe(true);
    expect(result.stylesChosen).toBe(true);
    expect(result.familiesChosen).toBe(true);
  });

test('the desktop barber marks typical styles, explains them in Details and still sells any style',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:1280, height:800 });
    await startWithMod(page, testInfo, cultureMod);
    const setup = await stageProtagonist(page, { culture:'english', religion:'catholic', traits:[] });
    const names = await page.evaluate(function () {
      const s = FB.state;
      const options = FB.barberOptions(s, s.player.charId);
      FB.ui.showEquipmentModal(s.player.charId, 'close');
      return {
        culture:FB.ui._shared.cultureName(s, 'english'),
        hair:options.hair.map(function (row) { return row.id; }),
        families:options.beardFamilies.map(function (row) { return row.id; }),
        gold:s.player.gold
      };
    });
    expect(setup.year).toBe(867);
    expect(setup.blocked).toBeNull();
    await page.getByRole('button', { name:'Visit Barber…', exact:true }).click();
    await expect(page.getByRole('heading', { name:/Visit Barber for/ })).toBeVisible();

    const hairOrder = await page.locator('[data-barber-hair]').evaluateAll(function (els) {
      return els.map(function (el) { return el.getAttribute('data-barber-hair'); });
    });
    expect(hairOrder).toEqual(names.hair);
    expect(hairOrder.slice(0, 2)).toEqual(['sidePart', 'longLoose']);
    const familyOrder = await page.locator('[data-barber-beard-family]').evaluateAll(function (els) {
      return els.map(function (el) { return el.getAttribute('data-barber-beard-family'); });
    });
    expect(familyOrder).toEqual(names.families);
    await expect(page.locator('[data-barber-hair][data-barber-typical="true"]')).toHaveCount(2);
    await expect(page.locator('[data-barber-hair="longLoose"] .barber-choice-mark'))
      .toHaveText('Typical');
    await expect(page.locator('[data-barber-hair="crop"] .barber-choice-mark')).toHaveCount(0);
    await expect(page.locator('[data-barber-beard-family][data-barber-typical="true"]'))
      .toHaveCount(1);
    await expect(page.locator('[data-barber-beard-style][data-barber-typical="true"]'))
      .toHaveCount(4);
    await expect(page.locator('[data-barber-period-details]')).toHaveCount(3);

    /* Details: hover and keyboard focus open the side tooltip; the ? stays hidden. */
    const tip = page.locator('#tooltip');
    const hairHead = page.locator('[data-barber-period-details="hair"]');
    await expect(hairHead.locator('.settcard-info')).toBeHidden();
    await hairHead.locator('h4').hover();
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Typical styles');
    await expect(tip).toContainText('common in ' + names.culture + ' grooming around 867');
    await expect(tip).toContainText('Every style stays available at the same price.');
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();
    await hairHead.focus();
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Typical styles');
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-barber-hair="sidePart"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-barber-hair="sidePart"]'))
      .toHaveAttribute('aria-pressed', 'true');

    /* A style that is not typical is bought through the unchanged paid flow. */
    await page.locator('[data-barber-hair="crop"]').click();
    await page.locator('[data-barber-beard-family="sideburns"]').click();
    await page.locator('[data-barber-beard-style="sideburnsChops"]').click();
    await page.getByRole('button', { name:'Pay and apply', exact:true }).click();
    await expect(page.getByRole('heading', { name:/Equipment for/ })).toBeVisible();
    const applied = await page.evaluate(function (id) {
      const s = FB.state, options = FB.barberOptions(s, id);
      return { appearance:s.chars[id].appearance, gold:s.player.gold,
        current:options.current, overridden:options.beardOverridden,
        first:options.hair[0].id };
    }, setup.id);
    expect(applied.appearance).toEqual({ hairStyle:'crop', beardKind:'short', beardCut:'sideburns' });
    expect(applied.gold).toBe(names.gold - setup.cost);
    expect(applied.current).toMatchObject({ hairStyle:'crop', beardFamily:'sideburns',
      beardStyle:'sideburnsChops' });
    expect(applied.overridden).toBe(true);
    expect(applied.first).toBe('sidePart');

    /* Reopening keeps the period order and shows the saved choice as current. */
    await page.getByRole('button', { name:'Visit Barber…', exact:true }).click();
    await expect(page.locator('[data-barber-hair]').first()).toHaveAttribute('data-barber-hair', 'sidePart');
    await expect(page.locator('[data-barber-hair="crop"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-barber-beard-style="sideburnsChops"]'))
      .toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name:'Back', exact:true }).click();
    await expect(page.getByRole('heading', { name:/Equipment for/ })).toBeVisible();
    expect(await page.evaluate(function (id) {
      return FB.state.chars[id].appearance;
    }, setup.id)).toEqual(applied.appearance);
  });

test('a winning faith look orders the phone barber, whose ? and cycling show the marks',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:390, height:700 });
    await startWithMod(page, testInfo, faithMod);
    await stageProtagonist(page, { culture:'english', religion:'catholic', traits:['zealous'] });
    const staged = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const options = FB.barberOptions(s, me.id);
      me.religion = 'sunni';
      const other = FB.barberOptions(s, me.id);
      me.religion = 'catholic';
      /* Save the last listed hair so Next wraps to the first, typical, style. */
      const last = options.hair[options.hair.length - 1].id;
      me.appearance = { hairStyle:last };
      FB.ui.showEquipmentModal(me.id, 'close');
      return {
        period:options.period,
        hair:options.hair.map(function (row) { return row.id; }),
        typicalHair:options.hair.filter(function (row) { return row.typical; })
          .map(function (row) { return row.id; }),
        families:options.beardFamilies.filter(function (row) { return row.typical; })
          .map(function (row) { return row.id; }),
        styles:options.beardStyles.filter(function (row) { return row.typical; })
          .map(function (row) { return row.id; }),
        /* A faith without a look record leaves the lists to the culture side. */
        otherFollowsFaith:!!other.period &&
          (other.period.hair === 'faith' || other.period.beard === 'faith'),
        faithName:FB.ui._shared.religionName(s, 'catholic')
      };
    });
    expect(staged.period).toMatchObject({ year:867, faith:'catholic', hair:'faith', beard:'faith' });
    expect(staged.typicalHair).toEqual(['tiedBack']);
    expect(staged.hair[0]).toBe('tiedBack');
    expect(staged.families).toEqual(['beardMoustache']);
    expect(staged.styles).toEqual(['comboFullSquare']);
    expect(staged.otherFollowsFaith).toBe(false);

    await page.getByRole('button', { name:'Visit Barber…', exact:true }).click();
    await expect(page.locator('.barber-cycle').first()).toBeVisible();

    /* The ? disclosure toggles the same Details inline; no hover tooltip. */
    const info = page.locator('[data-barber-period-details="hair"] .settcard-info');
    await expect(info).toBeVisible();
    const box = await info.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('#barber-period-hair')).toBeHidden();
    await info.click();
    await expect(info).toHaveAttribute('aria-expanded', 'true');
    const details = page.locator('#barber-period-hair');
    await expect(details).toBeVisible();
    await expect(details).toContainText('follow ' + staged.faithName + ' custom around 867');
    await expect(details).toContainText('They are listed first.');
    await expect(page.locator('#tooltip')).toBeHidden();
    await info.click();
    await expect(details).toBeHidden();

    /* Cycling follows the listed order: the saved last style wraps to the typical first. */
    const hairCurrent = page.locator('[data-barber-current="hair"]');
    await expect(hairCurrent.locator('.barber-choice-mark')).toHaveCount(0);
    await page.getByRole('button', { name:'Next Hair', exact:true }).click();
    await expect(hairCurrent).toContainText('Tied back');
    await expect(hairCurrent.locator('.barber-choice-mark')).toHaveText('Typical');
    await page.getByRole('button', { name:'Next Hair', exact:true }).click();
    await expect(hairCurrent).toContainText('Close crop');
    await expect(hairCurrent.locator('.barber-choice-mark')).toHaveCount(0);

    /* Choosing a family selects its first listed style, the typical one. */
    const familyCurrent = page.locator('[data-barber-current="beard-family"]');
    const styleCurrent = page.locator('[data-barber-current="beard-style"]');
    await page.getByRole('button', { name:'Next Facial hair', exact:true }).click();
    for (let i = 0; i < 8; i++) {
      if ((await familyCurrent.textContent()).indexOf('Beard + moustache') === 0) break;
      await page.getByRole('button', { name:'Previous Facial hair', exact:true }).click();
    }
    await expect(familyCurrent).toContainText('Beard + moustache');
    await expect(familyCurrent.locator('.barber-choice-mark')).toHaveText('Typical');
    await expect(styleCurrent).toContainText('Full square');
    await expect(styleCurrent.locator('.barber-choice-mark')).toHaveText('Typical');
    await page.getByRole('button', { name:'Next Facial hair style', exact:true }).click();
    await expect(styleCurrent.locator('.barber-choice-mark')).toHaveCount(0);
  });
