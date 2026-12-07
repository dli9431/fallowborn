'use strict';
const {test,expect} = require('../support/fixture');
const {beginBookmark} = require('../support/game/bookmark-acceptance');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_institutions.js',
  'data/eras.js','data/systems.js','data/bookmarks.js','data/bookmark_476_wider.js','data/bookmark_711.js',
  'data/bookmark_800.js','data/bookmark_1096.js','data/bookmark_1204.js','data/bookmark_1241.js',
  'js/events.js','js/schema.js','js/systems.js','js/station.js','js/economy.js','js/institutions.js',
  'js/actions.js','js/modifiers.js'
]);
test.describe.configure({mode:'parallel'});

const MASTER = ['guild_office_canvass','guild_office_rival_purse','guild_office_apprentice_limit'];
const ALL = MASTER.concat(['guild_office_chest_short']);

/* Cases read and resolve events on detached copies of the running campaign.
   Realm caches follow the state last read, so each read starts them fresh. */
async function install(page) {
  await page.evaluate(function (ids) {
    FB.game.setPaused(true);
    // A grown commoner of a guild calling who holds the given guild rank.
    window.guildCopy=function (rank,profession) {
      const s=JSON.parse(JSON.stringify(FB.state)),p=s.player,c=s.chars[p.charId];
      p.tier=1;p.provs=[];p.travel=null;p.gold=100;p.prestige=200;
      p.profession=profession||'craftsman';p.professionBack=null;
      if (rank==='none') delete p.flags.guild_member;else p.flags.guild_member=1;
      c.born=s.date.year-30;c.health=8;delete c.unfree;
      FB.SKILLS.forEach(function (skill) {c.skills[skill]=20;});
      c.career={profession:p.profession,rank:'master',experience:12,startedYear:s.date.year-12,
        chosen:true,guildRank:rank,guildStanding:50};
      return s;
    };
    window.guildOpen=function (state) {
      const s=JSON.parse(JSON.stringify(state));
      FB.invalidateRealmCache();
      return ids.filter(function (id) {
        const ev=FB.eventById(id);
        return FB.eventPeriodEnabled(s,ev)&&FB.systemContentEnabled(s,ev)&&
          FB.checkTrigger(s,ev.trigger,{})&&!!FB.eventContextFor(s,ev,{});
      });
    };
    // The direction of each change an option makes, and the office records,
    // which guild events must leave to the election rules.
    window.guildResolve=function (state,id,index) {
      const s=JSON.parse(JSON.stringify(state)),ev=FB.eventById(id);
      FB.invalidateRealmCache();
      const ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      const other=ctx.participants.neighbor;
      function facts() {
        const career=s.chars[s.player.charId].career;
        return {gold:s.player.gold,standing:career.guildStanding,
          regard:FB.standingOf(s,{kind:'character',id:other}),
          support:FB.countyPopularSupport(s,s.player.provinceId)};
      }
      function offices() {
        return JSON.stringify([s.chars[s.player.charId].career.guildRank,s.elections||null]);
      }
      const before=facts(),held=offices();
      if (!FB.resolveEventOption(s,ev,ev.options[index],ctx,{automated:true})) throw new Error(id+' did not resolve');
      const after=facts(),out={};
      Object.keys(after).forEach(function (key) {out[key]=Math.sign(after[key]-before[key]);});
      out.officesKept=offices()===held;
      out.rivalContact=!!(s.player.rivalContacts&&s.player.rivalContacts[other]);
      return out;
    };
  },ALL);
}

function matrix() {
  const closed=guildCopy('guildmaster');
  closed.player.tier=3;
  return {none:guildOpen(guildCopy('none')),member:guildOpen(guildCopy('member')),
    master:guildOpen(guildCopy('master')),trader:guildOpen(guildCopy('master','merchant')),
    officer:guildOpen(guildCopy('officer')),guildmaster:guildOpen(guildCopy('guildmaster')),
    landed:guildOpen(closed)};
}

const MATRIX = {none:[],member:[],master:MASTER,trader:MASTER,officer:ALL,guildmaster:ALL,landed:[]};

for (const bookmark of ['711','800','1096','1204','1241'])
  test(bookmark+' masters and officers meet the guild office events',async function ({page},info) {
    await beginBookmark(page,info,bookmark);
    await install(page);
    expect(await page.evaluate(matrix)).toEqual(MATRIX);
  });

for (const bookmark of ['867','1066'])
  test('a fresh '+bookmark+' household meets no guild office event until it holds guild rank',async function ({page},info) {
    await startHistoricalGame(page,info,{bookmark:bookmark,code:'PERIOD-'+bookmark+'-farmer-london-m-Period'});
    await install(page);
    expect(await page.evaluate(function () {return guildOpen(FB.state);})).toEqual([]);
    expect(await page.evaluate(matrix)).toEqual(MATRIX);
  });

test('late antiquity keeps the guild office events closed',async function ({page},info) {
  await beginBookmark(page,info,'476');
  await install(page);
  expect(await page.evaluate(function () {return guildOpen(guildCopy('guildmaster'));})).toEqual([]);
});

test('guild office choices change standing and regard and leave elections to the guild rules',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'867',code:'PERIOD-867-farmer-london-m-Period'});
  await install(page);
  const result=await page.evaluate(function (ids) {
    const officer=guildCopy('officer'),running=guildCopy('master');
    FB.invalidateRealmCache();
    if (!FB.beginGuildElection(running,running.chars[running.player.charId],'officer'))
      throw new Error('The election did not begin');
    const poor=guildCopy('officer');
    poor.player.gold=0;
    return {
      authored:ids.map(function (id) {
        const ev=FB.eventById(id);
        return {pack:ev.pack,systems:ev.systems,reader:ev.trigger.state!==undefined,
          disabled:FB.systemContentEnabled(officer,ev,{bookmark:{systems:{disable:['guild_elections']}}})};
      }),
      poor:[['guild_office_canvass',0],['guild_office_chest_short',0]].map(function (pair) {
        const ev=FB.eventById(pair[0]);
        return FB.eventOptionStatus(poor,ev,ev.options[pair[1]],FB.eventContextFor(poor,ev,{})).ready;
      }),
      campaigning:guildResolve(running,'guild_office_canvass',0),
      canvass:guildResolve(officer,'guild_office_canvass',2),
      purse:guildResolve(officer,'guild_office_rival_purse',0),
      exposed:guildResolve(officer,'guild_office_rival_purse',2),
      limit:guildResolve(officer,'guild_office_apprentice_limit',0),
      chest:guildResolve(officer,'guild_office_chest_short',1)
    };
  },ALL);
  expect(result.authored).toEqual(ALL.map(function () {
    return {pack:'medieval_life',systems:['guild_elections'],reader:false,disabled:false};
  }));
  expect(result.poor).toEqual([false,false]);
  expect(result.campaigning).toMatchObject({gold:-1,standing:1,regard:1,officesKept:true});
  expect(result.canvass).toMatchObject({gold:1,standing:-1,regard:-1,officesKept:true});
  expect(result.purse).toMatchObject({gold:1,standing:-1,regard:1,officesKept:true,rivalContact:false});
  expect(result.exposed).toMatchObject({gold:0,standing:1,regard:-1,officesKept:true,rivalContact:true});
  expect(result.limit).toMatchObject({standing:1,regard:-1,support:-1,officesKept:true});
  expect(result.chest).toMatchObject({gold:0,standing:1,regard:-1,officesKept:true});
});
