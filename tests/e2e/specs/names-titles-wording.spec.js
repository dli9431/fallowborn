'use strict';
/* A person carries their own house or none, a ruler is called by the office or
   the word of their own people, and every negative number has one minus sign. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/bookmark_1241.js', 'data/bookmark_451.js', 'data/lexicons.js',
  'js/i18n.js', 'js/lexicon.js', 'js/mobile_confederations.js', 'js/model.js', 'js/mods.js',
  'js/royal_settlements.js', 'js/ui_misc.js', 'js/ui_modals.js', 'js/ui_panels.js', 'js/world.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { startHistoricalGame } = require('../support/game/historical-start');

test.describe.configure({ mode:'parallel' });

test('numbers, unnumbered names, court houses and lexicon mods follow their rules', async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  const seen = await page.evaluate(function () {
    const s = FB.state, before = JSON.stringify(s), SH = FB.ui._shared;
    function attempt(lexicons) {
      try { FB.mods.apply({ name:'Titles proof', lexicons:lexicons }); return 'ok'; } catch (error) { return error.message; }
    }
    function rank(culture, faith, tier, sex) {
      return FB.lexicon.rank(s, tier, { culture:culture, faith:faith, sex:sex || 'm', viewer:null }).word;
    }
    function office(realmId, faith) {
      const row = FB.lexicon.office(s, realmId, 6, { faith:faith, sex:'m', viewer:null });
      return row && row.word;
    }
    const era = FB.lexicon.context(s).era, person = { culture:'frankish', religion:'catholic' };
    const house = FB.royalCourtHouse({ founderId:'grandfather', rulerFatherId:'father', rulerMotherId:'mother', members:[
      { id:'grandfather' }, { id:'father', fatherId:'grandfather', motherId:'grandmother' },
      { id:'grandmother' }, { id:'mother' }, { id:'uncle', fatherId:'grandfather', motherId:'grandmother' },
      { id:'sister', fatherId:'father', motherId:'mother' }, { id:'nephew', fatherId:'outsider', motherId:'sister' },
      { id:'son', fatherId:'ruler', motherId:'wife' }, { id:'wife' }, { id:'outsider' }, { id:'general' }
    ].map(function (row) { return Object.assign(row, person); }) });
    const out = {
      signed:[5, -5, 0, -0.5, null].map(FB.signedNumber),
      signs:['-5', 'Support -10, tax (-8%)', '867-868', 'half-timbered', 'a - b', '4 → -16'].map(FB.minusSigns),
      token:FB.T('Prestige {change}', { change:-10 }),
      names:['Valentinian III', 'Theodoric I', 'Aetius', 'Ivar the Boneless'].map(FB.unnumberedName),
      full:[['Theodoric I', 'Theodoric'], ['Harold Godwinson', 'Godwin'], ['Eudocia', 'Valentinian'], ['Aetius', null]]
        .map(function (row) { return FB.fullName({ name:row[0], dyn:row[1], sex:'m' }); }),
      house:Object.keys(house).sort(),
      shipped:[rank('berber', 'sunni', 4), office('venice', 'catholic'), office('rashidun_634', 'catholic'), office('london', 'catholic')],
      bad:[
        attempt({ cultures:{ berber:{ rulerTitles:{ late_antique:{ m:['One'], f:['One'] } } } } }),
        attempt({ cultures:{ berber:{ rulerTitles:{ bronze_age:{ m:['A', 'B', 'C', 'D'], f:['A', 'B', 'C', 'D'] } } } } }),
        attempt({ faiths:{ muslim:{ rulerTitles:{} } } }),
        attempt({ offices:{ venice:{ faiths:['muslim'] } } }),
        attempt({ offices:{ venice:{ title:'Doge', faiths:['no_such_faith'] } } })
      ]
    };
    const titles = {};
    titles[era] = { m:['Warden', 'High Warden', 'Crowned Warden', 'First Warden'],
      f:['Wardeness', 'High Wardeness', 'Crowned Wardeness', 'First Wardeness'], notFaiths:['muslim'] };
    out.applied = attempt({ cultures:{ english:{ rulerTitles:titles } }, offices:{ wessex:{ title:'Lord Protector', faiths:['christian'] } } });
    out.modded = [rank('english', 'catholic', 4), rank('english', 'catholic', 7, 'f'), rank('english', 'sunni', 4), rank('english', 'catholic', 3)];
    out.offices = [office('wessex', 'catholic'), office('wessex', 'sunni'), office('venice', 'catholic')];
    out.ruler = FB.realmRankTitle(s, s.realms.wessex);
    out.kept = Object.keys(FBDATA.lexicons.cultures.english.rulerTitles).sort();
    out.errors = FB.lexicon.validate();
    out.row = typeof SH.leadingMinus;
    out.pure = before === JSON.stringify(s);
    return out;
  });
  expect(seen.signed).toEqual(['+5', '−5', '0', '−0.5', '0']);
  expect(seen.signs).toEqual(['−5', 'Support −10, tax (−8%)', '867-868', 'half-timbered', 'a - b', '4 → −16']);
  expect(seen.token).toBe('Prestige −10');
  expect(seen.names).toEqual(['Valentinian', 'Theodoric', 'Aetius', 'Ivar the Boneless']);
  expect(seen.full).toEqual(['Theodoric I', 'Harold Godwinson', 'Eudocia Valentinian', 'Aetius']);
  // no wife, no mother, no daughter's child and no official
  expect(seen.house).toEqual(['father', 'grandfather', 'ruler', 'sister', 'son', 'uncle']);
  expect(seen.shipped).toEqual(['Emir', 'Doge', null, null]);
  expect(seen.bad[0]).toContain('rulerTitles.late_antique needs 4 m and f labels');
  expect(seen.bad[1]).toContain('rulerTitles names an unknown era: bronze_age.');
  expect(seen.bad[2]).toContain('rulerTitles must be an object of eras on a culture.');
  for (const fault of seen.bad.slice(3)) expect(fault).toContain('an office needs a title and may list known faiths, once each.');
  expect(seen.applied).toBe('ok');
  expect(seen.modded).toEqual(['Warden', 'First Wardeness', 'Emir', 'Baron']);
  expect(seen.offices).toEqual(['Lord Protector', null, 'Doge']);
  expect(seen.ruler).toBe('Lord Protector');
  expect(seen.kept).toEqual(['early_medieval', 'late_antique']);
  expect(seen.errors).toEqual([]);
  expect(seen.row).toBe('function');
  expect(seen.pure).toBe(true);
});

test('Aetius is a Patrician without a house, and rulers beyond Rome have their own titles', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'451', scenario:'aetius_451', declaredOpening:true });
  const seen = await page.evaluate(function () {
    const s = FB.state, me = s.chars[s.player.charId];
    FB.game.setPaused(true);
    FB.ui.closeModal();
    function person(name) {
      const id = Object.keys(s.chars).find(function (key) { return s.chars[key].name === name; });
      return [FB.fullName(s.chars[id]), s.chars[id].dyn || null];
    }
    function titles(culture) {
      return Object.keys(s.realms).filter(function (id) {
        const r = s.realms[id];
        return r.alive && r.ruler && r.ruler.culture === culture && FB.realmRank.tier(r, s, 0) === 4;
      }).map(function (id) { return FB.realmRankTitle(s, s.realms[id]); });
    }
    FB.ui.showTab('char');
    FB.ui.refresh();
    return { title:FB.titleFor(s, me), name:FB.fullName(me), dyn:me.dyn || null,
      emperor:person('Valentinian III'), empress:person('Licinia Eudoxia'), daughter:person('Eudocia'),
      huns:[FB.realmRankTitle(s, s.realms.hunnic_coalition_451), FB.ui._shared.realmHostText(s, 'hunnic_coalition_451')],
      berber:titles('berber').filter(function (word, i, all) { return all.indexOf(word) === i; }) };
  });
  expect(seen).toEqual({ title:'Patrician', name:'Aetius', dyn:null,
    emperor:['Valentinian III', 'Valentinian'], empress:['Licinia Eudoxia', null], daughter:['Eudocia Valentinian', 'Valentinian'],
    huns:['Leader', '~240 men'], berber:['Amghar'] });
  await expect(page.locator('#tab-char .kv').filter({ hasText:/^House/ })).toHaveText('HouseNone');
});

test('in 1241 Batu commands, Koten leads, and Venice and the Almohads keep their offices', async function ({ page }, testInfo) {
  await startHistoricalGame(page, testInfo, { bookmark:'1241', scenario:'bela_1241', declaredOpening:true });
  const seen = await page.evaluate(function () {
    const s = FB.state, SH = FB.ui._shared;
    FB.game.setPaused(true);
    FB.ui.closeModal();
    const out = ['mongol_western_command_1241', 'koten_following_1241', 'venice_1241', 'almohad_1241'].map(function (id) {
      return FB.realmRankTitle(s, s.realms[id]);
    });
    out.push(SH.realmHostText(s, 'mongol_western_command_1241').replace(/\D/g, ''));
    return out;
  });
  expect(seen).toEqual(['Commander', 'Leader', 'Doge', 'Caliph', '2400']);
});
