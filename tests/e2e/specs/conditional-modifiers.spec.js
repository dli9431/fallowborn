'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/modifiers.js',
  'data/modifiers_conditional.js',
  'data/fx_keys.js',
  'data/technology.js',
  'data/climate.js',
  'data/travel.js',
  'data/buildings_landmarks.js',
  'data/bookmark_sources.js',
  'js/modifiers.js',
  'js/population.js',
  'js/technology.js',
  'js/climate.js',
  'js/wars.js',
  'js/mods.js',
  'js/main.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { installPageGuards } = require('../support/page-contract');
const { startParityGame, startPreparedParityGame } = require('../support/game/parity');

test.describe.configure({ mode:'parallel' });

const gameRoot = path.resolve(__dirname, '..', '..', '..');

function source(file) {
  return fs.readFileSync(path.join(gameRoot, file), 'utf8').replace(/\r\n/g, '\n');
}

function occurrences(text, needle) {
  return text.split(needle).length - 1;
}

const FARMER_867 = { bookmark:'867', scenario:'farmer', code:'PARITY-867-farmer-london-m-Parity' };
const FARMER_1066 = { bookmark:'1066', scenario:'farmer', code:'PARITY-1066-farmer-london-m-Parity' };

function countyRow(attach, extra) {
  return Object.assign({ name:'Conditional probe', icon:'?', desc:'A conditional modifier probe.',
    scope:'county', fx:{ unrest:0.01 }, attach:attach }, extra || {});
}

/* A real JSON mod with one conditional row per condition type at county
   scope, and a realm and a character row reaching the two new consumers. */
const CONDITIONAL_MOD = {
  name:'Conditional modifier probe',
  modifiers:{
    e2e_cm_terrain:countyRow({ terrain:['marsh'] }),
    e2e_cm_climate:countyRow({ climate:['northern_temperate'] }),
    e2e_cm_season:countyRow({ seasonKind:['summer'] }),
    e2e_cm_war_county:countyRow({ war:'county' }),
    e2e_cm_war_realm:countyRow({ war:'realm' }),
    e2e_cm_holder:countyRow({ holderDiffers:['faith'] }),
    e2e_cm_minority:countyRow({ minorityShare:[0.3, 0.5] }),
    e2e_cm_development:countyRow({ development:[3, 3] }),
    e2e_cm_settlement:countyRow({ settlementKind:['town'] }),
    e2e_cm_near_landmark:countyRow({ near:{ landmark:'old_st_peters', within:1 } }),
    e2e_cm_near_holy:countyRow({ years:[867, 867], near:{ holySite:'pilgrim_roma' } }, { source:'near' }),
    e2e_cm_realm:{ name:'Realm probe', icon:'?', desc:'A realm modifier probe.', scope:'realm',
      fx:{ researchSpeed:0.5, populationGrowth:0.5 }, attach:{ years:[867, 867] } },
    e2e_cm_character:{ name:'Character probe', icon:'?', desc:'A character modifier probe.', scope:'character',
      fx:{ researchSpeed:0.25 }, attach:{ years:[867, 867] } }
  }
};

/* The county row, the condition its records name, and the staged county. */
const COUNTY_ROWS = [
  ['e2e_cm_terrain', 'terrain', 'terrain'],
  ['e2e_cm_climate', 'climate', 'climate'],
  ['e2e_cm_season', 'seasonKind', 'home'],
  ['e2e_cm_war_county', 'war', 'warCounty'],
  ['e2e_cm_war_realm', 'war', 'warRealm'],
  ['e2e_cm_holder', 'holderDiffers', 'holder'],
  ['e2e_cm_minority', 'minorityShare', 'minority'],
  ['e2e_cm_development', 'development', 'development'],
  ['e2e_cm_settlement', 'settlementKind', 'settlement'],
  ['e2e_cm_near_landmark', 'near', 'landmark'],
  ['e2e_cm_near_holy', 'near', 'landmark']
];

/* The index also lists the shipped local life rows; keep only a case's own. */
function ownByType(byType) {
  const out = {};
  Object.keys(byType).forEach(function (type) {
    const ids = byType[type].filter(function (id) { return id.indexOf('e2e_') === 0; });
    if (ids.length) out[type] = ids;
  });
  return out;
}

test('the effect key registry covers every modifier key and rejects unknown keys in data and in a JSON mod',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      function row(scope, fx, extra) {
        return Object.assign({ name:'E2E row', icon:'?', desc:'An E2E row.', scope:scope, fx:fx }, extra || {});
      }
      function withRows(rows, registryRows) {
        return Object.assign({}, FBDATA, {
          modifiers:Object.assign({}, FBDATA.modifiers, rows),
          fxKeys:Object.assign({}, FBDATA.fxKeys, registryRows || {})
        });
      }
      const registry = FBDATA.fxKeys;
      const uncovered = [];
      Object.keys(FBDATA.modifiers).sort().forEach(function (id) {
        const def = FBDATA.modifiers[id];
        Object.keys(def.fx || {}).forEach(function (key) {
          if (!registry[key] || registry[key].scopes.indexOf(def.scope) < 0) uncovered.push(id + '.' + key);
        });
      });
      const candidates = {
        unknown:FB.modifierCatalogFaults(withRows({ e2e_unknown:row('county', { bogusKey:0.1 }) })),
        scope:FB.modifierCatalogFaults(withRows({ e2e_scope:row('county', { researchSpeed:0.1 }) })),
        registry:FB.modifierCatalogFaults(withRows({}, { e2eBadKey:{ scopes:['county', 'county'], unit:'percent',
          consumer:'actions', extra:true } })),
        conditions:FB.modifierCatalogFaults(withRows({
          e2e_conditions:row('county', { unrest:0.1 }, { attach:{ terrain:['fen'], war:'kingdom',
            minorityShare:[0.6, 0.2], near:{ landmark:'missing_landmark' }, weather:['rain'] },
          detach:'expiry', stackDecay:2 }),
          e2e_campaign:row('campaign', { supplyUse:0.1 }, { attach:{ years:[867, 868] } })
        })),
        accepted:FB.modifierCatalogFaults(withRows({
          e2e_accepted:row('realm', { researchSpeed:0.1 }, { attach:{ years:[867, 868], war:'realm' },
            detach:'expiry', days:180, maxStacks:2, stackDecay:1, source:'war' })
        }))
      };

      // Bundled data: an unknown key in FBDATA.modifiers invalidates every bookmark.
      const bundled = { before:FB.validateBookmark(FB.bookmark('867')) };
      FBDATA.modifiers.e2e_unknown = row('county', { bogusKey:0.1 });
      FB.invalidateModifierCatalogue();
      bundled.injected = FB.validateBookmark(FB.bookmark('867'));
      bundled.indexed = FB.conditionalModifierIndex().rows.map(function (row) { return row.id; });
      delete FBDATA.modifiers.e2e_unknown;
      FB.invalidateModifierCatalogue();
      bundled.after = FB.validateBookmark(FB.bookmark('867'));

      // JSON mods are rejected before anything changes.
      const root = FBDATA, before = JSON.stringify(FBDATA.modifiers);
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const mods = [
        { name:'Unknown key', modifiers:{ e2e_unknown:row('county', { bogusKey:0.1 }) } },
        { name:'Out of scope', modifiers:{ e2e_scope:row('county', { researchSpeed:0.1 }) } },
        { name:'Bad condition', modifiers:{ e2e_bad:row('county', { unrest:0.1 }, { attach:{ terrain:['fen'] } }) } }
      ];
      const messages = mods.map(function (mod) { return FB.mods.validate(mod); });
      const thrown = mods.map(function (mod) {
        try { FB.mods.apply(mod); return ''; } catch (error) { return error.message; }
      });
      return {
        uncovered:uncovered,
        keys:Object.keys(registry).sort(),
        rows:{ populationGrowth:registry.populationGrowth, researchSpeed:registry.researchSpeed },
        live:FB.modifierCatalogFaults(),
        index:FB.conditionalModifierIndex(),
        shipped:Object.keys(FBDATA.modifiers_conditional).sort(),
        inUse:['tax', 'populationGrowth', 'researchSpeed'].map(FB.modifierKeyInUse),
        candidates:candidates,
        bundled:bundled,
        messages:messages,
        thrown:thrown,
        pure:root === FBDATA && before === JSON.stringify(FBDATA.modifiers) &&
          rng === FB.getRngState() && uid === FB.getUidCounter() && !FBDATA.modifiers.e2e_unknown
      };
    });

    expect(result.uncovered).toEqual([]);
    expect(result.keys).toEqual(['battleOdds', 'buildingCost', 'commonVoice', 'contribution', 'desertion', 'famine',
      'levy', 'marchSpeed', 'marketFlow', 'marketProduction', 'marketProvisions', 'populationGrowth', 'researchSpeed',
      'supplyUse', 'tax', 'unrest', 'withdrawalPenalty']);
    expect(result.rows).toEqual({
      populationGrowth:{ scopes:['county', 'realm'], unit:'fraction', consumer:'js/population.js' },
      researchSpeed:{ scopes:['realm', 'character'], unit:'fraction', consumer:'js/technology.js' }
    });
    expect(result.live).toEqual([]);
    // The index holds exactly the shipped local life rows; plague rows read populationGrowth.
    expect(result.shipped.length).toBeGreaterThan(0);
    expect(result.index.rows.map(function (row) { return row.id; })).toEqual(result.shipped);
    expect(ownByType(result.index.byType)).toEqual({});
    expect(result.inUse).toEqual([true, true, false]);

    expect(result.candidates.unknown).toEqual(
      ['Modifier e2e_unknown: effect key bogusKey is not registered in FBDATA.fxKeys.']);
    expect(result.candidates.scope).toEqual(
      ['Modifier e2e_scope: effect key researchSpeed does not apply at county scope.']);
    expect(result.candidates.registry).toEqual([
      'Effect key e2eBadKey: extra is not a recognized field.',
      'Effect key e2eBadKey: scopes must list distinct scopes from county, campaign, realm and character.',
      'Effect key e2eBadKey: unit must be fraction or flat.',
      'Effect key e2eBadKey: consumer must name the engine module that reads it, such as js/modifiers.js.'
    ]);
    expect(result.candidates.conditions).toEqual([
      'Modifier e2e_campaign: attach applies only at county, realm or character scope.',
      'Modifier e2e_conditions: attach.terrain names an unknown terrain id fen.',
      'Modifier e2e_conditions: attach.war must be county or realm.',
      'Modifier e2e_conditions: attach.minorityShare must be a [least, most] pair in order.',
      'Modifier e2e_conditions: attach.near names an unknown holy site or landmark missing_landmark.',
      'Modifier e2e_conditions: attach.weather is not a known condition.',
      'Modifier e2e_conditions: detach expiry needs whole days of at least 1.',
      'Modifier e2e_conditions: stackDecay must be a whole number from 1 to maxStacks.'
    ]);
    expect(result.candidates.accepted).toEqual([]);

    expect(result.bundled.before).toEqual([]);
    expect(result.bundled.injected).toContain('Modifier e2e_unknown: effect key bogusKey is not registered in FBDATA.fxKeys.');
    // The injected row has no attach conditions, so the index still holds only the shipped rows.
    expect(result.bundled.indexed).toEqual(result.shipped);
    expect(result.bundled.after).toEqual([]);

    const expected = [
      'Mod data modifiers Modifier e2e_unknown: effect key bogusKey is not registered in FBDATA.fxKeys.',
      'Mod data modifiers Modifier e2e_scope: effect key researchSpeed does not apply at county scope.',
      'Mod data modifiers Modifier e2e_bad: attach.terrain names an unknown terrain id fen.'
    ];
    expect(result.messages).toEqual(expected.map(function (message) { return [message]; }));
    expect(result.thrown).toEqual(expected);
    expect(result.pure).toBe(true);
  });

/* Runs in the page after the JSON mod and a seeded 867 start. Picks one
   county per condition, stages the inputs, passes the summer season boundary
   (B1), stages each condition to fail and passes New Year (B2). */
function stageConditionalSeasons(rows) {
  const G = FB.game, s = FB.state, home = s.player.provinceId;
  G.setPaused(true);
  G.auto.all = true;
  G.auto.style = 'first';
  const counties = Object.keys(FB.world.byId).filter(function (id) { return !FB.world.byId[id].wasteland; }).sort();
  const used = {};
  used[home] = true;
  used.roma = true;
  function holder(pid) { return s.holder && s.holder[pid] || s.owner[pid]; }
  function pick(accept) {
    for (const pid of counties) {
      if (!used[pid] && accept(pid)) {
        used[pid] = true;
        return pid;
      }
    }
    return null;
  }
  const faiths = Object.keys(FBDATA.religions).sort().filter(function (id) {
    return !FB.faithAssignable || FB.faithAssignable(id, s);
  });
  function otherFaith(id) {
    return faiths.filter(function (faith) { return faith !== id; })[0] || null;
  }
  const playerTop = FB.playerRealmId(s);
  const peaceful = Object.keys(s.realms).sort().filter(function (rid) {
    const realm = s.realms[rid];
    return rid !== 'player' && realm && realm.alive && !realm.liege && rid !== playerTop &&
      !FB.isRealmAtWar(s, rid) && counties.some(function (pid) { return !used[pid] && holder(pid) === rid; });
  });
  // The first peaceful pair whose war the engine accepts; A prefers a ruler already in play.
  function hasRuler(rid) { return !!FB.realmRulerCharacterSnapshot(s, rid); }
  const attackers = peaceful.filter(hasRuler).concat(peaceful.filter(function (rid) { return !hasRuler(rid); }));
  function declareWar() {
    for (const attacker of attackers) {
      for (const defender of peaceful) {
        if (attacker === defender) continue;
        const target = counties.filter(function (pid) { return !used[pid] && holder(pid) === defender; })[0];
        const war = target ? FB.registerOrdinaryWar(s, attacker, { enemy:defender, target:target }) : null;
        if (war) {
          used[target] = true;
          return { A:attacker, B:defender, target:target, war:war };
        }
      }
    }
    return { A:null, B:null, target:null, war:null };
  }
  const declared = declareWar();
  const A = declared.A, B = declared.B, war = declared.war;
  const ruler = A ? FB.realmRulerCharacterSnapshot(s, A) || FB.materializeRealmRuler(s, A) : null;
  const picks = {
    home:home,
    landmark:'roma',
    warCounty:declared.target,
    warRealm:pick(function (pid) { return holder(pid) === A; }),
    terrain:pick(function (pid) { return FB.world.byId[pid].terrain === 'marsh'; }),
    climate:pick(function (pid) { return FB.climateZoneOf(pid) === 'northern_temperate'; }),
    development:pick(function (pid) { return s.dev[pid] === 3; }),
    settlement:pick(function (pid) {
      const sites = FB.settlementsOf(s, pid);
      if (!sites.length || sites[0].kind !== 'town') return false;
      const dev = s.dev[pid];
      s.dev[pid] = 1;
      const low = FB.settlementsOf(s, pid);
      s.dev[pid] = dev;
      return low.length > 0 && low[0].kind === 'village';
    }),
    minority:pick(function (pid) { return FB.countyCommunities(s, pid).length === 1; }),
    holder:pick(function (pid) {
      const rid = holder(pid);
      const top = rid && FB.topRealm(s, rid);
      return !!rid && rid !== 'player' && !!s.realms[rid] && s.realms[rid].alive &&
        top !== A && top !== B && top !== playerTop &&
        FB.realmReligionId(s, rid) === FB.countyReligion(s, pid);
    }),
    neighbour:Object.keys(FB.world.adj.roma || {}).sort().filter(function (pid) {
      return !!FB.world.byId[pid] && !FB.world.byId[pid].wasteland;
    })[0] || null
  };
  const staged = { A:A, B:B, ruler:ruler ? ruler.id : null, start:{ year:s.date.year, season:s.date.season, day:s.date.day },
    homeZone:FB.climateZoneOf(home), homeTerrain:FB.world.byId[home].terrain, homeName:FB.world.byId[home].name,
    landmarkStanding:FB.buildingCountIn(s, 'roma', 'old_st_peters') };
  staged.war = war ? { attacker:war.attacker, defender:war.defender,
    targets:(war.objectives || []).map(function (o) { return o.target; }) } : null;
  // A missing input fails the assertions on picks and staged before any pass.
  if (!war || !ruler || Object.keys(picks).some(function (key) { return !picks[key]; })) {
    return { picks:picks, staged:staged };
  }

  // B1 inputs.
  const originalFaith = FB.countyReligion(s, picks.minority);
  FB.convertCountyCommunity(s, picks.minority, { kind:'faith', target:otherFaith(originalFaith), rate:0.4,
    cause:'e2e conditional modifiers' });
  const shares = FB.countyCommunities(s, picks.minority).map(function (c) { return c.count; });
  staged.minorityShare = shares.length === 2 ? Math.min(shares[0], shares[1]) / (shares[0] + shares[1]) : null;
  const holderRealm = s.realms[holder(picks.holder)];
  const holderHadFaith = Object.prototype.hasOwnProperty.call(holderRealm, 'religion');
  const holderFaith = holderRealm.religion;
  holderRealm.religion = otherFaith(FB.countyReligion(s, picks.holder));
  staged.holderDiffers = FB.realmReligionId(s, holder(picks.holder)) !== FB.countyReligion(s, picks.holder);

  // Notices of the probe rows, with the county they name.
  const news = [];
  const recordNews = FB.news;
  FB.news = function (state, value) {
    const params = value && value.params;
    const modifier = params && params.modifier;
    if (value && typeof value.key === 'string' && value.key.indexOf('news.modifier.') === 0 &&
        modifier && typeof modifier.id === 'string' && modifier.id.indexOf('e2e_cm_') === 0) {
      news.push([value.key, modifier.id, params.province || null]);
    }
    return recordNews.apply(this, arguments);
  };
  function pass(turn, date) {
    s.turn = turn;
    s.date = date;
    return G.passDay();
  }
  function county(id, pid) {
    const record = FB.countyModifierRecords(s, pid).filter(function (r) { return r.id === id; })[0];
    return record ? record.sourceCondition || 'event' : null;
  }
  function target(scope, id, key) {
    const list = scope === 'realm' ? FB.realmModifierRecords(s, key) : FB.characterModifierRecords(s, key);
    const record = list.filter(function (r) { return r.id === id; })[0];
    return record ? record.sourceCondition || 'event' : null;
  }
  function snapshot(rows) {
    const out = {};
    rows.forEach(function (row) { out[row[0]] = county(row[0], picks[row[2]]); });
    out.realm = A ? target('realm', 'e2e_cm_realm', A) : null;
    out.characterPlayer = target('character', 'e2e_cm_character', s.player.charId);
    out.characterRuler = ruler ? target('character', 'e2e_cm_character', ruler.id) : null;
    return out;
  }

  const result = { picks:picks, staged:staged };
  try {
    pass(s.turn + 90 - s.date.day, { year:s.date.year, season:s.date.season, day:90 });
    result.b1 = { date:{ year:s.date.year, season:s.date.season, day:s.date.day }, records:snapshot(rows),
      homeSeason:FB.localSeason(s, home), news:news.splice(0) };
    result.b1.controls = {
      landmarkNeighbour:county('e2e_cm_near_landmark', picks.neighbour),
      landmarkFar:county('e2e_cm_near_landmark', home),
      holyNeighbour:county('e2e_cm_near_holy', picks.neighbour),
      terrainHome:county('e2e_cm_terrain', home)
    };

    // Research: the realm and its ruler's records multiply the rate.
    const withRate = FB.techResearchRate(s, A);
    FB.removeModifier(s, 'e2e_cm_realm', A);
    if (ruler) FB.removeModifier(s, 'e2e_cm_character', ruler.id);
    const withoutRate = FB.techResearchRate(s, A);
    FB.addModifier(s, 'e2e_cm_realm', A, { sourceCondition:'years', silent:true });
    if (ruler) FB.addModifier(s, 'e2e_cm_character', ruler.id, { sourceCondition:'years', silent:true });
    result.research = { ratio:withRate / withoutRate, restored:FB.techResearchRate(s, A) === withRate,
      character:FB.characterModBonus(s, 'researchSpeed', s.player.charId) };

    // Population: the same annual pass on two copies, with and without realm records.
    function naturalGrowth(keepRealmRecords) {
      const copy = JSON.parse(JSON.stringify(s));
      if (!keepRealmRecords) delete copy.modifiers.realm;
      copy.population.lastYear = copy.date.year - 1;
      FB.populationYear(copy);
      const out = {};
      Object.keys(copy.population.counties).forEach(function (pid) { out[pid] = copy.population.counties[pid].natural; });
      return out;
    }
    const grown = naturalGrowth(true), plain = naturalGrowth(false);
    const growth = { checked:0, raised:0, faults:[] };
    Object.keys(plain).sort().forEach(function (pid) {
      const factor = 1 + FB.modBonus(s, 'populationGrowth', pid) + FB.countyRealmModBonus(s, 'populationGrowth', pid);
      const before = plain[pid], after = grown[pid];
      const cap = Math.round(s.population.counties[pid].count * 0.02);
      // Decline above capacity is unchanged; growth rounded to nothing or capped says nothing.
      if (before < 0) {
        if (after !== before) growth.faults.push(pid + ' declined differently');
        return;
      }
      if (before === 0 || after >= cap) return;
      growth.checked++;
      if (after > before) growth.raised++;
      if (Math.abs(after - factor * before) > 0.5 * factor + 0.5) {
        growth.faults.push(pid + ': ' + before + ' x ' + factor + ' gave ' + after);
      }
    });
    result.growth = growth;

    // B2 inputs: every condition now fails for its staged county.
    const terrain = FB.world.byId[picks.terrain].terrain;
    FB.world.byId[picks.terrain].terrain = 'farmland';
    const zoneOf = FB.climateZoneOf;
    FB.climateZoneOf = function (pid) {
      return pid === picks.climate ? 'continental' : zoneOf.apply(this, arguments);
    };
    FB.ordinaryWars(s).filter(function (w) {
      return [A, B].indexOf(w.attacker) >= 0 || [A, B].indexOf(w.defender) >= 0 ||
        (w.objectives || []).some(function (o) { return o.target === picks.warCounty; });
    }).forEach(function (w) { FB.settleOrdinaryWar(s, w.id, 'invalid'); });
    if (holderHadFaith) holderRealm.religion = holderFaith;
    else delete holderRealm.religion;
    FB.convertCountyCommunity(s, picks.minority, { kind:'faith', target:originalFaith, rate:1,
      cause:'e2e conditional modifiers' });
    s.dev[picks.development] = 4;
    s.dev[picks.settlement] = 1;
    FB.invalidateRealmCache();
    s.buildings.roma = s.buildings.roma.filter(function (b) {
      return b !== 'old_st_peters' && !(b && b.id === 'old_st_peters');
    });
    result.b2staged = {
      atWar:[FB.isRealmAtWar(s, A), FB.isRealmAtWar(s, B)],
      zone:FB.climateZoneOf(picks.climate),
      holderDiffers:FB.realmReligionId(s, holder(picks.holder)) !== FB.countyReligion(s, picks.holder),
      communities:FB.countyCommunities(s, picks.minority).length,
      kind:FB.settlementsOf(s, picks.settlement)[0].kind,
      landmark:FB.buildingCountIn(s, 'roma', 'old_st_peters')
    };
    try {
      pass(s.turn + 90 * (3 - s.date.season) + 90 - s.date.day, { year:s.date.year, season:3, day:90 });
    } finally {
      FB.climateZoneOf = zoneOf;
      FB.world.byId[picks.terrain].terrain = terrain;
    }
    result.b2 = { date:{ year:s.date.year, season:s.date.season, day:s.date.day }, records:snapshot(rows),
      news:news.splice(0) };
  } finally {
    FB.news = recordNews;
  }
  return result;
}

test('a JSON mod adds conditional modifiers that attach and detach on each condition type at the season boundary',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(CONDITIONAL_MOD)]);
    await startPreparedParityGame(page, FARMER_867);
    const imported = await page.evaluate(function () {
      return { index:FB.conditionalModifierIndex(), faults:FB.modifierCatalogFaults(),
        shipped:Object.keys(FBDATA.modifiers_conditional),
        inUse:['populationGrowth', 'researchSpeed'].map(FB.modifierKeyInUse) };
    });
    expect(imported.faults).toEqual([]);
    expect(imported.inUse).toEqual([true, true]);
    expect(imported.index.rows.map(function (row) { return row.id; }))
      .toEqual(imported.shipped.concat(Object.keys(CONDITIONAL_MOD.modifiers)).sort());
    expect(ownByType(imported.index.byType)).toEqual({
      years:['e2e_cm_character', 'e2e_cm_near_holy', 'e2e_cm_realm'],
      development:['e2e_cm_development'],
      terrain:['e2e_cm_terrain'],
      climate:['e2e_cm_climate'],
      near:['e2e_cm_near_holy', 'e2e_cm_near_landmark'],
      seasonKind:['e2e_cm_season'],
      settlementKind:['e2e_cm_settlement'],
      war:['e2e_cm_war_county', 'e2e_cm_war_realm'],
      holderDiffers:['e2e_cm_holder'],
      minorityShare:['e2e_cm_minority']
    });
    expect(imported.index.rows.filter(function (row) { return row.id === 'e2e_cm_near_holy'; })[0])
      .toEqual({ id:'e2e_cm_near_holy', scope:'county', source:'near', conditions:['years', 'near'] });

    const result = await page.evaluate(stageConditionalSeasons, COUNTY_ROWS);
    testInfo.annotations.push({ type:'staged counties', description:JSON.stringify(result.picks) });

    // Every staged input was found and holds before B1.
    Object.keys(result.picks).forEach(function (key) {
      expect(result.picks[key], 'staged county ' + key).toBeTruthy();
    });
    expect(result.staged.A).toBeTruthy();
    expect(result.staged.B).toBeTruthy();
    expect(result.staged.ruler).toBeTruthy();
    expect(result.staged.war).toEqual({ attacker:result.staged.A, defender:result.staged.B,
      targets:[result.picks.warCounty] });
    expect(result.staged.start).toEqual({ year:867, season:0, day:1 });
    expect(result.staged.homeZone).toBe('northern_temperate');
    expect(result.staged.homeTerrain).not.toBe('marsh');
    expect(result.staged.landmarkStanding).toBeGreaterThan(0);
    expect(result.staged.minorityShare).toBeGreaterThanOrEqual(0.3);
    expect(result.staged.minorityShare).toBeLessThanOrEqual(0.5);
    expect(result.staged.holderDiffers).toBe(true);
    const homeName = result.staged.homeName;

    // B1: the summer boundary attaches every row to its county, naming its source.
    expect(result.b1.date).toEqual({ year:867, season:1, day:1 });
    expect(result.b1.homeSeason).toBe('summer');
    const attached = {};
    COUNTY_ROWS.forEach(function (row) { attached[row[0]] = row[1]; });
    attached.realm = 'years';
    attached.characterPlayer = 'years';
    attached.characterRuler = 'years';
    expect(result.b1.records).toEqual(attached);
    expect(result.b1.controls).toEqual({ landmarkNeighbour:'near', landmarkFar:null, holyNeighbour:null,
      terrainHome:null });
    expect(result.b1.news).toEqual(expect.arrayContaining([
      ['news.modifier.county_gained', 'e2e_cm_season', homeName],
      ['news.modifier.character_gained', 'e2e_cm_character', null]
    ]));
    // Of all the counties that gained a probe row, only the player's is announced.
    function countyNotices(news) {
      return news.filter(function (entry) { return entry[0].indexOf('news.modifier.county_') === 0; })
        .map(function (entry) { return entry[2]; })
        .filter(function (name, i, names) { return names.indexOf(name) === i; });
    }
    expect(countyNotices(result.b1.news)).toEqual([homeName]);
    expect(result.b1.news.filter(function (entry) { return entry[0].indexOf('_expired') >= 0; })).toEqual([]);

    // Realm and character scopes reach their consumers.
    expect(result.research.ratio).toBeCloseTo(1.75, 9);
    expect(result.research.restored).toBe(true);
    expect(result.research.character).toBeCloseTo(0.25, 9);
    expect(result.growth.faults).toEqual([]);
    expect(result.growth.checked).toBeGreaterThan(0);
    expect(result.growth.raised).toBeGreaterThan(0);

    // B2: each staged condition fails and New Year detaches every record.
    expect(result.b2staged).toEqual({ atWar:[false, false], zone:'continental', holderDiffers:false, communities:1,
      kind:'village', landmark:0 });
    expect(result.b2.date).toEqual({ year:868, season:0, day:1 });
    const detached = {};
    Object.keys(attached).forEach(function (key) { detached[key] = null; });
    expect(result.b2.records).toEqual(detached);
    expect(result.b2.news).toEqual(expect.arrayContaining([
      ['news.modifier.county_expired', 'e2e_cm_season', homeName],
      ['news.modifier.character_expired', 'e2e_cm_character', null]
    ]));
    expect(countyNotices(result.b2.news)).toEqual([homeName]);
  });

test('stacking, stack decay, expiry renewal, event-owned copies and the war watch follow the row',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, FARMER_867);
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      FB.game.setPaused(true);
      const counties = Object.keys(FB.world.byId).filter(function (id) { return !FB.world.byId[id].wasteland; }).sort();
      function holder(pid) { return s.holder && s.holder[pid] || s.owner[pid]; }
      const playerTop = FB.playerRealmId(s);
      const peaceful = Object.keys(s.realms).sort().filter(function (rid) {
        const realm = s.realms[rid];
        return rid !== 'player' && realm && realm.alive && !realm.liege && rid !== playerTop &&
          !FB.isRealmAtWar(s, rid) && counties.some(function (pid) { return holder(pid) === rid; });
      });
      const A = peaceful[0];
      const others = counties.filter(function (pid) { return pid !== home; });
      const Y = others[0], Z = others[1];
      // The first peaceful pair whose war the engine accepts, against a county of the defender.
      function declareWar() {
        for (const attacker of peaceful) {
          for (const defender of peaceful) {
            if (attacker === defender) continue;
            const target = counties.filter(function (pid) { return holder(pid) === defender; })[0];
            const war = FB.registerOrdinaryWar(s, attacker, { enemy:defender, target:target });
            if (war) return { war:war, target:target };
          }
        }
        return { war:null, target:null };
      }
      function row(scope, attach, extra) {
        return Object.assign({ name:'E2E conditional row', icon:'?', desc:'An E2E conditional row.', scope:scope,
          fx:{ unrest:0.1 }, attach:attach }, extra || {});
      }
      // A copy as it stands now: later steps change the live record.
      function record(id, pid) {
        const found = FB.countyModifierRecords(s, pid).filter(function (r) { return r.id === id; })[0];
        return found ? JSON.parse(JSON.stringify(found)) : null;
      }
      function evaluate(ids) { return FB.evaluateConditionalModifiers(s, { ids:ids }); }
      function stacks(pid) {
        const r = record('e2e_stack', pid);
        return r ? r.stacks || 1 : 0;
      }
      const always = { years:[0, 3000] }, never = { years:[0, 1] };
      // Direct calls below stage a day that is not a season boundary.
      s.turn += 44;
      s.date.day = 45;
      const baseline = FB.modBonus(s, 'unrest', home);

      FBDATA.modifiers.e2e_stack = row('county', always, { maxStacks:3, stackDecay:1 });
      FBDATA.modifiers.e2e_owned = row('county', always, { fx:{ tax:0.1 } });
      FBDATA.modifiers.e2e_expiry = row('realm', always, { fx:{ researchSpeed:0.1 }, detach:'expiry', days:120 });
      FBDATA.modifiers.e2e_watch = row('county', { war:'county' });
      FB.invalidateModifierCatalogue();
      const out = { index:FB.conditionalModifierIndex().byType, faults:FB.modifierCatalogFaults(), A:A };

      // An event grant owns its record; the evaluator never duplicates or removes it.
      FB.addModifier(s, 'e2e_owned', home, { sourceEventId:'e2e_grant' });
      evaluate(['e2e_stack', 'e2e_owned', 'e2e_expiry']);
      out.owned = {
        home:JSON.parse(JSON.stringify(FB.countyModifierRecords(s, home).filter(function (r) {
          return r.id === 'e2e_owned';
        }))),
        other:record('e2e_owned', Y)
      };
      const expiryEnd = FB.realmModifierRecords(s, A)[0];
      out.expiry = { first:expiryEnd && expiryEnd.endTurn - s.turn, source:expiryEnd && expiryEnd.sourceCondition };

      // Stacks grow one per evaluation to maxStacks, and every effect scales.
      out.stacks = [stacks(home)];
      for (let i = 0; i < 3; i++) {
        evaluate(['e2e_stack']);
        out.stacks.push(stacks(home));
      }
      out.stackedRecord = record('e2e_stack', home);
      out.stackedEffect = FB.modifierEffects(s, 'e2e_stack', out.stackedRecord).unrest;
      out.stackedBonus = FB.modBonus(s, 'unrest', home) - baseline;

      // An event grant of an attached id takes the record over.
      FB.addModifier(s, 'e2e_owned', Y);
      out.takenOver = record('e2e_owned', Y);

      // Expiry rows renew their days while the conditions hold.
      s.turn += 100;
      evaluate(['e2e_expiry']);
      out.expiry.renewed = FB.realmModifierRecords(s, A)[0].endTurn - s.turn;

      // Failing conditions: stacks decay one at a time, conditions rows leave,
      // event-owned copies stay, and expiry rows wait for their days.
      FBDATA.modifiers.e2e_stack.attach = never;
      FBDATA.modifiers.e2e_owned.attach = never;
      FBDATA.modifiers.e2e_expiry.attach = never;
      FB.invalidateModifierCatalogue();
      out.decay = [];
      for (let i = 0; i < 3; i++) {
        evaluate(['e2e_stack', 'e2e_owned', 'e2e_expiry']);
        out.decay.push(stacks(home));
      }
      out.afterFailure = {
        home:!!record('e2e_owned', home), taken:!!record('e2e_owned', Y), attached:!!record('e2e_owned', Z),
        expiry:FB.realmModifierRecords(s, A).map(function (r) { return r.id; })
      };
      const end = FB.realmModifierRecords(s, A)[0].endTurn;
      s.turn = end;
      FB.modifierTick(s);
      out.afterFailure.expired = FB.realmModifierRecords(s, A).length;
      out.afterFailure.store = Object.prototype.hasOwnProperty.call(s.modifiers, 'realm');

      // Off the season boundary, only a war start or end re-evaluates war rows.
      out.watch = { remembered:FB.conditionalModifierDay(s) };
      const declared = declareWar();
      if (!declared.war) return out;
      const W = declared.target;
      out.watch.target = W;
      out.watch.started = FB.conditionalModifierDay(s);
      out.watch.attached = record('e2e_watch', W);
      out.watch.quiet = FB.conditionalModifierDay(s);
      FB.settleOrdinaryWar(s, declared.war.id, 'invalid');
      out.watch.ended = FB.conditionalModifierDay(s);
      out.watch.detached = record('e2e_watch', W);

      // A row that loses its attach conditions drops the records it attached
      // at the next season pass; event-owned copies stay.
      FBDATA.modifiers.e2e_owned.attach = always;
      FB.invalidateModifierCatalogue();
      evaluate(['e2e_owned']);
      out.stale = { before:!!record('e2e_owned', Z) };
      delete FBDATA.modifiers.e2e_owned.attach;
      FB.invalidateModifierCatalogue();
      s.turn += 1;
      FB.conditionalModifierSeason(s);
      out.stale.after = !!record('e2e_owned', Z);
      out.stale.home = !!record('e2e_owned', home);
      return out;
    });

    expect(result.A).toBeTruthy();
    expect(result.faults).toEqual([]);
    expect(ownByType(result.index)).toEqual({ years:['e2e_expiry', 'e2e_owned', 'e2e_stack'], war:['e2e_watch'] });
    expect(result.owned.home).toEqual([{ id:'e2e_owned', sourceEventId:'e2e_grant' }]);
    expect(result.owned.other).toEqual({ id:'e2e_owned', sourceCondition:'years' });
    expect(result.expiry).toEqual({ first:120, source:'years', renewed:120 });
    expect(result.stacks).toEqual([1, 2, 3, 3]);
    expect(result.stackedRecord).toEqual({ id:'e2e_stack', stacks:3, sourceCondition:'years' });
    expect(result.stackedEffect).toBeCloseTo(0.3, 9);
    expect(result.stackedBonus).toBeCloseTo(0.3, 9);
    expect(result.takenOver).toEqual({ id:'e2e_owned' });
    expect(result.decay).toEqual([2, 1, 0]);
    expect(result.afterFailure).toEqual({ home:true, taken:true, attached:false, expiry:['e2e_expiry'],
      expired:0, store:false });
    expect(result.watch.remembered).toBe(0);
    expect(result.watch.target, 'a peaceful pair could go to war').toBeTruthy();
    expect(result.watch.started).toBeGreaterThan(0);
    expect(result.watch.attached).toEqual({ id:'e2e_watch', sourceCondition:'war' });
    expect(result.watch.quiet).toBe(0);
    expect(result.watch.ended).toBeGreaterThan(0);
    expect(result.watch.detached).toBeNull();
    expect(result.stale).toEqual({ before:true, after:false, home:true });
  });

/* The fork's engine files, rebuilt from the current ones by reverting this
   change: { cut:[first, last] } removes an added block, first and last
   included, and each [current, fork] pair restores the former text. Every
   anchor must occur exactly once. The reverted files equal the engine before
   conditional modifiers, the reserved region of js/modifiers.js removed. */
const FORK_REVERTS = {
  'js/modifiers.js':[
    { cut:['  /* ===== Local life: conditional modifiers =====',
      '/* ===== end conditional modifiers ===== */\n' +
      '\n'] },
    ['  let tickTargetRealm = null;\n' +
      '  let tickTargetChar = null;\n',
      ''],
    // The record clock names the catalogue revision, which only the removed evaluator counts.
    [' && clock.revision === catalogueRevision &&\n',
      ' &&\n'],
    [' revision:catalogueRevision, world:FB.world,\n',
      ' world:FB.world,\n'],
    { cut:['  /* Realm and character records live in state.modifiers.<scope>[key], keyed',
      '  for (const name in TARGET_SCOPES) TARGET_SCOPES[name].name = name;\n' +
      '\n'] },
    ['    if (!def || (def.scope !== \'county\' && def.scope !== \'campaign\' &&\n' +
      '        !(typeof def.scope === \'string\' && own(TARGET_SCOPES, def.scope)))) return null;\n',
      '    if (!def || (def.scope !== \'county\' && def.scope !== \'campaign\')) return null;\n'],
    ['        if (key !== \'id\' && key !== \'endTurn\' && key !== \'sourceEventId\' && key !== \'supportStacks\' && key !== \'supportDebt\' && key !== \'supportSince\' &&\n' +
      '            !(key === \'stacks\' && Number.isSafeInteger(raw.stacks) && raw.stacks >= 1) &&\n' +
      '            !(key === \'sourceCondition\' && typeof raw.sourceCondition === \'string\' && raw.sourceCondition)) {\n',
      '        if (key !== \'id\' && key !== \'endTurn\' && key !== \'sourceEventId\' && key !== \'supportStacks\' && key !== \'supportDebt\' && key !== \'supportSince\') {\n'],
    ['      if (Number.isSafeInteger(raw.stacks) && raw.stacks >= 1) next.stacks = raw.stacks;\n' +
      '      if (typeof raw.sourceCondition === \'string\' && raw.sourceCondition) next.sourceCondition = raw.sourceCondition;\n',
      ''],
    ['      if (next.stacks !== undefined) byId[raw.id].stacks = Math.max(byId[raw.id].stacks || 1, next.stacks);\n' +
      '      // A duplicate granted by an event or code owns the merged record.\n' +
      '      if (byId[raw.id] !== next && next.sourceCondition === undefined) delete byId[raw.id].sourceCondition;\n',
      ''],
    ['    for (const name in TARGET_SCOPES) repairTargetStore(state, TARGET_SCOPES[name]);\n',
      ''],
    { cut:['  /* A realm or character store exists only while it holds a record, so a',
      '    return changed;\n' +
      '  }\n' +
      '\n'] },
    ['    tickTargetRealm = null;\n' +
      '    tickTargetChar = null;\n',
      ''],
    { cut:['    tickTargetRealm = state.modifiers.realm || null;\n',
      '      tickNextExpiry = Math.min(tickNextExpiry, rememberStore(state, name));\n' +
      '    }\n'] },
    [' &&\n' +
      '      tickTargetRealm === (mods && mods.realm || null) &&\n' +
      '      tickTargetChar === (mods && mods.character || null);\n',
      ';\n'],
    ['    if (typeof scope === \'string\' && own(TARGET_SCOPES, scope)) {\n' +
      '      return targetList(state, TARGET_SCOPES[scope], pid, create);\n' +
      '    }\n',
      ''],
    { cut:['  /* Realm and character notices name only the player\'s own realm and',
      '  };\n' +
      '\n'] },
    { cut:['    if (typeof scope === \'string\' && own(TARGET_NOTICES, scope)) {',
      '    }\n'] },
    { cut:['  FB.realmModifierRecords = function (state, rid) {',
      '    }\n' +
      '  }\n'] },
    ['      grantStacksAndSource(def, record, options, recordWasActive);\n',
      ''],
    ['    grantStacksAndSource(def, record, options, false);\n',
      ''],
    ['    else if (own(TARGET_SCOPES, def.scope)) dropEmptyTargetList(state, TARGET_SCOPES[def.scope], pid);\n',
      ''],
    ['      : own(TARGET_SCOPES, def.scope) ? targetRecords(state, TARGET_SCOPES[def.scope], pid)\n',
      ''],
    { cut:['    if (def && def.maxStacks && def.fx && record && record.stacks > 1) {',
      '    }\n'] },
    ['        else if (def && def.fx && typeof def.fx[key] === \'number\') sum += record.stacks > 1 ? def.fx[key] * record.stacks : def.fx[key];\n',
      '        else if (def && def.fx && typeof def.fx[key] === \'number\') sum += def.fx[key];\n'],
    { cut:['  /* Effect sums of one realm\'s or one character\'s active records; the fx',
      '  };\n' +
      '\n'] },
    ['    // Conditional records attach and detach before the day\'s expiries.\n' +
      '    if (FB.conditionalModifierDay && state && state.date) FB.conditionalModifierDay(state);\n',
      ''],
    ['            // A conditional record expiring in someone else\'s county is quiet.\n' +
      '            const quiet = !!list[i].sourceCondition && FB.modifierCounties(state).indexOf(pid) < 0;\n',
      ''],
    ['            if (!quiet) notice(state, id, \'county\', pid, false);\n',
      '            notice(state, id, \'county\', pid, false);\n'],
    ['    if (expireTargetRecords(state)) changed = true;\n',
      '']
  ],
  'js/population.js':[
    { cut:['  /* populationGrowth modifiers on the county and on its holder\'s realm and',
      '  }\n' +
      '\n'] },
    ['      var growthModifiers = !!(FB.modifierKeyInUse && FB.modifierKeyInUse(\'populationGrowth\'));\n',
      ''],
    ['        var natural = Math.round(P * (growthModifiers && pressure > 0\n' +
      '          ? rGrowth * populationGrowthFactor(state, pid) : rGrowth) * pressure);\n',
      '        var natural = Math.round(P * rGrowth * pressure);\n']
  ],
  'js/technology.js':[
    ['    if (FB.modifierKeyInUse && FB.modifierKeyInUse(\'researchSpeed\')) {\n' +
      '      rate *= researchSpeedFactor(state, rid);\n' +
      '    }\n',
      ''],
    { cut:['  /* researchSpeed modifiers on the researching realm and on its ruler: the',
      '  }\n' +
      '\n'] }
  ]
};
/* After the reverts no fork file names what this change added. */
const FORK_ABSENT = {
  'js/modifiers.js':['TARGET_SCOPES', 'sourceCondition', 'stacks', 'conditionalModifierDay', 'realmModBonus'],
  'js/population.js':['populationGrowthFactor', 'modifierKeyInUse'],
  'js/technology.js':['researchSpeed', 'modifierKeyInUse']
};

const NO_CONDITIONAL_ROWS = 'window.FBDATA = window.FBDATA || {};\nFBDATA.modifiers_conditional = {};\n';

function forkSources() {
  const bodies = {};
  Object.keys(FORK_REVERTS).forEach(function (file) {
    let text = source(file);
    FORK_REVERTS[file].forEach(function (revert) {
      if (Array.isArray(revert)) {
        expect(occurrences(text, revert[0]), 'fork anchor in ' + file + ': ' + revert[0]).toBe(1);
        text = text.split(revert[0]).join(revert[1]);
        return;
      }
      const first = revert.cut[0], last = revert.cut[1];
      expect(occurrences(text, first), 'fork block start in ' + file + ': ' + first).toBe(1);
      const begin = text.indexOf(first), end = text.indexOf(last, begin);
      expect(end, 'fork block end in ' + file + ': ' + last).toBeGreaterThan(begin);
      text = text.slice(0, begin) + text.slice(end + last.length);
    });
    FORK_ABSENT[file].forEach(function (needle) {
      expect(occurrences(text, needle), 'fork ' + file + ' still names ' + needle).toBe(0);
    });
    bodies['/' + file] = text;
  });
  return bodies;
}

/* Runs in the page after a seeded start: the start, one day, the next season
   boundary and New Year, the boundaries staged directly. */
async function seededHashes() {
  const G = FB.game, s = FB.state;
  G.setPaused(true);
  G.auto.all = true;
  G.auto.style = 'first';
  const states = [], captures = [];
  function capture(name) {
    states.push(JSON.stringify(s));
    captures.push({ name:name, turn:s.turn, date:{ year:s.date.year, season:s.date.season, day:s.date.day },
      rng:FB.getRngState() >>> 0, uid:FB.getUidCounter() });
  }
  function pass(turn, date) {
    s.turn = turn;
    s.date = date;
    return G.passDay();
  }
  capture('start');
  G.passDay();
  capture('day');
  pass(s.turn + 90 - s.date.day, { year:s.date.year, season:s.date.season, day:90 });
  capture('season');
  pass(s.turn + 90 * (3 - s.date.season) + 90 - s.date.day, { year:s.date.year, season:3, day:90 });
  capture('year');
  async function sha(text) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(hash)).map(function (n) { return n.toString(16).padStart(2, '0'); }).join('');
  }
  for (let i = 0; i < states.length; i++) {
    captures[i].bytes = states[i].length;
    captures[i].sha256 = await sha(states[i]);
  }
  return {
    captures:captures,
    evaluator:typeof FB.conditionalModifierDay === 'function',
    rows:FB.conditionalModifierIndex ? FB.conditionalModifierIndex().rows.length : null,
    realmStores:['realm', 'character'].filter(function (name) {
      return Object.prototype.hasOwnProperty.call(s.modifiers, name);
    })
  };
}

async function seededRun(browser, testInfo, journey, fork) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const guard = installPageGuards(page);
  try {
    const bodies = fork ? forkSources() : {};
    // The fork predates the shipped local life rows, so neither run loads them.
    bodies['/data/modifiers_conditional.js'] = NO_CONDITIONAL_ROWS;
    await page.route(function (url) {
      return Object.prototype.hasOwnProperty.call(bodies, url.pathname);
    }, function (route) {
      return route.fulfill({ contentType:'application/javascript',
        body:bodies[new URL(route.request().url()).pathname] });
    });
    await startParityGame(page, testInfo, journey);
    const result = await page.evaluate(seededHashes);
    expect(guard.faults, (fork ? 'fork' : 'current') + ' browser contract faults').toEqual([]);
    return result;
  } finally {
    await context.close();
  }
}

async function expectForkParity(browser, testInfo, journey) {
  test.skip(!testInfo.project.name.endsWith('-served'), 'Source interception uses the served project.');
  const results = await Promise.all([false, true].map(function (fork) {
    return seededRun(browser, testInfo, journey, fork);
  }));
  const current = results[0], fork = results[1];
  expect([current.evaluator, current.rows, fork.evaluator, fork.rows]).toEqual([true, 0, false, null]);
  expect(current.realmStores).toEqual([]);
  expect(current.captures.map(function (c) { return c.name; })).toEqual(['start', 'day', 'season', 'year']);
  expect(current.captures[2].date.day).toBe(1);
  expect(current.captures[3].date).toEqual({ year:current.captures[2].date.year + 1, season:0, day:1 });
  expect(current.captures, 'state hashes').toEqual(fork.captures);
}

test('seeded 867 start, season and year with no conditional rows give the fork state hashes',
  async function ({ browser }, testInfo) {
    await expectForkParity(browser, testInfo, FARMER_867);
  });

test('seeded 1066 start, season and year with no conditional rows give the fork state hashes',
  async function ({ browser }, testInfo) {
    await expectForkParity(browser, testInfo, FARMER_1066);
  });
