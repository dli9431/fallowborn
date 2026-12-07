'use strict';
const {test,expect} = require('../support/fixture');
const {beginBookmark} = require('../support/game/bookmark-acceptance');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const fixture = require('../fixtures/event-packs/public_life.json');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_institutions.js',
  'data/assembly_polities.js','data/civic_profiles.js','data/eras.js','data/systems.js',
  'data/bookmark_451_scaffold_d.js','data/bookmark_476_wider.js','data/bookmark_493_world.js',
  'data/bookmark_568_scaffold_c.js','data/bookmark_634_scaffold_c.js','data/bookmark_1204.js',
  'data/bookmark_1204_terrain.js','data/bookmark_1241_scaffold_a.js',
  'js/events.js','js/schema.js','js/station.js','js/systems.js','js/governments.js',
  'js/government_support.js','js/government_collective.js','js/government_assembly.js',
  'js/government_civic.js','js/government_council.js','js/government_administration.js',
  'js/civic_transactions.js'
]);
test.describe.configure({mode:'parallel'});

const assembly = ['open_hearing','night_watch','speaker','common_share','outside_gift'];
const city = ['late_city_tax_short','late_city_wall_gap','late_city_soldiers_lodged'];
const town = ['later_town_yearly_sum','later_town_watch_roll','later_town_speaker'];
const civic = ['later_civic_open_hearing','later_civic_open_office'];
const late = assembly.map(function (name) {return 'late_assembly_' + name;});
const later = assembly.map(function (name) {return 'later_assembly_' + name;});
const all = late.concat(later,city,town,civic);

/* Every case works on a detached copy whose household lives in a county that
   the bookmark itself gives to a court of the wanted kind. */
async function begin(page,info,bookmark) {
  await beginBookmark(page,info,bookmark);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    const C=FB.governments.support;
    window.lifeRealm=function (test) {
      const s=FB.state;
      return Object.keys(s.realms).sort().filter(function (rid) {
        return s.realms[rid].alive&&test(rid,FB.governments.forRealm(s,rid))&&!!lifeCounty(rid);
      })[0] || null;
    };
    window.lifeCounty=function (rid) {
      const s=FB.state;
      return Object.keys(s.holder).sort().filter(function (id) {
        return s.owner[id]===rid&&FB.settlementCountyHolder(s,id)===rid;
      })[0] || null;
    };
    window.lifeForm=function (id) {return lifeRealm(function (rid,form) {return !!form&&form.id===id;});};
    window.lifeCommunity=function () {
      return lifeRealm(function (rid) {return !!C.row(FB.state,rid)&&C.isDelegated(FB.state,rid);});
    };
    window.lifeCopy=function (rid,change) {
      const s=JSON.parse(JSON.stringify(FB.state)),p=s.player,c=s.chars[p.charId],county=lifeCounty(rid);
      p.tier=1;p.liege=null;p.travel=null;p.provinceId=county;p.gold=100;p.prestige=100;
      // The moved household meets people of its new county, not its old one.
      delete p.localCouncil;delete p.flags.councilman;delete s.roles.notable;
      c.homeProvinceId=county;c.sex='m';c.born=s.date.year-30;c.health=8;delete c.unfree;
      FB.SKILLS.forEach(function (skill) {c.skills[skill]=10;});
      c.career=Object.assign({},c.career,{experience:10});
      if (change) change(s,rid);
      return s;
    };
    window.lifeSeat=function (s) {s.player.flags.councilman=1;};
    window.lifeSelection=function (s,rid) {
      if (!C.openVacancy(s,rid,'resign')&&C.row(s,rid).selection.status!=='open') throw new Error('No open selection');
    };
    window.lifeMandate=function (s,rid) {
      C.row(s,rid).mandate={id:rid+':mandate:1',delegateId:s.player.charId,
        generation:FB.realmRulerGeneration(s,rid),startTurn:s.turn,endTurn:null,status:'active'};
    };
    window.lifeEligible=function (state,id) {
      const s=JSON.parse(JSON.stringify(state)),ev=FB.eventById(id);
      return FB.eventPeriodEnabled(s,ev)&&FB.systemContentEnabled(s,ev)&&
        FB.checkTrigger(s,ev.trigger,{})&&!!FB.eventContextFor(s,ev,{});
    };
    window.lifeResolve=function (s,id,index) {
      const ev=FB.eventById(id),option=ev.options[index],ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      function facts() {
        return {gold:s.player.gold,prestige:s.player.prestige,health:s.chars[s.player.charId].health,
          support:FB.countyPopularSupport(s,s.player.provinceId)};
      }
      const before=facts();
      let meta={automated:true};
      if (option.review) {
        const quote=FB.eventReviews.quote(s,option,ctx);
        if (!quote||!quote.quote.allowed) throw new Error(id+' review unavailable: '+(quote&&quote.quote.reason));
        meta={reviewed:quote};
      }
      if (!FB.resolveEventOption(s,ev,option,ctx,meta)) throw new Error(id+' did not resolve');
      return {before:before,after:facts()};
    };
  });
}

for (const start of [{bookmark:'493',prefix:'late_'},{bookmark:'1204',prefix:'later_'}])
  test('the shared public life rows for '+start.bookmark+' communities and councils hold',async function ({page},info) {
    const rows=fixture.rows.filter(function (row) {return row.bookmark===start.bookmark&&all.indexOf(row.eventId)>=0;});
    expect(rows.map(function (row) {return row.eventId;}).sort()).toEqual(all.filter(function (id) {
      // The wall event asks for government slots and has no reader row.
      return id.indexOf(start.prefix)===0&&id!=='late_city_wall_gap';
    }).sort());
    await startHistoricalGame(page,info,{bookmark:start.bookmark,code:rows[0].code});
    const result=await page.evaluate(function (rows) {
      const original=JSON.stringify(FB.state);
      return rows.map(function (row) {
        const ev=FB.eventById(row.eventId);
        return {id:row.eventId,actual:row.cases.map(function (example) {
          const state=JSON.parse(original);
          example.patches.forEach(function (change) {
            let target=state;
            change.path.slice(0,-1).forEach(function (key) {target=target[key];});
            target[change.path[change.path.length-1]]=JSON.parse(JSON.stringify(change.value));
          });
          return FB.eventPeriodEnabled(state,ev)&&FB.checkTrigger(state,ev.trigger,{});
        })};
      });
    },rows);
    expect(result).toEqual(rows.map(function (row) {
      return {id:row.eventId,actual:row.cases.map(function (example) {return example.expected;})};
    }));
  });

for (const start of [
  {bookmark:'451',prefix:'late_',tax:true},{bookmark:'476',prefix:'late_',tax:true},
  {bookmark:'493',prefix:'late_',tax:true},{bookmark:'568',prefix:'late_',tax:false},
  {bookmark:'634',prefix:'late_',tax:false},{bookmark:'1204',prefix:'later_'}
]) test(start.bookmark+' assembly communities receive the assembly decisions and other courts do not',async function ({page},info) {
  await begin(page,info,start.bookmark);
  const result=await page.evaluate(function (input) {
    const C=FB.governments.support,rid=lifeCommunity();
    if (!rid) throw new Error('No assembly community in this start');
    const other=lifeForm(input.prefix==='late_'?'regnum':'territorial');
    const id=function (name) {return input.prefix+'assembly_'+name;};
    const home=lifeCopy(rid),away=lifeCopy(other),choosing=lifeCopy(rid,lifeSelection),speaking=lifeCopy(rid,lifeMandate);
    const bound=lifeCopy(rid,function (s) {s.player.tier=0;});
    const cases={open_hearing:[home,away],night_watch:[home,bound],speaker:[choosing,home],
      common_share:[home,away],outside_gift:[speaking,home]};
    const eligible={};
    input.names.forEach(function (name) {
      eligible[name]=cases[name].map(function (s) {return lifeEligible(s,id(name));});
    });
    const twins=input.names.filter(function (name) {
      const pair=['late_','later_'].map(function (prefix) {return FB.eventById(prefix+'assembly_'+name);});
      return lifeEligible(cases[name][0],pair[input.prefix==='late_'?1:0].id)||pair[0].text!==pair[1].text||
        pair[0].options===pair[1].options;
    });
    const nominee=lifeCopy(rid,lifeSelection);
    const out={eligible:eligible,twins:twins,
      hearing:lifeResolve(lifeCopy(rid),id('open_hearing'),0),
      watch:lifeResolve(lifeCopy(rid),id('night_watch'),1),
      nomination:lifeResolve(nominee,id('speaker'),1),
      nominated:C.row(nominee,rid).selection.nominations.indexOf(nominee.player.charId)>=0,
      share:lifeResolve(lifeCopy(rid),id('common_share'),0),
      gift:lifeResolve(lifeCopy(rid,lifeMandate),id('outside_gift'),0)};
    if (input.prefix==='late_') {
      const roman=lifeForm('roman_civic'),seat=lifeCopy(other,lifeSeat);
      out.city={tax:roman?lifeEligible(lifeCopy(roman,lifeSeat),'late_city_tax_short'):false,
        taxElsewhere:lifeEligible(seat,'late_city_tax_short'),
        wall:lifeEligible(seat,'late_city_wall_gap'),wallUnseated:lifeEligible(away,'late_city_wall_gap'),
        wallAssembly:lifeEligible(lifeCopy(rid,lifeSeat),'late_city_wall_gap'),
        lodged:lifeEligible(seat,'late_city_soldiers_lodged'),
        lodgedAssembly:lifeEligible(lifeCopy(rid,lifeSeat),'late_city_soldiers_lodged'),
        guard:lifeResolve(lifeCopy(other,lifeSeat),'late_city_wall_gap',1),
        camp:lifeResolve(lifeCopy(other,lifeSeat),'late_city_soldiers_lodged',1),
        paid:input.tax?lifeResolve(lifeCopy(roman,lifeSeat),'late_city_tax_short',0):null};
    }
    return out;
  },{prefix:start.prefix,tax:start.tax,names:assembly});
  for (const name of assembly) expect([name].concat(result.eligible[name])).toEqual([name,true,false]);
  expect(result.twins).toEqual([]);
  expect(result.hearing.after.support).toBeLessThan(result.hearing.before.support);
  expect(result.watch.after.gold).toBeLessThan(result.watch.before.gold);
  expect(result.nominated).toBe(true);
  expect(result.share.after.gold).toBeLessThan(result.share.before.gold);
  expect(result.gift.after.prestige).toBeGreaterThan(result.gift.before.prestige);
  expect(result.gift.after.gold).toBe(result.gift.before.gold);
  if (start.prefix!=='late_') return;
  const seen=result.city;
  expect([seen.tax,seen.taxElsewhere]).toEqual([start.tax,false]);
  expect([seen.wall,seen.wallUnseated,seen.wallAssembly]).toEqual([true,false,false]);
  expect([seen.lodged,seen.lodgedAssembly]).toEqual([true,false]);
  expect(seen.guard.after.health).toBeLessThan(seen.guard.before.health);
  expect(seen.camp.after.gold).toBeLessThan(seen.camp.before.gold);
  if (start.tax) expect(seen.paid.after.gold).toBeLessThan(seen.paid.before.gold);
});

for (const bookmark of ['1204','1241'])
  test(bookmark+' town councils bargain with their lord and a civic republic keeps its own decisions',async function ({page},info) {
    await begin(page,info,bookmark);
    const result=await page.evaluate(function (input) {
      const lord=lifeForm('territorial'),republic=lifeForm('city_republic'),V=FB.civicGovernment;
      const seat=lifeCopy(lord,lifeSeat),plain=lifeCopy(lord);
      function open(s) {return input.all.filter(function (id) {return lifeEligible(s,id);});}
      function started(id,era) {
        const s=JSON.parse(JSON.stringify(seat));s.start={id:id,era:era};return open(s);
      }
      const out={republic:!!republic,seat:open(seat),plain:open(plain),
        early:started('867','early_medieval'),norman:started('1066','high_medieval'),
        declared:FBDATA.events.filter(function (ev) {
          return input.all.indexOf(ev.id)>=0&&ev.pack===(ev.id.indexOf('late_')===0?'late_life':'later_life');
        }).length,
        sum:lifeResolve(lifeCopy(lord,lifeSeat),'later_town_yearly_sum',0),
        watch:lifeResolve(lifeCopy(lord,lifeSeat),'later_town_watch_roll',1),
        word:lifeResolve(lifeCopy(lord,lifeSeat),'later_town_speaker',0)};
      if (republic) {
        const vacancy=function (s,rid) {
          const office=V.row(s,rid).offices[0];
          if (!V.openVacancy(s,rid,office.id,'death')&&!(office.vacancy&&office.vacancy.status==='open'))
            throw new Error('No open office');
        };
        const nominee=lifeCopy(republic,vacancy);
        out.civic={vacant:open(nominee),
          hearing:lifeResolve(lifeCopy(republic),'later_civic_open_hearing',0),
          nomination:lifeResolve(nominee,'later_civic_open_office',1),
          nominated:V.row(nominee,republic).offices[0].vacancy.nominations.indexOf(nominee.player.charId)>=0};
        // A nominated member with a council seat still gets no second
        // nomination and none of the bargains that assume a lord.
        lifeSeat(nominee);
        out.civic.named=open(nominee);
      }
      return out;
    },{all:all});
    expect(result.declared).toBe(all.length);
    expect(result.seat).toEqual(town);
    expect(result.plain).toEqual([]);
    expect(result.early).toEqual([]);
    expect(result.norman).toEqual([]);
    expect(result.sum.after.gold).toBeLessThan(result.sum.before.gold);
    expect(result.watch.after.gold).toBeLessThan(result.watch.before.gold);
    expect(result.word.after.prestige).toBeLessThan(result.word.before.prestige);
    // 1241 opens with no civic republic; its towns are served through their lords.
    expect(result.republic).toBe(bookmark==='1204');
    if (!result.republic) return;
    expect(result.civic.vacant).toEqual(civic);
    expect(result.civic.named).toEqual(['later_civic_open_hearing']);
    expect(result.civic.hearing.after.support).toBeLessThan(result.civic.hearing.before.support);
    expect(result.civic.nominated).toBe(true);
  });
