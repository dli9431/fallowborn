/* Historical uprisings: dated revolts that may start once per campaign in
   their window and place, each naming the revolt kind it raises, keyed by
   permanent uprising id. docs/designs/war.md (Historical uprisings) gives the
   record shape and rules; js/rebellions.js reads the table once a year. No
   row ships yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.historicalUprisings = {
  /* ----- West uprisings ----- */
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
  /* ----- end South uprisings ----- */
};
