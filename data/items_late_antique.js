/* Late antique items. Definitions use the FBDATA.items schema (data/map_data.js)
   and join that catalogue here, before data/markets.js assigns market baskets.
   Keep each definition a literal object so the translation extractor can read
   it. An id that already exists is an error, never a replacement.
   Last years of making keep these pieces out of medieval stock; the dates are
   game limits, not the first or last use of a type. */
window.FBDATA = window.FBDATA || {};

FBDATA.items_late_antique = {
  /* Roman households; derived cultures such as Gallo-Roman count as Roman. */
  crossbow_brooch:  { name:'Crossbow Brooch', icon:'📌', rarity:'fine', value:50,
    yearMax:550, cultures:['roman', 'greek'],
    unique:false, slot:'neck', ageMin:14, fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'brooch', metals:['#cfa843','#b8923a'] },
    desc:'A gilded pin shaped like a small crossbow, holding an official’s cloak at the shoulder. Emperors gave gold ones to officers and allied rulers.' },
  official_belt:    { name:'Official’s Belt Set', icon:'➰', rarity:'fine', value:45,
    yearMax:600, cultures:['roman', 'greek'],
    unique:false, slot:'waist', ageMin:14, fx:{ mar:1, prestige:0.5 }, qualityFx:{ mar:1 },
    art:{ kind:'belt', leathers:['#4a2c1e','#35241b'], metals:['#b58b46','#c7a154'], gems:['#6f7f57'] },
    desc:'A broad belt with cast metal plates, worn in late Roman service as a badge of office.' },
  consular_diptych: { name:'Consular Ivory Diptych', icon:'📜', rarity:'famed', value:190,
    yearMax:600, treasure:{ cultures:['roman', 'greek'] },
    unique:true, slot:'hand', ageMin:6, fx:{ dip:2, prestige:1 },
    art:{ kind:'book', covers:['#e4d8b8'], pages:['#c9b78c'] },
    desc:'Two hinged leaves of carved ivory, sent out by a new consul to announce his year of office.' },
  silver_missorium: { name:'Silver Missorium', icon:'🍽', rarity:'famed', value:200,
    yearMax:600, treasure:{ cultures:['roman', 'greek'] },
    unique:true, slot:'hand', ageMin:10, fx:{ prestige:2 },
    art:{ kind:'shield', covers:['#aeb4b5'], metals:['#dfe2de'], trims:['#8f958f'] },
    desc:'A great silver display dish, the kind of gift by which an emperor or a consul marked a person worth remembering.' },

  /* Germanic households. In 451 and 476 the Frankish, Gothic and Burgundian
     courts sit in counties whose people are mostly Roman, so their seats are
     named by county as well as by culture. */
  francisca:        { name:'Francisca', icon:'🪓', rarity:'common', value:22,
    yearMax:600, militaryMarket:true,
    madeIn:[
      { applicability:{ cultures:['frankish'] } },
      { applicability:{ countyIds:['ghent', 'bruges', 'arras', 'amiens', 'boulogne', 'st_quentin', 'reims', 'cologne', 'aachen', 'liege', 'trier', 'luxembourg'] } }
    ],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.01 }, qualityFx:{ battle:0.005 },
    art:{ kind:'axe', woods:['#8b6236','#6a4728'], metals:['#8f9797','#a9b0ae'] },
    desc:'A small Frankish axe with a curving head, thrown just before the lines meet.' },
  garnet_brooch:    { name:'Garnet Brooch', icon:'🦅', rarity:'famed', value:120,
    yearMax:700,
    madeIn:[
      { applicability:{ cultures:['gothic', 'frankish'] } },
      { applicability:{ countyIds:['toulouse', 'bordeaux', 'toledo', 'pavia', 'verona', 'lyon', 'geneva', 'szekesfehervar', 'ghent', 'reims', 'cologne', 'trier'] } }
    ],
    unique:false, slot:'neck', fx:{ prestige:1, dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', metals:['#d3ae48','#c49d3d'], gems:['#8d1f2c','#a32b30'] },
    desc:'A gold brooch, often shaped as a bird, set with flat red garnets in small cells.' },
  solidus_pendant:  { name:'Solidus Pendant', icon:'🪙', rarity:'fine', value:55,
    yearMax:700, cultures:['gothic', 'frankish', 'saxon_476', 'frisian_476', 'elbegermanic_476', 'north_germanic_476'],
    /* the peoples beyond the old frontier, including Britain's new settlers */
    unique:false, slot:'neck', fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pendant', metals:['#d9b64c','#caa63f'], cords:['#5a3a24','#7a2f2a'] },
    desc:'A Roman gold coin fitted with a loop. Beyond the frontier, imperial gold was often worn rather than spent.' },
  childeric_signet: { name:'Childeric’s Signet Ring', icon:'🔏', rarity:'famed', value:180,
    /* Childeric died in 481 or 482. */
    yearMin:482, yearMax:700, treasure:{ countyIds:['ghent'] },
    unique:true, slot:'ring', fx:{ dip:2, prestige:1 },
    art:{ kind:'ring', metals:['#d6b348'], gems:['#c39a34'], seal:true },
    desc:'A gold seal ring showing a long-haired man and a Latin legend naming King Childeric. It was buried with him at Tournai.' },

  /* Steppe households, and the middle Danube while Hun rule lasted. Dated
     steppe cultures go in `cultures`: naming one in a madeIn scope fails
     catalogue validation. Places are county ids because the late antique
     worlds have their own de jure titles. */
  steppe_whip:      { name:'Steppe Riding Whip', icon:'🐎', rarity:'fine', value:40,
    yearMax:700, cultures:['hunnic_451', 'oghuric_476', 'central_steppe_476', 'alan_476'],
    unique:false, slot:'hand', ageMin:10, fx:{ mar:1, prestige:0.5 }, qualityFx:{ mar:1 },
    art:{ kind:'whip', leathers:['#5b3822','#3f2a1d'], metals:['#c6a047','#b9bdb8'] },
    desc:'A short rider’s whip with metal bands on the grip. Whips lie among the horse gear in finds of the Hun period.' },
  garnet_buckle_belt:{ name:'Garnet Buckle Belt', icon:'➰', rarity:'fine', value:55,
    madeIn:[{ applicability:{ countyIds:['moson', 'szekesfehervar', 'sirmium', 'osijek', 'gyula'], yearMax:469 } }],
    unique:false, slot:'waist', ageMin:14, fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'belt', leathers:['#3c261b','#52301f'], metals:['#d5b04a','#c6a03d'], gems:['#8d1f2c','#a32b30'] },
    desc:'A belt closed by a heavy gold buckle set with garnets, of a kind buried with great men on the middle Danube.' },
  hun_period_diadem:{ name:'Gold and Garnet Diadem', icon:'👑', rarity:'famed', value:190,
    yearMax:600, treasure:{ countyIds:['moson', 'szekesfehervar', 'sirmium', 'gyula', 'etelkoz', 'cherson', 'tmutarakan', 'sarkel'] },
    unique:true, slot:'head', fx:{ prestige:2, dip:1 },
    art:{ kind:'crown', metals:['#d4ac40'], gems:['#8d1f2c','#a43a2c','#c9772f'] },
    desc:'A band of gold set with garnets and glass, of a kind found in women’s graves of the Hun period from the Danube to the Black Sea.' }
};

(function () {
  'use strict';
  Object.keys(FBDATA.items_late_antique).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate late antique item: ' + id);
    FBDATA.items[id] = FBDATA.items_late_antique[id];
  });
})();
