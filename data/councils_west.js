/* Economy as data: period councils and assemblies, West. Entries are keyed
   by id and join FBDATA.periodCouncils and FBDATA.periodAssemblies
   (data/institution_rules.js) here; an id another file already declares is
   an error. Their availability rows live in data/systems.js
   (FBDATA.institutionAvailability, West block); docs/MODDING.md (Economy as
   data) records the shapes.

   The councils keep the five customary seat ids, bonuses and holder rules
   and change only the names of the offices, so a seated officer stays seated
   when a date or a change of culture moves the court from one row to the
   next. The assemblies seat the same three sworn ranks as the Estates and
   hear every agenda; a weighted one names an Estates rule row below. Their
   rows reach feudal (territorial) realms and the assembly polity, so late
   antique dates have courts and no assembly of sworn lords. The office
   lists, names and weights are game-scale reconstructions, not attested
   establishments or voting rules. */
window.FBDATA = window.FBDATA || {};

(function () {
  'use strict';
  function join(region, table, kind) {
    Object.keys(region).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(table, id))
        throw new Error('Duplicate period ' + kind + ': ' + id);
      table[id] = region[id];
    });
  }

  /* The five customary seats under one court's office names, in the order of
     the catalogue: taxes, levy, building, piety and plots. */
  function seat(name, icon, desc, bonusKey, bonusAmount) {
    return { name:name, icon:icon, desc:desc, bonusKey:bonusKey, bonusAmount:bonusAmount,
      station:'mayHoldCouncil', tierMin:6, holderEligibility:'direct_vassal' };
  }
  function court(seneschal, constable, treasurer, almoner, chamberlain) {
    return {
      seneschal:seat(seneschal, '⚖', '+10% taxes while he serves', 'tax', 0.10),
      constable:seat(constable, '🗡', '+10% levy while he serves', 'levy', 0.10),
      treasurer:seat(treasurer, '💰', 'Buildings cost 15% less while he serves', 'build', 0.15),
      almoner:seat(almoner, '🕯', '+1 piety a season while he serves', 'piety', 1),
      chamberlain:seat(chamberlain, '🗝',
        'Watches for schemes against you; your own plots weave faster', 'plot', 0.08)
    };
  }

  FBDATA.councils_west = {
    west_late_roman_court:{ name:'Imperial Consistory', seats:court(
      'Praetorian Prefect', 'Master of Soldiers', 'Count of the Sacred Largesses',
      'Court Bishop', 'Master of Offices') },
    west_successor_palace:{ name:'Palatine Office', seats:court(
      'Count of the Patrimony', 'Count of the Stable', 'Count of the Treasures',
      'Court Bishop', 'Count of the Swordbearers') },
    west_royal_hall:{ name:'Royal Hall', seats:court(
      'Hall Steward', 'War Leader', 'Keeper of the Hoard', 'Court Priest', 'Counsellor') },
    west_frankish_palace:{ name:'Frankish Palace', seats:court(
      'Seneschal', 'Constable', 'Treasurer', 'Arch-Chaplain', 'Count Palatine') },
    west_high_household:{ name:'Great Officers of the Crown', seats:court(
      'Seneschal', 'Constable', 'Treasurer', 'Chancellor', 'Chamberlain') },
    west_imperial_household:{ name:'Imperial Household', seats:court(
      'Lord Steward', 'Marshal', 'Treasurer', 'Arch-Chancellor', 'Count Palatine') },
    west_iberian_household:{ name:'Royal Household', seats:court(
      'High Steward', 'Royal Standard-Bearer', 'Treasurer', 'Chancellor', 'Chamberlain') }
  };

  /* Vote weights by assembly: a called motion multiplies each sitting bloc's
     influence by its weight; a bloc the row does not name weighs 1. */
  function weights(blocWeights) {
    return { institution:'estates', blocWeights:blocWeights };
  }
  FBDATA.estatesRules_west = {
    west_field_weights:weights({ magnate:1.5, mercantile:0.5 }),
    west_host_weights:weights({ magnate:1.25, independent:1.25, mercantile:0.5 }),
    west_witan_weights:weights({ magnate:1.5, mercantile:0.75 }),
    west_thing_weights:weights({ independent:1.5, magnate:0.75, mercantile:0.75 }),
    west_althing_weights:weights({ independent:1.5, crown:0 }),
    west_oenach_weights:weights({ magnate:1.25, independent:1.25, mercantile:0.5 }),
    west_wiec_weights:weights({ magnate:1.25, independent:1.25 }),
    west_hungarian_council_weights:weights({ magnate:1.5 }),
    west_golden_bull_weights:weights({ independent:1.5, magnate:1.25 }),
    west_cortes_weights:weights({ mercantile:1.75, magnate:1.25 }),
    west_great_council_weights:weights({ magnate:1.5, mercantile:0.75 }),
    west_curia_weights:weights({ magnate:1.25, mercantile:0.75 }),
    west_imperial_diet_weights:weights({ magnate:1.75, mercantile:0.5 }),
    west_parlamento_weights:weights({ mercantile:1.5, magnate:0.75 })
  };

  function assembly(name, rules) {
    const row = { name:name, tiers:[3, 4, 5] };
    if (rules) row.rules = rules;
    return row;
  }
  FBDATA.assemblies_west = {
    west_field_assembly:assembly('Marchfield', 'west_field_weights'),
    west_host_assembly:assembly('Assembly of the Host', 'west_host_weights'),
    west_early_witan:assembly('Witan', 'west_witan_weights'),
    west_witan:assembly('Witan'),
    west_placitum:assembly('Royal Placitum'),
    west_thing:assembly('Thing', 'west_thing_weights'),
    west_althing:assembly('Althing', 'west_althing_weights'),
    west_oenach:assembly('Óenach', 'west_oenach_weights'),
    west_wiec:assembly('Wiec', 'west_wiec_weights'),
    west_hungarian_council:assembly('Royal Council of Hungary', 'west_hungarian_council_weights'),
    west_golden_bull_diet:assembly('Diet of the Golden Bull', 'west_golden_bull_weights'),
    west_cortes:assembly('Cortes', 'west_cortes_weights'),
    west_great_council:assembly('Great Council', 'west_great_council_weights'),
    west_royal_court:assembly('Royal Court', 'west_curia_weights'),
    west_imperial_diet:assembly('Imperial Diet', 'west_imperial_diet_weights'),
    west_parlamento:assembly('Parlamento', 'west_parlamento_weights')
  };

  join(FBDATA.councils_west, FBDATA.periodCouncils, 'council');
  join(FBDATA.assemblies_west, FBDATA.periodAssemblies, 'assembly');
  if (FBDATA.institutionRules)
    join(FBDATA.estatesRules_west, FBDATA.institutionRules, 'rule');
})();
