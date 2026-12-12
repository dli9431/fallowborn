'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/map_data.js',
  'data/uprisings.js',
  'data/technology.js',
  'js/rebellions.js',
  'js/stories.js',
  'js/story_polity_foundation.js',
  'js/mods.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { unlockStartTier } = require('../support/game/start');

/* The ordinary seed path, for a start code of either released date. */
async function startSeeded(page, code) {
  await unlockStartTier(page, 3);
  const fullStartButton = page.locator('#btn-choose-beginning');
  if (await fullStartButton.isVisible()) await fullStartButton.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  const seedInput = page.locator('#ng-seed');
  await seedInput.fill(code);
  await expect(seedInput).toHaveValue(code);
  await seedInput.press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await expect(page.getByRole('heading', { name:'Your Story Begins', exact:true })).toBeVisible();
  await expect(page.getByRole('button', { name:'Begin', exact:true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await expect.poll(function () {
    return page.evaluate(function (wanted) {
      return !!(FB.state && FB.state.seed === wanted && FB.state.player && FB.state.chars[FB.state.player.charId]);
    }, code);
  }).toBe(true);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    if (FB.state.player.flags) delete FB.state.player.flags.tutorial;
  });
}

['867', '1066'].forEach(function (bookmark) {
  test(bookmark + ' with no uprising rows the yearly pass and the founding hook change nothing',
    async function ({ page }, testInfo) {
      await openGame(page, testInfo);
      await startSeeded(page, 'UPRISING-' + bookmark + '-farmer-london-f-Ada');
      const run = await page.evaluate(function () {
        const s = FB.state;
        function snapshot() {
          return { state:JSON.stringify(s), rng:FB.getRngState(), uid:FB.getUidCounter() };
        }
        FBDATA.historicalUprisings = {};
        let calls = 0;
        FB.startRevolt = function () { calls++; return null; };
        const year = s.date.year, before = snapshot();
        [0, 1, 50].forEach(function (ahead) {
          s.date.year = year + ahead;
          FB.historicalUprisingsYear(s);
        });
        s.date.year = year;
        const founded = FB.foundUprisingPolity(s, { id:'no_revolt', target:'player' }, []);
        const after = snapshot();
        return { same:before.state === after.state && before.rng === after.rng && before.uid === after.uid,
          calls:calls, founded:founded };
      });
      expect(run).toEqual({ same:true, calls:0, founded:null });
    });
});

test('uprisings fire once, inside their window, with the right kind, place, conditions and leader',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startSeeded(page, 'UPRISING-867-farmer-london-f-Ada');
    const run = await page.evaluate(function () {
      let s = FB.state;
      const start = s.date.year;
      function holderOf(pid) { return s.holder[pid] || s.owner[pid]; }
      function free(pid) {
        const holder = holderOf(pid), realm = holder && s.realms[holder];
        return !!FB.world.byId[pid] && !!realm && realm.alive && holder !== 'player' &&
          FB.liegeChain(s, holder).indexOf('player') < 0 && !!s.realms[s.owner[pid]] &&
          s.realms[s.owner[pid]].alive && !FB.countyInOpenRevolt(s, pid);
      }
      /* A duchy of several AI counties that answer to one realm, and one
         county outside it. */
      const duchy = Object.keys(FBDATA.duchies).sort().filter(function (id) {
        const counties = FB.duchyCounties(id);
        return counties.length > 1 && counties.every(function (pid) {
          return free(pid) && s.owner[pid] === s.owner[counties[0]];
        });
      })[0];
      const duchyCounties = FB.duchyCounties(duchy).slice().sort();
      const county = Object.keys(s.owner).sort().filter(function (pid) {
        return free(pid) && duchyCounties.indexOf(pid) < 0;
      })[0];
      const holder = holderOf(county);
      const ruler = FB.realmRulerCharacterSnapshot(s, holder);
      const faith = ruler ? ruler.religion : s.realms[holder].religion;
      const culture = ruler ? ruler.culture : s.realms[holder].ruler.culture;
      const government = FB.governments.forRealm(s, holder).id;
      const atWar = !!FB.isRealmAtWar(s, holder);
      const otherGovernment = Object.keys(FBDATA.governmentForms).sort().filter(function (id) {
        return id !== government;
      })[0];
      const otherFaith = Object.keys(FBDATA.religions).sort().filter(function (id) {
        return id !== faith && !FB.faithIsA(faith, id, s);
      })[0];
      const person = Object.keys(s.chars).sort().filter(function (id) {
        return !s.chars[id].dead && id !== s.player.charId;
      })[0];

      function row(places, extra) {
        return Object.assign({ name:'Test Rising', news:'{uprising}: {leader} raises {county} against {realm}.',
          kind:'commons_tax', window:{ yearMin:start + 2, yearMax:start + 4 }, places:places, chance:1,
          leader:{ generate:{ culture:'frankish', faith:'catholic' } } }, extra || {});
      }
      const here = { '867':[county] };
      FBDATA.historicalUprisings = {
        test_county:row(here, { kind:'test_kind', leader:{ characterId:person } }),
        test_duchy:row({ '867':['d_' + duchy] }),
        test_met:row(here, { conditions:{ holderFaiths:[faith], holderCultures:[culture],
          governments:[government], atWar:atWar, supportBelow:101 } }),
        test_refused:row(here),
        test_closed:row(here, { window:{ yearMin:start + 2, yearMax:start + 2 } }),
        test_carried:row(here, { storyFoundation:'test_story' }),
        test_elsewhere:row({ '1066':[county] }),
        test_nowhere:row({ '867':['no_such_county', 'd_no_such_duchy'] }),
        test_support:row(here, { conditions:{ supportBelow:-100 } }),
        test_government:row(here, { conditions:{ governments:[otherGovernment] } }),
        test_war:row(here, { conditions:{ atWar:!atWar } }),
        test_faith:row(here, { conditions:{ holderFaiths:[otherFaith] } })
      };
      if (!s.stories) s.stories = {};
      s.stories.test_story = {};

      let calls = [];
      const refuse = { test_refused:true, test_closed:true };
      FB.startRevolt = function (state, kind, counties, options) {
        const leader = state.chars[options.leaderId];
        calls.push({ id:options.uprisingId, kind:kind, counties:counties.slice(), leaderId:options.leaderId,
          culture:leader.culture, religion:leader.religion, sex:leader.sex,
          age:state.date.year - leader.born });
        return refuse[options.uprisingId] ? null : { id:'stub_' + options.uprisingId };
      };
      function pass(year, throughStories) {
        calls = [];
        s.date.year = year;
        if (throughStories) FB.stories.year(s);
        else FB.historicalUprisingsYear(s);
        return calls;
      }

      const out = { expected:{ county:county, duchyCounties:duchyCounties, person:person } };
      out.early = pass(start + 1).length;
      const people = Object.keys(s.chars).length;
      // The registry's yearly hook is what the campaign calendar calls.
      out.first = pass(start + 2, true);
      out.firedFirst = Object.assign({}, s.rebellions.fired);
      out.generatedKept = out.first.filter(function (c) {
        return c.id === 'test_duchy' || c.id === 'test_met';
      }).every(function (c) { return !!s.chars[c.leaderId]; });
      out.refusedLeadersGone = out.first.filter(function (c) {
        return refuse[c.id];
      }).every(function (c) { return !s.chars[c.leaderId]; });
      out.added = Object.keys(s.chars).length - people;
      out.again = pass(start + 2).map(function (c) { return c.id; });
      delete refuse.test_refused;
      delete refuse.test_closed;
      out.later = pass(start + 3).map(function (c) { return c.id; });
      out.last = pass(start + 4).length;

      const entry = s.log.filter(function (e) { return e.msg && e.msg.key === 'news.uprising.test_duchy'; })[0];
      const leader = s.chars[out.first.filter(function (c) { return c.id === 'test_duchy'; })[0].leaderId];
      const text = FB.newsText(entry, s);
      out.news = { text:text, visible:FB.newsVisible(s, entry), leader:leader.name,
        county:FB.world.byId[duchyCounties[0]].name };

      // Fired ids travel with the save; the carried story no longer does.
      delete s.stories.test_story;
      s.date.year = start;
      FB.save.restore(JSON.parse(FB.save.serialize()));
      s = FB.state;
      out.restored = Object.keys(s.rebellions.fired).sort();
      out.afterRestore = pass(start + 3).map(function (c) { return c.id; });
      out.afterWindow = pass(start + 5).length;
      return out;
    });

    const county = [run.expected.county];
    expect(run.early, 'nothing before the window').toBe(0);
    expect(run.first.map(function (c) { return c.id; })).toEqual(
      ['test_closed', 'test_county', 'test_duchy', 'test_met', 'test_refused']);
    const byId = {};
    run.first.forEach(function (c) { byId[c.id] = c; });
    expect(byId.test_county.kind).toBe('test_kind');
    expect(byId.test_county.counties).toEqual(county);
    expect(byId.test_county.leaderId).toBe(run.expected.person);
    expect(byId.test_duchy.kind).toBe('commons_tax');
    expect(byId.test_duchy.counties, 'a title id names its counties').toEqual(run.expected.duchyCounties);
    expect(byId.test_duchy).toMatchObject({ culture:'frankish', religion:'catholic', sex:'m' });
    expect(byId.test_duchy.age).toBeGreaterThanOrEqual(24);
    expect(byId.test_duchy.age).toBeLessThanOrEqual(45);
    expect(byId.test_met.counties).toEqual(county);
    expect(run.firedFirst).toEqual({ test_county:'stub_test_county', test_duchy:'stub_test_duchy',
      test_met:'stub_test_met' });
    expect(run.generatedKept).toBe(true);
    expect(run.refusedLeadersGone).toBe(true);
    expect(run.added, 'only the two generated leaders of started uprisings').toBe(2);
    expect(run.again).toEqual(['test_closed', 'test_refused']);
    expect(run.later, 'a refused row retries inside its window only').toEqual(['test_refused']);
    expect(run.last).toBe(0);
    expect(run.news.text).toContain('Test Rising: ' + run.news.leader + ' raises ' + run.news.county);
    expect(run.news.visible).toBe(true);
    expect(run.restored).toEqual(['test_county', 'test_duchy', 'test_met', 'test_refused']);
    expect(run.afterRestore, 'only the row the carried story had held back').toEqual(['test_carried']);
    expect(run.afterWindow).toBe(0);
  });

const MARCH_ROW = {
  name:'The March Rising',
  news:'{uprising}: {leader} raises {county} against {realm}.',
  kind:'commons_tax',
  window:{ yearMin:868, yearMax:870 },
  places:{ '867':['d_anjou'] },
  chance:1,
  leader:{ generate:{ culture:'frankish', faith:'catholic' } },
  storyFoundation:'march_foundation'
};
const MARCH_MOD = {
  name:'March rising',
  storyInstances:{
    march_foundation:{ id:'march_foundation', type:'polity_foundation',
      name:'The Angevin March', desc:'A march may rise on the Loire.',
      firstYear:900, lastYear:910, durationDays:360,
      collapse:{ provinceId:'tours', formerRealmId:'west_francia', ownerIds:['brittany'] },
      remnantRealmIds:['aquitaine'], revoltRealmIds:['lotharingia'],
      community:{ faithId:'catholic', minimumShare:0.5 },
      realm:{ id:'angevin_march', name:'The Angevin March', color:'#b58a42', capital:'angers',
        rank:3, aggression:0.5, government:'territorial', religion:'catholic',
        ruler:{ name:'Aubry', sex:'m', culture:'frankish', born:830, mar:9, trait:'patient' } },
      news:{ founded:{ key:'news.mod.angevin_march_founded', text:'Aubry founds the Angevin March.' } } }
  },
  historicalUprisings:{ march_rising:MARCH_ROW }
};

test('a JSON mod adds an uprising whose won revolt founds its story polity',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, [JSON.stringify(MARCH_MOD)]);
    const admission = await page.evaluate(function (base) {
      function snapshot() {
        return { data:JSON.stringify(FBDATA), rng:FB.getRngState(), uid:FB.getUidCounter() };
      }
      function check(patch) {
        return FB.mods.validate({ name:'Probe', historicalUprisings:{
          probe_rising:Object.assign({}, base, { storyFoundation:'asturias_foundation_711' }, patch) } }).join(' ');
      }
      const before = snapshot();
      const refused = {
        window:check({ window:{ yearMin:870, yearMax:868 } }),
        kind:check({ kind:'no_such_kind' }),
        holderFaiths:check({ conditions:{ holderFaiths:['no_such_faith'] } }),
        supportBelow:check({ conditions:{ supportBelow:'low' } }),
        places:check({ places:{} }),
        chance:check({ chance:0 }),
        leader:check({ leader:{ characterId:'someone', generate:{ culture:'frankish', faith:'catholic' } } }),
        storyFoundation:check({ storyFoundation:'no_such_story' }),
        surprise:check({ surprise:true })
      };
      const accepted = check({ leader:{ characterId:'some_actor' },
        places:{ some_other_bookmark:['k_somewhere'] } });
      const after = snapshot();
      return { accepted:accepted, refused:refused,
        pure:before.data === after.data && before.rng === after.rng && before.uid === after.uid,
        installed:FBDATA.historicalUprisings.march_rising };
    }, MARCH_ROW);
    expect(admission.accepted).toBe('');
    Object.keys(admission.refused).forEach(function (field) {
      expect(admission.refused[field], field).toContain('probe_rising');
      expect(admission.refused[field], field).toContain(field);
    });
    expect(admission.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
    expect(admission.installed).toEqual(MARCH_ROW);

    await startSeeded(page, 'UPRISING-867-farmer-london-f-Ada');
    const run = await page.evaluate(function () {
      let s = FB.state;
      const counties = FB.duchyCounties('anjou').slice().sort();
      counties.forEach(function (pid) {
        FB.setCountySupport(s, pid, -90 - (FB.countyPopularSupport(s, pid) - FB.countySupportBase(s, pid)));
      });
      // Stands in for the revolt kind contract with today's commons revolt.
      let group = null;
      FB.startRevolt = function (state, kind, list) {
        list.forEach(function (pid) { group = FB.startOpenRevolt(state, pid) || group; });
        return group;
      };
      const start = s.date.year;
      s.date.year = 868;
      FB.historicalUprisingsYear(s);
      s.date.year = start;
      const fired = Object.assign({}, s.rebellions.fired);
      const held = Object.keys(group.counties).sort();
      const target = group.target;

      // A campaign carrying the story keeps the story's own rules.
      if (!s.stories) s.stories = {};
      s.stories.march_foundation = {};
      const carried = FB.foundUprisingPolity(s, group, held);
      delete s.stories.march_foundation;

      // The rebels win every county.
      held.forEach(function (pid) { group.counties[pid].occupied = true; });
      s.armies = s.armies.filter(function (a) { return a.rebellionId || held.indexOf(a.at) < 0; });
      FB.rebellionsAfterArmies(s);
      const realm = s.realms.angevin_march;
      const out = {
        counties:counties, held:held, fired:fired, groupId:group.id, target:target, carried:carried,
        realm:realm && { alive:realm.alive, capital:realm.capital, ruler:realm.ruler.name },
        owners:held.map(function (pid) { return s.owner[pid]; }),
        founded:s.log.filter(function (e) { return e.msg && e.msg.key === 'news.mod.angevin_march_founded'; }).length,
        over:!FB.rebellionById(s, group.id)
      };
      FB.save.restore(JSON.parse(FB.save.serialize()));
      s = FB.state;
      out.restored = { fired:s.rebellions.fired.march_rising === out.groupId,
        owner:s.owner.angers, alive:!!(s.realms.angevin_march && s.realms.angevin_march.alive) };
      return out;
    });
    expect(run.held, 'the duchy named by title id rose').toEqual(run.counties);
    expect(run.held).toContain('angers');
    expect(run.fired).toEqual({ march_rising:run.groupId });
    expect(run.target).not.toBe('angevin_march');
    expect(run.carried).toBeNull();
    expect(run.realm).toEqual({ alive:true, capital:'angers', ruler:'Aubry' });
    expect(run.owners).toEqual(run.held.map(function () { return 'angevin_march'; }));
    expect(run.founded).toBe(1);
    expect(run.over).toBe(true);
    expect(run.restored).toEqual({ fired:true, owner:'angevin_march', alive:true });
  });
