/* How a court changes over the years after its official religion changes.
   js/court_change.js reads these rows, and names the steps for the player.

   from           old religions, by family. Absent means every other family.
   to             new religions, by family.
   priority       the highest matching row wins, the earlier one on a tie.
   conversionOnly a new ruler alone does not start this row. Only a public
                  conversion does.
   stages         the steps, in the order clergy, dues, laws, grants, offices.
                  A row may leave some out. years is the length of a step.
                  support is the change in popular support when it ends, for
                  followers of the old and the new religion. Each county counts
                  its own share of both. systems lists systems of the court
                  that follow the old religion until this step ends. The law
                  does the same for the laws step.
   setbacks       a lost war, or open revolt in a share of the ruler's own
                  counties, stops the change for stopYears or reverses it.
   pace           what a ruling player pays to hurry or slow one step, in the
                  support of every county in hand or in piety.
   governments    the government a court may take in the last step, for each
                  present one. The present one must declare it as a target.
   lords          how the direct vassals and the settlement lords of the court
                  answer. Absent means that nobody asks them.
     weights      how much each thing can count for the ruler or against:
                  faith     the lord's own religion, new or old.
                  people    the religion of the lord's own people.
                  favor     the lord's Standing with the ruler, at 100.
                  strength  a weak lord gives way. One as strong as the ruler's
                            own land does not. For a settlement lord it is the
                            part of the county in that lord's hands.
     traits       what a trait adds. Devout lords hold to their side besides.
     follow       a total of at or more follows. at or less resists. Others stay
     resist       quiet. favor is what the lord gains or loses with the ruler,
                  support what changes in the lord's own counties.
     leaders      support in the ruler's county for each settlement lord there.
     rise, leave  a vassal who has resisted for a year rises or goes to another
                  lord of the old religion when every one of the reasons is
                  true: faith (keeps the old religion), people (most of them
                  keep it), favor (at or below the number) and strength (that
                  part of the ruler's own land).
   setbacks.lords stops or reverses the change when those who resist have at
                  least share of the strength of the ruler and the followers.

   The lengths are game choices that fit the sources loosely. Laws, church dues
   and new offices followed a king's baptism by years or decades: the Kentish
   laws after 597, the tithe in Saxony after 785, Poland after 966, Kievan Rus
   after 988, Iceland and Norway after 1000. Courts that joined the Islamic
   world took over its judges and taxes sooner, as on the Volga after 922. */
window.FBDATA = window.FBDATA || {};

FBDATA.courtChanges = {
  custom_to_christian:{ priority:20, from:['pagan'], to:['christian'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-3, new:4 } },
      { kind:'dues', years:3, support:{ old:-6, new:2 } },
      { kind:'laws', years:3, support:{ old:-4, new:3 } },
      { kind:'grants', years:4, support:{ old:-3, new:3 } },
      { kind:'offices', years:3, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:6 }, slow:{ speed:0.5, piety:60 } },
    governments:{ lineage_kingship:'regnum' } },
  custom_to_muslim:{ priority:20, from:['pagan'], to:['muslim'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-3, new:4 } },
      { kind:'dues', years:2, support:{ old:-4, new:3 } },
      { kind:'laws', years:2, support:{ old:-4, new:4 } },
      { kind:'grants', years:3, support:{ old:-3, new:3 } },
      { kind:'offices', years:3, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:6 }, slow:{ speed:0.5, piety:60 } } },

  /* Courts that leave another scriptural religion. The old clergy, judges and
     officials are many, so every step takes longer. */
  christian_to_muslim:{ priority:20, from:['christian'], to:['muslim'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-5, new:4 } },
      { kind:'dues', years:3, support:{ old:-6, new:3 } },
      { kind:'laws', years:3, support:{ old:-5, new:4 } },
      { kind:'grants', years:4, support:{ old:-4, new:3 } },
      { kind:'offices', years:4, support:{ old:-2, new:3 } }
    ],
    setbacks:{ war:{ stopYears:3 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:8 }, slow:{ speed:0.5, piety:80 } } },
  muslim_to_christian:{ priority:20, from:['muslim'], to:['christian'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-5, new:4 } },
      { kind:'dues', years:3, support:{ old:-5, new:3 } },
      { kind:'laws', years:4, support:{ old:-6, new:3 } },
      { kind:'grants', years:4, support:{ old:-4, new:3 } },
      { kind:'offices', years:4, support:{ old:-2, new:3 } }
    ],
    setbacks:{ war:{ stopYears:3 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:8 }, slow:{ speed:0.5, piety:80 } } },

  /* One church gives way to another. Dues and laws stay Christian. */
  between_churches:{ priority:20, from:['christian'], to:['christian'], conversionOnly:true,
    stages:[
      { kind:'clergy', years:4, support:{ old:-3, new:3 } },
      { kind:'offices', years:6, support:{ new:2 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.5, reverse:true } },
    pace:{ fast:{ speed:2, support:5 }, slow:{ speed:0.5, piety:50 } } },

  // Every other pair, by the new religion.
  to_christian:{ priority:10, to:['christian'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-4, new:4 } },
      { kind:'dues', years:3, support:{ old:-5, new:3 } },
      { kind:'laws', years:3, support:{ old:-5, new:3 } },
      { kind:'grants', years:4, support:{ old:-3, new:3 } },
      { kind:'offices', years:4, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:7 }, slow:{ speed:0.5, piety:70 } } },
  to_muslim:{ priority:10, to:['muslim'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-4, new:4 } },
      { kind:'dues', years:2, support:{ old:-5, new:3 } },
      { kind:'laws', years:3, support:{ old:-5, new:4 } },
      { kind:'grants', years:3, support:{ old:-3, new:3 } },
      { kind:'offices', years:4, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:7 }, slow:{ speed:0.5, piety:70 } } },
  to_zoroastrian:{ priority:10, to:['zoroastrian'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-4, new:4 } },
      { kind:'dues', years:2, support:{ old:-4, new:3 } },
      { kind:'laws', years:3, support:{ old:-4, new:4 } },
      { kind:'grants', years:3, support:{ old:-3, new:3 } },
      { kind:'offices', years:3, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:7 }, slow:{ speed:0.5, piety:70 } } },

  /* The Khazar and Himyarite courts became Jewish over mixed subjects. Little
     is known of any general dues there, so this row has no such step. */
  to_jewish:{ priority:10, to:['jewish'],
    stages:[
      { kind:'clergy', years:3, support:{ old:-3, new:4 } },
      { kind:'laws', years:3, support:{ old:-3, new:4 } },
      { kind:'grants', years:3, support:{ old:-2, new:3 } },
      { kind:'offices', years:3, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:6 }, slow:{ speed:0.5, piety:60 } } },

  // Monasteries received gifts and land, while royal law kept its own sources.
  to_buddhist:{ priority:10, to:['buddhist_476','buddhist_711'],
    stages:[
      { kind:'clergy', years:3, support:{ old:-2, new:4 } },
      { kind:'dues', years:3, support:{ old:-3, new:3 } },
      { kind:'grants', years:3, support:{ old:-2, new:3 } },
      { kind:'offices', years:3, support:{ new:2 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:5 }, slow:{ speed:0.5, piety:50 } } },

  // A court that takes up local custom. Its rites raise no new general dues.
  to_custom:{ priority:10, to:['pagan'],
    stages:[
      { kind:'clergy', years:2, support:{ old:-4, new:5 } },
      { kind:'laws', years:3, support:{ old:-4, new:4 } },
      { kind:'grants', years:3, support:{ old:-3, new:3 } },
      { kind:'offices', years:3, support:{ new:3 } }
    ],
    setbacks:{ war:{ stopYears:2 }, revolt:{ share:0.34, reverse:true } },
    pace:{ fast:{ speed:2, support:6 }, slow:{ speed:0.5, piety:60 } } }
};

/* Every row above asks its lords in the same way. Great men often followed a
   strong king and held back from a weak one. The sagas tell how Norwegian
   chiefs made Hakon the Good give way in the 10th century, and how Swedes drove
   out King Inge in the 11th. The numbers are game choices. A public conversion
   alone costs about 60 Standing with vassals of the old religion, so an
   ordinary one under a strong ruler stays quiet, and only worse Standing is a
   reason to go. Between two churches the lords only delay. */
Object.keys(FBDATA.courtChanges).forEach(function (id) {
  var row = FBDATA.courtChanges[id];
  row.lords = {
    weights:{ faith:25, people:15, favor:25, strength:20 },
    traits:{ brave:-5, craven:10, proud:-5, humble:5, ambitious:-5, content:5, wrathful:-5, patient:5, cynical:5 },
    follow:{ at:5, favor:15, support:{ old:-2, new:2 } },
    resist:{ at:-60, favor:15, support:{ old:3, new:-3 } },
    leaders:{ support:2 },
    rise:{ reasons:['faith', 'favor', 'strength'], favor:-80, strength:0.5 },
    leave:{ reasons:['faith', 'people', 'favor'], favor:-80 }
  };
  row.setbacks.lords = row.conversionOnly ? { share:1, stopYears:2 } : { share:1, reverse:true };
});
