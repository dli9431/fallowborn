'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/events.js', 'js/systems.js', 'js/actions.js', 'js/economy.js', 'js/mods.js', 'js/main.js',
  'js/lordships.js', 'js/model.js', 'js/religion.js', 'js/population.js', 'js/world.js', 'js/station.js',
  'js/rise_freedom.js', 'js/save.js', 'js/messages.js', 'js/ui_modals.js', 'js/ui_topbar.js',
  'data/economy.js', 'data/events_peasant.js', 'data/actions.js', 'data/systems.js', 'data/eras.js',
  'data/political_institutions.js','data/cultures.js', 'data/technology.js', 'data/bookmarks.js', 'data/bookmark_sources.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { beginBookmark } = require('../support/game/bookmark-acceptance');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];
const ROMAN = ['451', '476', '493', '568', '634'];

/* What a bound household of the county's main people owes in its chief
   settlement: Romans, Greeks, Franks and Norse, at every start. */
const ESTATES = { ravenna:'roman_estate', constantinople:'roman_estate', paris:'roman_gaul', tunis:'roman_africa',
  ribe:'norse_coastal_service' };
const NORTH = { paris:'latin_manorial', ribe:'norse_coastal_service' };
// Ribe is an emporium in 711, and coastal service terms are for villages and towns.
const EMPORIUM = { paris:'latin_manorial', ribe:'dependent_farming' };
// Paris is a city by 1066, and manorial terms have always been for villages and towns.
const WEST = { paris:'dependent_farming', london:'latin_manorial' };
const TABLE = {
  '451':ESTATES, '476':ESTATES, '493':ESTATES, '568':ESTATES, '634':ESTATES, '711':EMPORIUM,
  '800':NORTH, '867':NORTH, '1066':WEST, '1096':WEST, '1204':WEST, '1241':WEST
};

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/rise-dues-' + name + '.json'), 'utf8');
}

/* Page helpers: put the household somewhere, ask for its dues, bind it. */
async function installHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, me = s.chars[p.charId];
    p.travel = null;
    s.eventQueue = [];
    const RD = window.RD = {};
    RD.live = function (culture, faith, county, settlement) {
      me.culture = culture;
      me.religion = faith;
      // A real move leaves the old home's officers behind.
      if (county !== p.provinceId) ['lord', 'steward', 'priest', 'notable'].forEach(function (role) { delete s.roles[role]; });
      p.home = p.provinceId = county;
      p.homeSettlement = p.settlement = settlement || 0;
    };
    RD.kind = function (county, settlement) {
      const sites = FB.world.sitesByProv[county];
      const site = sites && sites.list && sites.list[settlement || 0];
      return site && site.kind || 'village';
    };
    /* The pure question for the household as it lives now. */
    RD.ask = function (extra, catalogue) {
      const county = FB.world.byId[p.provinceId] || {};
      return FB.selectSerfTenureArchetype(Object.assign({ state:s, bookmarkId:s.start.id, year:s.date.year,
        formedBy:'new_game', provinceId:p.provinceId, settlementIndex:p.homeSettlement, culture:me.culture,
        faith:me.religion, terrain:county.terrain || 'farmland', coastal:!!county.coastal,
        dev0:county.dev0 === undefined ? 0 : county.dev0, settlementKind:RD.kind(p.provinceId, p.homeSettlement),
        houseId:p.houseFounderId || p.charId }, extra), catalogue);
    };
    RD.id = function (extra) { const found = RD.ask(extra); return found && found.archetype.id; };
    RD.bind = function (reason) {
      if (p.tier !== 0) FB.setPlayerTier(s, 0, { formTenure:false });
      me.unfree = true;
      delete p.tenure;
      delete p.tenureTransition;
      s.eventQueue = [];
      return FB.ensureSerfTenure(s, reason || 'rank_change');
    };
    RD.terms = function () {
      const t = p.tenure;
      return JSON.stringify([t.archetypeId, t.provinceId, t.settlement, t.duties, t.conditional, t.rights, t.revision]);
    };
    RD.newYear = function (days) {
      s.date.year++;
      s.turn += days === undefined ? 360 : days;
      FB.tenureDay(s);
    };
    /* Every due comes to the door as a live event, one at a time. */
    RD.working = function () {
      const t = FB.activeSerfTenure(s), out = [];
      if (!t) return ['no dues'];
      t.duties.forEach(function (duty) {
        s.eventQueue = [];
        t.duties.forEach(function (row, index) { row.nextDueTurn = s.turn + 900 + index; });
        duty.nextDueTurn = s.turn;
        t.lastPresentedSeasonKey = null;
        FB.refreshSerfTenureDueCache(s, t);
        FB.tenureDay(s);
        const item = s.eventQueue.filter(function (row) { return row.id === duty.eventId; })[0];
        if (!item || !FB.eventContextStillValid(s, FB.eventById(item.id), item.ctx)) out.push(duty.id + ':' + duty.eventId);
      });
      s.eventQueue = [];
      return out;
    };
    RD.quietly = function (read) {
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      const value = read();
      return { value:value, pure:before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter() };
    };
  });
}

async function startHousehold(page, testInfo, mods) {
  if (mods) await openGameWithMods(page, testInfo, mods);
  else await openGame(page, testInfo);
  await startDeterministicGame(page);
  await installHelpers(page);
}

for (const start of STARTS) {
  test('every bound household has working dues at the ' + start + ' start', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, start);
    await installHelpers(page);
    const result = await page.evaluate(function (pinned) {
      const s = FB.state, out = { noDues:[], closed:[], wrongPlace:[], broken:[], counts:{}, places:{} };
      const samples = {}, seats = {}, rules = {};
      pinned.forEach(function (id) {
        const county = FB.world.byId[id];
        RD.live(county.culture, county.religion, id, 0);
        out.places[id] = RD.id();
      });
      FB.world.provs.forEach(function (county) {
        if (county.wasteland || !FB.settlementCountyHolder(s, county.id)) return;
        const places = [0], kinds = [RD.kind(county.id, 0)];
        ((FB.world.sitesByProv[county.id] || {}).list || []).forEach(function (site, index) {
          if (['village', 'town', 'city'].indexOf(site.kind) < 0 || kinds.indexOf(site.kind) >= 0) return;
          kinds.push(site.kind);
          places.push(index);
        });
        FB.provinceCommunities(county).forEach(function (people) {
          places.forEach(function (place) {
            RD.live(people.culture, people.religion, county.id, place);
            const found = RD.ask(), who = [people.culture, people.religion, county.id, place].join('/');
            if (!found) { out.noDues.push(who); return; }
            const id = found.archetype.id;
            samples[id] = samples[id] || [people.culture, people.religion, county.id, place];
            const form = FB.governments.forRealm(s, FB.settlementCountyHolder(s, county.id));
            const rule = form && form.id || String(form);
            rules[rule] = rules[rule] || [people.culture, people.religion, county.id, place];
            found.resolvedDuties.forEach(function (duty) {
              const ev = FB.eventById(duty.eventId), needs = ev && ev.placeNeeds || {};
              if (!ev || !FB.eventPeriodEnabled(s, ev) || !FB.systemContentEnabled(s, ev)) out.closed.push(who + ' ' + duty.eventId);
              if (needs.terrainAny && needs.terrainAny.indexOf(county.terrain) < 0) out.wrongPlace.push(who + ' ' + duty.eventId);
            });
            if (place) return;
            const row = seats[people.culture] = seats[people.culture] || {};
            row[id] = (row[id] || 0) + 1;
          });
        });
      });
      Object.keys(seats).sort().forEach(function (culture) {
        const ids = Object.keys(seats[culture]).sort(function (a, b) {
          return seats[culture][b] - seats[culture][a] || (a < b ? -1 : 1);
        });
        out.counts[culture] = ids.map(function (id) { return id + ' ' + seats[culture][id]; }).join(', ');
      });
      // One real household under each kind of terms.
      out.formed = Object.keys(samples).sort();
      out.formed.forEach(function (id) {
        const at = samples[id];
        RD.live(at[0], at[1], at[2], at[3]);
        const tenure = RD.bind('rank_change');
        if (!tenure || tenure.archetypeId !== id) out.broken.push(id + ' formed ' + (tenure && tenure.archetypeId));
        else RD.working().forEach(function (due) { out.broken.push(id + ' ' + at.join('/') + ' ' + due); });
        if (FB.instantStatus(s, 'review_serf_tenure').shown === FB.instantStatus(s, 'review_colonate').shown) {
          out.broken.push(id + ' review deed');
        }
      });
      // And one under each form of government that holds a county.
      Object.keys(rules).forEach(function (rule) {
        const at = rules[rule];
        RD.live(at[0], at[1], at[2], at[3]);
        RD.bind('rank_change');
        RD.working().forEach(function (due) { out.broken.push(rule + ' ' + at.join('/') + ' ' + due); });
      });
      // The same household answers alike at every date once its faith, ground and settlement fit.
      function bare(culture, faith, more) {
        return RD.id(Object.assign({ provinceId:undefined, culture:culture, faith:faith, terrain:'farmland',
          coastal:false, dev0:2, settlementKind:'village' }, more));
      }
      out.fitting = [bare('norse', 'norse_pagan', { coastal:true }), bare('magyar', 'tengri', { terrain:'steppe' }),
        bare('slavic', 'slavic_pagan', { terrain:'forest' })];
      out.notFitting = [bare('norse', 'norse_pagan'), bare('norse', 'catholic', { coastal:true }),
        bare('magyar', 'tengri', { terrain:'steppe', settlementKind:'town' }),
        bare('slavic', 'slavic_pagan'), bare('slavic', 'orthodox', { terrain:'forest' })]
        .filter(function (id) { return ['norse_coastal_service', 'pastoral_steppe', 'woodland_dependence'].indexOf(id) >= 0; });
      out.ribeKind = FB.world.byId.ribe ? RD.kind('ribe', 0) : null;
      return out;
    }, Object.keys(TABLE[start]));
    // Counties per culture and terms, for reading the whole table from a run.
    console.log('[rise-dues] ' + start + ' ' + JSON.stringify(result.counts));
    expect.soft({ noDues:result.noDues.slice(0, 12), closed:result.closed.slice(0, 12),
      wrongPlace:result.wrongPlace.slice(0, 12), broken:result.broken }).toEqual({
      noDues:[], closed:[], wrongPlace:[], broken:[] });
    expect.soft(result.fitting).toEqual(['norse_coastal_service', 'pastoral_steppe', 'woodland_dependence']);
    expect.soft(result.notFitting).toEqual([]);
    if (start === '711') expect.soft(result.ribeKind).toBe('emporium');
    expect.soft(result.formed.indexOf('roman_estate') >= 0).toBe(ROMAN.indexOf(start) >= 0);
    expect(result.places).toEqual(TABLE[start]);
  });
}

for (const start of ['867', '1066']) {
  test('Western households keep their earlier dues at the ' + start + ' start', async function ({ page }, testInfo) {
    await beginBookmark(page, testInfo, start);
    await installHelpers(page);
    const result = await page.evaluate(function () {
      const s = FB.state, out = { checked:0, changed:[], latin:0 };
      // The rules as they were before dues followed place and year.
      const before = JSON.parse(JSON.stringify(FBDATA.tenureArchetypes));
      delete before.bound_house_service;
      Object.keys(before).forEach(function (id) {
        delete before[id].alsoUnder;
        delete before[id].placeNeeds;
      });
      ['roman_estate', 'roman_gaul', 'roman_africa'].forEach(function (id) { delete before[id]; });
      [['norse_coastal_service', ['west_european'], ['norse']], ['pastoral_steppe', ['steppe']],
        ['woodland_dependence', ['slavic_baltic', 'uralic']],
        ['pagan_household_service', ['west_european', 'slavic_baltic', 'uralic']]].forEach(function (row) {
        const sel = before[row[0]].selector;
        ['yearMin', 'cultureAncestorsAny', 'faithLawsAny', 'traditionsAny'].forEach(function (key) { delete sel[key]; });
        sel.faithAncestor = 'pagan';
        if (row[2]) sel.culturesAny = row[2];
        else sel.traditionsAny = row[1];
        if (row[0] !== 'pagan_household_service') sel.bookmarksAny = ['867', '1066'];
      });
      const needs = FBDATA.events.filter(function (ev) { return ev.placeNeeds; }).map(function (ev) {
        return { ev:ev, needs:ev.placeNeeds };
      });
      function terms(found) {
        return found ? JSON.stringify([found.archetype.id, found.resolvedDuties, found.resolvedRights]) : 'none';
      }
      FB.world.provs.forEach(function (county) {
        if (county.wasteland || !FB.settlementCountyHolder(s, county.id)) return;
        FB.provinceCommunities(county).forEach(function (people) {
          if (['west_european', 'celtic', 'romance'].indexOf(FB.cultureGroup(people.culture, s)) < 0 ||
              !FB.faithIsA(people.religion, 'catholic', s)) return;
          ((FB.world.sitesByProv[county.id] || {}).list || [{}]).forEach(function (site, index) {
            RD.live(people.culture, people.religion, county.id, index);
            const now = RD.ask(), today = terms(now);
            needs.forEach(function (row) { delete row.ev.placeNeeds; });
            const earlier = terms(RD.ask(null, before));
            needs.forEach(function (row) { row.ev.placeNeeds = row.needs; });
            out.checked++;
            if (now && now.archetype.id === 'latin_manorial') out.latin++;
            if (today !== earlier) out.changed.push([people.culture, county.id, index, earlier, today].join(' '));
          });
        });
      });
      RD.live('english', 'catholic', 'london', 0);
      const t = RD.bind('new_game');
      out.london = [t.archetypeId, t.duties.map(function (duty) { return duty.id; }), RD.working()];
      out.changed = out.changed.slice(0, 12);
      return out;
    });
    expect(result.changed).toEqual([]);
    expect(result.checked).toBeGreaterThan(100);
    expect(result.latin).toBeGreaterThan(50);
    expect(result.london).toEqual(['latin_manorial',
      ['week_work', 'demesne_harvest', 'tithe_sheaf', 'local_facility_due'], []]);
  });
}

test('local custom binds a household whatever its ruler’s government form', async function ({ page }, testInfo) {
  await beginBookmark(page, testInfo, '711');
  await installHelpers(page);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {};
    const county = FB.world.provs.filter(function (row) {
      if (row.wasteland || !FB.settlementCountyHolder(s, row.id)) return false;
      RD.live(row.culture, row.religion, row.id, 0);
      return !FB.systemEnabled(s, 'manorial_tenure') && !FB.systemEnabled(s, 'colonate') &&
        FB.systemEnabled(s, 'manorial_tenure', { localCustom:true });
    })[0];
    if (!county) return null;
    RD.live(county.culture, county.religion, county.id, 0);
    out.enabled = FB.tenureEnabled(s);
    const t = RD.bind('rank_change');
    out.bound = !!t && t.duties.length >= 2;
    out.working = RD.working();
    out.review = FB.instantStatus(s, 'review_serf_tenure').shown;
    // The start date itself can still close the dues.
    const bookmark = FBDATA.bookmarks[s.start.id], systems = bookmark.systems;
    bookmark.systems = { disable:['manorial_tenure', 'colonate'] };
    out.closed = [FB.tenureEnabled(s), FB.activeSerfTenure(s) || null, RD.id()];
    bookmark.systems = systems;
    return out;
  });
  expect(result).toEqual({ enabled:true, bound:true, working:[], review:true, closed:[false, null, null] });
});

test('captives without a farming custom work in a house, garrison or workshop', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = {};
    const sites = FB.world.sitesByProv.london.list;
    const village = sites.map(function (site) { return site.kind; }).indexOf('village');
    out.village = village >= 0;
    RD.live('greek', 'orthodox', 'london', village);
    out.commended = RD.bind('commendation').archetypeId;
    out.captive = FB.replaceSerfTenure(s, 'forced_settlement', 'forced_relocation').archetypeId;
    const t = p.tenure;
    out.duties = t.duties.map(function (duty) { return duty.id + ':' + duty.eventId; });
    out.rights = t.rights;
    out.working = RD.working();
    out.lord = [FB.colonateTenure(s), t.landownerId === undefined, !!FB.freedomPurchaseQuote(s)];
    out.town = RD.ask({ formedBy:'forced_settlement', settlementKind:'town' }).resolvedDuties[1].eventId;
    out.work = FB.tenureView(s).workLabel || FBDATA.tenureArchetypes[t.archetypeId].workLabel;
    // A captive whose own farming custom fits the place keeps it.
    RD.live('english', 'catholic', 'london', village);
    out.western = RD.id({ formedBy:'forced_settlement' });
    return out;
  });
  expect(result).toEqual({ village:true, commended:'dependent_farming', captive:'bound_house_service',
    duties:['household_service:bound_house_turn', 'bound_post_work:bound_garrison_turn'], rights:[], working:[],
    lord:[null, true, true], town:'bound_workshop_turn', work:'Work in the house', western:'latin_manorial' });
});

test('no due names a church, mill or lord the place does not have', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, out = {};
    const foreign = FB.world.provs.filter(function (row) {
      return !row.wasteland && row.terrain === 'farmland' && FB.settlementCountyHolder(s, row.id) &&
        FB.countyCommunities(s, row.id).length && FB.countyCommunities(s, row.id).every(function (people) { return FB.faithIsA(people.religion, 'muslim', s); });
    })[0];
    function events(extra) {
      const found = RD.ask(extra);
      return found && found.resolvedDuties.map(function (duty) { return duty.eventId; });
    }
    const read = RD.quietly(function () {
      const me = s.chars[s.player.charId], home = s.player.provinceId;
      const old = [me.culture, me.religion, home, s.player.homeSettlement];
      RD.live('english', 'catholic', 'london', 0);
      const inEngland = events({ settlementKind:'town' });
      RD.live('english', 'catholic', foreign.id, 0);
      const abroad = { id:RD.id({ settlementKind:'village' }), events:events({ settlementKind:'village' }) };
      RD.live(old[0], old[1], old[2], old[3]);
      return { inEngland:inEngland, abroad:abroad };
    });
    out.inEngland = read.value.inEngland;
    out.abroad = [read.value.abroad.id === 'latin_manorial', read.value.abroad.events.indexOf('serf_tithe_sheaf')];
    // The mill needs ground that can feed one.
    const manor = FBDATA.tenureArchetypes.latin_manorial, terrains = manor.selector.terrainAny;
    RD.live('english', 'catholic', 'london', 0);
    manor.selector.terrainAny = ['desert'];
    out.desert = events({ terrain:'desert', settlementKind:'town' });
    manor.selector.terrainAny = terrains;
    // Nobody holds the county, so nobody can ask for a lord’s dues.
    const owner = s.owner.london, holder = s.holder && s.holder.london;
    delete s.owner.london;
    if (s.holder) delete s.holder.london;
    out.lordless = events({ settlementKind:'town' });
    s.owner.london = owner;
    if (holder !== undefined) s.holder.london = holder;
    return out;
  });
  expect(result.inEngland).toEqual(['serf_weekwork_tally', 'serf_boon_harvest', 'serf_tithe_sheaf', 'serf_mill_multure']);
  expect(result.abroad).toEqual([false, -1]);
  expect(result.desert).toEqual(['serf_weekwork_tally', 'serf_boon_harvest', 'serf_tithe_sheaf']);
  expect(result.lordless).toBeNull();
});

test('a convert’s dues are looked at again in the new year with old and new terms shown',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo);
    const before = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      RD.live('english', 'catholic', 'london', 0);
      RD.bind('new_game');
      FB.tenureDay(s);
      const lord = FB.getRole(s, 'lord', true), target = { kind:'character', id:lord.id };
      FB.adjustStanding(s, target, 60 - FB.standingOf(s, target), 'test:dues');
      p.gold = 1000;
      FB.createFreedomOffer(s, 'petition');
      out.accepted = !!FB.acceptFreedomOffer(s, { spendDay:false });
      window.RDoffer = JSON.parse(JSON.stringify(p.freedomOffer));
      s.eventQueue = [];
      // Every scheduled due was met today and falls due again in two years.
      p.tenure.duties.forEach(function (duty, index) {
        duty.lastResolvedTurn = s.turn;
        duty.nextDueTurn = s.turn + 720 + index;
      });
      FB.refreshSerfTenureDueCache(s, p.tenure);
      window.RDearliest = s.turn + 720;
      me.religion = 'norse_pagan';
      const terms = RD.terms();
      FB.tenureDay(s);
      // The authority review of a new faith may come at once; the dues wait for the new year.
      function reviews() {
        return s.eventQueue.filter(function (row) { return row.id === 'serf_dues_looked_at'; });
      }
      out.sameYear = [terms === RD.terms(), reviews().length];
      RD.newYear(0);
      const item = reviews()[0];
      out.waiting = [terms === RD.terms(), reviews().length, item && item.ctx.reviewCause];
      const view = RD.quietly(function () { return FB.serfDuesReviewView(s, item.ctx); });
      out.view = [view.pure, view.value.before.archetypeId, view.value.after.archetypeId, view.value.agreedPrice];
      FB.tenureDay(s);
      out.once = reviews().length;
      FB.game.auto.all = false;
      const shown = reviews();
      s.eventQueue = [];
      FB.ui.runEvents(shown);
      return out;
    });
    expect(before).toEqual({ accepted:true, sameYear:[true, 0], waiting:[true, 1, 'changed_faith'],
      view:[true, 'latin_manorial', 'pagan_household_service', true], once:1 });
    await expect(page.locator('#ev-text')).toContainText('changed its faith');
    await expect(page.locator('[data-serf-dues-review="before"]')).toContainText('Manorial customary tenure');
    await expect(page.locator('[data-serf-dues-review="before"]')).toContainText('Week-work tally');
    await expect(page.locator('[data-serf-dues-review="after"]')).toContainText('Household-service tenure');
    await expect(page.locator('[data-serf-dues-review="after"]')).toContainText('Household service: next in');
    await expect(page.locator('#ev-text')).toContainText('The price agreed for your freedom does not change.');
    await page.waitForFunction(function () { return !FB.ui.eventInputGuarded(); });
    await page.locator('#ev-options .evopt').first().click();
    const after = await page.evaluate(function () {
      const s = FB.state, p = s.player, t = p.tenure, offer = p.freedomOffer;
      FB.freedomDay(s);
      const saved = FB.save.serialize();
      FB.save.restore(JSON.parse(saved));
      return { id:t.archetypeId, formed:t.formedTurn === offer.tenureFormedTurn,
        notEarly:t.duties.slice(0, 3).every(function (duty) { return duty.nextDueTurn >= RDearliest; }),
        paid:t.duties.every(function (duty) { return Number.isInteger(duty.lastResolvedTurn); }),
        offer:[offer.status, offer.price === RDoffer.price, offer.serviceEndTurn === RDoffer.serviceEndTurn],
        reviewed:t.dueReview.year === s.date.year,
        restored:JSON.stringify(FB.state.player.tenure) === JSON.stringify(t) };
    });
    expect(after).toEqual({ id:'pagan_household_service', formed:true, notEarly:true, paid:true,
      offer:['service', true, true], reviewed:true, restored:true });
  });

test('a moved household waits for the new year and an agreed payment carries over', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, out = {};
    function told(key) {
      return s.log.filter(function (row) { return row.msg && row.msg.key === 'news.serf.' + key; }).length;
    }
    RD.live('english', 'catholic', 'london', 0);
    RD.bind('new_game');
    FB.tenureDay(s);
    const work = p.tenure.duties[0];
    Object.assign(work, { mode:'coin', eventId:'serf_commuted_due', commutationGold:7, nextDueTurn:s.turn + 800 });
    p.tenure.duties.slice(1).forEach(function (duty) { duty.nextDueTurn = s.turn + 900; });
    FB.refreshSerfTenureDueCache(s, p.tenure);
    RD.live('english', 'catholic', 'paris', 0);
    FB.tenureDay(s);
    FB.tenureDay(s);
    out.waiting = [p.tenure.provinceId, s.eventQueue.length, told('dues_await_review')];
    RD.newYear();
    const item = s.eventQueue[0];
    out.review = [item && item.id, item && item.ctx.reviewCause];
    const agreed = JSON.stringify(work);
    out.applied = FB.fns.serf_dues_review_apply(s, item.ctx);
    out.home = [p.tenure.provinceId, p.tenure.archetypeId, told('dues_looked_at')];
    out.payment = JSON.stringify(p.tenure.duties[0]) === agreed;
    out.again = FB.fns.serf_dues_review_apply(s, item.ctx);
    s.eventQueue = [];
    const terms = RD.terms();
    RD.newYear();
    out.quiet = [terms === RD.terms(), s.eventQueue.filter(function (row) { return row.id === 'serf_dues_looked_at'; }).length];
    return out;
  });
  expect(result).toEqual({ waiting:['london', 0, 1], review:['serf_dues_looked_at', 'moved_home'], applied:true,
    home:['paris', 'latin_manorial', 1], payment:true, again:false, quiet:[true, 0] });
});

test('an earlier save keeps its dues until a new lord brings a review', async function ({ page }, testInfo) {
  await startHousehold(page, testInfo);
  const result = await page.evaluate(function () {
    const out = {};
    let s = FB.state;
    // Bound under the earlier rules: a Norse household on terms today’s rules would not choose.
    RD.live('norse', 'norse_pagan', 'london', 0);
    out.today = RD.id();
    const t = RD.bind('new_game');
    const farming = FBDATA.tenureArchetypes.dependent_farming;
    t.archetypeId = farming.id;
    t.rights = [];
    t.conditional = [];
    t.duties = farming.duties.map(function (duty, index) {
      return { id:duty.id, eventId:duty.eventId, nextDueTurn:s.turn + 3000 + index, lastResolvedTurn:null };
    });
    delete t.dueReview;
    FB.refreshSerfTenureDueCache(s, t);
    FB.save.restore(JSON.parse(FB.save.serialize()));
    s = FB.state;
    const p = s.player, terms = function () {
      return JSON.stringify([p.tenure.archetypeId, p.tenure.duties, p.tenure.rights, p.tenure.provinceId]);
    };
    const saved = terms();
    function year() {
      s.date.year++;
      s.turn += 360;
      s.eventQueue = [];
      FB.tenureDay(s);
      return s.eventQueue.filter(function (row) { return row.id === 'serf_dues_looked_at'; });
    }
    s.eventQueue = [];
    FB.tenureDay(s);
    out.kept = [terms() === saved, year().length, year().length, terms() === saved];
    const other = Object.keys(s.realms).filter(function (id) {
      return id !== 'player' && s.realms[id].alive && id !== FB.settlementCountyHolder(s, 'london');
    })[0];
    if (s.holder && s.holder.london) s.holder.london = other;
    s.owner.london = other;
    const queued = year();
    out.newLord = [queued.length, queued[0] && queued[0].ctx.reviewCause, terms() === saved];
    out.applied = queued.length && FB.fns.serf_dues_review_apply(s, queued[0].ctx);
    out.after = p.tenure.archetypeId === out.today;
    out.notEarly = p.tenure.duties.slice(0, 2).every(function (duty) { return duty.nextDueTurn >= JSON.parse(saved)[1][0].nextDueTurn; });
    return out;
  });
  expect(result.today).not.toBe('dependent_farming');
  expect(result).toMatchObject({ kept:[true, 0, 0, true], newLord:[1, 'changed_lord', true], applied:true,
    after:true, notEarly:true });
});

test('two JSON mods add dues by year, culture line, faith law, home people and place',
  async function ({ page }, testInfo) {
    await startHousehold(page, testInfo, [fixtureText('weir'), fixtureText('kiln')]);
    const result = await page.evaluate(function () {
      const s = FB.state, out = {};
      RD.live('norse', 'norse_pagan', 'london', 0);
      out.weir = [RD.id(), RD.id({ year:871 }), RD.id({ year:859 }), RD.id({ faith:'catholic' }), RD.id({ culture:'english' })]
        .map(function (id) { return id === 'weir_keepers'; });
      // The weir is left out on ground without one; the other two dues stay.
      out.hills = RD.ask({ terrain:'hills' }).resolvedDuties.map(function (duty) { return duty.id; });
      out.weirFormed = [RD.bind('rank_change').archetypeId, RD.working()];
      RD.live('english', 'catholic', 'london', 0);
      out.kiln = [RD.id({ formedBy:'debt_bondage' }), RD.id(), RD.id({ formedBy:'debt_bondage', faith:'sunni' }),
        RD.id({ formedBy:'debt_bondage', provinceId:'paris' }),
        RD.id({ formedBy:'debt_bondage', provinceId:'paris', settlementKind:'city', year:1000 })]
        .map(function (id) { return id === 'kiln_hands'; });
      out.kilnFormed = [RD.bind('debt_bondage').archetypeId, RD.working(), FB.colonateTenure(s)];
      return out;
    });
    expect(result).toEqual({ weir:[true, false, false, false, false], hills:['household_service', 'seasonal_harvest'],
      weirFormed:['weir_keepers', []], kiln:[true, false, false, false, true], kilnFormed:['kiln_hands', [], null] });
  });

test('malformed dues data is refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (sources) {
    const before = JSON.stringify(FBDATA), rng = FB.getRngState(), uid = FB.getUidCounter(), out = { accepted:[] };
    function review(name, edit) {
      const mod = JSON.parse(sources[name]);
      edit(mod);
      return FB.mods.validate(mod).join(' ');
    }
    out.valid = [review('weir', function () {}), review('kiln', function () {})];
    function weir(edit) { return function (mod) { const row = mod.tenureArchetypes.weir_keepers; edit(row.selector, row, mod.events[0]); }; }
    function kiln(edit) { return function (mod) { const row = mod.tenureArchetypes.kiln_hands; edit(row.selector, row); }; }
    const changes = { weir:{
      yearText:weir(function (sel) { sel.yearMin = '860'; }),
      yearZero:weir(function (sel) { sel.yearMin = 0; }),
      yearsCrossed:weir(function (sel) { sel.yearMax = 859; }),
      unknownLine:weir(function (sel) { sel.cultureAncestorsAny = ['no_such_people']; }),
      emptyLine:weir(function (sel) { sel.cultureAncestorsAny = []; }),
      unknownLaw:weir(function (sel) { sel.faithLawsAny = ['no_such_law']; }),
      undatedCounty:weir(function (sel) { sel.provinceIdsAny = ['london']; delete sel.yearMin; delete sel.yearMax; }),
      unknownSystem:weir(function (sel, row) { row.alsoUnder = ['no_such_system']; }),
      notDues:weir(function (sel, row) { row.alsoUnder = ['feudal_service']; }),
      eventNotDues:weir(function (sel, row, ev) { ev.alsoUnder = ['feudal_service']; }),
      unknownNeed:weir(function (sel, row, ev) { ev.placeNeeds = { harbor:true }; }),
      emptyNeeds:weir(function (sel, row, ev) { ev.placeNeeds = {}; }),
      lordNumber:weir(function (sel, row, ev) { ev.placeNeeds.lord = 1; }),
      unknownGround:weir(function (sel, row, ev) { ev.placeNeeds.terrainAny = ['moon']; })
    }, kiln:{
      unknownReason:kiln(function (sel) { sel.formedByAny = ['purchase']; }),
      emptyParts:kiln(function (sel) { sel.anyOf = []; }),
      emptyPart:kiln(function (sel) { sel.anyOf[1] = {}; }),
      nestedParts:kiln(function (sel) { sel.anyOf[1] = { anyOf:[{ coastal:true }] }; }),
      unknownPartField:kiln(function (sel) { sel.anyOf[1].weather = 'rain'; }),
      partYear:kiln(function (sel) { sel.anyOf[1].yearMin = 1.5; }),
      unknownHomePeople:kiln(function (sel) { sel.anyOf[0].homeCultureAncestorsAny = ['no_such_people']; }),
      unknownHomeFaith:kiln(function (sel) { sel.anyOf[0].homeFaithAncestorsAny = ['no_such_faith']; }),
      lordText:kiln(function (sel, row) { row.underLord = 'yes'; }),
      churchFalse:kiln(function (sel, row) { row.placeNeeds.church = false; })
    } };
    Object.keys(changes).forEach(function (name) {
      Object.keys(changes[name]).forEach(function (id) { if (!review(name, changes[name][id])) out.accepted.push(id); });
    });
    out.same = before === JSON.stringify(FBDATA) && rng === FB.getRngState() && uid === FB.getUidCounter();
    out.reviews = ['place_and_year_serf_dues', 'house_garrison_workshop_service', 'yearly_serf_dues_review'].map(function (id) {
      return FBDATA.techImpactReviews.features[id].mode;
    });
    return out;
  }, { weir:fixtureText('weir'), kiln:fixtureText('kiln') });
  expect(result).toEqual({ valid:['', ''], accepted:[], same:true, reviews:['none', 'none', 'none'] });
});
