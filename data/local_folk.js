/* Local folk profiles and venues: who lives in a settlement's households,
   by settlement kind, era, culture and faith, and where the player meets
   them. docs/designs/characters.md (Local life as data) gives the record
   shapes; js/localfolk.js reads both tables. A county no profile matches
   uses the default profile, the FBDATA.balance localFolk* keys, and the
   four built-in venues are offered everywhere, so the default blocks hold
   no rows. data/local_folk_west.js, data/local_folk_east.js and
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
