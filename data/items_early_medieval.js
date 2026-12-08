/* Early medieval items. Definitions use the FBDATA.items schema
   (data/map_data.js) and join that catalogue here, before data/markets.js
   assigns market baskets. Keep each definition a literal object so the
   translation extractor can read it. An id that already exists is an error,
   never a replacement. */
window.FBDATA = window.FBDATA || {};

/* Pieces for the eighth and ninth centuries. None is common, so everyday gear
   stays the same everywhere. Years and places limit fresh copies only; owned
   pieces stay usable. */
FBDATA.items_early_medieval = {
  /* regional goods */
  ulfberht_sword: { name:'Ulfberht Sword', icon:'⚔', rarity:'fine', value:130,
    yearMin:800, yearMax:1100, cultures:['frankish', 'german'],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.02, prestige:0.5 }, qualityFx:{ battle:0.005 },
    art:{ kind:'sword', metals:['#c2cacb','#a9b3b8'], grips:['#4a2e22','#2c2a33'], gems:['#9aa4ac'], pattern:'inlaid' },
    desc:'A blade with the name Ulfberht set into the steel, most likely from the Frankish lands. Traders carried such swords far to the north.' },
  winged_spear: { name:'Winged Spear', icon:'🔱', rarity:'fine', value:45,
    yearMin:750, yearMax:1000, cultures:['frankish', 'german'],
    unique:false, slot:'hand', grip:2, ageMin:14, fx:{ mar:1, battle:0.04 }, qualityFx:{ battle:0.01 },
    art:{ kind:'spear', woods:['#7a5632','#5c3f27'], metals:['#b6bec0','#cfd4d2'], wings:true },
    desc:'A stout spear with two small wings below the iron head, a form known in the Frankish lands and beyond.' },
  frankish_spurs: { name:'Frankish Riding Spurs', icon:'🥾', rarity:'fine', value:40,
    yearMin:700, yearMax:1000, cultures:['frankish', 'german'],
    unique:false, slot:'feet', ageMin:12, fx:{ mar:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'boots', leathers:['#4a3021','#35251b'], metals:['#aab1b0','#b79a55'], spurs:true },
    desc:'Pointed spurs strapped over a rider’s shoes. A horse answers them sooner than it answers shouting.' },
  khazar_belt: { name:'Khazar Belt Set', icon:'➰', rarity:'fine', value:55,
    yearMin:700, yearMax:1000, cultures:['khazar'],
    unique:false, slot:'waist', ageMin:12, fx:{ mar:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'belt', leathers:['#3d281c','#2b211b'], metals:['#c9ced0','#cbb06a'], gems:['#d8d3bc','#c8a04a'] },
    desc:'A leather belt set with cast metal mounts and hanging straps. Among steppe horsemen it shows a warrior’s standing.' },
  irish_ring_brooch: { name:'Irish Ring Brooch', icon:'⭕', rarity:'fine', value:55,
    yearMin:700, yearMax:900, cultures:['gaelic'],
    unique:false, slot:'neck', fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', metals:['#c3c8c6','#c9a94f'], gems:['#c8862e','#2f5e83'] },
    desc:'A cloak pin with a closed ring and two broad worked ends, in the Irish fashion.' },
  cordovan_shoes: { name:'Córdoban Leather Shoes', icon:'👢', rarity:'fine', value:40,
    yearMin:756, cultures:['andalusi'],
    unique:false, slot:'feet', fx:{ dip:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'boots', leathers:['#8e2f2a','#cfc3a8'] },
    desc:'Soft sheepskin dressed in the manner of Córdoba, left white or dyed red.' },
  abbasid_lustre_dish: { name:'Abbasid Lustre Dish', icon:'🏺', rarity:'fine', value:55,
    yearMin:800, yearMax:1000,
    madeIn:[{ applicability:{ countyIds:['basra', 'baghdad'] } }],
    unique:false, slot:'hand', ageMin:6, fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'vessel', metals:['#c79a3e','#a8702f'], trims:['#6e3b22','#43602f'] },
    desc:'A glazed dish from Iraq, painted so that it gleams like metal. Guests notice it before the food.' },
  paper_notebook: { name:'Paper Notebook', icon:'📓', rarity:'fine', value:35,
    madeIn:[
      { applicability:{ cultures:['arabic', 'persian'], yearMin:795 } },
      { applicability:{ cultures:['andalusi'], yearMin:1150 } }
    ],
    unique:false, slot:'hand', ageMin:6, fx:{ lea:1, ste:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#6d5336','#4c4a3a'], pages:['#e6dfc6','#d9d0b2'] },
    desc:'Sewn gatherings of paper for accounts, lessons, and drafts. It costs less than parchment.' },

  /* regional treasures, one of each */
  lindisfarne_gospels: { name:'Lindisfarne Gospels', icon:'📖', rarity:'famed', value:200,
    yearMin:721,
    treasure:{ countyIds:['york', 'scarborough', 'bamburgh', 'durham', 'carlisle', 'lancaster'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:6, fx:{ piety:2, lea:1 },
    art:{ kind:'book', covers:['#7a3b2e'], pages:['#e8dcb2'], gems:['#2f5e83'] },
    desc:'A great Gospel book made at Lindisfarne in Northumbria. A later note names Bishop Eadfrith as its writer.' },
  tara_brooch: { name:'Tara Brooch', icon:'⭕', rarity:'famed', value:190,
    yearMin:700,
    treasure:{ cultures:['gaelic'] },
    unique:true, slot:'neck', fx:{ prestige:2, dip:1 },
    art:{ kind:'brooch', metals:['#d6b650'], gems:['#c8862e'] },
    desc:'Irish metalwork in gilded silver, with amber and glass, finely worked on both faces. The name by which it is now known was given long after, and ties it to no king.' },
  tassilo_chalice: { name:'Tassilo Chalice', icon:'🏺', rarity:'famed', value:180,
    yearMin:780,
    treasure:{ countyIds:['salzburg', 'regensburg', 'passau', 'linz', 'munich'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:6, fx:{ piety:2, prestige:0.5 },
    art:{ kind:'vessel', metals:['#c79c45'], trims:['#d8d9d2'], stem:true },
    desc:'An altar chalice of gilded copper, inscribed with the names of Duke Tassilo of Bavaria and his wife Liutpirc.' },
  godescalc_evangelistary: { name:'Godescalc Evangelistary', icon:'📜', rarity:'famed', value:200,
    yearMin:783,
    treasure:{ countyIds:['aachen', 'toulouse'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:6, fx:{ lea:2, piety:1, prestige:0.5 },
    art:{ kind:'book', covers:['#52306a'], pages:['#6e4a7e'], gems:['#d6b044'] },
    desc:'Gospel readings in gold and silver on purple parchment, written by Godescalc for Charlemagne and Queen Hildegard.' },
  khwarizmi_tables: { name:'Al-Khwarizmi’s Star Tables', icon:'🌠', rarity:'famed', value:160,
    yearMin:820,
    treasure:{ countyIds:['baghdad'] },
    unique:true, slot:'hand', ageMin:10, fx:{ lea:2, ste:1 },
    art:{ kind:'book', covers:['#1f3a52'], pages:['#e6dfc6'], gems:['#c8a04a'] },
    desc:'A copy of the astronomical tables al-Khwarizmi drew up in Baghdad, drawing on Indian methods.' },
  kindi_treatise: { name:'Al-Kindi’s Treatise on Deciphering', icon:'📜', rarity:'fine', value:60,
    yearMin:850,
    treasure:{ countyIds:['baghdad'] },
    unique:true, slot:'hand', ageMin:10, fx:{ int:2 },
    art:{ kind:'book', covers:['#3c3226'], pages:['#e6dfc6'] },
    desc:'The scholar al-Kindi sets out how to read a hidden message by counting how often each letter appears.' }
};

(function () {
  'use strict';
  Object.keys(FBDATA.items_early_medieval).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate early medieval item: ' + id);
    FBDATA.items[id] = FBDATA.items_early_medieval[id];
  });
})();
