'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_powers.js', 'js/government_church_lands.js', 'js/government_church_peace.js',
  'js/government_church_factions.js', 'js/government_ecclesiastical.js', 'js/day_phases.js', 'js/treasury.js',
  'js/world.js', 'data/government_powers_church.js', 'data/bookmark_church_rulers.js', 'data/starts_church_rulers.js',
  'data/ecclesiastical_profiles.js', 'data/bookmark_1241.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* A prince-bishop and an abbess of 1241, each played twice from the same
   opening: once with the church powers and once with every powers row removed,
   as the office played before them. With the powers, before each season the
   ruler tries once more each deed not yet done: a steward for the richest
   county, a lease of the next to a neighbor, safe roads for pilgrims and a holy
   peace. Seasons are staged: the calendar turns and the season steps that pay
   money run, without the days between. Each case logs its numbers. */
const REVISION = 'church_rulers_v1';
const RULERS = [
  { id:'prince-bishop', scenario:'konrad_cologne_1241', rid:'cologne_archbishopric_1241' },
  { id:'abbess', scenario:'judenta_zurich_1241', rid:'zurich_abbey_1241' }
];
const POWERS = ['church_choices', 'church_factions', 'church_lands', 'church_peace', 'church_sanctuary', 'lay_protector',
  'pilgrim_care'];
const SEASON_STEPS = ['play.taxQuote', 'play.treasurySeason', 'play.authoritySeason', 'play.publicIncome',
  'play.privateIncome', 'play.necessities', 'play.retainers'];

/* CJ: the journey helpers, installed in the page. */
async function installJourney(page, rid) {
  await page.evaluate(function (input) {
    FB.game.setPaused(true);
    FB.ui.closeModal();
    const L = FB.churchLands, C = FB.churchPeace, F = FB.churchFactions, rid = input.rid;
    function round(n) { return Math.round(n * 10) / 10; }
    function brief(q) { return q ? { ok:q.ok, blocker:q.blocker || '', cost:q.cost } : null; }
    window.CJ = {
      errors:[],
      clear:function () {
        Object.keys(FBDATA.governmentPowers).forEach(function (id) { delete FBDATA.governmentPowers[id]; });
        FB.governmentPowers.invalidate();
      },
      powers:function () { return Object.keys(FB.governmentPowers.forRealm(FB.state, rid)).sort(); },
      season:function () {
        const s = FB.state, turn = s.turn + 90;
        s.date = FB.dateAtTurn(s, turn);
        s.turn = turn;
        const c = { game:FB.game, opts:{ deferUi:true }, helpers:{}, seasonBoundary:true, newYear:false,
          landed:FB.station.isLanded(s.player, s), stop:function () {} };
        const list = FB.dayPhases.list();
        input.steps.forEach(function (id) {
          const phase = list.filter(function (row) { return row.id === id; })[0];
          try {
            if (!phase.condition || phase.condition(s, s.player, c)) phase.run(s, s.player, c);
          } catch (error) { CJ.errors.push(id + ': ' + error.message); }
        });
        try { FB.localInstitutionsSeason(s); } catch (error) { CJ.errors.push('institutions: ' + error.message); }
      },
      did:{},
      // Every deed the journey uses, quoted and then done once, when it may be.
      act:function () {
        const s = FB.state, done = { quotes:{}, acted:[] }, view = L.view(s, rid);
        if (!view) return done;
        function once(key, quote, run) {
          done.quotes[key] = quote ? Object.assign(brief(quote), quote.gold !== undefined ? { gold:quote.gold } : {}) : null;
          if (CJ.did[key] || !quote || !quote.ok || !run(quote)) return;
          CJ.did[key] = true;
          done.acted.push(key);
        }
        const rich = view.counties.slice().sort(function (a, b) { return b.receipts - a.receipts || (a.id < b.id ? -1 : 1); });
        const first = rich[0] && rich[0].id, second = rich[1] && rich[1].id;
        const steward = L.stewards(s, rid)[0], tenant = L.tenants(s, rid)[0];
        once('steward', first && L.quote(s, rid, 'land_steward', { provinceId:first, stewardId:steward }),
          function (q) { return L.act(s, q); });
        done.quotes.farm = first ? brief(L.quote(s, rid, 'land_farm', { provinceId:first })) : null;
        once('lease', second && L.quote(s, rid, 'land_lease', { provinceId:second, tenantId:tenant }),
          function (q) { return L.act(s, q); });
        const places = (C.view(s, rid) || { counties:[] }).counties;
        once('road', places[0] && C.quote(s, rid, 'care_road', { provinceId:places[0].id }), function (q) { return C.act(s, q); });
        once('peace', C.quote(s, rid, 'peace_proclaim', {}), function (q) { return C.act(s, q); });
        return done;
      },
      record:function (at, done) {
        const s = FB.state, E = FB.ecclesiasticalGovernment, holder = E.incumbent(s, rid);
        const lands = L.view(s, rid), people = F.view(s, rid), peace = C.view(s, rid);
        const allied = FB.alliedReinforcementSnapshot(s, rid);
        FB.invalidateRealmCache();
        return { at:at, year:s.date.year, season:s.date.season, office:!!holder && holder.id === s.player.charId,
          land:FB.realmTerritory(s, rid).length, treasury:Math.round(FB.treasuryAvailable(s, rid)),
          gold:Math.round(s.player.gold), host:Math.round(FB.aiBaseHost(s, rid)),
          allied:Math.round(allied && allied.men || 0),
          protector:lands && lands.protector ? { men:lands.protector.men, pay:round(lands.protector.pay || 0),
            share:lands.protector.share, held:lands.protector.held } : null,
          receipts:lands ? round(lands.counties.reduce(function (sum, row) { return sum + row.receipts; }, 0)) : null,
          run:lands ? lands.counties.filter(function (row) { return !!row.row; }).map(function (row) {
            return row.id + ':' + (row.row.steward ? 'steward' : row.row.tenant ? 'lease' : row.row.farmed ? 'farm' : '?') +
              ':' + round(row.row.last || 0);
          }) : [],
          moods:people ? people.groups.map(function (g) { return g.id + ':' + Math.round(g.mood) + (g.ask ? ':' + g.ask : ''); }) : null,
          peace:peace && peace.now ? peace.now.end : null,
          pilgrims:peace ? peace.counties.filter(function (row) { return !!row.last; }).map(function (row) {
            return row.id + ':' + row.last.gold;
          }) : null,
          powers:CJ.powers(), done:done || null };
      }
    };
  }, { rid:rid, steps:SEASON_STEPS });
}

['powers', 'before'].forEach(function (variant) {
  RULERS.forEach(function (ruler) {
    test('the ' + ruler.id + ' over three seasons, ' + (variant === 'powers' ? 'with the powers' : 'as before the powers'),
      async function ({ page }, testInfo) {
        await startParityGame(page, testInfo, { bookmark:'1241', scenario:ruler.scenario, declaredOpening:true, revision:REVISION });
        await installJourney(page, ruler.rid);
        const result = await page.evaluate(function (variant) {
          const out = { records:[] };
          out.opening = CJ.powers();
          if (variant === 'before') CJ.clear();
          out.records.push(CJ.record('open'));
          ['season 1', 'season 2', 'season 3', 'season 4'].forEach(function (at) {
            const done = variant === 'powers' ? CJ.act() : null;
            CJ.season();
            out.records.push(CJ.record(at, done));
          });
          out.errors = CJ.errors;
          return out;
        }, variant);
        console.log('JOURNEY ' + ruler.id + ' ' + variant + ' ' + JSON.stringify(result));
        const rec = {};
        result.records.forEach(function (row) { rec[row.at] = row; });
        expect(result.errors).toEqual([]);
        expect(result.opening).toEqual(POWERS);
        result.records.forEach(function (row) {
          expect(row.office, row.at).toBe(true);
          expect(row.land, row.at).toBeGreaterThan(0);
          expect(row.host, row.at).toBeGreaterThan(0);
        });
        if (variant === 'before') {
          // Nothing from the powers: no protector, no runs of land, the land kept.
          expect(rec['season 1'].protector).toBeNull();
          expect(rec['season 4'].land).toBe(rec.open.land);
          result.records.forEach(function (row) {
            expect([row.powers.length, row.run.length, row.moods, row.peace], row.at).toEqual([0, 0, null, null]);
          });
        } else {
          // A protector serves from the opening for a small share. The ruler can take up
          // a deed once the public treasury has money to spare, not necessarily at once.
          expect(rec.open.protector).not.toBeNull();
          expect(rec.open.allied).toBeGreaterThan(0);
          expect(rec.open.protector.share).toBeLessThanOrEqual(30);
          const acted = [].concat.apply([], result.records.map(function (row) { return row.done ? row.done.acted : []; }));
          expect(acted).toContain('road');
          // Safe roads pay back their fee within the year, but one season of offerings does not.
          const road = result.records.filter(function (row) { return row.done && row.done.quotes.road; })[0].done.quotes.road;
          expect(road.gold * 4).toBeGreaterThan(road.cost);
          expect(road.gold).toBeLessThan(road.cost);
        }
      });
  });
});
