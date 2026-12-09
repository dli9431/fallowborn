/* Fallowborn: government powers of religious rulers. Add rows to
   FBDATA.governmentPowers (data/government_powers.js). */
window.FBDATA = window.FBDATA || {};
FBDATA.governmentPowers = FBDATA.governmentPowers || {};

/* church_lands: a religious ruler decides how each county is run
   (js/government_church_lands.js). Percents are of what the county brings the
   public treasury in a season, or of landYield where that is more.
     landYield     percent of its full output a county brings in at the least
                   once it has a steward or tenant or is farmed, even when the
                   ruler holds too much. A lay ruler's count pays 20 by custom.
     stewardFee   percent paid to install a steward
     stewardGain   percent each point of the steward's stewardship adds
     stewardWage   percent the steward keeps
     farmFee       percent paid to stock the land
     farmGain      percent direct farming adds
     farmSupport   popular support lost when it begins
     leaseYears    how long a lease lasts
     leaseRent     the fixed rent, in percent
     leaseFine     percent the tenant pays to begin
     leaseGain     percent more than the office the tenant gathers
   English church estates were mostly leased at fixed rents in the twelfth
   century and mostly farmed directly after about 1200. Both stay open here. */
Object.assign(FBDATA.governmentPowers, {
  religious_lands:{ power:'church_lands', governments:['ecclesiastical_principality'],
    numbers:{ landYield:20, stewardFee:50, stewardGain:2, stewardWage:5, farmFee:200, farmGain:20, farmSupport:10,
      leaseYears:10, leaseRent:100, leaseFine:100, leaseGain:15 } }
});

/* lay_protector: a lord or captain defends a religious ruler's lands
   (js/government_church_lands.js).
     lordMen       percent of their own men a lord promises
     captainMen    men a captain brings for each point of martial skill
     maxMen        the most men anyone brings
     menPay        gold each season for every 100 men
     shareMax      the largest percent of the income the ruler may promise
     risk          percent chance each season that a protector as strong as the
                   office seizes a county's dues. It grows with their strength.
     riskMax       the highest that chance goes
     shareRisk     percent more risk from a protector paid by a share
     seized        percent of a seized county's income the protector takes
     rightYears    years until a lord holds court there by custom
     rightBasis    the custom that right rests on (FBDATA.customaryBases)
     confirmRaise  percent more pay once a charter confirms the protector
     quietYears    how long they then seize nothing
     standing      standing lost with a lord who is replaced, dismissed or sued
     courtGold     the cost of a judgment
     courtBase     the chance to win, in percent
     courtSkill    percent each point of the ruler's learning adds
     courtMight    percent lost for every 100 men the protector has
     courtYears    years between judgments, and the peace a won case brings
     appealGold    the cost of an appeal to a superior
     appealFavor   added to how the superior regards the ruler
   From Carolingian times lay advocates defended church estates and held court
   on them. Many were accused of taking the land for themselves. */
Object.assign(FBDATA.governmentPowers, {
  religious_protector:{ power:'lay_protector', governments:['ecclesiastical_principality'],
    numbers:{ lordMen:25, captainMen:15, maxMen:600, menPay:3, shareMax:30, risk:4, riskMax:25, shareRisk:50, seized:50,
      rightYears:5, rightBasis:'judgment', confirmRaise:20, quietYears:5, standing:15,
      courtGold:10, courtBase:45, courtSkill:3, courtMight:5, courtYears:1, appealGold:20, appealFavor:10 } }
});

Object.assign(FBDATA.techImpactReviews.features, {
  religious_land_management:{ mode:'none', rationale:'A religious ruler sends a steward, leases land or farms it directly. These are bargains and ways of running an estate that no discovery grants or ends, and the county income they build on already reflects farming technologies.' },
  lay_protectors:{ mode:'none', rationale:'A lord or captain defends religious lands for pay or a share of income, and may overreach. This rests on arms, custom and the courts that no discovery grants or ends, and their men already use the army technologies.' },
  church_ruler_openings:{ mode:'none', rationale:'A dated world can open with a religious ruler already recognized by the realm above and already under a lay protector. Both are agreements made before the campaign begins, and no discovery grants or ends them.' }
});
