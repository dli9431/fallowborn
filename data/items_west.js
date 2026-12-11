/* Items, West: culture-typical gear and objects of the West cultures.
   Definitions use the FBDATA.items schema (data/map_data.js) and join that
   catalogue here, before data/markets.js assigns market baskets. Keep each
   definition a literal object so the translation extractor can read it. An
   id that already exists is an error, never a replacement. */
window.FBDATA = window.FBDATA || {};

/* Arms, jewellery, devotional and household pieces of the Latin West and the
   North that the period files lack. All are fine goods, never common, so the
   everyday gear of every start stays the same. Each has a first year of
   making; years and places limit fresh copies only, and owned pieces stay
   usable, wearable and sellable anywhere. */
FBDATA.items_west = {
  /* fifth to eighth centuries */
  angon: { name:'Angon', icon:'🔱', rarity:'fine', value:35,
    yearMin:450, yearMax:700,
    madeIn:[
      { applicability:{ cultures:['frankish', 'german'] } },
      { applicability:{ countyIds:['ghent', 'bruges', 'arras', 'amiens', 'boulogne', 'st_quentin', 'reims', 'cologne', 'aachen', 'liege', 'trier', 'luxembourg'] } }
    ],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'spear', woods:['#6b4a2b','#5c3f27'], metals:['#8f9696','#a9b0b0'] },
    desc:'A throwing spear with a long iron neck and a barbed head. Once it bites a shield, the shield is hard to use.' },
  claw_beaker: { name:'Claw Beaker', icon:'🍷', rarity:'fine', value:40,
    yearMin:450, yearMax:700,
    madeIn:[
      { applicability:{ cultures:['frankish', 'german'] } },
      { applicability:{ countyIds:['cologne', 'trier', 'mainz', 'worms', 'canterbury', 'rochester', 'london'] } }
    ],
    unique:false, slot:'hand', ageMin:6, fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'vessel', metals:['#a9c4a0','#9fb98e'], trims:['#7ea47a','#c9d8b8'] },
    desc:'A pale green glass beaker with hollow claws drawn out of its sides, from the glassworks of the Rhineland.' },
  square_headed_brooch: { name:'Square-headed Brooch', icon:'⭕', rarity:'fine', value:50,
    yearMin:480, yearMax:600,
    madeIn:[{ applicability:{ countyIds:['canterbury', 'rochester', 'chichester', 'lewes', 'london', 'colchester', 'northampton', 'bedford', 'tamworth', 'derby', 'nottingham', 'leicester', 'lincoln', 'stamford', 'norwich', 'ipswich', 'cambridge', 'winchester', 'salisbury', 'bamburgh', 'durham', 'york', 'scarborough'] } }],
    unique:false, slot:'neck', fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', metals:['#d1ad47','#c9ced0'], gems:['#8c2a2a','#2f5e83'] },
    desc:'A large gilt brooch with a square head and a long foot, cast with beasts. English women wore it at the shoulder.' },
  hanging_bowl: { name:'Hanging Bowl', icon:'🥣', rarity:'fine', value:50,
    yearMin:450, yearMax:700,
    madeIn:[
      { applicability:{ cultures:['brezhon', 'gaelic'] } },
      { applicability:{ countyIds:['gwynedd', 'powys', 'cardigan', 'carmarthen', 'cardiff', 'cornwall', 'glasgow', 'dumbarton', 'whithorn'] } }
    ],
    unique:false, slot:'hand', ageMin:6, fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'vessel', metals:['#a8803e','#b38d4a'], trims:['#a8322b','#d6b044'] },
    desc:'A thin bronze bowl hung from three hooks set in enamelled plates, made by British and Irish smiths and found in rich English graves.' },
  inlaid_plate_buckle: { name:'Inlaid Plate Buckle', icon:'➰', rarity:'fine', value:40,
    yearMin:600, yearMax:720,
    madeIn:[
      { applicability:{ cultures:['frankish', 'german'] } },
      { applicability:{ countyIds:['geneva', 'lyon', 'besancon', 'dijon', 'basel', 'konstanz', 'trier', 'cologne'] } }
    ],
    unique:false, slot:'waist', ageMin:12, fx:{ mar:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'belt', leathers:['#4a3021','#3a2a20'], metals:['#6f7477','#5f6466'], gems:['#c9ced0','#b79a55'] },
    desc:'A broad iron buckle and plate inlaid with silver and brass wire in knots and beasts, closing a belt in the Frankish lands.' },
  northern_drinking_horn: { name:'Drinking Horn', icon:'📯', rarity:'fine', value:35,
    yearMin:450, yearMax:1100,
    cultures:['english', 'norse', 'german', 'frankish', 'saxon_476', 'frisian_476', 'north_germanic_476', 'elbegermanic_476'],
    unique:false, slot:'hand', ageMin:12, fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'horn', stones:['#5b4a36','#7a6446'], metals:['#c9ced0','#d1ad47'] },
    desc:'A cow’s horn with a silver rim and tip. A lord fills it for his guests, and a guest drains it.' },
  house_shrine: { name:'House-shaped Shrine', icon:'⛪', rarity:'fine', value:60,
    yearMin:650, yearMax:900,
    madeIn:[{ applicability:{ cultures:['gaelic', 'english', 'brezhon'], religionGroups:['christian'] } }],
    unique:false, slot:'hand', ageMin:6, fx:{ piety:1, prestige:0.5 }, qualityFx:{ piety:0.5 },
    art:{ kind:'reliquary', metals:['#c8a04a','#c9ced0'], woods:['#5c3f27','#4a3021'], gems:['#a8322b','#2f5e83'] },
    desc:'A small wooden box shaped like a roofed house and covered in worked metal, made to hold relics and carried on a strap.' },

  /* ninth to eleventh centuries */
  trefoil_brooch: { name:'Trefoil Brooch', icon:'☘', rarity:'fine', value:40,
    yearMin:850, yearMax:1000, cultures:['norse'],
    unique:false, slot:'neck', fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', metals:['#b08a48','#c9a94f'], gems:['#9aa4ac','#c8862e'] },
    desc:'A three-lobed brooch for a woman’s cloak. Northern smiths took the shape from Frankish sword-belt mounts.' },
  twisted_neck_ring: { name:'Twisted Neck Ring', icon:'⭕', rarity:'fine', value:50,
    yearMin:850, yearMax:1050, cultures:['norse'],
    unique:false, slot:'neck', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'torc', metals:['#c9ced0','#b5bcbf'] },
    desc:'Rods of silver twisted into a heavy ring for the neck. It shows wealth, and it can be cut up to pay a debt.' },
  long_seax: { name:'Long Seax', icon:'🔪', rarity:'fine', value:45,
    yearMin:850, yearMax:1050, cultures:['english'],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'seax', metals:['#bfc7c9','#a9b3b8'], grips:['#3a2a20','#5a351d'], gems:['#c8a04a'], pattern:'inlaid' },
    desc:'A long single-edged blade with an angled back, its sides inlaid with patterns in other metals.' },
  spectacle_helmet: { name:'Spectacle Helmet', icon:'⛑', rarity:'fine', value:60,
    yearMin:900, yearMax:1050, cultures:['norse'],
    unique:false, slot:'head', ageMin:14, fx:{ battle:0.02, prestige:0.5 }, qualityFx:{ battle:0.005 },
    art:{ kind:'ridgeHelm', metals:['#7c8282','#8f9696'], mask:true },
    desc:'An iron cap with a guard around the eyes and nose. The one whole helmet of the kind from the Viking age was found at Gjermundbu in Norway.' },

  /* twelfth to fourteenth centuries */
  irish_axe: { name:'Irish Axe', icon:'🪓', rarity:'fine', value:40,
    yearMin:1100, cultures:['gaelic'],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'axe', woods:['#6b4a2b','#5c3f27'], metals:['#aab1b0','#c3cbcb'] },
    desc:'A broad axe on a long haft. Gerald of Wales wrote that the Irish carried one in hand as others carry a staff.' },
  welsh_elm_bow: { name:'Welsh Elm Bow', icon:'🏹', rarity:'fine', value:40,
    yearMin:1150,
    madeIn:[{ applicability:{ countyIds:['gwynedd', 'powys', 'cardigan', 'carmarthen', 'cardiff'] } }],
    unique:false, slot:'hand', grip:2, ageMin:14, fx:{ mar:1, battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'bow', woods:['#8a6a44','#7a5a38'], trims:['#d8cfae','#b8a882'] },
    desc:'A rough, unpolished bow of wild elm. Gerald of Wales tells of Welsh arrows that went through an oak door four fingers thick.' },
  azcona: { name:'Azcona', icon:'🔱', rarity:'fine', value:30,
    yearMin:1200, cultures:['iberian', 'basque'],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'spear', woods:['#7a5632','#8a663d'], metals:['#aeb6b6','#c3cbcb'] },
    desc:'A short throwing spear of the Iberian frontier. The light raiders called almogàvers carried two of them and a knife.' },
  canterbury_ampulla: { name:'Canterbury Ampulla', icon:'🏺', rarity:'fine', value:18,
    yearMin:1171, trade:'none',
    madeIn:[{ applicability:{ countyIds:['canterbury'], religionGroups:['christian'] } }],
    unique:false, slot:'neck', fx:{ piety:0.5 }, qualityFx:{ piety:0.5 },
    art:{ kind:'pendant', metals:['#8e9294','#a3a6a4'], cords:['#4a3021','#6b4930'], drop:true },
    desc:'A little lead flask on a cord, filled at Canterbury with water said to hold a trace of Saint Thomas’s blood.' },
  paternoster_beads: { name:'Paternoster Beads', icon:'📿', rarity:'fine', value:25,
    yearMin:1250, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    madeIn:[{ applicability:{ religionGroups:['christian'] } }],
    unique:false, slot:'neck', fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'prayerBeads', metals:['#c8a04a','#b89042'], stones:['#c9a46a','#8a5a3a'], gems:['#a8322b','#2f5e83'] },
    desc:'A string of beads for counting prayers. In Paris the makers of such strings kept guilds of their own.' },
  maple_mazer: { name:'Mazer', icon:'🥣', rarity:'fine', value:40,
    yearMin:1300, cultures:['english'],
    unique:false, slot:'hand', ageMin:6, fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'vessel', metals:['#a0703f','#8a5f36'], trims:['#d6bd7a','#c9ced0'] },
    desc:'A wide drinking bowl turned from spotted maple and bound at the rim with gilt silver. It is passed around the table.' },
  archaic_maiolica_jug: { name:'Maiolica Jug', icon:'🏺', rarity:'fine', value:35,
    yearMin:1250, cultures:['italian'],
    unique:false, slot:'hand', ageMin:6, fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'ewer', stones:['#ece4cc','#e2d8bb'], metals:['#5a3a24','#6e4a2c'], trims:['#3f6b3a','#4c7a40'] },
    desc:'A jug of white tin glaze painted in copper green and manganese brown, from the potters of the Italian towns.' },
  house_wedding_ring: { name:'Jewish Wedding Ring', icon:'💍', rarity:'fine', value:45,
    yearMin:1300,
    madeIn:[{ applicability:{ countyIds:['erfurt', 'mainz', 'worms', 'cologne', 'regensburg'] } }],
    unique:false, slot:'ring', fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'ring', metals:['#d1ad47','#e0c060'], gems:['#2f5e83','#3f6b3a'] },
    desc:'A gold ring crowned by a tiny house and the words mazal tov, made for Jewish weddings in the German towns.' },
  festival_prayer_book: { name:'Festival Prayer Book', icon:'📖', rarity:'fine', value:45,
    yearMin:1250,
    madeIn:[{ applicability:{ countyIds:['mainz', 'worms', 'cologne', 'regensburg', 'erfurt'] } }],
    unique:false, slot:'hand', ageMin:6, fx:{ piety:1, lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#5a3a24','#3f4a5e'], pages:['#e6dcbc','#d9cda8'], gems:['#c8a04a'] },
    desc:'A large Hebrew book of prayers for the holy days, written and painted for a Rhineland community.' },
  /* ----- Figures and garments: West worn garments ----- */
  /* ----- end west worn garments ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.items_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate West item: ' + id);
    FBDATA.items[id] = FBDATA.items_west[id];
  });
})();
