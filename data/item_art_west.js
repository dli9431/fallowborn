/* Item art profiles, West: how items look by the culture and period that
   made them. Entries join FBDATA.itemArtProfiles here; an id another file
   already declares is an error. The item art selection (FB.periodItemArt,
   docs/MODDING.md, Period appearance) reads them by an item's origin, else
   by its holder's culture and the current year.

   The profiles patch the plain everyday gear every start carries (sword,
   round and kite shields, helmet, axe, spear, seax, neck ring and
   devotional pendant). Named and period treasures keep their own art. Each
   tradition (romance, west_european, celtic) sets the common look of its
   period; each West culture adds a few distinctive items, and its profiles
   join with no gap and the outer ones are open, so a culture finds art of
   its own at every bookmark and later. Every profile of one owner sets the
   same item fields, so no period's art leaks into another through the
   nearest-profile link. Bookmark-only cultures (gallo_roman, alamannic,
   brittonic and the rest) follow their parent culture's profiles.

   Basis 'attested' follows period evidence (grave finds, hoards,
   sculpture, manuscripts and writers of the time); an approximation names
   the culture, tradition and year it follows. Art kinds from
   js/portrait_item_art.js used here: francisca (the Frankish and early
   English throwing axe), kiteShield (the long shield of the eleventh and
   twelfth centuries), torc (neck rings) and amuletCase. */
window.FBDATA = window.FBDATA || {};

FBDATA.item_art_west = {
  /* ----- traditions: the common look of each period ----- */
  /* Late Roman arms: the spatha with a bone grip, painted oval shields of
     the units, gilded ridge helmets and the torques of military honours. */
  west_romance_late_roman:{ basis:'attested', tradition:'romance', yearMax:599,
    items:{
      broad_sword:{ metals:['#b9c1c2','#d0d4d0'], grips:['#d8cfae','#5a351d'], gems:['#c8a04a'], pattern:false },
      round_shield:{ woods:['#a8322b','#3f5a78','#d6b044'], metals:['#c9ced0','#a9b0b0'] },
      kite_shield:{ kind:'shield', woods:['#a8322b','#3f5a78'], metals:['#c9ced0'] },
      nasal_helm:{ kind:'ridgeHelm', metals:['#a9b0b0','#d6b044'] },
      bearded_axe:{ metals:['#aab1b0','#c3cbcb'], woods:['#6b4a2b'] },
      ash_spear:{ metals:['#aeb6b6','#c3cbcb'], wings:false },
      torc:{ kind:'torc' }
    } },
  west_romance_early:{ tradition:'romance', yearMin:600, yearMax:999,
    basis:{ from:'west_european', year:800, reason:'Romance kingdoms arm much like their Frankish and Lombard neighbours.' },
    items:{
      broad_sword:{ metals:['#c3cbcb','#d6dad5'], grips:['#5a351d','#3a2a20'], gems:['#c8a04a'], pattern:true },
      round_shield:{ woods:['#8a2f2a','#3f5a78','#7a5531'], metals:['#8f9696','#b9b8aa'] },
      kite_shield:{ kind:'shield', woods:['#8a2f2a','#7a5531'], metals:['#8f9696'] },
      nasal_helm:{ kind:'helm', metals:['#8a9090','#a5aaa7'] },
      bearded_axe:{ metals:['#aab1b0','#c3cbcb'], woods:['#5d3d24'] },
      ash_spear:{ metals:['#aeb6b6','#c3cbcb'], wings:true },
      torc:{ kind:'torc' }
    } },
  /* Italian and Iberian sculpture and the Beatus pages show the long
     kite shield painted in bold colours and plain cross-hilted swords. */
  west_romance_high:{ basis:'attested', tradition:'romance', yearMin:1000,
    items:{
      broad_sword:{ metals:['#c9ced0','#e0e4df'], grips:['#5a351d','#2e2118'], gems:['#c8a04a','#c9ced0'], pattern:false },
      round_shield:{ woods:['#a8322b','#d6b044','#385064'], metals:['#929998','#b9b8aa'] },
      kite_shield:{ kind:'kiteShield', woods:['#a8322b','#d6b044','#2f5e83','#e0d8c0'], metals:['#9aa2a2','#c0bfb0'] },
      nasal_helm:{ kind:'helm', metals:['#9aa09d','#b5bcbf'] },
      bearded_axe:{ metals:['#b4bcbc','#cdd1cb'], woods:['#5d3d24'] },
      ash_spear:{ metals:['#c3cbcb','#d0d4d0'], wings:false },
      torc:{ kind:'torc' }
    } },
  /* Migration-period graves: pattern-welded blades with garnet fittings,
     lime-wood shields with an iron boss, ridge and banded helmets. */
  west_european_migration:{ basis:'attested', tradition:'west_european', yearMax:649,
    items:{
      broad_sword:{ metals:['#b9c1c2','#cfd5d0'], grips:['#4a2e22','#3a2a20'], gems:['#a8322b'], pattern:true },
      round_shield:{ woods:['#6e4430','#5a3a26','#7a5236'], metals:['#8f9696','#a9b0b0'] },
      kite_shield:{ kind:'shield', woods:['#6e4430','#5a3a26'], metals:['#8f9696'] },
      nasal_helm:{ kind:'ridgeHelm', metals:['#8f9696','#a5aaa7'] },
      bearded_axe:{ metals:['#aab1b0','#c3cbcb'], woods:['#6b4a2b'] },
      ash_spear:{ metals:['#8f9696','#aeb6b6'], wings:false },
      torc:{ kind:'torc' }
    } },
  /* Carolingian, Anglo-Saxon and Viking-age finds: inlaid blades with gilt
     hilts, painted round shields, the conical helmet and the winged spear. */
  west_european_early:{ basis:'attested', tradition:'west_european', yearMin:650, yearMax:999,
    items:{
      broad_sword:{ metals:['#c3cbcb','#d6dad5'], grips:['#3a2a20','#5a351d'], gems:['#c8a04a'], pattern:true },
      round_shield:{ woods:['#7a5531','#8a2f2a','#3f5a78'], metals:['#8f9696','#b9b8aa'] },
      kite_shield:{ kind:'shield', woods:['#7a5531','#8a2f2a'], metals:['#8f9696'] },
      nasal_helm:{ kind:'helm', metals:['#8a9090','#a5aaa7'] },
      bearded_axe:{ metals:['#b4bcbc','#cdd1cb'], woods:['#7a5531'] },
      ash_spear:{ metals:['#aeb6b6','#c3cbcb'], wings:true },
      torc:{ kind:'torc' }
    } },
  /* The Bayeux embroidery and later knightly art: kite shields, conical
     nasal helms and plain steel blades with cross guards. */
  west_european_high:{ basis:'attested', tradition:'west_european', yearMin:1000,
    items:{
      broad_sword:{ metals:['#c9ced0','#e0e4df'], grips:['#5a351d','#2e2118'], gems:['#c8a04a','#c9ced0'], pattern:false },
      round_shield:{ woods:['#6e4430','#385064','#70423f'], metals:['#929998','#b9b8aa'] },
      kite_shield:{ kind:'kiteShield', woods:['#a8322b','#3f5a78','#d6b044','#2a2622'], metals:['#9aa2a2','#c0bfb0'] },
      nasal_helm:{ kind:'helm', metals:['#9aa09d','#b5bcbf'] },
      bearded_axe:{ metals:['#b4bcbc','#cdd1cb'], woods:['#5d3d24'] },
      ash_spear:{ metals:['#c3cbcb','#d0d4d0'], wings:false },
      torc:{ kind:'torc' }
    } },
  /* Early Irish and British arms: short swords, small round shields of
     hide-covered wood, little armour. */
  west_celtic_early:{ basis:'attested', tradition:'celtic', yearMax:999,
    items:{
      broad_sword:{ metals:['#b9c1c2','#cfd5d0'], grips:['#5a351d','#3a2a20'], gems:['#c8a04a'], pattern:false },
      round_shield:{ woods:['#6b4a2b','#8a6a44'], metals:['#8f9696'] },
      kite_shield:{ kind:'shield', woods:['#6b4a2b','#8a6a44'], metals:['#8f9696'] },
      nasal_helm:{ kind:'helm', metals:['#8a9090','#a5aaa7'] },
      bearded_axe:{ metals:['#aab1b0','#c3cbcb'], woods:['#6b4a2b'] },
      ash_spear:{ metals:['#8f9696','#aeb6b6'], wings:false },
      torc:{ kind:'torc' }
    } },
  west_celtic_high:{ tradition:'celtic', yearMin:1000,
    basis:{ from:'west_european', year:1100, reason:'Gaelic and Welsh lords take up the kite shield and steel blades of their Norman neighbours.' },
    items:{
      broad_sword:{ metals:['#c9ced0','#e0e4df'], grips:['#5a351d','#2e2118'], gems:['#c8a04a'], pattern:false },
      round_shield:{ woods:['#6b4a2b','#5c3f27'], metals:['#a9b0b0'] },
      kite_shield:{ kind:'kiteShield', woods:['#6e4430','#a8322b','#3f6b3a'], metals:['#9aa2a2','#c0bfb0'] },
      nasal_helm:{ kind:'helm', metals:['#9aa09d','#b5bcbf'] },
      bearded_axe:{ metals:['#c3cbcb','#e0e4de'], woods:['#5d3d24'] },
      ash_spear:{ metals:['#c3cbcb','#d0d4d0'], wings:false },
      torc:{ kind:'torc' }
    } },

  /* ----- romance cultures ----- */
  /* Shield emblems of the Notitia Dignitatum; bone and ivory sword grips. */
  west_roman_late:{ basis:'attested', culture:'roman', yearMax:599,
    items:{
      round_shield:{ woods:['#a8322b','#3f5a78','#d6b044'] },
      broad_sword:{ grips:['#d8cfae','#c9bd9a'] }
    } },
  west_roman_early:{ culture:'roman', yearMin:600, yearMax:999,
    basis:{ from:'italian', year:800, reason:'Romans of Byzantine Italy keep painted shields and bone-gripped swords.' },
    items:{
      round_shield:{ woods:['#8a2f2a','#3f5a78','#c9a23a'] },
      broad_sword:{ grips:['#d8cfae','#5a351d'] }
    } },
  west_roman_high:{ culture:'roman', yearMin:1000,
    basis:{ from:'italian', year:1100, reason:'Romans of the communal age arm as other Italians do.' },
    items:{
      round_shield:{ woods:['#a8322b','#e0d8c0','#2f5e83'] },
      broad_sword:{ grips:['#5a351d','#3a2a20'] }
    } },
  west_italian_early:{ culture:'italian', yearMax:999,
    basis:{ from:'roman', year:600, reason:'Italians before the communes keep the Roman painted shield.' },
    items:{
      round_shield:{ woods:['#a8322b','#3f5a78'] },
      broad_sword:{ gems:['#2f5e83'] }
    } },
  /* Communal militias under shields painted in civic colours. */
  west_italian_high:{ basis:'attested', culture:'italian', yearMin:1000,
    items:{
      round_shield:{ woods:['#a8322b','#e0d8c0','#2f5e83','#d6b044'] },
      broad_sword:{ gems:['#a8322b'] }
    } },
  /* Lombard graves: garnet sword fittings and gilded shield bosses. */
  west_lombard_early:{ basis:'attested', culture:'lombard', yearMax:649,
    items:{
      broad_sword:{ gems:['#a8322b','#c8a04a'], pattern:true },
      round_shield:{ metals:['#c8a04a','#d1ad47'] }
    } },
  west_lombard_late:{ culture:'lombard', yearMin:650,
    basis:{ from:'italian', year:800, reason:'Later Lombards arm as other Italians do.' },
    items:{
      broad_sword:{ gems:['#2f5e83'], pattern:false },
      round_shield:{ metals:['#8f9696','#a9b0b0'] }
    } },
  west_iberian_early:{ culture:'iberian', yearMax:999,
    basis:{ from:'gothic', year:600, reason:'Hispano-Gothic and Asturian arms follow the Visigothic court.' },
    items:{
      broad_sword:{ metals:['#c3cbcb'], gems:['#a8322b'] },
      round_shield:{ woods:['#7a5531','#8a2f2a'] }
    } },
  /* Shields of the Reconquista painted in red and gold. */
  west_iberian_high:{ basis:'attested', culture:'iberian', yearMin:1000,
    items:{
      broad_sword:{ metals:['#c9ced0','#e0e4df'], gems:['#c8a04a'] },
      round_shield:{ woods:['#d6b044','#a8322b'] }
    } },
  west_basque_early:{ culture:'basque', yearMax:999,
    basis:{ from:'iberian', year:800, reason:'Basque arms are known only through the neighbouring Iberian lowlands.' },
    items:{
      ash_spear:{ metals:['#8f9696'] },
      round_shield:{ woods:['#6b4a2b','#7a5531'] }
    } },
  west_basque_high:{ culture:'basque', yearMin:1000,
    basis:{ from:'iberian', year:1100, reason:'Basque arms of the period follow Navarre and Castile.' },
    items:{
      ash_spear:{ metals:['#aeb6b6'] },
      round_shield:{ woods:['#a8322b','#3f6b3a'] }
    } },
  west_occitan_early:{ culture:'occitan', yearMax:999,
    basis:{ from:'frankish', year:800, reason:'Aquitaine and Septimania arm like the Frankish kingdoms that ruled them.' },
    items:{
      round_shield:{ woods:['#7a5531','#3f5a78'] },
      broad_sword:{ gems:['#c8a04a'] }
    } },
  /* The red and gold of Toulouse and Barcelona. */
  west_occitan_high:{ basis:'attested', culture:'occitan', yearMin:1000,
    items:{
      round_shield:{ woods:['#a8322b','#d6b044'] },
      broad_sword:{ gems:['#a8322b'] }
    } },

  /* ----- Gothic peoples ----- */
  /* Garnet cloisonné fittings and gold neck rings, as in the Pietroasele
     hoard and the Gothic princely graves. */
  west_gothic_early:{ basis:'attested', culture:'gothic', yearMax:649,
    items:{
      broad_sword:{ gems:['#a8322b','#8c2a2a'] },
      torc:{ metals:['#d6b044','#c8a04a'] }
    } },
  west_gothic_late:{ culture:'gothic', yearMin:650,
    basis:{ from:'iberian', year:700, reason:'Goths of later Spain wear the Iberian fittings of their court.' },
    items:{
      broad_sword:{ gems:['#2f5e83','#a8322b'] },
      torc:{ metals:['#c9ced0'] }
    } },
  west_vandal:{ culture:'vandal',
    basis:{ from:'gothic', year:476, reason:'Vandal grave goods share the Gothic garnet style.' },
    items:{
      broad_sword:{ gems:['#a8322b'] },
      torc:{ metals:['#d6b044'] }
    } },
  west_burgundian:{ culture:'burgundian',
    basis:{ from:'gothic', year:476, reason:'Burgundian grave goods share the Gothic garnet style.' },
    items:{
      broad_sword:{ gems:['#a8322b'] },
      torc:{ metals:['#d6b044'] }
    } },
  west_suevic:{ culture:'suevic',
    basis:{ from:'gothic', year:476, reason:'Suevic metalwork is known only through its Gothic neighbours.' },
    items:{
      broad_sword:{ gems:['#a8322b'] },
      torc:{ metals:['#d6b044'] }
    } },
  west_rugian:{ culture:'rugian',
    basis:{ from:'gothic', year:476, reason:'Rugian metalwork on the Danube follows the Gothic peoples.' },
    items:{
      broad_sword:{ gems:['#a8322b'] },
      torc:{ metals:['#d6b044'] }
    } },

  /* ----- Franks, Germans, Normans and English ----- */
  /* The francisca of Procopius and Gregory of Tours, and garnet-fitted
     pattern-welded swords in Merovingian graves. */
  west_frankish_early:{ basis:'attested', culture:'frankish', yearMax:699,
    items:{
      bearded_axe:{ kind:'francisca' },
      broad_sword:{ gems:['#a8322b'], pattern:true }
    } },
  /* Carolingian blades with inlaid makers' names and gilt hilts. */
  west_frankish_carolingian:{ basis:'attested', culture:'frankish', yearMin:700, yearMax:999,
    items:{
      bearded_axe:{ kind:'axe' },
      broad_sword:{ gems:['#c8a04a'], pattern:true }
    } },
  west_frankish_high:{ basis:'attested', culture:'frankish', yearMin:1000,
    items:{
      bearded_axe:{ kind:'axe' },
      broad_sword:{ gems:['#c8a04a','#c9ced0'], pattern:false }
    } },
  west_german_early:{ culture:'german', yearMax:999,
    basis:{ from:'frankish', year:850, reason:'East Frankish arms follow the Carolingian workshops.' },
    items:{
      broad_sword:{ gems:['#c8a04a'], pattern:true },
      kite_shield:{ woods:['#7a5531','#3f5a78'] }
    } },
  /* Imperial gold and black on the long shields of Salian and Staufer
     knights. */
  west_german_high:{ basis:'attested', culture:'german', yearMin:1000,
    items:{
      broad_sword:{ gems:['#c9ced0'], pattern:false },
      kite_shield:{ woods:['#d6b044','#2a2622'] }
    } },
  west_norman_early:{ culture:'norman', yearMax:999,
    basis:{ from:'frankish', year:911, reason:'The settlers of Normandy took Frankish arms with Frankish lordship.' },
    items:{
      kite_shield:{ woods:['#7a5531','#3f5a78'] },
      nasal_helm:{ metals:['#8f9696'] }
    } },
  /* The painted kite shields and bright nasal helms of the Bayeux
     embroidery. */
  west_norman_high:{ basis:'attested', culture:'norman', yearMin:1000,
    items:{
      kite_shield:{ woods:['#a8322b','#3f5a78','#d6b044'] },
      nasal_helm:{ metals:['#9aa2a2','#c0bfb0'] }
    } },
  /* Early Anglo-Saxon graves hold throwing axes beside the seax. */
  west_english_early:{ basis:'attested', culture:'english', yearMax:649,
    items:{
      bearded_axe:{ kind:'francisca' },
      keen_seax:{ pattern:false }
    } },
  /* The broken-backed seax with inlaid patterns of the later Anglo-Saxon
     kingdoms. */
  west_english_late:{ basis:'attested', culture:'english', yearMin:650, yearMax:1065,
    items:{
      bearded_axe:{ kind:'axe' },
      keen_seax:{ pattern:'inlaid' }
    } },
  west_english_norman:{ culture:'english', yearMin:1066,
    basis:{ from:'norman', year:1066, reason:'After the Conquest English arms follow the Anglo-Norman knights.' },
    items:{
      bearded_axe:{ kind:'axe' },
      keen_seax:{ pattern:false }
    } },
  /* Silver amulet cases of medieval Jewish communities. */
  west_ashkenazi:{ basis:'attested', culture:'ashkenazi',
    items:{
      devotional_pendant:{ kind:'amuletCase', metals:['#c9ced0','#b5bcbf'] }
    } },

  /* ----- Norse and Celtic peoples ----- */
  /* Vendel-period gold neck rings and plain wooden shields. */
  west_norse_vendel:{ basis:'attested', culture:'norse', yearMax:699,
    items:{
      round_shield:{ woods:['#6e4430','#5a3a26'] },
      torc:{ metals:['#d6b044','#c8a04a'] }
    } },
  /* The yellow and black shields of the Gokstad ship and the twisted
     silver neck rings of Viking hoards. */
  west_norse_viking:{ basis:'attested', culture:'norse', yearMin:700, yearMax:1099,
    items:{
      round_shield:{ woods:['#c9a23a','#2a2622','#8a2f2a'] },
      torc:{ metals:['#c9ced0','#b5bcbf'] }
    } },
  west_norse_high:{ culture:'norse', yearMin:1100,
    basis:{ from:'german', year:1150, reason:'Christian Scandinavian courts arm as German and English knights do.' },
    items:{
      round_shield:{ woods:['#a8322b','#3f5a78'] },
      torc:{ metals:['#d6b044'] }
    } },
  /* Small hide-covered shields, and the axe the Irish took from the Norse. */
  west_gaelic_early:{ basis:'attested', culture:'gaelic', yearMax:999,
    items:{
      round_shield:{ woods:['#6b4a2b','#8a6a44'], metals:['#8f9696'] },
      bearded_axe:{ metals:['#aab1b0'] }
    } },
  /* Gerald of Wales: the Irish fight with the axe. */
  west_gaelic_high:{ basis:'attested', culture:'gaelic', yearMin:1000,
    items:{
      round_shield:{ woods:['#6b4a2b','#5c3f27'], metals:['#a9b0b0'] },
      bearded_axe:{ metals:['#c3cbcb','#e0e4de'] }
    } },
  west_brezhon_early:{ culture:'brezhon', yearMax:999,
    basis:{ from:'gaelic', year:800, reason:'Welsh, Cornish and Breton arms share the Gaelic shield and spear.' },
    items:{
      round_shield:{ woods:['#6b4a2b','#7a5531'] },
      ash_spear:{ metals:['#8f9696'] }
    } },
  west_brezhon_high:{ culture:'brezhon', yearMin:1000,
    basis:{ from:'frankish', year:1100, reason:'Breton and Welsh lords arm like their Frankish and Norman neighbours.' },
    items:{
      round_shield:{ woods:['#e0d8c0','#2a2622'] },
      ash_spear:{ metals:['#aeb6b6'] }
    } },
  /* ----- Figures and garments: West garment art ----- */
  /* The cloaks, gloves, garments and armour added in the West worn garments
     block of data/items_west.js carry their own art (a declared figure kind
     with cloth, metal and leather colours), so they need no profile patch.
     Every West culture already owns profiles that cover all years, and two
     profiles of one owner may not overlap, so a later card that dresses
     these items differently by culture or period edits those profiles. */
  /* ----- end west garment art ----- */
};

(function () {
  'use strict';
  FBDATA.itemArtProfiles = FBDATA.itemArtProfiles || {};
  Object.keys(FBDATA.item_art_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.itemArtProfiles, id))
      throw new Error('Duplicate item art profile: ' + id);
    FBDATA.itemArtProfiles[id] = FBDATA.item_art_west[id];
  });
})();
