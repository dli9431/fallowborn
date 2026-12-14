'use strict';
/* One family loader for every historical start.

   A ruler start opens on its realm royalCourt's whole genealogy (Peroz 476:
   dead father and founder Yazdegerd II, brother Balash at court). A court
   person keeps the existing adoption (Alexander 1241). A command, original-
   principal, mobile-principal or church office start declares
   startScenarios.family in the royalCourt member shape and binds relatives
   to opening actors (Batu 1241: dead father Jochi, brother Shiban, the
   commander of the southeast column). Koten, Attila and the church office
   cases declare small families inside their own pages; the church office
   case imports the example JSON mod with a 41-member, mostly dead tree. */

const fs = require('fs');
const path = require('path');
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { useReviewStartRules } = require('../support/game/released-starts');
const { installFamilyProbe, probe, roundTrip, declareFamily, deepFenFamily, beginFixedStart } = require('../support/historical-families');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/bookmark_setup.js', 'js/save.js', 'js/save_v4.js', 'js/economy.js', 'js/items.js',
  'js/government_ecclesiastical.js', 'js/mobile_command.js',
  'data/starts.js', 'data/starts_1241.js', 'data/starts_451.js', 'data/starts_alexander_1241.js',
  'data/bookmark_476_outer.js', 'data/bookmark_476_wider.js', 'data/bookmark_1241_operations.js',
  'data/bookmark_451_governments.js', 'data/story_ruler_agendas_1241.js', 'data/starts_church_rulers.js'
]);

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const MOD = path.resolve(__dirname, '../fixtures/church-ruler-starts-mod.json');
function fenMod(family) {
  const mod = JSON.parse(fs.readFileSync(MOD, 'utf8'));
  mod.name = 'Fen family example';
  mod.startScenarios[1].family = family;
  return mod;
}

test('family declarations are validated purely and through an imported JSON mod', async function ({ page }, info) {
  await openGame(page, info);
  const checks = await page.evaluate(function (input) {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter();
    const batu = FBDATA.startScenarios.find(function (s) { return s.id === 'batu_1241'; });
    const peroz = FBDATA.startScenarios.find(function (s) { return s.id === 'peroz_476'; });
    const bookmark = FB.bookmark('1241');
    function copy(v) { return JSON.parse(JSON.stringify(v)); }
    function batuFaults(change) {
      const sc = copy(batu), byId = {};
      sc.family.members.forEach(function (m) { byId[m.id] = m; });
      change(sc.family, byId);
      return FB.startFamilyFaults(sc, bookmark);
    }
    function modFaults(change) {
      const mod = copy(input.mod), f = mod.startScenarios[1].family, byId = {};
      f.members.forEach(function (m) { byId[m.id] = m; });
      change(f, byId, mod);
      return FB.mods.validate(mod).join(' | ');
    }
    const batuRefused = [
      function (f, m) { m.shiban.name = 'Orda'; },
      function (f, m) { m.jochi.actorId = 'shiban_1241'; m.jochi.alive = true; delete m.jochi.died; },
      function (f, m) { delete m.batu.actorId; },
      function (f, m) { m.jochi.born = 1200; },
      function (f) { f.founderId = 'shiban'; },
      function (f, m) { m.shiban.siblingIds = ['batu']; },
      function (f) { f.members.push({ id:'orda', name:'Orda', sex:'m', born:1204, culture:'mongol_1241', religion:'tengri', fatherId:'jochi' }); },
      function (f) { f.playerMemberId = 'shiban'; }
    ].map(batuFaults);
    const ruler = Object.assign(copy(peroz), { family:copy(batu.family) });
    const modRefused = [
      function (f, m) { m.hiltrud.name = 'Gisela'; },
      function (f) { f.founderId = 'wigand'; },
      function (f, m) { delete m.wigand.homeProvinceId; },
      function (f, m) { m.wigand.actorId = 'fen_actor'; },
      function (f, m) { m.father_13.fatherId = 'father_1'; },
      function (f) { while (f.members.length <= 64) f.members.push({ id:'extra_' + f.members.length, generated:true, sex:'m', born:1000, culture:'german', religion:'catholic', alive:false }); },
      function (f, m, mod) { mod.startScenarios[0].family = f; }
    ].map(modFaults);
    return { batu:FB.startFamilyFaults(batu, bookmark), batuRefused:batuRefused,
      ruler:FB.startFamilyFaults(ruler, FB.bookmark('476')),
      modGood:modFaults(function () {}), modRefused:modRefused,
      pure:before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter() };
  }, { mod:fenMod(deepFenFamily()) });
  expect(checks.batu).toEqual([]);
  expect(checks.batuRefused).toHaveLength(8);
  checks.batuRefused.forEach(function (faults) {
    expect(faults.length).toBeGreaterThan(0);
    faults.forEach(function (fault) { expect(fault).toMatch(/^family: /); });
  });
  expect(checks.ruler).toHaveLength(1);
  expect(checks.ruler[0]).toContain('royalCourt');
  expect(checks.modGood).toBe('');
  expect(checks.modRefused).toHaveLength(7);
  checks.modRefused.forEach(function (fault) { expect(fault).toContain('family'); });
  expect(checks.pure).toBe(true);
});

test('Peroz opens on his dead father and founder, his brother at court and compact dead elsewhere', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'476', scenario:'peroz_476', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      const father = s.chars['ro_sasanian_476_authored_yazdegerd'], balash = s.chars['ro_sasanian_476_authored_balash'];
      return { me:[me.name, me.fatherId], founder:s.player.houseFounderId, depth:FB.houseLineDepthOf(s, me),
        father:father && [father.name, father.dead, father.died, father.childrenIds.indexOf(me.id) >= 0],
        balash:balash && [balash.dead, balash.fatherId, FB.isHouseholdCharacter(s, balash.id)] };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({ me:['Peroz', 'ro_sasanian_476_authored_yazdegerd'], founder:'ro_sasanian_476_authored_yazdegerd', depth:2,
    father:['Yazdegerd II', true, 457, true], balash:[false, 'ro_sasanian_476_authored_yazdegerd', false] });
  expect(await probe(page)).toEqual([{ name:'materializeStartingCourtGenealogy', result:true, same:true }]);
  const world = await page.evaluate(function () {
    const s = FB.state;
    // Other declared courts keep their dead as compact members without records.
    const compact = FB.campaignBookmark(s).realms.filter(function (r) {
      return r.royalCourt && r.id !== 'sasanian_476' && s.realms[r.id];
    }).every(function (r) {
      return r.royalCourt.members.every(function (m) {
        const member = FB.authoredRoyalMemberSnapshot(s, r.id, m.id);
        return m.alive !== false || !member || !member.charId;
      });
    });
    // A realm without a declared court is left exactly as it was.
    const plain = Object.keys(s.realms).find(function (rid) {
      return rid !== 'player' && !(s.realms[rid].succession && s.realms[rid].succession.authoredCourt);
    });
    const stamp = JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]);
    const result = FB.materializeStartingCourtGenealogy(s, plain);
    return { compact:compact, plain:[result, stamp === JSON.stringify([s, FB.getRngState(), FB.getUidCounter()])] };
  });
  expect(world).toEqual({ compact:true, plain:[false, true] });
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('Alexander keeps his court family and founds his own house without a declared founder', async function ({ page }, info) {
  await startParityGame(page, info, { bookmark:'1241', scenario:'alexander_1241', declaredOpening:true });
  const result = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], andrei = s.chars['ro_vladimir_1241_authored_andrei'];
    return { me:[me.name, me.fatherId], founder:s.player.houseFounderId === me.id,
      pure:FB.startHouseFounderId(s, FB.campaignStart(s), me) === me.id,
      andrei:andrei && [andrei.fatherId === me.fatherId, FB.isHouseholdCharacter(s, andrei.id)],
      kin:Object.keys(s.chars).filter(function (id) { return id.indexOf('kin_') === 0; }).length };
  });
  expect(result).toEqual({ me:['Alexander Yaroslavich', 'ro_vladimir_1241_authored_ruler'], founder:true, pure:true,
    andrei:[true, false], kin:0 });
});

test('Batu opens beside his dead father Jochi and his brother Shiban, who still commands a column', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'batu_1241', declaredOpening:true, prepared:true });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], jochi = s.chars.kin_batu_1241_jochi;
      const shiban = FB.bookmarkActor(s, 'shiban_1241'), batu = FB.bookmarkActor(s, 'batu_1241');
      const row = FB.mobile.row(s, 'mongol_western_command_1241');
      const column = row && row.members.find(function (m) { return m.id === 'shiban_people'; });
      return { me:[me === batu, me.fatherId], founder:s.player.houseFounderId, depth:FB.houseLineDepthOf(s, me),
        jochi:jochi && [jochi.name, jochi.dead, jochi.died, jochi.childrenIds.slice().sort()],
        shiban:[shiban.fatherId, shiban.dead, FB.isHouseholdCharacter(s, shiban.id), !!column && column.principal.id === shiban.id],
        ids:[me.id === s.bookmarkSetup.actors.batu_1241, shiban.id === s.bookmarkSetup.actors.shiban_1241] };
    });
  };
  const opened = await facts();
  const ids = await page.evaluate(function () {
    // Orda and Berke are Jochi's sons living away from Batu's column.
    return [FB.state.bookmarkSetup.actors.batu_1241, FB.state.bookmarkSetup.actors.shiban_1241,
      'kin_batu_1241_berke', 'kin_batu_1241_orda'].sort();
  });
  expect(opened).toEqual({ me:[true, 'kin_batu_1241_jochi'], founder:'kin_batu_1241_jochi', depth:2,
    jochi:['Jochi', true, 1227, ids], shiban:['kin_batu_1241_jochi', false, false, true], ids:[true, true] });
  expect(await probe(page)).toEqual([{ name:'adoptStartFamily', result:true, same:true }]);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('an original principal binds its actor and opens beside generated kin', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  const person = { culture:'turkic', religion:'catholic' };
  await declareFamily(page, 'koten_1241', { playerMemberId:'koten', members:[
    Object.assign({ id:'koten_father', generated:true, sex:'m', born:1150, alive:false }, person),
    Object.assign({ id:'koten', name:'Koten', sex:'m', born:1180, fatherId:'koten_father', actorId:'koten_1241' }, person),
    Object.assign({ id:'koten_brother', generated:true, sex:'m', born:1184, fatherId:'koten_father', homeProvinceId:'szekesfehervar' }, person)
  ] });
  await startHistoricalGame(page, info, { bookmark:'1241', scenario:'koten_1241', declaredOpening:true, prepared:true });
  const result = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId], father = s.chars.kin_koten_1241_koten_father;
    const brother = s.chars.kin_koten_1241_koten_brother;
    return { me:[me === FB.bookmarkActor(s, 'koten_1241'), me.fatherId], founder:s.player.houseFounderId === me.id,
      father:father && [father.dead, father.generated, typeof father.name === 'string' && father.name.length > 0],
      brother:brother && [brother.dead, brother.fatherId, FB.isHouseholdCharacter(s, brother.id), FB.characterResidence(s, brother)] };
  });
  expect(result).toEqual({ me:[true, 'kin_koten_1241_koten_father'], founder:true, father:[true, true, true],
    brother:[false, 'kin_koten_1241_koten_father', false, 'szekesfehervar'] });
  expect(await probe(page)).toEqual([{ name:'adoptStartFamily', result:true, same:true }]);
});

test('a mobile principal opens under a declared founder and restores its saved selection', async function ({ page }, info) {
  await useReviewStartRules(page);
  await openGame(page, info);
  await installFamilyProbe(page);
  const person = { culture:'hunnic_451', religion:'hunnic_court_practices_451' };
  await declareFamily(page, 'attila_451', { playerMemberId:'attila', founderId:'attila_father', members:[
    Object.assign({ id:'attila_father', generated:true, sex:'m', born:370, alive:false, died:430 }, person),
    Object.assign({ id:'attila', name:'Attila', sex:'m', born:401, fatherId:'attila_father', actorId:'attila_451' }, person),
    Object.assign({ id:'bleda', name:'Bleda', sex:'m', born:395, fatherId:'attila_father', alive:false, died:445 }, person)
  ] });
  await beginFixedStart(page, '451', 'attila_451');
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], bleda = s.chars.kin_attila_451_bleda;
      FB.validateStartingMobilePrincipal(s);
      return { me:[me.name, me.fatherId, s.start.mobilePrincipal.charId === me.id], founder:s.player.houseFounderId,
        bleda:bleda && [bleda.dead, bleda.died, bleda.fatherId] };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({ me:['Attila', 'kin_attila_451_attila_father', true], founder:'kin_attila_451_attila_father',
    bleda:[true, 445, 'kin_attila_451_attila_father'] });
  expect(await probe(page)).toEqual([{ name:'adoptStartFamily', result:true, same:true }]);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});

test('an imported church office start opens a deep, mostly dead tree with its office family under declared parents', async function ({ page }, info) {
  await openGameWithMods(page, info, [fenMod(deepFenFamily())]);
  await installFamilyProbe(page);
  await startPreparedParityGame(page, { bookmark:'fen_priory_world', code:'FEN-fen_priory_world-fen_prioress-fen_priory-f-Hiltrud' });
  const facts = async function () {
    return page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], packed = JSON.parse(FB.save.serialize()).state.chars;
      const kin = Object.keys(s.chars).filter(function (id) { return id.indexOf('kin_fen_prioress_') === 0; });
      const bytes = kin.reduce(function (n, id) { return n + JSON.stringify(packed[id] || {}).length; }, 0);
      const wigand = s.chars.kin_fen_prioress_wigand;
      const siblings = Object.keys(s.chars).filter(function (id) {
        return id !== me.id && s.chars[id].fatherId === 'kin_fen_prioress_father_1' && !s.chars[id].dead;
      });
      return { me:[me.name, me.dyn, me.fatherId, me.motherId], founder:s.player.houseFounderId,
        depth:FB.houseLineDepthOf(s, me), kin:kin.length,
        dead:kin.filter(function (id) { return s.chars[id].dead; }).length,
        saved:kin.every(function (id) { return !!packed[id]; }), bytes:bytes < kin.length * 1200,
        household:FB.householdMembers(s).filter(function (c) { return c.id.indexOf('kin_') === 0; }).length,
        wigand:[wigand.dead, FB.isHouseholdCharacter(s, wigand.id), FB.characterResidence(s, wigand)],
        siblings:siblings.length };
    });
  };
  const opened = await facts();
  expect(opened).toEqual({ me:['Hiltrud', 'of Fen', 'kin_fen_prioress_father_1', 'kin_fen_prioress_mother_1'],
    founder:'kin_fen_prioress_father_13', depth:14, kin:40, dead:39, saved:true, bytes:true,
    household:0, wigand:[false, false, 'fen_ward'], siblings:3 });
  expect(await probe(page)).toEqual([{ name:'adoptStartFamily', result:true, same:true }]);
  await roundTrip(page);
  expect(await facts()).toEqual(opened);
});
