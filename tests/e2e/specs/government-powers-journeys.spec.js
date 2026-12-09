'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/government_powers.js', 'js/government_warband.js', 'js/government_court_travel.js',
  'js/government_division.js', 'js/rise_followers.js', 'js/day_phases.js', 'js/treasury.js', 'js/economy.js',
  'js/world.js', 'js/main.js', 'data/government_powers.js', 'data/government_powers_kings.js',
  'data/starts_rulers_568.js', 'data/bookmark_568.js', 'data/map_data.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { useReleasedStartRules } = require('../support/game/released-starts');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* Two kings of 568 over two successions, each played twice from the same
   opening: once with the government powers and once with every powers row
   removed, as the realm played before them. Chilperic I is a Frankish king whose
   sons divide the realm. Guntram's seat with a Visigothic king on it keeps the
   realm whole. Each season the king with powers feasts his warriors and gives
   them treasure when he can spare it, moves the court where it gains, and
   shares a staged gain of war by his custom. Seasons are staged: the calendar
   turns and the season steps that pay money, keep men and settle the treasury
   run, without the days between. Each case logs its numbers. */
const KINGS = [
  { id:'chilperic', code:'FRANK568-568-chilperic_568-laon-m-Chilperic_I-standard', divides:true,
    sons:['Theudebert', 'Merovech', 'Clodobert'], grandsons:['Chlothar', 'Dagobert'],
    powers:['brother_kings', 'king_choices', 'realm_division', 'royal_warband', 'shared_spoils', 'travelling_court'] },
  { id:'gothic', code:'GUNTRAM568-568-guntram_568-orleans-m-Guntram-standard', goth:true, divides:false,
    sons:['Hermenegild', 'Reccared', 'Liuva'], grandsons:['Sisebut', 'Suintila'],
    powers:['king_choices', 'royal_warband', 'shared_spoils'] }
];
const SEASON_STEPS = ['play.taxQuote', 'play.treasurySeason', 'play.authoritySeason', 'play.publicIncome',
  'play.privateIncome', 'play.necessities', 'play.retainers', 'play.financeSeason', 'play.fiscalSeason'];
// Plunder and tribute a king brings home each season, the same in both plays.
const PLUNDER = 60;

async function beginKing(page, testInfo, code) {
  await useReleasedStartRules(page);
  await openGame(page, testInfo);
  await page.evaluate(function () { FB.startProgression.noteTier(3); });
  const full = page.locator('#btn-choose-beginning');
  if (await full.isVisible()) await full.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(code);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#game:not(.hidden)')).toBeVisible();
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    delete FB.state.player.flags.tutorial;
    FB.ui.closeModal();
  });
}

/* JR: the journey helpers, installed in the page. */
async function installJourney(page) {
  await page.evaluate(function (steps) {
    const W = FB.kingsWarband, S = FB.warSpoils, C = FB.courtTravel, D = FB.realmDivision, F = FB.riseFollowers;
    window.JR = {
      errors:[],
      // The realm as it played before the powers: no row gives any.
      clear:function () {
        Object.keys(FBDATA.governmentPowers).forEach(function (id) { delete FBDATA.governmentPowers[id]; });
        FB.governmentPowers.invalidate();
      },
      powers:function () { return Object.keys(FB.governmentPowers.forRealm(FB.state, 'player')).sort(); },
      child:function (name, age) {
        const s = FB.state, king = s.chars[s.player.charId];
        const c = FB.makeCharacter(s, { name:name, sex:'m', culture:king.culture, religion:king.religion,
          born:s.date.year - age, dyn:king.dyn, station:4, fatherId:king.id });
        king.childrenIds.push(c.id);
        FB.touchFamily();
        return c.id;
      },
      ledger:function () {
        const s = FB.state, seen = {}, faults = [];
        FB.invalidateRealmCache();
        Object.keys(s.realms).forEach(function (rid) {
          const realm = s.realms[rid];
          if (!realm.alive || realm.liege) return;
          FB.realmTerritory(s, rid).forEach(function (pid) { seen[pid] = (seen[pid] || 0) + 1; });
        });
        Object.keys(s.owner).forEach(function (pid) {
          if (s.owner[pid] && seen[pid] !== 1) faults.push([pid, seen[pid] || 0]);
        });
        return faults;
      },
      // One season: the calendar turns, then the steps that pay and keep men.
      season:function () {
        const s = FB.state, turn = s.turn + 90;
        s.date = FB.dateAtTurn(s, turn);
        s.turn = turn;
        const c = { game:FB.game, opts:{ deferUi:true }, helpers:{}, seasonBoundary:true, newYear:false,
          landed:FB.station.isLanded(s.player, s), stop:function () {} };
        const list = FB.dayPhases.list();
        steps.forEach(function (id) {
          const phase = list.filter(function (row) { return row.id === id; })[0];
          try {
            if (!phase.condition || phase.condition(s, s.player, c)) phase.run(s, s.player, c);
          } catch (error) { JR.errors.push(id + ': ' + error.message); }
        });
      },
      // What a king with powers does in a season, then the season itself.
      reign:function (plunder) {
        const s = FB.state, done = { feast:0, treasure:0, moved:null, net:null };
        // Feasts and treasure whenever they are ready, keeping 10 gold back.
        ['feast', 'treasure'].forEach(function (gift) {
          if (!W.view(s)) return;
          const q = W.quote(s, gift);
          if (q.ok && s.player.gold - q.gold >= 10 && W.give(s, gift).ok) done[gift] = q.gold;
        });
        if (C.terms(s)) {
          let best = null;
          C.choices(s).forEach(function (q) {
            if (!q.ok || !q.exchange) return;
            const net = q.exchange.food - q.exchange.tax;
            if (!best || net > best.net) best = { pid:q.provinceId, net:net };
          });
          done.net = best ? Math.round(best.net * 10) / 10 : null;
          if (best && best.net > 0) { C.move(s, best.pid); done.moved = best.pid; }
        }
        s.player.gold += plunder;
        if (S.terms(s)) S.gain(s, plunder);
        JR.season();
        return done;
      },
      kingdoms:function () {
        const s = FB.state;
        return 1 + Object.keys(s.realms).filter(function (rid) { return /^heirs_/.test(rid) && s.realms[rid].alive; }).length;
      },
      brothers:function () {
        // Each deed the player could take toward each other king: open now, or shown with what is missing.
        const s = FB.state, out = { kings:0, deeds:{}, shown:{} };
        (D.brotherKings(s, 'player') || []).forEach(function (old) {
          old.kings.forEach(function (row) {
            if (row.realmId === 'player') return;
            out.kings++;
            D.brotherDeeds.forEach(function (deed) {
              const q = D.quoteBrother(s, deed, 'player', row.realmId);
              if (q && q.ok) out.deeds[deed] = (out.deeds[deed] || 0) + 1;
              else if (q && !q.hidden) out.shown[deed] = q.blocker;
            });
          });
        });
        return out;
      },
      record:function (at, done) {
        const s = FB.state, p = s.player, band = F.tally(s), separated = FB.treasurySeparated(s, 'player');
        FB.invalidateRealmCache();
        // The host the land could raise before any limit of a broken treasury.
        const units = FB.playerCompositionBreakdown(s, true).units;
        let host = 0;
        Object.keys(units).forEach(function (key) { if (key !== 'total' && typeof units[key] === 'number') host += units[key]; });
        // What holding many counties directly takes from each county's men and money.
        let penalty = null;
        try {
          const site = FB.directSettlements(s)[0], f = site && FB.settlementFiscalProjection(s, site.provinceId, site.settlement, {});
          penalty = f ? Math.round(f.amounts.countyPenalty * 100) / 100 : null;
        } catch (error) { penalty = 'unread'; }
        return { at:at, year:s.date.year, season:s.date.season, king:s.chars[p.charId].name,
          land:FB.realmTerritory(s, 'player').length, held:FB.realmHeldCounties(s, 'player').length,
          gold:Math.round(p.gold), treasury:separated ? Math.round(FB.treasuryAvailable(s, 'player')) : null,
          income:Math.round(FB.reliableGoldIncome(s)), levy:FB.playerLevy(s), maxLevy:FB.playerMaxLevy(s), host:host,
          limited:FB.fiscalSettlementActive(s), penalty:penalty,
          warriors:band.count, loyalty:band.loyalty, warMen:F.warMen(s),
          bandCost:Math.round(F.seasonCost(s) * 100) / 100, cap:W.terms(s, 'player') ? W.terms(s, 'player').cap : 0,
          kingdoms:JR.kingdoms(), brothers:JR.brothers(), done:done || null, powers:JR.powers() };
      }
    };
  }, SEASON_STEPS);
}

['powers', 'before'].forEach(function (variant) {
  KINGS.forEach(function (king) {
    test(king.id + ' king over two successions, ' + (variant === 'powers' ? 'with the powers' : 'as before the powers'),
      async function ({ page }, testInfo) {
        await beginKing(page, testInfo, king.code);
        await installJourney(page);
        const result = await page.evaluate(function (input) {
          const s = FB.state, king = input.king, out = { records:[], ledgers:[] };
          let me = s.chars[s.player.charId];
          if (king.goth) me.culture = FB.governmentPowers.rulerOf(s, 'visigoths_568').cultureId;
          me.born = s.date.year - 50;
          const sons = king.sons.map(function (name, i) { return JR.child(name, 24 - 3 * i); });
          out.opening = JR.powers();
          if (input.variant === 'before') JR.clear();
          out.records.push(JR.record('open'));
          out.records.push(JR.record('season 1', JR.reign(input.plunder)));
          out.records.push(JR.record('season 2', JR.reign(input.plunder)));
          // The first succession: the eldest son is chosen.
          FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(sons[0]);
          out.ledgers.push(JR.ledger());
          out.records.push(JR.record('first heir'));
          out.records.push(JR.record('season 3', JR.reign(input.plunder)));
          // The second: the son is staged as a king of 50 with two grown sons.
          me = s.chars[s.player.charId];
          me.born = s.date.year - 50;
          const grandsons = king.grandsons.map(function (name, i) { return JR.child(name, 23 - 3 * i); });
          FB.game.die('A fever.'); FB.ui.closeModal(); FB.game.succeedTo(grandsons[0]);
          out.ledgers.push(JR.ledger());
          out.records.push(JR.record('second heir'));
          out.records.push(JR.record('season 4', JR.reign(input.plunder)));
          out.heads = [sons[0], grandsons[0]];
          out.head = s.player.charId;
          out.errors = JR.errors;
          out.barracks = FBDATA.buildings.barracks.upkeep / FBDATA.buildings.barracks.retinue;
          return out;
        }, { king:king, variant:variant, plunder:PLUNDER });
        console.log('JOURNEY ' + king.id + ' ' + variant + ' ' + JSON.stringify(result));
        const rec = {};
        result.records.forEach(function (row) { rec[row.at] = row; });
        expect(result.errors).toEqual([]);
        expect(result.ledgers).toEqual([[], []]);
        expect(result.head).toBe(result.heads[1]);
        expect(result.opening).toEqual(king.powers);
        expect(rec.open.powers).toEqual(variant === 'powers' ? king.powers : []);
        result.records.forEach(function (row) {
          expect(row.land, row.at).toBeGreaterThanOrEqual(3);
          expect(row.maxLevy, row.at).toBeGreaterThan(0);
        });
        if (variant === 'before' || !king.divides) {
          // The realm stays whole and nothing from the powers appears.
          expect(rec['first heir'].land).toBe(rec.open.land);
          expect(rec['second heir'].land).toBe(rec.open.land);
          expect(rec['first heir'].kingdoms).toBe(1);
        }
        if (variant === 'before') {
          result.records.forEach(function (row) {
            expect([row.warriors, row.bandCost, row.brothers.kings, row.powers.length], row.at).toEqual([0, 0, 0, 0]);
          });
        }
        if (variant === 'powers') {
          // Warriors come with feasts; they are a small, dear part of the host.
          expect(rec['season 1'].warriors).toBeGreaterThan(0);
          expect(rec['season 2'].done.feast).toBeGreaterThan(0);
          // They come slowly: after two seasons of gifts, at most a quarter of what the land allows.
          expect(rec['season 2'].warriors * 4).toBeLessThanOrEqual(rec['season 2'].cap);
          expect(rec['season 2'].cap).toBeLessThanOrEqual(200);
          expect(rec['season 2'].bandCost / rec['season 2'].warriors).toBeGreaterThanOrEqual(result.barracks);
        }
        if (variant === 'powers' && king.divides) {
          // Brothers divide the realm, and the share left is still a kingdom with a part to play.
          expect(rec['first heir'].land).toBeLessThan(rec.open.land);
          expect(rec['first heir'].kingdoms).toBeGreaterThanOrEqual(2);
          expect(rec['first heir'].brothers.kings).toBeGreaterThanOrEqual(1);
          expect(rec['second heir'].kingdoms).toBeLessThanOrEqual(5);
          expect(rec['second heir'].land).toBeLessThanOrEqual(rec['first heir'].land);
        }
      });
  });
});
