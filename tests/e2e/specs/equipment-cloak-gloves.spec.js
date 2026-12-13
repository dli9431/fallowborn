'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/items.js',
  'js/mods.js',
  'js/save.js',
  'js/portrait.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'css/style.css',
  'data/figure_kinds.js',
  'data/technology.js',
  'data/map_data.js',
  'data/items_east.js',
  'data/items_south.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* Two independent imported configurations: a travelling steward's cloak and
   hawking glove, and a mounted court's mantle, cape, gauntlets and mittens. */
const AUTHORING = path.join(__dirname, '..', 'fixtures', 'authoring');
const TRAVEL = fs.readFileSync(path.join(AUTHORING, 'equipment-cloak-gloves-travel.json'), 'utf8');
const COURT = fs.readFileSync(path.join(AUTHORING, 'equipment-cloak-gloves-court.json'), 'utf8');
const SLOTS = ['head', 'neck', 'cloak', 'body', 'waist', 'gloves', 'feet', 'leftHand', 'rightHand', 'ring'];
/* The shipped cloaks and mantles that moved from the body slot, with the
   cloak kind each now declares and the effects each keeps. */
const MOVED = {
  wool_cloak:['pinnedCloak', { health:0.001 }, { health:0.001 }],
  fur_mantle:['furMantle', { prestige:0.5 }, { prestige:0.5 }],
  armenian_red_cloak:['pinnedCloak', { prestige:1 }, { prestige:0.5 }],
  berber_burnous:['hoodedCloak', { health:0.002 }, { health:0.001 }]
};

async function loadSave(page, text) {
  await page.evaluate(function (source) {
    window.__cloakSaveLoaded = false;
    FB.game.lastLoadError = null;
    const accepted = FB.game.loadData(JSON.parse(source), function () {
      FB.game.setPaused(true);
      window.__cloakSaveLoaded = true;
    });
    if (accepted === false) throw new Error('The cloak and gloves test save was rejected.');
  }, text);
  await page.waitForFunction(function () {
    if (FB.game.lastLoadError) throw FB.game.lastLoadError;
    return window.__cloakSaveLoaded;
  });
}

async function loadoutOf(page, cid) {
  return page.evaluate(function (id) {
    return JSON.parse(JSON.stringify(FB.loadoutOf(FB.state, id)));
  }, cid);
}

function slotButton(page, slot) {
  return page.locator('#gm-body .equip-grid [data-equip-slot="' + slot + '"]');
}

async function equipThroughSheet(page, slot, ref) {
  await slotButton(page, slot).click();
  const picker = page.locator('#equip-picker-overlay');
  await expect(picker).toBeVisible();
  await picker.locator('[data-equip-ref="' + ref + '"]').click();
  await expect(picker).toHaveCount(0);
}

async function unequipThroughSheet(page, slot) {
  await slotButton(page, slot).click();
  const picker = page.locator('#equip-picker-overlay');
  await expect(picker).toBeVisible();
  await picker.locator('#equip-empty').click();
  await expect(picker).toHaveCount(0);
}

/* Equips and then empties both new slots through the sheet's own controls. */
async function cycleBothSlots(page, setup) {
  await equipThroughSheet(page, 'cloak', setup.cloak);
  await expect(page.getByRole('button', { name:'Cloak: Plain Travelling Cloak', exact:true }))
    .toBeVisible();
  await equipThroughSheet(page, 'gloves', setup.gloves);
  await expect(page.getByRole('button', { name:'Gloves: Plain Hawking Glove', exact:true }))
    .toBeVisible();
  const worn = await loadoutOf(page, setup.cid);
  expect(worn.cloak).toBe(setup.cloak);
  expect(worn.gloves).toBe(setup.gloves);

  await unequipThroughSheet(page, 'cloak');
  await expect(page.getByRole('button', { name:'Cloak: Empty', exact:true })).toBeVisible();
  await unequipThroughSheet(page, 'gloves');
  await expect(page.getByRole('button', { name:'Gloves: Empty', exact:true })).toBeVisible();
  const emptied = await loadoutOf(page, setup.cid);
  expect(emptied.cloak).toBeUndefined();
  expect(emptied.gloves).toBeUndefined();
  expect(await page.evaluate(function (refs) {
    const s = FB.state;
    return refs.map(function (ref) {
      return [FB.itemAssignment(s, ref), FB.itemList(s).indexOf(ref) >= 0];
    });
  }, [setup.cloak, setup.gloves])).toEqual([[null, true], [null, true]]);
}

test('the equipment sheet equips and empties the cloak and gloves slots at desktop and mobile widths',
  async function ({ page }, testInfo) {
    await page.setViewportSize({ width:1280, height:800 });
    await openGameWithMods(page, testInfo, [TRAVEL]);
    await startDeterministicGame(page);
    const setup = await page.evaluate(function () {
      const s = FB.state, cid = s.player.charId;
      FB.game.setPaused(true);
      const cloak = FB.grantItem(s, 'cg_travel_cloak', { quality:'plain', visualSeed:301 });
      const gloves = FB.grantItem(s, 'cg_travel_hawking_glove', { quality:'plain', visualSeed:302 });
      FB.ui.showEquipmentModal(cid, 'close');
      return { cid:cid, cloak:cloak, gloves:gloves };
    });
    expect(setup.cloak).toBeTruthy();
    expect(setup.gloves).toBeTruthy();

    // Ten slots in the contract's display order.
    const slots = page.locator('#gm-body .equip-grid [data-equip-slot]');
    await expect(slots).toHaveCount(10);
    expect(await slots.evaluateAll(function (nodes) {
      return nodes.map(function (node) { return node.getAttribute('data-equip-slot'); });
    })).toEqual(SLOTS);
    const cloakSlot = page.getByRole('button', { name:'Cloak: Empty', exact:true });
    await expect(cloakSlot).toBeVisible();
    await expect(page.getByRole('button', { name:'Gloves: Empty', exact:true })).toBeVisible();

    // Roomy layouts show a slot's Details in the side tooltip.
    const tooltip = page.locator('#tooltip');
    await cloakSlot.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('Cloak');
    await expect(tooltip).toContainText('Empty slot.');
    await page.mouse.move(0, 0);

    await cycleBothSlots(page, setup);

    // Compact layouts keep two even columns and a ? disclosure on every slot.
    await page.setViewportSize({ width:390, height:740 });
    await expect(page.locator('#gm-body .equip-slot-info')).toHaveCount(10);
    const cloakCard = slotButton(page, 'cloak').locator('xpath=../..');
    const info = cloakCard.locator('.equip-slot-info');
    await expect(info).toBeVisible();
    await info.click();
    await expect(info).toHaveAttribute('aria-expanded', 'true');
    await expect(cloakCard.locator('.equip-slot-details')).toBeVisible();
    await expect(cloakCard.locator('.equip-slot-details')).toContainText('Cloak');
    await expect(cloakCard.locator('.equip-slot-details')).toContainText('Empty slot.');
    await info.click();
    await expect(info).toHaveAttribute('aria-expanded', 'false');
    const layout = await page.locator('#gm-body .equip-grid').evaluate(function (grid) {
      const cards = grid.querySelectorAll('.equip-slot-card');
      function box(i) { return cards[i].getBoundingClientRect(); }
      const cloak = box(2), body = box(3), waist = box(4), gloves = box(5);
      return {
        cards:cards.length,
        cloakRow:Math.abs(cloak.top - body.top) < 1 && cloak.right <= body.left + 1,
        glovesRow:Math.abs(waist.top - gloves.top) < 1 && waist.right <= gloves.left + 1,
        evenWidths:Math.abs(cloak.width - gloves.width) < 1 && Math.abs(body.width - waist.width) < 1,
        fits:grid.scrollWidth <= grid.clientWidth + 1,
        targets:Math.min(cloak.height, gloves.height) >= 44
      };
    });
    expect(layout).toEqual({ cards:10, cloakRow:true, glovesRow:true, evenWidths:true, fits:true,
      targets:true });

    await cycleBothSlots(page, setup);

    // Equip Best fills both slots from the armory.
    await page.locator('#equipment-best').click();
    await expect(page.locator('#toasts')).toContainText('Best available equipment applied to');
    await expect(page.getByRole('button', { name:'Cloak: Plain Travelling Cloak', exact:true }))
      .toBeVisible();
    await expect(page.getByRole('button', { name:'Gloves: Plain Hawking Glove', exact:true }))
      .toBeVisible();
    const best = await loadoutOf(page, setup.cid);
    expect(best.cloak).toBe(setup.cloak);
    expect(best.gloves).toBe(setup.gloves);
  });

test('Equip Best and household outfitting fill both slots from a second imported mod that refuses bad slot data',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [COURT]);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, head = s.chars[s.player.charId];
      FB.game.setPaused(true);
      const spouse = FB.makeCharacter(s, {
        name:'Osric', sex:'m', culture:head.culture, religion:head.religion,
        born:s.date.year - 30, dyn:head.dyn, role:'spouse', traits:[]
      });
      spouse.health = 8;
      head.spouseId = spouse.id;
      spouse.spouseId = head.id;
      function grant(id, seed) { return FB.grantItem(s, id, { quality:'plain', visualSeed:seed }); }
      const refs = {
        mantle:grant('cg_court_fur_mantle', 401), cape:grant('cg_court_cape', 402),
        gauntlets:grant('cg_court_gauntlets', 403), mittens:grant('cg_court_mittens', 404)
      };
      const out = { refs:refs };

      // The imported gloves item joins the catalogue in its own slot.
      const gauntlets = FBDATA.items.cg_court_gauntlets;
      out.imported = {
        count:FB.mods.count(), slot:gauntlets.slot, kind:gauntlets.art.kind,
        fault:FB.itemSlotFault(gauntlets), mantle:FB.itemSlotFault(FBDATA.items.cg_court_fur_mantle),
        // A cloak kind may still dress a body item, painted at the cloak layer.
        layeredBody:FB.itemSlotFault({ slot:'body', art:{ kind:'furMantle' } }),
        glovesOnFeet:FB.itemSlotFault({ slot:'feet', art:{ kind:'mittens' } }),
        catalogue:FB.validateItemPresentation().filter(function (message) {
          return message.indexOf('cg_court_') >= 0;
        })
      };

      // Equip Best for the head: power first, then value; no RNG.
      const rng = JSON.stringify(FB.getRngState());
      const mar = FB.itemBonus(s, 'mar', head.id), prestige = FB.itemBonus(s, 'prestige', head.id);
      const preview = FB.equipBestPreview(s, head.id);
      out.preview = { ok:preview.ok, cloak:preview.loadout.cloak, gloves:preview.loadout.gloves };
      out.applied = FB.applyEquipBest(s, preview).ok;
      const worn = FB.loadoutOf(s, head.id);
      out.head = { cloak:worn.cloak, gloves:worn.gloves };
      out.bonus = { mar:FB.itemBonus(s, 'mar', head.id) - mar,
        prestige:FB.itemBonus(s, 'prestige', head.id) - prestige };

      // Automatic outfitting of another managed wearer respects reservations.
      FB.setProtected(s, 'equipmentItem', refs.mantle, true);
      FB.setProtected(s, 'equipmentItem', refs.gauntlets, true);
      FB.autoEquipBest(s, spouse.id);
      const spouseWorn = FB.loadoutOf(s, spouse.id), kept = FB.loadoutOf(s, head.id);
      out.spouse = { cloak:spouseWorn.cloak, gloves:spouseWorn.gloves };
      out.kept = { cloak:kept.cloak, gloves:kept.gloves };
      out.rngSame = JSON.stringify(FB.getRngState()) === rng;

      // The death snapshot and its labels carry both slots.
      const snap = FB.snapshotLoadout(s, head.id);
      out.snapshot = {
        cloak:snap.cloak && snap.cloak.defId, gloves:snap.gloves && snap.gloves.defId,
        slots:[FB.resolveItemSnapshot(snap.cloak).slot, FB.resolveItemSnapshot(snap.gloves).slot],
        labels:[FB.ui._shared.itemSlotLabel('cloak'), FB.ui._shared.itemSlotLabel('gloves')]
      };
      // The figure reads both slots; the bust reads the cloak only.
      function key(frame, loadout) {
        return FB.characterVisualKey(s, head, { frame:frame, loadout:loadout });
      }
      const bare = { figure:key('figure', {}), bust:key('bust', {}) };
      out.keys = {
        figureCloak:key('figure', { cloak:snap.cloak }) !== bare.figure,
        figureGloves:key('figure', { gloves:snap.gloves }) !== bare.figure,
        bustCloak:key('bust', { cloak:snap.cloak }) !== bare.bust,
        bustGloves:key('bust', { gloves:snap.gloves }) === bare.bust
      };

      const review = FBDATA.techImpactReviews.features.equipment_cloak_gloves_slots;
      out.review = { mode:review && review.mode,
        errors:FB.validateTechnologyData().filter(function (error) {
          return error.indexOf('equipment_cloak_gloves_slots') >= 0;
        }) };

      // Bad slot data is refused before anything changes.
      function probe(slot, art, extra) {
        return Object.assign({ name:'Probe', icon:'🧤', rarity:'common', value:3, unique:false,
          eventOnly:true, slot:slot, ageMin:6, fx:{ ste:1 }, art:art, desc:'A probe.' }, extra || {});
      }
      const candidates = [
        { items:{ cg_probe_gloves:probe('gloves', { kind:'jack', leathers:['#6b5a44'] }) } },
        { items:{ cg_probe_body:probe('body', { kind:'gauntlets', metals:['#8a9090'] }) } },
        { items:{ cg_probe_cloak:probe('cloak', { kind:'pinnedCloak', cloths:['#6e5a40'] },
          { artEras:{ late_antique:{ kind:'mail' } } }) } },
        { figureKinds:{ gauntlets:{ layer:'gloves', slot:'cloak', name:'Gauntlets', fallback:'none',
          silhouette:{ length:'wrist', sleeves:'none', opening:'none', closure:'none' } } } }
      ];
      function snapshot() {
        return [JSON.stringify(FBDATA), JSON.stringify(FB.getRngState()), FB.getUidCounter(),
          FB.mods.count(), JSON.stringify(s.player.loadouts)].join('|');
      }
      const before = snapshot();
      out.rejected = candidates.map(function (candidate) { return FB.mods.validate(candidate); });
      out.pure = snapshot() === before;
      return out;
    });

    expect(result.imported).toEqual({ count:1, slot:'gloves', kind:'gauntlets', fault:null,
      mantle:null, layeredBody:null,
      glovesOnFeet:'Art kind mittens is worn in the gloves slot, not the feet slot.', catalogue:[] });

    expect(result.preview).toEqual({ ok:true, cloak:result.refs.mantle, gloves:result.refs.gauntlets });
    expect(result.applied).toBe(true);
    expect(result.head).toEqual({ cloak:result.refs.mantle, gloves:result.refs.gauntlets });
    expect(result.bonus).toEqual({ mar:1, prestige:1 });
    expect(result.spouse).toEqual({ cloak:result.refs.cape, gloves:result.refs.mittens });
    expect(result.kept).toEqual({ cloak:result.refs.mantle, gloves:result.refs.gauntlets });
    expect(result.rngSame).toBe(true);

    expect(result.snapshot).toEqual({ cloak:'cg_court_fur_mantle', gloves:'cg_court_gauntlets',
      slots:['cloak', 'gloves'], labels:['Cloak', 'Gloves'] });
    expect(result.keys).toEqual({ figureCloak:true, figureGloves:true, bustCloak:true,
      bustGloves:true });
    expect(result.review).toEqual({ mode:'none', errors:[] });

    const expected = [
      /items\.cg_probe_gloves An item worn in the gloves slot needs an art kind declared for that slot\./,
      /items\.cg_probe_body Art kind gauntlets is worn in the gloves slot, not the body slot\./,
      /items\.cg_probe_cloak An item worn in the cloak slot needs an art kind declared for that slot\./,
      /* Redeclaring the gauntlets kind for the cloak slot refuses the first
         item that wears it in the gloves slot: the shipped West plate
         gauntlets (data/items_west.js), checked before the imported pair. */
      /items\.plate_gauntlets An item worn in the gloves slot needs an art kind declared for that slot\./
    ];
    expect(result.rejected.length).toBe(expected.length);
    result.rejected.forEach(function (messages, index) {
      expect(messages.length, 'candidate ' + index).toBe(1);
      expect(messages[0], 'candidate ' + index).toMatch(expected[index]);
    });
    expect(result.pure).toBe(true);
  });

test('a save from before the cloak slot loads its worn cloak into the cloak slot and re-saves unchanged',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [TRAVEL]);
    await startDeterministicGame(page);
    const staged = await page.evaluate(function () {
      const s = FB.state, head = s.chars[s.player.charId];
      FB.game.setPaused(true);
      const spouse = FB.makeCharacter(s, {
        name:'Osric', sex:'m', culture:head.culture, religion:head.religion,
        born:s.date.year - 30, dyn:head.dyn, role:'spouse', traits:[]
      });
      spouse.health = 8;
      head.spouseId = spouse.id;
      spouse.spouseId = head.id;
      function grant(id, seed) { return FB.grantItem(s, id, { quality:'plain', visualSeed:seed }); }
      const refs = {
        headCloak:grant('cg_travel_cloak', 501), spareCloak:grant('cg_travel_cloak', 502),
        spouseCloak:grant('cg_travel_cloak', 503), glove:grant('cg_travel_hawking_glove', 504),
        seax:grant('keen_seax', 505)
      };
      FB.unequipItem(s, head.id, 'body');
      FB.equipItem(s, head.id, 'cloak', refs.headCloak);
      FB.equipItem(s, head.id, 'rightHand', refs.seax);
      FB.equipItem(s, spouse.id, 'cloak', refs.spouseCloak);
      FB.equipItem(s, spouse.id, 'gloves', refs.glove);
      const expected = JSON.parse(JSON.stringify(s.player.loadouts));
      const data = JSON.parse(FB.save.serialize());
      const loadouts = data.state.player.loadouts;
      /* Before the cloak slot a cloak was body gear: the head's saved loadout
         holds the cloak in the body slot and names no cloak slot. */
      loadouts[head.id].body = loadouts[head.id].cloak;
      delete loadouts[head.id].cloak;
      /* A body cloak on a wearer whose cloak slot is already taken. */
      loadouts[spouse.id].body = refs.spareCloak;
      return {
        text:JSON.stringify(data), refs:refs, headId:head.id, spouseId:spouse.id,
        expected:expected, saved:JSON.parse(JSON.stringify(loadouts))
      };
    });
    expect(staged.saved[staged.headId].body).toBe(staged.refs.headCloak);
    expect(staged.saved[staged.headId].cloak).toBeUndefined();
    expect(staged.saved[staged.spouseId].body).toBe(staged.refs.spareCloak);
    expect(staged.expected[staged.headId].cloak).toBe(staged.refs.headCloak);
    expect(staged.expected[staged.headId].body).toBeUndefined();

    await loadSave(page, staged.text);
    const loaded = await page.evaluate(function (input) {
      const s = FB.state;
      FB.ui.showEquipmentModal(input.headId, 'close');
      return {
        loadouts:JSON.parse(JSON.stringify(s.player.loadouts)),
        spare:[FB.itemAssignment(s, input.refs.spareCloak), FB.itemList(s).indexOf(input.refs.spareCloak) >= 0],
        text:FB.save.serialize()
      };
    }, staged);
    expect(loaded.loadouts[staged.headId]).toEqual(staged.expected[staged.headId]);
    expect(loaded.loadouts[staged.spouseId]).toEqual(staged.expected[staged.spouseId]);
    expect(loaded.spare).toEqual([null, true]);
    await expect(page.getByRole('button', { name:'Cloak: Plain Travelling Cloak', exact:true }))
      .toBeVisible();
    await expect(page.getByRole('button', { name:'Body: Empty', exact:true })).toBeVisible();

    // The migrated save re-saves and reloads with the same content.
    await loadSave(page, loaded.text);
    const again = await page.evaluate(function () {
      return { text:FB.save.serialize(),
        loadouts:JSON.parse(JSON.stringify(FB.state.player.loadouts)) };
    });
    const first = JSON.parse(loaded.text), second = JSON.parse(again.text);
    expect(again.loadouts).toEqual(loaded.loadouts);
    expect(second.state.player.loadouts).toEqual(first.state.player.loadouts);
    expect(second.state.player.items).toEqual(first.state.player.items);
    expect(second.state.itemInstances).toEqual(first.state.itemInstances);
    expect(second.rng).toEqual(first.rng);
    expect(second.uid).toBe(first.uid);
  });

test('a save wearing the shipped wool cloak as body gear loads it into the cloak slot and re-saves unchanged',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const staged = await page.evaluate(function (moved) {
      const s = FB.state, head = s.chars[s.player.charId];
      FB.game.setPaused(true);
      // The shipped cloaks and mantles are cloak-slot gear with their old effects.
      const definitions = {};
      Object.keys(moved).forEach(function (id) {
        const def = FBDATA.items[id];
        definitions[id] = [def.slot, def.art.kind, def.fx, def.qualityFx, FB.itemSlotFault(def)];
      });
      const catalogue = FB.validateItemPresentation().filter(function (message) {
        return Object.keys(moved).some(function (id) { return message.indexOf(id) >= 0; });
      });
      const cloak = FB.grantItem(s, 'wool_cloak', { quality:'plain', visualSeed:601 });
      FB.unequipItem(s, head.id, 'body');
      const equipped = FB.equipItem(s, head.id, 'cloak', cloak).ok;
      const health = FB.itemBonus(s, 'health', head.id);
      const expected = JSON.parse(JSON.stringify(s.player.loadouts));
      const data = JSON.parse(FB.save.serialize());
      const loadout = data.state.player.loadouts[head.id];
      /* Before the move the wool cloak was body gear: the saved loadout holds
         it in the body slot and names no cloak slot. */
      loadout.body = loadout.cloak;
      delete loadout.cloak;
      return {
        definitions:definitions, catalogue:catalogue, equipped:equipped, health:health,
        text:JSON.stringify(data), cloak:cloak, headId:head.id, expected:expected,
        saved:JSON.parse(JSON.stringify(loadout))
      };
    }, MOVED);
    const expectedDefinitions = {};
    Object.keys(MOVED).forEach(function (id) {
      expectedDefinitions[id] = ['cloak', MOVED[id][0], MOVED[id][1], MOVED[id][2], null];
    });
    expect(staged.definitions).toEqual(expectedDefinitions);
    expect(staged.catalogue).toEqual([]);
    expect(staged.equipped).toBe(true);
    expect(staged.saved.body).toBe(staged.cloak);
    expect(staged.saved.cloak).toBeUndefined();
    expect(staged.expected[staged.headId].cloak).toBe(staged.cloak);
    expect(staged.expected[staged.headId].body).toBeUndefined();

    await loadSave(page, staged.text);
    const loaded = await page.evaluate(function (input) {
      const s = FB.state;
      FB.ui.showEquipmentModal(input.headId, 'close');
      return {
        loadouts:JSON.parse(JSON.stringify(s.player.loadouts)),
        owned:FB.itemList(s).indexOf(input.cloak) >= 0,
        health:FB.itemBonus(s, 'health', input.headId),
        text:FB.save.serialize()
      };
    }, staged);
    expect(loaded.loadouts[staged.headId]).toEqual(staged.expected[staged.headId]);
    expect(loaded.owned).toBe(true);
    expect(loaded.health).toBe(staged.health);
    await expect(page.getByRole('button', { name:'Cloak: Plain Wool Cloak', exact:true })).toBeVisible();
    await expect(page.getByRole('button', { name:'Body: Empty', exact:true })).toBeVisible();

    // The migrated save re-saves and reloads with the same content.
    await loadSave(page, loaded.text);
    const again = await page.evaluate(function () {
      return { text:FB.save.serialize(),
        loadouts:JSON.parse(JSON.stringify(FB.state.player.loadouts)) };
    });
    const first = JSON.parse(loaded.text), second = JSON.parse(again.text);
    expect(again.loadouts).toEqual(loaded.loadouts);
    expect(second.state.player.loadouts).toEqual(first.state.player.loadouts);
    expect(second.state.player.items).toEqual(first.state.player.items);
    expect(second.state.itemInstances).toEqual(first.state.itemInstances);
    expect(second.rng).toEqual(first.rng);
    expect(second.uid).toBe(first.uid);
  });
