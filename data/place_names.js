/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE
   =========================================================================
   One county or settlement had different names under different rulers. These
   tables hold those names, so a new name needs data and no engine code.

   placeNameGroups: the cultures that use each group of names. A culture that
     is not listed uses the group of its nearest listed ancestor, so roman
     also covers the provincial Roman cultures.
   placeNames: a county's names, keyed by county id. Each entry has an id, a
     name and the group that uses it. until and becomes age a name into
     another entry after a year. head:true on the county gives its main
     settlement the same name; an entry's own head gives it another.
   placeSiteNames: the same for a single settlement, keyed by site id.

   Keep entry ids stable and correct a spelling in place. A county that is
   not listed keeps the name its world gives it. Fields: docs/MODDING.md (Place names by ruling culture). Keep
   each definition a literal object so the translation extractor can read it.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.placeNameGroups = {
  latin:['roman'],
  arabic:['arabic', 'andalusi', 'berber'],
  iberian_romance:['iberian'],
  /* The Mauri kingdoms of late antiquity descend from berber here but ruled
     before Arabic names came west, so they have a group with no names yet. */
  mauri:['moorish']
};

FBDATA.placeNames = {
};

FBDATA.placeSiteNames = {
};
