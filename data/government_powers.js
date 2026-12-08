/* =========================================================================
   Fallowborn: GOVERNMENT POWERS
   =========================================================================
   Which rulers can do what other rulers cannot. js/government_powers.js
   registers each power and the numbers it needs. A row here switches one on:

     FBDATA.governmentPowers.row_id = {
       power:       the registered power
       governments: government form ids
       cultures:    the ruler's culture, or one of its parents
       traditions:  the ruler's culture group
       faiths:      the ruler's religion, or one of its parents
       realms:      realm ids
       yearMin, yearMax
       priority:    0 to 10000, default 0
       numbers:     the values that power asks for
     }

   Every field a row gives must match, and it must name somebody with at least
   one of governments, cultures, traditions, faiths or realms. When two rows
   give a realm the same power, the higher priority wins, then the earlier row.
   A mod may add a row, replace a whole row or remove one with null.
   data/government_powers_*.js add rows to this table. Row ids are permanent.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.governmentPowers = FBDATA.governmentPowers || {};

Object.assign(FBDATA.techImpactReviews.features, {
  government_powers:{ mode:'none', rationale:'The table only says which rulers hold a power, by government, people, religion and year. Those are political and social facts that no discovery grants or ends. Each power records its own decision.' }
});
