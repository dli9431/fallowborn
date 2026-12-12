/* Captivity profiles: capture, escape, ransom, release and treatment of a
   captive, keyed by legal tradition id, with the global default profile
   under the key default (today's capture and ransom).
   docs/designs/descent.md (Revolts and descent as data) gives the record
   shape; FB.captivityProfileFor in js/wars.js reads the table. A row's
   omitted fields take the default row's. The default row leaves out the
   capture odds, the ransom prices and the seasonal release chance, so they
   stay the balance keys captureChanceBase, captureChanceEncircled,
   ransomByTier and ransomSeasonReleaseChance. */
window.FBDATA = window.FBDATA || {};

FBDATA.captivityProfiles = {
  /* ----- Default captivity profile ----- */
  default:{
    escape:{ cap:0.3, divisor:200, floor:0.05 },
    release:{ intrigueDivisor:200, cap:0.5 },
    health:{ chance:0.3, loss:1, floor:1 },
    authorityLoss:2,
    hostageAge:6,
    settlement:['coin', 'land'],
    treatments:[],
    events:{ ransom:'prison_ransom' }
  },
  /* ----- end default captivity profile ----- */

  /* ----- Captivity profiles by legal tradition ----- */
  /* ----- RD12: captivity profiles by legal tradition and steppe culture ----- */
  /* latin uses the default profile above (latin as today), preserving 867/1066 parity. */
  byzantine:{
    release:{ seasonChance:0.25, cap:0.55 },
    hostageAge:8,
    settlement:['coin', 'land', 'hostages'],
    treatments:[
      { id:'cloister', event:'prison_treatment_cloister', chance:0.15 },
      { id:'mutilation', event:'prison_treatment_mutilation', chance:0.08 }
    ],
    events:{ ransom:'prison_ransom_byzantine' }
  },
  muslim:{
    release:{ seasonChance:0.3, cap:0.6 },
    health:{ chance:0.15, loss:1, floor:2 },
    authorityLoss:1,
    hostageAge:8,
    settlement:['coin', 'hostages', 'land'],
    treatments:[
      { id:'redemption', event:'prison_treatment_redemption', chance:0.2 }
    ],
    events:{ ransom:'prison_ransom_muslim', release:'prison_release_exchange' }
  },
  customary:{
    hostageAge:8,
    settlement:['coin', 'land', 'hostages'],
    events:{ ransom:'prison_ransom_customary' }
  },
  steppe:{
    cultures:['magyar', 'turkic', 'khazar', 'oghuric_476', 'central_steppe_476', 'khitan_court_1204', 'mongol_1241'],
    capture:{ base:0.4, encircled:0.65 },
    ransomByTier:[10, 15, 25, 45, 70, 100, 140, 180],
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    treatments:[
      { id:'sale', event:'prison_treatment_sale', chance:0.1, raidProfile:'steppe_riders' }
    ],
    events:{ ransom:'prison_ransom_steppe' }
  },
  late_roman:{
    release:{ seasonChance:0.15, cap:0.45 },
    hostageAge:8,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_late_roman' }
  },
  gothic_custom:{
    authorityLoss:3,
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_gothic' }
  },
  euric_code_476:{
    authorityLoss:3,
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_gothic' }
  },
  basque_custom_476:{
    escape:{ cap:0.35, divisor:180, floor:0.08 },
    release:{ seasonChance:0.25, cap:0.55 },
    hostageAge:8,
    settlement:['coin', 'hostages'],
    events:{ ransom:'prison_ransom_customary' }
  },
  burgundian_custom:{
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_gothic' }
  },
  suevic_custom:{
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_gothic' }
  },
  frankish_custom:{
    hostageAge:6,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_customary' }
  },
  armorican_custom:{
    hostageAge:8,
    settlement:['coin', 'hostages'],
    events:{ ransom:'prison_ransom_customary' }
  },
  alamannic_custom:{
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_customary' }
  },
  vandal_custom:{
    health:{ chance:0.35, loss:1, floor:1 },
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_gothic' }
  },
  mauro_roman:{
    hostageAge:8,
    settlement:['coin', 'hostages'],
    events:{ ransom:'prison_ransom_late_roman' }
  },
  british_custom_476:{
    hostageAge:8,
    settlement:['coin', 'hostages'],
    events:{ ransom:'prison_ransom_customary' }
  },
  saxon_custom_476:{
    authorityLoss:3,
    hostageAge:7,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_customary' }
  },
  sasanian_custom_476:{
    release:{ seasonChance:0.22, cap:0.5 },
    health:{ chance:0.2, loss:1, floor:1 },
    hostageAge:8,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_sasanian' }
  },
  sasanian_civil_634:{
    release:{ seasonChance:0.22, cap:0.5 },
    health:{ chance:0.2, loss:1, floor:1 },
    hostageAge:8,
    settlement:['coin', 'hostages', 'land'],
    events:{ ransom:'prison_ransom_sasanian' }
  }
  /* ----- end RD12 ----- */
  /* ----- end captivity profiles by legal tradition ----- */
};
