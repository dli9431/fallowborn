/* Economy as data: tax sources and extraordinary levies, South. Entries are
   keyed by id and join FBDATA.taxSources and FBDATA.extraordinaryLevies
   (data/tax_sources.js) here; an id another file already declares is an
   error. docs/MODDING.md (Economy as data) records the shapes.

   Tax sources change a realm's total, so none may apply in 867 or 1066. A
   row has no date selector: each is limited to late antiquity or to a faith
   only one later date records (the Umayyad allegiance of 711). Rulers of
   every other South realm keep the customary revenue and meet their
   period's taxes as extraordinary levies, which a ruler chooses to collect
   while at war. That includes the Abbasids of 800, whom no field of a row
   tells apart from the Abbasids of 867.

   Rates, support costs and yields are gameplay abstractions. Land taxes are
   assessed on each county the ruler holds directly. Zakat falls on the
   ruler's own community and jizya on the listed protected communities, each
   counted in the same counties; a line with nothing to collect is not
   shown. */
window.FBDATA = window.FBDATA || {};

FBDATA.taxes_south = {};
FBDATA.levies_south = {};

(function () {
  'use strict';

  /* Kings of kings and their Persian lords. */
  const SASANIAN = { faiths:['zoroastrian', 'zoroastrian_sasanian_476',
    'zoroastrian_sasanian_scaffold_451', 'zoroastrian_sasanian_634'],
    cultures:['persian'], eras:['late_antique'] };
  const AKSUMITE = { cultures:['aksumite_476', 'abyssinian'], eras:['late_antique'] };
  /* The first caliphs (634) and the Umayyads (711): faiths only those dates
     record. */
  const CALIPHAL = { faiths:['early_islam_634', 'medinan_court_634', 'umayyad_sunni_711'] };

  Object.assign(FBDATA.taxes_south, {
    south_sasanian_land_tax:{ name:'Sasanian land tax (kharag)', basis:'land', rate:1,
      collectionCost:0.1, support:-1, eligibility:SASANIAN },
    south_sasanian_poll_tax:{ name:'Sasanian poll tax (gezit)', basis:'population', rate:0.015,
      collectionCost:0.1, support:-1, eligibility:SASANIAN },

    south_aksumite_tribute:{ name:'Aksumite tribute from subject lords', basis:'tribute', rate:0.1,
      eligibility:AKSUMITE },
    south_aksumite_dues:{ name:'Aksumite dues in kind', basis:'population', rate:0.015,
      collectionCost:0.1, eligibility:AKSUMITE },

    south_caliphal_kharaj:{ name:'Kharaj land tax', basis:'land', rate:0.8,
      collectionCost:0.1, support:-1, eligibility:CALIPHAL },
    south_caliphal_ushr:{ name:'Ushr tithe on Muslim land', basis:'land', rate:0.25,
      eligibility:CALIPHAL },
    south_caliphal_zakat:{ name:'Zakat alms', basis:'community', rate:0.01,
      community:{ faith:'early_islam_634' },
      eligibility:{ faiths:['early_islam_634', 'medinan_court_634'] } },
    south_umayyad_zakat:{ name:'Zakat alms', basis:'community', rate:0.01,
      community:{ faith:'umayyad_sunni_711' }, eligibility:{ faiths:['umayyad_sunni_711'] } },
    south_caliphal_jizya_jewish:{ name:'Jizya from Jews', basis:'community', rate:0.03,
      community:{ faith:'jewish' }, support:-2, eligibility:CALIPHAL },
    south_caliphal_jizya_catholic:{ name:'Jizya from Latin Christians', basis:'community', rate:0.03,
      community:{ faith:'catholic' }, support:-2, eligibility:CALIPHAL },
    south_caliphal_jizya_eastern:{ name:'Jizya from Eastern Christians', basis:'community', rate:0.03,
      community:{ faith:'eastern' }, support:-2, eligibility:CALIPHAL },
    south_caliphal_jizya_orthodox:{ name:'Jizya from Orthodox Christians', basis:'community', rate:0.03,
      community:{ faith:'orthodox' }, support:-2, eligibility:CALIPHAL },
    south_caliphal_jizya_miaphysite:{ name:'Jizya from Miaphysite Christians', basis:'community',
      rate:0.03, community:{ faith:'miaphysite' }, support:-2, eligibility:CALIPHAL },
    south_caliphal_jizya_zoroastrian:{ name:'Jizya from Zoroastrians', basis:'community', rate:0.03,
      community:{ faith:'zoroastrian' }, support:-2, eligibility:CALIPHAL }
  });

  const MUSLIM = ['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi',
    'imami_pre_occultation', 'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204',
    'ismaili_tayyibi_1204', 'umayyad_sunni_711', 'early_islam_634', 'medinan_court_634'];
  const LATER = ['early_medieval', 'high_medieval'];

  Object.assign(FBDATA.levies_south, {
    south_advance_kharaj:{ name:'Advance kharaj', days:360, yield:1, standing:-5, support:-6,
      consent:'council', eligibility:{ faiths:MUSLIM, eras:LATER } },
    south_zakat_ushr_call:{ name:'Zakat and ushr collection', days:360, yield:0.25, support:-1,
      eligibility:{ faiths:MUSLIM, eras:LATER } },
    south_iqta_call:{ name:'Military iqta revenue call', days:360, yield:0.75, standing:-8,
      support:-2, consent:'council',
      eligibility:{ faiths:['sunni', 'ashari', 'maturidi'], eras:['high_medieval'] } },
    south_fatimid_iqta_call:{ name:'Fatimid iqta revenue call', days:360, yield:0.75, standing:-6,
      support:-3, consent:'council',
      eligibility:{ faiths:['ismaili_fatimid', 'shia'], cultures:['arabic'], eras:['high_medieval'] } },
    south_ethiopian_tribute_round:{ name:'Ethiopian tribute round', days:360, yield:0.5,
      standing:-5, support:-3, consent:'council',
      eligibility:{ cultures:['aksumite_476', 'abyssinian'] } }
  });

  function join(region, table, kind) {
    Object.keys(region).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(table, id))
        throw new Error('Duplicate ' + kind + ': ' + id);
      table[id] = region[id];
    });
  }
  join(FBDATA.taxes_south, FBDATA.taxSources, 'tax source');
  join(FBDATA.levies_south, FBDATA.extraordinaryLevies, 'extraordinary levy');

  /* The deeds that reach the levies. The extraordinary_levy operation lists
     one only while its levy row admits the player's realm; these records add
     that it is a war tax, and that the Fatimid call ends with the dynasty. */
  if (!FBDATA.deeds || !FBDATA.deedRoutines) return;
  function deed(id, order, levy, label, desc, until) {
    const visibility = { station:'rulesRealm', atWar:true };
    if (until) visibility.yearMax = until;
    FBDATA.deeds.push({ id:id, handler:'declarative_deed', label:label, desc:desc, order:order,
      group:'realm', flow:'no_day', cooldownDays:0, spendsDay:false, visibility:visibility });
    if (Object.prototype.hasOwnProperty.call(FBDATA.deedRoutines, id))
      throw new Error('Duplicate deed routine: ' + id);
    FBDATA.deedRoutines[id] = { operation:'extraordinary_levy', extraordinaryLevy:levy };
  }
  deed('levy_south_advance_kharaj', 9611, 'south_advance_kharaj', '💰 Demand advance kharaj',
    'Collect next year’s land tax now to pay for the war.');
  deed('levy_south_zakat_ushr', 9612, 'south_zakat_ushr_call', '💰 Call in zakat and ushr',
    'Send collectors for the alms and the tithe while the army is in the field.');
  deed('levy_south_iqta', 9613, 'south_iqta_call', '💰 Call in iqta revenue',
    'Recall a share of the revenue your officers hold as iqta.');
  deed('levy_south_fatimid_iqta', 9614, 'south_fatimid_iqta_call', '💰 Call in Fatimid iqta revenue',
    'Press the holders of assigned revenue to advance what they owe the treasury.', 1171);
  deed('levy_south_tribute_round', 9615, 'south_ethiopian_tribute_round', '💰 Send a tribute round',
    'Send your officers round the subject districts to gather tribute for the war.');
})();
