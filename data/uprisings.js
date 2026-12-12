/* Historical uprisings: dated revolts that may start once per campaign in
   their window and place, each naming the revolt kind it raises, keyed by
   permanent uprising id. docs/designs/war.md (Historical uprisings) gives the
   record shape and rules; js/rebellions.js reads the table once a year. */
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
  },
  /* ----- end West uprisings ----- */

  /* ----- East uprisings ----- */
  /* Dated East revolts, at most three for each start date. Years and leaders
     are game-scale readings of the record: a generated leader stands for the
     historical one, and a row is inert where its places or its kind's
     grievance no longer hold. */

  /* Armenia and Georgia. */
  east_armenian_rising_482:{
    name:'The Armenian Rising',
    news:'{uprising}: {leader} rallies the houses of {counties} against {realm}.',
    kind:'east_highland_princes', window:{ yearMin:482, yearMax:484 },
    places:{ '451':['ani', 'dvin', 'kars', 'van'], '476':['ani', 'dvin', 'kars', 'van'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'armenian', faith:'miaphysite' } }
  },
  east_armenian_rising_571:{
    name:'The Rising of the Armenian Houses',
    news:'{uprising}: {leader} kills the governor’s peace and calls {counties} to arms against {realm}.',
    kind:'east_highland_princes', window:{ yearMin:571, yearMax:572 },
    places:{ '493':['ani', 'dvin', 'kars', 'van'], '568':['ani', 'dvin', 'kars', 'van'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'armenian', faith:'miaphysite' } }
  },
  east_armenian_rising_774:{
    name:'The Rising of the Nakharars',
    news:'{uprising}: {leader} leads the nakharars of {counties} against {realm}.',
    kind:'east_highland_princes', window:{ yearMin:774, yearMax:775 },
    places:{ '711':['ani', 'dvin', 'kars', 'van'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'armenian', faith:'eastern' } }
  },
  east_armenian_rising_813:{
    name:'The Armenian Disorders',
    news:'{uprising}: {leader} raises {counties} while the governors of {realm} quarrel.',
    kind:'east_highland_princes', window:{ yearMin:813, yearMax:820 },
    places:{ '800':['ani', 'dvin', 'kars', 'van'] },
    conditions:{ supportBelow:30 }, chance:0.3,
    leader:{ generate:{ culture:'armenian', faith:'eastern' } }
  },
  east_georgian_rising_813:{
    name:'The Georgian Rising',
    news:'{uprising}: {leader} raises {county} against the governors of {realm}.',
    kind:'east_highland_princes', window:{ yearMin:813, yearMax:826 },
    places:{ '800':['tbilisi'] },
    conditions:{ supportBelow:30 }, chance:0.25,
    leader:{ generate:{ culture:'georgian', faith:'orthodox' } }
  },
  east_caucasian_rising_877:{
    name:'The Caucasian Rising',
    news:'{uprising}: {leader} draws {counties} away from the governors of {realm}.',
    kind:'east_highland_princes', window:{ yearMin:877, yearMax:885 },
    places:{ '867':['ani', 'dvin', 'kars', 'tbilisi', 'van'] },
    conditions:{ supportBelow:30 }, chance:0.3,
    leader:{ generate:{ culture:'armenian', faith:'eastern' } }
  },

  /* The eastern capital's factions. */
  east_nika_riot:{
    name:'The Nika Riot',
    news:'{uprising}: {leader} is hailed by the factions of {county} against {realm}.',
    kind:'east_faction_riot', window:{ yearMin:532, yearMax:533 },
    places:{ '451':['constantinople'], '476':['constantinople'], '493':['constantinople'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'greek', faith:'chalcedonian' } }
  },
  east_faction_riot_602:{
    name:'The Factions Turn on the Emperor',
    news:'{uprising}: {leader} leads the Blues and Greens of {county} against {realm}.',
    kind:'east_faction_riot', window:{ yearMin:602, yearMax:603 },
    places:{ '568':['constantinople'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'greek', faith:'chalcedonian' } }
  },
  east_faction_riot_641:{
    name:'The Rising in the Capital',
    news:'{uprising}: {leader} stirs the crowd of {county} against {realm}.',
    kind:'east_faction_riot', window:{ yearMin:641, yearMax:642 },
    places:{ '634':['constantinople'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'greek', faith:'chalcedonian' } }
  },

  /* Army proclamations and risings of the themes. */
  east_isaurian_war:{
    name:'The Isaurian War',
    news:'{uprising}: {leader} arms the highland soldiery of {counties} against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:494, yearMax:497 },
    places:{ '451':['adana', 'ikonion', 'tarsos'], '476':['adana', 'ikonion', 'tarsos'],
      '493':['adana', 'ikonion', 'tarsos'] },
    conditions:{ supportBelow:30 }, chance:0.5,
    leader:{ generate:{ culture:'greek', faith:'chalcedonian' } }
  },
  east_danube_mutiny_602:{
    name:'The Mutiny of the Danube Army',
    news:'{uprising}: the soldiers in {counties} raise {leader} on a shield against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:602, yearMax:603 },
    places:{ '568':['adrianople', 'philippopolis'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'greek', faith:'chalcedonian' } }
  },
  east_armeniac_rising_667:{
    name:'The Armeniac Rising',
    news:'{uprising}: {leader} takes the eastern army of {counties} into revolt against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:667, yearMax:668 },
    places:{ '634':['amorion', 'ancyra', 'sebasteia'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'greek', faith:'chalcedonian' } }
  },
  east_opsikion_rising_715:{
    name:'The Opsikion Rising',
    news:'{uprising}: {leader} leads the troops of {counties} against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:715, yearMax:716 },
    places:{ '711':['dorylaion', 'nicaea'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'greek', faith:'orthodox' } }
  },
  east_thomas_rising_821:{
    name:'The Rising of Thomas the Slav',
    news:'{uprising}: {leader} gathers the themes of {counties} against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:821, yearMax:823 },
    places:{ '800':['amorion', 'ancyra', 'ikonion'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'greek', faith:'orthodox' } }
  },
  east_phokas_rising_987:{
    name:'The Rising of the Cappadocian Magnates',
    news:'{uprising}: {leader} is proclaimed by the soldiers of {counties} against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:987, yearMax:989 },
    places:{ '867':['ancyra', 'caesarea', 'sebasteia'] },
    conditions:{ supportBelow:30 }, chance:0.5,
    leader:{ generate:{ culture:'greek', faith:'orthodox' } }
  },
  east_anatolic_rising_1078:{
    name:'The Anatolic Proclamation',
    news:'{uprising}: {leader} marches the army of {counties} against {realm}.',
    kind:'east_army_proclamation', window:{ yearMin:1077, yearMax:1078 },
    places:{ '1066':['amorion', 'ancyra', 'dorylaion'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'greek', faith:'orthodox' } }
  },

  /* Bulgaria. */
  east_bulgar_boyars_763:{
    name:'The Boyars Against the Khan',
    news:'{uprising}: {leader} turns the great households of {counties} against {realm}.',
    kind:'east_boyar_rising', window:{ yearMin:763, yearMax:766 },
    places:{ '711':['pliska', 'silistra', 'vidin'] },
    conditions:{ supportBelow:30 }, chance:0.4,
    leader:{ generate:{ culture:'slavic', faith:'slavic_pagan' } }
  },
  east_bulgar_boyars_869:{
    name:'The Boyars Against the Baptism',
    news:'{uprising}: {leader} leads the old households of {counties} against {realm}.',
    kind:'east_boyar_rising', window:{ yearMin:869, yearMax:875 },
    places:{ '867':['philippopolis', 'pliska', 'silistra'] },
    conditions:{ supportBelow:30 }, chance:0.3,
    leader:{ generate:{ culture:'slavic', faith:'slavic_pagan' } }
  },
  east_vlach_bulgar_rising_1185:{
    name:'The Rising of the Balkan Highlands',
    news:'{uprising}: {leader} raises {counties} against {realm}.',
    kind:'east_boyar_rising', window:{ yearMin:1185, yearMax:1188 },
    places:{ '1096':['pliska', 'silistra', 'vidin'] },
    conditions:{ supportBelow:30 }, chance:0.5,
    leader:{ generate:{ culture:'slavic', faith:'orthodox' } }
  },

  /* The towns of Rus. */
  east_kyiv_veche_1068:{
    name:'The Kyiv Assembly Rises',
    news:'{uprising}: {leader} is raised by the townsfolk of {county} against {realm}.',
    kind:'east_town_assembly', window:{ yearMin:1068, yearMax:1069 },
    places:{ '1066':['kiev'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'rus', faith:'orthodox' } }
  },
  east_kyiv_veche_1113:{
    name:'The Kyiv Rising Against the Lenders',
    news:'{uprising}: {leader} speaks for the townsfolk of {county} against {realm}.',
    kind:'east_town_assembly', window:{ yearMin:1113, yearMax:1114 },
    places:{ '1096':['kiev'] },
    conditions:{ supportBelow:30 }, chance:0.7,
    leader:{ generate:{ culture:'rus', faith:'orthodox' } }
  },
  east_novgorod_veche_1136:{
    name:'Novgorod Turns Out Its Prince',
    news:'{uprising}: {leader} leads the assembly of {county} against {realm}.',
    kind:'east_town_assembly', window:{ yearMin:1136, yearMax:1137 },
    places:{ '1066':['novgorod'], '1096':['novgorod'] },
    conditions:{ supportBelow:30 }, chance:0.6,
    leader:{ generate:{ culture:'rus', faith:'orthodox' } }
  },
  east_veche_census_1262:{
    name:'The Rising Against the Census Takers',
    news:'{uprising}: {leader} rouses the towns of {counties} against the collectors of {realm}.',
    kind:'east_town_assembly', window:{ yearMin:1257, yearMax:1262 },
    places:{ '1241':['novgorod', 'rostov', 'suzdal'] },
    conditions:{ supportBelow:30 }, chance:0.4,
    leader:{ generate:{ culture:'rus', faith:'orthodox' } }
  },

  /* The steppe. */
  east_kipchak_clans_1206:{
    name:'The Rising of the Kipchak Clans',
    news:'{uprising}: {leader} gathers the clans of {counties} against {realm}.',
    kind:'east_steppe_clans', window:{ yearMin:1206, yearMax:1222 },
    places:{ '1204':['atil', 'samandar', 'sarkel', 'tmutarakan'] },
    conditions:{ supportBelow:30 }, chance:0.15,
    leader:{ generate:{ culture:'turkic', faith:'tengri' } }
  },
  east_volga_clans_1242:{
    name:'The Rising of the Volga Clans',
    news:'{uprising}: {leader} calls the clans of {counties} to resist {realm}.',
    kind:'east_steppe_clans', window:{ yearMin:1242, yearMax:1250 },
    places:{ '1241':['atil', 'bilyar', 'bolghar', 'samandar', 'sarkel'] },
    conditions:{ supportBelow:30 }, chance:0.3,
    leader:{ generate:{ culture:'turkic', faith:'tengri' } }
  },

  /* The Baltic, the Finnic coast and the Greek capital under Latin rule.
     These rise only where a ruler of another faith holds the county. */
  east_estonian_rising_1223:{
    name:'The Estonian Rising',
    news:'{uprising}: {leader} burns the strangers’ strongholds in {counties} and defies {realm}.',
    kind:'east_old_rites', window:{ yearMin:1222, yearMax:1227 },
    places:{ '1204':['tallinn', 'tartu'] },
    conditions:{ supportBelow:30 }, chance:0.5,
    leader:{ generate:{ culture:'finnic', faith:'baltic_pagan' } }
  },
  east_prussian_rising_1242:{
    name:'The Prussian Rising',
    news:'{uprising}: {leader} leads the clans of {counties} against {realm}.',
    kind:'east_old_rites', window:{ yearMin:1242, yearMax:1249 },
    places:{ '1204':['natangia', 'sambia'] },
    conditions:{ supportBelow:30 }, chance:0.4,
    leader:{ generate:{ culture:'baltic', faith:'baltic_pagan' } }
  },
  east_greek_rising_1259:{
    name:'The Greek Rising',
    news:'{uprising}: {leader} opens the gates of {county} against {realm}.',
    kind:'east_native_rising', window:{ yearMin:1259, yearMax:1261 },
    places:{ '1241':['constantinople'] },
    conditions:{ supportBelow:30 }, chance:0.5,
    leader:{ generate:{ culture:'greek', faith:'orthodox' } }
  },
  /* ----- end East uprisings ----- */

  /* ----- South uprisings ----- */
  /* Dates follow the nearest attested rising; windows are game-scale and open
     at least two years after the start they serve. Places are the game's
     coarse counties, and several leaders are generated stand-ins. */

  /* 451 to 493 */
  south_alexandrian_rising:{
    name:'The Alexandrian Disorders',
    news:'{uprising}: {leader} leads {counties} against the imposed patriarch and the officers of {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:455, yearMax:462 },
    places:{ '451':['fustat', 'rosetta', 'fayyum', 'asyut'] },
    conditions:{ holderFaiths:['nicene', 'chalcedonian'] },
    chance:0.4, leader:{ generate:{ culture:'coptic', faith:'miaphysite' } }
  },
  south_moorish_rising_rome:{
    name:'The Moorish Chiefs’ Rising',
    news:'{uprising}: {leader} raises {counties} while {realm} is distracted.',
    kind:'south_homeland_rising', window:{ yearMin:455, yearMax:465 },
    places:{ '451':['tlemcen', 'oran', 'tahert'] },
    conditions:{ holderCultures:['roman', 'greek', 'gothic'] },
    chance:0.4, leader:{ generate:{ culture:'moorish', faith:'nicene' } }
  },
  south_mazdakite_rising:{
    name:'The Mazdakite Upheaval',
    news:'{uprising}: {leader} calls the poor of {counties} to share out the lords’ stores, in defiance of {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:495, yearMax:524 },
    places:{ '451':['rayy', 'isfahan', 'hamadan'], '476':['rayy', 'isfahan', 'hamadan'],
      '493':['rayy', 'isfahan', 'hamadan'] },
    conditions:{ holderFaiths:['zoroastrian'] },
    chance:0.3, leader:{ generate:{ culture:'persian', faith:'zoroastrian' } }
  },
  south_samaritan_rising_484:{
    name:'The Samaritan Rising',
    news:'{uprising}: {leader} is hailed as leader in {counties} and turns on {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:484, yearMax:486 },
    places:{ '476':['jerusalem', 'acre'] },
    conditions:{ holderCultures:['greek', 'roman'] },
    chance:0.5, leader:{ generate:{ culture:'syriac', faith:'samaritan' } }
  },
  south_moorish_rising_vandals:{
    name:'The Aurès Rising',
    news:'{uprising}: {leader} brings the hill clans down on {county} and defies {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:495, yearMax:523 },
    places:{ '476':['tunis', 'kairouan'], '493':['tunis', 'kairouan'] },
    conditions:{ holderCultures:['gothic'] },
    chance:0.3, leader:{ generate:{ culture:'moorish', faith:'nicene' } }
  },
  south_samaritan_rising_529:{
    name:'The Samaritan War',
    news:'{uprising}: {leader} takes a crown in {counties} against {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:529, yearMax:531 },
    places:{ '493':['jerusalem', 'acre'] },
    conditions:{ holderCultures:['greek', 'roman'] },
    chance:0.6, leader:{ generate:{ culture:'syriac', faith:'samaritan' } }
  },
  /* 568 */
  south_himyarite_rising:{
    name:'The Himyarite Rising',
    news:'{uprising}: {leader} summons the old houses of {counties} to drive out {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:570, yearMax:576 },
    places:{ '568':['sanaa', 'aden', 'shibam'] },
    conditions:{ holderFaiths:['miaphysite'] },
    chance:0.45, leader:{ generate:{ culture:'arabic', faith:'jewish' } }
  },
  south_moorish_rising_byzantium:{
    name:'The War of the Moorish King',
    news:'{uprising}: {leader} unites the chiefs of {counties} against {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:570, yearMax:579 },
    places:{ '568':['constantine', 'tunis'] },
    conditions:{ holderCultures:['greek'] },
    chance:0.4, leader:{ generate:{ culture:'moorish', faith:'nicene' } }
  },
  south_bahram_mutiny:{
    name:'The Mutiny of the General',
    news:'{uprising}: {leader} turns the army in {counties} against {realm}.',
    kind:'south_army_mutiny', window:{ yearMin:589, yearMax:591 },
    places:{ '568':['rayy', 'hamadan', 'qazvin'] },
    conditions:{ holderFaiths:['zoroastrian'] },
    chance:0.6, leader:{ generate:{ culture:'persian', faith:'zoroastrian' } }
  },
  /* 634 */
  south_coptic_resistance:{
    name:'The Egyptian Resistance',
    news:'{uprising}: {leader} rouses {counties} against the persecuting officers of {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:636, yearMax:641 },
    places:{ '634':['fustat', 'fayyum', 'asyut'] },
    conditions:{ holderFaiths:['chalcedonian'] },
    chance:0.4, leader:{ generate:{ culture:'coptic', faith:'miaphysite' } }
  },
  south_kharijite_iraq:{
    name:'The Kharijite Secession',
    news:'{uprising}: {leader} leads the seceders of {counties} against {realm}.',
    kind:'south_kharijite_rising', window:{ yearMin:658, yearMax:699 },
    places:{ '634':['basra', 'kufa', 'wasit'] },
    conditions:{ holderFaiths:['muslim'] },
    chance:0.2, leader:{ generate:{ culture:'arabic', faith:'ibadi' } }
  },
  south_berber_resistance:{
    name:'The War of the Seeress',
    news:'{uprising}: {leader} gathers the clans of {counties} against {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:683, yearMax:701 },
    places:{ '634':['constantine', 'tlemcen', 'tahert'] },
    conditions:{ holderCultures:['arabic'] },
    chance:0.3, leader:{ generate:{ culture:'berber', faith:'berber_traditional', sex:'f' } }
  },
  /* 711 */
  south_chorasmian_rising:{
    name:'The Chorasmian Rising',
    news:'{uprising}: {leader} takes {county} from the hands of {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:713, yearMax:718 },
    places:{ '711':['kath_district'] },
    chance:0.45, leader:{ generate:{ culture:'chorasmian', faith:'zoroastrian' } }
  },
  south_berber_kharijite_rising:{
    name:'The Great Berber Revolt',
    news:'{uprising}: {leader} leads {counties} out of obedience to {realm}.',
    kind:'south_kharijite_rising', window:{ yearMin:739, yearMax:743 },
    places:{ '711':['tangier', 'fes', 'tlemcen', 'tahert'] },
    conditions:{ holderFaiths:['muslim'] },
    chance:0.6, leader:{ generate:{ culture:'berber', faith:'ibadi' } }
  },
  south_abbasid_rising:{
    name:'The Black Banners of Khurasan',
    news:'{uprising}: {leader} unfurls black banners in {counties} against {realm}.',
    kind:'south_alid_rising', window:{ yearMin:747, yearMax:750 },
    places:{ '711':['merv', 'nishapur'] },
    conditions:{ holderFaiths:['muslim'] },
    chance:0.6, leader:{ generate:{ culture:'persian', faith:'sunni' } }
  },
  /* 800 */
  south_kufan_alid_rising:{
    name:'The Kufan Rising',
    news:'{uprising}: {leader} proclaims an imam of the Prophet’s family in {counties} against {realm}.',
    kind:'south_alid_rising', window:{ yearMin:814, yearMax:816 },
    places:{ '800':['kufa', 'basra', 'wasit'] },
    conditions:{ holderFaiths:['sunni'] },
    chance:0.6, leader:{ generate:{ culture:'arabic', faith:'zaydi' } }
  },
  south_bashmuric_rising:{
    name:'The Bashmuric Revolt',
    news:'{uprising}: {leader} raises the marsh villages of {counties} against the collectors of {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:829, yearMax:832 },
    places:{ '800':['rosetta', 'fustat'] },
    conditions:{ holderCultures:['arabic'] },
    chance:0.6, leader:{ generate:{ culture:'coptic', faith:'miaphysite' } }
  },
  south_khurramite_rising:{
    name:'The Khurramite Rising',
    news:'{uprising}: {leader} holds the mountains of {counties} against {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:816, yearMax:830 },
    places:{ '800':['tabriz', 'ardabil'] },
    conditions:{ holderFaiths:['sunni'] },
    chance:0.45, leader:{ generate:{ culture:'persian', faith:'zoroastrian' } }
  },
  /* 867 */
  south_zanj_revolt:{
    name:'The Zanj Revolt',
    news:'{uprising}: {leader} calls the labourers of {counties} to arms against {realm}.',
    kind:'south_zanj_rising', window:{ yearMin:869, yearMax:879 },
    places:{ '867':['basra', 'wasit'] },
    conditions:{ holderFaiths:['muslim'] },
    chance:0.6, leader:{ generate:{ culture:'arabic', faith:'shia' } }
  },
  south_samarra_mutiny:{
    name:'The Samarra Mutiny',
    news:'{uprising}: {leader} leads the guard regiments in {counties} against {realm}.',
    kind:'south_army_mutiny', window:{ yearMin:869, yearMax:870 },
    places:{ '867':['samarra', 'baghdad'] },
    conditions:{ holderCultures:['arabic'] },
    chance:0.6, leader:{ generate:{ culture:'turkic', faith:'sunni' } }
  },
  south_jazira_kharijites:{
    name:'The Jazira Kharijites',
    news:'{uprising}: {leader} rides out of the hills of {counties} against {realm}.',
    kind:'south_kharijite_rising', window:{ yearMin:869, yearMax:890 },
    places:{ '867':['mosul', 'amida'] },
    conditions:{ holderFaiths:['sunni'] },
    chance:0.3, leader:{ generate:{ culture:'arabic', faith:'ibadi' } }
  },
  /* 1066 */
  south_fatimid_mutiny:{
    name:'The War of the Regiments',
    news:'{uprising}: {leader} leads the regiments quartered in {counties} against {realm}.',
    kind:'south_army_mutiny', window:{ yearMin:1068, yearMax:1073 },
    places:{ '1066':['fustat', 'alexandria', 'rosetta'] },
    conditions:{ holderFaiths:['shia'] },
    chance:0.6, leader:{ generate:{ culture:'turkic', faith:'sunni' } }
  },
  south_daylam_rising:{
    name:'The Rising of the New Call',
    news:'{uprising}: {leader} wins the fortresses of {counties} from {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:1090, yearMax:1100 },
    places:{ '1066':['qazvin', 'rasht', 'amol'] },
    conditions:{ holderFaiths:['sunni'] },
    chance:0.45, leader:{ generate:{ culture:'persian', faith:'ismaili_fatimid' } }
  },
  /* 1096 */
  south_syrian_nizari_rising:{
    name:'The Assassins of the Syrian Hills',
    news:'{uprising}: {leader} gathers a sworn following in {counties} against {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:1100, yearMax:1140 },
    places:{ '1096':['aleppo', 'hama'] },
    conditions:{ holderFaiths:['sunni'] },
    chance:0.2, leader:{ generate:{ culture:'persian', faith:'ismaili_fatimid' } }
  },
  south_almohad_rising:{
    name:'The Almohad Rising',
    news:'{uprising}: {leader} preaches God’s oneness in {counties} and declares war on {realm}.',
    kind:'south_teaching_rising', window:{ yearMin:1121, yearMax:1147 },
    places:{ '1096':['aghmat', 'sale', 'sijilmasa'] },
    conditions:{ holderCultures:['berber'] },
    chance:0.25, leader:{ generate:{ culture:'berber', faith:'sunni' } }
  },
  /* 1204 */
  south_banu_ghaniya_rising:{
    name:'The Banu Ghaniya War',
    news:'{uprising}: {leader} carries the old Almoravid cause into {counties} against {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:1206, yearMax:1220 },
    places:{ '1204':['tunis', 'kairouan', 'tripoli'] },
    conditions:{ holderCultures:['berber'] },
    chance:0.3, leader:{ generate:{ culture:'berber', faith:'sunni' } }
  },
  south_ibn_hud_rising:{
    name:'The Rising of Ibn Hud',
    news:'{uprising}: {leader} calls the towns of {counties} to throw off {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:1228, yearMax:1232 },
    places:{ '1204':['murcia', 'valencia'] },
    conditions:{ holderFaiths:['muslim'] },
    chance:0.6, leader:{ generate:{ culture:'andalusi', faith:'sunni' } }
  },
  /* 1241 */
  south_mamluk_seizure:{
    name:'The Mamluk Rising',
    news:'{uprising}: {leader} leads the slave regiments of {counties} against {realm}.',
    kind:'south_army_mutiny', window:{ yearMin:1250, yearMax:1254 },
    places:{ '1241':['fustat', 'alexandria'] },
    conditions:{ holderCultures:['arabic'] },
    chance:0.6, leader:{ generate:{ culture:'turkic', faith:'sunni' } }
  },
  /* No condition: the crown rules these towns through local lords, and a
     condition reads only the immediate holder. */
  south_mudejar_rising:{
    name:'The Mudéjar Revolt',
    news:'{uprising}: {leader} raises the towns of {counties} against {realm}.',
    kind:'south_homeland_rising', window:{ yearMin:1264, yearMax:1266 },
    places:{ '1241':['cordoba', 'ecija'] },
    chance:0.6, leader:{ generate:{ culture:'andalusi', faith:'sunni' } }
  },
  /* ----- end South uprisings ----- */
};
