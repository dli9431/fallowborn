'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/starts.js',
  'js/portrait.js',
  'data/wardrobes.js',
  'data/cultures.js',
  'js/ui_modals.js',
  'js/ui_topbar.js',
  'css/style.css'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');
const { waitForUiRefresh } = require('../support/game/ui');
const { loadFigureFiles } = require('../support/figure-files');

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  await loadFigureFiles(page);
});

test('Osric authored face is stable while aging, equipment and barber styles remain live',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, year = s.date.year;
      const c = { id:'osric-preview', name:'Osric', sex:'m', born:year - 24,
        culture:'iberian', religion:'catholic', dyn:'of Barcelona',
        health:8, traits:[], station:0, role:'farmer', portraitProfile:'osric' };
      const before = JSON.stringify(s), rng = JSON.stringify(FB.getRngState());
      function look(person, at, opts) {
        return FB.characterLook(person, at, s, Object.assign({loadout:{}},opts));
      }
      const first = look(c, year);
      const other = Object.assign({},c,{id:'different-world-character',name:'Renamed'});
      const second = look(other, year);
      const old = look(c, year + 50);
      const barber = look(c, year, {appearance:{hairStyle:'crop',beardKind:'none',beardCut:'natural'}});
      const crowned = look(c, year, {tier:6});
      const injured = look(Object.assign({},c,{health:2,traits:['scarred']}),year);
      const ordinary = Object.assign({},c);
      delete ordinary.portraitProfile;
      const unknown = Object.assign({},ordinary,{portraitProfile:'missing-profile'});
      const faceKeys = ['identity','faceWidth','jaw','chin','eyeSpacing','noseLen','hairStyle','beardKind','beardCut','headwear'];
      return {
        face:faceKeys.reduce(function (out,key) {out[key]=first[key];return out;},{}),
        sameIdentity:faceKeys.every(function (key) {return first[key]===second[key];}),
        sameHair:JSON.stringify(first.hair)===JSON.stringify(second.hair),
        eye:first.eyeKey, hair:first.hair.base,
        older:old.hair.gray > first.hair.gray && old.elder > first.elder,
        barber:{hair:barber.hairStyle,beard:barber.beardKind},
        crown:crowned.headwear, wounded:injured.scarred && injured.health==='dying',
        profileInvalidates:FB.characterVisualKey(s,c)!==FB.characterVisualKey(s,ordinary),
        unknownFallsBack:FB.characterVisualKey(s,unknown)===FB.characterVisualKey(s,ordinary),
        pure:before===JSON.stringify(s) && rng===JSON.stringify(FB.getRngState())
      };
    });
    expect(result.face).toMatchObject({hairStyle:'longLoose',beardKind:'full',
      beardCut:'full',headwear:'none',faceWidth:0.96,jaw:0.94});
    expect(result.eye).toBe('brown');
    expect(Math.max.apply(null,result.hair)).toBeLessThan(70);
    expect(result).toMatchObject({sameIdentity:true,sameHair:true,older:true,
      barber:{hair:'crop',beard:'none'},crown:'crown',wounded:true,
      profileInvalidates:true,unknownFallsBack:true,pure:true});
  });

test('portrait descriptor keys are normalized, deterministic, and state-pure',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s = FB.state, me = s.chars[s.player.charId];
      var stateBefore = JSON.stringify(s), rngBefore = FB.getRngState();
      function key(options) { return FB.characterVisualKey(s, me, options || {}); }
      function itemKind(kind, seed) {
        for (var id in FBDATA.items) {
          if (FBDATA.items[id].art && FBDATA.items[id].art.kind === kind) {
            return { ref:'fixture-' + kind, defId:id, visualSeed:seed || 17,
              quality:'well', motif:'fixture' };
          }
        }
        return null;
      }
      var base = key(), again = key();
      var original = {
        dyn:me.dyn,culture:me.culture,religion:me.religion,health:me.health,
        traits:me.traits.slice(),ails:me.ails && me.ails.slice()
      };
      var axes = {};
      me.dyn = 'Changed House'; axes.dynasty = key() !== base; me.dyn = original.dyn;
      me.culture = me.culture === 'nubian' ? 'norse' : 'nubian';
      axes.culture = key() !== base; me.culture = original.culture;
      var religions = Object.keys(FBDATA.religions);
      var otherFaith = religions.filter(function (id) {
        return FB.religionOf(id).group !== FB.religionOf(me.religion).group;
      })[0];
      if (otherFaith) { me.religion = otherFaith; axes.faith = key() !== base; }
      me.religion = original.religion;
      axes.age = key({ year:s.date.year + 1 }) !== base;
      axes.tier = key({ tier:7 }) !== key({ tier:0 });
      axes.profession = key({ profession:'monk' }) !== key({ profession:'soldier' });
      me.health = 3; axes.health = key() !== base; me.health = original.health;
      me.traits = []; var neutralTraitKey = key();
      me.traits = ['cruel']; axes.expression = key() !== neutralTraitKey;
      me.traits = ['diligent']; axes.unrelatedTrait = key() === neutralTraitKey;
      me.traits = ['scarred']; axes.scar = key() !== neutralTraitKey;
      me.traits = original.traits;
      delete me.ails; var unmarkedKey = key();
      me.ails = ['gash']; axes.ailment = key() !== unmarkedKey;
      if (original.ails) me.ails = original.ails; else delete me.ails;
      var boots = itemKind('boots',23), sword = itemKind('sword',29);
      var pendant = itemKind('pendant',37);
      var emptyBust = key({ loadout:{} });
      axes.bootsIgnoredByBust = key({ loadout:{ feet:boots } }) === emptyBust;
      axes.weaponIgnoredByBust = key({ loadout:{ rightHand:sword } }) === emptyBust;
      axes.neckIgnoredByBust = key({ loadout:{ neck:pendant } }) === emptyBust;
      var emptyFigure = key({ frame:'figure', loadout:{} });
      axes.bootsAffectFigure = key({ frame:'figure', loadout:{ feet:boots } }) !== emptyFigure;
      axes.weaponAffectsFigure = key({ frame:'figure', loadout:{ rightHand:sword } }) !== emptyFigure;
      axes.neckAffectsFigure = key({ frame:'figure', loadout:{ neck:pendant } }) !== emptyFigure;
      var canvas = document.createElement('canvas');canvas.width=128;canvas.height=144;
      FB.paintPortrait(canvas,me,s.date.year,{state:s,transparent:true});
      return { same:base === again, axes:axes,
        stateSame:stateBefore === JSON.stringify(s), rngSame:rngBefore === FB.getRngState() };
    })).toEqual({
      same:true,
      axes:{
        dynasty:true,culture:true,faith:true,age:true,tier:true,profession:true,
        health:true,expression:true,unrelatedTrait:true,scar:true,ailment:true,
        bootsIgnoredByBust:true,weaponIgnoredByBust:true,neckIgnoredByBust:true,
        bootsAffectFigure:true,weaponAffectsFigure:true,neckAffectsFigure:true
      },
      stateSame:true,
      rngSame:true
    });
  });

test('busts and figures are pixel-deterministic across appearance families',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=s.chars[s.player.charId],hashes={},faults=[];
      function pixelHash(canvas) {
        var data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        var hash=2166136261;
        for(var i=0;i<data.length;i+=4){
          hash^=data[i];hash=Math.imul(hash,16777619);
          hash^=data[i+1];hash=Math.imul(hash,16777619);
          hash^=data[i+2];hash=Math.imul(hash,16777619);
          hash^=data[i+3];hash=Math.imul(hash,16777619);
        }
        return hash>>>0;
      }
      function render(c,figure) {
        var canvas=document.createElement('canvas');
        canvas.width=figure?192:96;canvas.height=figure?360:108;
        if(figure)FB.paintPaperDoll(canvas,c,s,{loadout:{}});
        else FB.paintPortrait(canvas,c,s.date.year,{state:s,loadout:{}});
        return pixelHash(canvas);
      }
      var cultures=Object.keys(FBDATA.cultures);
      for(var i=0;i<cultures.length;i++){
        var c=JSON.parse(JSON.stringify(source));c.id='culture-'+cultures[i];
        c.name='Culture '+i;c.culture=cultures[i];
        try{hashes['culture-'+cultures[i]]=render(c,false);}catch(error){faults.push(cultures[i]+': '+error.message);}
      }
      var faithGroups={};
      Object.keys(FBDATA.religions).forEach(function(id){faithGroups[FB.religionOf(id).group]=id;});
      Object.keys(faithGroups).forEach(function(group){
        var c=JSON.parse(JSON.stringify(source));c.id='faith-'+group;c.name='Faith '+group;
        c.religion=faithGroups[group];
        try{hashes['faith-'+group]=render(c,false);}catch(error){faults.push(group+': '+error.message);}
      });
      var marked=JSON.parse(JSON.stringify(source));marked.id='marked';marked.name='Marked';
      marked.health=2;marked.traits=(marked.traits||[]).concat(['scarred','one_eyed']);
      marked.ails=['gash','bruises','head_wound'];
      var bustA=render(marked,false),bustB=render(marked,false);
      var figureA=render(marked,true),figureB=render(marked,true);
      return {faults:faults,allNonzero:Object.keys(hashes).every(function(key){return hashes[key]!==0;}),
        cultureCount:cultures.length,faithCount:Object.keys(faithGroups).length,
        bustSame:bustA===bustB,figureSame:figureA===figureB,bustDiffersFromFigure:bustA!==figureA};
    })).toEqual(expect.objectContaining({
      faults:[],allNonzero:true,bustSame:true,figureSame:true,bustDiffersFromFigure:true
    }));
  });

test('barber previews keep hair and facial-hair silhouettes deterministic and distinct',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=JSON.parse(JSON.stringify(s.chars[s.player.charId]));
      source.id='barber-portrait-fixture';source.name='Barber Portrait';
      source.sex='m';source.born=s.date.year-30;delete source.appearance;
      var stateBefore=JSON.stringify(s),rngBefore=JSON.stringify(FB.getRngState());
      var styles=['bowl','sweptBack','shoulderWaves','tiedBack','crownBraid'];
      function pixelHash(canvas) {
        var data=canvas.getContext('2d').getImageData(
          0,0,canvas.width,canvas.height).data;
        var hash=2166136261;
        for(var i=0;i<data.length;i+=4){
          hash^=data[i];hash=Math.imul(hash,16777619);
          hash^=data[i+1];hash=Math.imul(hash,16777619);
          hash^=data[i+2];hash=Math.imul(hash,16777619);
          hash^=data[i+3];hash=Math.imul(hash,16777619);
        }
        return hash>>>0;
      }
      function render(appearance,extra) {
        var canvas=document.createElement('canvas');canvas.width=192;canvas.height=216;
        var opts={state:s,appearance:appearance,suppressEquipment:true,
          suppressHeadwear:true};
        if(extra)Object.keys(extra).forEach(function(key){opts[key]=extra[key];});
        FB.paintPortrait(canvas,source,s.date.year,opts);
        return pixelHash(canvas);
      }
      var hashes={},keys={},colors={};
      styles.forEach(function(style){
        var appearance={hairStyle:style,beardKind:'long',beardCut:'forked'};
        hashes[style]=render(appearance);
        keys[style]=FB.characterVisualKey(s,source,{appearance:appearance,
          suppressEquipment:true,suppressHeadwear:true});
        colors[style]=JSON.stringify(FB.characterLook(
          source,s.date.year,s,{appearance:appearance}).hair);
      });
      var repeat=render({hairStyle:'crownBraid',beardKind:'long',beardCut:'forked'});
      var moustacheCuts=['moustache','moustachePencil','moustacheChevron',
        'moustacheHandlebar','moustacheWalrus','moustacheHorseshoe'];
      var moustacheHashes=moustacheCuts.map(function(cut){
        return render({hairStyle:'crop',beardKind:'short',beardCut:cut});
      });
      var moustacheLooks=moustacheCuts.map(function(cut){
        return FB.characterLook(source,s.date.year,s,{appearance:{hairStyle:'crop',
          beardKind:'short',beardCut:cut}}).beardCut;
      });
      var beardCuts=['beardNatural','beardSquare','beardSpade','beardForked',
        'beardGoatee','chinstrap','sideburns'];
      var beardHashes=beardCuts.map(function(cut){
        return render({hairStyle:'crop',beardKind:cut==='chinstrap'||
          cut==='sideburns'?'short':'full',beardCut:cut});
      });
      var cleanCanvas=document.createElement('canvas');
      cleanCanvas.width=192;cleanCanvas.height=216;
      FB.paintPortrait(cleanCanvas,source,s.date.year,{state:s,transparent:true,
        appearance:{hairStyle:'crop',beardKind:'none',beardCut:'natural'},
        suppressEquipment:true,suppressHeadwear:true});
      var strapCanvas=document.createElement('canvas');
      strapCanvas.width=192;strapCanvas.height=216;
      FB.paintPortrait(strapCanvas,source,s.date.year,{state:s,transparent:true,
        appearance:{hairStyle:'crop',beardKind:'short',beardCut:'chinstrap'},
        suppressEquipment:true,suppressHeadwear:true});
      var cleanPixels=cleanCanvas.getContext('2d').getImageData(0,0,192,216).data;
      var strapPixels=strapCanvas.getContext('2d').getImageData(0,0,192,216).data;
      var strapTop=216,outsidePixels=0;
      for(var p=0;p<strapPixels.length;p+=4){
        if(cleanPixels[p]!==strapPixels[p]||cleanPixels[p+1]!==strapPixels[p+1]||
            cleanPixels[p+2]!==strapPixels[p+2]||cleanPixels[p+3]!==strapPixels[p+3]){
          strapTop=Math.min(strapTop,Math.floor((p/4)/192));
          if(cleanPixels[p+3]===0&&strapPixels[p+3]>0)outsidePixels++;
        }
      }
      var bareBeard=render({hairStyle:'crop',beardKind:'full',
        beardCut:'beardNatural'});
      var beardAndMoustache=render({hairStyle:'crop',beardKind:'full',
        beardCut:'natural'});
      var cleanKey=FB.characterVisualKey(s,source,{appearance:{hairStyle:'crop',
        beardKind:'none',beardCut:'natural'}});
      var beardKey=FB.characterVisualKey(s,source,{appearance:{hairStyle:'crop',
        beardKind:'long',beardCut:'forked'}});
      var plain=JSON.parse(JSON.stringify(source));delete plain.appearance;
      var invalid=JSON.parse(JSON.stringify(source));
      invalid.appearance={hairStyle:'laser_spikes',beardKind:'enormous',beardCut:'rope'};
      var invalidFallback=FB.characterVisualKey(s,plain)===
        FB.characterVisualKey(s,invalid);
      var covered=FB.characterLook(source,s.date.year,s,{tier:7,loadout:{}});
      var uncovered=FB.characterLook(source,s.date.year,s,{tier:7,loadout:{},
        suppressHeadwear:true});
      var coveredKey=FB.characterVisualKey(s,source,{tier:7,loadout:{}});
      var uncoveredKey=FB.characterVisualKey(s,source,{tier:7,loadout:{},
        suppressHeadwear:true});
      var coveredHash=render({hairStyle:'crop',beardKind:'short',beardCut:'natural'},
        {tier:7,suppressHeadwear:false});
      var uncoveredHash=render({hairStyle:'crop',beardKind:'short',beardCut:'natural'},
        {tier:7,suppressHeadwear:true});
      return {
        allSilhouettes:styles.every(function(style){return hashes[style]!==0;}),
        uniqueSilhouettes:new Set(styles.map(function(style){return hashes[style];})).size,
        uniqueKeys:new Set(styles.map(function(style){return keys[style];})).size,
        deterministic:repeat===hashes.crownBraid,
        moustacheSilhouettes:new Set(moustacheHashes).size,
        moustacheDescriptors:new Set(moustacheLooks).size,
        beardSilhouettes:new Set(beardHashes).size,
        chinstrapStartsBelowMidface:strapTop>108,
        chinstrapOutsidePixels:outsidePixels,
        bareBeardDistinct:bareBeard!==beardAndMoustache,
        appearanceSensitive:cleanKey!==beardKey,
        invalidFallback:invalidFallback,
        headwearSuppressed:covered.headwear!=='none'&&uncovered.headwear==='none'&&
          coveredKey!==uncoveredKey&&coveredHash!==uncoveredHash,
        naturalColorPreserved:new Set(styles.map(function(style){return colors[style];})).size,
        statePure:stateBefore===JSON.stringify(s),
        rngPure:rngBefore===JSON.stringify(FB.getRngState())
      };
    })).toEqual({
      allSilhouettes:true,
      uniqueSilhouettes:5,
      uniqueKeys:5,
      deterministic:true,
      moustacheSilhouettes:6,
      moustacheDescriptors:6,
      beardSilhouettes:7,
      chinstrapStartsBelowMidface:true,
      chinstrapOutsidePixels:0,
      bareBeardDistinct:true,
      appearanceSensitive:true,
      invalidFallback:true,
      headwearSuppressed:true,
      naturalColorPreserved:1,
      statePure:true,
      rngPure:true
    });
  });

test('zoomed framing: bust head and figure body fill their frames',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId];
      function alphaMetrics(canvas) {
        var data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        var top=-1,bottom=-1,x,y,rowHas;
        for(y=0;y<canvas.height;y++){
          rowHas=false;
          for(x=0;x<canvas.width;x++){
            if(data[(y*canvas.width+x)*4+3]>0){rowHas=true;break;}
          }
          if(rowHas){if(top<0)top=y;bottom=y;}
        }
        var midWidth=0;
        for(y=Math.floor(canvas.height*.4);y<canvas.height*.6;y++){
          var count=0;
          for(x=0;x<canvas.width;x++){
            if(data[(y*canvas.width+x)*4+3]>0)count++;
          }
          if(count>midWidth)midWidth=count;
        }
        return {top:top/canvas.height,bottom:bottom/canvas.height,
          span:(bottom-top)/canvas.height,midWidth:midWidth/canvas.width};
      }
      var bust=document.createElement('canvas');bust.width=96;bust.height=108;
      FB.paintPortrait(bust,me,s.date.year,{state:s,transparent:true,loadout:{}});
      var figure=document.createElement('canvas');figure.width=192;figure.height=360;
      FB.paintPaperDoll(figure,me,s,{transparent:true,loadout:{}});
      var b=alphaMetrics(bust),f=alphaMetrics(figure);
      return {bustHeadWide:b.midWidth>=0.42,bustFillsBottom:b.bottom>=0.95,
        figureStartsHigh:f.top<=0.11,figureFillsFrame:f.span>=0.83};
    })).toEqual({bustHeadWide:true,bustFillsBottom:true,
      figureStartsHigh:true,figureFillsFrame:true});
  });

test('every bust faces forward: the face silhouette is centred whatever the identity',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId],worst=0,i;
      function offset(canvas) {
        var w=canvas.width,h=canvas.height,most=0,x,y,l,r;
        var data=canvas.getContext('2d').getImageData(0,0,w,h).data;
        for(y=Math.floor(h*.45);y<h*.6;y++){
          l=-1;r=-1;
          for(x=0;x<w;x++)if(data[(y*w+x)*4+3]>128){if(l<0)l=x;r=x;}
          if(l>=0)most=Math.max(most,Math.abs((l+r)/2-(w-1)/2));
        }
        return most;
      }
      // a turned or leaning head shifted this silhouette by up to 4px
      for(i=0;i<12;i++){
        var c=Object.assign({},me,{id:me.id+'facing'+i,name:'Facing'+i+' Probe',
          portraitName:'Facing'+i,sex:i%2?'f':'m',
          appearance:{hairStyle:'crop',beardKind:'none',beardCut:'natural'}});
        var cv=document.createElement('canvas');cv.width=192;cv.height=216;
        FB.paintPortrait(cv,c,s.date.year,{state:s,transparent:true,loadout:{}});
        worst=Math.max(worst,offset(cv));
      }
      return worst<=1;
    })).toBe(true);
  });

test('every active sovereign ruler paints through the normalized v2 path',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,faults=[],painted=0;
      FB.clearPortraitCache();
      Object.keys(s.realms).sort().forEach(function(rid){
        var realm=s.realms[rid];
        if(!realm||!realm.alive||rid==='player')return;
        var ruler=FB.realmRulerCharacterSnapshot(s,rid);
        if(!ruler){faults.push(rid+': missing ruler');return;}
        var canvas=document.createElement('canvas');canvas.width=30;canvas.height=36;
        try{FB.paintPortrait(canvas,ruler,s.date.year,{state:s});painted++;}
        catch(error){faults.push(rid+': '+error.message);}
      });
      var entries=FB.portraitCacheStats().entries;
      return {faults:faults,enough:painted>15,bounded:entries<=64,
        exactUntilCapacity:entries===Math.min(64,painted)};
    })).toEqual({faults:[],enough:true,bounded:true,exactUntilCapacity:true});
  });

test('compact atlas distinguishes target hits, atlas hits, misses, LRU, and states',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId];FB.clearPortraitCache();
      function canvas(){var c=document.createElement('canvas');c.width=72;c.height=82;return c;}
      var first=canvas();FB.paintPortrait(first,me,s.date.year,{state:s});
      var cold=FB.portraitCacheStats();
      FB.paintPortrait(first,me,s.date.year,{state:s});var target=FB.portraitCacheStats();
      var second=canvas();FB.paintPortrait(second,me,s.date.year,{state:s});var atlas=FB.portraitCacheStats();
      first.width=71;FB.paintPortrait(first,me,s.date.year,{state:s});var resized=FB.portraitCacheStats();
      for(var i=0;i<65;i++){
        var other=JSON.parse(JSON.stringify(me));other.id='atlas-'+i;other.name='Atlas '+i;
        FB.paintPortrait(canvas(),other,s.date.year,{state:s});
      }
      var full=FB.portraitCacheStats();
      FB.paintPortrait(canvas(),me,s.date.year,{state:s});
      var afterEvicted=FB.portraitCacheStats();
      var replacement=JSON.parse(JSON.stringify(s));
      var replacementMe=replacement.chars[replacement.player.charId];
      FB.paintPortrait(canvas(),replacementMe,replacement.date.year,{state:replacement});
      var reset=FB.portraitCacheStats();
      return {cold:cold,target:target,atlas:atlas,resized:resized,full:full,
        evicted:afterEvicted.entries===64&&afterEvicted.coldRenders===full.coldRenders+1,
        reset:reset};
    })).toEqual({
      cold:{entries:1,bytes:2867200,targetHits:0,atlasHits:0,coldRenders:1,queued:0},
      target:{entries:1,bytes:2867200,targetHits:1,atlasHits:0,coldRenders:1,queued:0},
      atlas:{entries:1,bytes:2867200,targetHits:1,atlasHits:1,coldRenders:1,queued:0},
      resized:{entries:1,bytes:2867200,targetHits:1,atlasHits:2,coldRenders:1,queued:0},
      full:expect.objectContaining({entries:64,bytes:2867200}),
      evicted:true,
      reset:{entries:1,bytes:2867200,targetHits:0,atlasHits:0,coldRenders:1,queued:0}
    });
  });

test('icon-sized faces use their own icon atlas tier, freed when the cache clears',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId],dpr=FB.portraitDpr;
      var gutter=Math.round(2*dpr)*2;
      var iconBytes=(Math.round(50*dpr)+gutter)*8*(Math.round(57*dpr)+gutter)*8*4;
      function canvas(w,h){var c=document.createElement('canvas');FB.sizeFaceCanvas(c,w,h);return c;}
      FB.clearPortraitCache();
      var base=FB.portraitCacheStats().bytes;
      var icon=canvas(30,34);FB.paintPortrait(icon,me,s.date.year,{state:s});
      var afterIcon=FB.portraitCacheStats();
      var bust=canvas(72,82);FB.paintPortrait(bust,me,s.date.year,{state:s});
      var afterBust=FB.portraitCacheStats();
      var again=canvas(30,34);FB.paintPortrait(again,me,s.date.year,{state:s});
      var row=canvas(44,50);FB.paintPortrait(row,me,s.date.year,{state:s});
      var afterHits=FB.portraitCacheStats();
      /* the icon is its own drawing, not the bust shrunk to the same size */
      var shrunk=canvas(30,34),sctx=shrunk.getContext('2d');
      sctx.imageSmoothingEnabled=true;
      if('imageSmoothingQuality' in sctx)sctx.imageSmoothingQuality='high';
      sctx.drawImage(bust,0,0,shrunk.width,shrunk.height);
      var root=document.createElement('div');
      root.innerHTML=FB.faceTag(me,34,40);document.body.appendChild(root);
      FB.paintFaces(root,s,{immediate:true});
      var direct=canvas(34,40);FB.paintPortrait(direct,me,s.date.year,{state:s});
      var facesMatch=root.firstChild.toDataURL()===direct.toDataURL();
      root.remove();
      FB.clearPortraitCache();
      var cleared=FB.portraitCacheStats();
      return {
        iconCold:afterIcon.entries===1&&afterIcon.coldRenders===1&&afterIcon.bytes===base+iconBytes,
        bustSeparate:afterBust.entries===2&&afterBust.coldRenders===2,
        iconHits:afterHits.coldRenders===2&&afterHits.atlasHits===2,
        sameIcon:again.toDataURL()===icon.toDataURL(),
        ownDrawing:shrunk.toDataURL()!==icon.toDataURL(),
        facesMatch:facesMatch,
        iconFreed:cleared.entries===0&&cleared.bytes===afterBust.bytes-iconBytes
      };
    })).toEqual({iconCold:true,bustSeparate:true,iconHits:true,sameIcon:true,
      ownDrawing:true,facesMatch:true,iconFreed:true});
  });

test('compact portrait pixels stay stable when neighboring atlas cells are painted',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId];
      function canvas() {
        const face = document.createElement('canvas');
        FB.sizeFaceCanvas(face, 64, 72);
        return face;
      }
      FB.clearPortraitCache();
      const first = canvas();
      FB.paintPortrait(first, me, s.date.year, { state:s });
      const original = first.toDataURL();
      for (let i = 0; i < 3; i++) {
        const other = Object.assign({}, me, { id:'portrait-neighbor-' + i, name:'Neighbor ' + i });
        FB.paintPortrait(canvas(), other, s.date.year, { state:s });
      }
      const reference = canvas();
      FB.paintPortrait(reference, me, s.date.year, { state:s });
      return { stable:first.toDataURL() === original,
        sameCharacter:reference.toDataURL() === original };
    })).toEqual({ stable:true, sameCharacter:true });
  });

test('cold face bursts group keys, discard stale waiters, and support immediate mode',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      return new Promise(function (resolve) {
        var s=FB.state,ids=Object.keys(s.chars).filter(function(id){return !s.chars[id].dead;}).slice(0,8);
        var root=document.createElement('div');document.body.appendChild(root);
        function add(id){var c=document.createElement('canvas');c.className='pface';c.dataset.cid=id;
          c.width=72;c.height=82;root.appendChild(c);return c;}
        FB.clearPortraitCache();add(ids[0]);var staleA=add(ids[1]);add(ids[1]);var staleB=add(ids[2]);
        FB.paintFaces(root,s);var queued=FB.portraitCacheStats();
        s.chars[ids[1]].name+=' Changed';
        staleB.remove();
        requestAnimationFrame(function(){requestAnimationFrame(function(){
          var afterStale=FB.portraitCacheStats();root.innerHTML='';FB.clearPortraitCache();
          add(ids[0]);add(ids[1]);add(ids[2]);FB.paintFaces(root,s);
          var replacement=JSON.parse(JSON.stringify(s));
          var replacementCanvas=document.createElement('canvas');replacementCanvas.width=72;replacementCanvas.height=82;
          FB.paintPortrait(replacementCanvas,replacement.chars[replacement.player.charId],
            replacement.date.year,{state:replacement});
          var stateCancelled=FB.portraitCacheStats().queued===0;
          root.innerHTML='';FB.clearPortraitCache();
          for(var i=0;i<ids.length;i++)add(ids[i]);
          FB.paintFaces(root,s,{immediate:true});var immediate=FB.portraitCacheStats();
          root.remove();resolve({queued:queued,afterStale:afterStale,immediate:immediate,
            stateCancelled:stateCancelled,staleCanvasUnstamped:!staleA._fbPortraitStamp});
        });});
      });
    })).toEqual({
      queued:expect.objectContaining({entries:1,coldRenders:1,queued:2}),
      afterStale:expect.objectContaining({entries:1,coldRenders:1,queued:0}),
      immediate:expect.objectContaining({entries:8,coldRenders:8,queued:0}),
      stateCancelled:true,
      staleCanvasUnstamped:true
    });
  });

test('Self and Kin retain portrait nodes and repaint visual-only item changes',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      return new Promise(function (resolve) {
        var s=FB.state,me=s.chars[s.player.charId];
        var defId=Object.keys(FBDATA.items).filter(function(id){
          return FBDATA.items[id].art&&FBDATA.items[id].art.kind==='helm'&&
            FBDATA.items[id].unique===false;
        })[0];
        var ref=FB.grantItem(s,defId,{visualSeed:101,quality:'well'});
        FB.equipItem(s,me.id,'head',ref);FB.ui.showTab('family',{history:false});
        var familyBefore=document.querySelector('#tab-family canvas.pface');
        FB.ui.refresh();requestAnimationFrame(function(){requestAnimationFrame(function(){
          var familyAfter=document.querySelector('#tab-family canvas.pface');
          FB.ui.showTab('char',{history:false});
          var selfBefore=document.querySelector('#tab-char canvas.pface');
          var stampBefore=selfBefore&&selfBefore._fbPortraitStamp;
          s.itemInstances[ref].visualSeed=202;
          FB.ui.refresh();requestAnimationFrame(function(){requestAnimationFrame(function(){
            var selfAfter=document.querySelector('#tab-char canvas.pface');
            resolve({familyPresent:!!familyBefore,selfSame:selfBefore===selfAfter,
              familySame:familyBefore===familyAfter,
              selfRepainted:!!stampBefore&&selfAfter._fbPortraitStamp!==stampBefore});
          });});
        });});
      });
    })).toEqual({familyPresent:true,selfSame:true,familySame:true,selfRepainted:true});
  });

test('full figures wear their gear, inset hand objects, and freeze snapshots',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId];
      var slots={crown:'head',helm:'head',jack:'body',boots:'feet',belt:'waist',
        pendant:'neck',relic:'neck',ring:'ring',sword:'rightHand',seax:'leftHand',
        spear:'rightHand',shield:'leftHand',book:'rightHand',picks:'rightHand',
        chest:'rightHand',generic:'rightHand'};
      function snapshot(kind,seed){
        for(var id in FBDATA.items)if((FBDATA.items[id].art&&FBDATA.items[id].art.kind||'generic')===kind)
          return {ref:'figure-'+kind,defId:id,visualSeed:seed,quality:'masterwork',motif:'fixture'};
        return null;
      }
      function hash(loadout){
        var canvas=document.createElement('canvas');canvas.width=192;canvas.height=360;
        FB.paintPaperDoll(canvas,me,s,{loadout:loadout});
        var data=canvas.getContext('2d').getImageData(0,0,192,360).data,h=2166136261;
        for(var i=0;i<data.length;i+=4){h^=data[i];h=Math.imul(h,16777619);
          h^=data[i+1];h=Math.imul(h,16777619);h^=data[i+2];h=Math.imul(h,16777619);}
        return h>>>0;
      }
      var fixtureGeneric='__portrait_v2_generic';
      FBDATA.items[fixtureGeneric]={name:'Fixture',slot:'hand',unique:true,value:0,fx:{},
        art:{kind:'generic',metals:['#abb2b3'],gems:['#c5a454']}};
      FB.clearPortraitCache();
      var base=hash({}),kinds={},missing=[];
      Object.keys(slots).forEach(function(kind){
        var snap=snapshot(kind,31+kind.length);if(!snap){missing.push(kind);return;}
        var loadout={};loadout[slots[kind]]=snap;
        kinds[kind]=hash(loadout)!==base;
      });
      /* a two-handed object in both hands draws once: the same single
         inset a lone right-hand grip shows */
      var spear2=snapshot('spear',88);
      var sharedOnce=!!spear2&&
        hash({leftHand:spear2,rightHand:spear2})===hash({rightHand:spear2});
      var frozen=snapshot('crown',909),loadout={head:frozen};
      var before=hash(loadout);s.player.loadouts[me.id]={head:snapshot('helm',1)};
      var after=hash(loadout);var stats=FB.portraitCacheStats();delete FBDATA.items[fixtureGeneric];
      return {missing:missing,
        allKindsDiffer:Object.keys(kinds).every(function(k){return kinds[k];}),
        sharedOnce:sharedOnce,
        frozen:before===after,figureEntries:stats.entries,queued:stats.queued};
    })).toEqual({missing:[],allKindsDiffer:true,sharedOnce:true,
      frozen:true,figureEntries:0,queued:0});
  });

test('new-game portrait work is bounded by visible UI, not world population',
  async function ({ page }) {
    await waitForUiRefresh(page);
    expect(await page.evaluate(function () {
      var stats=FB.portraitCacheStats();
      return {bounded:stats.coldRenders<Object.keys(FB.state.chars).length,
        entriesBounded:stats.entries<=64,queuedBounded:stats.queued<=128};
    })).toEqual({bounded:true,entriesBounded:true,queuedBounded:true});
  });

test('same-demographic identities stay visually distinct',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=s.chars[s.player.charId];
      function pixelHash(canvas) {
        var data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        var hash=2166136261;
        for(var i=0;i<data.length;i+=4){
          hash^=data[i];hash=Math.imul(hash,16777619);
          hash^=data[i+1];hash=Math.imul(hash,16777619);
          hash^=data[i+2];hash=Math.imul(hash,16777619);
          hash^=data[i+3];hash=Math.imul(hash,16777619);
        }
        return hash>>>0;
      }
      var muslimReligion=Object.keys(FBDATA.religions).filter(function(id){
        return FB.religionOf(id).group==='muslim';
      })[0];
      function pool(label,mutate) {
        var seen={},axes={beardCut:{},eyeShape:{},browKind:{},noseKind:{},
          hairStyle:{},headwearVariant:{}};
        var distinct=true,i;
        for(i=0;i<12;i++){
          var c=JSON.parse(JSON.stringify(source));
          c.id=label+'-'+i;c.name=label+' '+i;
          c.sex='m';c.born=s.date.year-34;c.dyn='One House';
          c.traits=[];delete c.ails;c.health=8;
          if(mutate)mutate(c);
          var canvas=document.createElement('canvas');canvas.width=96;canvas.height=108;
          FB.paintPortrait(canvas,c,s.date.year,{state:s,tier:4,loadout:{}});
          var hash=pixelHash(canvas);
          if(seen[hash])distinct=false;
          seen[hash]=true;
          var look=FB.characterLook(c,s.date.year,s,{tier:4,loadout:{}});
          axes.beardCut[look.beardCut]=true;axes.eyeShape[look.eyeShape]=true;
          axes.browKind[look.browKind]=true;axes.noseKind[look.noseKind]=true;
          axes.hairStyle[look.hairStyle]=true;
          axes.headwearVariant[look.headwearVariant]=true;
        }
        var varied=Object.keys(axes).filter(function(axis){
          return Object.keys(axes[axis]).length>1;
        });
        return {distinct:distinct,variedAxes:varied.length};
      }
      var base=pool('distinct',null);
      var court=pool('emir',function(c){
        c.culture='arabic';
        if(muslimReligion)c.religion=muslimReligion;
      });
      return {baseDistinct:base.distinct,baseVaried:base.variedAxes>=3,
        courtDistinct:court.distinct,courtVaried:court.variedAxes>=2};
    })).toEqual({baseDistinct:true,baseVaried:true,
      courtDistinct:true,courtVaried:true});
  });

test('face-framing headwear leaves the eyes readable',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=s.chars[s.player.charId];
      function findCovered() {
        for(var i=0;i<60;i++){
          var c=JSON.parse(JSON.stringify(source));
          c.id='veiled-'+i;c.name='Veiled '+i;
          c.sex='f';c.born=s.date.year-52;c.traits=[];delete c.ails;c.health=8;
          var look=FB.characterLook(c,s.date.year,s,{tier:2,loadout:{}});
          if(look.headwear==='wimple'||look.headwear==='veil'||
            look.headwear==='kerchief'||look.headwear==='maphorion'){
            return {c:c,look:look};
          }
        }
        return null;
      }
      var found=findCovered();
      if(!found)return {found:false};
      var canvas=document.createElement('canvas');canvas.width=96;canvas.height=108;
      FB.paintPortrait(canvas,found.c,s.date.year,{state:s,tier:2,loadout:{}});
      var data=canvas.getContext('2d').getImageData(0,0,96,108).data;
      /* the iris, lashes, and nostrils guarantee dark ink inside the
         face box; an opaque linen blob over the face has none */
      var dark=0,x,y;
      for(y=42;y<72;y++){
        for(x=30;x<66;x++){
          var at=(y*96+x)*4;
          if(data[at]+data[at+1]+data[at+2]<210)dark++;
        }
      }
      return {found:true,covers:found.look.coversHair===true,
        eyesReadable:dark>0};
    })).toEqual({found:true,covers:true,eyesReadable:true});
  });

test('bandaged wounds dress over the hair and headwear pass',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=s.chars[s.player.charId];
      var c=JSON.parse(JSON.stringify(source));
      c.id='dressed';c.name='Dressed';c.sex='m';c.born=s.date.year-30;
      c.traits=[];c.health=8;c.ails=['head_wound'];
      var canvas=document.createElement('canvas');canvas.width=96;canvas.height=108;
      FB.paintPortrait(canvas,c,s.date.year,{state:s,tier:4,loadout:{}});
      var data=canvas.getContext('2d').getImageData(0,0,96,108).data;
      /* the linen strip or wrap sits in the upper face band */
      var linen=0,x,y;
      for(y=24;y<56;y++){
        for(x=22;x<74;x++){
          var at=(y*96+x)*4;
          if(data[at]>195&&data[at+1]>185&&data[at+2]>150&&
            data[at]-data[at+2]<62)linen++;
        }
      }
      return {dressed:linen>8};
    })).toEqual({dressed:true});
  });

test('equipped crowns and helms render through the wardrobe constructions',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=s.chars[s.player.charId];
      function itemKind(kind) {
        for(var id in FBDATA.items){
          if(FBDATA.items[id].art&&FBDATA.items[id].art.kind===kind){
            return {ref:'fixture-'+kind,defId:id,visualSeed:11,
              quality:'well',motif:''};
          }
        }
        return null;
      }
      var helm=itemKind('helm'),crown=itemKind('crown');
      if(!helm||!crown)return {present:false};
      var c=JSON.parse(JSON.stringify(source));
      c.id='helmed';c.name='Helmed';c.sex='m';c.born=s.date.year-30;
      c.traits=[];delete c.ails;c.health=8;
      function render(loadout) {
        var canvas=document.createElement('canvas');
        canvas.width=96;canvas.height=108;
        FB.paintPortrait(canvas,c,s.date.year,{state:s,tier:2,loadout:loadout});
        return canvas.getContext('2d').getImageData(0,0,96,108).data;
      }
      var helmed=render({head:helm});
      /* the helm construction seats on the skull and reaches the brow,
         so the scalp band reads as metal, not skin or a floating cap */
      var metal=0,x,y,at;
      for(y=36;y<46;y++){
        for(x=40;x<56;x++){
          at=(y*96+x)*4;
          if(Math.abs(helmed[at]-helmed[at+2])<32)metal++;
        }
      }
      var crowned=render({head:crown});
      /* the crown construction is a warm metal rim at the hairline */
      var gold=0;
      for(y=28;y<52;y++){
        for(x=26;x<70;x++){
          at=(y*96+x)*4;
          if(crowned[at]>190&&crowned[at]-crowned[at+2]>110)gold++;
        }
      }
      return {present:true,metalScalp:metal>120,goldRim:gold>12};
    })).toEqual({present:true,metalScalp:true,goldRim:true});
  });

test('long-headed busts keep their shoulders in frame',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,source=s.chars[s.player.charId];
      var worst=null,i;
      /* the longest projected face in a deterministic pool is the one
         that used to push its chin and shoulders out of the frame */
      for(i=0;i<24;i++){
        var c=JSON.parse(JSON.stringify(source));
        c.id='long-'+i;c.name='Long '+i;c.sex='m';c.born=s.date.year-72;
        c.traits=[];delete c.ails;c.health=8;
        var look=FB.characterLook(c,s.date.year,s,{tier:2,loadout:{}});
        var length=look.faceWidth*(1+look.chin);
        if(!worst||length>worst.length)worst={c:c,length:length};
      }
      var canvas=document.createElement('canvas');
      canvas.width=96;canvas.height=108;
      FB.paintPortrait(canvas,worst.c,s.date.year,
        {state:s,tier:2,transparent:true,loadout:{}});
      var data=canvas.getContext('2d').getImageData(0,0,96,108).data;
      var count=0,x;
      for(x=0;x<96;x++){
        if(data[(103*96+x)*4+3]>0)count++;
      }
      return {shoulders:count/96>=.5};
    })).toEqual({shoulders:true});
  });

test('portrait backing stores scale by the capped device pixel ratio',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var raw=Math.min(window.devicePixelRatio||1,2);if(!(raw>=1))raw=1;
      var dpr=FB.portraitDpr;
      var s=FB.state,me=s.chars[s.player.charId];
      var host=document.createElement('div');
      host.innerHTML=FB.faceTag(me,44,50);
      var face=host.firstChild,tb=document.getElementById('tb-portrait');
      var probe=document.createElement('canvas');
      FB.sizeFaceCanvas(probe,72,82);
      FB.clearPortraitCache();
      FB.paintPortrait(probe,me,s.date.year,{state:s});
      var stats=FB.portraitCacheStats();
      var gutter=Math.round(2*dpr)*2;
      var atlasW=(Math.round(96*dpr)+gutter)*8,atlasH=(Math.round(108*dpr)+gutter)*8;
      return {
        dprClamped:dpr===raw,
        faceBacking:face.width===Math.round(44*dpr)&&face.height===Math.round(50*dpr),
        faceCss:face.style.width==='44px'&&face.style.height==='50px',
        probeBacking:probe.width===Math.round(72*dpr)&&probe.height===Math.round(82*dpr),
        probeCss:probe.style.width==='72px'&&probe.style.height==='82px',
        topbarBacking:tb.width===Math.round(30*dpr)&&tb.height===Math.round(34*dpr),
        topbarCss:tb.style.width==='30px'&&tb.style.height==='34px',
        probeCompact:stats.entries===1&&stats.coldRenders===1,
        atlasBytes:stats.bytes===atlasW*atlasH*4
      };
    })).toEqual({
      dprClamped:true,faceBacking:true,faceCss:true,probeBacking:true,probeCss:true,
      topbarBacking:true,topbarCss:true,probeCompact:true,atlasBytes:true
    });
  });

test('high-DPI contexts double portrait backing stores and cap at 2x',
  async function ({ browser }, testInfo) {
    async function probe(deviceScaleFactor) {
      const context = await browser.newContext({ deviceScaleFactor });
      try {
        const hidpi = await context.newPage();
        await openTitle(hidpi, testInfo);
        return await hidpi.evaluate(function () {
          var host=document.createElement('div');
          host.innerHTML=FB.faceTag({id:'hidpi-probe'},44,50);
          var face=host.firstChild,tb=document.getElementById('tb-portrait');
          return {
            dpr:FB.portraitDpr,
            face:[face.width,face.height,face.style.width,face.style.height],
            topbar:[tb.width,tb.height,tb.style.width,tb.style.height]
          };
        });
      } finally { await context.close(); }
    }
    expect(await probe(2)).toEqual({
      dpr:2,
      face:[88,100,'44px','50px'],
      topbar:[60,68,'30px','34px']
    });
    /* past 2x the cap holds the memory ceiling */
    expect((await probe(3)).dpr).toBe(2);
  });

test('the figure card stages darker than the bust with its halo behind the head',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId];
      var bust=document.createElement('canvas');bust.width=96;bust.height=108;
      FB.paintPortrait(bust,me,s.date.year,{state:s});
      var fig=document.createElement('canvas');fig.width=192;fig.height=360;
      FB.paintPaperDoll(fig,me,s,{loadout:{}});
      function lum(canvas,x,y){
        var p=canvas.getContext('2d').getImageData(x,y,1,1).data;
        return p[0]+p[1]+p[2];
      }
      return {
        /* corner probes sit in the headroom band both frames keep clear */
        darkerTop:lum(fig,1,1)<lum(bust,1,1),
        darkerBottom:lum(fig,1,358)<lum(bust,1,106),
        /* same row, so the vertical gradient cancels: only the halo,
           centred over the head, can make the middle brighter */
        haloBehindHead:lum(fig,96,10)>lum(fig,4,10)
      };
    })).toEqual({darkerTop:true,darkerBottom:true,haloBehindHead:true});
  });

test('standing figures keep a staged margin inside the card',
  async function ({ page }) {
    expect(await page.evaluate(function () {
      var s=FB.state,me=s.chars[s.player.charId];
      var canvas=document.createElement('canvas');canvas.width=192;canvas.height=360;
      FB.paintPaperDoll(canvas,me,s,{loadout:{},transparent:true});
      var data=canvas.getContext('2d').getImageData(0,0,192,360).data;
      var top=-1,bottom=-1,x,y;
      for(y=0;y<360&&top<0;y++)for(x=0;x<192;x++)
        if(data[(y*192+x)*4+3]>0){top=y;break;}
      for(y=359;y>=0&&bottom<0;y--)for(x=0;x<192;x++)
        if(data[(y*192+x)*4+3]>0){bottom=y;break;}
      var frac=(bottom-top+1)/360;
      /* the fit targets ~92% of the card: filled edge-to-edge reads
         oversized beside the staged reference, under .85 reads lost */
      return {spans:frac>=.85&&frac<=.94,plantedLow:bottom>=345,painted:top>=0};
    })).toEqual({spans:true,plantedLow:true,painted:true});
  });
