/* =========================================================================
   Fallowborn: PERIOD LOOKS
   =========================================================================
   Grooming and dress tendencies by culture, faith and campaign year for the
   portrait painter. Every block below is empty and the portrait does not
   read this table yet, so faces and dress are unchanged.

   Culture profiles are declared by region in data/looks_west.js,
   data/looks_east.js and data/looks_south.js. Those files join
   FBDATA.lookCultures in load order; a culture declared twice is an error.
   Keep each value a literal so the translation extractor can read it.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.looks = {
  /* ----- Default profile and trait weights ----- */
  /* ----- end default profile and trait weights ----- */

  /* ----- Default beards ----- */
  /* ----- end default beards ----- */

  /* ----- Hair style sex eligibility ----- */
  /* ----- end hair style sex eligibility ----- */

  /* ----- Clergy faith rules ----- */
  /* ----- end clergy faith rules ----- */

  /* ----- Court latitude ----- */
  /* ----- end court latitude ----- */
};

/* Culture profiles joined from the regional files, keyed by culture id. */
FBDATA.lookCultures = {};
