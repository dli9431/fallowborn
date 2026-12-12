/* Historical uprisings: dated revolts that may start once per campaign in
   their window and place, each naming the revolt kind it raises, keyed by
   permanent uprising id. docs/designs/war.md (Historical uprisings) gives the
   record shape and rules; js/rebellions.js reads the table once a year. */
window.FBDATA = window.FBDATA || {};

FBDATA.historicalUprisings = {
  /* ----- West uprisings ----- */
  /* ----- end West uprisings ----- */

  /* ----- East uprisings ----- */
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
