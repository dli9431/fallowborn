/* Breakaway profiles: how a subject realm leaves its liege, keyed by
   government form id, with the default profile under the key default
   (today's independence war). docs/designs/war.md (Revolts and descent as
   data) gives the record shape; js/justice.js reads the table. */
window.FBDATA = window.FBDATA || {};

FBDATA.breakawayProfiles = {
  /* ----- Default breakaway profile ----- */
  /* The yearly breakaway at balance breakawayChance, with the feudal service
     charter multiplier. revoltEvent is the event a profile's own events stand
     in for when its systems gate it off. */
  'default':{ mode:'independence_war', chanceMultiplier:1, revoltEvent:'vassal_revolt' }
  /* ----- end default breakaway profile ----- */

  /* ----- Breakaway profiles by government form ----- */
  /* ----- end breakaway profiles by government form ----- */
};
