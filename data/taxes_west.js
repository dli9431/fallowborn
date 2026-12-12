/* Economy as data: tax sources and extraordinary levies, West. Entries are
   keyed by id and join FBDATA.taxSources and FBDATA.extraordinaryLevies
   (data/tax_sources.js) here; an id another file already declares is an
   error. docs/MODDING.md (Economy as data) records the shapes.

   Standing sources add to the customary revenue, so they apply only where
   the 867 and 1066 totals cannot change: to late antique rulers (451 to
   634) and to the Gothic kingdom still standing in 711. Eligibility lists
   ruler cultures, which keeps the eastern Roman court out.

   Later dates share their eras and cultures with 867 and 1066, so their
   period taxes are extraordinary levies: nothing is collected until the
   player orders one through its deed, and each deed names the dates that
   offer it. AI rulers never impose a levy. Rates and yields are game-scale
   choices, not historical rates. */
window.FBDATA = window.FBDATA || {};

FBDATA.taxes_west = {
  /* The assessment on land and heads (iugatio and capitatio) that the
     successor kingdoms took over, less what the town councils kept back. */
  west_roman_land_tax:{ name:'Roman land tax', basis:'development', rate:0.1, collectionCost:0.2,
    eligibility:{ eras:['late_antique'],
      cultures:['roman', 'gothic', 'vandal', 'burgundian', 'suevic'] } },
  /* The head tax, still asked of Roman taxpayers and lost or remitted in
     most of the new kingdoms. */
  west_roman_poll_tax:{ name:'Poll tax', basis:'population', rate:0.02, collectionCost:0.2,
    eligibility:{ eras:['late_antique'], cultures:['roman'] } },
  /* The grain levy for the army and the city of Rome, kept by the Gothic
     and Vandal courts. */
  west_annona:{ name:'Annona', basis:'land', rate:0.5,
    eligibility:{ eras:['late_antique'], cultures:['roman', 'gothic', 'vandal'] } },
  /* The Frankish census, a customary due owed by heads, and the tolls
     (teloneum) taken on goods moving through roads, rivers and markets. */
  west_frankish_census:{ name:'Royal census', basis:'population', rate:0.01,
    eligibility:{ eras:['late_antique'], cultures:['frankish'] } },
  west_frankish_tolls:{ name:'Tolls', basis:'market_flow', rate:0.02, collectionCost:0.2,
    eligibility:{ eras:['late_antique'], cultures:['frankish'] } },
  /* Visigothic Spain kept a Roman-style land tax until 711. */
  west_visigothic_land_tax:{ name:'Gothic land tax', basis:'development', rate:0.1, collectionCost:0.2,
    eligibility:{ eras:['early_medieval'], cultures:['gothic'] } }
};

FBDATA.levies_west = {
  /* A ruler's share of the tithe: church revenue lent or assigned to the
     crown, and later the clerical tenths granted for crusades. */
  west_church_tithe:{ name:'Church tithe', days:360, yield:0.5, standing:-3, support:-3,
    eligibility:{ faiths:['nicene', 'chalcedonian', 'catholic'],
      cultures:['roman', 'gothic', 'frankish', 'burgundian', 'suevic', 'german', 'norman',
        'english', 'brezhon', 'gaelic', 'norse', 'iberian', 'basque', 'occitan', 'italian',
        'lombard'] } },
  /* The Carolingian dues and tolls gathered on a royal order. */
  west_royal_census:{ name:'Census and tolls', days:360, yield:0.4, support:-3,
    eligibility:{ eras:['early_medieval'], cultures:['frankish'] } },
  /* The English army tax, raised on the hides of the shires. */
  west_heregeld:{ name:'Heregeld', days:360, yield:1, standing:-5, support:-6, consent:'council',
    eligibility:{ eras:['high_medieval'], cultures:['english'] } },
  /* The leidang ship levy of the coast districts, taken in silver and
     provisions. */
  west_leidang:{ name:'Leidang levy', days:360, yield:0.75, standing:-3, support:-3,
    eligibility:{ eras:['early_medieval', 'high_medieval'], cultures:['norse'] } }
};

(function () {
  'use strict';
  function join(region, table, kind) {
    Object.keys(region).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(table, id))
        throw new Error('Duplicate ' + kind + ': ' + id);
      table[id] = region[id];
    });
  }
  join(FBDATA.taxes_west, FBDATA.taxSources, 'tax source');
  join(FBDATA.levies_west, FBDATA.extraordinaryLevies, 'extraordinary levy');
})();

/* The deeds that reach the levies. A deed is listed for a landed player
   whose realm its levy admits, and only at the dates it names. */
(function () {
  'use strict';
  function levyDeed(id, levy, order, label, desc, dates) {
    FBDATA.deeds.push({ id:id, handler:'declarative_deed', label:label, desc:desc, order:order,
      section:'realm', group:'realm', flow:'no_day', cooldownDays:0, spendsDay:false,
      visibility:{ bookmarksAny:dates } });
    FBDATA.deedRoutines[id] = { operation:'extraordinary_levy', extraordinaryLevy:levy };
  }
  levyDeed('west_levy_church_tithe', 'west_church_tithe', 8301, '⛪ Take a share of the church tithe',
    'Claim part of the tithe your churches gather this year. The clergy and the people who pay it will remember.',
    ['634', '711', '800', '867', '1066', '1096', '1204', '1241']);
  levyDeed('west_levy_census', 'west_royal_census', 8302, '📜 Call in the census and tolls',
    'Send your officers to gather the old dues and tolls at once, over and above the usual revenue.',
    ['711', '800', '867']);
  levyDeed('west_levy_heregeld', 'west_heregeld', 8303, '🪙 Levy the heregeld',
    'Raise the army tax on the hides of the shires to pay for your fleet and soldiers.',
    ['1066']);
  levyDeed('west_levy_leidang', 'west_leidang', 8304, '⛵ Call the leidang dues',
    'Take the ship levy of the coast districts in silver and provisions instead of sailing.',
    ['867', '1066', '1096', '1204', '1241']);
})();

/* Technology impact of the West sources and levies. */
FBDATA.techImpactReviews.features.period_taxes_west = { mode:'none',
  rationale:'Land, head and grain taxes, tolls, tithe shares and ship levies rest on custom and on a ruler’s officers. A ruler’s culture, faith, era and date decide them, and no discovery grants or ends one.' };
