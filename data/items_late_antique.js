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
    desc:'A band of gold set with garnets and glass, of a kind found in women’s graves of the Hun period from the Danube to the Black Sea.' },

  /* Ostrogothic Italy. The Gothic court sits among Roman people, so its royal
     seats are named by county. */
  eagle_brooch:     { name:'Eagle Brooch', icon:'🦅', rarity:'fine', value:120,
    madeIn:[{ applicability:{ countyIds:['ravenna', 'pavia', 'verona'], yearMin:489, yearMax:553 } }],
    unique:false, slot:'neck', fx:{ prestige:1, dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', bird:true, metals:['#d8b348','#c9a23c'], gems:['#8d1f2c','#a32b30'] },
    desc:'A cloak brooch in the shape of an eagle with spread wings, covered in flat red garnets.' },
  codex_argenteus:  { name:'Codex Argenteus', icon:'📖', rarity:'famed', value:200,
    yearMin:500, yearMax:600, treasure:{ countyIds:['ravenna', 'pavia', 'verona', 'brescia'] },
    unique:true, slot:'hand', ageMin:6, fx:{ lea:2, piety:1 },
    art:{ kind:'book', covers:['#4a1f4f'], pages:['#c5c3d2'] },
    desc:'The Gospels in Gothic, written in silver and gold on purple parchment. It was probably copied at Ravenna, perhaps for King Theoderic.' },

  /* Lombard households: in Pannonia until the march of 568, then in Italy.
     Places are county ids because the Italian counties keep Roman majorities. */
  s_brooch:         { name:'Langobard S-Brooch', icon:'📌', rarity:'fine', value:55,
    madeIn:[
      { applicability:{ countyIds:['moson', 'szekesfehervar'], yearMin:510, yearMax:568 } },
      { applicability:{ countyIds:['friuli', 'verona', 'brescia', 'milano', 'pavia', 'torino', 'spoleto', 'benevento'], yearMin:569, yearMax:650 } }
    ],
    unique:false, slot:'neck', fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', metals:['#c9b36a','#bda45c'], gems:['#8d1f2c','#7c2230'] },
    desc:'A small brooch of gilded silver and garnets, bent into an S with a bird’s head at each end.' },
  gold_foil_cross:  { name:'Gold Foil Cross', icon:'✝', rarity:'fine', value:40,
    madeIn:[{ applicability:{ countyIds:['friuli', 'verona', 'brescia', 'milano', 'pavia', 'torino', 'spoleto', 'benevento'], yearMin:569, yearMax:700 } }],
    unique:false, slot:'neck', fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'pendant', cross:true, metals:['#e0bd4f','#d3ae40'], trims:['#a88a2e'] },
    desc:'A cross cut from thin gold sheet. In Italy the Lombards sewed such crosses to the cloths laid over their dead.' },

  /* Avar households in the Carpathian Basin, from their taking of Pannonia. */
  avar_belt:        { name:'Avar Belt Set', icon:'➰', rarity:'fine', value:45,
    madeIn:[{ applicability:{ countyIds:['gyula', 'szekesfehervar', 'moson'], yearMin:568, yearMax:700 } }],
    unique:false, slot:'waist', ageMin:14, fx:{ mar:1, prestige:0.5 }, qualityFx:{ mar:1 },
    art:{ kind:'belt', leathers:['#2f2119','#4b3022'], metals:['#b98f45','#d0ad55'] },
    desc:'A belt hung with side straps and cast or pressed metal mounts. Rich sets in Avar graves are often read as a sign of a man’s standing.' },

  /* Byzantine households. Silkworms reached the empire about 552. */
  silk_tunic:       { name:'Byzantine Silk Tunic', icon:'👘', rarity:'fine', value:120,
    madeIn:[{ applicability:{ cultures:['greek'], yearMin:553, yearMax:700 } }],
    unique:false, slot:'body', fx:{ prestige:1, dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'longTunic', cloths:['#6d2352','#7d2e3a','#2f4a6e'], threads:['#d8b455','#e4d8b8'] },
    desc:'A tunic of silk with woven bands. Since about the middle of the sixth century the empire has raised silkworms of its own.' },
  juliana_herbal:   { name:'Anicia Juliana’s Herbal', icon:'🌿', rarity:'famed', value:190,
    yearMin:512, yearMax:600, treasure:{ countyIds:['constantinople'] },
    unique:true, slot:'hand', ageMin:6, fx:{ lea:2, health:0.002 },
    art:{ kind:'book', covers:['#51392a'], pages:['#dfd2a6'] },
    desc:'Dioscorides on plants and the medicines made from them, with painted pictures, made at Constantinople for the noblewoman Anicia Juliana.' },
  purple_gospels:   { name:'Painted Purple Gospels', icon:'📕', rarity:'famed', value:200,
    yearMin:500, yearMax:600, treasure:{ countyIds:['constantinople', 'antioch'] },
    unique:true, slot:'hand', ageMin:6, fx:{ piety:2, lea:1 },
    art:{ kind:'book', covers:['#5c1f45'], pages:['#9a5f86'] },
    desc:'A Gospel book on purple parchment, with painted scenes from the life of Christ.' },
  justin_cross:     { name:'Cross of Justin', icon:'✝', rarity:'famed', value:190,
    /* Justin II reigned from 565; the year of the gift is not known. */
    yearMin:568, yearMax:600, treasure:{ countyIds:['constantinople', 'roma'] },
    unique:true, slot:'hand', ageMin:10, fx:{ piety:2, prestige:1 },
    art:{ kind:'relic', cross:true, metals:['#d6b348'], gems:['#2f6e5a','#285e83','#8b2635'] },
    desc:'A gilded cross set with gems. Its Latin verse says that the emperor Justin gives it to Rome and that his wife adds the ornament.' },

  /* Scandinavian households. */
  gold_bracteate:   { name:'Gold Bracteate', icon:'🪙', rarity:'fine', value:50,
    yearMax:560, cultures:['north_germanic_476', 'norse'],
    unique:false, slot:'neck', fx:{ prestige:0.5, piety:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pendant', metals:['#ddb94e','#cfa843'], trims:['#8f6f22'], cords:['#5a3a24','#3d4b3a'] },
    desc:'A thin gold disc stamped on one side with heads, beasts or signs, and hung from a loop. Many think it was worn for protection.' },
  crested_helmet:   { name:'Crested Northern Helmet', icon:'⛑', rarity:'fine', value:60,
    yearMin:550, yearMax:700, cultures:['north_germanic_476', 'norse'], militaryMarket:true,
    unique:false, slot:'head', ageMin:14, fx:{ battle:0.02, prestige:0.5 }, qualityFx:{ battle:0.005 },
    art:{ kind:'ridgeHelm', metals:['#8f8a78','#a08c5c'] },
    desc:'A rounded iron helmet with a crest from brow to neck and stamped bronze plates, of a kind buried in boats in Uppland.' },

  /* Persian households under the Sasanian kings and just after. */
  sasanian_silver_plate:{ name:'Sasanian Silver Plate', icon:'🍽', rarity:'fine', value:55,
    madeIn:[{ applicability:{ cultures:['persian'], yearMax:700 } }],
    unique:false, slot:'hand', ageMin:10, fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'vessel', face:true, metals:['#c3c8c6','#d5d8d3'], trims:['#b8923a','#c7a154'] },
    desc:'A silver plate with raised, often gilded figures. Plates showing the Persian king at the hunt were often sent as gifts to neighboring courts.' },
  persian_riding_coat:{ name:'Persian Riding Coat', icon:'🧥', rarity:'fine', value:45,
    madeIn:[{ applicability:{ cultures:['persian'], yearMax:700 } }],
    unique:false, slot:'body', ageMin:10, fx:{ mar:1, prestige:0.5 }, qualityFx:{ mar:1 },
    art:{ kind:'ridingCoat', lapped:true, cloths:['#2f5c58','#3d4f6b','#6b3a2e'], threads:['#c9a24a','#d8cfae'] },
    desc:'A long-sleeved coat of fine wool with woven borders, cut in the Persian riding fashion. One was found far from Persia, at Antinoë in Egypt.' },

  /* Arabian households. */
  arab_straight_sword:{ name:'Straight Arab Sword', icon:'⚔', rarity:'fine', value:60,
    madeIn:[{ applicability:{ cultures:['arabic'], yearMin:600, yearMax:700 } }], militaryMarket:true,
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.015 }, qualityFx:{ battle:0.005 },
    art:{ kind:'sword', metals:['#aab2b4','#c2c8c6'], grips:['#5b3822','#2f2119'] },
    desc:'A straight sword, mostly with two edges, hung from a strap over the shoulder. The curved sabre is a later fashion.' },

  /* Egypt, where Alexandria's people are mostly Greek. */
  coptic_tunic:     { name:'Coptic Woven Tunic', icon:'👕', rarity:'fine', value:45,
    madeIn:[
      { applicability:{ cultures:['coptic'], yearMax:700 } },
      { applicability:{ countyIds:['alexandria'], yearMax:700 } }
    ],
    unique:false, slot:'body', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'dalmatic', bands:true, cloths:['#d9cdac','#c9b98f','#9b4a35'], threads:['#4b2f52','#7a2f2a'] },
    desc:'A tunic from Egypt with woven bands and round panels of colored wool.' },

  /* English households. Several English courts sit among British people, so
     their counties are named. */
  garnet_cabochon_pendant:{ name:'English Garnet Pendant', icon:'💎', rarity:'fine', value:55,
    madeIn:[{ applicability:{ countyIds:['canterbury', 'rochester', 'chichester', 'lewes', 'london', 'colchester', 'northampton', 'bedford', 'tamworth', 'derby', 'nottingham', 'leicester', 'lincoln', 'stamford', 'norwich', 'ipswich', 'cambridge', 'winchester', 'salisbury', 'bamburgh', 'durham', 'york', 'scarborough'], yearMin:630, yearMax:700 } }],
    unique:false, slot:'neck', fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'pendant', cabochon:true, metals:['#d6b348','#c9a23c'], gems:['#8d1f2c','#a32b30'], cords:['#5a3a24','#7a2f2a'] },
    desc:'A polished garnet in a gold mount, hung from a necklace. Such pendants came into fashion in England in the seventh century.' },
  crested_mask_helmet:{ name:'Crested Mask Helmet', icon:'⛑', rarity:'famed', value:200,
    yearMin:575, yearMax:700,
    treasure:{ countyIds:['canterbury', 'rochester', 'chichester', 'lewes', 'london', 'colchester', 'northampton', 'bedford', 'tamworth', 'derby', 'nottingham', 'leicester', 'lincoln', 'stamford', 'norwich', 'ipswich', 'cambridge', 'winchester', 'salisbury', 'bamburgh', 'durham', 'york', 'scarborough'] },
    unique:true, slot:'head', ageMin:14, fx:{ battle:0.03, prestige:2 },
    art:{ kind:'ridgeHelm', mask:true, metals:['#8d8a80'], trims:['#c9a44a'] },
    desc:'An iron helmet with a face mask, a crest and stamped panels, like the one laid in the great ship burial at Sutton Hoo.' },

  /* The Visigothic kingdom in Spain and Septimania. Its people are mostly
     Roman, so its counties are named. */
  visigothic_buckle:{ name:'Visigothic Belt Buckle', icon:'➰', rarity:'fine', value:50,
    madeIn:[{ applicability:{ countyIds:['coruna', 'santiago', 'ourense', 'lugo', 'leon', 'astorga', 'zamora', 'burgos', 'salamanca', 'avila', 'caceres', 'logrono', 'aragon', 'sevilla', 'cordoba', 'ecija', 'niebla', 'granada', 'malaga', 'almeria', 'guadix', 'toledo', 'cuenca', 'guadalajara', 'badajoz', 'merida', 'evora', 'lisboa', 'santarem', 'coimbra', 'silves', 'beja', 'valencia', 'murcia', 'denia', 'albacete', 'tortosa', 'tarragona', 'lerida', 'zaragoza', 'huesca', 'tudela', 'barcelona', 'girona', 'urgell', 'narbonne', 'beziers', 'carcassonne'], yearMin:600, yearMax:700 } }],
    unique:false, slot:'waist', ageMin:14, fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'belt', leathers:['#4a2c1e','#35241b'], metals:['#a97c3f','#8f6a39'] },
    desc:'A cast bronze buckle with a long plate shaped somewhat like a lyre, a Spanish fashion of the seventh century.' },
  visigothic_votive_crown:{ name:'Visigothic Votive Crown', icon:'👑', rarity:'famed', value:220,
    yearMin:621, yearMax:700, treasure:{ countyIds:['toledo'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:10, fx:{ piety:2, prestige:1 },
    art:{ kind:'crown', hung:true, metals:['#d9b64c'], gems:['#285e83','#2f6e5a','#8b2635'] },
    desc:'A gold crown set with gems and hung on chains, an offering to a church. It was made to hang there, not to be worn.' },

  /* Treasures of the two great courts of the east. */
  david_plates:     { name:'David Plates', icon:'🍽', rarity:'famed', value:220,
    /* Stamped under Heraclius, between 613 and 630. */
    yearMin:630, yearMax:700,
    treasure:{ countyIds:['constantinople', 'nicosia'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:10, fx:{ prestige:2, piety:1 },
    art:{ kind:'vessel', face:true, metals:['#d7dbd8'], trims:['#8f958f'] },
    desc:'A set of silver plates showing scenes from the life of David, stamped at Constantinople in the reign of Heraclius.' },
  khosrow_cup:      { name:'Cup of Khosrow', icon:'🏆', rarity:'famed', value:220,
    /* Which king is shown is disputed; the latest one proposed fell in 628. */
    yearMin:628, yearMax:700, treasure:{ countyIds:['baghdad'] },
    unique:true, slot:'hand', ageMin:10, fx:{ prestige:2, dip:1 },
    art:{ kind:'vessel', face:true, metals:['#d6b348'], gems:['#8d1f2c','#e8e6da','#2f6e5a'] },
    desc:'A shallow gold bowl set with garnet, rock crystal and glass, with a Persian king enthroned in the middle. He is often called Khosrow, though which king is meant is disputed.' }
};

(function () {
  'use strict';
  Object.keys(FBDATA.items_late_antique).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate late antique item: ' + id);
    FBDATA.items[id] = FBDATA.items_late_antique[id];
  });
})();
