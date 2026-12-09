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

/* realm_division: the ruler's heirs divide the realm (js/government_division.js).
     minCounties   the fewest counties a share may have, 2 or more
     maxShares     the most heirs who get a share
     truceDays     how long the heirs keep peace with each other
     prestige      what it costs the ruler to name a single heir
     support       popular support lost in each county the ruler holds
     claimYears    how long a passed over heir keeps a claim
     claimChance   the chance each year that such an heir rises
     claimSupport  an heir rises only where average support is below this
   Frankish kings' sons divided the realm in 511 and 561 and often later.
   Gundioc's sons shared Burgundian rule in the 470s, but in 516 the kingdom
   passed to one son. */
Object.assign(FBDATA.governmentPowers, {
  frankish_division:{ power:'realm_division', governments:['regnum'], cultures:['frankish'], yearMin:511, yearMax:887,
    numbers:{ minCounties:3, maxShares:4, truceDays:720, prestige:200, support:15, claimYears:10, claimChance:0.15, claimSupport:0 } },
  burgundian_division:{ power:'realm_division', governments:['regnum'], cultures:['burgundian'], yearMin:451, yearMax:490,
    numbers:{ minCounties:3, maxShares:4, truceDays:720, prestige:200, support:15, claimYears:10, claimChance:0.15, claimSupport:0 } }
});

Object.assign(FBDATA.techImpactReviews.features, {
  dividing_the_realm:{ mode:'none', rationale:'Heirs divide a kingdom by the custom of their people. Whether they do is a matter of family law and consent that no discovery grants or ends.' },
  government_powers:{ mode:'none', rationale:'The table only says which rulers hold a power, by government, people, religion and year. Those are political and social facts that no discovery grants or ends. Each power records its own decision.' }
});
