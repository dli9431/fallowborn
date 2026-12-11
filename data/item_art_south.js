/* Item art profiles, South: how items look by the culture and period that
   made them. Entries join FBDATA.itemArtProfiles here; an id another file
   already declares is an error. The schema and the resolution chain are in
   docs/MODDING.md (Period appearance, Item art follows culture, faith and
   period).

   Every culture of the middle_eastern and african traditions, with the
   Moorish and Chorasmian children, has profiles whose years join without
   a gap, matching the periods of its wardrobes in data/wardrobes_south.js,
   so each bookmark from 451 to 1241 meets a profile of the item's own
   culture. Profiles patch the plain gear carried everywhere (swords,
   shields, bows, spears, helmets, belts and rings) by item id, never by
   art kind, so named treasures and regional items keep their own art.
   Each profile sets broad_sword. A culture's profiles patch the same
   fields of an item wherever they name it, so no field of one period's
   look carries over into another; an item a period leaves out follows
   the nearest period that names it. Shields become
   hide shields where hide was the rule (the Arab daraqa, the Berber lamt,
   the Nubian and Ethiopian cattle-hide shield), bows composite bows where
   the horn and sinew bow was the rule, and the Seljuk-age mace a flanged
   mace.

   Basis: attested profiles rest on surviving objects, period images or
   descriptions (named in the comment above each culture); approximated
   profiles name the culture and year they follow. Colours are game-scale
   material tendencies, not claims about any object. */
window.FBDATA = window.FBDATA || {};

FBDATA.item_art_south = {
  /* Arabs. Pre-Islamic poetry praises Yemeni and Indian blades, cane
     lances and hide shields; Umayyad and Abbasid finds and the Samarra
     paintings show silver-mounted straight swords, carnelian seal rings
     and the Persian composite bow; Ayyubid metalwork and the Maqamat show
     gilt fittings and the flanged mace. */
  south_arabic_jahiliyya:{ basis:'attested', culture:'arabic', yearMax:633,
    items:{
      broad_sword:{ metals:['#b7bfc0','#a3acae'], grips:['#3a2a20','#5b3822'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#a9aea8'], trims:['#5b3822'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      hunting_bow:{ kind:'bow', woods:['#9c7a44','#86663a'], trims:['#d8ccaa'] },
      leather_belt:{ leathers:['#5b3822','#4a3021'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#b4532f'] }
    } },
  south_arabic_umayyad:{ basis:'attested', culture:'arabic', yearMin:634, yearMax:749,
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#3a2a20','#2c2420'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#5b3822'] },
      kite_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#cfd3d2'], trims:['#5b3822'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#8e3a2a'] },
      leather_belt:{ leathers:['#5b3822','#4a3021'], metals:['#cfd3d2','#bfc4c4'] },
      signet_ring:{ metals:['#cfd3d2'], gems:['#a8452c'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#b4532f'] }
    } },
  south_arabic_abbasid:{ basis:'attested', culture:'arabic', yearMin:750, yearMax:1037,
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#2b2a2e','#3a2a20'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#2b2a2e'] },
      kite_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#cfd3d2'], trims:['#2b2a2e'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#2b2a2e'] },
      nasal_helm:{ metals:['#8f9696','#a5aaa7'], trims:['#c9a94f','#3a2a20'] },
      padded_jack:{ cloths:['#3a3836','#5a5048','#e3d8bb'], threads:['#c9a94f','#8e2f2a'] },
      leather_belt:{ leathers:['#2b2a2e','#4a3021'], metals:['#cfd3d2','#c9a94f'] },
      signet_ring:{ metals:['#cfd3d2'], gems:['#a8452c'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#2f4f8e'] }
    } },
  south_arabic_ayyubid:{ basis:'attested', culture:'arabic', yearMin:1038,
    items:{
      broad_sword:{ metals:['#c2c8c6','#d6b44e'], grips:['#3a2a20','#7a2f24'] },
      round_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#c9a94f'], trims:['#7a2f24'] },
      kite_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#c9a94f'], trims:['#7a2f24'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#7a2f24'] },
      turkish_mace:{ kind:'flangedMace', woods:['#5b3822','#4a3021'], metals:['#9aa2a2','#c9a94f'], trims:['#7a2f24'] },
      nasal_helm:{ metals:['#8f9696','#a5aaa7'], trims:['#c9a94f','#7a2f24'] },
      padded_jack:{ cloths:['#8e3a2a','#e3d8bb','#3f5a6e'], threads:['#c9a94f','#2b2a2e'] },
      leather_belt:{ leathers:['#7a2f24','#4a3021'], metals:['#c9a94f','#cfd3d2'] },
      signet_ring:{ metals:['#cfd3d2'], gems:['#a8452c'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#3fa7a0'] }
    } },

  /* Persians. Sasanian silver plates, reliefs and grave finds show long
     straight swords with gilt scabbard slides and garnet settings, the
     composite bow, ridged helmets and garnet seals; under the caliphs the
     Nishapur and Rayy finds add turquoise; Seljuk painted wares and
     metalwork show the flanged mace and gilt fittings. */
  south_persian_sasanian:{ basis:'attested', culture:'persian', yearMax:650,
    items:{
      broad_sword:{ metals:['#b7bfc0','#d6b44e'], grips:['#5b3822','#8d1f2c'], gems:['#8d1f2c','#a32b30'] },
      round_shield:{ woods:['#6e4430','#8e3a2a'], metals:['#c9a94f','#a9aea8'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#8d1f2c'] },
      steppe_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#8d1f2c'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#aeb6b6','#c9a94f'] },
      nasal_helm:{ metals:['#a5aaa7','#c8cdc6'], trims:['#c9a94f','#d6b44e'] },
      leather_belt:{ leathers:['#5b3822','#3a2a20'], metals:['#d6b44e','#c9a94f'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#8d1f2c','#a32b30'] },
      signet_ring:{ metals:['#d6b44e'], gems:['#8d1f2c'] }
    } },
  south_persian_caliphal:{ culture:'persian', yearMin:651, yearMax:999,
    basis:{ from:'persian', year:650, reason:'Khurasani and Rayy workshops kept Sasanian fittings, adding turquoise and caliphal silver.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#5b3822','#3a2a20'], gems:['#3fa7a0','#8d1f2c'] },
      round_shield:{ woods:['#6e4430','#4a5a6e'], metals:['#cfd3d2','#a9aea8'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      steppe_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#aeb6b6','#c4c9c6'] },
      nasal_helm:{ metals:['#a5aaa7','#c8cdc6'], trims:['#cfd3d2','#c9a94f'] },
      leather_belt:{ leathers:['#5b3822','#3a2a20'], metals:['#cfd3d2','#c9a94f'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#3fa7a0','#5bb5a8'] },
      signet_ring:{ metals:['#cfd3d2'], gems:['#a8452c'] }
    } },
  south_persian_seljuk:{ basis:'attested', culture:'persian', yearMin:1000,
    items:{
      broad_sword:{ metals:['#c2c8c6','#d6b44e'], grips:['#3a2a20','#2f4f8e'], gems:['#3fa7a0'] },
      round_shield:{ woods:['#8a663d','#6e4430'], metals:['#c9a94f','#a9aea8'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      steppe_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      turkish_mace:{ kind:'flangedMace', woods:['#5b3822','#4a3021'], metals:['#9aa2a2','#c9a94f'], trims:['#3fa7a0'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#aeb6b6','#c4c9c6'] },
      nasal_helm:{ metals:['#8f9696','#a5aaa7'], trims:['#c9a94f','#d6b44e'] },
      leather_belt:{ leathers:['#3a2a20','#4f301f'], metals:['#c9a94f','#cfd3d2'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#3fa7a0','#5bb5a8'] },
      signet_ring:{ metals:['#cfd3d2'], gems:['#3fa7a0'] }
    } },

  /* Chorasmians. Khwarazmian metalwork is thinly published, so each period
     follows the neighbouring Persian record. */
  south_chorasmian_early:{ culture:'chorasmian', yearMax:711,
    basis:{ from:'persian', year:600, reason:'Khwarazm used the Sasanian and Sogdian bow, sword and belt fittings of its neighbours.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#d6b44e'], grips:['#5b3822','#3a2a20'], gems:['#8d1f2c'] },
      round_shield:{ woods:['#6e4430','#4a5a6e'], metals:['#c9a94f','#a9aea8'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#8d1f2c'] },
      steppe_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#8d1f2c'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#3a2a20','#5b3822'], metals:['#cfd3d2','#d6b44e'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#8d1f2c','#a32b30'] }
    } },
  south_chorasmian_caliphal:{ culture:'chorasmian', yearMin:712, yearMax:999,
    basis:{ from:'persian', year:800, reason:'Khwarazm under the caliphs follows the workshops of neighbouring Khurasan.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#5b3822','#3a2a20'], gems:['#3fa7a0'] },
      round_shield:{ woods:['#6e4430','#4a5a6e'], metals:['#cfd3d2','#a9aea8'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      steppe_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#3a2a20','#5b3822'], metals:['#cfd3d2','#c9a94f'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#3fa7a0','#5bb5a8'] }
    } },
  south_chorasmian_khwarazmshah:{ culture:'chorasmian', yearMin:1000,
    basis:{ from:'persian', year:1150, reason:'The Khwarazmshahs armed in the Seljuk manner of their Persian neighbours.' },
    items:{
      broad_sword:{ metals:['#c2c8c6','#d6b44e'], grips:['#3a2a20','#2f4f8e'], gems:['#3fa7a0'] },
      round_shield:{ woods:['#8a663d','#6e4430'], metals:['#c9a94f','#a9aea8'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      steppe_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#3fa7a0'] },
      turkish_mace:{ kind:'flangedMace', woods:['#5b3822','#4a3021'], metals:['#9aa2a2','#c9a94f'], trims:['#3fa7a0'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#3a2a20','#4f301f'], metals:['#c9a94f','#cfd3d2'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#3fa7a0','#5bb5a8'] }
    } },

  /* Syriacs. Late Roman Syrian finds show iron swords with bronze fittings,
     painted wooden shields and niello silver rings; under Islam the
     Christian towns bought from the same markets as their Arab
     neighbours. */
  south_syriac_roman:{ basis:'attested', culture:'syriac', yearMax:633,
    items:{
      broad_sword:{ metals:['#a9b0ae','#a8834a'], grips:['#4a3021','#3a2a20'] },
      round_shield:{ kind:'shield', leathers:['#8e3a2a','#4a5a6e'], woods:['#8e3a2a','#4a5a6e'],
        metals:['#a8834a','#a9aea8'], trims:['#a8834a'] },
      ash_spear:{ woods:['#7a5632','#5c3f27'], metals:['#a9b0ae','#c4c9c6'] },
      spangenhelm:{ metals:['#a5aaa7','#c8cdc6'], trims:['#a8834a'] },
      leather_belt:{ leathers:['#4a3021','#5b3822'], metals:['#a8834a','#8e6f3e'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#2b2a2e','#8d1f2c'] }
    } },
  south_syriac_islamic:{ culture:'syriac', yearMin:634,
    basis:{ from:'arabic', year:800, reason:'Syriac Christians under the caliphs bought arms and ornaments from the same markets as Arabs.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#3a2a20','#4a3021'] },
      round_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#cfd3d2'], trims:['#4a3021'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      hunting_bow:{ kind:'compositeBow', woods:['#6b4a2b','#4f3622'], trims:['#d8ccaa','#4a3021'] },
      leather_belt:{ leathers:['#4a3021','#5b3822'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#2b2a2e'] }
    } },

  /* Copts. Egyptian grave finds of the late Roman age keep wooden
     shields, bronze fittings and bronze rings; under Islam the Fustat
     finds show the arms and ornaments of the Egyptian market. */
  south_coptic_roman:{ basis:'attested', culture:'coptic', yearMax:640,
    items:{
      broad_sword:{ metals:['#a9b0ae','#a8834a'], grips:['#6b4930','#4a3021'] },
      round_shield:{ kind:'shield', leathers:['#9c7a44','#6e4430'], woods:['#9c7a44','#6e4430'],
        metals:['#a8834a','#8e6f3e'], trims:['#a8834a'] },
      ash_spear:{ woods:['#9c7a44','#86663a'], metals:['#a9b0ae','#c4c9c6'] },
      leather_belt:{ leathers:['#6b4930','#4a3021'], metals:['#a8834a','#8e6f3e'] },
      silver_ring:{ metals:['#a8834a','#cfd3d2'], gems:['#2f6a58','#8d1f2c'] }
    } },
  south_coptic_islamic:{ culture:'coptic', yearMin:641,
    basis:{ from:'arabic', year:1000, reason:'Christian Egypt used the arms and ornaments of the Fatimid and Ayyubid markets.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#4a3021','#6b4930'] },
      round_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#cfd3d2'], trims:['#4a3021'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#6b4930','#4a3021'], metals:['#cfd3d2','#a8834a'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#2f6a58','#a8452c'] }
    } },

  /* Berbers. Corippus describes Moorish hide shields and javelins; al-Bakri
     and later writers describe the lamt shield of oryx hide, cane lances
     and silver ornaments of the Maghrib. */
  south_berber_mauri:{ basis:'attested', culture:'berber', yearMax:699,
    items:{
      broad_sword:{ metals:['#a9b0ae','#8f9696'], grips:['#5b3822','#3a2a20'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#a9aea8'], trims:['#5b3822'] },
      kite_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#a9aea8'], trims:['#5b3822'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#a9b0ae','#c4c9c6'] },
      leather_belt:{ leathers:['#5b3822','#7a5232'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#2f6a58'] }
    } },
  south_berber_islamic:{ basis:'attested', culture:'berber', yearMin:700,
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#2b2a2e','#5b3822'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#2b2a2e'] },
      kite_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#2b2a2e'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      hunting_bow:{ woods:['#9c7a44','#86663a'], trims:['#d8ccaa'] },
      leather_belt:{ leathers:['#7a2f24','#5b3822'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#2f6a58'] }
    } },

  /* Moors. Late antique: the Mauri arms Corippus describes, with the gilded
     insignia the empire gave their kings. Later: the Islamic Berber
     Maghrib. */
  south_moorish_mauri:{ basis:'attested', culture:'moorish', yearMax:649,
    items:{
      broad_sword:{ metals:['#a9b0ae','#c9a94f'], grips:['#5b3822','#3a2a20'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#c9a94f'], trims:['#5b3822'] },
      kite_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#c9a94f'], trims:['#5b3822'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#a9b0ae','#c4c9c6'] },
      leather_belt:{ leathers:['#5b3822','#7a5232'], metals:['#c9a94f','#cfd3d2'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#a8452c','#2f6a58'] }
    } },
  south_moorish_islamic:{ culture:'moorish', yearMin:650,
    basis:{ from:'berber', year:1050, reason:'The Moorish lowlands share the hide shields, cane lances and silver of the Islamic Berber Maghrib.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#2b2a2e','#5b3822'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#2b2a2e'] },
      kite_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#2b2a2e'] },
      ash_spear:{ woods:['#a88a54','#947542'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#7a2f24','#5b3822'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#2f6a58'] }
    } },

  /* Andalusis. The emirate first used Syrian Umayyad fittings; from the
     ninth century the Cordoban ivories and silver caskets, the hide
     adarga and the gilt sword fittings of the taifa courts are attested. */
  south_andalusi_emirate:{ culture:'andalusi', yearMax:821,
    basis:{ from:'arabic', year:740, reason:'The emirate of Cordoba first used the arms and fittings of Umayyad Syria.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#3a2a20','#2c2420'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#cfd3d2'], trims:['#5b3822'] },
      kite_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#cfd3d2'], trims:['#5b3822'] },
      ash_spear:{ woods:['#8a663d','#68482b'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#5b3822','#4a3021'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#a8452c','#b4532f'] }
    } },
  south_andalusi_cordoban:{ basis:'attested', culture:'andalusi', yearMin:822,
    items:{
      broad_sword:{ metals:['#c2c8c6','#d6b44e'], grips:['#7a2f24','#2f6a58'] },
      round_shield:{ kind:'hideShield', leathers:['#d4bd8a','#c4a672'], metals:['#c9a94f'], trims:['#7a2f24'] },
      kite_shield:{ kind:'hideShield', leathers:['#c9a875','#b48d58'], metals:['#c9a94f'], trims:['#7a2f24'] },
      ash_spear:{ woods:['#8a663d','#68482b'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#7a2f24','#2f6a58'], metals:['#c9a94f','#cfd3d2'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#2f6a58','#8d1f2c'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#2f6a58','#a8452c'] }
    } },

  /* Nubians. The Ballana and Qustul tombs (4th to 6th centuries) hold
     silver crowns, archers' bows, swords and leather; the Qasr Ibrim and
     Faras finds of Christian Nubia keep cattle-hide shields, bows and
     painted leather. */
  south_nubian_ballana:{ basis:'attested', culture:'nubian', yearMax:542,
    items:{
      broad_sword:{ metals:['#a9b0ae','#cfd3d2'], grips:['#6b4226','#4a3021'] },
      round_shield:{ kind:'hideShield', leathers:['#6b4226','#7a5232'], metals:['#cfd3d2'], trims:['#3a2a20'] },
      hunting_bow:{ woods:['#7c5a33','#5e3f24'], trims:['#c9bd9a'] },
      ash_spear:{ woods:['#7c5a33','#5e3f24'], metals:['#a9b0ae','#c4c9c6'] },
      leather_belt:{ leathers:['#6b4226','#8e3a2a'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#8d1f2c','#2f6a58'] }
    } },
  south_nubian_christian:{ basis:'attested', culture:'nubian', yearMin:543,
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#6b4226','#3a2a20'] },
      round_shield:{ kind:'hideShield', leathers:['#6b4226','#7a5232'], metals:['#cfd3d2'], trims:['#8e3a2a'] },
      hunting_bow:{ woods:['#7c5a33','#5e3f24'], trims:['#c9bd9a'] },
      ash_spear:{ woods:['#7c5a33','#5e3f24'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#6b4226','#8e3a2a'], metals:['#cfd3d2','#c9a94f'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#8d1f2c','#2f6a58'] }
    } },

  /* Abyssinians. Aksumite coins, inscriptions and site finds show gold,
     ivory and the long spear; later highland practice keeps the
     cattle-hide shield with silver bosses. */
  south_abyssinian_aksum:{ basis:'attested', culture:'abyssinian', yearMax:959,
    items:{
      broad_sword:{ metals:['#a9b0ae','#d6b44e'], grips:['#e6dcc0','#6b4226'] },
      round_shield:{ kind:'hideShield', leathers:['#6b4226','#7a5232'], metals:['#d6b44e'], trims:['#3a2a20'] },
      ash_spear:{ woods:['#7c5a33','#5e3f24'], metals:['#a9b0ae','#c4c9c6'] },
      leather_belt:{ leathers:['#6b4226','#4a3021'], metals:['#d6b44e','#c9a94f'] },
      gold_ring:{ metals:['#d6b44e','#c9a94f'], gems:['#8d1f2c','#2f6a58'] }
    } },
  south_abyssinian_zagwe:{ culture:'abyssinian', yearMin:960,
    basis:{ from:'abyssinian', year:900, reason:'Zagwe-period objects are few; the Aksumite spear and hide shield carry on with silver mounts.' },
    items:{
      broad_sword:{ metals:['#b7bfc0','#cfd3d2'], grips:['#e6dcc0','#6b4226'] },
      round_shield:{ kind:'hideShield', leathers:['#6b4226','#7a5232'], metals:['#cfd3d2'], trims:['#8e3a2a'] },
      ash_spear:{ woods:['#7c5a33','#5e3f24'], metals:['#aeb6b6','#c4c9c6'] },
      leather_belt:{ leathers:['#6b4226','#4a3021'], metals:['#cfd3d2','#bfc4c4'] },
      silver_ring:{ metals:['#cfd3d2','#bfc4c4'], gems:['#8d1f2c','#2f6a58'] }
    } },
  /* ----- Figures and garments: South garment art ----- */
  /* Tradition profiles for the worn pieces of data/items_south.js. A culture
     above already owns every year, so these two traditions carry the
     garment patches and each culture reaches them through its tradition
     link. Both periods name every piece they recolour, because an item a
     period leaves out follows the nearest period that names it. Period
     colours are game-scale tendencies: dull iron and dark court cloth in
     the early caliphate, brighter silk, gilt trim and bright steel under
     the Seljuk, Fatimid and Ayyubid courts. */
  south_garments_middle_eastern_early:{
    basis:{ from:'arabic', year:850,
      reason:'Garments of the Muslim lands follow the dark court cloth, plain wool and dull iron of the first caliphal centuries.' },
    tradition:'middle_eastern', yearMax:999,
    items:{
      tailasan_shawl:{ cloths:['#3f5a4a','#2f3a46'], threads:['#b9a56a'] },
      abbasid_black_mantle:{ cloths:['#26262b','#1f2428'], threads:['#c9a94f'] },
      abbasid_black_khila:{ cloths:['#26262b','#2f3338'], threads:['#c9a94f','#e3d8bb'] },
      qaba_coat:{ cloths:['#5e7a5a','#3f5a7a'], threads:['#c9a94f'] },
      sufi_khirqa:{ cloths:['#6b5a42','#4a4036'], threads:['#9a835b'] },
      dir_mail_shirt:{ metals:['#8d9699','#a8b0b0'] },
      jawshan_cuirass:{ metals:['#8d9699','#a8b0b0'], woods:['#68482b'], grips:['#422e23'] }
    }
  },
  south_garments_middle_eastern_high:{
    basis:{ from:'persian', year:1100,
      reason:'Garments of the Muslim lands follow the silk and gilt trim of the Seljuk, Fatimid and Ayyubid courts.' },
    tradition:'middle_eastern', yearMin:1000,
    items:{
      tailasan_shawl:{ cloths:['#2f4a6e','#3f5a4a'], threads:['#d6b348'] },
      abbasid_black_mantle:{ cloths:['#2b2b33','#232830'], threads:['#d6b348'] },
      abbasid_black_khila:{ cloths:['#2b2b33','#33383e'], threads:['#d6b348','#efe8d6'] },
      qaba_coat:{ cloths:['#7a2f3a','#2f4a6e'], threads:['#d6b348','#e3d8bb'] },
      sufi_khirqa:{ cloths:['#5e4a36','#46392e'], threads:['#9a835b'] },
      dir_mail_shirt:{ metals:['#939fa6','#c4ccd0'] },
      jawshan_cuirass:{ metals:['#a8b0b0','#cfd3d2'], woods:['#68482b'], grips:['#422e23'] }
    }
  },
  south_garments_african:{
    basis:{ from:'coptic', year:850,
      reason:'Garments of the Nile and the highlands follow the linen and wool of Egyptian weaving and the gilt trim of the Christian courts.' },
    tradition:'african',
    items:{
      coptic_hooded_mantle:{ cloths:['#7d6244','#5e4632'], threads:['#9b2a2a','#2f4a6e'] },
      coptic_clavi_tunic:{ cloths:['#e3d8bb','#d7c7a0'], threads:['#9b2a2a','#2f4a6e'] },
      nubian_court_cape:{ cloths:['#7a2f3a','#8e2f2a'], threads:['#d6b348','#e8dcc0'] },
      aksumite_gilt_linen_robe:{ cloths:['#efe8d6','#e3d8bb'], threads:['#c9a23c','#d6b348'] }
    }
  },
  /* ----- end south garment art ----- */
};

(function () {
  'use strict';
  FBDATA.itemArtProfiles = FBDATA.itemArtProfiles || {};
  Object.keys(FBDATA.item_art_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.itemArtProfiles, id))
      throw new Error('Duplicate item art profile: ' + id);
    FBDATA.itemArtProfiles[id] = FBDATA.item_art_south[id];
  });
})();
