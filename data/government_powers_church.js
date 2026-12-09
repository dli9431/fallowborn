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

/* church_peace: a religious ruler proclaims a holy peace (js/government_church_peace.js).
     seasons        how long it lasts
     fee            gold from the public treasury for each county it covers
     reach          the most neighboring counties it can cover
     agreeRegard    how well a neighbor's lord must think of the ruler for their
                    county to join
     warCauses      the kinds of war for a county that break it (the casus type
                    of the war's objective, or border where it has none)
     breakSupport   popular support a player who breaks it loses at home
     breakPiety     piety a player loses, or prestige another ruler loses
     breakRegard    regard the ruler loses for whoever breaks it
     keptPrestige   prestige the ruler gains when it ends unbroken
     aiChance       percent chance each season that a ruler the player does not
                    play proclaims one when it can pay
   The Peace of God began in southern France with the councils of Charroux in
   989 and Le Puy in about 975, and spread through the Latin church. It bound
   the strong not to attack churches, clergy and the poor, and was kept by oath
   and by the pressure of the church. It never made land safe from war. */
Object.assign(FBDATA.governmentPowers, {
  religious_peace:{ power:'church_peace', governments:['ecclesiastical_principality'], faiths:['catholic'], yearMin:989,
    numbers:{ seasons:4, fee:5, reach:6, agreeRegard:0, warCauses:['aggression', 'claims', 'fabricated', 'dejure', 'customary', 'border'],
      breakSupport:5, breakPiety:10, breakRegard:15, keptPrestige:20, aiChance:25 } }
});

/* church_sanctuary: a religious ruler shelters someone named in an open case
   of the justice system, or turns them away (js/government_church_peace.js).
     seasons        how long the shelter lasts
     grantCost      gold from the public treasury to keep them
     grantSupport   popular support gained where they shelter
     grantAnger     regard lost with whoever pursues them
     grantPiety     piety the player gains
     refuseFavor    regard gained with whoever pursues them
     refuseSupport  popular support lost where they lived
     refusePiety    piety the player loses
   Churches gave refuge to people who fled a lord or a feud long before the
   tenth century. Kings and bishops argued over its limits for centuries. */
Object.assign(FBDATA.governmentPowers, {
  religious_sanctuary:{ power:'church_sanctuary', governments:['ecclesiastical_principality'], yearMin:800,
    numbers:{ seasons:8, grantCost:2, grantSupport:3, grantAnger:10, grantPiety:3, refuseFavor:5, refuseSupport:3, refusePiety:3 } }
});

/* pilgrim_care: a religious ruler looks after pilgrims where the office holds a
   real place (js/government_church_peace.js). A place is the office's own see
   or a county with a standing building from sites.
     sites           buildings that make a county a place of pilgrimage
     hostelBuilding  the building a hostel needs standing in the county
     seasons         how long a hostel, safe roads or a festival lasts
     pilgrims        visitors each season for each place
     offering        gold each pilgrim leaves in the public treasury
     hostelFee, roadFee, festivalFee    gold to begin each
     hostelKeep      gold each season to keep a hostel
     hostelGain, roadGain, festivalGain percent more pilgrims
     festivalStanding  prestige each season of a festival
   Pilgrims to Rome, Santiago, Cologne and many smaller shrines needed
   hostels and safe roads, and the church and its towns lived partly by
   their offerings.
   Offerings come in only while a measure lasts. At 0.5 gold safe roads for
   one see paid 13 gold a season for a fee of 15: more than the public income
   of Zürich in 1241 and most of Cologne's. At 0.25 the roads earn their fee
   and about 11 gold more over a year, a festival earns its fee and brings
   standing, and a hostel about pays for itself. */
Object.assign(FBDATA.governmentPowers, {
  religious_pilgrims:{ power:'pilgrim_care', governments:['ecclesiastical_principality'], yearMin:800,
    numbers:{ sites:['monastic_house', 'cathedral'], hostelBuilding:'hospice', seasons:4, pilgrims:20, offering:0.25,
      hostelFee:20, hostelKeep:2, hostelGain:50, roadFee:15, roadGain:30, festivalFee:25, festivalGain:60, festivalStanding:5 } }
});

Object.assign(FBDATA.techImpactReviews.features, {
  church_holy_peace:{ mode:'none', rationale:'A holy peace is an oath and a church penalty for those who break it. It forbids nothing and no discovery grants or ends the church’s standing to ask for it.' },
  church_sanctuary_shelter:{ mode:'none', rationale:'Sheltering or turning away someone pursued under the law is a choice of custom and conscience that no discovery grants or ends. The arrest and the case already use the justice rules.' },
  pilgrim_hostels_roads:{ mode:'none', rationale:'Hostels, safe roads and festivals for pilgrims rest on buildings and places that already exist. Their buildings keep their own technology rules, and the offerings need no discovery.' }
});

/* church_factions: the people around a religious ruler press for things
   (js/government_church_factions.js). Three groups: the chapter or convent,
   the townspeople of the see and the local noble families. Each has a mood from
   0 to 100. A group asks for an office, lower dues, a town charter or a say in
   who comes next. The ruler grants, bargains, refuses or plays one group
   against another. A group that is ignored grows angry: it withholds money,
   shuts the gates and at last drives the ruler out for a time. The office
   stays with the ruler in exile, who returns by a deal, an ally or force.
   Money is counted as what the office's lands would bring the public treasury
   in a season at full output, and never more than the treasury holds.
     chapterAsks, townAsks, noblesAsks   what each group may ask: office, dues,
                    charter or say
     calm           where a content group's mood rests, and where it starts
     recover        mood a group regains each season it has no open demand
     askBelow       a group below this asks more often
     askChance      percent each season that a group with nothing open asks,
                    plus one for every point its mood is below askBelow
     quiet          seasons a group stays quiet after a grant or a refusal
     bargainQuiet   seasons it stays quiet after a bargain
     ignoreLoss     mood lost each season a demand is left open
     grantGain, bargainGain, playGain   mood gained by each answer
     refuseLoss, playLoss    mood lost by a refusal, or by the group played against
     floor          the least mood of a group that has a say, or of a town with a charter
     officeCost, charterCost, playCost    gold from the public treasury
     bargainShare   percent of the cost, and of lower dues, a bargain gives
     duesCut        percent of the income given up while dues are lower
     duesSeasons    how long lower dues last
     charterSupport popular support gained where the charter is given
     sayPrestige    prestige given up for a say
     withholdBelow  a group below this withholds money
     withholdShare  percent of the income each such group withholds
     gatesBelow     a town below this shuts its gates
     gatesShare     percent more of the income lost while they are shut
     gateSupport    popular support lost each season the gates stay shut
     revoltBelow, revoltSeasons    a group below this for this many seasons drives the ruler out
     exileSeasons   how long the ruler stays out at most
     exileShare     percent of the income lost each season of exile
     exilePrestige  prestige lost when driven out
     dealCost       gold to return by a deal, with the demand of the group that drove them out
     allyRegard     the least regard an ally must have for the ruler
     allyFee        gold paid to an ally who restores the ruler
     forceCost      gold for the men who retake the see
     forceBase      percent chance of success without a protector
     forceMight     percent more for each 100 men the lay protector has
     forceMax       the highest chance
     forceDelay     seasons added to the exile when it fails
     forceSupport   popular support lost where the see is retaken
     dealMood, allyMood, forceMood, timeMood   mood of every group on return by
                    each way, and when the time ends
   Townspeople rose against their bishops at Cologne in 1074 and in other
   cities soon after, and Roman crowds and noble families drove popes out of the
   city many times in the eleventh and twelfth centuries. Chapters and cathedral
   clergy gained a voice in choosing bishops in the same age. The numbers are
   game values. */
Object.assign(FBDATA.governmentPowers, {
  religious_factions:{ power:'church_factions', governments:['ecclesiastical_principality'], yearMin:1070,
    numbers:{ chapterAsks:['office', 'say'], townAsks:['dues', 'charter'], noblesAsks:['office', 'dues', 'say'],
      calm:70, recover:10, askBelow:50, askChance:3, quiet:8, bargainQuiet:3, ignoreLoss:12,
      grantGain:25, bargainGain:12, refuseLoss:20, playGain:12, playLoss:15, floor:45,
      officeCost:15, charterCost:40, playCost:5, bargainShare:50, duesCut:20, duesSeasons:8, charterSupport:10, sayPrestige:15,
      withholdBelow:40, withholdShare:25, gatesBelow:25, gatesShare:25, gateSupport:3, revoltBelow:15, revoltSeasons:2,
      exileSeasons:8, exileShare:40, exilePrestige:20, dealCost:20, allyRegard:0, allyFee:30,
      forceCost:40, forceBase:25, forceMight:5, forceMax:75, forceDelay:4, forceSupport:5,
      dealMood:50, allyMood:40, forceMood:30, timeMood:45 } }
});

Object.assign(FBDATA.techImpactReviews.features, {
  church_unrest_exile:{ mode:'none', rationale:'A chapter, a town and local families press a religious ruler, who may grant, bargain, refuse or be driven out and return. This rests on custom, money and force that no discovery grants or ends, and any men use the army technologies.' }
});

/* church_choices: what a religious ruler the player does not play decides
   (js/government_church_ai.js). Such a ruler makes at most one choice each
   season, with the player's deeds and prices: first answer the demands that
   wait (church_factions), then perhaps proclaim a peace (church_peace's
   aiChance), then perhaps take a protector or lease a county.
     keep          gold kept back in the public treasury above the office's reserve
     guardSeasons  seasons of wages a ruler must have in hand before paying a
                   protector in gold. One who cannot promises a share instead.
     leaseMost     the most of the office's counties, in percent, under a lease
     chances       percent chance each season that the ruler looks at each choice:
                   protector (take one, or go to law against one who holds a
                   county) and lease
   Bishops and abbots chose and replaced their lay advocates, sued them in
   church and royal courts, and leased outlying estates to neighbors for a fixed
   rent. The numbers are game values. */
Object.assign(FBDATA.governmentPowers, {
  religious_choices:{ power:'church_choices', governments:['ecclesiastical_principality'], yearMin:1070,
    numbers:{ keep:20, guardSeasons:4, leaseMost:50, chances:{ protector:20, lease:15 } } }
});

Object.assign(FBDATA.techImpactReviews.features, {
  church_ruler_choices:{ mode:'none', rationale:'Religious rulers the player does not play answer their people, proclaim peace, take protectors and lease land with the deeds the player has. No discovery grants or ends these choices, and each deed keeps its own rules.' }
});
