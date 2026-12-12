/* Descent paths: how a house falls at each step of the way down (title
   lapse, submission, attainder, distraint, devastation and loss of all
   land), keyed by permanent path id, with one default row per step.
   docs/designs/descent.md (Revolts and descent as data) gives the record
   shape; FB.descentPathFor (js/wars.js) reads the table and
   FB.descent.catalogFaults checks it. A field a row leaves out keeps the
   step's built-in rule, so the default rows name only the events the engine
   queues and the numbers that were literals in the engine. */
window.FBDATA = window.FBDATA || {};

FBDATA.descentPaths = {
  /* ----- Default descent paths ----- */
  // The hollow crown: the warning event, then the style falls one rung.
  default_lapse:{ step:'lapse',
    ladder:{ rankDown:1 },
    events:{ warning:'hc_hollow_crown' } },
  // The loser's homage: offered at siege clock 2 or one defeat from breaking.
  default_submission:{ step:'submission',
    trigger:{ siegeClock:2, defeatsFromBreak:1 },
    events:{ offer:'war_submission_offer' } },
  // Felony and attainder: the yield falls through the loss of all land.
  default_attainder:{ step:'attainder',
    consequences:{ flags:{ clear:['felony_mark', 'felony_doom'] } } },
  // Distraint: holdings, family herds, then land plots, cheapest first; the
  // last claim follows the station.
  default_distraint:{ step:'distraint',
    events:{ lastClaim:[
      { station:'isGentry', event:'manor_forfeit' },
      { station:'isFreeholder', event:'bondage_sentence' },
      { event:'debt_labor_sentence' }
    ] },
    consequences:{ seizureOrder:['holdings', 'herds', 'plots'] } },
  // Devastation: the raid and protection scenes are lifecycle subscriptions.
  default_devastation:{ step:'devastation' },
  // Loss of all land: landless gentry, prestige times 0.4 (0.6 after
  // flight), and the downfall slide cleared.
  default_land_loss:{ step:'land_loss',
    ladder:{ station:2 },
    consequences:{ prestigeMultiplier:0.4, fleePrestigeMultiplier:0.6,
      flags:{ clear:['df_unrest', 'df_league', 'df_claim', 'df_claim2', 'df_marked', 'df_doom'] } } },
  /* ----- end default descent paths ----- */

  /* ----- Descent paths by tradition and government ----- */
  /* A step with no row here keeps its default above on purpose: devastation
     everywhere, and every step of the traditions and governments no row
     names (Latin law among them, so the feudal fall is unchanged). Matches
     name only ids every start has. A court's governing identity gives its
     tradition to rulers only, so a commoner's row matches a faith's law or a
     government form. */
  // Islamic courts: confiscation on attainder, and the revenue farm taken
  // back in place of bailiffs and debt bondage.
  rd11_muslim_attainder:{ step:'attainder',
    match:{ legalTraditions:['muslim'] },
    events:{ fall:'rd11_confiscation' },
    alternative:{ kind:'tax_farm_forfeiture', assets:['holdings', 'herds', 'plots'], coinShare:0.5 } },
  rd11_muslim_distraint:{ step:'distraint',
    match:{ legalTraditions:['muslim'] },
    events:{ fall:'rd11_tax_farm_revoked' },
    alternative:{ kind:'tax_farm_forfeiture', assets:['holdings', 'herds'], coinShare:0.25 } },
  // Byzantine law: a deposed house is offered the cloister; a house without
  // land goes into exile. Attainder reaches that exile through land loss.
  rd11_byzantine_lapse:{ step:'lapse',
    match:{ legalTraditions:['byzantine'] },
    events:{ fall:'rd11_cloister_deposition' } },
  rd11_byzantine_land_loss:{ step:'land_loss',
    match:{ legalTraditions:['byzantine'] },
    events:{ fall:'rd11_byzantine_exile' },
    alternative:{ kind:'court_exile' } },
  // Late Roman law: proscription, and bondage as coloni for debt.
  rd11_late_roman_attainder:{ step:'attainder',
    match:{ legalTraditions:['late_roman'] },
    events:{ fall:'rd11_proscription' },
    consequences:{ prestigeMultiplier:0.5 },
    alternative:{ kind:'court_exile' } },
  rd11_late_roman_distraint:{ step:'distraint',
    match:{ legalTraditions:['late_roman'] },
    events:{ lastClaim:[
      { station:'isGentry', event:'rd11_colonate_sentence' },
      { station:'isFreeholder', event:'rd11_colonate_sentence' },
      { event:'debt_labor_sentence' }
    ] },
    alternative:{ kind:'colonate_bondage' } },
  // The same bondage for households under late Roman civic government.
  rd11_roman_civic_distraint:{ step:'distraint',
    match:{ governments:['roman_civic'] },
    events:{ lastClaim:[
      { station:'isGentry', event:'rd11_colonate_sentence' },
      { station:'isFreeholder', event:'rd11_colonate_sentence' },
      { event:'debt_labor_sentence' }
    ] },
    alternative:{ kind:'colonate_bondage' } },
  // Clientage under a stronger following: mobile governments, and steppe
  // houses under customary law. Muslim steppe houses pay tribute instead.
  rd11_mobile_submission:{ step:'submission',
    match:{ governments:['mobile_confederation', 'hosted_following', 'expedition_command'] },
    events:{ offer:'rd11_clientage_offer' },
    alternative:{ kind:'clientage', prestigeCost:15 } },
  rd11_steppe_clientage:{ step:'submission',
    match:{ legalTraditions:['customary'], cultures:['turkic', 'magyar', 'khazar'] },
    events:{ offer:'rd11_clientage_offer' },
    alternative:{ kind:'clientage', prestigeCost:15 } },
  rd11_steppe_tribute:{ step:'submission',
    match:{ legalTraditions:['muslim'], cultures:['turkic', 'magyar', 'khazar'] },
    events:{ offer:'rd11_steppe_tribute_offer' },
    alternative:{ kind:'tribute', perRank:20, prestigeCost:5 } },
  // Norse and Slavic customary law: wergild instead of homage, and outlawry.
  rd11_custom_submission:{ step:'submission',
    match:{ legalTraditions:['customary'], cultures:['norse', 'slavic', 'rus'] },
    events:{ offer:'rd11_wergild_offer' },
    alternative:{ kind:'tribute', perRank:15, prestigeCost:8 } },
  rd11_custom_attainder:{ step:'attainder',
    match:{ legalTraditions:['customary'], cultures:['norse', 'slavic', 'rus'] },
    events:{ fall:'rd11_outlawry' },
    alternative:{ kind:'court_exile' } }
  /* ----- end descent paths by tradition and government ----- */
};
