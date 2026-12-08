'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/counties.js', 'data/cultures.js', 'data/travel.js',
  'data/events_artifacts.js', 'data/technology.js', 'js/items.js', 'js/travel.js',
  'js/actions.js', 'js/events.js', 'js/justice.js', 'js/fortifications.js', 'js/mods.js',
  'js/save.js', 'js/main.js', 'js/ui_modals.js', 'js/ui_misc.js'
]);

const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');
const { startParityGame } = require('../support/game/parity');

/* A legend's `site` names where it is searched for. A household that lives
   elsewhere can hear of it, more rarely with distance, and must travel there.
   The one quest is saved in player.artifactQuest and every ending clears it. */

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

function relic(name, artifact) {
  return {
    name:name, icon:'🏆', rarity:'legendary', value:20, unique:true, eventOnly:true, slot:'neck',
    fx:{ piety:1, dip:-1 }, art:{ kind:'relic', metals:['#8a9090'] }, desc:'A relic with a story.',
    artifact:artifact
  };
}

/* One legend searched for in one county and one in a whole kingdom. */
const MOD = {
  name:'Distant legends',
  items:{
    e2e_tiber_cup:relic('Tiber Cup', { religionGroups:['christian'], site:{ countyIds:['roma'] }, sacred:true }),
    e2e_lost_crown:relic('Lost Crown', { religionGroups:['christian'], site:{ kingdoms:['italy'] } })
  },
  balance:{ artifactQuestDays:400 }
};

async function prepare(page, testInfo) {
  await openGameWithMods(page, testInfo, MOD);
  await startDeterministicGame(page);
  await page.evaluate(function () {
    const s = FB.state;
    s.wars = {};
    s.player.gold = 500;
    FB.ensureArtifacts(s);
    FB.game.uiPrefs.autoResumeAfterEvents = false; // no day passes between the staged steps
    window.QUEST = {
      rumor:function (id) {
        return FB.eventContextOptions(FB.state, 'artifact_distant_rumors').filter(function (ctx) {
          return ctx.artifact === id;
        })[0];
      },
      begin:function (id) {
        delete FB.state.player.artifactQuest;
        FB.state.player.gold = 500;
        return FB.fns.artifact_quest_begin(FB.state, window.QUEST.rumor(id));
      },
      depart:function () {
        const p = FB.state.player;
        delete p.cooldowns.take_road;
        return FB.travelStart(FB.state, FB.travelDefault('quest'), p.artifactQuest.destinationId);
      },
      /* The road is staged: neither helper passes a day. */
      arrive:function () {
        const t = FB.state.player.travel;
        t.currentId = t.destinationId;
        t.visited = [t.homeId].concat(t.outboundRoute);
        t.remainingRoute = [];
        FB.state.eventQueue = [];
        FB.travelTick(FB.state);
        return FB.state.eventQueue.filter(function (item) { return item.id === 'artifact_trial'; });
      },
      home:function () {
        const s = FB.state, t = s.player.travel;
        s.turn = t.stayStartTurn + FB.travelMinimumStay(t.purpose);
        const turned = FB.travelTurnBack(s);
        s.player.travel.remainingRoute = [];
        FB.travelTick(s);
        return turned && s.player.travel === null;
      },
      /* Answers the trial by option; a forced roll decides a fight. */
      answer:function (option, won) {
        const s = FB.state, ev = FB.eventById('artifact_trial'), item = s.eventQueue.filter(function (row) {
          return row.id === 'artifact_trial';
        })[0];
        const chance = FB.chance;
        s.eventQueue = [];
        if (won !== undefined) FB.chance = function () { return won; };
        try {
          return FB.resolveEventOption(s, ev, ev.options[option], item.ctx) !== false;
        } finally { FB.chance = chance; }
      },
      news:function () {
        const s = FB.state;
        return s.log.map(function (row) { return JSON.stringify(row); }).filter(function (row) {
          return row.indexOf('artifact_quest_ended') >= 0;
        }).length;
      }
    };
  });
}

test('a household hears of a distant legend, travels, wins the search and returns',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const rumor = await page.evaluate(function () {
      const ctx = window.QUEST.rumor('e2e_tiber_cup');
      // The event sheet fills in the context it is given, so it gets a copy.
      FB.ui.runEvents([{ id:'artifact_rumor_distant', ctx:JSON.parse(JSON.stringify(ctx)) }]);
      return { ctx:ctx, place:FB.world.byId[ctx.destinationId].name, near:FB.artifactEligible(FB.state, ctx.artifact) };
    });
    expect(rumor.ctx).toEqual({ artifact:'e2e_tiber_cup', destinationId:'roma' });
    expect(rumor.near).toBe(false);
    await expect(page.locator('#eventmodal')).toContainText('hidden far from here in ' + rumor.place);
    const follow = page.locator('#ev-options .evopt').first();
    await expect(follow).toContainText('Follow the rumor to ' + rumor.place);
    // The event modal drops input for a moment after it opens.
    await page.waitForTimeout(450);
    await follow.click();

    /* Costs, days and the stay are shown before anything is paid. */
    const facts = page.locator('#genmodal [data-quest-facts]');
    await expect(facts).toContainText('Tiber Cup');
    await expect(facts).toContainText(rumor.place);
    await expect(facts).toContainText('400 days');
    await expect(facts).toContainText('10 days');
    await expect(facts).toContainText('prove your devotion');
    const go = page.locator('#quest-travel');
    await expect(go).toContainText('days each way');
    await go.click();
    const review = page.locator('#genmodal [data-travel-review]');
    await expect(review).toContainText('Tiber Cup');
    await expect(review).toContainText('10 days');
    await page.locator('#genmodal [data-modal-nav="back"]').click();
    await page.locator('#travel-picker-back').click();
    await expect(facts).toBeVisible();
    expect(await page.evaluate(function () { return FB.state.player.gold; })).toBe(500);

    /* Closed, the quest waits behind the road deed. */
    await page.locator('#quest-close').click();
    await page.evaluate(function () { FB.ui.showTravelPurposes(); });
    await page.locator('#genmodal [data-travel-purpose="legend_search"]').click();
    await go.click();
    await page.locator('#travel-depart').click();
    await expect(page.locator('#genmodal')).toBeHidden();

    const result = await page.evaluate(function () {
      const out = { started:FB.state.player.travel.purpose, paid:FB.state.player.gold < 500 };
      FB.save.restore(JSON.parse(FB.save.serialize()));
      out.loaded = JSON.parse(JSON.stringify(FB.state.player.artifactQuest));
      out.early = FB.fns.artifact_trial_valid(FB.state, { artifact:'e2e_tiber_cup' });
      out.trials = window.QUEST.arrive().length;
      /* A save made while the trial is open loads with the trial asked again. */
      FB.state.eventQueue = [];
      FB.save.restore(JSON.parse(FB.save.serialize()));
      FB.travelTick(FB.state);
      FB.travelTick(FB.state);
      const queued = FB.state.eventQueue.filter(function (item) { return item.id === 'artifact_trial'; });
      out.again = queued.length;
      out.valid = FB.eventContextStillValid(FB.state, FB.eventById('artifact_trial'), queued[0].ctx);
      const gold = FB.state.player.gold;
      out.resolved = window.QUEST.answer(0);
      out.offering = Math.round((gold - FB.state.player.gold) * 100) / 100;
      out.quest = FB.state.player.artifactQuest === undefined;
      out.held = FB.artifactStatus(FB.state, 'e2e_tiber_cup');
      out.stay = FB.travelReturnEligible(FB.state);
      out.home = window.QUEST.home();
      out.owned = FB.artifactStatus(FB.state, 'e2e_tiber_cup') === 'held';
      out.endings = window.QUEST.news();
      return out;
    });
    expect(result).toMatchObject({ started:'legend_search', paid:true, early:false, trials:1, again:1,
      valid:true, resolved:true, offering:30, quest:true, held:'held', home:true, owned:true, endings:0,
      stay:'Rest here for 10 more days before returning home.',
      loaded:{ artifact:'e2e_tiber_cup', destinationId:'roma', departed:true } });
  });

test('a lost fight or walking away at the site ends the quest, and piety can win it',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], out = {};
      function search(id, option, won) {
        me.health = 8;
        s.player.piety = 40;
        const ready = window.QUEST.begin(id) && window.QUEST.depart() && window.QUEST.arrive().length === 1;
        const before = window.QUEST.news();
        const resolved = window.QUEST.answer(option, won);
        const row = [ready, resolved, s.player.artifactQuest === undefined,
          FB.artifactStatus(s, id), window.QUEST.news() - before, me.health, s.player.piety];
        row.push(window.QUEST.home());
        return row;
      }
      out.lost = search('e2e_tiber_cup', 1, false);
      out.left = search('e2e_tiber_cup', 3);
      out.fought = search('e2e_lost_crown', 1, true);
      out.prayed = search('e2e_tiber_cup', 2);
      return out;
    });
    /* Walking away from a home search reports nothing and opens no outcome. */
    const home = await page.evaluate(function () {
      const s = FB.state, ev = FB.eventById('artifact_trial'), before = window.QUEST.news();
      const receipt = FB.resolveEventOption(s, ev, ev.options[3], { artifact:'excalibur' });
      return [receipt.showOutcome, receipt.outcome, window.QUEST.news() - before,
        FB.artifactStatus(s, 'excalibur')];
    });
    expect(home).toEqual([false, null, 0, 'available']);
    expect(result.lost.slice(0, 6)).toEqual([true, true, true, 'dormant', 1, 7]);
    expect(result.left.slice(0, 6)).toEqual([true, true, true, 'dormant', 1, 8]);
    expect(result.fought.slice(0, 6)).toEqual([true, true, true, 'held', 0, 8]);
    expect(result.prayed.slice(0, 7)).toEqual([true, true, true, 'held', 0, 8, 15]);
    Object.keys(result).forEach(function (key) { expect(result[key][7], key).toBe(true); });
  });

test('capture, a lost road, expiry, turning back and a changed faith all clear the quest',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      const blocks = FB.justiceExileBlocks;
      /* change and undo stage one ending; the daily travel step must clear it. */
      function ending(onRoad, change, undo) {
        const ready = window.QUEST.begin('e2e_tiber_cup') && (!onRoad || window.QUEST.depart());
        const before = window.QUEST.news();
        FB.travelTick(s);
        const kept = !!p.artifactQuest;
        change();
        FB.travelTick(s);
        const row = [ready, kept, p.artifactQuest === undefined, window.QUEST.news() - before,
          p.travel ? p.travel.phase : 'home'];
        if (undo) undo();
        p.travel = null;
        return row;
      }
      function prison() { p.flags.in_prison = 1; }
      function free() { delete p.flags.in_prison; }
      function exile() {
        FB.justiceExileBlocks = function (state, id, pid) { return pid === 'roma'; };
      }
      function pardon() { FB.justiceExileBlocks = blocks; }
      const faith = me.religion;
      out.captiveHome = ending(false, prison, free);
      out.captiveRoad = ending(true, prison, free);
      out.roadHome = ending(false, exile, pardon);
      out.roadAway = ending(true, exile, pardon);
      out.journeyGone = ending(true, function () { p.travel = null; });
      out.brokenLeg = ending(true, function () {
        p.travel.remainingRoute.splice(0, 3);
      });
      out.faith = ending(false, function () { me.religion = 'sunni'; }, function () { me.religion = faith; });
      out.turnedBack = ending(true, function () { FB.travelTurnBack(s); });
      out.war = ending(true, function () { p.flags.on_campaign = 1; }, function () { delete p.flags.on_campaign; });
      const turn = s.turn;
      out.expired = ending(false, function () { s.turn = p.artifactQuest.expiresTurn; },
        function () { s.turn = turn; });
      /* Once the journey has begun the deadline no longer counts. */
      window.QUEST.begin('e2e_tiber_cup');
      window.QUEST.depart();
      s.turn = p.artifactQuest.expiresTurn + 1;
      FB.travelTick(s);
      out.underway = !!p.artifactQuest;
      FB.travelTurnBack(s);
      p.travel = null;

      /* A damaged record is dropped without a word. */
      const before = window.QUEST.news();
      out.damaged = [null, 'x', {}, { artifact:'e2e_tiber_cup' }].map(function (record) {
        p.artifactQuest = record;
        FB.travelTick(s);
        return p.artifactQuest === undefined;
      });
      out.silent = window.QUEST.news() === before;
      return out;
    });
    ['captiveHome', 'captiveRoad', 'roadHome', 'journeyGone', 'faith', 'war', 'expired']
      .forEach(function (key) {
        expect(result[key], key).toEqual([true, true, true, 1, 'home']);
      });
    ['roadAway', 'brokenLeg'].forEach(function (key) {
      expect(result[key].slice(0, 4), key).toEqual([true, true, true, 1]);
    });
    expect(result.turnedBack.slice(0, 4)).toEqual([true, true, true, 1]);
    expect(result.underway).toBe(true);
    expect(result.damaged).toEqual([true, true, true, true]);
    expect(result.silent).toBe(true);
  });

test('death and an heir taking over clear the quest, waiting or under way',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, out = {};
      function heir(name) {
        const me = s.chars[p.charId];
        me.born = s.date.year - 45;
        const c = FB.makeCharacter(s, { name:name, sex:'m', dyn:me.dyn, culture:me.culture,
          religion:me.religion, born:s.date.year - 20, station:1, traitsN:0 });
        c[me.sex === 'f' ? 'motherId' : 'fatherId'] = me.id;
        me.childrenIds.push(c.id);
        FB.touchFamily();
        return c.id;
      }
      const first = heir('Edric');
      out.ready = [window.QUEST.begin('e2e_tiber_cup')];
      FB.game.succeedTo(first, { livingAbdication:true });
      out.handed = p.charId === first;
      FB.ui.closeModal();
      out.afterHandover = [p.artifactQuest === undefined, window.QUEST.news()];

      const second = heir('Osric');
      out.ready.push(window.QUEST.begin('e2e_tiber_cup'), window.QUEST.depart());
      FB.game.die('A bounded succession fixture.');
      out.afterDeath = [p.artifactQuest === undefined, window.QUEST.news(), p.travel];
      FB.game.succeedTo(second);
      FB.ui.closeModal();
      out.heir = [p.charId === second, p.artifactQuest === undefined, p.travel];
      return out;
    });
    expect(result).toEqual({ ready:[true, true, true], handed:true, afterHandover:[true, 1],
      afterDeath:[true, 2, null], heir:[true, true, null] });
  });

test('faith, rank, home and one quest at a time decide who hears, and distance makes it rarer',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      function heard(selector) {
        return FB.eventContextOptions(s, selector).map(function (ctx) { return ctx.artifact; });
      }
      const rng = FB.getRngState(), before = JSON.stringify(s);
      const far = heard('artifact_distant_rumors'), near = heard('artifact_rumors');
      out.pure = rng === FB.getRngState() && before === JSON.stringify(s);
      out.far = ['e2e_tiber_cup', 'e2e_lost_crown', 'durendal', 'holy_lance'].every(function (id) {
        return far.indexOf(id) >= 0 && near.indexOf(id) < 0;
      });
      out.home = [near.indexOf('excalibur') >= 0, far.indexOf('excalibur') >= 0];
      out.culture = far.indexOf('book_of_kells') >= 0;
      out.otherFaith = far.indexOf('mjolnir_amulet') >= 0;
      out.region = FB.dejureOf(window.QUEST.rumor('e2e_lost_crown').destinationId).kingdom;

      /* A serf cannot travel, yet keeps the home rumor where it belongs. */
      p.tier = 0;
      out.serfAway = heard('artifact_distant_rumors');
      out.serfHome = heard('artifact_rumors').indexOf('excalibur') >= 0;
      p.tier = 1;

      window.QUEST.begin('e2e_tiber_cup');
      out.second = heard('artifact_distant_rumors');
      /* Moving into the region turns the journey into a search from home. */
      const home = p.provinceId;
      p.provinceId = 'roma';
      s.eventQueue = [];
      FB.travelTick(s);
      out.moved = [p.artifactQuest === undefined, s.eventQueue.map(function (item) { return item.id; })];
      p.provinceId = home;
      s.eventQueue = [];

      me.religion = 'sunni';
      out.sunni = heard('artifact_distant_rumors').some(function (id) { return id.indexOf('e2e_') === 0; });
      me.religion = 'catholic';

      out.reach = [0, 10, 20, 30].map(function (legs) { return FB.artifactRumorReach(legs); });
      const chance = FB.chance, contexts = [window.QUEST.rumor('e2e_tiber_cup')], odds = [];
      FB.chance = function (value) { odds.push(value); return odds.length > 1; };
      out.drawn = [FB.artifactRumorDraw(s, contexts), FB.artifactRumorDraw(s, contexts)];
      FB.chance = chance;
      out.odds = odds[0] === FB.artifactRumorReach(FB.travelRoute(home, 'roma').length) && odds[0] < 1;
      out.others = FB.eventContextDraw(s, 'artifact_rumors', contexts) === undefined;
      return out;
    });
    expect(result).toEqual({ pure:true, far:true, home:[true, false], culture:false, otherFaith:false,
      region:'italy', serfAway:[], serfHome:true, second:[], moved:[true, ['artifact_trial']], sunni:false,
      reach:[1, 0.5, 0.25, 0.125],
      drawn:[null, { artifact:'e2e_tiber_cup', destinationId:'roma' }], odds:true, others:true });
  });

test('sites, the quest purpose and the balance keys are checked on import',
  async function ({ page }, testInfo) {
    await prepare(page, testInfo);
    const result = await page.evaluate(function (mod) {
      const before = JSON.stringify(FBDATA);
      function rejected(change) {
        const candidate = JSON.parse(JSON.stringify(mod));
        candidate.name = 'Rejected legend';
        change(candidate);
        return FB.mods.validate(candidate).length > 0;
      }
      function site(value) {
        return rejected(function (m) { m.items.e2e_tiber_cup.artifact.site = value; });
      }
      const purpose = { name:'Seek', icon:'✨', desc:'Seek it.', cost:1, mode:'quest' };
      const rule = { kind:'quest', encounters:'legend_search', arrivalEvent:'artifact_trial' };
      function quest(change) {
        return rejected(function (m) {
          m.travelPurposes = { e2e_seek:JSON.parse(JSON.stringify(purpose)) };
          m.travelRules = { e2e_seek:JSON.parse(JSON.stringify(rule)) };
          if (change) change(m);
        });
      }
      return {
        sites:[site([]), site({}), site({ countyIds:['nowhere'] }), site({ kingdoms:[] }), site({ town:'roma' })],
        goodSite:site({ empires:['francia'] }),
        purposes:[quest(function (m) { m.travelPurposes.e2e_seek.mode = 'sites'; }),
          quest(function (m) { m.travelRules.e2e_seek.kind = 'study'; }),
          quest(function (m) { m.travelDefaults = { quest:'study' }; })],
        goodPurpose:quest(),
        balance:[0, 1.5, 101].map(function (value) {
          return rejected(function (m) { m.balance = { artifactRumorHalfLegs:value }; });
        }).concat(rejected(function (m) { m.balance = { artifactQuestDays:0 }; })),
        core:FB.validateItemPresentation().concat(FB.validateTravelRules()),
        unchanged:before === JSON.stringify(FBDATA)
      };
    }, MOD);
    expect(result).toEqual({ sites:[true, true, true, true, true], goodSite:false,
      purposes:[true, true, true], goodPurpose:false, balance:[true, true, true, true],
      core:[], unchanged:true });
  });

test('late antique households hear the legends that fit their date and place',
  async function ({ page }, testInfo) {
    await startParityGame(page, testInfo, {
      bookmark:'476', code:'PERIOD-476-federate_476-ravenna-m-Marcus-standard-0-gothic.homoian'
    });
    const result = await page.evaluate(function () {
      const s = FB.state, p = s.player, me = s.chars[p.charId], out = {};
      function heard(selector) {
        return FB.eventContextOptions(s, selector).map(function (ctx) { return ctx.artifact; });
      }
      out.open = ['artifact_rumor', 'artifact_rumor_distant', 'artifact_trial', 'artifact_coveted']
        .every(function (id) { return FB.eventPeriodEnabled(s, FB.eventById(id)); });
      /* Every shipped Christian legend is still in the future in 476. */
      out.christian = heard('artifact_distant_rumors').concat(heard('artifact_rumors'));
      me.religion = 'jewish';
      out.seal = heard('artifact_distant_rumors');
      p.provinceId = 'jerusalem';
      out.sealHome = heard('artifact_rumors');
      /* These starts have no Scandinavian empire; the site counties carry the region. */
      me.religion = 'germanic_pagan';
      p.provinceId = 'uppsala';
      p.tier = 0;
      out.north = heard('artifact_rumors');
      const text = FB.eventText(s, me.id, FB.eventById('artifact_trial'), 'text', { artifact:'mjolnir_amulet' });
      out.words = text.indexOf('holy place') >= 0 && text.indexOf('old faith') < 0;
      return out;
    });
    expect(result.open).toBe(true);
    expect(result.christian).toEqual([]);
    expect(result.seal).toEqual(['ring_of_solomon']);
    expect(result.sealHome).toEqual(['ring_of_solomon']);
    expect(result.north).toContain('mjolnir_amulet');
    expect(result.words).toBe(true);
  });
