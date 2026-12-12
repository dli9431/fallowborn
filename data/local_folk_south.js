/* Local folk, South: profiles and venues of the South cultures by era, in
   the record shapes of data/local_folk.js. They join
   FBDATA.localFolkProfiles and FBDATA.localFolkVenues at load; an id that
   already exists is an error, never a replacement. Keep each definition a
   literal object so the translation extractor can read it.

   Every row names South cultures, and cultures descended from them (Moorish
   from Berber, Chorasmian from Persian and so on) take the rows too. Alans
   also descend from Persian, but the East rows name them and the nearer
   culture wins: only the South venues and the Muslim quarters reach Alans.
   The village rows cover each South culture in every era once. A county
   headed by a town or city takes a town or city row; households of a Muslim
   faith there take the Muslim quarters, and the others (under Muslim rule,
   the protected communities) take the town or city quarters. These are game
   abstractions: from the early medieval era no household of the South lands
   is held in serfdom. */
window.FBDATA = window.FBDATA || {};

FBDATA.localFolkProfiles_south = {
  /* ----- South profiles ----- */
  /* Berber and Bedouin camps and oases: herders in large tent households. */
  south_camps: {
    match:{ kinds:['village'], eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['arabic', 'berber'] },
    professions:{ labor:6, trading:2, craft:1 },
    unfreeLabourChance:0,
    sizes:{ children:[2, 3], siblings:[2, 3] }
  },

  /* Villages of the Nile, the Levant, Iran and al-Andalus. Late antique
     estates still hold some of their tenants. */
  south_coptic_villages_late_antique: {
    match:{ kinds:['village'], eras:['late_antique'], cultures:['coptic'] },
    professions:{ labor:5, craft:3, trading:1 },
    unfreeLabourChance:0.4
  },
  south_coptic_villages: {
    match:{ kinds:['village'], eras:['early_medieval', 'high_medieval'], cultures:['coptic'] },
    professions:{ labor:5, craft:3, trading:1 },
    unfreeLabourChance:0
  },
  south_villages_late_antique: {
    match:{ kinds:['village'], eras:['late_antique'], cultures:['persian', 'syriac', 'andalusi'] },
    professions:{ labor:6, craft:2, trading:1 },
    unfreeLabourChance:0.3
  },
  south_villages: {
    match:{ kinds:['village'], eras:['early_medieval', 'high_medieval'],
      cultures:['persian', 'syriac', 'andalusi'] },
    professions:{ labor:6, craft:2, trading:1 },
    unfreeLabourChance:0
  },
  south_nubian_villages: {
    match:{ kinds:['village'], eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['nubian'] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0,
    sizes:{ children:[2, 3], siblings:[1, 2] }
  },
  south_abyssinian_villages: {
    match:{ kinds:['village'], eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['abyssinian'] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.2
  },

  /* Late antique towns and cities. */
  south_towns_late_antique: {
    match:{ kinds:['town'], eras:['late_antique'],
      cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'] },
    professions:{ labor:3, craft:3, trading:2 },
    unfreeLabourChance:0.3
  },
  south_cities_late_antique: {
    match:{ kinds:['city'], eras:['late_antique'],
      cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'] },
    professions:{ craft:3, trading:3, learned:2, civic:1, labor:1 },
    unfreeLabourChance:0.3
  },

  /* Town and city quarters from the early medieval era: artisans and traders
     of the protected communities beside their Muslim neighbours. */
  south_town_quarters: {
    match:{ kinds:['town'], eras:['early_medieval', 'high_medieval'],
      cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic'] },
    professions:{ craft:4, trading:3, labor:2, learned:1 },
    unfreeLabourChance:0
  },
  south_city_quarters: {
    match:{ kinds:['city'], eras:['early_medieval', 'high_medieval'],
      cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic'] },
    professions:{ craft:4, trading:4, learned:2, civic:1 },
    unfreeLabourChance:0
  },
  /* The Nubian and Ethiopian kingdoms' towns. */
  south_kingdom_towns: {
    match:{ kinds:['town', 'city'], eras:['early_medieval', 'high_medieval'],
      cultures:['nubian', 'abyssinian'] },
    professions:{ craft:3, trading:3, labor:2, civic:1 },
    unfreeLabourChance:0.1
  },

  /* Muslim households of a town or city: artisans, traders and scholars. */
  south_muslim_quarters: {
    match:{ kinds:['town', 'city'], eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'],
      faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi', 'imami_pre_occultation',
        'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204', 'ismaili_tayyibi_1204',
        'early_islam_634', 'medinan_court_634', 'umayyad_sunni_711'] },
    professions:{ craft:3, trading:3, learned:3, civic:1 },
    unfreeLabourChance:0
  }
  /* ----- end South profiles ----- */
};

FBDATA.localFolkVenues_south = {
  /* ----- South venues ----- */
  south_mosque: {
    label:'The mosque courtyard',
    desc:'Linger in the courtyard after prayer and choose whether to talk, give alms at the gate, or raise a question of law.',
    event:'local_folk_south_mosque',
    cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'],
    faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi', 'imami_pre_occultation',
      'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204', 'ismaili_tayyibi_1204',
      'early_islam_634', 'medinan_court_634', 'umayyad_sunni_711']
  },
  south_synagogue: {
    label:'The synagogue',
    desc:'Meet at the door after the reading and choose whether to walk together, give to the chest, or argue a point.',
    event:'local_folk_south_synagogue',
    cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'],
    faiths:['jewish', 'rabbanite', 'karaite', 'samaritan']
  },
  south_church: {
    label:'The church porch',
    desc:'Stay on the porch after the liturgy and choose whether to listen, buy bread for the poor, or mediate a quarrel.',
    event:'local_folk_south_church',
    cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'],
    faiths:['christian', 'nicene', 'homoian', 'chalcedonian', 'miaphysite', 'catholic', 'orthodox', 'eastern',
      'east_syriac', 'caucasian_christian_476', 'aksumite_christian_476', 'alexandria_imperial_chalcedonian_634',
      'chalcedonian_local_634', 'east_syriac_local_634', 'west_syriac_lay_634']
  },
  south_fire_temple: {
    label:'The fire temple court',
    desc:'Wait in the outer court and choose whether to keep company, buy wood for the fire, or ask about custom.',
    event:'local_folk_south_fire_temple',
    cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'],
    faiths:['zoroastrian', 'zoroastrian_sasanian_476', 'zoroastrian_sasanian_634',
      'zoroastrian_sasanian_scaffold_451']
  },
  south_hammam: {
    label:'The hammam',
    desc:'Meet in the warm rooms and choose whether to rest, pay the bath keeper, or draw out local gossip.',
    event:'local_folk_south_hammam',
    kinds:['town', 'city'],
    cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'],
    faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi', 'imami_pre_occultation',
      'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204', 'ismaili_tayyibi_1204',
      'early_islam_634', 'medinan_court_634', 'umayyad_sunni_711']
  },
  south_bazaar: {
    label:'The bazaar',
    desc:'Walk the bazaar and choose whether to browse together, buy on their word, or haggle on their behalf.',
    event:'local_folk_south_bazaar',
    kinds:['town', 'city'],
    cultures:['arabic', 'persian', 'syriac', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian']
  },
  /* On the caravan roads of Arabia, Syria, Iran and the Sahara. */
  south_caravanserai: {
    label:'The caravanserai',
    desc:'Meet where caravans stop and choose whether to unload goods, share a meal, or trade news of far roads.',
    event:'local_folk_south_caravanserai',
    cultures:['arabic', 'persian', 'syriac', 'berber']
  }
  /* ----- end South venues ----- */
};

(function () {
  'use strict';
  function join(target, rows, label) {
    if (!target) return;
    Object.keys(rows).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(target, id))
        throw new Error('Duplicate ' + label + ': ' + id);
      target[id] = rows[id];
    });
  }
  join(FBDATA.localFolkProfiles, FBDATA.localFolkProfiles_south, 'South local folk profile');
  join(FBDATA.localFolkVenues, FBDATA.localFolkVenues_south, 'South local folk venue');
})();
