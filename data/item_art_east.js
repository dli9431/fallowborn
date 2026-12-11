/* Item art profiles, East: how items look by the culture and period that
   made them. Entries join FBDATA.itemArtProfiles here; an id another file
   already declares is an error. Schema: docs/MODDING.md (Period
   appearance, Item art follows culture, faith and period).

   Profiles cover the byzantine_caucasian, slavic_baltic, steppe and uralic
   cultures. Each culture's profiles cover every year without a gap, and
   every profile of one culture patches the same items and fields, so a
   value set for one period never carries into another. Only everyday
   gear whose look varied by people and period is patched; named and
   treasure items keep their own art. Start-only cultures follow their
   parent's profiles (the Isaurians of 476 the Greek, the Khitan court of
   1204 the Turkic); the parentless steppe followings of 476 follow the
   steppe tradition profiles. Each profile is attested, or approximated
   from a named neighbour with a one-line reason. */
window.FBDATA = window.FBDATA || {};

FBDATA.item_art_east = {
  /* Greeks: clavi tunics and gilded belt fittings of the late Roman army;
     the cross worn by every Christian rank; composite bows throughout
     (the Strategikon); almond-shaped kite shields from the late tenth
     century (the Menologion of Basil II). */
  east_greek_late_antique:{
    basis:'attested', culture:'greek', yearMax:599,
    items:{
      padded_jack:{ bands:true, lapped:false, cloths:['#d9cdac','#c9b98f'], threads:['#4b2f52','#7a2f2a'] },
      leather_belt:{ metals:['#c7a154','#b58b46'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] },
      round_shield:{ woods:['#7a2f2a','#385064','#d9cdac'] }
    }
  },
  east_greek_middle:{
    basis:'attested', culture:'greek', yearMin:600, yearMax:959,
    items:{
      padded_jack:{ bands:false, lapped:false, cloths:['#c2b089','#8d7a5a'], threads:['#6b5636','#7a2f2a'] },
      leather_belt:{ metals:['#c8b678','#b3a16d'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] },
      round_shield:{ woods:['#7a2f2a','#27436b','#6e4430'] }
    }
  },
  east_greek_late:{
    basis:'attested', culture:'greek', yearMin:960,
    items:{
      padded_jack:{ bands:false, lapped:false, cloths:['#c2b089','#8d7a5a'], threads:['#6b5636','#7a2f2a'] },
      leather_belt:{ metals:['#c8b678','#b3a16d'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'kiteShield', woods:['#7a2f2a','#27436b'], metals:['#c8a04a','#9aa2a2'] },
      round_shield:{ woods:['#7a2f2a','#27436b','#6e4430'] }
    }
  },
  /* Armenians: Iranian-style crossed coats under the marzpans and emirs,
     kermes red cloth, the cross, steppe bows; kite shields with the
     Byzantine annexations of the eleventh century. */
  east_armenian_early:{
    basis:{ from:'persian', year:600,
      reason:'Armenian noble houses wore Sasanian-style crossed riding coats and shot Iranian composite bows.' },
    culture:'armenian', yearMax:999,
    items:{
      padded_jack:{ lapped:true, bands:false, cloths:['#8b2635','#2f5c58'], threads:['#c9a24a','#d8cfae'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] }
    }
  },
  east_armenian_late:{
    basis:'attested', culture:'armenian', yearMin:1000,
    items:{
      padded_jack:{ lapped:true, bands:false, cloths:['#9b2a2a','#3d4f6b'], threads:['#d0b46a','#d8cfae'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'kiteShield', woods:['#9b2a2a','#3d4f6b'], metals:['#c8a04a','#9aa2a2'] }
    }
  },
  /* Georgians: as the Armenians before the united kingdom; warrior saints
     with almond shields in eleventh- and twelfth-century frescoes. */
  east_georgian_early:{
    basis:{ from:'armenian', year:800,
      reason:'Iberian princes shared the Iranian-style coats and arms of their Armenian neighbours.' },
    culture:'georgian', yearMax:999,
    items:{
      padded_jack:{ lapped:true, bands:false, cloths:['#6b3a2e','#2f5c58'], threads:['#c9a24a','#d8cfae'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] }
    }
  },
  east_georgian_late:{
    basis:'attested', culture:'georgian', yearMin:1000,
    items:{
      padded_jack:{ lapped:true, bands:false, cloths:['#7a2f2a','#27436b'], threads:['#d0b46a','#d8cfae'] },
      devotional_pendant:{ cross:true },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'kiteShield', woods:['#7a2f2a','#27436b'], metals:['#c8a04a','#9aa2a2'] }
    }
  },
  /* Slavs: twisted neck rings (grivny) in silver and bronze; linen and
     wool in earth tones. */
  east_slavic_early:{
    basis:{ from:'slavic', year:950,
      reason:'Early Slavic finds are thin; neck rings and plain cloth follow the tenth-century graves.' },
    culture:'slavic', yearMax:899,
    items:{
      torc:{ kind:'torc', metals:['#b8893f','#c9ced0'] },
      padded_jack:{ cloths:['#a8957a','#76664a'], threads:['#8a3a2e','#6b5636'] }
    }
  },
  east_slavic_late:{
    basis:'attested', culture:'slavic', yearMin:900,
    items:{
      torc:{ kind:'torc', metals:['#c9ced0','#b8893f'] },
      padded_jack:{ cloths:['#a8957a','#5e6a4e'], threads:['#8a3a2e','#c9a24a'] }
    }
  },
  /* Rus: Thor's hammer pendants in pagan Rus graves (Gnezdovo), crosses
     after the conversion of 988; silver neck rings; composite bows taken
     from the steppe; almond shields of the Kievan druzhina. */
  east_rus_pagan:{
    basis:'attested', culture:'rus', yearMax:987,
    items:{
      devotional_pendant:{ hammer:true, cross:false },
      torc:{ kind:'torc', metals:['#c9ced0','#b9c0c2'] },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] },
      round_shield:{ woods:['#8b2635','#6e4430','#385064'] }
    }
  },
  east_rus_christian:{
    basis:'attested', culture:'rus', yearMin:988,
    items:{
      devotional_pendant:{ hammer:false, cross:true },
      torc:{ kind:'torc', metals:['#c9ced0','#b9c0c2'] },
      steppe_bow:{ kind:'compositeBow' },
      kite_shield:{ kind:'kiteShield', woods:['#8b2635','#27436b'], metals:['#9aa2a2','#c0bfb0'] },
      round_shield:{ woods:['#8b2635','#6e4430','#385064'] }
    }
  },
  /* Balts: twisted bronze neck rings and amber, worn through the period. */
  east_baltic:{
    basis:'attested', culture:'baltic',
    items:{
      torc:{ kind:'torc', metals:['#b8893f','#a8702f'] },
      torc_of_old_kings:{ kind:'torc', metals:['#b8893f','#c8a04a'] },
      amber_beads:{ gems:['#c8862e','#d89a3a'] }
    }
  },
  /* Magyars: steppe sabres, composite bows, small hide shields and belts
     with silver mounts in the Conquest-period graves; straight swords and
     Latin shields in the Christian kingdom, the bow kept. */
  east_magyar_conquest:{
    basis:{ from:'turkic', year:850,
      reason:'Conquest-period Magyar graves hold sabres, composite bows and mounted belts like the Turkic steppe.' },
    culture:'magyar', yearMax:999,
    items:{
      broad_sword:{ curve:true },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'hideShield' },
      kite_shield:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] },
      leather_belt:{ metals:['#c9ced0','#cbb06a'] },
      padded_jack:{ lapped:true, cloths:['#5e4632','#2f5266'], threads:['#c9bd9a','#c8a04a'] }
    }
  },
  east_magyar_kingdom:{
    basis:{ from:'german', year:1000,
      reason:'After Stephen the Hungarian kingdom took up Latin swords and shields; riders kept the composite bow.' },
    culture:'magyar', yearMin:1000,
    items:{
      broad_sword:{ curve:false },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'shield' },
      kite_shield:{ kind:'kiteShield', woods:['#8b2635','#e6e2d4'], metals:['#9aa2a2','#c0bfb0'] },
      leather_belt:{ metals:['#9b8250','#b3a16d'] },
      padded_jack:{ lapped:false, cloths:['#76664a','#53624b'], threads:['#b49a69','#9a835b'] }
    }
  },
  /* Turkic peoples: straight swords in the Hunnic and early Turk age,
     curved sabres from the eighth century; composite bows, small round
     hide shields, silver-mounted belts and crossed caftans throughout. */
  east_turkic_early:{
    basis:'attested', culture:'turkic', yearMax:699,
    items:{
      broad_sword:{ curve:false },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'hideShield' },
      leather_belt:{ metals:['#c9ced0','#cbb06a'] },
      padded_jack:{ lapped:true, cloths:['#5e4632','#7a3b2e'], threads:['#c9bd9a','#c8a04a'] }
    }
  },
  east_turkic_late:{
    basis:'attested', culture:'turkic', yearMin:700,
    items:{
      broad_sword:{ curve:true },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'hideShield' },
      leather_belt:{ metals:['#c9ced0','#cbb06a'] },
      padded_jack:{ lapped:true, cloths:['#2f5266','#7a3b2e'], threads:['#d0b46a','#c9bd9a'] }
    }
  },
  east_khazar:{
    basis:{ from:'turkic', year:750,
      reason:'Khazar graves of the Saltovo culture hold the same sabres, bows and mounted belts as the Turkic khaganates.' },
    culture:'khazar',
    items:{
      broad_sword:{ curve:true },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'hideShield' },
      leather_belt:{ metals:['#c9ced0','#cbb06a'] },
      padded_jack:{ lapped:true, cloths:['#3d4f6b','#6b3a2e'], threads:['#c9bd9a','#c8a04a'] }
    }
  },
  /* Finnic peoples: bronze neck rings and penannular brooches; Sami follow
     them in bronze and pewter. */
  east_finnic_early:{
    basis:{ from:'finnic', year:1000,
      reason:'Earlier Finnic metalwork is little known; it follows the Viking-age bronze neck rings.' },
    culture:'finnic', yearMax:799,
    items:{
      torc:{ kind:'torc', metals:['#b8893f','#a8702f'] },
      amber_beads:{ gems:['#c8862e','#9aa4ac'] }
    }
  },
  east_finnic_late:{
    basis:'attested', culture:'finnic', yearMin:800,
    items:{
      torc:{ kind:'torc', metals:['#b8893f','#c9ced0'] },
      amber_beads:{ gems:['#c8862e','#9aa4ac'] }
    }
  },
  east_sami:{
    basis:{ from:'finnic', year:1000,
      reason:'Sami metalwork of the period came largely by trade; neck rings follow neighbouring Finnic bronze.' },
    culture:'sami',
    items:{
      torc:{ kind:'torc', metals:['#a8a89a','#b8893f'] },
      amber_beads:{ gems:['#c8862e','#9aa4ac'] }
    }
  },
  /* Steppe peoples without a culture record of their own follow the
     Turkic profiles. */
  east_steppe_early:{
    basis:{ from:'turkic', year:476,
      reason:'Steppe peoples without their own record follow the Turkic arms of the Hunnic age.' },
    tradition:'steppe', yearMax:699,
    items:{
      broad_sword:{ curve:false },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'hideShield' },
      leather_belt:{ metals:['#c9ced0','#cbb06a'] },
      padded_jack:{ lapped:true, cloths:['#5e4632','#7a3b2e'], threads:['#c9bd9a','#c8a04a'] }
    }
  },
  east_steppe_late:{
    basis:{ from:'turkic', year:800,
      reason:'Steppe peoples without their own record follow the Turkic sabres and bows of the khaganates.' },
    tradition:'steppe', yearMin:700,
    items:{
      broad_sword:{ curve:true },
      steppe_bow:{ kind:'compositeBow' },
      hunting_bow:{ kind:'compositeBow' },
      round_shield:{ kind:'hideShield' },
      leather_belt:{ metals:['#c9ced0','#cbb06a'] },
      padded_jack:{ lapped:true, cloths:['#2f5266','#7a3b2e'], threads:['#d0b46a','#c9bd9a'] }
    }
  },
  /* ----- Figures and garments: East garment art ----- */
  /* ----- end east garment art ----- */
};

(function () {
  'use strict';
  FBDATA.itemArtProfiles = FBDATA.itemArtProfiles || {};
  Object.keys(FBDATA.item_art_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.itemArtProfiles, id))
      throw new Error('Duplicate item art profile: ' + id);
    FBDATA.itemArtProfiles[id] = FBDATA.item_art_east[id];
  });
})();
