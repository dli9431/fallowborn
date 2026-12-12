/* Historical uprisings: dated revolts that may start once per campaign in
   their window and place, each naming the revolt kind it raises, keyed by
   permanent uprising id. docs/designs/war.md (Historical uprisings) gives the
   record shape and rules; js/rebellions.js reads the table once a year. No
   row ships yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.historicalUprisings = {
  /* ----- West uprisings ----- */
  /* One to three signature risings for each start date. Places are county
     ids where a world has no duchies for them, else duchy title ids. A
     county whose Popular support is 20 or more stays home. Dates and leaders
     are approximate, and a generated leader stands for the historical one. */
  tarraconensis_bagaudae:{
    name:'The Bagaudae of the Tarraconensis',
    news:'{uprising}: {leader} leads the country people of {counties} against {realm}.',
    kind:'bagaudae', window:{ yearMin:453, yearMax:457 },
    places:{ '451':['zaragoza', 'huesca', 'lerida', 'tarragona'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'roman', faith:'nicene' } }
  },
  armorican_bagaudae:{
    name:'The Armorican rising',
    news:'{uprising}: {counties} throw off {realm} and follow {leader}.',
    kind:'bagaudae', window:{ yearMin:458, yearMax:466 },
    places:{ '451':['rennes', 'nantes', 'vannes', 'angers', 'tours'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'brezhon', faith:'nicene' } }
  },
  burdunellus_revolt:{
    name:'The revolt of Burdunellus',
    news:'{uprising}: {leader} seizes power in {counties} in defiance of {realm}.',
    kind:'magnate_rising', window:{ yearMin:495, yearMax:498 },
    places:{ '476':['zaragoza', 'huesca', 'lerida', 'tarragona'], '493':['zaragoza', 'huesca', 'lerida', 'tarragona'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'roman', faith:'nicene' } }
  },
  petrus_tortosa:{
    name:'The rising of Petrus',
    news:'{uprising}: {leader} raises {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:505, yearMax:508 },
    places:{ '493':['tortosa', 'tarragona', 'barcelona'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'roman', faith:'nicene' } }
  },
  hermenegild_revolt:{
    name:'The revolt of Hermenegild',
    news:'{uprising}: the prince {leader} holds {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:579, yearMax:584 },
    places:{ '568':['sevilla', 'cordoba', 'merida'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'gothic', faith:'nicene' } }
  },
  gundovald_revolt:{
    name:'The rising of Gundovald',
    news:'{uprising}: {leader} claims a king’s blood and wins {counties} from {realm}.',
    kind:'magnate_rising', window:{ yearMin:583, yearMax:586 },
    places:{ '568':['toulouse', 'bordeaux', 'perigueux', 'angouleme', 'poitiers'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'frankish', faith:'nicene' } }
  },
  paul_septimania:{
    name:'The revolt of Paul in Septimania',
    news:'{uprising}: the duke {leader} turns {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:672, yearMax:675 },
    places:{ '634':['narbonne', 'carcassonne', 'beziers'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'roman', faith:'nicene' } }
  },
  alahis_revolt:{
    name:'The revolt of Alahis',
    news:'{uprising}: {leader} calls the dukes’ followers to arms in {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:687, yearMax:690 },
    places:{ '634':['trento', 'brescia', 'verona'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'lombard', faith:'nicene' } }
  },
  maurontus_provence:{
    name:'The revolt of Maurontus',
    news:'{uprising}: {leader} leads the great men of {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:732, yearMax:739 },
    places:{ '711':['arles', 'marseille', 'avignon'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'roman', faith:'catholic' } }
  },
  ratchis_revolt:{
    name:'The return of Ratchis',
    news:'{uprising}: {leader} leaves the cloister and claims {counties} from {realm}.',
    kind:'magnate_rising', window:{ yearMin:756, yearMax:759 },
    places:{ '711':['firenze', 'lucca', 'pisa'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'lombard', faith:'catholic' } }
  },
  saxon_rising:{
    name:'The Saxon rising',
    news:'{uprising}: {leader} calls the Saxons of {counties} to arms against {realm}.',
    kind:'folk_rising', window:{ yearMin:801, yearMax:804 },
    places:{ '800':['d_saxony'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'german', faith:'germanic_pagan' } }
  },
  bernard_italy:{
    name:'The revolt of Bernard of Italy',
    news:'{uprising}: {leader} gathers the great men of {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:817, yearMax:819 },
    places:{ '800':['d_lombardy'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'frankish', faith:'catholic' } }
  },
  northumbrian_rising:{
    name:'The Northumbrian rising',
    news:'{uprising}: {leader} leads {counties} in revolt against {realm}.',
    kind:'magnate_rising', window:{ yearMin:872, yearMax:875 },
    places:{ '867':['d_york', 'd_northumbria'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'english', faith:'catholic' } }
  },
  vestland_jarls:{
    name:'The revolt of the western jarls',
    news:'{uprising}: {leader} musters the ships and farms of {counties} against {realm}.',
    kind:'jarl_rising', window:{ yearMin:872, yearMax:876 },
    places:{ '867':['d_vestland', 'd_agder'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'norse', faith:'norse_pagan' } }
  },
  boso_provence:{
    name:'The usurpation of Boso',
    news:'{uprising}: {leader} takes {counties} out of the obedience of {realm}.',
    kind:'magnate_rising', window:{ yearMin:879, yearMax:882 },
    places:{ '867':['d_provence', 'd_lyonnais'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'frankish', faith:'catholic' } }
  },
  le_mans_commune:{
    name:'The commune of Le Mans',
    news:'{uprising}: the townspeople of {counties} swear with {leader} against {realm}.',
    kind:'commune_rising', window:{ yearMin:1070, yearMax:1073 },
    places:{ '1066':['d_anjou'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'frankish', faith:'catholic' } }
  },
  saxon_great_revolt:{
    name:'The great Saxon revolt',
    news:'{uprising}: {leader} rallies the lords and farmers of {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:1073, yearMax:1076 },
    places:{ '1066':['d_saxony'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'german', faith:'catholic' } }
  },
  revolt_of_the_earls:{
    name:'The revolt of the earls',
    news:'{uprising}: {leader} raises {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:1075, yearMax:1077 },
    places:{ '1066':['d_east_anglia'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'norman', faith:'catholic' } }
  },
  laon_commune:{
    name:'The commune of Laon',
    news:'{uprising}: the sworn townspeople of {counties} rise with {leader} against {realm}.',
    kind:'commune_rising', window:{ yearMin:1111, yearMax:1114 },
    places:{ '1096':['d_vermandois'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'frankish', faith:'catholic' } }
  },
  compostela_commune:{
    name:'The rising at Compostela',
    news:'{uprising}: {leader} and the sworn brotherhood of {counties} defy {realm}.',
    kind:'commune_rising', window:{ yearMin:1116, yearMax:1118 },
    places:{ '1096':['d_galicia'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'iberian', faith:'catholic' } }
  },
  barons_war:{
    name:'The barons’ war',
    news:'{uprising}: {leader} and the barons of {counties} renounce {realm}.',
    kind:'magnate_rising', window:{ yearMin:1215, yearMax:1217 },
    places:{ '1204':['d_york', 'd_northumbria', 'd_east_anglia'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'norman', faith:'catholic' } }
  },
  languedoc_rising:{
    name:'The rising of the Languedoc',
    news:'{uprising}: {leader} leads the towns of {counties} against {realm}.',
    kind:'heretic_rising', window:{ yearMin:1216, yearMax:1219 },
    places:{ '1204':['d_toulouse', 'd_narbonne'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'occitan', faith:'catholic' } }
  },
  languedoc_last_rising:{
    name:'The last rising of the Languedoc',
    news:'{uprising}: {leader} calls {counties} to arms against {realm}.',
    kind:'heretic_rising', window:{ yearMin:1242, yearMax:1244 },
    places:{ '1241':['d_toulouse', 'd_narbonne'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'occitan', faith:'catholic' } }
  },
  montfort_rising:{
    name:'The rising of Montfort’s barons',
    news:'{uprising}: {leader} leads the barons of {counties} against {realm}.',
    kind:'magnate_rising', window:{ yearMin:1263, yearMax:1265 },
    places:{ '1241':['d_kent', 'd_mercia'] },
    conditions:{ supportBelow:20 }, chance:0.5,
    leader:{ generate:{ culture:'frankish', faith:'catholic' } }
  }
  /* ----- end West uprisings ----- */

  /* ----- East uprisings ----- */
  /* ----- end East uprisings ----- */

  /* ----- South uprisings ----- */
  /* ----- end South uprisings ----- */
};
