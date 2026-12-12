/* Gathering factions: groups such as circus factions that hold their own
   standing at gatherings. They are data groups, not realms or characters.
   Each record is { name, desc, standing:{ min, max, start } }; a programme
   rule's outcomes.factions moves the player household's standing with a
   faction when an edition it hosts or attends completes. The table follows
   the gathering files (data/gatherings_south.js); mods add rows through the
   gatheringFactions root. Schema: docs/MODDING.md (Court life as data:
   gatherings). Keep each record a literal object keyed by its id. */
window.FBDATA = window.FBDATA || {};

FBDATA.gatheringFactions = {
  /* ----- Court life as data: gathering factions ----- */
  /* ----- end gathering factions ----- */
};
