/* Economy as data: tax sources and extraordinary levies, East. Entries are
   keyed by id and join FBDATA.taxSources and FBDATA.extraordinaryLevies
   (data/tax_sources.js) here; an id another file already declares is an
   error. docs/MODDING.md (Economy as data) records the shapes.

   A tax source adds income for player and AI alike, so these rows reach only
   what eligibility can keep away from the 867 and 1066 worlds: the late
   antique dates, and the Mongol command of 1241. Elsewhere the period taxes
   are extraordinary levies, which a player takes up through a deed and which
   change no realm's total until then. Eligibility matches exact ids, so only
   cultures and faiths that every world's catalogue carries are named.

   The rows are game-scale reconstructions: one row stands for a long stretch
   of a fiscal custom, and no rate is a historical figure. None costs popular
   support as a standing charge; only a levy does, while it is collected. */
window.FBDATA = window.FBDATA || {};

FBDATA.taxes_east = {
  /* The late Roman head and land assessment of the eastern court, on the
     people of the counties it holds. */
  east_hearth_tax:{ name:'Hearth tax', basis:'population', rate:0.05, collectionCost:0.1,
    eligibility:{ cultures:['greek'], eras:['late_antique'] } },
  /* The synone, a compulsory purchase of grain and stores from the land. */
  east_synone:{ name:'Synone', basis:'land', rate:0.5,
    eligibility:{ cultures:['greek'], eras:['late_antique'] } },
  /* What subject lords owe a steppe khagan, the Bulgar khans among them. */
  east_steppe_tribute:{ name:'Steppe tribute', basis:'tribute', rate:0.1,
    eligibility:{ faiths:['tengri', 'steppe_traditional_476'], eras:['late_antique'] } },
  /* What Slavic villages under a steppe lord deliver in furs, grain and
     service. */
  east_slavic_tribute:{ name:'Tribute of the Slavs', basis:'community', rate:0.1,
    community:{ culture:'slavic' }, collectionCost:0.2,
    eligibility:{ faiths:['tengri', 'steppe_traditional_476'], eras:['late_antique'] } },
  /* The tribute the Mongols take from the princes who submit to them: the
     western command, and the kingdom it becomes when it settles (a regnum).
     The sky faith and the high medieval era keep it from every realm of the
     867 and 1066 worlds. */
  east_mongol_tribute:{ name:'Mongol tribute', basis:'tribute', rate:0.2, collectionCost:0.1,
    eligibility:{ governmentForms:['expedition_command', 'regnum'], faiths:['tengri'],
      eras:['high_medieval'] } }
};

FBDATA.levies_east = {
  /* The middle Byzantine hearth tax. */
  east_kapnikon_levy:{ name:'Kapnikon', days:360, yield:0.5, standing:-3, support:-3,
    consent:'council',
    eligibility:{ cultures:['greek'], eras:['early_medieval', 'high_medieval'] } },
  east_synone_levy:{ name:'Synone requisition', days:180, yield:0.75, standing:-2, support:-6,
    consent:'council',
    eligibility:{ cultures:['greek'], eras:['early_medieval', 'high_medieval'] } },
  /* The winter round (poliudie) of a Rus prince and retinue. */
  east_rus_tribute_round:{ name:'Tribute round', days:360, yield:1, standing:-5, support:-4,
    eligibility:{ cultures:['rus', 'norse'], faiths:['slavic_pagan', 'orthodox'],
      eras:['early_medieval', 'high_medieval'] } },
  /* The Bulgarian ruler's dues in kind from the hearths of the realm. */
  east_bulgar_tribute:{ name:'Bulgarian tribute', days:360, yield:0.75, standing:-4, support:-4,
    consent:'council',
    eligibility:{ cultures:['slavic'], faiths:['orthodox'],
      eras:['early_medieval', 'high_medieval'] } },
  east_steppe_levy:{ name:'Steppe tribute gathering', days:360, yield:1, standing:-6, support:-3,
    eligibility:{ cultures:['turkic', 'khazar', 'magyar'], faiths:['tengri', 'jewish', 'orthodox'],
      eras:['early_medieval', 'high_medieval'] } }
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
  join(FBDATA.taxes_east, FBDATA.taxSources, 'tax source');
  join(FBDATA.levies_east, FBDATA.extraordinaryLevies, 'extraordinary levy');

  /* The deeds that take up the East levies. A deed is listed only while its
     levy's eligibility admits the player's landed realm. */
  function deed(id, order, levy, label, desc) {
    if (!FBDATA.deeds || !FBDATA.deedRoutines) return;
    FBDATA.deeds.push({ id:id, label:label, desc:desc, order:order, handler:'declarative_deed',
      section:'realm', group:'realm', flow:'no_day', cooldownDays:0, spendsDay:false,
      visibility:{ station:'rulesRealm' } });
    FBDATA.deedRoutines[id] = { operation:'extraordinary_levy', extraordinaryLevy:levy };
  }
  deed('levy_east_kapnikon', 86101, 'east_kapnikon_levy', '🔥 Levy the kapnikon',
    'Send the assessors to count every hearth and take the kapnikon from each.');
  deed('levy_east_synone', 86102, 'east_synone_levy', '🌾 Requisition the synone',
    'Buy up grain and stores from the villages at the treasury’s price, whether they would sell or not.');
  deed('levy_east_tribute_round', 86103, 'east_rus_tribute_round', '🛷 Ride the tribute round',
    'Take your retinue round the winter settlements to gather furs, honey and silver.');
  deed('levy_east_bulgar_tribute', 86104, 'east_bulgar_tribute', '🐑 Call in the Bulgarian tribute',
    'Call on every hearth for its dues of grain, honey and livestock.');
  deed('levy_east_steppe_tribute', 86105, 'east_steppe_levy', '🏹 Gather the steppe tribute',
    'Send riders to the camps and subject villages for horses, furs and silver.');

  if (FBDATA.techImpactReviews) FBDATA.techImpactReviews.features.east_period_taxes = {
    mode:'none',
    rationale:'Hearth tax, synone, tribute rounds and steppe and Mongol tribute are customs of a ruler’s people, faith, government and date. No discovery begins or ends them, and the customary assessment remains where none applies.'
  };
})();
