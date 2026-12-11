/* Items, East: culture-typical gear and objects of the East cultures.
   Definitions use the FBDATA.items schema (data/map_data.js) and join that
   catalogue here, before data/markets.js assigns market baskets. Keep each
   definition a literal object so the translation extractor can read it. An
   id that already exists is an error, never a replacement. Years and places
   limit fresh copies only; owned pieces stay usable. Common pieces here are
   military gear, so everyday gear stays the same everywhere. */
window.FBDATA = window.FBDATA || {};

FBDATA.items_east = {
  /* Byzantine, Armenian and Georgian */
  byzantine_marriage_ring: { name:'Byzantine Marriage Ring', icon:'💍', rarity:'fine', value:40,
    madeIn:[{ applicability:{ cultures:['greek'], religionGroups:['christian'], yearMin:550, yearMax:700 } }],
    unique:false, slot:'ring', fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'ring', metals:['#d6b044','#c9a94f'], gems:['#2b2b30','#8b2635'] },
    desc:'A gold ring engraved with Christ joining the hands of a bride and groom, given to mark a marriage.' },
  byzantine_iron_mace: { name:'Byzantine Iron Mace', icon:'🔨', rarity:'common', value:35,
    yearMin:950, yearMax:1250, cultures:['greek'],
    unique:false, slot:'hand', ageMin:14, militaryMarket:true, fx:{ mar:1, battle:0.01 }, qualityFx:{ battle:0.005 },
    art:{ kind:'flangedMace', metals:['#7d8484','#939fa6'], woods:['#5c3f27','#4a2e22'], gems:['#b79a55'] },
    desc:'An all-iron mace with a ridged head. Roman military handbooks of the tenth century arm the heavy horsemen with such maces.' },
  byzantine_composite_bow: { name:'Byzantine Composite Bow', icon:'🏹', rarity:'common', value:75,
    requiresTech:'composite_bow', yearMin:550, cultures:['greek', 'armenian'],
    unique:false, slot:'hand', ageMin:14, militaryMarket:true, fx:{ mar:1, battle:0.05 }, qualityFx:{ battle:0.01 },
    art:{ kind:'compositeBow', woods:['#6b4a2b','#7a5632'], metals:['#c9bd9a'], threads:['#8b2635','#c9bd9a'] },
    desc:'A bow of horn, wood and sinew, like those of the steppe. The Roman army of the East trained its horsemen to shoot it at the gallop.' },
  armenian_red_cloak: { name:'Armenian Kermes-red Cloak', icon:'🧣', rarity:'fine', value:45,
    yearMin:750, yearMax:1250, cultures:['armenian'],
    unique:false, slot:'cloak', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pinnedCloak', cloths:['#9b2a2a','#8b2635'], threads:['#d0b46a','#c9bd9a'] },
    desc:'Wool dyed a deep red with the kermes insect of the Ararat plain. Arab writers of the tenth century praised the red goods of Dvin.' },
  georgian_silver_icon: { name:'Georgian Chased Silver Icon', icon:'🖼', rarity:'fine', value:45,
    madeIn:[{ applicability:{ cultures:['georgian'], religionGroups:['christian'], yearMin:950, yearMax:1250 } }],
    unique:false, slot:'neck', fx:{ piety:1, prestige:0.5 }, qualityFx:{ piety:0.5 },
    art:{ kind:'pendant', metals:['#c9ced0','#d6b044'], cords:['#3a2c1e','#4a3021'], trims:['#d6b044'], tablet:true },
    desc:'A small holy image beaten from silver sheet over a wooden core and gilded in places, in the manner of Georgian goldsmiths.' },

  /* Slavic and Rus */
  slavic_temple_rings: { name:'Silver Temple Rings', icon:'📿', rarity:'fine', value:35,
    yearMin:900, yearMax:1250, cultures:['slavic', 'rus'],
    unique:false, slot:'head', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pendant', metals:['#c9ced0','#b9c0c2'], cords:['#6b2f2a','#3a2c1e'], gems:['#c9ced0'], temples:true },
    desc:'Rings of silver or bronze hung at the temples from a headband or the hair. Different Slavic peoples favoured different shapes.' },
  slavic_lunnitsa: { name:'Silver Lunnitsa', icon:'🌙', rarity:'fine', value:35,
    yearMin:900, yearMax:1250, cultures:['slavic', 'rus'],
    unique:false, slot:'neck', fx:{ dip:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'lunula', metals:['#c9ced0','#d9dcd6'], cords:['#6b2f2a','#3a2c1e'], gems:['#c8a04a'] },
    desc:'A crescent pendant of silver, often finished with fine granules, worn on a necklace among the Slavs.' },
  rus_pointed_helmet: { name:'Rus Pointed Helmet', icon:'⛑', rarity:'common', value:30,
    madeIn:[{ applicability:{ kingdoms:['rus', 'novgorod'], cultures:['slavic', 'rus'], yearMin:950, yearMax:1250 } }],
    unique:false, slot:'head', ageMin:12, militaryMarket:true, fx:{ battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'helm', metals:['#7d8484','#8a9090'], trims:['#b79a55','#6b4930'] },
    desc:'A tall rounded cone of riveted iron with a little spike at the crown. Rus warriors wore it with a mail curtain at the neck.' },

  /* steppe */
  khazar_battle_axe: { name:'Khazar Battle Axe', icon:'🪓', rarity:'common', value:22,
    yearMin:700, yearMax:1000, cultures:['khazar'],
    unique:false, slot:'hand', ageMin:12, militaryMarket:true, fx:{ mar:1, battle:0.01 }, qualityFx:{ battle:0.005 },
    art:{ kind:'axe', woods:['#6b4a2b','#553a24'], metals:['#8a9090','#9aa2a2'] },
    desc:'A narrow-bladed axe with a hammer back on a long haft, often found in the graves of horsemen in the Khazar lands.' },
  birch_bark_quiver: { name:'Birch-bark Quiver', icon:'🏹', rarity:'fine', value:40,
    yearMin:700, yearMax:1250, cultures:['magyar', 'khazar', 'turkic'],
    unique:false, slot:'waist', ageMin:12, fx:{ mar:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'quiver', woods:['#c9b48a','#b89f74'], metals:['#ddd0ac','#c9ced0'], trims:['#6b2f2a'] },
    desc:'A tall quiver of birch bark over a wooden frame, its mouth faced with carved bone. It hangs from the belt with the arrows point up.' },
  magyar_braid_discs: { name:'Hair Braid Discs', icon:'⭕', rarity:'fine', value:45,
    yearMin:895, yearMax:1000, cultures:['magyar'],
    unique:false, slot:'neck', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'brooch', metals:['#c9ced0','#d6b044'], gems:['#c8a04a'], disc:true },
    desc:'Round silver plates worked with palmettes or beasts and hung from the ends of a woman’s braids. They are the finest jewellery of Hungarian women of the conquest.' },

  /* Baltic and Finnic */
  baltic_neck_ring: { name:'Twisted Bronze Neck-Ring', icon:'⭕', rarity:'fine', value:35,
    yearMin:600, yearMax:1300, cultures:['baltic'],
    unique:false, slot:'neck', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'torc', metals:['#b8893f','#a8702f'], gems:['#c8a04a'] },
    desc:'A heavy neck-ring of twisted bronze with a button at one end and a loop at the other, worn in the Baltic lands.' },
  finnic_penannular_brooch: { name:'Finnic Penannular Brooch', icon:'⭕', rarity:'fine', value:35,
    yearMin:800, yearMax:1300, cultures:['finnic'],
    unique:false, slot:'neck', fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'brooch', metals:['#b8893f','#c9ced0'], gems:['#9aa4ac'] },
    desc:'An open ring brooch with a long pin, of bronze or silver, that fastens a mantle at the shoulder or breast in Finland, Estonia and Karelia.' },
  finnic_duck_pendant: { name:'Bronze Duck Pendant', icon:'🦆', rarity:'fine', value:30,
    yearMin:950, yearMax:1250, cultures:['finnic'],
    unique:false, slot:'neck', fx:{ piety:0.5, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'brooch', metals:['#b8893f','#a8702f'], gems:['#c8a04a'], bird:true },
    desc:'A hollow little duck of cast bronze with small jingling pendants on chains. Finnic peoples from the Baltic to the Volga wore such pieces, often taken for charms.' },

  /* regional treasures */
  etchmiadzin_gospels: { name:'Etchmiadzin Gospels', icon:'📖', rarity:'famed', value:200,
    yearMin:989,
    treasure:{ kingdoms:['armenia'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:6, fx:{ piety:2, lea:1 },
    art:{ kind:'book', covers:['#e2d6b8'], pages:['#e6dfc6'], gems:['#8b2635'] },
    desc:'An Armenian Gospel book written in 989 by the scribe Hovhannes for Bishop Stepanos, at Noravank in Siwnik. Its carved ivory covers are older.' },
  khakhuli_triptych: { name:'Khakhuli Triptych', icon:'🖼', rarity:'famed', value:230,
    yearMin:1125,
    treasure:{ kingdoms:['georgia'], religionGroups:['christian'] },
    unique:true, slot:'hand', ageMin:6, fx:{ piety:2, prestige:1 },
    art:{ kind:'book', covers:['#d6b044'], pages:['#c9a94f'], gems:['#285e83','#8b2635'] },
    desc:'A great folding frame of gilded silver made for the Gelati monastery around a famous enamel icon of the Virgin. Many of its enamels are older and came from several workshops.' },
  /* ----- Figures and garments: East worn garments ----- */
  /* ----- end east worn garments ----- */
};

/* New production of the bow follows the making county's learning, as the
   steppe bow's does. Owned copies and offers already made stay usable.
   data/technology.js declares the review table earlier in the game; the
   guard only lets this file be loaded by itself. */
if (FBDATA.techImpactReviews && FBDATA.techImpactReviews.features) {
  Object.assign(FBDATA.techImpactReviews.features, {
    equipment_byzantine_composite_bow:{ mode:'hard', tech:['composite_bow'],
      fallback:'Hunting Bow, Ash Spear and Broad Sword remain available without technology.',
      rationale:'A bow of horn, wood and sinew needs the composite bow craft, as the steppe bow does.' }
  });
}

(function () {
  'use strict';
  Object.keys(FBDATA.items_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate East item: ' + id);
    FBDATA.items[id] = FBDATA.items_east[id];
  });
})();
