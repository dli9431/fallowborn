/* Economy as data: period councils and assemblies, East. Entries are keyed
   by id and join FBDATA.periodCouncils and FBDATA.periodAssemblies
   (data/institution_rules.js) here; an id another file already declares is
   an error. Their availability rows live in data/systems.js
   (FBDATA.institutionAvailability, East block). docs/MODDING.md (Economy as
   data) records the shapes.

   The offices and assemblies are game-scale reconstructions: one row stands
   for a long stretch of a court's history, and titles of different centuries
   can sit side by side. Every council keeps the five stable council seat ids
   (seneschal taxes, constable levy, treasurer building, almoner piety,
   chamberlain plots), so seated officers, market, muster and almonry
   decisions and confirmation elections carry over; only the titles and the
   bonus sizes change. Only cultures and faiths that every start date declares
   can be named. */
window.FBDATA = window.FBDATA || {};

FBDATA.councils_east = {
  /* The late Roman court at Constantinople. */
  east_consistory:{ name:'Eastern Roman Consistory', rules:'east_imperial_court_rules', seats:{
    seneschal:{ name:'Logothete', icon:'⚖', desc:'+12% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    constable:{ name:'Master of Soldiers', icon:'🗡', desc:'+10% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.10, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Eparch of the City', icon:'🏛', desc:'Buildings cost 18% less while the holder serves',
      bonusKey:'build', bonusAmount:0.18, holderEligibility:'direct_vassal' },
    almoner:{ name:'Synkellos', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Provost of the Sacred Bedchamber', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.10, holderEligibility:'direct_vassal' }
  } },
  east_byzantine_court:{ name:'Byzantine Court', rules:'east_imperial_court_rules', seats:{
    seneschal:{ name:'Logothete of the Genikon', icon:'⚖', desc:'+12% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    constable:{ name:'Domestic of the Schools', icon:'🗡', desc:'+12% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Eparch of the City', icon:'🏛', desc:'Buildings cost 15% less while the holder serves',
      bonusKey:'build', bonusAmount:0.15, holderEligibility:'direct_vassal' },
    almoner:{ name:'Synkellos', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Logothete of the Course', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.10, holderEligibility:'direct_vassal' }
  } },
  /* The boyars of Bulgaria and of the other Orthodox Slav courts. */
  east_boyar_council:{ name:'Council of Boyars', rules:'east_noble_council_rules', seats:{
    seneschal:{ name:'Logofet', icon:'⚖', desc:'+10% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.10, holderEligibility:'direct_vassal' },
    constable:{ name:'Kavkhan', icon:'🗡', desc:'+12% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Protovestiary', icon:'💰', desc:'Buildings cost 12% less while the holder serves',
      bonusKey:'build', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    almoner:{ name:'Steward of the Metropolitan', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Great Boila', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  /* A Rus or early Slav prince and the senior men of the retinue. */
  east_prince_council:{ name:'Boyar Council of the Prince', rules:'east_noble_council_rules', seats:{
    seneschal:{ name:'Dvorsky', icon:'⚖', desc:'+10% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.10, holderEligibility:'direct_vassal' },
    constable:{ name:'Voivode', icon:'🗡', desc:'+12% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Tysyatsky', icon:'🏗', desc:'Buildings cost 12% less while the holder serves',
      bonusKey:'build', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    almoner:{ name:'Keeper of the Rites', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Eldest Boyar', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  /* The Latin Slav duchies and kingdoms. */
  east_ducal_council:{ name:'Ducal Council', rules:'east_noble_council_rules', seats:{
    seneschal:{ name:'Court Judge', icon:'⚖', desc:'+10% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.10, holderEligibility:'direct_vassal' },
    constable:{ name:'Voivode Palatine', icon:'🗡', desc:'+12% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Skarbnik', icon:'💰', desc:'Buildings cost 15% less while the holder serves',
      bonusKey:'build', bonusAmount:0.15, holderEligibility:'direct_vassal' },
    almoner:{ name:'Chancellor', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Komornik', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  /* Caucasian Iberia before the united kingdom. */
  east_eristavi_council:{ name:'Council of the Eristavis', rules:'east_noble_council_rules', seats:{
    seneschal:{ name:'Ezosmodzghvari', icon:'⚖', desc:'+10% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.10, holderEligibility:'direct_vassal' },
    constable:{ name:'Spaspet', icon:'🗡', desc:'+12% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Mechurchle', icon:'💰', desc:'Buildings cost 12% less while the holder serves',
      bonusKey:'build', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    almoner:{ name:'Catholicos’s Steward', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Master of the Palace', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  east_darbazi:{ name:'Darbazi', rules:'east_noble_council_rules', seats:{
    seneschal:{ name:'Msakhurtukhutsesi', icon:'⚖', desc:'+12% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    constable:{ name:'Amirspasalar', icon:'🗡', desc:'+12% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Mechurchletukhutsesi', icon:'💰', desc:'Buildings cost 15% less while the holder serves',
      bonusKey:'build', bonusAmount:0.15, holderEligibility:'direct_vassal' },
    almoner:{ name:'Chqondideli', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Mandaturtukhutsesi', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  east_nakharar_council:{ name:'Council of Nakharars', rules:'east_noble_council_rules', seats:{
    seneschal:{ name:'Hazarapet', icon:'⚖', desc:'+10% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.10, holderEligibility:'direct_vassal' },
    constable:{ name:'Sparapet', icon:'🗡', desc:'+15% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.15, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Mardpet', icon:'💰', desc:'Buildings cost 12% less while the holder serves',
      bonusKey:'build', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    almoner:{ name:'Catholicos’s Steward', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Senekapet', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  /* The great men of a steppe ruler. */
  east_kurultai:{ name:'Kurultai', rules:'east_free_council_rules', seats:{
    seneschal:{ name:'Tudun', icon:'⚖', desc:'+8% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.08, holderEligibility:'direct_vassal' },
    constable:{ name:'Yabghu', icon:'🐎', desc:'+15% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.15, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Tarkhan', icon:'🏗', desc:'Buildings cost 8% less while the holder serves',
      bonusKey:'build', bonusAmount:0.08, holderEligibility:'direct_vassal' },
    almoner:{ name:'Keeper of the Sky Rites', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Ilteber', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } },
  /* Baltic, Finnic and Sami chiefs. */
  east_chiefs_council:{ name:'Gathering of Chiefs', rules:'east_free_council_rules', seats:{
    seneschal:{ name:'Steward of Gifts', icon:'⚖', desc:'+8% taxes while the holder serves',
      bonusKey:'tax', bonusAmount:0.08, holderEligibility:'direct_vassal' },
    constable:{ name:'War Leader', icon:'🗡', desc:'+15% levy while the holder serves',
      bonusKey:'levy', bonusAmount:0.15, holderEligibility:'direct_vassal' },
    treasurer:{ name:'Warden of the Forts', icon:'🏗', desc:'Buildings cost 12% less while the holder serves',
      bonusKey:'build', bonusAmount:0.12, holderEligibility:'direct_vassal' },
    almoner:{ name:'Keeper of the Sacred Grove', icon:'🕯', desc:'+1 piety a season while the holder serves',
      bonusKey:'piety', bonusAmount:1, holderEligibility:'direct_vassal' },
    chamberlain:{ name:'Speaker of the Elders', icon:'🗝',
      desc:'Watches for schemes against you; your own plots weave faster',
      bonusKey:'plot', bonusAmount:0.08, holderEligibility:'direct_vassal' }
  } }
};

/* Assemblies of sworn lords under an eastern liege. Their rules rows below
   weigh each political bloc's voice in a called vote. */
FBDATA.assemblies_east = {
  east_veche:{ name:'Veche', tiers:[3, 4, 5], rules:'east_veche_rules' },
  east_boyar_assembly:{ name:'Assembly of Boyars', tiers:[3, 4, 5], rules:'east_boyar_rules' },
  east_wiec:{ name:'Wiec', tiers:[3, 4, 5], rules:'east_wiec_rules' },
  east_darbazi_assembly:{ name:'Darbazi', tiers:[3, 4, 5], rules:'east_darbazi_rules' },
  east_nakharar_assembly:{ name:'Assembly of Nakharars', tiers:[3, 4, 5], rules:'east_nakharar_rules' },
  east_kurultai_assembly:{ name:'Kurultai', tiers:[3, 4, 5], rules:'east_kurultai_rules' },
  east_folk_assembly:{ name:'Gathering of the People', tiers:[3, 4, 5], rules:'east_folk_rules' }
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
  join(FBDATA.councils_east, FBDATA.periodCouncils, 'council');
  join(FBDATA.assemblies_east, FBDATA.periodAssemblies, 'assembly');

  /* The rules the East councils and assemblies name. Council rows set the
     crown authority a new council starts with and drifts towards; Estates
     rows set bloc weights. A period council or assembly applies its row by
     name, so none of these matches a realm on its own. */
  if (FBDATA.institutionRules) join({
    east_imperial_court_rules:{ institution:'council',
      balance:{ councilAuthorityStart:65, councilAuthorityRest:60 } },
    east_noble_council_rules:{ institution:'council',
      balance:{ councilAuthorityStart:50, councilAuthorityRest:45 } },
    east_free_council_rules:{ institution:'council',
      balance:{ councilAuthorityStart:45, councilAuthorityRest:40 } },
    east_veche_rules:{ institution:'estates', blocWeights:{ mercantile:2, crown:0.5 } },
    east_boyar_rules:{ institution:'estates', blocWeights:{ magnate:1.5, mercantile:0.75 } },
    east_wiec_rules:{ institution:'estates', blocWeights:{ magnate:1.25, independent:1.25 } },
    east_darbazi_rules:{ institution:'estates', blocWeights:{ magnate:1.5, crown:1.25 } },
    east_nakharar_rules:{ institution:'estates', blocWeights:{ magnate:2, crown:0.75 } },
    east_kurultai_rules:{ institution:'estates',
      blocWeights:{ magnate:1.5, independent:1.5, mercantile:0.5 } },
    east_folk_rules:{ institution:'estates', blocWeights:{ independent:1.5, crown:0.5 } }
  }, FBDATA.institutionRules, 'institution rule');

  if (FBDATA.techImpactReviews) FBDATA.techImpactReviews.features.east_period_councils = {
    mode:'none',
    rationale:'The court offices, boyar councils, darbazi, kurultai and assemblies of the East follow the culture, faith and date of a ruler or liege. No discovery opens, ends or narrows them, and the customary council and Estates stay wherever no period row applies.'
  };
})();
