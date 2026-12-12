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
  /* ----- end descent paths by tradition and government ----- */
};
