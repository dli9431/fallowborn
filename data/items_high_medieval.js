/* High medieval items. Definitions use the FBDATA.items schema
   (data/map_data.js) and join that catalogue here, before data/markets.js
   assigns market baskets. Keep each definition a literal object so the
   translation extractor can read it. An id that already exists is an error,
   never a replacement. */
window.FBDATA = window.FBDATA || {};

FBDATA.items_high_medieval = {
  /* ordinary pieces of the eleventh and twelfth centuries */
  prick_spurs: { name:'Prick Spurs', icon:'🥾', rarity:'fine', value:40,
    unique:false, slot:'feet', ageMin:12, fx:{ mar:1 }, qualityFx:{ mar:1 },
    yearMin:1000, yearMax:1350, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    art:{ kind:'boots', leathers:['#4a3021','#3a2a20'], metals:['#9aa2a2','#b3a16d'], spurs:true },
    desc:'A single iron point behind each heel, for a rider who expects the horse to answer at once.' },
  ivory_hunting_horn: { name:'Ivory Hunting Horn', icon:'📯', rarity:'famed', value:120,
    unique:false, slot:'hand', ageMin:10, fx:{ prestige:1, dip:1 }, qualityFx:{ prestige:0.5 },
    madeIn:[{ applicability:{ kingdoms:['sicily'], cultures:['italian', 'lombard'], yearMin:1000, yearMax:1200 } }],
    art:{ kind:'horn', stones:['#e8dcc0','#dccba6'], metals:['#b89042','#9aa2a2'] },
    desc:'An elephant tusk hollowed into a horn and carved with running beasts, in the manner of southern Italy.' },
  scallop_badge: { name:'Pilgrim’s Scallop', icon:'🐚', rarity:'fine', value:18,
    unique:false, slot:'neck', fx:{ piety:0.5 }, qualityFx:{ piety:0.5 }, trade:'none',
    madeIn:[{ applicability:{ cultures:['iberian', 'basque'], religionGroups:['christian'], yearMin:1000 } }],
    art:{ kind:'pendant', metals:['#e6d3b3','#d9bc94'], cords:['#4a3021','#6b4930'], trims:['#8a5a3a'] },
    desc:'A shell worn by those who have walked to Saint James at Compostela.' },
  quilted_gambeson: { name:'Quilted Gambeson', icon:'🧥', rarity:'common', value:45,
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.025 }, qualityFx:{ battle:0.005 },
    yearMin:1150, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    art:{ kind:'jack', cloths:['#c2b089','#8d7a5a'], threads:['#6b5636','#4f4130'] },
    desc:'A thick coat of stitched layers, worn by itself or with mail.' },
  turkish_mace: { name:'Turkish Mace', icon:'🔨', rarity:'common', value:35,
    unique:false, slot:'hand', ageMin:14, militaryMarket:true, fx:{ mar:1, battle:0.01 }, qualityFx:{ battle:0.005 },
    yearMin:1000, cultures:['turkic', 'persian'],
    art:{ kind:'axe', woods:['#6b4a2b','#553a24'], metals:['#9b7b42','#7f6a45'], mace:true },
    desc:'A short mace with a cast bronze head, quick to swing from the saddle.' },
  seljuk_belt: { name:'Seljuk Belt', icon:'➰', rarity:'fine', value:50,
    unique:false, slot:'waist', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    madeIn:[{ applicability:{ cultures:['persian', 'turkic'], religionGroups:['muslim'], yearMin:1040, yearMax:1200 } }],
    art:{ kind:'belt', leathers:['#3a2a20','#4f301f'], metals:['#c8b678','#cfd0c6'], gems:['#c8a04a'] },
    desc:'Leather set with silver plates, some gilded. Among the Turks such a belt shows a man’s rank.' },
  walrus_game_pieces: { name:'Walrus Ivory Game Pieces', icon:'♟', rarity:'fine', value:40,
    unique:false, slot:'hand', ageMin:6, fx:{ int:1 }, qualityFx:{ int:1 },
    yearMin:1050, yearMax:1300, cultures:['english', 'norman', 'norse', 'german'],
    art:{ kind:'chest', woods:['#d8c9a5','#c9b48a'], metals:['#7a5531','#5d3d24'] },
    desc:'A box of carved pieces cut from northern tusk, for long evenings and patient plans.' },
  reliquary_cross: { name:'Bronze Reliquary Cross', icon:'✝', rarity:'fine', value:40,
    unique:false, slot:'neck', fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    madeIn:[{ applicability:{ cultures:['greek'], religionGroups:['christian'], yearMin:950, yearMax:1200 } }],
    art:{ kind:'relic', metals:['#8d6f3e','#6f6a45'], cords:['#3a2c1e','#4a3021'], trims:['#d0b46a'] },
    desc:'A hollow cross in two halves, made to hold a small holy thing and worn on the breast.' },

  /* treasures: single objects, sold and found only in their home regions */
  toledo_astrolabe: { name:'Toledo Astrolabe', icon:'🧭', rarity:'famed', value:230,
    unique:true, slot:'hand', ageMin:10, fx:{ lea:2, ste:1, prestige:0.5 },
    yearMin:1067, treasure:{ empires:['hispania'] },
    art:{ kind:'pendant', metals:['#c8a04a'], cords:['#6b4930'], trims:['#5e4520'] },
    desc:'Brass rings and plates signed at Toledo by Ibrahim ibn Said al-Sahli.' },
  fatimid_ewer: { name:'Rock Crystal Ewer', icon:'🏺', rarity:'famed', value:220,
    unique:true, slot:'hand', ageMin:6, fx:{ prestige:2, dip:1 },
    yearMin:975, treasure:{ kingdoms:['egypt'] },
    art:{ kind:'ewer', stones:['#b9d3d6'], metals:['#d1ad47'], trims:['#eef6f6'] },
    desc:'A pouring vessel hollowed from one block of rock crystal in Egypt, in the time of the Fatimid caliphs.' },
  monomachos_crown: { name:'Crown of Monomachos', icon:'👑', rarity:'famed', value:220,
    unique:true, slot:'head', fx:{ prestige:2, dip:1 },
    yearMin:1042, treasure:{ kingdoms:['hellas', 'anatolia'] },
    art:{ kind:'crown', metals:['#d6b044'], gems:['#285e83','#397348','#8b2635'] },
    desc:'Gold plates with enamel figures of the emperor Constantine Monomachos and the empresses Zoe and Theodora. How they were worn is still argued over.' },
  canon_of_medicine: { name:'Canon of Medicine', icon:'📗', rarity:'famed', value:170,
    unique:false, slot:'hand', ageMin:12, fx:{ lea:2, health:0.003 }, qualityFx:{ lea:1 },
    madeIn:[
      { applicability:{ cultures:['persian', 'arabic'], yearMin:1030 } },
      { applicability:{ cultures:['andalusi'], yearMin:1100 } },
      { applicability:{ cultures:['iberian', 'italian', 'lombard', 'occitan', 'frankish', 'german', 'english', 'norman'], yearMin:1200 } }
    ],
    art:{ kind:'book', covers:['#2f4f46','#6a3f24'], pages:['#ddd0a8','#cbbd92'] },
    desc:'A copy of Ibn Sina’s great ordering of medicine, to be studied, argued with and kept dry.' },
  lewis_chessmen: { name:'Lewis Chessmen', icon:'♜', rarity:'famed', value:200,
    unique:true, slot:'hand', ageMin:6, fx:{ int:2, dip:1, prestige:0.5 },
    yearMin:1150, treasure:{ kingdoms:['norway', 'alba'] },
    art:{ kind:'chest', woods:['#e4d7b6'], metals:['#8b2635'] },
    desc:'Solemn kings, queens, bishops and knights of walrus tusk, probably carved at Trondheim.' },
  tizona: { name:'Tizona', icon:'⚔', rarity:'famed', value:250,
    unique:true, slot:'hand', ageMin:14, fx:{ mar:2, battle:0.05, prestige:1 },
    yearMin:1100, treasure:{ empires:['hispania'] },
    art:{ kind:'sword', metals:['#dde2de'], grips:['#5a2a24'], gems:['#c8a04a'], pattern:'fuller' },
    desc:'Said to be the Cid’s own sword, which the song says he won from King Búcar. Not everyone who sees it believes that.' }
};

(function () {
  'use strict';
  Object.keys(FBDATA.items_high_medieval).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate high medieval item: ' + id);
    FBDATA.items[id] = FBDATA.items_high_medieval[id];
  });
})();
