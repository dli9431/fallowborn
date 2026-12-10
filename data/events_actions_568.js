/* Fallowborn — events queued by the 568 daily focuses and deeds
   (data/actions_568.js). Each event is a literal record in the shared event
   schema (docs/MODDING.md); its trigger names the bookmark or period it
   belongs to. The deeds that queue them carry the same years, so each event
   is a late antique scene: a saint's shrine, and the hearings of a Frankish,
   Roman or Persian court. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];
FBDATA.events.push(
{ id:'saint_shrine_568', title:'At the Saint’s Shrine', yearMin:540, yearMax:680,
  trigger:{ never:true }, /* queued by the "Visit a saint’s shrine" deed */
  text:'Pilgrims crowd the courtyard of the shrine: the sick on their pallets, mothers with feverish children, merchants keeping a vow. Lamps burn above the tomb, and at the gate the keepers sell small clay flasks of the oil that has touched it.',
  options:[
    { label:'Sleep by the tomb and pray for healing.', require:{ healthMax:7 },
      desc:'Spend the night beside the tomb, as the sick do, and hope the saint comes to you in a dream.',
      effects:{ health:1, piety:2 } },
    { label:'Buy a flask of the blessed oil. (4 gold)', require:{ goldMin:4 },
      desc:'Take the saint’s blessing home in a little flask stamped with the saint’s image.',
      effects:{ gold:-4, piety:3, prestige:1 } },
    { label:'Leave a gift for the shrine and its poor. (12 gold)', require:{ goldMin:12 },
      desc:'Your name is read out among the shrine’s benefactors.',
      effects:{ gold:-12, piety:8, popularOpinion:2 } },
    { label:'Pray, and go home.', desc:'Ask nothing and promise nothing.', effects:{ piety:2 } }
  ]},
{ id:'frankish_pleas_568', title:'Pleas before the Court', yearMin:540, yearMax:680,
  trigger:{ never:true }, /* opened by Hold court for a Frankish ruler */
  text:'Your court sits to hear pleas. A Frank and a Roman both claim one vineyard, each asking to be judged under his own people’s law; the kin of a slain freedman demand his wergild; and a bishop’s steward complains that your agents took toll from the church’s carts.',
  options:[
    { label:'Judge each party under its own law.',
      desc:'Salic law for the Frank, Roman law for the Roman. Both sides leave having been heard.',
      effects:{ prestige:5, skills:{ dip:1 }, popularOpinion:5 } },
    { label:'Fix the wergild and keep the fines.',
      desc:'Quick judgments fill the treasury, and the losers remember them.',
      effects:{ prestige:3, gold:4, popularOpinion:-4 } },
    { label:'Return the toll to the bishop’s steward.', require:{ goldMin:3 },
      desc:'The church remembers its friends.',
      effects:{ piety:5, gold:-3, popularOpinion:2 } }
  ]},
{ id:'roman_petitions_568', title:'Petitions to the Court', yearMin:540, yearMax:609,
  trigger:{ never:true }, /* opened by Hold court for a Roman ruler before 610 */
  text:'Petitions arrive from the provinces. A city council cannot meet its tax assessment after a bad harvest; a great landowner shelters tenants who fled another estate; and a monastery asks you to confirm its old exemption.',
  options:[
    { label:'Answer each petition under the law.',
      desc:'Careful rulings take time, and the provinces notice the care.',
      effects:{ prestige:5, skills:{ dip:1 }, popularOpinion:5 } },
    { label:'Hold the council to its full assessment.',
      desc:'The treasury is served; the council is not.',
      effects:{ gold:5, prestige:2, popularOpinion:-5 } },
    { label:'Confirm the monastery’s exemption.', require:{ goldMin:3 },
      desc:'Prayers are offered for your rule.',
      effects:{ piety:5, gold:-3, popularOpinion:2 } }
  ]},
{ id:'persian_audience_568', title:'The Day of Audience', yearMin:540, yearMax:680,
  trigger:{ never:true }, /* opened by Hold court for a Persian ruler */
  text:'The court gathers for audience. A dehqan complains that the land tax assessment still counts the palms and vines the flood destroyed; a merchant accuses the toll keepers at the bridge of extortion; and a frontier lord’s envoys wait outside with gifts.',
  options:[
    { label:'Order the land surveyed again.',
      desc:'The assessors grumble, and the villages praise your justice.',
      effects:{ prestige:4, skills:{ ste:1 }, popularOpinion:5 } },
    { label:'Punish the toll keepers.',
      desc:'A hard judgment, quickly given, is remembered on the roads.',
      effects:{ prestige:4, skills:{ int:1 }, popularOpinion:2 } },
    { label:'Receive the envoys first and keep their gifts.',
      desc:'Silver now; the petitioners wait another day.',
      effects:{ gold:5, prestige:2, popularOpinion:-4 } }
  ]}
);
