'use strict';
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { dependsOnRuntime } = require('../support/runtime-dependencies');

test.describe.configure({ mode:'parallel' });

dependsOnRuntime(__filename, [
  'index.html', 'data/technology.js', 'data/map_data.js', 'data/cultures.js', 'data/units.js',
  'data/buildings_high_medieval.js',
  'js/technology.js', 'js/actions.js', 'js/fortifications.js', 'js/world.js',
  'js/lordships.js', 'js/population.js', 'js/treasury.js', 'js/building_operations.js'
]);

/* The six high medieval buildings of the East. Each row names its technology, its first
   year, a culture and faith that match it, the kind of special effect and any terrain. */
const ROWS = {
  imperial_silk_house:{ tech:'horizontal_loom', year:900, culture:'greek', faith:'orthodox', special:null, terrain:null },
  icon_workshop:{ tech:'scriptoria', year:843, culture:'greek', faith:'orthodox', special:null, terrain:null },
  cave_monastery:{ tech:'terrace_farming', year:1050, culture:'rus', faith:'orthodox', special:'pilgrimage', terrain:'hills' },
  khachkar_yard:{ tech:'lime_mortar', year:879, culture:'armenian', faith:'eastern', special:null, terrain:null },
  sufi_lodge:{ tech:'scholarly_networks', year:1050, culture:'arabic', faith:'sunni', special:null, terrain:null },
  furusiyya_ground:{ tech:'mounted_archery', year:1100, culture:'arabic', faith:'sunni', special:'unit', terrain:null }
};
const IDS = Object.keys(ROWS);

/* The household rules its home and York as a landed lord in 1241 with every
   identity unmatched: Latin Frankish residents and a Latin Frankish ruler. */
async function prepareLord(page) {
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const s = FB.state, p = s.player;
    p.tier = 4; p.provs = [p.provinceId, 'york']; p.gold = 100000; p.liege = null;
    for (const pid of p.provs) {
      s.owner[pid] = s.holder[pid] = 'player'; s.dev[pid] = 8;
      s.buildings[pid] = [];
      FB.invalidateBuildingIndex(s, pid);
    }
    FB.foundPlayerRealm(s);
    for (const pid of p.provs) {
      FB.rememberSettlementSites(s, pid);
      for (let slot = 1; slot < FB.settlementVisibleCount(s, pid); slot++) {
        if (!FB.assignSettlementLordship(s, pid, slot, p.charId)) throw new Error('Site grant failed');
      }
      s.population.counties[pid].identity.culture = 'frankish';
      s.population.counties[pid].identity.religion = 'catholic';
    }
    const me = s.chars[p.charId];
    me.culture = 'frankish'; me.religion = 'catholic';
    FB.invalidateSettlementLordships(s); FB.invalidateFortIndex();
    s.wars = {}; s.armies = []; s.greatHolyWar = null;
    s.date.year = 1241;
    FB.game.setPaused(true);
  });
}

test('the six eastern buildings are valid special buildings with affinity, a hard review and plain text',
  async function ({ page }, info) {
    await openGame(page, info);
    const r = await page.evaluate(function (rows) {
      const faults = [];
      Object.keys(rows).forEach(function (id) {
        const row = rows[id], def = FBDATA.buildings[id], table = FBDATA.buildings_high_medieval[id];
        const fault = function (text) { faults.push(id + ': ' + text); };
        if (!def || !table) { fault('missing'); return; }
        if (def.requiresTech !== row.tech || !FBDATA.tech[row.tech]) fault('technology');
        if (def.cost < 60 || def.cost > 180) fault('cost');
        if (typeof def.upkeep !== 'number') fault('upkeep');
        if (def.maxCounty !== 1) fault('one per county');
        if ((def.research || 0) > 1) fault('research');
        if (!FB.BUILDING_ROLES[def.role] || def.role === 'unassigned' || def.fort) fault('role');
        if (!def.applicability || def.applicability.yearMin !== row.year || def.applicability.yearMax !== undefined ||
            Object.keys(def.applicability).length !== 1) fault('dates');
        if ((def.terrains ? def.terrains[0] : null) !== row.terrain) fault('terrain');
        const a = def.affinity;
        if (!a || !a.rulerBonus || !a.countyBonus) fault('affinity');
        else {
          const sum = function (o) { return Object.keys(o).reduce(function (n, k) { return n + o[k]; }, 0); };
          if (!(sum(a.countyBonus) > sum(a.rulerBonus))) fault('the county bonus is not the larger');
        }
        if ((def.special ? def.special.kind : null) !== row.special) fault('special kind');
        const review = FBDATA.techImpactReviews.features['building_' + id];
        if (!review || review.mode !== 'hard' || review.tech.join() !== row.tech || !review.fallback) fault('review');
        const text = [def.name, def.desc].join(' ');
        if (/[—`']/.test(text) || text.indexOf('${') >= 0) fault('text');
      });
      return { faults:faults, owned:Object.keys(FBDATA.buildings_high_medieval).sort(),
        buildingErrors:FB.validateBuildingData(FBDATA.buildings, true),
        techErrors:FB.validateTechnologyData(true) };
    }, ROWS);
    expect(r.faults).toEqual([]);
    expect(r.owned).toEqual(expect.arrayContaining(IDS));
    expect(r.buildingErrors).toEqual([]);
    expect(r.techErrors).toEqual([]);
  });

test('each building can be raised by a matching holder with its technology and refuses every unmet requirement',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (rows) {
      const s = FB.state, pid = 'york', me = s.chars[s.player.charId], identity = s.population.counties[pid].identity;
      const knowledge = FB.realmTechRecord(s), out = {}, province = FB.world.byId[pid], terrain = province.terrain;
      knowledge.active = []; knowledge.progress = {}; knowledge.priorities = {};
      function setMatch(row, match) {
        me.culture = match ? row.culture : 'frankish'; me.religion = match ? row.faith : 'catholic';
        identity.culture = match ? row.culture : 'frankish'; identity.religion = match ? row.faith : 'catholic';
      }
      Object.keys(rows).forEach(function (id) {
        const row = rows[id], def = FBDATA.buildings[id], res = {};
        province.terrain = row.terrain || 'farmland';
        s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
        s.dev[pid] = 8; s.date.year = 1241;
        setMatch(row, true);
        knowledge.completed = [];
        res.noTech = FB.canBuildAt(s, pid, 0, id);
        knowledge.completed = [row.tech];
        s.date.year = row.year - 1; res.early = FB.canBuildAt(s, pid, 0, id); s.date.year = 1241;
        s.dev[pid] = def.devMin - 1; res.lowDev = FB.canBuildAt(s, pid, 0, id); s.dev[pid] = 8;
        if (row.terrain) {
          province.terrain = 'farmland'; res.wrongTerrain = FB.canBuildAt(s, pid, 0, id); province.terrain = row.terrain;
        }
        setMatch(row, false);
        res.neither = FB.canBuildAt(s, pid, 0, id);
        res.neitherStatus = FB.buildingAffinityStatus(s, pid, 0, id).constructable;
        setMatch(row, true);
        res.can = FB.canBuildAt(s, pid, 0, id);
        const cost = FB.buildCost(s, pid, id), before = s.player.gold;
        res.built = !!FB.build(s, pid, 0, id);
        res.spent = Math.abs(before - s.player.gold - cost) < 1e-6;
        res.standing = FB.builtIn(s, pid).filter(function (b) { return b.id === id; }).length;
        res.limit = FB.canBuildAt(s, pid, 1, id);
        res.again = FB.canBuildAt(s, pid, 0, id);
        out[id] = res;
      });
      province.terrain = terrain;
      return out;
    }, ROWS);
    IDS.forEach(function (id) {
      const expected = { noTech:false, early:false, lowDev:false, neither:false, neitherStatus:false,
        can:true, built:true, spent:true, standing:1, limit:false, again:false };
      if (ROWS[id].terrain) expected.wrongTerrain = false;
      expect(r[id], id).toEqual(expected);
    });
  });

test('ruler only, county only, both and idle give each building its own bonuses, and ruler or county alone can build it',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (rows) {
      const s = FB.state, pid = 'york', me = s.chars[s.player.charId], identity = s.population.counties[pid].identity;
      const province = FB.world.byId[pid], terrain = province.terrain, out = {};
      Object.keys(rows).forEach(function (id) {
        const row = rows[id], def = FBDATA.buildings[id], a = def.affinity;
        const knowledge = FB.realmTechRecord(s);
        province.terrain = row.terrain || 'farmland';
        knowledge.completed = [row.tech]; knowledge.active = [];
        s.buildings[pid] = [{ s:0, id:id }]; FB.invalidateBuildingIndex(s, pid);
        function state(ruler, county) {
          me.culture = ruler ? row.culture : 'frankish'; me.religion = ruler ? row.faith : 'catholic';
          identity.culture = county ? row.culture : 'frankish'; identity.religion = county ? row.faith : 'catholic';
        }
        function read() {
          const status = FB.buildingAffinityStatus(s, pid, 0, id), county = {}, personal = FB.buildingRulerBonuses(s);
          Object.keys(a.countyBonus).forEach(function (key) { county[key] = FB.buildingBonusIn(s, pid, key); });
          return { code:status.code, constructable:status.constructable,
            upkeep:FB.buildingBonusIn(s, pid, 'upkeep'), county:county,
            piety:personal.piety, prestige:personal.prestige,
            specials:def.special ? FB.buildingSpecials(s, undefined, def.special.kind).filter(function (row2) {
              return row2.buildingId === id;
            }).length : 0 };
        }
        const res = {};
        state(true, true); res.both = read();
        state(true, false); res.ruler = read();
        state(false, true); res.county = read();
        state(false, false); res.idle = read();
        // Ruler alone, or county alone, may start a new copy.
        s.buildings[pid] = []; FB.invalidateBuildingIndex(s, pid);
        state(true, false); res.rulerBuilds = FB.canBuildAt(s, pid, 0, id);
        state(false, true); res.countyBuilds = FB.canBuildAt(s, pid, 0, id);
        state(false, false); res.idleBuilds = FB.canBuildAt(s, pid, 0, id);
        res.def = { upkeep:def.upkeep, county:a.countyBonus, ruler:a.rulerBonus, special:def.special ? def.special.kind : null };
        out[id] = res;
      });
      province.terrain = terrain;
      return out;
    }, ROWS);
    IDS.forEach(function (id) {
      const x = r[id], d = x.def, personal0 = { piety:0, prestige:0 };
      const rulerPersonal = { piety:d.ruler.piety || 0, prestige:d.ruler.prestige || 0 };
      const on = d.special ? 1 : 0;
      expect(x.both.code, id).toBe('both');
      expect(x.ruler.code, id).toBe('holder');
      expect(x.county.code, id).toBe('county');
      expect(x.idle.code, id).toBe('idle');
      [x.both, x.ruler, x.county].forEach(function (row) { expect(row.upkeep, id).toBe(d.upkeep); expect(row.constructable, id).toBe(true); });
      expect(x.idle.upkeep, id).toBe(0);
      expect(x.idle.constructable, id).toBe(false);
      Object.keys(d.county).forEach(function (key) {
        expect(x.both.county[key], id + ' both ' + key).toBeCloseTo(d.county[key], 9);
        expect(x.county.county[key], id + ' county ' + key).toBeCloseTo(d.county[key], 9);
        expect(x.ruler.county[key], id + ' ruler ' + key).toBe(0);
        expect(x.idle.county[key], id + ' idle ' + key).toBe(0);
      });
      expect(x.both.piety, id).toBeCloseTo(rulerPersonal.piety, 9);
      expect(x.both.prestige, id).toBeCloseTo(rulerPersonal.prestige, 9);
      expect(x.ruler.piety, id).toBeCloseTo(rulerPersonal.piety, 9);
      expect(x.ruler.prestige, id).toBeCloseTo(rulerPersonal.prestige, 9);
      expect({ piety:x.county.piety, prestige:x.county.prestige }, id).toEqual(personal0);
      expect({ piety:x.idle.piety, prestige:x.idle.prestige }, id).toEqual(personal0);
      expect([x.both.specials, x.ruler.specials, x.county.specials, x.idle.specials], id).toEqual([on, on, on, 0]);
      expect([x.rulerBuilds, x.countyBuilds, x.idleBuilds], id).toEqual([true, true, false]);
    });
  });

test('the furusiyya ground adds horse archers and the cave monastery pays visitor gold only while active',
  async function ({ page }, info) {
    await openGame(page, info);
    await prepareLord(page);
    const r = await page.evaluate(function (rows) {
      const s = FB.state, p = s.player, pid = 'york', me = s.chars[p.charId], identity = s.population.counties[pid].identity;
      const province = FB.world.byId[pid], terrain = province.terrain;
      function set(id, active) {
        const row = rows[id];
        me.culture = active ? row.culture : 'frankish'; me.religion = active ? row.faith : 'catholic';
        identity.culture = active ? row.culture : 'frankish'; identity.religion = active ? row.faith : 'catholic';
        s.buildings[pid] = [{ s:0, id:id }]; FB.invalidateBuildingIndex(s, pid);
      }
      const out = {};
      ['on', 'off'].forEach(function (mode) {
        const active = mode === 'on', row = {};
        set('furusiyya_ground', active);
        row.men = FB.buildingSpecialUnits(s, 'player').filter(function (u) { return u.buildingId === 'furusiyya_ground'; })
          .map(function (u) { return u.unitClass + ':' + u.men; });
        province.terrain = 'hills';
        set('cave_monastery', active);
        row.pilgrim = FB.buildingPilgrimIncome(s).filter(function (u) { return u.buildingId === 'cave_monastery'; })
          .map(function (u) { return u.gold >= 0 && u.gold <= FBDATA.buildings.cave_monastery.special.goldCap; });
        out[mode] = row;
      });
      province.terrain = terrain;
      return out;
    }, ROWS);
    expect(r.on).toEqual({ men:['horsearcher:15'], pilgrim:[true] });
    expect(r.off).toEqual({ men:[], pilgrim:[] });
  });

test('Byzantine, Rus, Caucasian, Ayyubid and Seljuk rulers each have a building to raise or research toward at the 1066 to 1241 starts',
  async function ({ page }, info) {
    await openGame(page, info);
    await startDeterministicGame(page);
    const r = await page.evaluate(function (ids) {
      const s = FB.state, out = {};
      const rulers = {
        byzantine:[['greek', 'orthodox']],
        rus:[['rus', 'orthodox']],
        caucasian:[['armenian', 'eastern'], ['georgian', 'orthodox']],
        ayyubid:[['arabic', 'sunni']],
        seljuk:[['turkic', 'sunni'], ['persian', 'sunni']]
      };
      function matches(def, culture, faith) {
        const a = def.affinity;
        return (a.cultures || []).some(function (id) { return FB.cultureIsA(culture, id, s); }) ||
          (a.faiths || []).some(function (id) { return FB.faithIsA(faith, id, s); });
      }
      Object.keys(rulers).forEach(function (region) {
        out[region] = {};
        rulers[region].forEach(function (ruler) {
          [1066, 1096, 1204, 1241].forEach(function (year) {
            const key = ruler.join('/') + ' ' + year;
            out[region][key] = ids.filter(function (id) {
              const def = FBDATA.buildings[id], span = FB.techHistoricalWindow(s, def.requiresTech);
              return def.applicability.yearMin <= year && span && span.attested[0] <= year && matches(def, ruler[0], ruler[1]);
            }).length;
          });
        });
      });
      return out;
    }, IDS);
    Object.keys(r).forEach(function (region) {
      Object.keys(r[region]).forEach(function (key) { expect(r[region][key], region + ' ' + key).toBeGreaterThan(0); });
    });
  });
