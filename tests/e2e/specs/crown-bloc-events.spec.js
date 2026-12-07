'use strict';
const {test,expect} = require('../support/fixture');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_blocs.js',
  'data/political_institutions.js','data/eras.js','data/systems.js','data/bookmarks.js',
  'data/bookmark_476_wider.js','data/bookmark_711.js','data/bookmark_800.js','data/bookmark_1096.js',
  'data/bookmark_1204.js','data/bookmark_1241.js','data/starts.js','data/starts_york_wessex_867.js',
  'data/starts_claimants_1066.js','data/starts_rulers_711.js','data/starts_rulers_800.js',
  'data/starts_western_rulers_1096.js','data/starts_laskaris_1204.js','data/starts_1241.js',
  'js/events.js','js/politics.js','js/schema.js','js/systems.js','js/station.js','js/actions.js',
  'js/world.js','js/mods.js'
]);
test.describe.configure({mode:'parallel'});

const ALIGNED = ['crown_bloc_grant_witness','crown_bloc_ruler_visit'];
const OPPOSED = ['crown_bloc_sworn_league','crown_bloc_passed_over'];
const SUPPORTED = ['crown_bloc_loyal_due'];
const CHALLENGED = ['crown_bloc_ruler_challenged'];
const ALL = ALIGNED.concat(OPPOSED,SUPPORTED,CHALLENGED);

/* Cases read and resolve events on detached copies of the running campaign.
   Realm caches follow the state last read, so each read starts them fresh. */
async function install(page) {
  await page.evaluate(function (ids) {
    FB.game.setPaused(true);
    function houses(s,test) {
      return Object.keys(s.realms).sort().filter(function (rid) {
        const r=s.realms[rid];
        return rid!=='player'&&r.alive&&r.ruler&&FB.realmTerritory(s,rid).length>0&&test(r,rid);
      });
    }
    function ready(s) {
      const c=s.chars[s.player.charId];
      s.player.gold=100;s.player.prestige=1000;c.born=s.date.year-30;c.health=8;
      FB.SKILLS.forEach(function (skill) {c.skills[skill]=20;});
    }
    // A ruling player with at least one direct vassal house at court.
    window.blocRuler=function () {
      const s=JSON.parse(JSON.stringify(FB.state));
      FB.invalidateRealmCache();
      ready(s);
      // Some ruler openings begin sworn to a higher ruler; this court is their own.
      s.player.liege=s.realms.player.liege=null;
      FB.invalidateRealmCache();
      let house=houses(s,function (r) {return r.liege==='player';})[0];
      if (!house) {
        house=houses(s,function (r) {return !r.liege;})[0];
        s.realms[house].liege='player';
        FB.invalidateRealmCache();
      }
      FB.repairPolitics(s);
      return {state:s,house:house};
    };
    // The same household sworn to a ruler of a kindred faith whose court keeps
    // a crown bloc.
    window.blocLord=function () {
      const s=blocRuler().state;
      const patron=houses(s,function (r,rid) {
        return !r.liege&&FB.systemEnabled(s,'crown_bloc',{realm:rid})&&
          FB.standingFaithBaseline(s,{kind:'realm',id:rid})>0;
      })[0];
      s.player.liege=s.realms.player.liege=patron;
      FB.invalidateRealmCache();
      FB.repairPolitics(s);
      return {state:s,house:'player'};
    };
    // Sets standing to the given distance from what faith alone gives.
    window.blocStand=function (s,rid,value) {
      const ref={kind:'realm',id:rid};
      FB.adjustStanding(s,ref,value+FB.standingFaithBaseline(s,ref)-FB.standingOf(s,ref));
    };
    // A copy in which one house holds the given bloc and standing.
    window.blocPut=function (court,side,value) {
      const s=JSON.parse(JSON.stringify(court.state)),house=court.house;
      FB.invalidateRealmCache();
      blocStand(s,house==='player'?s.player.liege:house,value);
      s.politics.allegiances[house]={blocId:side==='crown'?'crown':'independent:'+house,
        reviewedYear:s.date.year};
      return s;
    };
    window.blocOpen=function (state) {
      const s=JSON.parse(JSON.stringify(state));
      FB.invalidateRealmCache();
      return ids.filter(function (id) {
        const ev=FB.eventById(id);
        return FB.eventPeriodEnabled(s,ev)&&FB.systemContentEnabled(s,ev)&&
          FB.checkTrigger(s,ev.trigger,{})&&!!FB.eventContextFor(s,ev,{});
      });
    };
    window.blocMatrix=function () {
      const lord=blocLord(),ruler=blocRuler();
      function row(court) {
        return {untouched:blocOpen(court.state),
          friend:blocOpen(blocPut(court,'crown',20)),warm:blocOpen(blocPut(court,'crown',19)),
          enemy:blocOpen(blocPut(court,'other',-20)),cool:blocOpen(blocPut(court,'other',-19)),
          resentfulMember:blocOpen(blocPut(court,'crown',-40)),
          favoredOutsider:blocOpen(blocPut(court,'other',40))};
      }
      return {lord:row(lord),ruler:row(ruler)};
    };
  },ALL);
}

function row(friend,enemy) {
  return {untouched:[],friend:friend,warm:[],enemy:enemy,cool:[],resentfulMember:[],favoredOutsider:[]};
}

for (const start of [
  {bookmark:'867',scenario:'aethelred_wessex_867'},
  {bookmark:'1066',scenario:'harold_1066'},
  {bookmark:'711',scenario:'roderic_711'},
  {bookmark:'800',scenario:'charlemagne_800'},
  {bookmark:'1096',scenario:'raymond_1096'},
  {bookmark:'1204',scenario:'baldwin_1204'},
  {bookmark:'1241',scenario:'bela_1241'}
]) test(start.bookmark+' lords and rulers meet crown bloc events only from an earned position',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:start.bookmark,scenario:start.scenario,declaredOpening:true});
  await install(page);
  // The new ruler's own court holds no position.
  expect(await page.evaluate(function () {return blocOpen(FB.state);})).toEqual([]);
  expect(await page.evaluate(function () {return blocMatrix();}))
    .toEqual({lord:row(ALIGNED,OPPOSED),ruler:row(SUPPORTED,CHALLENGED)});
});

for (const bookmark of ['867','1066'])
  test('a new '+bookmark+' baron holds no crown bloc position',async function ({page},info) {
    await startHistoricalGame(page,info,{bookmark:bookmark,code:'PERIOD-'+bookmark+'-baron-london-m-Period'});
    await install(page);
    const result=await page.evaluate(function () {
      FB.repairPolitics(FB.state);
      const liege={kind:'realm',id:FB.state.player.liege};
      const opening={sworn:!!FB.state.player.liege,court:FB.state.politics.polityId===liege.id,
        open:blocOpen(FB.state)};
      // Faith's share of the liege's goodwill earns no position; favor won
      // beyond it does.
      const s=JSON.parse(JSON.stringify(FB.state));
      FB.invalidateRealmCache();
      s.politics.allegiances.player={blocId:'crown',reviewedYear:s.date.year};
      blocStand(s,liege.id,20);
      opening.earned=blocOpen(s);
      return opening;
    });
    expect(result).toEqual({sworn:true,court:true,open:[],earned:ALIGNED});
  });

test('late antiquity keeps the crown bloc events closed',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'476',scenario:'odoacer_476',declaredOpening:true});
  await install(page);
  const result=await page.evaluate(function () {
    const ruler=blocRuler(),s=blocPut(ruler,'crown',40);
    return {position:FB.crownBlocPosition(s,'supported'),open:blocOpen(s)};
  });
  expect(result).toEqual({position:false,open:[]});
});

test('crown bloc positions follow the yearly allegiance review',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1066',scenario:'harold_1066',declaredOpening:true});
  await install(page);
  const result=await page.evaluate(function () {
    const lord=blocLord(),s=blocPut(lord,'other',40);
    function read() {
      return {crown:s.politics.allegiances.player.blocId==='crown',
        aligned:FB.crownBlocPosition(s,'aligned'),opposed:FB.crownBlocPosition(s,'opposed'),
        supported:FB.crownBlocPosition(s,'supported'),challenged:FB.crownBlocPosition(s,'challenged')};
    }
    const before=read();
    FB.politicsYearly(s);
    const favored=read();
    blocStand(s,s.player.liege,-40);
    FB.politicsYearly(s);
    return {before:before,favored:favored,disgraced:read()};
  });
  const none={supported:false,challenged:false};
  expect(result.before).toEqual(Object.assign({crown:false,aligned:false,opposed:false},none));
  expect(result.favored).toEqual(Object.assign({crown:true,aligned:true,opposed:false},none));
  expect(result.disgraced).toEqual(Object.assign({crown:false,aligned:false,opposed:true},none));
});

test('crown bloc choices change standing and leave allegiance to the bloc rules',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1066',scenario:'harold_1066',declaredOpening:true});
  await install(page);
  const result=await page.evaluate(function (ids) {
    const lord=blocLord(),ruler=blocRuler();
    const friend=blocPut(lord,'crown',40),enemy=blocPut(lord,'other',-40);
    const backed=blocPut(ruler,'crown',40),defied=blocPut(ruler,'other',-40);
    function resolve(state,id,index) {
      const s=JSON.parse(JSON.stringify(state)),ev=FB.eventById(id);
      FB.invalidateRealmCache();
      const ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      const vassals=FB.playerVassals(s);
      function facts() {
        return {gold:s.player.gold,prestige:s.player.prestige,health:s.chars[s.player.charId].health,
          support:FB.countyPopularSupport(s,s.player.provinceId),
          liege:s.player.liege?FB.standingOf(s,{kind:'realm',id:s.player.liege}):0,
          vassals:vassals.reduce(function (sum,rid) {
            return sum+FB.standingOf(s,{kind:'realm',id:rid});
          },0)};
      }
      const before=facts(),held=JSON.stringify(s.politics.allegiances);
      if (!FB.resolveEventOption(s,ev,ev.options[index],ctx,{automated:true})) throw new Error(id+' did not resolve');
      const after=facts(),out={};
      Object.keys(after).forEach(function (key) {out[key]=Math.sign(after[key]-before[key]);});
      out.allegianceKept=JSON.stringify(s.politics.allegiances)===held;
      return out;
    }
    const poor=JSON.parse(JSON.stringify(friend));
    poor.player.gold=0;
    const visit=FB.eventById('crown_bloc_ruler_visit');
    return {
      authored:ids.map(function (id) {
        const ev=FB.eventById(id);
        return {pack:ev.pack,systems:ev.systems,reader:ev.trigger.state!==undefined,
          disabled:FB.systemContentEnabled(friend,ev,{bookmark:{systems:{disable:['crown_bloc']}}})};
      }),
      poor:FB.eventOptionStatus(poor,visit,visit.options[0],FB.eventContextFor(poor,visit,{})).ready,
      witness:resolve(friend,'crown_bloc_grant_witness',0),
      visit:resolve(friend,'crown_bloc_ruler_visit',1),
      league:resolve(enemy,'crown_bloc_sworn_league',1),
      passed:resolve(enemy,'crown_bloc_passed_over',1),
      due:resolve(backed,'crown_bloc_loyal_due',0),
      challenged:resolve(defied,'crown_bloc_ruler_challenged',2)
    };
  },ALL);
  expect(result.authored).toEqual(ALL.map(function () {
    return {pack:'medieval_life',systems:['crown_bloc'],reader:false,disabled:false};
  }));
  expect(result.poor).toBe(false);
  expect(result.witness).toMatchObject({health:-1,prestige:1,liege:1,allegianceKept:true});
  expect(result.visit).toMatchObject({gold:0,prestige:1,liege:1,support:-1,allegianceKept:true});
  expect(result.league).toMatchObject({prestige:-1,liege:1,allegianceKept:true});
  expect(result.passed).toMatchObject({gold:-1,liege:1,allegianceKept:true});
  expect(result.due).toMatchObject({gold:-1,prestige:1,vassals:1,allegianceKept:true});
  expect(result.challenged).toMatchObject({prestige:1,support:-1,vassals:-1,allegianceKept:true});
});

const MOD = JSON.stringify({events:[{id:'e2e_crown_bloc_petition',title:'A test petition',
  text:'A test clerk asks a question.',trigger:{crownBloc:'opposed'},
  options:[{label:'Answer',require:{crownBloc:'opposed'},effects:{prestige:1}},
    {label:'Wait',effects:{}}]}]});

test('an imported event reads the same crown bloc condition',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'1066',scenario:'harold_1066',declaredOpening:true});
  await install(page);
  const result=await page.evaluate(function (source) {
    const lord=blocLord(),mod=JSON.parse(source),bad=JSON.parse(source);
    bad.events[0].trigger.crownBloc='sideways';
    const faults=FB.mods.validate(mod),refused=FB.mods.validate(bad).join(' ');
    FB.mods.apply(mod);
    const ev=FB.eventById('e2e_crown_bloc_petition');
    function reads(side,value) {
      const s=blocPut(lord,side,value);
      FB.invalidateRealmCache();
      return [FB.checkTrigger(s,ev.trigger,{}),FB.checkTrigger(s,ev.options[0].require,{})];
    }
    return {faults:faults,
      refused:refused.indexOf('events.e2e_crown_bloc_petition.trigger.crownBloc must be aligned, opposed, supported or challenged.')>=0,
      enemy:reads('other',-40),friend:reads('crown',40)};
  },MOD);
  expect(result).toEqual({faults:[],refused:true,enemy:[true,true],friend:[false,false]});
});
