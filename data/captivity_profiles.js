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
  }
  /* ----- end default captivity profile ----- */

  /* ----- Captivity profiles by legal tradition ----- */
  /* ----- end captivity profiles by legal tradition ----- */
};
