'use strict';
const {test,expect} = require('../support/fixture');
const {beginBookmark} = require('../support/game/bookmark-acceptance');
const {startHistoricalGame} = require('../support/game/historical-start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
const fixture = require('../fixtures/event-packs/public_life.json');
dependsOnRuntime(__filename,[
  'data/events_public_life.js','data/events_household_life.js','data/political_institutions.js',
  'data/government_rollout.js','data/aristocratic_courts.js','data/eras.js','data/systems.js',
  'data/bookmark_451_scaffold_d.js','data/bookmark_476_wider.js','data/bookmark_493_world.js',
  'data/bookmark_568_scaffold_a.js','data/bookmark_634_courts.js','data/bookmark_711.js',
  'data/bookmark_800.js','data/starts_rulers_568_east.js','data/starts_courts_800.js',
  'js/events.js','js/schema.js','js/station.js','js/systems.js','js/governments.js','js/authority.js',
  'js/government_administration.js','js/government_aristocracy.js','js/government_recognition.js',
  'js/lordships.js','js/starts.js','js/world.js','js/wars.js','js/actions.js'
]);
test.describe.configure({mode:'parallel'});

const holders = ['direct','public_offices','mixed_provincial'];
const client = ['favor','company','share'];
const follower = ['follower_offer','follower_debt','follower_quarrel'];
const shared = client.concat(follower,['host_call','client_terms','office_return']);
const all = shared.map(function (name) {return 'late_patron_'+name;})
  .concat(shared.map(function (name) {return 'later_patron_'+name;}),['late_magnate_following','late_roman_letter']);

/* Cases read and resolve events on detached copies of the running campaign.
   Realm caches follow the state last read, so each read starts them fresh. */
async function install(page) {
  await page.evaluate(function (input) {
    FB.game.setPaused(true);
    window.patronCounty=function (rid) {
      const s=FB.state;
      return Object.keys(s.holder).sort().filter(function (id) {
        return s.owner[id]===rid&&FB.settlementCountyHolder(s,id)===rid;
      })[0] || null;
    };
    // The first realm of each government form that holds a county itself.
    window.patronCourts=function () {
      const s=FB.state,out={};
      Object.keys(s.realms).sort().forEach(function (rid) {
        const r=s.realms[rid],form=r.alive&&!r.liege&&FB.governments.forRealm(s,rid);
        if (form&&!out[form.id]&&patronCounty(rid)) out[form.id]=rid;
      });
      return out;
    };
    window.patronServed=function (formId) {
      return input.holders.indexOf(FB.governments.resolve(formId).strategies.holders)>=0;
    };
    window.patronCopy=function (rid,tier) {
      const s=JSON.parse(JSON.stringify(FB.state)),p=s.player,c=s.chars[p.charId],county=patronCounty(rid);
      p.tier=tier;p.liege=null;p.travel=null;p.provinceId=county;p.gold=100;p.prestige=100;
      // The moved household meets people of its new county, not its old one.
      delete p.localCouncil;delete p.flags.councilman;delete s.roles.notable;
      c.homeProvinceId=county;c.sex='m';c.born=s.date.year-30;c.health=8;delete c.unfree;
      FB.SKILLS.forEach(function (skill) {c.skills[skill]=20;});
      return s;
    };
    window.patronOpen=function (state) {
      const s=JSON.parse(JSON.stringify(state));
      FB.invalidateRealmCache();
      return input.all.filter(function (id) {
        const ev=FB.eventById(id);
        return FB.eventPeriodEnabled(s,ev)&&FB.systemContentEnabled(s,ev)&&
          FB.checkTrigger(s,ev.trigger,{})&&!!FB.eventContextFor(s,ev,{});
      });
    };
    // The change each resolved option makes to the household's own facts.
    window.patronResolve=function (state,id,index) {
      const s=JSON.parse(JSON.stringify(state)),ev=FB.eventById(id);
      FB.invalidateRealmCache();
      const ctx=FB.eventContextFor(s,ev,{});
      if (!ctx) throw new Error(id+' has no context');
      const vassals=FB.playerVassals(s);
      function facts() {
        return {gold:s.player.gold,prestige:s.player.prestige,health:s.chars[s.player.charId].health,
          support:FB.countyPopularSupport(s,s.player.provinceId),
          patron:s.player.liege?FB.standingOf(s,FB.political.realmReference(s.player.liege)):0,
          clients:vassals.reduce(function (sum,rid) {
            return sum+FB.standingOf(s,FB.political.realmReference(rid));
          },0)};
      }
      const before=facts();
      if (!FB.resolveEventOption(s,ev,ev.options[index],ctx,{automated:true})) throw new Error(id+' did not resolve');
      const after=facts(),out={};
      Object.keys(after).forEach(function (key) {out[key]=Math.sign(after[key]-before[key]);});
      return out;
    };
  },{all:all,holders:holders});
}

for (const start of [{bookmark:'493',ids:['late_magnate_following','late_patron_office_return','late_roman_letter']},
  {bookmark:'800',ids:['later_patron_office_return']}])
  test('the shared public life rows for '+start.bookmark+' patrons and clients hold',async function ({page},info) {
    const rows=fixture.rows.filter(function (row) {return row.bookmark===start.bookmark&&all.indexOf(row.eventId)>=0;});
    expect(rows.map(function (row) {return row.eventId;}).sort()).toEqual(start.ids);
    await startHistoricalGame(page,info,{bookmark:start.bookmark,code:rows[0].code});
    const result=await page.evaluate(function (rows) {
      const original=JSON.stringify(FB.state);
      return rows.map(function (row) {
        const ev=FB.eventById(row.eventId);
        return {id:row.eventId,readers:ev.trigger.state.map(function (call) {return call.reader;}),
          actual:row.cases.map(function (example) {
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
      return {id:row.eventId,readers:row.readers,actual:row.cases.map(function (example) {return example.expected;})};
    }));
  });

for (const start of [
  {bookmark:'451',prefix:'late_',forms:['regnum','roman_civic']},
  {bookmark:'476',prefix:'late_',forms:['aristocratic_monarchy','regnum','roman_civic']},
  {bookmark:'568',prefix:'late_',forms:['aristocratic_monarchy','regnum','roman_civic']},
  {bookmark:'634',prefix:'late_',forms:['aristocratic_monarchy','regnum']},
  {bookmark:'711',prefix:'later_',forms:['administrative_monarchy','elective_monarchy'],court:'byzantium_711'},
  {bookmark:'800',prefix:'later_',forms:['administrative_monarchy'],court:'byzantium'}
]) test(start.bookmark+' households meet patrons and followers only where no tenure hierarchy rules',async function ({page},info) {
  await beginBookmark(page,info,start.bookmark);
  await install(page);
  const result=await page.evaluate(function (input) {
    const courts=patronCourts(),served=Object.keys(courts).filter(patronServed).sort();
    const id=function (name) {return input.prefix+'patron_'+name;};
    const rows=Object.keys(courts).sort().map(function (formId) {
      const rid=courts[formId];
      return {form:formId,served:served.indexOf(formId)>=0,bound:patronOpen(patronCopy(rid,0)),
        plain:patronOpen(patronCopy(rid,1)),notable:patronOpen(patronCopy(rid,2))};
    });
    const rid=input.court||courts[input.forms.indexOf('roman_civic')>=0?'roman_civic':input.forms[0]];
    const plain=patronCopy(rid,1),notable=patronCopy(rid,2),county=notable.player.provinceId;
    const out={rows:rows,resolved:{favor:patronResolve(plain,id('favor'),0),
      company:patronResolve(plain,id('company'),0),share:patronResolve(plain,id('share'),0),
      offer:patronResolve(notable,id('follower_offer'),0),debt:patronResolve(notable,id('follower_debt'),0),
      quarrel:patronResolve(notable,id('follower_quarrel'),1)}};
    if (courts.aristocratic_monarchy&&input.prefix==='late_')
      out.magnate=patronResolve(patronCopy(courts.aristocratic_monarchy,1),'late_magnate_following',1);
    if (courts.roman_civic&&input.prefix==='late_')
      out.letter=patronResolve(patronCopy(courts.roman_civic,2),'late_roman_letter',1);
    // A commission in the household's own county opens the office decision.
    const officer=patronCopy(rid,2);
    officer.authority.appointments=officer.authority.appointments.filter(function (row) {
      return !(row.institutionId===rid&&row.scope.kind==='county'&&row.scope.id===county);
    });
    if (input.court) {
      officer.player.liege=rid;officer.player.gold=officer.player.prestige=1000;
      officer.realms[rid].treasury.gold=1000;
      const quote=FB.publicAppointmentQuote(officer,{kind:'realm',id:rid},{institutionId:rid,
        officeId:FB.administrationProfile(officer,rid).governor,holderId:officer.player.charId,
        provinceId:county,scope:{kind:'county',id:county}});
      if (!FB.publicAppoint(officer,quote)) throw new Error('Appointment refused: '+quote.reason);
    } else officer.authority.appointments.push({id:'patron_commission',officeId:'defensor_civitatis',institutionId:rid,
      appointer:{kind:'realm',id:rid},holder:{kind:'character',id:officer.player.charId},
      scope:{kind:'county',id:county},status:'active',endTurn:null,recognitionId:null,
      appointerGeneration:FB.realmRulerGeneration(officer,rid)});
    out.office=[patronOpen(officer),patronOpen(notable)].map(function (open) {return open.indexOf(id('office_return'))>=0;});
    out.resolved.office=patronResolve(officer,id('office_return'),1);
    const other=['867','1066'].map(function (startId) {
      const s=JSON.parse(JSON.stringify(officer));
      s.start={id:startId,era:startId==='867'?'early_medieval':'high_medieval'};
      return patronOpen(s);
    });
    out.other=other;
    return out;
  },{prefix:start.prefix,forms:start.forms,court:start.court||null});
  const id=function (name) {return start.prefix+'patron_'+name;};
  const forms=result.rows.filter(function (row) {return row.served;}).map(function (row) {return row.form;});
  expect(forms).toEqual(expect.arrayContaining(start.forms));
  // Every start also has a court outside these ties: a tenure hierarchy, an
  // assembly community or a mobile coalition.
  expect(result.rows.length).toBeGreaterThan(forms.length);
  for (const row of result.rows) {
    const magnate=row.form==='aristocratic_monarchy'&&start.prefix==='late_'?['late_magnate_following']:[];
    const letter=row.form==='roman_civic'&&start.prefix==='late_'?['late_roman_letter']:[];
    expect({form:row.form,bound:row.bound,plain:row.plain,notable:row.notable}).toEqual({form:row.form,bound:[],
      plain:row.served?client.map(id).concat(magnate):[],
      notable:row.served?client.concat(follower).map(id).concat(magnate,letter):[]});
  }
  expect(result.resolved.favor).toMatchObject({gold:-1,prestige:1});
  expect(result.resolved.company).toMatchObject({health:-1,prestige:1,support:-1});
  expect(result.resolved.share).toMatchObject({gold:-1,prestige:1});
  expect(result.resolved.offer).toMatchObject({gold:-1,prestige:1});
  expect(result.resolved.debt).toMatchObject({gold:-1,prestige:1});
  expect(result.resolved.quarrel).toMatchObject({gold:0,support:-1});
  if (result.magnate) expect(result.magnate).toMatchObject({gold:1,prestige:-1});
  if (result.letter) expect(result.letter).toMatchObject({gold:-1,prestige:0});
  expect(result.office).toEqual([true,false]);
  expect(result.resolved.office).toMatchObject({prestige:-1,support:1});
  expect(result.other).toEqual([[],[]]);
});

for (const start of [{bookmark:'568',scenario:'khosrow_568',prefix:'late_',patron:'east_568'},
  {bookmark:'800',scenario:'harun_800',prefix:'later_',patron:'byzantium'}])
  test(start.bookmark+' rulers answer a patron at war and hear their own clients',async function ({page},info) {
    await startHistoricalGame(page,info,{bookmark:start.bookmark,scenario:start.scenario,declaredOpening:true});
    await install(page);
    const result=await page.evaluate(function (input) {
      const call=input.prefix+'patron_host_call',terms=input.prefix+'patron_client_terms';
      function state(change) {
        const s=JSON.parse(JSON.stringify(FB.state));
        s.player.gold=100;s.player.prestige=1000;s.chars[s.player.charId].health=8;s.wars={};
        Object.keys(s.realms).forEach(function (rid) {if (s.realms[rid].liege==='player') s.realms[rid].liege=null;});
        change(s);return s;
      }
      const neighbor=Object.keys(FB.state.realms).sort().filter(function (rid) {
        return rid!=='player'&&rid!==input.patron&&FB.state.realms[rid].alive&&!FB.state.realms[rid].liege;
      })[0];
      const alone=state(function () {});
      const host=state(function (s) {s.realms[neighbor].liege='player';});
      function beneath(war) {
        return state(function (s) {
          s.player.liege=s.realms.player.liege=input.patron;
          if (war&&!FB.registerOrdinaryWar(s,input.patron,{enemy:neighbor,target:s.realms[neighbor].capital}))
            throw new Error('The patron has no war');
        });
      }
      function open(s) {return patronOpen(s).filter(function (id) {return id===call||id===terms;});}
      return {alone:open(alone),host:open(host),peace:open(beneath(false)),war:open(beneath(true)),
        answer:patronResolve(beneath(true),call,0),refuse:patronResolve(beneath(true),call,2),
        gifts:patronResolve(host,terms,0),
        twin:FB.eventById('late_patron_client_terms').text===FB.eventById('later_patron_client_terms').text};
    },start);
    expect(result.alone).toEqual([]);
    expect(result.host).toEqual([start.prefix+'patron_client_terms']);
    expect(result.peace).toEqual([]);
    expect(result.war).toEqual([start.prefix+'patron_host_call']);
    expect(result.answer).toMatchObject({gold:-1,health:-1,prestige:1,patron:1});
    expect(result.refuse).toMatchObject({gold:0,patron:-1});
    expect(result.gifts).toMatchObject({gold:-1,prestige:1,clients:1});
    expect(result.twin).toBe(true);
  });
