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
  /* Cloaks, gloves, garments and armour of the Byzantine, Caucasian, Slavic,
     steppe and Uralic peoples. Each names a declared figure kind
     (data/figure_kinds.js) as its art kind and joins the pools of its own
     peoples from its own first year. Common pieces are military gear, so
     everyday gear stays the same everywhere. */

  /* cloaks */
  byzantine_chlamys_tablion: { name:'Court Chlamys with Tablion', icon:'🧣', rarity:'fine', value:55,
    yearMin:450, cultures:['greek'],
    unique:false, slot:'cloak', fx:{ dip:1, prestige:1 }, qualityFx:{ dip:1 },
    art:{ kind:'tablionCloak', cloths:['#6d2352','#5a2a66'], trims:['#d8b455','#e4d8b8'] },
    desc:'A short purple cloak pinned at the right shoulder, with a rectangular panel called the tablion sewn on the front. Officials of the Roman court wore it on state occasions.' },
  byzantine_sagion: { name:'Roman Soldier’s Sagion', icon:'🧣', rarity:'common', value:20,
    yearMin:450, cultures:['greek', 'armenian', 'georgian'],
    unique:false, slot:'cloak', ageMin:12, militaryMarket:true, fx:{ health:0.001, battle:0.005 }, qualityFx:{ battle:0.005 },
    art:{ kind:'pinnedCloak', cloths:['#7a6a4a','#5e5a48'], threads:['#a08a58'] },
    desc:'A plain wool cloak pinned at the right shoulder, the campaign cloak of Roman horsemen. The handbooks of about 600 list a sagion among the rider’s clothes.' },
  georgian_court_mantle: { name:'Georgian Court Mantle', icon:'🧣', rarity:'fine', value:70,
    yearMin:1100, cultures:['georgian'],
    unique:false, slot:'cloak', fx:{ dip:1, prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'semicircularCloak', cloths:['#27436b','#7a2f2a'], trims:['#d8b455','#e4d8b8'], gems:['#8b2635'] },
    desc:'A long semicircular mantle with a broad jewelled border, as worn by rulers and nobles in the church paintings of Georgia around 1200.' },
  rus_korzno: { name:'Rus Korzno', icon:'🧣', rarity:'fine', value:50,
    yearMin:1000, cultures:['slavic', 'rus'],
    unique:false, slot:'cloak', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pinnedCloak', cloths:['#8b2635','#27436b'], threads:['#d0b46a','#c9bd9a'] },
    desc:'A cloak of good cloth fastened at the right shoulder with a brooch, worn by Rus princes and their retinues. Rus chronicles name the garment a korzno.' },
  rus_sable_mantle: { name:'Rus Fur-lined Mantle', icon:'🧥', rarity:'fine', value:80,
    yearMin:950, cultures:['slavic', 'rus'],
    unique:false, slot:'cloak', fx:{ dip:1, prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'furMantle', cloths:['#5e4632','#27436b'], threads:['#c8b490','#d0b46a'] },
    desc:'A long mantle lined with marten or sable. Furs were the chief export of the Rus lands, and the rich wore them as a mark of rank.' },
  steppe_felt_cloak: { name:'Steppe Felt Cloak', icon:'🧣', rarity:'fine', value:30,
    yearMin:450, cultures:['turkic', 'khazar', 'magyar', 'hunnic_451', 'oghuric_476', 'central_steppe_476'],
    unique:false, slot:'cloak', fx:{ mar:1 }, qualityFx:{ mar:0.5 },
    art:{ kind:'hoodedCloak', cloths:['#b9ad8e','#8d8466'], threads:['#6b2f2a'] },
    desc:'A hooded cloak of pressed felt that sheds rain and wind. Felt was the cloth of the steppe riders, made into tents, caps and cloaks.' },
  baltic_spiral_mantle: { name:'Bronze-spiral Mantle', icon:'🧣', rarity:'fine', value:40,
    yearMin:800, yearMax:1300, cultures:['baltic', 'finnic'],
    unique:false, slot:'cloak', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pinnedCloak', cloths:['#4a5a6e','#2f5c58'], threads:['#b8893f'], trims:['#b8893f','#a8702f'] },
    desc:'A woollen mantle with rows of small bronze spirals sewn along its edges, known from women’s and men’s graves in the Baltic and Finnic lands.' },

  /* gloves */
  byzantine_manikellia: { name:'Byzantine Manikellia', icon:'🧤', rarity:'common', value:40,
    yearMin:600, cultures:['greek', 'armenian', 'georgian'], requiresTech:'scale_lamellar',
    unique:false, slot:'gloves', ageMin:14, militaryMarket:true, fx:{ battle:0.01 }, qualityFx:{ battle:0.005 },
    art:{ kind:'gauntlets', metals:['#7d8484','#939fa6'], leathers:['#4b3a2a','#5b402b'] },
    desc:'Guards for the hand and forearm of iron or hardened leather plates, worn by heavy horsemen. Roman military writers list them with the rest of a horseman’s armor.' },
  steppe_falconer_glove: { name:'Steppe Falconer’s Glove', icon:'🧤', rarity:'fine', value:35,
    yearMin:700, cultures:['turkic', 'khazar', 'magyar'],
    unique:false, slot:'gloves', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'hawkingGlove', leathers:['#7a4a2e','#5e3a24'], trims:['#c9a24a'] },
    desc:'A long leather glove, stiff over the forearm, on which a hunting bird sits. Falconry was a favoured sport of steppe chiefs and their courts.' },
  northern_fur_mittens: { name:'Sheepskin Mittens', icon:'🧤', rarity:'fine', value:30,
    yearMin:800, cultures:['finnic', 'sami', 'baltic', 'slavic', 'rus'],
    unique:false, slot:'gloves', fx:{ health:0.001, prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'mittens', cloths:['#c9bd9a','#a8957a'], trims:['#6b4930'] },
    desc:'Thick mittens of wool or sheepskin, turned fur inwards. They kept a traveller’s hands warm through the long northern winters.' },

  /* garments */
  byzantine_skaramangion: { name:'Byzantine Skaramangion', icon:'🧥', rarity:'fine', value:60,
    yearMin:700, cultures:['greek'],
    unique:false, slot:'body', ageMin:10, fx:{ mar:1, prestige:0.5 }, qualityFx:{ mar:1 },
    art:{ kind:'ridingCoat', cloths:['#2f5c58','#6b3a2e','#3d4f6b'], threads:['#d0b46a','#c9bd9a'] },
    desc:'A close riding coat of Persian cut, open at the front and belted at the waist. Roman horsemen and officials took it up after the seventh century.' },
  byzantine_divitision: { name:'Byzantine Court Divitision', icon:'👘', rarity:'fine', value:130,
    yearMin:701, cultures:['greek'],
    unique:false, slot:'body', fx:{ prestige:1, dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'robeOfHonour', cloths:['#6d2352','#2f4a6e','#7d2e3a'], threads:['#d8b455','#e4d8b8'] },
    desc:'A long silk tunic with wide woven bands, the robe of the Roman court. Rulers gave such robes to officials and foreign envoys as marks of favor.' },
  steppe_kaftan: { name:'Steppe Riding Kaftan', icon:'🧥', rarity:'fine', value:45,
    yearMin:550, cultures:['turkic', 'khazar', 'magyar'],
    unique:false, slot:'body', ageMin:10, fx:{ mar:1 }, qualityFx:{ mar:0.5 },
    art:{ kind:'ridingCoat', lapped:true, cloths:['#2f5266','#7a3b2e'], threads:['#d0b46a','#c9bd9a'] },
    desc:'A long coat with a lapel that folds across the chest to the right, tied with a belt. Turkic and neighbouring riders wore it, and chiefs edged theirs with imported silk.' },
  khazar_silk_kaftan: { name:'Khazar Silk Kaftan', icon:'🧥', rarity:'fine', value:90,
    yearMin:700, yearMax:1000, cultures:['khazar'],
    unique:false, slot:'body', fx:{ dip:1, prestige:1 }, qualityFx:{ dip:1 },
    art:{ kind:'coat', cloths:['#3d4f6b','#8b2635','#2f5c58'], threads:['#d8b455','#e4d8b8'] },
    desc:'A coat of silk cut in the Central Asian fashion. Burials of the north Caucasus slopes hold silks that came from Byzantium, Central Asia and China.' },
  rus_kaftan: { name:'Rus Kaftan', icon:'🧥', rarity:'fine', value:55,
    yearMin:900, cultures:['slavic', 'rus'],
    unique:false, slot:'body', ageMin:10, fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'coat', cloths:['#27436b','#5e6a4e','#7a2f2a'], threads:['#c9a24a','#c9bd9a'] },
    desc:'A knee-length coat closed at the front with loops and buttons, worn over a shirt by well-off Rus. Burials in the Rus towns hold coats trimmed with silk and braid.' },
  slavic_embroidered_shirt: { name:'Embroidered Linen Shirt', icon:'👕', rarity:'fine', value:25,
    yearMin:900, cultures:['slavic', 'rus'],
    unique:false, slot:'body', fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'undertunic', cloths:['#e4dcc4','#d9cdac'], threads:['#8a2f2a','#27436b'] },
    desc:'A shirt of fine linen with embroidered collar, cuffs and hem, worn under other clothes. It marks a household that can spare time for needlework.' },
  georgian_court_gown: { name:'Georgian Court Gown', icon:'👗', rarity:'fine', value:90,
    yearMin:1100, cultures:['georgian'],
    unique:false, slot:'body', fx:{ dip:1, prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'gown', cloths:['#27436b','#7a2f2a','#2f5c58'], threads:['#d8b455','#e4d8b8'] },
    desc:'A long gown with close sleeves and bands of embroidery at the hem and wrists, as shown on ladies of the Georgian court in church paintings of about 1200.' },
  finnic_wool_dress: { name:'Finnic Wool Dress', icon:'👗', rarity:'fine', value:50,
    yearMin:800, yearMax:1300, cultures:['finnic', 'baltic'],
    unique:false, slot:'body', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'gown', cloths:['#3d4f6b','#2f5c58','#5e4632'], threads:['#b8893f','#c9ced0'] },
    desc:'A dress of dark wool pinned at the shoulders and hung with bronze chains and spirals, as read from women’s graves in Finland, Estonia and Latvia.' },

  /* armour */
  byzantine_kavadion: { name:'Byzantine Kavadion', icon:'🧥', rarity:'common', value:45,
    yearMin:600, cultures:['greek', 'armenian', 'georgian'],
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.025 }, qualityFx:{ battle:0.005 },
    art:{ kind:'paddedJack', cloths:['#c2b089','#8d7a5a'], threads:['#6b5636','#7a2f2a'] },
    desc:'A thick coat of cloth layers stitched with felt or wool between them, worn alone or under mail. The Roman handbooks of about 600 call it a kavadion.' },
  byzantine_lorikion: { name:'Byzantine Lorikion', icon:'🛡', rarity:'common', value:110,
    yearMin:600, cultures:['greek', 'armenian', 'georgian'], requiresTech:'mail_hauberks',
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'mail', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A long shirt of riveted iron rings reaching to the knee, the mail coat of the Roman army. Soldiers wore it over a padded coat.' },
  byzantine_klibanion: { name:'Byzantine Klibanion', icon:'🛡', rarity:'common', value:105,
    yearMin:900, cultures:['greek', 'armenian'], requiresTech:'scale_lamellar',
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'lamellar', metals:['#939fa6','#a8b0b0'], woods:['#68482b'], grips:['#7a2f2a'] },
    desc:'A cuirass of iron plates laced in overlapping rows, worn by the heavy horsemen of the tenth-century Roman army over a padded coat.' },
  caucasian_mail_coat: { name:'Caucasian Mail Coat', icon:'🛡', rarity:'common', value:100,
    yearMin:1000, cultures:['armenian', 'georgian'], requiresTech:'mail_hauberks',
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'mail', metals:['#8a9090','#a8b0b0'], woods:['#5c3f27'], grips:['#3a2c1e'] },
    desc:'A mail coat in the style of the Armenian and Georgian nobility, whose mounted warriors appear in mail in the church paintings and carvings of the Caucasus.' },
  steppe_lamellar_coat: { name:'Steppe Lamellar Coat', icon:'🛡', rarity:'common', value:95,
    yearMin:570, cultures:['turkic', 'khazar', 'magyar'], requiresTech:'scale_lamellar',
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'lamellar', metals:['#6d5138','#7d8484'], woods:['#4a2e1e'], grips:['#2e2119'] },
    desc:'A coat of small iron or hardened leather plates laced in rows. The Avars brought lamellar west, and the Turks and their neighbours wore it too.' },
  slavic_scale_shirt: { name:'Slavic Scale Shirt', icon:'🛡', rarity:'common', value:85,
    yearMin:950, cultures:['slavic', 'rus'], requiresTech:'scale_lamellar',
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.04 }, qualityFx:{ battle:0.005 },
    art:{ kind:'scale', metals:['#8a9090','#7d8484'], woods:['#5c3f27'], grips:['#3a2c1e'] },
    desc:'A shirt of small iron scales sewn to a cloth backing. Rus warriors of the tenth and eleventh centuries wore scale and lamellar as well as mail.' },
  rus_mail_shirt: { name:'Rus Mail Shirt', icon:'🛡', rarity:'common', value:105,
    yearMin:950, cultures:['slavic', 'rus'], requiresTech:'mail_hauberks',
    unique:false, slot:'body', ageMin:14, militaryMarket:true, fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'mail', metals:['#7d8484','#939fa6'], woods:['#4a2e22'], grips:['#2e2119'] },
    desc:'A short mail shirt with sleeves to the elbow, worn by Rus and Slavic warriors with the pointed iron helmet.' },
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

/* Technology impact of the East worn garments. The armour that needs a craft
   is made only where the county's realm knows it; cloaks, gloves, garments,
   padded coats and the plain cloaks of soldiers need none. Owned pieces and
   offers already made stay usable. */
if (FBDATA.techImpactReviews && FBDATA.techImpactReviews.features) {
  Object.assign(FBDATA.techImpactReviews.features, {
    equipment_byzantine_lorikion:{ mode:'hard', tech:['mail_hauberks'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of the Roman mail shirt requires mail_hauberks; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_caucasian_mail_coat:{ mode:'hard', tech:['mail_hauberks'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of the Caucasian mail coat requires mail_hauberks; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_rus_mail_shirt:{ mode:'hard', tech:['mail_hauberks'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of the Rus mail shirt requires mail_hauberks; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_byzantine_klibanion:{ mode:'hard', tech:['scale_lamellar'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of the klibanion requires scale_lamellar; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_steppe_lamellar_coat:{ mode:'hard', tech:['scale_lamellar'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of the steppe lamellar coat requires scale_lamellar; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_slavic_scale_shirt:{ mode:'hard', tech:['scale_lamellar'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of the Slavic scale shirt requires scale_lamellar; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_byzantine_manikellia:{ mode:'hard', tech:['scale_lamellar'],
      fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword and Round Shield remain available without technology.',
      rationale:'New production of plated hand guards requires scale_lamellar; existing objects and opened offers remain usable after knowledge or allegiance changes.' },
    equipment_east_worn_garments:{ mode:'none',
      rationale:'The East cloaks, gloves, garments and padded coats need no discovery. They use the cloak and gloves slots and the declared figure kinds, gate nothing of their own and add no new capability; each keeps its own year and culture limits, and owned pieces stay usable.' }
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
