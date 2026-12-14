'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { beginRuler1096 } = require('../support/game/rulers-1096');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

dependsOnRuntime(__filename, [
  'index.html', 'js/starts.js', 'js/main.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/util.js',
  'js/save.js', 'js/save_v4.js', 'js/items.js', 'js/bookmark_setup.js', 'js/treasury.js',
  'js/authority.js', 'js/stories.js', 'js/story_ruler_agenda.js', 'js/story_opening_goals.js',
  'data/bookmark_1096.js', 'data/bookmark_1096_scaffold_a.js', 'data/bookmark_1096_scaffold_b.js',
  'data/bookmark_1096_scaffold_c.js', 'data/bookmark_1096_scaffold_d.js',
  'data/bookmark_1096_western_expeditions.js', 'data/identities_1096.js', 'data/institutions_1096.js',
  'data/starts_eastern_rulers_1096.js', 'data/starts_western_rulers_1096.js',
  'data/starts_tuscany_1096.js', 'data/starts_valencia_1096.js', 'data/starts_antioch_1096.js'
]);

test.describe.configure({ mode: 'parallel' });

const REALMS = [
  'byzantium_1096', 'rum_1096', 'lower_lotharingia_1096', 'toulouse_1096',
  'bohemond_lordships_1096', 'canossa_1096', 'valencia_1096', 'antioch_1096'
];

function cId(realmId, localId) {
  return 'ro_' + realmId + '_authored_' + localId;
}

const STARTS = [
  {
    scenario: 'alexios_1096', realm: 'byzantium_1096',
    father: cId('byzantium_1096', 'john_komnenos'), fatherDied: 1067,
    mother: cId('byzantium_1096', 'anna_dalassene'), motherDead: false,
    founder: cId('byzantium_1096', 'manuel_erotikos'), depth: 3,
    spouse: cId('byzantium_1096', 'irene'),
    children: ['Anna Komnene', 'Maria Komnene', 'John Komnenos', 'Andronikos Komnenos', 'Isaac Komnenos', 'Eudokia Komnene', 'Theodora Komnene'],
    siblings: ['Manuel Komnenos', 'Maria Komnene', 'Isaac Komnenos', 'Eudokia Komnene', 'Theodora Komnene', 'Adrianos Komnenos', 'Nikephoros Komnenos'],
    elsewhere: [
      { id: cId('byzantium_1096', 'eudokia_sister'), home: 'thessaloniki' },
      { id: cId('byzantium_1096', 'john_dyrrachion'), home: 'dyrrachion' }
    ],
    notHousehold: [
      cId('byzantium_1096', 'anna_dalassene'),
      cId('byzantium_1096', 'isaac_sebastokrator'),
      cId('byzantium_1096', 'adrianos'),
      cId('byzantium_1096', 'eudokia_sister'),
      cId('byzantium_1096', 'john_dyrrachion')
    ]
  },
  {
    scenario: 'kilij_arslan_1096', realm: 'rum_1096',
    father: cId('rum_1096', 'suleiman'), fatherDied: 1086,
    mother: null, motherDead: null,
    founder: cId('rum_1096', 'seljuk'), depth: 5,
    spouse: null,
    children: [],
    siblings: ['Kulan Arslan'],
    elsewhere: [],
    notHousehold: [cId('rum_1096', 'kulan_arslan')]
  },
  {
    scenario: 'godfrey_1096', realm: 'lower_lotharingia_1096',
    father: cId('lower_lotharingia_1096', 'eustace_ii'), fatherDied: 1087,
    mother: cId('lower_lotharingia_1096', 'ida'), motherDead: false,
    founder: cId('lower_lotharingia_1096', 'arnulf_ii_boulogne'), depth: 6,
    spouse: null,
    children: [],
    siblings: ['Eustace III', 'Baldwin'],
    elsewhere: [
      { id: cId('lower_lotharingia_1096', 'ida'), home: 'boulogne' },
      { id: cId('lower_lotharingia_1096', 'eustace'), home: 'boulogne' }
    ],
    notHousehold: [
      cId('lower_lotharingia_1096', 'ida'),
      cId('lower_lotharingia_1096', 'eustace'),
      cId('lower_lotharingia_1096', 'baldwin'),
      cId('lower_lotharingia_1096', 'godehilde')
    ]
  },
  {
    scenario: 'raymond_1096', realm: 'toulouse_1096',
    father: cId('toulouse_1096', 'pons'), fatherDied: 1060,
    mother: cId('toulouse_1096', 'almodis'), motherDead: true,
    founder: cId('toulouse_1096', 'odo_toulouse'), depth: 7,
    spouse: cId('toulouse_1096', 'elvira'),
    children: ['Bertrand'],
    siblings: ['William IV of Toulouse'],
    elsewhere: [
      { id: cId('toulouse_1096', 'philippa'), home: 'bordeaux' }
    ],
    notHousehold: [cId('toulouse_1096', 'philippa')]
  },
  {
    scenario: 'bohemond_1096', realm: 'bohemond_lordships_1096',
    father: cId('bohemond_lordships_1096', 'robert_guiscard'), fatherDied: 1085,
    mother: cId('bohemond_lordships_1096', 'alberada'), motherDead: false,
    founder: cId('bohemond_lordships_1096', 'tancred_hauteville'), depth: 3,
    spouse: null,
    children: [],
    siblings: ['Emma of Hauteville', 'Guy of Hauteville'],
    elsewhere: [
      { id: cId('bohemond_lordships_1096', 'alberada'), home: 'bari' },
      { id: cId('bohemond_lordships_1096', 'emma'), home: 'bari' },
      { id: cId('bohemond_lordships_1096', 'tancred'), home: 'bari' },
      { id: cId('bohemond_lordships_1096', 'guy'), home: 'salerno' }
    ],
    notHousehold: [
      cId('bohemond_lordships_1096', 'alberada'),
      cId('bohemond_lordships_1096', 'emma'),
      cId('bohemond_lordships_1096', 'tancred'),
      cId('bohemond_lordships_1096', 'guy')
    ]
  },
  {
    scenario: 'matilda_1096', realm: 'canossa_1096',
    father: cId('canossa_1096', 'boniface'), fatherDied: 1052,
    mother: cId('canossa_1096', 'beatrice'), motherDead: true,
    founder: cId('canossa_1096', 'adalbert_atto'), depth: 4,
    spouse: null,
    children: [],
    siblings: ['Beatrice of Canossa', 'Frederick of Canossa'],
    elsewhere: [
      { id: cId('canossa_1096', 'theoderic_bar'), home: 'nancy' }
    ],
    notHousehold: [cId('canossa_1096', 'theoderic_bar')]
  },
  {
    scenario: 'rodrigo_diaz_1096', realm: 'valencia_1096',
    father: cId('valencia_1096', 'diego_lainez'), fatherDied: 1058,
    mother: cId('valencia_1096', 'teresa_rodriguez'), motherDead: true,
    founder: cId('valencia_1096', 'lain_calvo'), depth: 7,
    spouse: cId('valencia_1096', 'jimena_diaz'),
    children: ['Diego Rodriguez', 'Cristina Rodriguez', 'Maria Rodriguez'],
    siblings: [],
    elsewhere: [],
    notHousehold: []
  },
  {
    scenario: 'yaghi_siyan_1096', realm: 'antioch_1096',
    father: null, fatherDied: null,
    mother: null, motherDead: null,
    founder: 'self', depth: 1,
    spouse: null,
    children: ['Shams al-Dawla'],
    siblings: [],
    elsewhere: [],
    notHousehold: []
  }
];

test('all 1096 revisions copy the eight courts cleanly without duplicating outside rulers', async function ({ page }, info) {
  await openGame(page, info);
  const result = await page.evaluate(function (realmIds) {
    const bm = FB.bookmark('1096');
    const baseline = FB.bookmark('1096', 'baseline');
    const western = FB.bookmark('1096', 'western_expeditions_v1');
    const active = FB.bookmarkRevisions('1096');
    function courtMap(rev) {
      const out = {};
      realmIds.forEach(function (rid) {
        const r = (rev.realms || []).find(function (row) { return row.id === rid; });
        out[rid] = r && r.royalCourt || null;
      });
      return out;
    }
    const baseCourts = courtMap(baseline), westCourts = courtMap(western), currCourts = courtMap(bm);
    const outsideRulers = ['Roger I', 'Berkyaruk', 'Alfonso VI', 'William IX'];
    const duplicated = [];
    realmIds.forEach(function (rid) {
      const court = baseCourts[rid];
      (court && court.members || []).forEach(function (m) {
        if (outsideRulers.indexOf(m.name) >= 0) duplicated.push(rid + ':' + m.name);
      });
    });
    const descs = {};
    ['alexios_1096', 'kilij_arslan_1096', 'godfrey_1096', 'raymond_1096',
      'bohemond_1096', 'matilda_1096', 'rodrigo_diaz_1096', 'yaghi_siyan_1096'].forEach(function (id) {
      const sc = FBDATA.startScenarios.find(function (s) { return s.id === id; });
      descs[id] = sc && sc.familyPresets && sc.familyPresets.standard && sc.familyPresets.standard.desc || '';
    });
    return {
      revisionsValid: active.every(function (rev) { return FB.validateBookmark(rev).length === 0; }),
      bounded: realmIds.every(function (rid) { return baseCourts[rid] && baseCourts[rid].members.length <= 24; }),
      westernMatchesBaseline: JSON.stringify(westCourts) === JSON.stringify(baseCourts),
      activeMatchesBaseline: JSON.stringify(currCourts) === JSON.stringify(baseCourts),
      duplicated: duplicated,
      descs: descs
    };
  }, REALMS);

  expect(result.revisionsValid).toBe(true);
  expect(result.bounded).toBe(true);
  expect(result.westernMatchesBaseline).toBe(true);
  expect(result.activeMatchesBaseline).toBe(true);
  expect(result.duplicated).toEqual([]);
  expect(result.descs.alexios_1096).toContain('seven children');
  expect(result.descs.alexios_1096).toContain('Anna Dalassene');
  expect(result.descs.kilij_arslan_1096).toContain('Kulan Arslan');
  expect(result.descs.godfrey_1096).toContain('Godehilde');
  expect(result.descs.raymond_1096).toContain('Philippa');
  expect(result.descs.bohemond_1096).toContain('Tancred');
  expect(result.descs.bohemond_1096).toContain('Alberada');
  expect(result.descs.bohemond_1096).toContain('Bari');
  expect(result.descs.matilda_1096).toContain('Boniface');
  expect(result.descs.matilda_1096).toContain('Thierry');
  expect(result.descs.rodrigo_diaz_1096).toContain('Diego Laínez');
  expect(result.descs.yaghi_siyan_1096).toContain('Shams al-Dawla');
});

for (const def of STARTS) {
  test(def.scenario + ' opens in place inside its declared tree and keeps elsewhere kin out of the household', async function ({ page }, info) {
    await beginRuler1096(page, info, def.scenario);

    const inspect = function (d) {
      const s = FB.state, me = s.chars[s.player.charId];
      const father = me.fatherId && s.chars[me.fatherId] || null;
      const mother = me.motherId && s.chars[me.motherId] || null;
      const siblingIds = [];
      [father, mother].forEach(function (parent) {
        if (!parent) return;
        (parent.childrenIds || []).forEach(function (cid) {
          if (cid !== me.id && siblingIds.indexOf(cid) < 0) siblingIds.push(cid);
        });
      });
      const expectedFounder = d.founder === 'self' ? me.id : d.founder;
      const otherCourtsCompact = FB.campaignBookmark(s).realms.filter(function (r) {
        return r.royalCourt && r.id !== d.realm && s.realms[r.id];
      }).every(function (r) {
        return r.royalCourt.members.every(function (m) {
          const snap = FB.authoredRoyalMemberSnapshot(s, r.id, m.id);
          return m.alive !== false || !snap || !snap.charId;
        });
      });
      return {
        fatherId: me.fatherId || null,
        fatherDead: father ? !!father.dead : null,
        fatherDied: father && father.died !== undefined ? father.died : null,
        motherId: me.motherId || null,
        motherDead: mother ? !!mother.dead : null,
        motherHasMe: mother ? (mother.childrenIds || []).indexOf(me.id) >= 0 : null,
        founderOk: s.player.houseFounderId === expectedFounder,
        depth: FB.houseLineDepthOf(s, me),
        spouseId: me.spouseId || null,
        spouseInHousehold: me.spouseId ? FB.isHouseholdCharacter(s, me.spouseId) : null,
        children: (me.childrenIds || []).map(function (id) { return s.chars[id].name; }).sort(),
        childrenInHousehold: (me.childrenIds || []).every(function (id) { return FB.isHouseholdCharacter(s, id); }),
        siblings: siblingIds.map(function (id) { return s.chars[id].name; }).sort(),
        elsewhere: d.elsewhere.map(function (entry) {
          const c = s.chars[entry.id];
          return {
            id: entry.id,
            alive: !!(c && !c.dead),
            home: c ? FB.characterResidence(s, c) : null,
            household: c ? FB.isHouseholdCharacter(s, c.id) : null
          };
        }),
        notHousehold: d.notHousehold.map(function (id) { return FB.isHouseholdCharacter(s, id); }),
        otherCourtsCompact: otherCourtsCompact
      };
    };

    const opened = await page.evaluate(inspect, def);
    expect(opened).toEqual({
      fatherId: def.father,
      fatherDead: def.father ? true : null,
      fatherDied: def.fatherDied,
      motherId: def.mother,
      motherDead: def.motherDead,
      motherHasMe: def.mother ? true : null,
      founderOk: true,
      depth: def.depth,
      spouseId: def.spouse,
      spouseInHousehold: def.spouse ? true : null,
      children: def.children.slice().sort(),
      childrenInHousehold: true,
      siblings: def.siblings.slice().sort(),
      elsewhere: def.elsewhere.map(function (entry) {
        return { id: entry.id, alive: true, home: entry.home, household: false };
      }),
      notHousehold: def.notHousehold.map(function () { return false; }),
      otherCourtsCompact: true
    });

    await page.evaluate(function () {
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.game.setPaused(true);
    });
    expect(await page.evaluate(inspect, def)).toEqual(opened);
  });
}
