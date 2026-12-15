'use strict';
const {test,expect}=require('../support/fixture');
const {startHistoricalGame}=require('../support/game/historical-start');
const {beginRuler1096}=require('../support/game/rulers-1096');
const {dependsOnRuntime}=require('../support/runtime-dependencies');
const fixture=require('../fixtures/event-packs/public_life.json');

dependsOnRuntime(__filename,['data/events_public_life.js','data/events_household_life.js',
  'data/mobile_confederations.js','data/starts_mobile_leaders.js','data/starts_451.js',
  'data/starts_1241.js','data/starts_western_rulers_1096.js','data/bookmark_451_governments.js',
  'data/bookmark_1096_western_expeditions.js','data/bookmark_1204_terrain.js',
  'data/bookmark_1241_operations.js','data/expeditions_1096.js','js/events.js',
  'js/mobile_confederations.js','js/mobile_command.js','js/story_expedition_preparation.js',
  'js/story_expedition_program.js','js/governments.js','js/starts.js','js/systems.js','js/model.js',
  'js/main.js','js/fortifications.js','data/bookmark_sources.js','js/bookmark_setup.js']);
// The pinned leader names come from the seeded 1204 and 476 worlds, including
// the historical families their bookmarks declare. This line only adds inputs.
dependsOnRuntime(__filename,['data/cultures.js','data/bookmark_1204.js','data/bookmark_476.js']);

test.describe.configure({mode:'parallel'});

const NAMES=['pasture_quarrel','welcome_thin','beasts_missing','trampled_crop','lean_season','neighbor_herd'];
const LATE=NAMES.map(function (name) {return 'late_camp_'+name;});
const LATER=NAMES.map(function (name) {return 'later_camp_'+name;});
function of(prefix,names) {return names.map(function (name) {return prefix+'_camp_'+name;});}
const LEADER=['pasture_quarrel','welcome_thin','trampled_crop'];
const PONTIC='CAMP-476-pontic_leader_476-cherson-m-Ozmis-standard-0-turkic.tengri';
// A following's leader has no fixed name: the seeded stream of the current
// 1204 world names him, so this canonical code changes with that world. It
// last moved when the 476 and 1204 bookmarks began declaring historical
// families (Savac to Ozmis, Konchak to Chorpan).
const QIPCHAQ='CAMP-1204-qipchaq_leader_1204-lower_syr_darya-m-Chorpan-standard-0-turkic.tengri';
// A start code without its name part. Only the first part seeds the stream,
// and a leader without a fixed name takes the name his following gives him.
function unnamed(code) {const parts=code.split('-');parts[5]='';return parts.join('-');}

// Events whose period, systems, trigger and participants pass now.
function eligible(ids) {
  const s=FB.state;
  return ids.filter(function (id) {
    const ev=FB.eventById(id);
    return FB.eventPeriodEnabled(s,ev) && FB.systemContentEnabled(s,ev) &&
      FB.checkTrigger(s,ev.trigger,{}) && !!FB.eventContextFor(s,ev,{});
  });
}

// The semantic rows of one bookmark, judged on cloned state.
function judge(rows) {
  const original=JSON.stringify(FB.state);
  const out=[];
  rows.forEach(function (row) {
    const ev=FB.eventById(row.eventId);
    row.cases.forEach(function (example,index) {
      const state=JSON.parse(original);
      (example.patches || []).forEach(function (patch) {
        let target=state;
        patch.path.slice(0,-1).forEach(function (key) {target=target[key];});
        target[patch.path[patch.path.length-1]]=JSON.parse(JSON.stringify(patch.value));
      });
      const actual=FB.eventPeriodEnabled(state,ev) && FB.checkTrigger(state,ev.trigger,{});
      if (actual!==example.expected) out.push(row.eventId+' case '+index);
    });
  });
  return {wrong:out,pure:original===JSON.stringify(FB.state)};
}

for (const row of [
  {bookmark:'476',code:PONTIC,own:LATE,other:LATER},
  {bookmark:'1204',code:QIPCHAQ,own:LATER,other:LATE}
]) test(row.bookmark+' camp rows pass and fail by role and camp stores',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:row.bookmark,code:row.code});
  const rows=fixture.rows.filter(function (r) {
    return r.bookmark===row.bookmark && row.own.indexOf(r.eventId)>=0;
  });
  expect(rows.map(function (r) {return r.eventId;}).sort()).toEqual(row.own.slice().sort());
  // The rows name the same start that was just begun; the begun code itself,
  // name included, is the canonical one (startHistoricalGame checks the seed).
  expect(rows.map(function (r) {return unnamed(r.code);})).toEqual(rows.map(function () {return unnamed(row.code);}));
  expect(await page.evaluate(judge,rows)).toEqual({wrong:[],pure:true});
  expect(await page.evaluate(function (ids) {
    return ids.filter(function (id) {return FB.eventPeriodEnabled(FB.state,FB.eventById(id));});
  },row.other)).toEqual([]);
});

test('each camp decision is declared once for late antiquity and once for later starts',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'476',code:PONTIC});
  const result=await page.evaluate(function (names) {
    return names.map(function (name) {
      const late=FB.eventById('late_camp_'+name),later=FB.eventById('later_camp_'+name);
      function body(ev) {return JSON.stringify([ev.title,ev.text,ev.trigger,ev.options]);}
      const faults=[late,later].reduce(function (out,ev) {
        const period=FB.validateEventPeriod(ev,FBDATA.eventPacks);
        FB.validateEventParticipants(ev);
        return out.concat(period ? [period] : [],FB.validateEventStateConditions(ev),
          FB.validateEventChances(FBDATA.eventChances,[ev]));
      },[]);
      return {packs:[late.pack,later.pack],same:body(late)===body(later),
        choices:late.options.length>=2,faults:faults};
    });
  },NAMES);
  expect(result).toEqual(NAMES.map(function () {
    return {packs:['late_life','later_life'],same:true,choices:true,faults:[]};
  }));
});

for (const row of [
  {name:'the 451 coalition leader',journey:{bookmark:'451',
    code:'CAMP-451-attila_451-sirmium-m-Attila-standard-0-hunnic_451.hunnic_court_practices_451'},
    open:of('late',LEADER)},
  // An invading command has no welcome to lose; its own grazing still divides it.
  {name:'the 1241 expedition commander',journey:{bookmark:'1241',
    code:'CAMP-1241-batu_1241-volodymyr-m-Batu-standard-0-mongol_1241.tengri'},
    open:of('later',['pasture_quarrel'])}
]) test(row.name+' is offered the camp decisions that fit',async function ({page},info) {
  await startHistoricalGame(page,info,row.journey);
  await page.evaluate(function () {FB.game.setPaused(true);});
  // The leader's date opens with its landmarks; Old St Peter's stands at both.
  expect(await page.evaluate(function () {
    const s=FB.state,m=s.openingLandmarkState;
    return {marker:!!m && m.version===1 && m.bookmarkId===s.start.id && m.revision===s.start.revision,
      peters:FB.buildingWorldCount(s,'old_st_peters')};
  })).toEqual({marker:true,peters:1});
  expect(await page.evaluate(eligible,LATE.concat(LATER))).toEqual(row.open);
});

// A 1096 lord leads no camp until the following is prepared and formed.
test('a 1096 lord is offered the camp decisions once the following is formed',async function ({page},info) {
  await beginRuler1096(page,info,'godfrey_1096');
  expect(await page.evaluate(eligible,LATE.concat(LATER))).toEqual([]);
  expect(await page.evaluate(function () {
    const s=FB.state,P=FB.expeditionStoryPrograms,program='godfrey_program_1096';
    return ['authorize','contribute','form'].map(function (action,index) {
      if (index) window.stageRulerDate(s,FB.dateAtTurn(s,s.turn+1));
      return P.commit(s,P.review(s,program,action,s.stories[program].actorId));
    });
  })).toEqual([true,true,true]);
  expect(await page.evaluate(eligible,LATE.concat(LATER))).toEqual(of('later',LEADER));
});

test('one choice in each camp decision spends and gains what it says',async function ({page},info) {
  await startHistoricalGame(page,info,{bookmark:'476',code:PONTIC});
  const result=await page.evaluate(function () {
    const s=FB.state,rid='pontic_following_476',row=s.authority.governments[rid].mobile;
    const leaderId=s.player.charId;
    FB.game.setPaused(true);
    function resolve(name,index) {
      const id='late_camp_'+name,ev=FB.eventById(id),me=s.chars[s.player.charId];
      if (!FB.checkTrigger(s,ev.trigger,{})) throw new Error(id+' is not eligible');
      s.player.gold=100;s.player.prestige=50;me.health=8;
      const ctx=FB.eventContextFor(s,ev,{});
      const other=ctx.participants && ctx.participants.neighbor;
      function regard() {return other ? FB.standingOf(s,{kind:'character',id:other}) : 0;}
      const before={gold:s.player.gold,prestige:s.player.prestige,health:me.health,regard:regard()};
      if (!FB.resolveEventOption(s,ev,ev.options[index],ctx,{automated:true}))
        throw new Error(id+' did not resolve');
      return {gold:Math.sign(s.player.gold-before.gold),
        prestige:Math.sign(s.player.prestige-before.prestige),
        health:Math.sign(me.health-before.health),regard:Math.sign(regard()-before.regard)};
    }
    const poor=JSON.parse(JSON.stringify(s));
    poor.player.gold=0;
    const welcome=FB.eventById('late_camp_welcome_thin');
    const gifts=FB.eventOptionStatus(poor,welcome,welcome.options[0],
      FB.eventContextFor(poor,welcome,{})).ready;
    const out={gifts:gifts,
      pasture_quarrel:resolve('pasture_quarrel',2),
      welcome_thin:resolve('welcome_thin',0)};
    // The same camp seen by a principal who no longer leads it.
    row.leaderId='another_principal';
    out.beasts_missing=resolve('beasts_missing',1);
    out.trampled_crop=resolve('trampled_crop',1);
    row.leaderId=leaderId;
    // A household beside the camp, with the common store empty.
    s.chars.camp_household={id:'camp_household',name:'Camp resident',born:450,sex:'f',
      culture:'turkic',religion:'tengri',traits:[],skills:{dip:5,mar:5,ste:5,int:5,lea:5},childrenIds:[]};
    s.player.charId='camp_household';
    row.food=0;
    out.lean_season=resolve('lean_season',0);
    out.neighbor_herd=resolve('neighbor_herd',0);
    out.foodKept=row.food===0;
    return out;
  });
  expect(result).toEqual({gifts:false,
    pasture_quarrel:{gold:-1,prestige:1,health:0,regard:1},
    welcome_thin:{gold:-1,prestige:0,health:0,regard:1},
    beasts_missing:{gold:-1,prestige:0,health:0,regard:0},
    trampled_crop:{gold:0,prestige:0,health:-1,regard:1},
    lean_season:{gold:-1,prestige:0,health:0,regard:1},
    neighbor_herd:{gold:-1,prestige:1,health:0,regard:1},
    foodKept:true});
});
