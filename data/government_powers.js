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

/* brother_kings: heirs who divided a realm remember it and deal with each other
   (js/government_division.js). The late ruler's row sets the numbers.
     years            how long the old realm is remembered
     gathered         the percent of every share one ruler needs to reunite it
     reunionPrestige  what the ruler who does so gains
     standing         gained by accepting or guarding a new ruler, lost by a claim
     pactStanding     the least standing the other ruler asks for a pact
     giftGold         the gift for a pact, or for a young ruler's guardian to give
     warGold          what it costs to call a pact partner to war
     guardPrestige    what a guardian gains
     heirDays         how long the others can decide about a dead ruler's heir
     truceDays        the truce that comes with accepting one
     buyGold          the price of a share for each of its counties
     buyStrength      how many times stronger the buyer must be
     claimYears       how long a claim on a share lasts
     claimSupport     popular support a claim costs in each county held, unless
                      the share has a new ruler
   After Chlodomer's death in 524 his brothers Childebert and Chlothar had two of
   his sons killed and split the share. They failed to take Theudebert's. Guntram
   protected
   his nephews Childebert II and Chlothar II. Chlothar I held every share by 558.
   Gundobad ruled the Burgundians alone after his brother Godegisel's death
   around 500. */
Object.assign(FBDATA.governmentPowers, {
  frankish_brother_kings:{ power:'brother_kings', governments:['regnum'], cultures:['frankish'], yearMin:511, yearMax:887,
    numbers:{ years:75, gathered:75, reunionPrestige:300, standing:20, pactStanding:20, giftGold:100, warGold:150, guardPrestige:50,
      heirDays:360, truceDays:720, buyGold:80, buyStrength:1.5, claimYears:10, claimSupport:10 } },
  burgundian_brother_kings:{ power:'brother_kings', governments:['regnum'], cultures:['burgundian'], yearMin:451, yearMax:490,
    numbers:{ years:75, gathered:75, reunionPrestige:300, standing:20, pactStanding:20, giftGold:100, warGold:150, guardPrestige:50,
      heirDays:360, truceDays:720, buyGold:80, buyStrength:1.5, claimYears:10, claimSupport:10 } }
});

Object.assign(FBDATA.techImpactReviews.features, {
  kings_of_a_divided_realm:{ mode:'none', rationale:'Relatives who divided a realm make pacts, guard children, buy out or fight each other. These rest on kinship, gold and arms that no discovery grants or ends, and their wars already use the army technologies.' },
  dividing_the_realm:{ mode:'none', rationale:'Heirs divide a kingdom by the custom of their people. Whether they do is a matter of family law and consent that no discovery grants or ends.' },
  government_powers:{ mode:'none', rationale:'The table only says which rulers hold a power, by government, people, religion and year. Those are political and social facts that no discovery grants or ends. Each power records its own decision.' }
});
