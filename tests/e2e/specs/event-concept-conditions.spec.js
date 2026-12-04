'use strict';
const {test,expect} = require('../support/fixture');
const {openGame} = require('../support/game/navigation');
const {openGameWithMods} = require('../support/game/stored-mod');
const {startDeterministicGame} = require('../support/game/start');
const {dependsOnRuntime} = require('../support/runtime-dependencies');
dependsOnRuntime(__filename,['js/events.js','js/mods.js','js/world.js','js/governments.js','js/authority.js',
  'js/technology.js','js/station.js','js/model.js','js/schema.js','js/systems.js','data/eras.js',
  'data/cultures.js','data/political_institutions.js','data/technology.js']);
test.describe.configure({mode:'parallel'});

/* An ordinary JSON mod. Two independent configurations: the first event
   assumes a feudal sovereign that knows sealed documents, a free station, a
   culture of the gothic line and an unmarried clergy with a central head;
   the second assumes each opposite. Option requires carry a faith pair. */
const CONCEPT_MOD = {
  name:'Concept conditions',
  events:[
    {id:'e2e_concept_admit',title:'A settled question',text:'A clerk of a settled court asks a question.',
      trigger:{flags:['e2e_concept_probe'],government:{forms:['territorial'],holders:['feudal_vassals']},
        capabilities:['sealed_documents'],stationFlags:['isFree'],notStationFlags:['isSerf'],
        cultureTraditions:['west_european'],cultureLineage:['gothic'],
        faithProps:{clergyMarriage:false,'marriage.acceptedRelations':'in_fold'},notFaithProps:{head:null}},
      options:[{label:'Answer',effects:{}}]},
    {id:'e2e_concept_other',title:'A different question',text:'A clerk of another court asks a question.',
      trigger:{flags:['e2e_concept_probe'],notGovernment:{forms:['territorial']},notCapabilities:['sealed_documents'],
        stationFlags:['isSerf'],notStationFlags:['isFree'],cultureTraditions:['middle_eastern'],
        cultureLineage:['persian'],faithProps:{head:null},notFaithProps:{clergyMarriage:false}},
      options:[{label:'Answer',effects:{}}]},
    {id:'e2e_concept_choice',title:'A question of custom',text:'A neighbor asks how the clergy live.',
      trigger:{never:true},
      options:[
        {label:'Unmarried clergy',require:{faithProps:{clergyMarriage:false}},effects:{}},
        {label:'Married clergy',require:{notFaithProps:{clergyMarriage:false}},effects:{}},
        {label:'A direct crown',require:{government:{holders:['direct']},stationFlags:['isFree']},effects:{}}
      ]}
  ]
};

const TRIGGER = 'events.e2e_concept_fault.trigger';
const REQUIRE = 'events.e2e_concept_fault.options[0].require';
/* Each fault names the event, the trigger or option path and the key. */
const FAULTS = [
  {key:'tierMinn',value:2,text:'.tierMinn is not a known trigger key.',mod:true},
  {key:'faithProp',value:{clergyMarriage:false},text:'.faithProp is not a known trigger key.'},
  {key:'capabilities',value:'sealed_documents',text:'.capabilities must be a nonempty list of unique ids.'},
  {key:'capabilities',value:['e2e_missing_capability'],text:'.capabilities names an unknown capability: e2e_missing_capability.',mod:true},
  {key:'notCapabilities',value:['sealed_documents','sealed_documents'],text:'.notCapabilities must be a nonempty list of unique ids.'},
  {key:'government',value:{forms:['e2e_missing_form']},text:'.government forms names an unknown government form: e2e_missing_form.',mod:true},
  {key:'notGovernment',value:{holders:['e2e_missing_strategy']},text:'.notGovernment holders names an unregistered holders strategy: e2e_missing_strategy.'},
  {key:'government',value:{palace:['direct']},text:'.government names an unknown government key: palace.'},
  {key:'government',value:{forms:'territorial'},text:'.government forms must be a nonempty list of unique ids.'},
  {key:'notGovernment',value:{},text:'.notGovernment must be a nonempty object of government forms or strategy slots.'},
  {key:'stationFlags',value:['isSerff'],text:'.stationFlags names an unknown station flag: isSerff.',mod:true},
  {key:'notStationFlags',value:['used'],text:'.notStationFlags names an unknown station flag: used.'},
  {key:'cultureTraditions',value:['e2e_missing_tradition'],text:'.cultureTraditions names an unknown culture tradition: e2e_missing_tradition.'},
  {key:'cultureLineage',value:'gothic',text:'.cultureLineage must be a nonempty list of unique ids.'},
  {key:'faithProps',value:{'clergy marriage':false},text:'.faithProps names an invalid faith property path: clergy marriage.'},
  {key:'notFaithProps',value:{clergyMarriage:[false]},text:'.notFaithProps compares clergyMarriage with a value that is not a string, number, boolean or null.',mod:true},
  {key:'faithProps',value:[],text:'.faithProps must be a nonempty object from faith property paths to values.'},
  {key:'minAge',value:'16',text:'.minAge must be a finite number.'},
  {key:'yearMin',value:900,with:{yearMax:800},text:': yearMin must not exceed yearMax.'},
  {option:true,key:'goldMinn',value:5,text:'.goldMinn is not a known trigger key.',mod:true},
  {option:true,key:'chance',value:0.5,text:'.chance is read only from an event trigger, not an option require.'},
  {option:true,key:'stationFlags',value:['mayRule'],text:'.stationFlags names an unknown station flag: mayRule.'}
];

test('one trigger vocabulary validates shipped events, the concept mod and every staged fault', async function ({page},info) {
  await openGame(page,info);
  const result = await page.evaluate(function (input) {
    const all = FBDATA.events, data = JSON.stringify(FBDATA), sig = FB.mods.sig();
    const rng = FB.getRngState(), uid = FB.getUidCounter();
    const keys = FB.EVENT_TRIGGER_KEYS;
    let frozen = false;
    try { keys.push('e2e_extra'); } catch (error) { frozen = true; }
    const shipped = [];
    all.forEach(function (ev) {
      shipped.push.apply(shipped,FB.eventTriggerFaults(ev.trigger,'events.' + ev.id + '.trigger',{data:FBDATA},false));
      (ev.options || []).forEach(function (option,i) {
        shipped.push.apply(shipped,FB.eventTriggerFaults(option.require,'events.' + ev.id + '.options[' + i + '].require',{data:FBDATA},true));
      });
    });
    const modEvents = input.mod.events.map(function (ev) {return FB.validateEventStateConditions(ev);});
    const modAccepted = FB.mods.validate(input.mod);
    function staged(c) {
      const ev = {id:'e2e_concept_fault',title:'A test question',text:'A test clerk asks a question.',
        trigger:{never:true},options:[{label:'Answer',effects:{}}]};
      const target = c.option ? (ev.options[0].require = {}) : ev.trigger;
      target[c.key] = JSON.parse(JSON.stringify(c.value));
      Object.assign(target,c.with || {});
      return ev;
    }
    function compileFault(ev) {
      FBDATA.events = all.concat([ev]);FB.invalidateEventIndex();
      try {FB.compileEventContent(FB.activeEra);return '';}
      catch (error) {return String(error && error.message);}
      finally {FBDATA.events = all;FB.invalidateEventIndex();}
    }
    const rows = input.cases.map(function (c) {
      const expected = (c.option ? input.require : input.trigger) + c.text;
      const row = {key:c.key,validated:FB.validateEventStateConditions(staged(c)).join(' ').indexOf(expected) >= 0,
        compiled:compileFault(staged(c)).indexOf(expected) >= 0};
      if (c.mod) {
        let refused = false;
        try {FB.mods.apply({events:[staged(c)]});} catch (error) {refused = true;}
        row.imported = FB.mods.validate({events:[staged(c)]}).join(' ').indexOf(expected) >= 0 && refused;
      }
      return row;
    });
    return {keys:keys.slice(),frozen:frozen,unique:new Set(keys).size === keys.length,shipped:shipped,
      modEvents:modEvents,modAccepted:modAccepted,rows:rows,live:data === JSON.stringify(FBDATA) && sig === FB.mods.sig(),
      pure:rng === FB.getRngState() && uid === FB.getUidCounter(),
      index:!!FB.eventById(all[0].id)};
  },{mod:CONCEPT_MOD,cases:FAULTS,trigger:TRIGGER,require:REQUIRE});
  expect(result.frozen).toBe(true);
  expect(result.unique).toBe(true);
  expect(result.keys).toEqual(expect.arrayContaining(['government','notGovernment','capabilities','notCapabilities',
    'stationFlags','notStationFlags','cultureTraditions','cultureLineage','faithProps','notFaithProps',
    'never','chance','state','system','systems','tierMin','tierMax','flags','notFlags','religionGroups','custom']));
  expect(result.shipped).toEqual([]);
  expect(result.modEvents).toEqual([[],[],[]]);
  expect(result.modAccepted).toEqual([]);
  for (const row of result.rows) {
    const proof = {key:row.key,validated:true,compiled:true};
    if (row.imported !== undefined) proof.imported = true;
    expect(row,row.key).toEqual(proof);
  }
  expect(result.rows.filter(function (row) {return row.imported !== undefined;}).length).toBe(6);
  expect(result).toMatchObject({live:true,pure:true,index:true});
});

test('each concept condition and its negation admits and refuses the viewer, inheritance included', async function ({page},info) {
  await openGameWithMods(page,info,JSON.stringify(CONCEPT_MOD));
  await startDeterministicGame(page);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], rid = FB.playerRealmId(s);
    const saved = {form:FB.eventViewerGovernment(s).id,tier:p.tier,culture:me.culture,
      religion:me.religion,techs:FB.techList(s).slice()};
    const granting = FB.capabilityTechIds('sealed_documents');
    const admit = FB.eventById('e2e_concept_admit'), other = FB.eventById('e2e_concept_other');
    const choice = FB.eventById('e2e_concept_choice');
    function check(tg) {return FB.checkTrigger(s,tg,{});}
    function knowsSealedDocuments(on) {
      const list = FB.techList(s);
      granting.forEach(function (id) {const at = list.indexOf(id);if (at >= 0) list.splice(at,1);});
      if (on) list.push(granting[0]);
    }
    function configure(first) {
      FB.authoritySetGovernment(s,rid,first ? 'territorial' : 'regnum');
      knowsSealedDocuments(first);
      p.tier = first ? 1 : 0;
      me.culture = first ? 'vandal' : 'chorasmian';
      me.religion = first ? 'catholic' : 'east_syriac';
    }
    const all = FBDATA.events, subscriptions = FBDATA.eventSubscriptions;
    function pick() {
      FBDATA.events = [admit,other];FBDATA.eventSubscriptions = {};FB.invalidateEventIndex();
      s.eventQueue = [];s.slotDays = [s.date.day];
      try {return FB.pickDailyEvents(s).map(function (e) {return e.id;});}
      finally {FBDATA.events = all;FBDATA.eventSubscriptions = subscriptions;FB.invalidateEventIndex();}
    }
    function options() {
      return choice.options.map(function (option) {return check(option.require);});
    }
    p.flags.e2e_concept_probe = true;
    const out = {inherited:{
      clergyMarriage:FB.faithValue(s,'catholic','clergyMarriage'),
      relations:FB.faithValue(s,'catholic','marriage.acceptedRelations'),
      vandal:FB.cultureLineage('vandal',s),vandalTradition:FB.cultureGroup('vandal',s),
      vandalOwnsTradition:Object.prototype.hasOwnProperty.call(FBDATA.cultures.vandal,'tradition'),
      chorasmian:FB.cultureLineage('chorasmian',s),chorasmianTradition:FB.cultureGroup('chorasmian',s),
      chorasmianOwnsTradition:Object.prototype.hasOwnProperty.call(FBDATA.cultures.chorasmian,'tradition'),
      frankish:FB.cultureLineage('frankish',s),frankishTradition:FB.cultureGroup('frankish',s),
      granting:granting.length > 0}};

    configure(true);
    const before = JSON.stringify(s), rng = FB.getRngState(), uid = FB.getUidCounter();
    out.first = {
      form:FB.eventViewerGovernment(s).id,
      admit:check(admit.trigger),other:check(other.trigger),options:options(),
      government:[check({government:{forms:['territorial']}}),check({government:{forms:['regnum']}}),
        check({government:{holders:['feudal_vassals']}}),check({government:{holders:['direct']}}),
        check({government:{forms:['territorial'],succession:['dynastic']}}),
        check({government:{forms:['territorial'],holders:['direct']}})],
      notGovernment:[check({notGovernment:{holders:['feudal_vassals']}}),check({notGovernment:{holders:['direct']}}),
        check({notGovernment:{forms:['territorial'],holders:['direct']}})],
      capabilities:[check({capabilities:['sealed_documents']}),check({notCapabilities:['sealed_documents']})],
      stationFlags:[check({stationFlags:['isFree']}),check({stationFlags:['isSerf']}),
        check({notStationFlags:['isSerf']}),check({notStationFlags:['isFree']})],
      cultureTraditions:[check({cultureTraditions:['west_european']}),check({cultureTraditions:['middle_eastern']})],
      cultureLineage:[check({cultureLineage:['gothic']}),check({cultureLineage:['vandal']}),
        check({cultureLineage:['persian']})],
      faithProps:[check({faithProps:{clergyMarriage:false}}),check({faithProps:{'marriage.acceptedRelations':'in_fold'}}),
        check({faithProps:{'head.holderKind':'realm'}}),check({faithProps:{head:null}}),
        check({faithProps:{e2eAbsentProperty:null}}),check({faithProps:{clergyMarriage:false,'head.holderKind':'character'}})],
      notFaithProps:[check({notFaithProps:{clergyMarriage:false}}),check({notFaithProps:{head:null}}),
        check({notFaithProps:{clergyMarriage:false,'head.holderKind':'character'}})]
    };
    out.pure = before === JSON.stringify(s) && rng === FB.getRngState() && uid === FB.getUidCounter();
    out.first.pick = pick();
    const refusals = {};
    FB.authoritySetGovernment(s,rid,'regnum');refusals.government = pick();FB.authoritySetGovernment(s,rid,'territorial');
    knowsSealedDocuments(false);refusals.capabilities = pick();knowsSealedDocuments(true);
    p.tier = 0;refusals.station = pick();p.tier = 1;
    // Frankish keeps the western tradition outside the gothic line; Chorasmian leaves both.
    me.culture = 'frankish';refusals.lineage = pick();
    me.culture = 'chorasmian';refusals.tradition = pick();me.culture = 'vandal';
    me.religion = 'east_syriac';refusals.faith = pick();me.religion = 'catholic';
    out.first.refusals = refusals;
    out.first.restored = pick();

    configure(false);
    out.second = {
      form:FB.eventViewerGovernment(s).id,
      admit:check(admit.trigger),other:check(other.trigger),options:options(),
      government:[check({government:{forms:['territorial']}}),check({government:{holders:['direct']}})],
      notGovernment:[check({notGovernment:{forms:['territorial']}}),check({notGovernment:{holders:['direct']}})],
      capabilities:[check({capabilities:['sealed_documents']}),check({notCapabilities:['sealed_documents']})],
      stationFlags:[check({stationFlags:['isSerf']}),check({notStationFlags:['isSerf']}),check({notStationFlags:['isFree']})],
      cultureTraditions:[check({cultureTraditions:['middle_eastern']}),check({cultureTraditions:['west_european']})],
      cultureLineage:[check({cultureLineage:['persian']}),check({cultureLineage:['gothic']})],
      faithProps:[check({faithProps:{clergyMarriage:false}}),check({faithProps:{head:null}}),
        check({faithProps:{'head.holderKind':null}})],
      notFaithProps:[check({notFaithProps:{clergyMarriage:false}}),check({notFaithProps:{head:null}})],
      pick:pick()
    };

    FB.authoritySetGovernment(s,rid,saved.form);
    FB.techList(s).splice(0,FB.techList(s).length);
    saved.techs.forEach(function (id) {FB.techList(s).push(id);});
    p.tier = saved.tier;me.culture = saved.culture;me.religion = saved.religion;
    delete p.flags.e2e_concept_probe;
    return out;
  });
  // Catholic inherits clergy marriage and accepted relations from its Christian parent.
  expect(result.inherited.relations.value).toContain('in_fold');
  expect(result.inherited.relations.sourceId).toBe('christian');
  delete result.inherited.relations;
  expect(result.inherited).toEqual({
    clergyMarriage:{value:false,sourceId:'christian'},
    vandal:['vandal','gothic'],vandalTradition:'west_european',vandalOwnsTradition:false,
    chorasmian:['chorasmian','persian'],chorasmianTradition:'middle_eastern',chorasmianOwnsTradition:false,
    frankish:['frankish'],frankishTradition:'west_european',
    granting:true
  });
  expect(result.pure).toBe(true);
  expect(result.first).toEqual({
    form:'territorial',admit:true,other:false,options:[true,false,false],
    government:[true,false,true,false,true,false],
    notGovernment:[false,true,true],
    capabilities:[true,false],
    stationFlags:[true,false,true,false],
    cultureTraditions:[true,false],
    cultureLineage:[true,true,false],
    faithProps:[true,true,true,false,true,false],
    notFaithProps:[false,true,true],
    pick:['e2e_concept_admit'],
    refusals:{government:[],capabilities:[],station:[],lineage:[],tradition:[],faith:[]},
    restored:['e2e_concept_admit']
  });
  expect(result.second).toEqual({
    form:'regnum',admit:false,other:true,options:[false,true,false],
    government:[false,true],
    notGovernment:[true,false],
    capabilities:[false,true],
    stationFlags:[true,false,true],
    cultureTraditions:[true,false],
    cultureLineage:[true,false],
    faithProps:[false,true,true],
    notFaithProps:[true,false],
    pick:['e2e_concept_other']
  });
});
