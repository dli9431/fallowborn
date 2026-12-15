'use strict';
const {test,expect}=require('../support/fixture');
const {openGame}=require('../support/game/navigation');
const {openGameWithMods}=require('../support/game/stored-mod');
const {startDeterministicGame}=require('../support/game/start');
const {startHistoricalGame}=require('../support/game/historical-start');
const {dependsOnRuntime}=require('../support/runtime-dependencies');

dependsOnRuntime(__filename,['data/cultures.js','js/model.js','js/mods.js','js/util.js',
  'js/mobile_confederations.js','js/starts.js','js/main.js',
  'data/mobile_confederations.js','data/starts_mobile_leaders.js','data/bookmark_1204_terrain.js']);

test.describe.configure({mode:'parallel'});

// The Hebrew and Greek names that the steppe pools once mixed with steppe names.
const MOVED={turkic:{male:['Obadiah','Aaron','Joseph','Menashe','Sabriel'],
  female:['Serakh','Sara','Tamar','Esther','Rachel','Devorah','Hadassah','Miriam','Yehudit']},
khazar:{male:['Obadiah','Benjamin','Aaron','Joseph','Menashe','Hanukkah','Isaac','Zebulun','Sabriel',
  'Pesakh','Yitzhak','Nisi','Romanos','Georgios'],
  female:['Serakh','Sarah','Tamar','Esther','Rachel','Miriam','Deborah','Judith','Hadassah','Rebecca',
    'Leah','Hannah','Zipporah']}};

// A culture of its own, imported as an ordinary JSON mod.
const FAITH_FOLK={name:'Faith-aware names',cultures:{e2e_faith_folk:{name:'Faith folk',parent:'frankish',
  male:['Ordo'],female:['Orda'],
  nameFaiths:{christian:{male:['Fidelis'],female:['Fidelia']},pagan:{male:['Wodan']}}}}};

test('steppe pools keep Hebrew and Greek names for the faiths that carry them',async function ({page},info) {
  await openGame(page,info);
  const result=await page.evaluate(function (moved) {
    const out={};
    Object.keys(moved).forEach(function (culture) {
      ['male','female'].forEach(function (key) {
        const sex=key==='male' ? 'm' : 'f';
        const steppe=FB.cultureNamePool(culture,sex,null,'tengri');
        const jewish=FB.cultureNamePool(culture,sex,null,'rabbanite');
        out[culture+'.'+key]={
          steppeClean:moved[culture][key].filter(function (n) {return steppe.indexOf(n)>=0;}),
          unfaithed:FB.cultureNamePool(culture,sex,null)===steppe,
          jewishHebrew:moved[culture][key].filter(function (n) {
            return ['Romanos','Georgios'].indexOf(n)<0 && jewish.indexOf(n)<0;
          }),
          muslimSteppe:FB.cultureNamePool(culture,sex,null,'sunni')===steppe};
      });
    });
    const greek=FB.cultureNamePool('khazar','m',null,'orthodox');
    out.christian={orthodox:greek.indexOf('Romanos')>=0 && greek.indexOf('Georgios')>=0,
      catholic:FB.cultureNamePool('khazar','f',null,'catholic')===FB.cultureNamePool('khazar','f',null,'christian'),
      turkicWithout:FB.cultureNamePool('turkic','m',null,'orthodox')===FB.cultureNamePool('turkic','m',null)};
    return out;
  },MOVED);
  for (const key of ['turkic.male','turkic.female','khazar.male','khazar.female']) {
    expect(result[key],key).toEqual({steppeClean:[],unfaithed:true,jewishHebrew:[],muslimSteppe:true});
  }
  expect(result.christian).toEqual({orthodox:true,catholic:true,turkicWithout:true});
});

test('a generated person takes a faith name with the same seeded draws',async function ({page},info) {
  await openGame(page,info);
  await startDeterministicGame(page);
  const result=await page.evaluate(function () {
    const s=FB.state,rng=FB.getRngState(),uid=FB.getUidCounter();
    const draws={};
    ['tengri','rabbanite','orthodox',null].forEach(function (faith) {
      const names=[];
      FB.setRngState(rng);
      for (let i=0;i<24;i++) names.push(FB.randomName('khazar',i%2 ? 'f' : 'm',null,s,faith || undefined));
      draws[faith || 'none']={names:names,after:FB.getRngState()};
    });
    // The pool is chosen without a draw, so the draws land on the same seats.
    function seats(faith) {
      return draws[faith].names.map(function (name,i) {
        return FB.cultureNamePool('khazar',i%2 ? 'f' : 'm',s,faith==='none' ? undefined : faith).indexOf(name);
      });
    }
    FB.setRngState(rng);
    const jew=FB.makeCharacter(s,{sex:'m',culture:'khazar',religion:'karaite',born:s.date.year-30,traitsN:0});
    const pagan=FB.makeCharacter(s,{sex:'f',culture:'turkic',religion:'tengri',born:s.date.year-30,traitsN:0});
    const out={sameAfter:['rabbanite','orthodox','none'].every(function (f) {return draws[f].after===draws.tengri.after;}),
      unfaithedIsSteppe:JSON.stringify(draws.none.names)===JSON.stringify(draws.tengri.names),
      tengriSeats:seats('tengri').every(function (i) {return i>=0;}),
      jewishSeats:seats('rabbanite').every(function (i) {return i>=0;}),
      jewishNames:draws.rabbanite.names.filter(function (n,i) {
        return FB.cultureNamePool('khazar',i%2 ? 'f' : 'm',s,'jewish').indexOf(n)<0;
      }),
      karaite:FB.cultureNamePool('khazar','m',s,'jewish').indexOf(jew.name)>=0,
      tengri:FB.cultureNamePool('turkic','f',s).indexOf(pagan.name)>=0 &&
        FB.cultureNamePool('turkic','f',s,'jewish').indexOf(pagan.name)<0};
    // A child culture with its own list still inherits its parent's faith lists.
    s.cultures.e2e_steppe_child={name:'Steppe child',parent:'khazar',male:['Solo']};
    FB.configureCultures(s);
    out.child={jewish:FB.cultureNamePool('e2e_steppe_child','m',s,'jewish').indexOf('Sabriel')>=0,
      tengri:FB.cultureNamePool('e2e_steppe_child','m',s,'tengri')};
    FB.setUidCounter(uid);
    return out;
  });
  expect(result).toEqual({sameAfter:true,unfaithedIsSteppe:true,tengriSeats:true,jewishSeats:true,
    jewishNames:[],karaite:true,tengri:true,child:{jewish:true,tengri:['Solo']}});
});

test('a JSON mod gives a culture faith names and bad faith lists are refused',async function ({page},info) {
  await openGameWithMods(page,info,FAITH_FOLK);
  // Rejected candidates are judged on the title page before any campaign.
  const refused=await page.evaluate(function () {
    const trials=[
      {cultures:{e2e_bad_names:{name:'Bad',parent:'frankish',nameFaiths:{jewish:{male:[]}}}}},
      {cultures:{e2e_bad_names:{name:'Bad',parent:'frankish',nameFaiths:{jewish:{elder:['Aaron']}}}}},
      {cultures:{e2e_bad_names:{name:'Bad',parent:'frankish',nameFaiths:['jewish']}}},
      {cultures:{e2e_bad_names:{name:'Bad',parent:'frankish',nameFaiths:{'Not a faith':{male:['Aaron']}}}}}
    ];
    const before=JSON.stringify(FBDATA),rng=FB.getRngState(),uid=FB.getUidCounter();
    const rejected=trials.map(function (mod) {
      try {FB.mods.apply(mod);return '';} catch (error) {return /nameFaiths/.test(error.message) ? 'nameFaiths' : error.message;}
    });
    return {rejected:rejected,
      pure:before===JSON.stringify(FBDATA) && rng===FB.getRngState() && uid===FB.getUidCounter()};
  });
  expect(refused).toEqual({rejected:['nameFaiths','nameFaiths','nameFaiths','nameFaiths'],pure:true});
  await startDeterministicGame(page);
  const result=await page.evaluate(function () {
    const s=FB.state;
    const pools={catholicMale:FB.cultureNamePool('e2e_faith_folk','m',s,'catholic'),
      catholicFemale:FB.cultureNamePool('e2e_faith_folk','f',s,'catholic'),
      tengriMale:FB.cultureNamePool('e2e_faith_folk','m',s,'tengri'),
      tengriFemale:FB.cultureNamePool('e2e_faith_folk','f',s,'tengri'),
      sunniMale:FB.cultureNamePool('e2e_faith_folk','m',s,'sunni')};
    const made=FB.makeCharacter(s,{sex:'m',culture:'e2e_faith_folk',religion:'orthodox',born:s.date.year-20,traitsN:0});
    return {pools:pools,made:made.name};
  });
  expect(result).toEqual({pools:{catholicMale:['Fidelis'],catholicFemale:['Fidelia'],tengriMale:['Wodan'],
    tengriFemale:['Orda'],sunniMale:['Ordo']},made:'Fidelis'});
});

test('a Tengri Qipchaq following leader in 1204 has a steppe name',async function ({page},info) {
  // The leader's name comes from the seeded 1204 world, so the name in this
  // code is not pinned; the begun code names him.
  await startHistoricalGame(page,info,{bookmark:'1204',seededName:true,
    code:'CAMP-1204-qipchaq_leader_1204-lower_syr_darya-m-Chorpan-standard-0-turkic.tengri'});
  const result=await page.evaluate(function () {
    const s=FB.state,me=s.chars[s.player.charId];
    return {name:me.name,culture:me.culture,faith:me.religion,code:s.seed.split('-')[5]===me.name,
      steppe:FB.cultureNamePool('turkic','m',s,'tengri').indexOf(me.name)>=0,
      hebrew:FB.cultureNamePool('turkic','m',s,'jewish').indexOf(me.name)>=0};
  });
  // The begun code names the leader, and that name is a steppe name of his
  // own faith's pool, not a Hebrew one. The name itself is not pinned.
  expect(result.name.length).toBeGreaterThan(0);
  expect({culture:result.culture,faith:result.faith,code:result.code,steppe:result.steppe,hebrew:result.hebrew})
    .toEqual({culture:'turkic',faith:'tengri',code:true,steppe:true,hebrew:false});
});
