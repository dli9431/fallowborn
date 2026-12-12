/* Economy as data: period councils and assemblies, South. Entries are keyed
   by id and join FBDATA.periodCouncils and FBDATA.periodAssemblies
   (data/institution_rules.js) here; an id another file already declares is
   an error. Their availability rows live in data/systems.js
   (FBDATA.institutionAvailability, South block). docs/MODDING.md (Economy as
   data) records the shapes.

   Councils: the diwan of caliphs and emirs, the Fatimid offices, the Sasanian
   great offices and the Ethiopian court. Each keeps the five core seat ids
   (seneschal, constable, treasurer, almoner, chamberlain), so a seated holder
   in a saved campaign keeps the matching office, and the market, muster and
   almonry decisions, the confirmed offices and the plot watch still find
   their seats. Only the names, and who may hold the religious office of the
   diwan and the Sasanian court, differ from the royal council.

   Assemblies: the ruler's majlis, the great houses of Persia and the
   gathering of the Ethiopian court, each seating barons, counts and dukes
   and weighing the blocs of a called vote.

   The offices are game-scale reconstructions: one set of titles stands for
   centuries of change, and the Ethiopian titles are mostly recorded in later
   medieval sources. */
window.FBDATA = window.FBDATA || {};

FBDATA.councils_south = {
  islamic_diwan:{
    name:'Caliphal and emiral diwan',
    seats:{
      seneschal:{ name:'Wazir', icon:'⚖', desc:'+10% taxes while the wazir serves',
        bonusKey:'tax', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      constable:{ name:'Sahib al-shurta', icon:'🗡', desc:'+10% levy while the sahib al-shurta serves',
        bonusKey:'levy', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      treasurer:{ name:'Katib', icon:'💰', desc:'Buildings cost 15% less while the katib serves',
        bonusKey:'build', bonusAmount:0.15,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      almoner:{ name:'Qadi', icon:'📖', desc:'+1 piety a season while the qadi serves',
        bonusKey:'piety', bonusAmount:1,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'muslim_jurist' },
      chamberlain:{ name:'Hajib', icon:'🗝',
        desc:'Watches for schemes against you; your own plots weave faster',
        bonusKey:'plot', bonusAmount:0.08,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' }
    }
  },
  fatimid_diwan:{
    name:'Fatimid offices',
    seats:{
      seneschal:{ name:'Wazir', icon:'⚖', desc:'+10% taxes while the wazir serves',
        bonusKey:'tax', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      constable:{ name:'Amir al-juyush', icon:'🗡',
        desc:'+10% levy while the commander of the armies serves',
        bonusKey:'levy', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      treasurer:{ name:'Sahib bayt al-mal', icon:'💰',
        desc:'Buildings cost 15% less while the keeper of the treasury serves',
        bonusKey:'build', bonusAmount:0.15,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      almoner:{ name:'Qadi al-qudat', icon:'📖', desc:'+1 piety a season while the chief qadi serves',
        bonusKey:'piety', bonusAmount:1,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'muslim_jurist' },
      chamberlain:{ name:'Sahib al-bab', icon:'🗝',
        desc:'Watches for schemes against you; your own plots weave faster',
        bonusKey:'plot', bonusAmount:0.08,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' }
    }
  },
  sasanian_offices:{
    name:'Sasanian great offices',
    seats:{
      seneschal:{ name:'Wuzurg framadar', icon:'⚖',
        desc:'+10% taxes while the great commander serves',
        bonusKey:'tax', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      constable:{ name:'Eran-spahbed', icon:'🗡', desc:'+10% levy while the general of the realm serves',
        bonusKey:'levy', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      treasurer:{ name:'Wastryoshan salar', icon:'💰',
        desc:'Buildings cost 15% less while the master of the revenue serves',
        bonusKey:'build', bonusAmount:0.15,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      almoner:{ name:'Mowbedan mowbed', icon:'🔥', desc:'+1 piety a season while the chief priest serves',
        bonusKey:'piety', bonusAmount:1,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'mazdean_priest' },
      chamberlain:{ name:'Darigbed', icon:'🗝',
        desc:'Watches for schemes against you; your own plots weave faster',
        bonusKey:'plot', bonusAmount:0.08,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' }
    }
  },
  ethiopian_court:{
    name:'Ethiopian court',
    seats:{
      seneschal:{ name:'Bitwoded', icon:'⚖', desc:'+10% taxes while the bitwoded serves',
        bonusKey:'tax', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      constable:{ name:'Ras', icon:'🗡', desc:'+10% levy while the ras serves',
        bonusKey:'levy', bonusAmount:0.10,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      treasurer:{ name:'Bajerond', icon:'💰', desc:'Buildings cost 15% less while the bajerond serves',
        bonusKey:'build', bonusAmount:0.15,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      almoner:{ name:'Aqabe sa’at', icon:'🕯', desc:'+1 piety a season while the royal chaplain serves',
        bonusKey:'piety', bonusAmount:1,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' },
      chamberlain:{ name:'Azaj', icon:'🗝',
        desc:'Watches for schemes against you; your own plots weave faster',
        bonusKey:'plot', bonusAmount:0.08,
        station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' }
    }
  }
};

FBDATA.assemblies_south = {
  islamic_majlis:{ name:'Majlis of the amirs', tiers:[3, 4, 5], rules:'islamic_majlis_vote' },
  sasanian_grandees:{ name:'Assembly of the great houses', tiers:[3, 4, 5], rules:'sasanian_grandees_vote' },
  ethiopian_gathering:{ name:'Gathering of the Ethiopian court', tiers:[3, 4, 5],
    rules:'ethiopian_gathering_vote' }
};

(function () {
  'use strict';
  function join(region, table, kind) {
    Object.keys(region).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(table, id))
        throw new Error('Duplicate period ' + kind + ': ' + id);
      table[id] = region[id];
    });
  }
  join(FBDATA.councils_south, FBDATA.periodCouncils, 'council');
  join(FBDATA.assemblies_south, FBDATA.periodAssemblies, 'assembly');

  /* The assemblies' vote weights. A rule row without conditions applies only
     where an assembly names it: customary_estates, declared first, stays the
     default. */
  join({
    /* The ruler's own adherents carry most at an audience. */
    islamic_majlis_vote:{ institution:'estates',
      blocWeights:{ crown:1.5, magnate:1, mercantile:1, independent:0.5 } },
    /* The great houses outweigh townsmen and lesser lords. */
    sasanian_grandees_vote:{ institution:'estates',
      blocWeights:{ crown:1, magnate:1.75, mercantile:0.5, independent:0.75 } },
    /* King and great governors decide together. */
    ethiopian_gathering_vote:{ institution:'estates',
      blocWeights:{ crown:1.5, magnate:1.25, mercantile:0.5, independent:0.75 } }
  }, FBDATA.institutionRules || (FBDATA.institutionRules = {}), 'institution rule');

  /* Who may hold the religious office: any vassal of the law or faith that
     office serves. */
  join({
    muslim_jurist:{ faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi',
      'imami_pre_occultation', 'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204',
      'ismaili_tayyibi_1204', 'umayyad_sunni_711', 'early_islam_634', 'medinan_court_634'] },
    mazdean_priest:{ faiths:['zoroastrian', 'zoroastrian_sasanian_476',
      'zoroastrian_sasanian_scaffold_451', 'zoroastrian_sasanian_634'] }
  }, FBDATA.councilEligibility || (FBDATA.councilEligibility = {}), 'eligibility kind');
})();
