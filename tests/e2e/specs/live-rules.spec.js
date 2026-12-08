'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'js/systems.js', 'js/model.js', 'js/world.js', 'js/actions.js', 'js/events.js', 'js/religion.js',
  'js/authority.js', 'js/council.js', 'js/institutions.js', 'js/parliament.js', 'js/population.js', 'js/starts.js',
  'js/main.js', 'js/mods.js', 'js/save.js', 'js/station.js', 'data/systems.js', 'data/cultures.js', 'data/eras.js',
  'data/bookmarks.js', 'data/economy.js', 'data/events_works_technology.js', 'data/technology.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const STARTS = ['451', '476', '493', '568', '634', '711', '800', '867', '1066', '1096', '1204', '1241'];

function fixtureText(name) {
  return fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/live-rules-' + name + '.json'), 'utf8');
}

/* A free farmer under a lord. The 867 date states its systems itself, which is
   always the last word, so each case clears that layer to hear the others. */
async function farmer(page, testInfo, mod) {
  await openGameWithMods(page, testInfo, fixtureText(mod));
  await startDeterministicGame(page);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const s = FB.state, p = s.player, me = s.chars[p.charId], home = p.provinceId;
    FBDATA.bookmarks[s.start.id].systems = null;
    s.eventQueue = [];
    const rid = p.liege || s.holder[home] || s.owner[home], realm = s.realms[rid];
    const line = realm.succession, member = line && line.members && line.members[line.rulerMemberId];
    const identity = Object.assign({}, s.population.counties[home].identity,
      { culture:FB.countyCulture(s, home), religion:FB.countyReligion(s, home) });
    const communities = JSON.stringify(s.population.counties[home].communities);
    const ruler = member && s.chars[member.charId];
    const rulerCulture = FB.realmCultureId(s, rid);
    const e2e = window.e2eRules = { rid:rid, home:home, own:me.culture, faith:me.religion,
      on:function (id, context) { return FB.systemEnabled(FB.state, id, context); },
      all:function () { return FB.systems.ids().filter(function (id) { return e2e.on(id); }).join(' '); },
      person:function (culture) { me.culture = culture || e2e.own; },
      ruler:function (culture) {
        realm.ruler.culture = culture || rulerCulture;
        if (ruler) ruler.culture = culture || rulerCulture;
      },
      // Every household in the county, because a load counts the people again.
      county:function (culture) {
        const record = s.population.counties[home];
        record.communities = JSON.parse(communities);
        if (culture) record.communities.forEach(function (row) { row.culture = culture; });
        record.identity = Object.assign({}, identity, culture ? { culture:culture } : {});
      },
      convert:function (kind, id) {
        p.cooldowns = {};
        delete me.cultureAdoptionUntil;
        p.piety = p.prestige = 100000;
        return FB.applyConversion(s, kind, id, 'self');
      }
    };
  });
}

test('every bundled start keeps the systems it had, and every system says whom it follows',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function (starts) {
      function override(layer, id, previous) {
        if (!layer) return previous;
        if (typeof layer[id] === 'boolean') return layer[id];
        if ((layer.enable || []).indexOf(id) >= 0) return true;
        return (layer.disable || []).indexOf(id) >= 0 ? false : previous;
      }
      // The rule before systems followed rulers, counties or cultures.
      function before(s, bm, id, rid, faith) {
        const final = override(bm.systems, id, null);
        if (final !== null) return final;
        if (id === 'great_holy_wars' && typeof bm.greatHolyWars === 'boolean') return bm.greatHolyWars;
        const era = FBDATA.eras[s.start.era];
        const form = FB.political.governmentFormId(s, { kind:'realm', id:rid }) || era.defaultGovernment;
        let value = override(era.systems, id, FBDATA.systems[id].defaultEnabled);
        value = override((FBDATA.governmentForms[form] || {}).systems, id, value);
        return override(FB.religionOf(faith, s).systems, id, value) === true;
      }
      const out = { wrong:[], subjects:{}, cultures:FB.culturesWithSystems(null).slice(),
        silent:FB.systems.ids().filter(function (id) { return !FB.systems.follows(id); }),
        faults:FB.systems.validate(), review:FBDATA.techImpactReviews.features.live_rules.mode };
      starts.forEach(function (start) {
        const bm = FB.bookmark(start), realms = {}, governments = {}, seen = {};
        bm.realms.forEach(function (r) {
          // A realm that declares no religion opens with its capital’s.
          realms[r.id] = { id:r.id, alive:true, religion:FB.startRulerFaith(bm, r), capital:r.capital, ruler:r.ruler,
            liege:r.liege || null };
          if (r.government) governments[r.id] = { formId:r.government };
        });
        bm.provinces.forEach(function (pr) {
          const realm = realms[pr.realm];
          if (pr.wasteland || !realm || !realm.religion) return;
          const key = [pr.religion, realm.religion, (governments[realm.id] || {}).formId].join('|');
          if (seen[key]) return;
          seen[key] = true;
          const me = { id:'e2e_player', sex:'f', culture:pr.culture, religion:pr.religion };
          const counties = {};
          counties[pr.id] = { identity:{ culture:pr.culture, religion:pr.religion } };
          const s = { start:{ id:start, revision:bm.revision, era:FB.bookmarkEra(bm) }, date:bm.date, turn:0,
            player:{ charId:me.id, tier:1, flags:{}, provinceId:pr.id, liege:realm.id }, chars:{ e2e_player:me },
            realms:realms, authority:{ governments:governments }, population:{ counties:counties } };
          FB.systems.ids().forEach(function (id) {
            if (FB.systemEnabled(s, id) !== before(s, bm, id, realm.id, pr.religion) ||
                FB.systemEnabled(s, id, { realm:realm.id }) !== before(s, bm, id, realm.id, realm.religion))
              out.wrong.push([start, pr.id, id]);
          });
        });
        out.subjects[start] = Object.keys(seen).length;
      });
      return out;
    }, STARTS);
    expect(result.wrong).toEqual([]);
    STARTS.forEach(function (id) { expect(result.subjects[id], id).toBeGreaterThan(1); });
    expect(result).toMatchObject({ cultures:[], silent:[], faults:[], review:'none' });
  });

test('a JSON culture switches systems for the person, ruler or county each one follows, after faith and before the date',
  async function ({ page }, testInfo) {
    await farmer(page, testInfo, 'river');
    const result = await page.evaluate(function () {
      const e2e = window.e2eRules, s = FB.state, me = s.chars[s.player.charId], realm = s.realms[e2e.rid], out = {};
      function three() { return ['abbeys', 'feudal_service', 'manorial_tenure'].map(function (id) { return e2e.on(id); }); }
      out.plain = three();
      ['person', 'ruler', 'county'].forEach(function (who) {
        e2e[who]('river_elder');
        out[who] = three();
        e2e[who]();
      });
      out.restored = three();
      // Parents count, and a child can overrule one of them.
      e2e.ruler('river_elder');
      out.elder = e2e.on('royal_council');
      e2e.ruler('river_branch');
      out.branch = [e2e.on('royal_council'), e2e.on('feudal_service')];
      e2e.ruler();
      out.civic = [e2e.on('civic_institutions')];
      e2e.county('river_elder');
      out.civic.push(e2e.on('civic_institutions'), FB.systemAvailable(s, 'civic_institutions'));
      e2e.county();
      // Checking a date’s content names no culture, so any culture that opens the system counts.
      const form = FB.political.governmentFormId(s, { kind:'realm', id:e2e.rid });
      out.review = [[null, undefined], [null, null], [null, 'river_elder'],
        [{ disable:['civic_institutions'] }, undefined]].map(function (row) {
        const bm = Object.assign({}, FB.bookmark(s.start.id), { systems:row[0] });
        return FB.systems.enabledForBookmark(bm, 'civic_institutions', e2e.faith, form, row[1]);
      });
      // The ruler’s religion decides for a system that follows the ruler.
      me.religion = 'river_rule';
      out.faith = [e2e.on('tournaments')];
      me.religion = e2e.faith;
      const official = realm.religion;
      realm.religion = 'river_rule';
      out.faith.push(e2e.on('tournaments'));
      e2e.ruler('river_branch');
      out.faith.push(e2e.on('tournaments'));
      FBDATA.bookmarks[s.start.id].systems = { disable:['tournaments'] };
      out.faith.push(e2e.on('tournaments'));
      FBDATA.bookmarks[s.start.id].systems = null;
      // An explicit faith or culture answers for itself.
      out.explicit = [e2e.on('tournaments', { faith:'river_rule' }), e2e.on('tournaments', { faith:'catholic' }),
        e2e.on('tournaments', { faith:'river_rule', culture:'river_branch' })];
      const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
      FB.systems.ids().forEach(function (id) {
        e2e.on(id); e2e.on(id, { province:e2e.home }); e2e.on(id, { realm:e2e.rid, standing:true });
        FB.systemAvailable(s, id);
      });
      out.pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
      realm.religion = official;
      return out;
    });
    expect(result).toEqual({ plain:[true, true, true], person:[false, true, true], ruler:[true, false, true],
      county:[true, true, false], restored:[true, true, true], elder:false, branch:[true, false],
      civic:[false, true, true], review:[true, false, true, false], faith:[true, false, true, false], explicit:[false, true, true], pure:true });
  });

test('a JSON mod can change whom a system follows', async function ({ page }, testInfo) {
  await farmer(page, testInfo, 'herd');
  const result = await page.evaluate(function () {
    const e2e = window.e2eRules, out = {};
    ['person', 'ruler', 'county'].forEach(function (who) {
      e2e[who]('herd_example');
      out[who] = ['manorial_tenure', 'tournaments', 'episcopal_sees'].map(function (id) { return e2e.on(id); });
      e2e[who]();
    });
    out.kept = FB.systems.follows('royal_council');
    return out;
  });
  expect(result).toEqual({ person:[false, true, false], ruler:[true, true, false],
    county:[true, false, true], kept:'ruler' });
});

test('converting there and back, saving and loading give the same rules, and one step catches every change once',
  async function ({ page }, testInfo) {
    await farmer(page, testInfo, 'river');
    const result = await page.evaluate(function () {
      const e2e = window.e2eRules, s = FB.state, p = s.player, realm = s.realms[e2e.rid], out = { done:[], same:[] };
      function kept() {
        return JSON.stringify([p.tier, p.provs, p.holdings, p.landPlots, p.enterprises, p.tenure, p.liege, p.gold]);
      }
      const start = e2e.all(), belongings = kept();
      p.focus = 'river_reading';
      FB.validateFocus(s);
      out.reading = p.focus;
      out.done.push(e2e.convert('culture', 'river_elder'));
      const elder = e2e.all();
      // The focus lost its abbey in the same moment, not on the next day.
      out.moved = p.focus !== 'river_reading';
      out.abbeys = [start.split(' ').indexOf('abbeys') >= 0, elder.split(' ').indexOf('abbeys') >= 0];
      out.done.push(e2e.convert('culture', e2e.own));
      out.same.push(e2e.all() === start);
      out.done.push(e2e.convert('culture', 'river_elder'));
      out.same.push(e2e.all() === elder);
      out.done.push(e2e.convert('faith', 'river_rule'));
      const ruled = e2e.all();
      out.sanctions = ruled.split(' ').indexOf('excommunication') >= 0;
      out.done.push(e2e.convert('faith', e2e.faith));
      out.same.push(e2e.all() === elder);
      out.done.push(e2e.convert('faith', 'river_rule'));
      out.same.push(e2e.all() === ruled);
      out.kept = kept() === belongings;

      function settle() {
        const revision = FB.liveRulesRevision();
        FB.game.afterEvents({ deferUi:true });
        return FB.liveRulesRevision() - revision;
      }
      settle();
      out.quiet = settle();
      const official = realm.religion;
      realm.religion = 'river_rule';
      out.rulerFaith = [settle(), settle()];
      realm.religion = official;
      settle();
      e2e.county('river_elder');
      out.county = [settle(), settle()];
      FB.changePlayerLiege(s, Object.keys(s.realms).find(function (id) {
        return id !== 'player' && id !== e2e.rid && s.realms[id].alive;
      }), 'test:liege');
      out.liege = [settle(), settle()];
      FB.changePlayerLiege(s, null, 'test:liege');
      settle();
      p.provinceId = Object.keys(s.population.counties).find(function (id) {
        return id !== e2e.home && s.owner[id] === s.owner[e2e.home];
      });
      out.home = [settle(), settle()];
      p.provinceId = e2e.home;
      settle();
      // A ruler who converts through the public decision refreshes at once.
      const status = FB.rulerFaithConversionStatus, spend = FB.treasurySpend;
      FB.rulerFaithConversionStatus = function () {
        return { ok:true, goldCost:0, charId:p.charId, generation:1, from:official, householdIds:[], counties:[],
          bishops:[], oldFoldRealmIds:[], vassalIds:[], lostRecognitionIds:[] };
      };
      FB.treasurySpend = function () { return true; };
      const revision = FB.liveRulesRevision();
      out.public = [FB.applyRulerFaithConversion(s, e2e.rid, 'river_rule'), FB.liveRulesRevision() - revision, settle()];
      FB.rulerFaithConversionStatus = status; FB.treasurySpend = spend;

      const last = e2e.all(), focus = p.focus;
      FB.save.restore(JSON.parse(FB.save.serialize()));
      const loaded = FB.liveRulesRevision();
      FB.game.afterEvents({ deferUi:true });
      out.loaded = [FB.state !== s, e2e.all() === last, FB.state.player.focus === focus, FB.liveRulesRevision() === loaded];
      return out;
    });
    expect(result).toEqual({ done:[true, true, true, true, true, true], same:[true, true, true, true],
      reading:'river_reading', moved:true, abbeys:[true, false], sanctions:false, kept:true, quiet:0,
      rulerFaith:[1, 0], county:[1, 0], liege:[1, 0], home:[1, 0], public:[true, 1, 0], loaded:[true, true, true, true] });
  });

test('bound terms, a signed service contract and a council seat outlast a change that closes the system',
  async function ({ page }, testInfo) {
    await farmer(page, testInfo, 'river');
    const result = await page.evaluate(function () {
      const e2e = window.e2eRules, s = FB.state, p = s.player, out = {};
      const vid = Object.keys(s.realms).find(function (id) {
        return id !== 'player' && id !== e2e.rid && s.realms[id].alive && e2e.on('feudal_service', { realm:id });
      });
      const vassal = s.realms[vid], official = vassal.religion;
      vassal.liege = 'player';
      vassal.feudalContract = { charterId:'host_duty', tenure:'term', grantTurn:0, expiryTurn:s.turn + 5, renewal:'queued' };
      const signed = JSON.stringify(FB.feudalContractOf(s, vid));
      vassal.religion = 'river_rule';
      out.contract = { open:e2e.on('feudal_service', { realm:vid }), same:JSON.stringify(FB.feudalContractOf(s, vid)) === signed,
        term:FB.feudalContractOf(s, vid).tenure, renewal:FB.feudalRenewalValid(s, vid) };
      // A vassal who never signed one gets no term from a closed system.
      delete vassal.feudalContract;
      out.unsigned = [FB.feudalContractOf(s, vid).tenure, FB.feudalRenewalValid(s, vid)];
      vassal.religion = official;

      const tier = p.tier;
      p.tier = 6;
      const seats = FB.councilSeats(s).map(function (seat) { return seat.id; });
      s.council = { authority:60, seats:{} };
      s.council.seats[seats[1]] = vid;
      e2e.ruler('river_elder');
      out.council = { open:e2e.on('royal_council'), seats:seats.length > 1,
        kept:FB.councilSeats(s).map(function (seat) { return seat.id; }).join() === seats[1] };
      s.council.seats[seats[1]] = null;
      out.council.vacant = FB.councilSeats(s).length;
      delete s.council;
      e2e.ruler();
      p.tier = tier;

      FB.setPlayerTier(s, 0, { tenureFormationReason:'rank_change' });
      FB.ensureSerfTenure(s, 'new_game');
      const terms = p.tenure, before = JSON.stringify(terms);
      out.bound = FBDATA.tenureArchetypes[terms.archetypeId].systems;
      e2e.county('river_elder');
      const fresh = FB.serfTenureSelection(s, { provinceId:e2e.home, culture:e2e.own, faith:e2e.faith,
        terrain:'farmland', settlementKind:'village', dev0:1, bookmarkId:s.start.id });
      out.tenure = { county:e2e.on('manorial_tenure', { province:e2e.home }), own:e2e.on('manorial_tenure'),
        active:FB.activeSerfTenure(s) === terms, same:JSON.stringify(terms) === before,
        fresh:!!fresh && (fresh.systems || []).indexOf('manorial_tenure') >= 0 };
      terms.status = 'ended';
      out.tenure.freed = e2e.on('manorial_tenure');
      return out;
    });
    expect(result).toEqual({ contract:{ open:false, same:true, term:'term', renewal:true }, unsigned:['hereditary', false],
      council:{ open:false, seats:true, kept:true, vacant:0 }, bound:['manorial_tenure'],
      tenure:{ county:false, own:true, active:true, same:true, fresh:false, freed:false } });
  });

test('invalid culture systems and followers are refused without changing live data', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  const result = await page.evaluate(function (source) {
    const before = JSON.stringify([FBDATA.cultures, FBDATA.systemFollows]), sig = FB.mods.sig();
    function review(edit) {
      const mod = JSON.parse(source);
      edit(mod.cultures.herd_example, mod);
      return FB.mods.validate(mod).join(' ');
    }
    return {
      accepted:review(function () {}),
      unknown:review(function (row) { row.systems = { enable:['no_such_system'] }; }),
      repeated:review(function (row) { row.systems = { enable:['abbeys'], disable:['abbeys'] }; }),
      value:review(function (row) { row.systems = { abbeys:'yes' }; }),
      shape:review(function (row) { row.systems = 'abbeys'; }),
      follower:review(function (row, mod) { mod.systemFollows.abbeys = 'bishop'; }),
      system:review(function (row, mod) { mod.systemFollows.no_such_system = 'ruler'; }),
      table:review(function (row, mod) { mod.systemFollows = ['abbeys']; }),
      unchanged:before === JSON.stringify([FBDATA.cultures, FBDATA.systemFollows]) && sig === FB.mods.sig()
    };
  }, fixtureText('herd'));
  expect(result.accepted).toBe('');
  expect(result.unknown).toContain('Unknown system no_such_system');
  expect(result.repeated).toContain('more than once');
  expect(result.value).toContain('must be a boolean');
  expect(result.shape).toContain('systems must be an object');
  expect(result.follower).toContain('must follow person, ruler or county');
  expect(result.system).toContain('Unknown system no_such_system');
  expect(result.table).toContain('must be an object keyed by system id');
  expect(result.unchanged).toBe(true);
});
