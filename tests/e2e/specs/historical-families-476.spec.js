'use strict';
/* 476 historical ruler families: Peroz (baseline and wider), Julius Nepos,
   Odoacer and Syagrius open inside their declared families, keep relatives
   elsewhere out of the household, and leave shared medieval map rows untouched. */

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startHistoricalGame } = require('../support/game/historical-start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/save.js', 'js/save_v4.js', 'js/items.js', 'js/story_courts.js',
  'data/starts.js', 'data/bookmark_476.js', 'data/bookmark_476_outer.js', 'data/bookmark_476_wider.js',
  'data/bookmark_476_dalmatia_east.js', 'data/bookmark_476_italy.js', 'data/bookmark_476_gaul_iberia.js',
  'data/map_data.js', 'data/bookmarks.js'
]);

test.describe.configure({ mode:'parallel' });

async function roundTrip(page) {
  await page.evaluate(function () {
    FB.save.restore(JSON.parse(FB.save.serialize()));
    FB.game.setPaused(true);
  });
}

test('476 bookmark and presets pass validation and keep shared medieval courts untouched', async function ({ page }, info) {
  await openGame(page, info);
  const check = await page.evaluate(function () {
    const b476 = FB.bookmark('476'), base476 = FB.bookmark('476', 'baseline');
    const b867 = FB.bookmark('867'), b1066 = FB.bookmark('1066');
    const shared = ['croatia', 'west_francia'].map(function (id) {
      const r867 = b867.realms.find(function (r) { return r.id === id; });
      const r1066 = b1066.realms.find(function (r) { return r.id === id; });
      return [id, !!(r867 && r867.royalCourt), !!(r1066 && r1066.royalCourt)];
    });
    const descs = {};
    ['peroz_476', 'peroz_sasanian_476', 'nepos_476', 'odoacer_476', 'syagrius_476'].forEach(function (id) {
      const sc = FBDATA.startScenarios.find(function (row) { return row.id === id; });
      descs[id] = sc && sc.familyPresets && sc.familyPresets.standard && sc.familyPresets.standard.desc;
    });
    return { faultsWider:FB.validateBookmark(b476), faultsBaseline:FB.validateBookmark(base476),
      shared:shared, descs:descs };
  });
  expect(check.faultsWider).toEqual([]);
  expect(check.faultsBaseline).toEqual([]);
  expect(check.shared).toEqual([['croatia', false, false], ['west_francia', false, false]]);
  expect(check.descs.peroz_476).toContain('Balash');
  expect(check.descs.peroz_476).toContain('Sasan');
  expect(check.descs.peroz_sasanian_476).toBe(check.descs.peroz_476);
  expect(check.descs.nepos_476).toContain('Nepotianus');
  expect(check.descs.nepos_476).toContain('Marcellinus');
  expect(check.descs.odoacer_476).toContain('Sunigilda');
  expect(check.descs.odoacer_476).toContain('Thela');
  expect(check.descs.odoacer_476).toContain('Onoulphus');
  expect(check.descs.syagrius_476).toContain('Aegidius');
});

for (const scenarioId of ['peroz_476', 'peroz_sasanian_476']) {
  test(scenarioId + ' opens inside the full House of Sasan tree back to Sasan', async function ({ page }, info) {
    await startHistoricalGame(page, info, { bookmark:'476', scenario:scenarioId, declaredOpening:true });
    const facts = async function () {
      return page.evaluate(function () {
        const s = FB.state, me = s.chars[s.player.charId];
        const byLocal = function (id) { return s.chars['ro_sasanian_476_authored_' + id]; };
        const ancestors = ['sasan', 'papak', 'ardashir', 'shapur_i', 'narseh', 'hormizd_ii',
          'shapur_ii', 'shapur_iii', 'yazdegerd_i', 'bahram_v', 'yazdegerd', 'denag', 'hormizd_iii'];
        const balash = byLocal('balash');
        const kids = ['zarer', 'perozdukht', 'kavadh', 'jamasp'].map(function (id) {
          const c = byLocal(id);
          return c && [c.name, c.dead, c.fatherId === me.id, FB.isHouseholdCharacter(s, c.id)];
        });
        const denag = byLocal('denag');
        return { scenario:s.start.scenarioId, name:me.name, dyn:me.dyn, religion:me.religion,
          fatherId:me.fatherId, motherId:me.motherId,
          founder:s.player.houseFounderId, depth:FB.houseLineDepthOf(s, me),
          allAncestorsDead:ancestors.every(function (id) { const c = byLocal(id); return c && c.dead === true; }),
          sasan:byLocal('sasan').name, yazdegerd:byLocal('yazdegerd').died,
          hormizd:byLocal('hormizd_iii').died, denag:denag && [denag.name,
            denag.childrenIds.indexOf(me.id) >= 0, denag.childrenIds.indexOf(balash.id) >= 0],
          balash:balash && [balash.name, balash.dead, balash.fatherId === byLocal('yazdegerd').id,
            balash.motherId === denag.id, FB.isHouseholdCharacter(s, balash.id), FB.characterResidence(s, balash)],
          kids:kids };
      });
    };
    const opened = await facts();
    expect(opened).toEqual({
      scenario:scenarioId, name:'Peroz', dyn:'Sasan',
      religion:scenarioId === 'peroz_sasanian_476' ? 'zoroastrian_sasanian_476' : 'zoroastrian',
      fatherId:'ro_sasanian_476_authored_yazdegerd', motherId:'ro_sasanian_476_authored_denag',
      founder:'ro_sasanian_476_authored_sasan', depth:12,
      allAncestorsDead:true, sasan:'Sasan', yazdegerd:457, hormizd:459, denag:['Denag', true, true],
      balash:['Balash', false, true, true, false, 'baghdad'],
      kids:[
        ['Zarer', false, true, true],
        ['Perozdukht', false, true, true],
        ['Kavadh', false, true, true],
        ['Jamasp', false, true, true]
      ]
    });
    await roundTrip(page);
    expect(await facts()).toEqual(opened);
  });
}

test('Julius Nepos opens with Nepotianus, Marcellinus and his eastern wife', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'nepos_476', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_croatia_authored_' + id]; };
      const father = byLocal('nepotianus'), mother = byLocal('mother'),
        granddad = byLocal('maternal_grandfather'), uncle = byLocal('marcellinus'),
        wife = byLocal('wife');
      const kin = FB.kinOf(s);
      return { name:me.name, founder:s.player.houseFounderId === me.id,
        father:father && [father.name, father.dead, father.died, me.fatherId === father.id],
        mother:mother && [mother.dead, mother.generated, me.motherId === mother.id,
          mother.fatherId === granddad.id, mother.childrenIds.indexOf(me.id) >= 0],
        granddad:granddad && [granddad.dead, granddad.generated],
        uncle:uncle && [uncle.name, uncle.dead, uncle.died, uncle.fatherId === granddad.id,
          kin.unclesAunts.some(function (row) { return row.c.id === uncle.id; })],
        siblings:kin.siblings.length,
        wife:wife && [wife.dead, wife.generated, wife.culture, wife.religion,
          me.spouseId === wife.id, wife.spouseId === me.id,
          FB.isHouseholdCharacter(s, wife.id), FB.characterResidence(s, wife)] };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    name:'Julius Nepos', founder:true,
    father:['Nepotianus', true, 465, true],
    mother:[true, true, true, true, true],
    granddad:[true, true],
    uncle:['Marcellinus', true, 468, true, true],
    siblings:0,
    wife:[false, true, 'greek', 'chalcedonian', true, true, true, 'split']
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Odoacer opens under Edeko beside Onoulphus in Constantinople, Sunigilda and Thela', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'odoacer_476', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const byLocal = function (id) { return s.chars['ro_federates_476_authored_' + id]; };
      const edeko = byLocal('edeko'), mother = byLocal('mother'),
        onoulphus = byLocal('onoulphus'), sunigilda = byLocal('sunigilda'), thela = byLocal('thela');
      const heirs = FB.heirsOf(s);
      return { name:me.name, founder:s.player.houseFounderId, depth:FB.houseLineDepthOf(s, me),
        edeko:edeko && [edeko.name, edeko.dead, edeko.died, me.fatherId === edeko.id],
        mother:mother && [mother.dead, mother.generated, me.motherId === mother.id,
          mother.childrenIds.indexOf(me.id) >= 0, mother.childrenIds.indexOf(onoulphus.id) >= 0],
        onoulphus:onoulphus && [onoulphus.name, onoulphus.dead,
          onoulphus.fatherId === edeko.id, onoulphus.motherId === mother.id,
          FB.kinOf(s).siblings.some(function (row) { return row.c.id === onoulphus.id; }),
          FB.isHouseholdCharacter(s, onoulphus.id), FB.characterResidence(s, onoulphus)],
        sunigilda:sunigilda && [sunigilda.name, sunigilda.dead, me.spouseId === sunigilda.id,
          sunigilda.spouseId === me.id, FB.isHouseholdCharacter(s, sunigilda.id)],
        thela:thela && [thela.name, thela.dead, thela.fatherId === me.id,
          thela.motherId === sunigilda.id, FB.isHouseholdCharacter(s, thela.id),
          heirs.length > 0 && heirs[0].id === thela.id] };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    name:'Odoacer', founder:'ro_federates_476_authored_edeko', depth:2,
    edeko:['Edeko', true, 469, true],
    mother:[true, true, true, true, true],
    onoulphus:['Onoulphus', false, true, true, true, false, 'constantinople'],
    sunigilda:['Sunigilda', false, true, true, true],
    thela:['Thela', false, true, true, true, true]
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Syagrius opens under his dead father Aegidius with no invented spouse', async function ({ page }, info) {
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'syagrius_476', declaredOpening:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const aegidius = s.chars.ro_west_francia_authored_aegidius;
      return { name:me.name, founder:s.player.houseFounderId, depth:FB.houseLineDepthOf(s, me),
        spouseId:me.spouseId, children:me.childrenIds.length,
        aegidius:aegidius && [aegidius.name, aegidius.dead, aegidius.died,
          me.fatherId === aegidius.id, aegidius.childrenIds.indexOf(me.id) >= 0],
        kinParents:FB.kinOf(s).parents.map(function (row) { return row.c.id; }) };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({
    name:'Syagrius', founder:'ro_west_francia_authored_aegidius', depth:2,
    spouseId:null, children:0,
    aegidius:['Aegidius', true, 464, true, true],
    kinParents:['ro_west_francia_authored_aegidius']
  });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
