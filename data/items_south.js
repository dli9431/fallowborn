/* Items, South: culture-typical gear and objects of the South cultures.
   Definitions use the FBDATA.items schema (data/map_data.js) and join that
   catalogue here, before data/markets.js assigns market baskets. Keep each
   definition a literal object so the translation extractor can read it. An
   id that already exists is an error, never a replacement. */
window.FBDATA = window.FBDATA || {};

/* Repeatable fine pieces of the Middle Eastern, North African and African
   peoples. None is common, so everyday gear stays the same everywhere. Years
   and places limit fresh copies only; owned pieces stay usable. A culture
   limit also covers its child cultures, so Berber pieces reach the Moors and
   Persian ones the Chorasmians. */
FBDATA.items_south = {
  /* arms */
  yemeni_sword: { name:'Yemeni Sword', icon:'⚔', rarity:'fine', value:60,
    yearMax:1000, madeIn:[{ applicability:{ kingdoms:['yemen'] } }], militaryMarket:true,
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.015 }, qualityFx:{ battle:0.005 },
    art:{ kind:'sword', metals:['#b7bfc0','#9ea8ab'], grips:['#3a2a20','#5b3822'] },
    desc:'A straight blade of Yemeni steel. Arab poets praised such swords, and al-Kindi wrote of the Yemeni kind.' },
  maghrebi_hide_shield: { name:'Maghrebi Hide Shield', icon:'🛡', rarity:'fine', value:40,
    yearMin:1050, cultures:['berber'], militaryMarket:true,
    unique:false, slot:'hand', ageMin:12, fx:{ battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#a9aea8','#c8b678'], trims:['#5b3822'] },
    desc:'A light round shield of hard hide, of the kind Berber horsemen of the western Maghreb carried.' },
  highland_hide_shield: { name:'Highland Hide Shield', icon:'🛡', rarity:'fine', value:40,
    cultures:['abyssinian'], militaryMarket:true,
    unique:false, slot:'hand', ageMin:12, fx:{ battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'hideShield', leathers:['#6b4226','#7a5232'], metals:['#b9b8aa','#c9a94f'], trims:['#3a2a20'] },
    desc:'A small round shield of thick hide, shaped high in the middle and set with metal studs.' },

  /* dress */
  tiraz_robe: { name:'Tiraz Robe', icon:'🧥', rarity:'fine', value:50,
    madeIn:[{ applicability:{ cultures:['arabic', 'persian'], religionGroups:['muslim'], yearMin:700, yearMax:1200 } }],
    unique:false, slot:'body', ageMin:10, fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'robeOfHonour', bands:true, cloths:['#e3d8bb','#d7c7a0'], threads:['#8e2f2a','#2f4a6e'] },
    desc:'A robe with a woven band of writing that names the ruler. Caliphs gave such robes to men they meant to honor.' },
  berber_burnous: { name:'Berber Burnous', icon:'🧥', rarity:'fine', value:35,
    cultures:['berber'],
    unique:false, slot:'cloak', fx:{ health:0.002 }, qualityFx:{ health:0.001 },
    art:{ kind:'hoodedCloak', lapped:true, cloths:['#d9cdac','#5e4632','#2b2620'], threads:['#9a835b'] },
    desc:'A hooded cloak of heavy wool in one piece, worn over everything else against sun, wind and cold nights.' },

  /* jewellery and devotion */
  prayer_beads: { name:'Prayer Beads', icon:'📿', rarity:'fine', value:25,
    madeIn:[{ applicability:{ cultures:['arabic', 'persian', 'berber', 'andalusi'], religionGroups:['muslim'], yearMin:850 } }],
    unique:false, slot:'neck', fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'prayerBeads', metals:['#c8b678'], stones:['#5b3a2a','#3d2a22'], gems:['#2f6a58','#c8a04a'] },
    desc:'A string of beads for counting praises of God. Some Muslims count on their fingers instead, and some scholars disapprove of the beads.' },
  fatimid_crescent_pendant: { name:'Fatimid Crescent Pendant', icon:'🌙', rarity:'fine', value:55,
    madeIn:[{ applicability:{ kingdoms:['egypt', 'syria'], yearMin:969, yearMax:1171 } }],
    unique:false, slot:'neck', fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'lunula', metals:['#d6b348','#c9a23c'], gems:['#3f8f8a','#8d1f2c'] },
    desc:'A crescent of gold filigree, made hollow like a little box, with loops for strung pearls or stones.' },
  bronze_neck_cross: { name:'Bronze Neck Cross', icon:'✝', rarity:'fine', value:20,
    yearMax:750, cultures:['coptic', 'syriac'],
    madeIn:[{ applicability:{ religionGroups:['christian'] } }],
    unique:false, slot:'neck', fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'pendant', cross:true, metals:['#a8834a','#8e6f3e'], cords:['#4a3021','#6b4930'] },
    desc:'A small bronze cross on a cord. Many like it are found in early Christian graves in Egypt and Syria.' },

  /* household objects */
  lion_incense_burner: { name:'Lion Incense Burner', icon:'🏺', rarity:'fine', value:50,
    yearMin:1040, yearMax:1250, cultures:['persian'],
    unique:false, slot:'hand', ageMin:10, fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'vessel', lid:true, metals:['#b08a48','#9b7b42'], trims:['#c9a24a'] },
    desc:'A bronze lion with a pierced body, made to breathe scented smoke from its open mouth.' },
  nishapur_inscribed_bowl: { name:'Nishapur Inscribed Bowl', icon:'🥣', rarity:'fine', value:35,
    madeIn:[{ applicability:{ kingdoms:['khorasan'], cultures:['persian'], yearMin:900, yearMax:1050 } }],
    unique:false, slot:'hand', ageMin:6, fx:{ ste:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'vessel', metals:['#efe8d6','#e6dfc6'], trims:['#2b2620','#7a2f2a'] },
    desc:'White slip under a clear glaze, written round the rim in dark Arabic letters with a saying about planning before work.' },
  nubian_painted_bowl: { name:'Nubian Painted Bowl', icon:'🥣', rarity:'fine', value:30,
    yearMin:800, yearMax:1200, cultures:['nubian'],
    unique:false, slot:'hand', ageMin:6, fx:{ dip:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'vessel', metals:['#e8dcc0','#d9cdac'], trims:['#8e3a2a','#2b2620'] },
    desc:'A thin bowl painted in red and black on a pale ground, in the manner of the workshops at Faras.' },
  /* ----- Figures and garments: South worn garments ----- */
  /* ----- end south worn garments ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.items_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate South item: ' + id);
    FBDATA.items[id] = FBDATA.items_south[id];
  });
})();
