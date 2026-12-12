/* Revolt kinds: what a revolt demands, who may rise, how it spreads, the
   rebel realm it raises and how each side may answer it, keyed by permanent
   kind id. The default kind is commons_tax, the commons revolt over tax
   privileges. js/rebellions.js compiles the table (FB.revoltKind); the
   commons uprising of js/institutions.js reads the same rows.
   docs/designs/war.md (Revolt kinds) gives the record shape and
   docs/MODDING.md (Revolt kinds) the fields a mod may set. Omitted thresholds
   read the revolt balance keys of data/map_data.js. */
window.FBDATA = window.FBDATA || {};

FBDATA.revoltKinds = {
  /* ----- Default revolt kind ----- */
  commons_tax:{
    name:'Commons revolt',
    desc:'The commons of a county refuse the tax burden and demand a remission. Pressed hard enough, they take up arms.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'tax_concession' }, mismatch:null,
      taxBurden:true, exempt:['confirmed_custom'] },
    eligibility:{},
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:null, faith:null, color:'#a94032', independentColor:'#a96f42' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:0 },
    responses:{
      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1, chance:0 }, { id:'suppress', cost:1, chance:0 } ],
      ai:{ negotiate:1, suppress:1, concede:0 }
    },
    events:{}
  },
  /* ----- end default revolt kind ----- */

  /* ----- West revolt kinds ----- */
  /* ----- end West revolt kinds ----- */

  /* ----- East revolt kinds ----- */
  /* ----- end East revolt kinds ----- */

  /* ----- South revolt kinds ----- */
  /* ----- end South revolt kinds ----- */
};
