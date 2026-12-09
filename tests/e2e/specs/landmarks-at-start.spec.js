'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { restoreBookmark } = require('../support/game/bookmark-acceptance');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'index.html', 'data/bookmark_sources.js', 'data/buildings_landmarks.js', 'data/bookmark_manifest.js',
  'data/bookmark_476_wider.js', 'data/bookmark_493_world.js', 'data/story_ruler_agendas_568_east.js',
  'data/bookmark_634.js', 'data/government_rollout.js', 'data/islamic_rollout.js',
  'data/starts_york_wessex_867.js', 'data/bookmark_church_rulers.js', 'data/bookmark_1096_western_expeditions.js',
  'js/government_church_lands.js', 'js/world.js', 'js/fortifications.js', 'js/bookmark_sources.js', 'js/bookmark_composition.js',
  'js/main.js', 'js/save.js', 'js/save_v4.js', 'js/population.js', 'js/market.js', 'js/treasury.js'
]);

const S = 'standing', R = 'ruined';

/* The landmark counties these starts use (data/buildings_landmarks.js). */
const COUNTY = {
  old_st_peters:'roma', san_vitale:'ravenna', palatine_chapel:'aachen', santiago_cathedral:'santiago',
  st_marks_basilica:'venezia', cluny_abbey:'macon', pisa_cathedral:'pisa', westminster_abbey:'london',
  durham_cathedral:'durham', notre_dame_paris:'paris', hagia_sophia:'constantinople',
  holy_sepulchre:'jerusalem', hagios_demetrios:'thessaloniki', zvartnots:'dvin', ani_cathedral:'ani',
  st_sophia_kiev:'kiev', st_sophia_novgorod:'novgorod', maryam_tsion:'axum', lalibela_churches:'lalibela',
  dome_of_the_rock:'jerusalem', great_mosque_damascus:'damascus', great_mosque_kairouan:'kairouan',
  great_mosque_cordoba:'cordoba', great_mosque_samarra:'samarra', al_azhar:'fustat', al_qarawiyyin:'fes',
  arch_of_ctesiphon:'baghdad', adur_gushnasp:'tabriz', pharos_of_alexandria:'alexandria',
  uppsala_temple:'uppsala'
};

/* Each start's fresh revision and the landmarks that stood, or lay in ruins,
   when it opens, in declaration order. Works unfinished at a start are absent:
   San Vitale before 568, the Palatine Chapel at 800, Damascus at 711, St Mark's
   at 1066, Cluny, Pisa and Durham at 1096, Santiago and Lalibela at 1204 and
   Notre-Dame at every start. */
const STARTS = {
  '451':{ revision:'baseline', landmarks:[['old_st_peters',S],['holy_sepulchre',S],['hagios_demetrios',S],
    ['maryam_tsion',S],['pharos_of_alexandria',S]] },
  '476':{ revision:'wider_v2', landmarks:[['old_st_peters',S],['holy_sepulchre',S],['hagios_demetrios',S],
    ['maryam_tsion',S],['pharos_of_alexandria',S]] },
  '493':{ revision:'world_v2', landmarks:[['old_st_peters',S],['holy_sepulchre',S],['hagios_demetrios',S],
    ['maryam_tsion',S],['pharos_of_alexandria',S]] },
  '568':{ revision:'eastern_courts_v3', landmarks:[['old_st_peters',S],['san_vitale',S],['hagia_sophia',S],
    ['holy_sepulchre',S],['hagios_demetrios',S],['maryam_tsion',S],['arch_of_ctesiphon',S],
    ['adur_gushnasp',S],['pharos_of_alexandria',S]] },
  '634':{ revision:'core_courts_v4', landmarks:[['old_st_peters',S],['san_vitale',S],['hagia_sophia',S],
    ['holy_sepulchre',S],['hagios_demetrios',S],['maryam_tsion',S],['arch_of_ctesiphon',S],
    ['adur_gushnasp',S],['pharos_of_alexandria',S],['uppsala_temple',S]] },
  '711':{ revision:'terrain_v2_governments_v2', landmarks:[['old_st_peters',S],['san_vitale',S],['hagia_sophia',S],
    ['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',S],['maryam_tsion',S],['dome_of_the_rock',S],
    ['great_mosque_kairouan',S],['arch_of_ctesiphon',S],['adur_gushnasp',S],['pharos_of_alexandria',S],
    ['uppsala_temple',S]] },
  '800':{ revision:'inhabited_v2_governments_v2_islamic_v1_learning_v1', landmarks:[['old_st_peters',S],
    ['san_vitale',S],['hagia_sophia',S],['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',S],
    ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
    ['great_mosque_cordoba',S],['arch_of_ctesiphon',R],['adur_gushnasp',S],['pharos_of_alexandria',S],
    ['uppsala_temple',S]] },
  '867':{ revision:'governments_v2_islamic_v1_norse_york_v1', landmarks:[['old_st_peters',S],['san_vitale',S],
    ['palatine_chapel',S],['hagia_sophia',S],['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',S],
    ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
    ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_qarawiyyin',S],['arch_of_ctesiphon',R],
    ['adur_gushnasp',S],['pharos_of_alexandria',S],['uppsala_temple',S]] },
  '1066':{ revision:'governments_v2_islamic_v1_institutions_v1', landmarks:[['old_st_peters',S],['san_vitale',S],
    ['palatine_chapel',S],['westminster_abbey',S],['hagia_sophia',S],['holy_sepulchre',S],
    ['hagios_demetrios',S],['zvartnots',R],['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],
    ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
    ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],['al_qarawiyyin',S],
    ['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S],['uppsala_temple',S]] },
  '1096':{ revision:'church_rulers_v1', landmarks:[['old_st_peters',S],['san_vitale',S],['palatine_chapel',S],
    ['st_marks_basilica',S],['westminster_abbey',S],['hagia_sophia',S],['holy_sepulchre',S],
    ['hagios_demetrios',S],['zvartnots',R],['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],
    ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
    ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],['al_qarawiyyin',S],
    ['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S],['uppsala_temple',R]] },
  '1204':{ revision:'church_rulers_v1', landmarks:[['old_st_peters',S],['san_vitale',S],['palatine_chapel',S],
    ['st_marks_basilica',S],['cluny_abbey',S],['pisa_cathedral',S],['westminster_abbey',S],
    ['durham_cathedral',S],['hagia_sophia',S],['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',R],
    ['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],['maryam_tsion',S],
    ['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
    ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],['al_qarawiyyin',S],
    ['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S]] },
  '1241':{ revision:'church_rulers_v1', landmarks:[['old_st_peters',S],['san_vitale',S],['palatine_chapel',S],
    ['santiago_cathedral',S],['st_marks_basilica',S],['cluny_abbey',S],['pisa_cathedral',S],
    ['westminster_abbey',S],['durham_cathedral',S],['hagia_sophia',S],['holy_sepulchre',S],
    ['hagios_demetrios',S],['zvartnots',R],['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],
    ['maryam_tsion',S],['lalibela_churches',S],['dome_of_the_rock',S],['great_mosque_damascus',S],
    ['great_mosque_kairouan',S],['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],
    ['al_qarawiyyin',S],['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S]] }
};

/* Starting setup may differ only here, and only because of the placed records:
   county people, the markets they feed, the treasury that pays upkeep (each
   realm's opening purse and the accounts) and a church protector's share,
   which follows the income and levy those counties raise. */
const SETUP_DIFFERENCES = ['churchLands', 'market', 'population', 'realms', 'treasuryAccounting'];

function ledgerRow(row) {
  const record = { s:0, id:row[0], devGranted:0 };
  if (row[1] === R) record.ruined = true;
  return COUNTY[row[0]] + ' ' + JSON.stringify(record);
}

/* Observes the same date twice with one seed and uid: first with its list
   taken off the fresh world, then as shipped. Returns what differs. */
async function openingComparison(page, id) {
  return page.evaluate(function (input) {
    return new Promise(function (resolve, reject) {
      const id = input.id, raw = FBDATA.bookmarks[id];
      if (!raw) { reject(new Error('Withheld ' + id + ': ' + JSON.stringify(FB.bookmarkRuntimeDiagnostics()))); return; }
      raw.hidden = false;
      FB.activateBookmark(id, null, function (error) {
        if (error) { reject(error); return; }
        try { resolve(compare()); } catch (failure) { reject(failure); }
      });
      function canonical(value) {
        if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
        if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(function (key) {
          return JSON.stringify(key) + ':' + canonical(value[key]);
        }).join(',') + '}';
        return JSON.stringify(value === undefined ? null : value);
      }
      function compare() {
        const fortId = FB.fortificationBuildingId(), revision = raw.revision || 'baseline';
        const isLandmark = function (r) { return !!(r && FBDATA.buildings[r.id] && FBDATA.buildings[r.id].landmark); };
        function forts(buildings) {
          const rows = [];
          Object.keys(buildings || {}).sort().forEach(function (pid) {
            (buildings[pid] || []).forEach(function (r) { if (r && r.id === fortId) rows.push(pid + ' ' + canonical(r)); });
          });
          return rows;
        }
        const steps = [], initialize = FB.initializeOpeningLandmarks;
        FB.initializeOpeningLandmarks = function (s) {
          const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
          const fortsBefore = canonical(forts(s.buildings));
          const applied = initialize(s);
          const after = JSON.parse(JSON.stringify(s));
          delete after.openingLandmarkState;
          after.buildings = JSON.parse(before).buildings;
          steps.push({ applied:applied, onlyLedger:JSON.stringify(after) === before, rng:rng === FB.getRngState(),
            uid:uid === FB.getUidCounter(), forts:fortsBefore === canonical(forts(s.buildings)) });
          return applied;
        };
        const uid0 = FB.getUidCounter();
        function observe() {
          FB.setUidCounter(uid0);
          FB.game.pending = { seed:'LANDMARKS-AT-START', bookmarkId:id };
          if (FB.game.startObserve() === false) throw new Error('Observer start was rejected for ' + id);
          FB.game.setPaused(true);
          return { text:JSON.stringify(FB.state), rng:FB.getRngState(), uid:FB.getUidCounter() };
        }
        const shipped = raw.revisions, owner = shipped ? shipped[revision] : raw, list = owner.openingLandmarks;
        try {
          if (shipped) {
            const revisions = Object.assign({}, shipped), layer = Object.assign({}, owner);
            delete layer.openingLandmarks;
            revisions[revision] = layer;
            raw.revisions = revisions;
          } else delete raw.openingLandmarks;
          var without = observe();
        } finally {
          if (shipped) raw.revisions = shipped; else raw.openingLandmarks = list;
        }
        const withList = observe();
        FB.initializeOpeningLandmarks = initialize;
        const counts = {};
        Object.keys(input.county).forEach(function (bid) { counts[bid] = FB.buildingWorldCount(FB.state, bid); });
        const a = JSON.parse(withList.text), b = JSON.parse(without.text), placed = [];
        const fortsWith = forts(a.buildings), fortsWithout = forts(b.buildings);
        const marker = a.openingLandmarkState;
        delete a.openingLandmarkState;
        Object.keys(a.buildings).forEach(function (pid) {
          a.buildings[pid] = a.buildings[pid].filter(function (r) {
            if (!isLandmark(r)) return true;
            placed.push(pid + ' ' + JSON.stringify(r));
            return false;
          });
        });
        [a, b].forEach(function (s) {
          Object.keys(s.buildings).forEach(function (pid) { if (!s.buildings[pid].length) delete s.buildings[pid]; });
        });
        const sameBuildings = canonical(a.buildings) === canonical(b.buildings);
        b.buildings = a.buildings;
        const changed = Object.keys(Object.assign({}, a, b)).filter(function (key) {
          return canonical(a[key]) !== canonical(b[key]);
        }).sort();
        const people = a.population && b.population ? Object.keys(Object.assign({}, a.population.counties,
          b.population.counties)).filter(function (pid) {
          return canonical(a.population.counties[pid]) !== canonical(b.population.counties[pid]);
        }).sort() : null;
        const realmFields = [];
        Object.keys(Object.assign({}, a.realms, b.realms)).forEach(function (rid) {
          const x = a.realms[rid] || {}, y = b.realms[rid] || {};
          Object.keys(Object.assign({}, x, y)).forEach(function (key) {
            if (canonical(x[key]) !== canonical(y[key]) && realmFields.indexOf(key) < 0) realmFields.push(key);
          });
        });
        return { revision:revision, start:[a.start.id, a.start.revision], marker:marker, steps:steps,
          rng:withList.rng === without.rng, uid:withList.uid === without.uid, sameBuildings:sameBuildings,
          forts:{ same:canonical(fortsWith) === canonical(fortsWithout), count:fortsWith.length,
            migration:[a.fortMigration, b.fortMigration] },
          placed:placed.sort(), counts:counts, changed:changed, people:people, realmFields:realmFields.sort() };
      }
    });
  }, { id:id, county:COUNTY });
}

test('each start declares its landmarks only in its fresh world, in inhabited counties, and older revisions declare none',
  async function ({ page }, info) {
    await openGame(page, info);
    const result = await page.evaluate(function (ids) {
      const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter(), out = {};
      ids.forEach(function (id) {
        const raw = FBDATA.bookmarks[id];
        if (!raw) { out[id] = { withheld:FB.bookmarkRuntimeDiagnostics() }; return; }
        const revision = raw.revision || 'baseline', fresh = FB.bookmark(id);
        const plan = FB.compileOpeningLandmarks(fresh), inhabited = {};
        (fresh.provinces || []).forEach(function (p) { inhabited[p.id] = !p.wasteland; });
        out[id] = {
          revision:revision, plan:plan,
          inhabited:plan.placements.filter(function (row) { return inhabited[row.countyId] !== true; })
            .map(function (row) { return row.countyId; }),
          early:plan.placements.filter(function (row) {
            return !(FBDATA.buildings[row.buildingId].applicability.yearMin <= fresh.date.year);
          }).map(function (row) { return row.buildingId; }),
          // A world with revisions keeps the list off its root and baseline layer.
          shared:!!raw.revisions && (raw.openingLandmarks !== undefined ||
            raw.revisions.baseline.openingLandmarks !== undefined),
          retained:FB.bookmarkRevisions(id).filter(function (world) {
            return (world.revision || 'baseline') !== revision;
          }).map(function (world) {
            const p = FB.compileOpeningLandmarks(world);
            return { revision:world.revision,
              declared:world.openingLandmarks !== undefined || p.explicit || p.placements.length > 0 };
          })
        };
      });
      out.pure = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
      return out;
    }, Object.keys(STARTS));
    expect(result.pure).toBe(true);
    Object.keys(STARTS).forEach(function (id) {
      const row = result[id], want = STARTS[id];
      expect(row.withheld, id + ' is published').toBeUndefined();
      expect(row.revision, id + ' fresh revision').toBe(want.revision);
      expect(row.plan.errors, id).toEqual([]);
      expect(row.plan.explicit, id).toBe(true);
      expect(row.plan.placements, id).toEqual(want.landmarks.map(function (pair) {
        return { countyId:COUNTY[pair[0]], buildingId:pair[0], condition:pair[1] };
      }));
      expect(row.inhabited, id + ' uninhabited counties').toEqual([]);
      expect(row.early, id + ' landmarks before their first year').toEqual([]);
      expect(row.shared, id + ' list outside the fresh revision').toBe(false);
      if (id !== '451') expect(row.retained.length, id + ' retained revisions').toBeGreaterThan(0);
      row.retained.forEach(function (world) {
        expect(world.declared, id + '/' + world.revision + ' declares no landmarks').toBe(false);
      });
    });
    // The released worlds' baselines are among the retained revisions above.
    expect(result['867'].retained.map(function (w) { return w.revision; })).toContain('baseline');
    expect(result['1066'].retained.map(function (w) { return w.revision; })).toContain('baseline');
  });

for (const id of Object.keys(STARTS)) {
  test('the ' + id + ' start opens with its landmarks beside the same forts, ledger and draws as without them',
    async function ({ page }, info) {
      await openGame(page, info);
      const want = STARTS[id], result = await openingComparison(page, id);
      const counties = want.landmarks.map(function (pair) { return COUNTY[pair[0]]; });
      expect(result.revision).toBe(want.revision);
      expect(result.start).toEqual([id, want.revision]);
      expect(result.marker).toEqual({ version:1, bookmarkId:id, revision:want.revision });
      // Without its list the step does nothing; with it, it adds only ledger records.
      expect(result.steps).toEqual([
        { applied:false, onlyLedger:true, rng:true, uid:true, forts:true },
        { applied:true, onlyLedger:true, rng:true, uid:true, forts:true }
      ]);
      expect(result.placed).toEqual(want.landmarks.map(ledgerRow).sort());
      Object.keys(COUNTY).forEach(function (bid) {
        const listed = want.landmarks.some(function (pair) { return pair[0] === bid; });
        expect(result.counts[bid], id + ' copies of ' + bid).toBe(listed ? 1 : 0);
      });
      // Every other building, every fort and the random draws match the world without them.
      expect({ rng:result.rng, uid:result.uid, sameBuildings:result.sameBuildings, forts:result.forts.same })
        .toEqual({ rng:true, uid:true, sameBuildings:true, forts:true });
      expect(result.forts.migration[0]).toBe(result.forts.migration[1]);
      expect(result.changed.filter(function (key) { return SETUP_DIFFERENCES.indexOf(key) < 0; }),
        id + ' setup changed outside population, market and treasury: ' + result.changed.join(', ')).toEqual([]);
      expect(result.realmFields.filter(function (key) { return key !== 'treasury'; }),
        id + ' realm fields changed besides the opening purse').toEqual([]);
      if (result.people) {
        expect(result.people.filter(function (pid) { return counties.indexOf(pid) < 0; }),
          id + ' county people changed outside landmark counties').toEqual([]);
      }
    });
}

test('a saved start keeps its landmarks through restore, and the retained 1096 world opens without them',
  async function ({ page }, info) {
    await openGame(page, info);
    const fresh = await openingComparison(page, '1096');
    expect(fresh.marker).toEqual({ version:1, bookmarkId:'1096', revision:'church_rulers_v1' });
    const saved = await page.evaluate(function () {
      window.__landmarkApplies = 0;
      const initialize = FB.initializeOpeningLandmarks;
      FB.initializeOpeningLandmarks = function (s) {
        const applied = initialize(s);
        if (applied) window.__landmarkApplies++;
        return applied;
      };
      return { text:FB.save.serialize(), buildings:FB.state.buildings, marker:FB.state.openingLandmarkState };
    });
    await restoreBookmark(page, saved.text);
    expect(await page.evaluate(function () {
      return { buildings:FB.state.buildings, marker:FB.state.openingLandmarkState, applies:window.__landmarkApplies,
        revision:FB.state.start.revision };
    })).toEqual({ buildings:saved.buildings, marker:saved.marker, applies:0, revision:'church_rulers_v1' });

    // The fresh world before these lists stays as it was released.
    const retained = await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        FBDATA.bookmarks['1096'].revision = 'western_expeditions_v1';
        FB.activateBookmark('1096', null, function (error) {
          if (error) { reject(error); return; }
          FB.game.pending = { seed:'LANDMARKS-RETAINED', bookmarkId:'1096' };
          if (FB.game.startObserve() === false) { reject(new Error('Observer start was rejected.')); return; }
          FB.game.setPaused(true);
          const s = FB.state, landmarks = [];
          Object.keys(s.buildings).forEach(function (pid) {
            s.buildings[pid].forEach(function (r) {
              if (r && FBDATA.buildings[r.id] && FBDATA.buildings[r.id].landmark) landmarks.push(pid + ':' + r.id);
            });
          });
          resolve({ revision:s.start.revision, marker:s.openingLandmarkState, landmarks:landmarks,
            applies:window.__landmarkApplies });
        });
      });
    });
    expect(retained).toEqual({ revision:'western_expeditions_v1', marker:undefined, landmarks:[], applies:0 });
  });
