/* Local folk profiles and venues: who lives in a settlement's households,
   by settlement kind, era, culture and faith, and where the player meets
   them. docs/designs/characters.md (Local life as data) gives the record
   shapes, the default profile and the default venues. Both tables are
   empty and nothing reads them yet: every county uses the default profile,
   the FBDATA.balance localFolk* keys, and the four built-in venues.
   data/local_folk_west.js, data/local_folk_east.js and
   data/local_folk_south.js join both tables. Keep each definition a
   literal object so the translation extractor can read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.localFolkProfiles = {
  /* ----- default profile ----- */
  /* ----- end default profile ----- */
};

FBDATA.localFolkVenues = {
  /* ----- default venues ----- */
  /* ----- end default venues ----- */
};
