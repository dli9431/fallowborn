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
  /* Fine, repeatable pieces that name a declared figure kind as their art.
     Dates and places follow the period's wardrobes; none needs a technology.
     Descriptions state only what the sources support and leave contested
     dates out. */

  /* cloaks and mantles */
  yemeni_burd: { name:'Yemeni Burd', icon:'🧣', rarity:'fine', value:40,
    yearMax:1250, madeIn:[{ applicability:{ kingdoms:['yemen'] } }],
    unique:false, slot:'cloak', fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pinnedCloak', cloths:['#6b4a32','#c9b88f'], threads:['#2f3f5e','#8e2f2a'] },
    desc:'A striped mantle of Yemeni cloth, a rectangle thrown over the shoulders. The cloth of the Yemen was prized across Arabia.' },
  tailasan_shawl: { name:'Tailasan Shawl', icon:'🧣', rarity:'fine', value:35,
    madeIn:[{ applicability:{ cultures:['arabic', 'persian'], religionGroups:['muslim'], yearMin:750 } }],
    unique:false, slot:'cloak', fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'cape', cloths:['#3f5a4a','#2f3a46'], threads:['#b9a56a'] },
    desc:'A fine shawl worn over the shoulders and the back of the head by judges, scholars and secretaries.' },
  abbasid_black_mantle: { name:'Abbasid Black Mantle', icon:'🧥', rarity:'fine', value:55,
    madeIn:[{ applicability:{ cultures:['arabic', 'persian'], religionGroups:['muslim'], yearMin:750, yearMax:1250 } }],
    unique:false, slot:'cloak', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'semicircularCloak', cloths:['#26262b','#1f2428'], threads:['#c9a94f'] },
    desc:'A round mantle of black cloth. Black was the colour of the Abbasid caliphs and of those who served at their court.' },
  coptic_hooded_mantle: { name:'Coptic Hooded Mantle', icon:'🧥', rarity:'fine', value:30,
    cultures:['coptic'],
    unique:false, slot:'cloak', fx:{ health:0.002 }, qualityFx:{ health:0.001 },
    art:{ kind:'hoodedCloak', cloths:['#8a6a47','#6e5238'], threads:['#9b2a2a','#2f4a6e'] },
    desc:'A wool mantle with a hood, edged in coloured bands of the kind Egyptian weavers made for the living and the dead.' },
  syriac_monastic_cowl: { name:'Syriac Monastic Cowl', icon:'🧥', rarity:'fine', value:25,
    cultures:['syriac'], madeIn:[{ applicability:{ religionGroups:['christian'] } }],
    unique:false, slot:'cloak', fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'hoodedCloak', cloths:['#2b2620','#3a3a3a'], threads:['#6b5a42'] },
    desc:'A dark hooded cowl of the kind monks of the Syrian monasteries wore over their habits.' },
  nubian_court_cape: { name:'Nubian Court Cape', icon:'🧥', rarity:'fine', value:45,
    yearMin:750, yearMax:1250, cultures:['nubian'],
    unique:false, slot:'cloak', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'cape', cloths:['#8e2f2a','#7a2f3a'], threads:['#d6b348','#e8dcc0'] },
    desc:'A short cape of rich cloth edged with gold braid, as the wall paintings of Nubian churches show on kings and officials.' },
  khwarazm_fur_mantle: { name:'Khwarazm Fur Mantle', icon:'🧥', rarity:'fine', value:60,
    yearMin:900, cultures:['persian'],
    unique:false, slot:'cloak', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'furMantle', cloths:['#4a3a52','#5e4632'], threads:['#d8ccaa','#c8b490'] },
    desc:'A mantle lined with the furs that travelled south from the northern forests through Khwarazm, a trade geographers of the tenth century describe.' },

  /* gloves */
  persian_hawking_glove: { name:'Persian Hawking Glove', icon:'🧤', rarity:'fine', value:30,
    yearMin:700, cultures:['persian', 'arabic'],
    unique:false, slot:'gloves', ageMin:10, fx:{ mar:1 }, qualityFx:{ battle:0.005 },
    art:{ kind:'hawkingGlove', leathers:['#8a5a34','#6b4226'], threads:['#8e2f2a','#c9a94f'] },
    desc:'A thick leather glove with a long cuff for the bird to grip. Falconry was a passion of Persian and Arab courts alike.' },
  cordoban_leather_gloves: { name:'Cordoban Leather Gloves', icon:'🧤', rarity:'fine', value:30,
    yearMin:900, cultures:['andalusi'],
    unique:false, slot:'gloves', ageMin:8, fx:{ ste:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'gloves', leathers:['#a67c52','#8a5a34'], threads:['#c9a94f'] },
    desc:'Soft gloves of finely dressed leather. The leather workers of Cordoba were known across the Mediterranean.' },

  /* robes and coats */
  abbasid_black_khila: { name:'Abbasid Black Khila', icon:'🧥', rarity:'fine', value:65,
    madeIn:[{ applicability:{ cultures:['arabic', 'persian'], religionGroups:['muslim'], yearMin:750, yearMax:1250 } }],
    unique:false, slot:'body', ageMin:12, fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'robeOfHonour', cloths:['#26262b','#2f3338'], threads:['#c9a94f','#e3d8bb'] },
    desc:'A robe of honour in the black of the Abbasids, given by the caliph to governors and officers when they took office.' },
  fatimid_white_robe: { name:'Fatimid White Robe', icon:'🧥', rarity:'fine', value:70,
    madeIn:[{ applicability:{ kingdoms:['egypt', 'syria'], yearMin:969, yearMax:1171 } }],
    unique:false, slot:'body', ageMin:12, fx:{ dip:1, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'robeOfHonour', bands:true, cloths:['#efe8d6','#e3d8bb'], threads:['#c9a94f','#3f8f8a'] },
    desc:'A white robe with bands of gold thread. The Fatimid caliphs, rivals of the black-clad Abbasids, wore white at their ceremonies.' },
  qaba_coat: { name:'Qaba Coat', icon:'🧥', rarity:'fine', value:35,
    yearMin:750, cultures:['arabic', 'persian'],
    unique:false, slot:'body', ageMin:10, fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'coat', cloths:['#5e7a5a','#3f5a7a'], threads:['#c9a94f'] },
    desc:'A coat open at the front and fastened across the chest, adopted at the Abbasid court from the dress of Iran.' },
  sasanian_riding_coat: { name:'Sasanian Riding Coat', icon:'🧥', rarity:'fine', value:35,
    yearMax:700, cultures:['persian'],
    unique:false, slot:'body', ageMin:10, fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'ridingCoat', cloths:['#2f6a58','#8e2f2a'], threads:['#d6b348','#e3d8bb'] },
    desc:'A coat lapped over the chest and belted for the saddle, as the rock reliefs of Taq-e Bostan show on a king at the hunt.' },
  seljuk_riding_coat: { name:'Seljuk Riding Coat', icon:'🧥', rarity:'fine', value:40,
    yearMin:1040, cultures:['persian'],
    unique:false, slot:'body', ageMin:10, fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'ridingCoat', cloths:['#7a2f3a','#3f5a7a'], threads:['#d6b348'] },
    desc:'A belted coat with a lapped front, worn by the horsemen who came from the steppe with the Seljuks and then by the courts they ruled.' },
  almeria_silk_robe: { name:'Almeria Silk Robe', icon:'🧥', rarity:'fine', value:55,
    yearMin:950, yearMax:1250, cultures:['andalusi'],
    unique:false, slot:'body', ageMin:10, fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'robe', cloths:['#2f6a58','#6b3a6e'], threads:['#c9a94f','#e3d8bb'] },
    desc:'A wide-sleeved robe of silk from the looms of Almeria, which wrote of its many workshops in the age of the caliphate.' },
  coptic_clavi_tunic: { name:'Coptic Clavi Tunic', icon:'👘', rarity:'fine', value:25,
    yearMax:1100, cultures:['coptic'],
    unique:false, slot:'body', ageMin:8, fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'longTunic', cloths:['#e3d8bb','#d7c7a0'], threads:['#8e2f2a','#2f4a6e'] },
    desc:'A long linen tunic with woven stripes down the front and woven roundels at the shoulders, as Egyptian graves have preserved.' },
  aksumite_gilt_linen_robe: { name:'Aksumite Gilt Linen Robe', icon:'👘', rarity:'fine', value:45,
    yearMax:959, cultures:['abyssinian'],
    unique:false, slot:'body', ageMin:10, fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'longTunic', cloths:['#efe8d6','#e3d8bb'], threads:['#d6b348','#c9a23c'] },
    desc:'A linen robe worked with gold thread. A traveller of the sixth century saw the king of Aksum dressed in such linen.' },
  almoravid_dark_burnous: { name:'Dark Burnous', icon:'🧥', rarity:'fine', value:35,
    yearMin:1050, cultures:['berber'],
    unique:false, slot:'body', ageMin:10, fx:{ health:0.002 }, qualityFx:{ health:0.001 },
    art:{ kind:'burnous', cloths:['#2f3a4a','#26262b'], threads:['#6b5a42'] },
    desc:'A hooded cloak of dark wool worn over the other clothes. The Sanhaja of the desert who founded the Almoravid state favoured dark dress and veils.' },
  sufi_khirqa: { name:'Sufi Khirqa', icon:'🧥', rarity:'fine', value:20,
    madeIn:[{ applicability:{ cultures:['arabic', 'persian', 'berber', 'andalusi'], religionGroups:['muslim'], yearMin:900 } }],
    unique:false, slot:'body', ageMin:12, fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'robe', cloths:['#6b5a42','#4a4036'], threads:['#9a835b'] },
    desc:'A coarse robe of patched wool, the dress of wandering ascetics and of the brotherhoods that gathered round teachers of the inner path.' },

  /* armour */
  sasanian_scale_corselet: { name:'Sasanian Scale Corselet', icon:'🛡', rarity:'fine', value:65,
    yearMax:650, cultures:['persian'], militaryMarket:true,
    unique:false, slot:'body', ageMin:14, fx:{ battle:0.035 }, qualityFx:{ battle:0.005 },
    art:{ kind:'scale', metals:['#a9aea8','#8f9794'], leathers:['#5b3822','#422e23'] },
    desc:'Overlapping scales sewn to a backing, worn by the heavy horsemen of Iran. Reliefs and finds from the frontier forts show the type.' },
  dir_mail_shirt: { name:'Dir Mail Shirt', icon:'🛡', rarity:'fine', value:70,
    cultures:['arabic', 'berber', 'andalusi'], militaryMarket:true,
    unique:false, slot:'body', ageMin:14, fx:{ battle:0.04 }, qualityFx:{ battle:0.005 },
    art:{ kind:'mail', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A shirt of riveted rings that the Arabs called a dir. Warriors wore it under a robe, so that the mail was hidden.' },
  jawshan_cuirass: { name:'Jawshan Cuirass', icon:'🛡', rarity:'fine', value:80,
    yearMin:900, cultures:['arabic', 'persian'], militaryMarket:true,
    unique:false, slot:'body', ageMin:14, fx:{ battle:0.04 }, qualityFx:{ battle:0.005 },
    art:{ kind:'lamellar', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A cuirass of small plates laced together. Arabic and Persian writers name this armour a jawshan.' },
  kazaghand_padded_coat: { name:'Kazaghand', icon:'🛡', rarity:'fine', value:40,
    yearMin:1000, cultures:['persian', 'arabic'], militaryMarket:true,
    unique:false, slot:'body', ageMin:12, fx:{ battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'paddedJack', cloths:['#7a2f3a','#3f5a7a'], threads:['#c9a94f','#e3d8bb'] },
    desc:'A thickly quilted coat covered in silk, worn alone or over mail. Persian and Arabic writers of the later middle ages name it a kazaghand.' },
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
