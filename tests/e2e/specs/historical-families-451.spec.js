'use strict';
/* Spring 451 historical families: Attila (mobilePrincipal) and Aetius
   (existingPerson in the western court). Both open on the start character
   in place with their attested dead ancestors, living kin and household
   boundaries intact across save and restore. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js',
  'js/model.js', 'js/ui_panels.js', 'js/save.js', 'js/save_v4.js',
  'data/bookmark_451_scaffold_b.js', 'data/bookmark_451_governments.js', 'data/starts_451.js'
]);

test.describe.configure({ mode:'parallel' });

async function installFamilyProbe(page) {
  await page.evaluate(function () {
    window.__familyProbe = [];
    ['adoptStartFamily', 'adoptStartingPerson'].forEach(function (name) {
      const original = FB[name];
      FB[name] = function () {
        const before = [FB.getRngState() >>> 0, FB.getUidCounter()];
        const result = original.apply(this, arguments);
        window.__familyProbe.push({ name:name, result:result,
          same:JSON.stringify(before) === JSON.stringify([FB.getRngState() >>> 0, FB.getUidCounter()]) });
        return result;
      };
    });
  });
}

async function beginAttilaStart(page) {
  const code = await page.evaluate(function () {
    FBDATA.bookmarks['451'].hidden = false;
    FB.startProgression.noteTier(3);
    const sc = FBDATA.startScenarios.find(function (row) { return row.id === 'attila_451'; });
    sc.hidden = false;
    return 'HF451-451-attila_451-sirmium-m-Attila-standard-0-hunnic_451.hunnic_court_practices_451';
  });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () { FB.game.setPaused(true); });
}

async function roundTrip(page) {
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
}

test('451 historical starts validate purely and keep preset prose aligned with the declared families', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  const check = await page.evaluate(function () {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const bm = FB.bookmark('451');
    const attila = FBDATA.startScenarios.find(function (row) { return row.id === 'attila_451'; });
    const aetius = FBDATA.startScenarios.find(function (row) { return row.id === 'aetius_451'; });
    const italy = bm.realms.find(function (r) { return r.id === 'italy'; });
    return {
      bookmarkFaults:FB.validateBookmark(bm),
      attilaFamilyFaults:FB.startFamilyFaults(attila, bm),
      attilaReport:FB.startRuntimeReport(attila, bm),
      aetiusReport:FB.startRuntimeReport(aetius, bm),
      aetiusProfile:!!FB.existingPersonStartProfile(aetius, bm),
      attilaDesc:attila.familyPresets.standard.desc,
      aetiusDesc:aetius.familyPresets.standard.desc,
      italyIds:italy.royalCourt.members.map(function (m) { return m.id; }),
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter()
    };
  });
  expect(check.bookmarkFaults).toEqual([]);
  expect(check.attilaFamilyFaults).toEqual([]);
  expect(check.attilaReport).toMatchObject({ valid:true });
  expect(check.aetiusReport).toMatchObject({ valid:true });
  expect(check.aetiusProfile).toBe(true);
  expect(check.attilaDesc).toContain('Ellac');
  expect(check.attilaDesc).toContain('Mundzuk');
  expect(check.attilaDesc).toContain('Oebarsius');
  expect(check.aetiusDesc).toContain('Pelagia');
  expect(check.aetiusDesc).toContain('Carpilio');
  expect(check.aetiusDesc).toContain('Gaudentius');
  expect(check.italyIds).toEqual(['eudoxia', 'eudocia', 'placidia', 'aetius_father', 'aetius', 'pelagia', 'carpilio', 'gaudentius_son']);
  expect(check.pure).toBe(true);
});

test('Attila opens in place inside the Mundzuk family tree with his uncle outside the household', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await beginAttilaStart(page);

  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const grandfather = s.chars.kin_attila_451_mundzuk_father;
      const mundzuk = s.chars.kin_attila_451_mundzuk;
      const octar = s.chars.kin_attila_451_octar;
      const rua = s.chars.kin_attila_451_rua;
      const oebarsius = s.chars.kin_attila_451_oebarsius;
      const bleda = s.chars.kin_attila_451_bleda;
      const ellac = s.chars.kin_attila_451_ellac;
      const dengizich = s.chars.kin_attila_451_dengizich;
      const ernak = s.chars.kin_attila_451_ernak;
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      return {
        me:[me.id === s.bookmarkSetup.actors.attila_451, me.name, me.fatherId],
        founder:[s.player.houseFounderId, FB.houseLineDepthOf(s, me)],
        grandfather:grandfather && [grandfather.dead, grandfather.generated],
        mundzuk:mundzuk && [mundzuk.name, mundzuk.dead, mundzuk.died, mundzuk.fatherId],
        octar:octar && [octar.name, octar.dead, octar.died, octar.fatherId],
        rua:rua && [rua.name, rua.dead, rua.died, rua.fatherId],
        oebarsius:oebarsius && [oebarsius.name, oebarsius.dead, oebarsius.fatherId,
          FB.isHouseholdCharacter(s, oebarsius.id), FB.characterResidence(s, oebarsius)],
        bleda:bleda && [bleda.name, bleda.dead, bleda.died, bleda.fatherId],
        sons:[ellac, dengizich, ernak].map(function (c) {
          return c && [c.name, c.dead, c.fatherId === me.id, FB.isHouseholdCharacter(s, c.id)];
        }),
        inTree:[grandfather, mundzuk, octar, rua, oebarsius, bleda, ellac, dengizich, ernak].every(function (c) {
          return c && treeIds.indexOf(c.id) >= 0;
        })
      };
    });
  };

  const opened = await facts();
  expect(opened).toEqual({
    me:[true, 'Attila', 'kin_attila_451_mundzuk'],
    founder:['kin_attila_451_mundzuk', 2],
    grandfather:[true, true],
    mundzuk:['Mundzuk', true, 430, 'kin_attila_451_mundzuk_father'],
    octar:['Octar', true, 430, 'kin_attila_451_mundzuk_father'],
    rua:['Rua', true, 434, 'kin_attila_451_mundzuk_father'],
    oebarsius:['Oebarsius', false, 'kin_attila_451_mundzuk_father', false, 'szekesfehervar'],
    bleda:['Bleda', true, 445, 'kin_attila_451_mundzuk'],
    sons:[
      ['Ellac', false, true, true],
      ['Dengizich', false, true, true],
      ['Ernak', false, true, true]
    ],
    inTree:true
  });
  expect(await page.evaluate(function () { return window.__familyProbe; })).toEqual([
    { name:'adoptStartFamily', result:true, same:true }
  ]);

  await page.evaluate(function () { FB.ui.showFamilyTree(); });
  const tree = page.locator('.family-tree-primary');
  await expect(tree).toBeVisible();
  const meId = await page.evaluate(function () { return FB.state.player.charId; });
  await expect(tree.locator('.ftchip.me[data-cid="' + meId + '"]')).toHaveCount(1);
  await expect(tree.locator('.ftchip.me[data-cid="' + meId + '"]')).toBeVisible();
  await expect(tree.locator('.ftchip.founder[data-cid="kin_attila_451_mundzuk"]')).toHaveCount(1);
  for (const id of [
    'kin_attila_451_mundzuk_father', 'kin_attila_451_octar', 'kin_attila_451_rua',
    'kin_attila_451_oebarsius', 'kin_attila_451_bleda',
    'kin_attila_451_ellac', 'kin_attila_451_dengizich', 'kin_attila_451_ernak'
  ]) {
    await expect(tree.locator('.ftchip[data-cid="' + id + '"]')).toHaveCount(1);
  }
  await page.evaluate(function () { FB.ui.closeModal(); });

  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Aetius opens in place inside the Italy court beside his father, wife and sons', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'451', scenario:'aetius_451', declaredOpening:true });

  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      function snap(id) { return FB.authoredRoyalMemberSnapshot(s, 'italy', id); }
      const father = s.chars[snap('aetius_father').charId];
      const pelagia = s.chars[snap('pelagia').charId];
      const carpilio = s.chars[snap('carpilio').charId];
      const gaudentius = s.chars[snap('gaudentius_son').charId];
      const valentinian = s.chars[FB.realmRulerCharacterSnapshot(s, 'italy').id];
      const eudoxia = s.chars[snap('eudoxia').charId];
      const treeIds = FB.familyTreeMembers(s).map(function (row) { return row.c.id; });
      return {
        me:[me.id === FB.bookmarkActor(s, 'aetius_451').id, me.name, me.fatherId, me.spouseId],
        founder:s.player.houseFounderId === me.id,
        father:father && [father.name, father.dead, father.died, FB.isHouseholdCharacter(s, father.id)],
        pelagia:pelagia && [pelagia.name, pelagia.dead, pelagia.spouseId === me.id,
          s.roles.spouse === pelagia.id, FB.isHouseholdCharacter(s, pelagia.id)],
        carpilio:carpilio && [carpilio.name, carpilio.dead, carpilio.fatherId === me.id,
          FB.isHouseholdCharacter(s, carpilio.id)],
        gaudentius:gaudentius && [gaudentius.name, gaudentius.dead, gaudentius.fatherId === me.id,
          gaudentius.motherId === pelagia.id, FB.isHouseholdCharacter(s, gaudentius.id)],
        courtOthers:[
          valentinian && FB.isHouseholdCharacter(s, valentinian.id),
          eudoxia && FB.isHouseholdCharacter(s, eudoxia.id)
        ],
        inTree:[father, carpilio, gaudentius].every(function (c) { return c && treeIds.indexOf(c.id) >= 0; }),
        ids:{ me:me.id, father:father.id, pelagia:pelagia.id, carpilio:carpilio.id, gaudentius:gaudentius.id }
      };
    });
  };

  const opened = await facts();
  expect(opened).toEqual({
    me:[true, 'Aetius', opened.ids.father, opened.ids.pelagia],
    founder:true,
    father:['Gaudentius', true, 425, false],
    pelagia:['Pelagia', false, true, true, true],
    carpilio:['Carpilio', false, true, true],
    gaudentius:['Gaudentius', false, true, true, true],
    courtOthers:[false, false],
    inTree:true,
    ids:opened.ids
  });

  await page.evaluate(function () { FB.ui.showFamilyTree(); });
  const tree = page.locator('.family-tree-primary');
  await expect(tree).toBeVisible();
  await expect(tree.locator('.ftchip.me.founder[data-cid="' + opened.ids.me + '"]')).toHaveCount(1);
  await expect(tree.locator('.ftchip.me.founder[data-cid="' + opened.ids.me + '"]')).toBeVisible();
  for (const id of [opened.ids.father, opened.ids.pelagia, opened.ids.carpilio, opened.ids.gaudentius]) {
    await expect(tree.locator('.ftchip[data-cid="' + id + '"]')).toHaveCount(1);
  }
  await page.evaluate(function () { FB.ui.closeModal(); });

  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
