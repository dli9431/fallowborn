'use strict';
/* West taxes and levies. Every start date's realms resolve the period sources
   and levies their ruler's culture, faith and era admit; 867 and 1066 keep
   the customary total for every realm; each levy's deed is offered only at its
   dates; and a season at 476 settles AI accounts and the player's ledger from
   the separate sources. */
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/tax_sources.js',
  'data/taxes_west.js',
  'data/actions.js',
  'data/cultures.js',
  'data/technology.js',
  'js/action_conditions.js',
  'js/actions.js',
  'js/treasury.js',
  'js/government_revenue.js',
  'js/day_phases.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

test.describe.configure({ mode:'parallel' });

/* The ids this task adds to the base catalogue. */
const SOURCE_IDS = ['west_roman_land_tax', 'west_roman_poll_tax', 'west_annona', 'west_frankish_census',
  'west_frankish_tolls', 'west_visigothic_land_tax'];
const LEVY_IDS = ['west_church_tithe', 'west_royal_census', 'west_heregeld', 'west_leidang'];
const DEEDS = {
  west_levy_church_tithe:{ levy:'west_church_tithe', culture:'frankish',
    dates:['634', '711', '800', '867', '1066', '1096', '1204', '1241'] },
  west_levy_census:{ levy:'west_royal_census', culture:'frankish', dates:['711', '800', '867'] },
  west_levy_heregeld:{ levy:'west_heregeld', culture:'english', dates:['1066'] },
  west_levy_leidang:{ levy:'west_leidang', culture:'norse', dates:['867', '1066', '1096', '1204', '1241'] }
};

/* Who pays what, written out apart from the data rows. */
const RULES = {
  sources:{
    late_antique:{
      roman:['west_annona', 'west_roman_land_tax', 'west_roman_poll_tax'],
      gothic:['west_annona', 'west_roman_land_tax'],
      vandal:['west_annona', 'west_roman_land_tax'],
      burgundian:['west_roman_land_tax'],
      suevic:['west_roman_land_tax'],
      frankish:['west_frankish_census', 'west_frankish_tolls']
    },
    early_medieval:{ gothic:['west_visigothic_land_tax'] },
    high_medieval:{}
  },
  latinFaiths:['nicene', 'chalcedonian', 'catholic'],
  westCultures:['roman', 'gothic', 'frankish', 'burgundian', 'suevic', 'german', 'norman', 'english',
    'brezhon', 'gaelic', 'norse', 'iberian', 'basque', 'occitan', 'italian', 'lombard']
};

/* For each start: its era, sources at least one realm must resolve, levies
   at least one realm must resolve, and the culture of the staged ruler. */
const STARTS = {
  '451':{ era:'late_antique', ruler:'roman',
    sources:['west_roman_land_tax', 'west_roman_poll_tax', 'west_annona', 'west_frankish_census',
      'west_frankish_tolls'], levies:[] },
  '476':{ era:'late_antique', ruler:'roman',
    sources:['west_roman_land_tax', 'west_roman_poll_tax', 'west_annona', 'west_frankish_census',
      'west_frankish_tolls'], levies:[] },
  '493':{ era:'late_antique', ruler:'gothic',
    sources:['west_roman_land_tax', 'west_annona', 'west_frankish_census', 'west_frankish_tolls'], levies:[] },
  '568':{ era:'late_antique', ruler:'gothic',
    sources:['west_roman_land_tax', 'west_annona', 'west_frankish_census', 'west_frankish_tolls'], levies:[] },
  '634':{ era:'late_antique', ruler:'frankish',
    sources:['west_roman_land_tax', 'west_annona', 'west_frankish_census', 'west_frankish_tolls'],
    levies:['west_church_tithe'] },
  '711':{ era:'early_medieval', ruler:'gothic', sources:['west_visigothic_land_tax'],
    levies:['west_church_tithe', 'west_royal_census'] },
  '800':{ era:'early_medieval', ruler:'frankish', sources:[],
    levies:['west_church_tithe', 'west_royal_census'] },
  '867':{ era:'early_medieval', ruler:'frankish', sources:[],
    levies:['west_church_tithe', 'west_royal_census', 'west_leidang'] },
  '1066':{ era:'high_medieval', ruler:'english', sources:[],
    levies:['west_church_tithe', 'west_heregeld', 'west_leidang'] },
  '1096':{ era:'high_medieval', ruler:'frankish', sources:[], levies:['west_church_tithe', 'west_leidang'] },
  '1204':{ era:'high_medieval', ruler:'frankish', sources:[], levies:['west_church_tithe', 'west_leidang'] },
  '1241':{ era:'high_medieval', ruler:'frankish', sources:[], levies:['west_church_tithe', 'west_leidang'] }
};
/* Released starts where no realm's total may move. */
const RELEASED = ['867', '1066'];

/* Page helper: the player as a free adult ruling the home county, of the
   given people and faith. */
function installHelpers() {
  FB.game.setPaused(true);
  FB.state.eventQueue = [];
  window.ec09 = {
    ruler:function (culture, faith) {
      const s = FB.state, p = s.player, c = s.chars[p.charId], county = p.provinceId;
      Object.keys(s.realms).forEach(function (id) { s.realms[id].war = null; });
      p.war = null;
      p.tier = 4;
      p.provs = [county];
      p.liege = null;
      p.travel = null;
      p.flags.in_prison = false;
      p.gold = 1000;
      p.prestige = 1000;
      c.born = s.date.year - 30;
      c.culture = culture;
      c.religion = faith;
      s.owner[county] = 'player';
      s.holder[county] = 'player';
      if (!s.realms.player) FB.foundPlayerRealm(s);
      s.realms.player.religion = faith;
      FB.invalidateRealmCache();
    }
  };
}

Object.keys(STARTS).forEach(function (start) {
  test('the ' + start + ' start resolves its West sources and levies by date',
    async function ({ page }, testInfo) {
      test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the catalogue.');
      const spec = STARTS[start];
      await beginBookmark(page, testInfo, start);
      await page.evaluate(installHelpers);
      const result = await page.evaluate(function (input) {
        const s = FB.state, rules = input.rules, era = FB.campaignEra(s);
        const out = { era:era, faults:FB.taxSourceFaults(FBDATA), actionFaults:FB.validateActionData(),
          review:FBDATA.techImpactReviews.features.period_taxes_west.mode,
          realms:0, wrongSources:[], wrongLevies:[], movedTotals:[], sources:{}, levies:{} };
        function mine(lines) {
          return lines.map(function (line) { return line.id; })
            .filter(function (id) { return input.sourceIds.indexOf(id) >= 0; }).sort();
        }
        const snapshot = input.released ? FB.treasurySnapshot(s, {}) : null;
        Object.keys(s.realms).sort().forEach(function (rid) {
          if (!s.realms[rid].alive) return;
          out.realms++;
          const culture = FB.realmCultureId(s, rid), faith = FB.realmReligionId(s, rid);
          const who = rid + ' ' + culture + ' ' + faith;
          const customary = FB.settlementActorFiscal(s, rid, {}).tax;
          const revenue = FB.taxSourceRevenue(s, rid, customary);
          const found = mine(revenue.lines);
          const expected = (rules.sources[era][culture] || []).slice().sort();
          if (JSON.stringify(found) !== JSON.stringify(expected)) out.wrongSources.push(who + ' ' + found);
          found.forEach(function (id) { out.sources[id] = true; });
          if (input.released && (revenue.total !== customary ||
              snapshot.rows[rid] && snapshot.rows[rid].tax !== customary)) out.movedTotals.push(who);
          const admitted = {
            west_church_tithe:rules.latinFaiths.indexOf(faith) >= 0 && rules.westCultures.indexOf(culture) >= 0,
            west_royal_census:era === 'early_medieval' && culture === 'frankish',
            west_heregeld:era === 'high_medieval' && culture === 'english',
            west_leidang:era !== 'late_antique' && culture === 'norse'
          };
          input.levyIds.forEach(function (id) {
            const resolved = FB.extraordinaryLevyQuote(s, rid, id).days > 0;
            if (resolved !== admitted[id]) out.wrongLevies.push(who + ' ' + id);
            if (resolved) out.levies[id] = true;
          });
        });

        /* Each deed, for a ruler its levy admits. */
        out.offered = {};
        Object.keys(input.deeds).forEach(function (id) {
          window.ec09.ruler(input.deeds[id].culture, 'catholic');
          out.offered[id] = FB.deeds.offered(s, id);
        });

        /* The player's own breakdown, as a ruler of this date. */
        window.ec09.ruler(input.ruler, 'catholic');
        const parts = FB.playerTaxParts(s);
        const fiscal = FB.settlementActorFiscal(s, 'player', {}).tax;
        out.player = { lines:parts.sources.map(function (line) { return line.id; }).sort(),
          customary:fiscal, rentBase:parts.rentBase };
        return out;
      }, { rules:RULES, sourceIds:SOURCE_IDS, levyIds:LEVY_IDS, deeds:DEEDS, ruler:spec.ruler,
        released:RELEASED.indexOf(start) >= 0 });

      expect(result.era).toBe(spec.era);
      expect(result.faults).toEqual([]);
      expect(result.actionFaults).toEqual([]);
      expect(result.review).toBe('none');
      expect(result.realms).toBeGreaterThan(10);
      expect(result.wrongSources, 'realms resolve exactly their period sources').toEqual([]);
      expect(result.wrongLevies, 'realms resolve exactly their levies').toEqual([]);
      expect(result.movedTotals, 'released totals stay customary').toEqual([]);
      expect(Object.keys(result.sources)).toEqual(expect.arrayContaining(spec.sources));
      expect(Object.keys(result.levies)).toEqual(expect.arrayContaining(spec.levies));
      Object.keys(DEEDS).forEach(function (id) {
        expect({ deed:id, offered:result.offered[id] })
          .toEqual({ deed:id, offered:DEEDS[id].dates.indexOf(start) >= 0 });
      });
      const own = RULES.sources[spec.era][spec.ruler] || [];
      expect(result.player.lines).toEqual(['customary_revenue'].concat(own).sort());
      expect(result.player.customary).toBeGreaterThan(0);
      if (!own.length) expect(result.player.rentBase).toBe(result.player.customary);
      else expect(result.player.rentBase).toBeGreaterThan(result.player.customary);
    });
});

test('a 1066 heregeld is collected once, only when the player orders it',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser checks the deed.');
    await beginBookmark(page, testInfo, '1066');
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player;
      window.ec09.ruler('english', 'catholic');
      function purse() { return FB.treasurySeparated(s, 'player') ? s.realms.player.treasury : p; }
      function revenue() {
        return FB.taxSourceRevenue(s, 'player', FB.settlementActorFiscal(s, 'player', {}).tax);
      }
      const total = revenue().total;
      const deed = FB.instants.find(function (row) { return row.id === 'west_levy_heregeld'; });
      const quote = FB.extraordinaryLevyQuote(s, 'player', 'west_heregeld');
      const gold = purse().gold;
      const out = { reason:quote.reason, amount:quote.amount, expected:Math.ceil(total),
        can:deed.can(s), untouched:purse().gold === gold };
      out.ran = deed.run(s);
      out.collected = purse().gold - gold;
      out.again = !!FB.extraordinaryLevyQuote(s, 'player', 'west_heregeld').reason;
      out.standingRevenue = revenue().lines.map(function (line) { return line.id; });
      return out;
    });
    expect(result.reason).toBe(null);
    expect(result.can).toBe(true);
    expect(result.untouched).toBe(true);
    expect(result.amount).toBeGreaterThan(0);
    expect(result.amount).toBe(result.expected);
    expect(result.ran).not.toBe(false);
    expect(result.collected).toBeCloseTo(result.amount, 6);
    expect(result.again).toBe(true);
    expect(result.standingRevenue).toEqual(['customary_revenue']);
  });

test('a seeded 476 season settles realm accounts and the player ledger by source',
  async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'One served browser runs the season.');
    await beginBookmark(page, testInfo, '476');
    await page.evaluate(installHelpers);
    const result = await page.evaluate(function (input) {
      const s = FB.state, G = FB.game;
      window.ec09.ruler('frankish', 'catholic');

      /* Stage the last day of the season, then let the daily loop cross it. */
      s.turn += 90 - s.date.day;
      s.date.day = 90;
      const season = s.date.season;

      /* Record what the seasonal settlement itself assessed. */
      const settle = FB.treasurySeason, snapshot = FB.treasurySnapshot, assess = FB.taxSourceRevenue;
      let settling = false, assessing = false, rows = null, parts = null;
      const lines = {};
      FB.treasurySeason = function (state, playerTax) {
        settling = true;
        parts = playerTax || parts;
        try { return settle.apply(this, arguments); } finally { settling = false; }
      };
      FB.treasurySnapshot = function () {
        if (!settling) return snapshot.apply(this, arguments);
        assessing = true;
        try {
          const taken = snapshot.apply(this, arguments);
          rows = taken.rows;
          return taken;
        } finally { assessing = false; }
      };
      FB.taxSourceRevenue = function (state, rid) {
        const out = assess.apply(this, arguments);
        if (assessing) lines[rid] = out.lines;
        return out;
      };
      for (let day = 0; day < 3 && s.date.season === season; day++) {
        s.eventQueue = [];
        G.passDay({ deferUi:true });
      }
      FB.treasurySeason = settle;
      FB.treasurySnapshot = snapshot;
      FB.taxSourceRevenue = assess;

      const out = { crossed:s.date.season !== season, accounts:0, unsettled:[], wrong:[], totals:{},
        playerLines:parts ? parts.sources.map(function (line) { return line.id; }).sort() : null,
        ledger:FB.incomeBreakdown(s).gold.lines.map(function (line) { return line.label; }) };
      Object.keys(rows || {}).sort().forEach(function (rid) {
        const own = (lines[rid] || []).filter(function (line) { return input.sourceIds.indexOf(line.id) >= 0; });
        if (!own.length || rid === 'player') return;
        let total = 0;
        lines[rid].forEach(function (line) { total += line.amount; });
        if (Math.abs(total - rows[rid].tax) > 1e-6) out.wrong.push(rid);
        own.forEach(function (line) { out.totals[line.id] = (out.totals[line.id] || 0) + line.amount; });
        const account = s.realms[rid].treasury;
        /* An account opened during this season is first settled next one. */
        if (!account || !account.lastSummary) return;
        out.accounts++;
        if (account.lastSummary.income !== rows[rid].income) out.unsettled.push(rid);
      });
      return out;
    }, { sourceIds:SOURCE_IDS });

    expect(result.crossed).toBe(true);
    expect(result.accounts, 'settled accounts that pay a West source').toBeGreaterThan(2);
    expect(result.wrong, 'each total is the sum of its sources').toEqual([]);
    expect(result.unsettled, 'each account receives the assessed income').toEqual([]);
    ['west_roman_land_tax', 'west_roman_poll_tax', 'west_annona', 'west_frankish_census'].forEach(function (id) {
      expect(result.totals[id], id).toBeGreaterThan(0);
    });
    expect(result.totals.west_frankish_tolls, 'tolls are assessed').toBeGreaterThanOrEqual(0);
    expect(result.playerLines).toEqual(['customary_revenue', 'west_frankish_census', 'west_frankish_tolls']);
    expect(result.ledger).toEqual(expect.arrayContaining(['Royal census']));
  });
