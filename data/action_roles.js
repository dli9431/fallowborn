/* Fallowborn — action roles.
   The player's place in society as data: the player holds every role whose
   conditions pass (js/action_conditions.js, FB.actionRoles). Roles overlap,
   carry no display text and change nothing. A role's conditions use the
   action condition vocabulary and may read only roles listed before it. */
window.FBDATA = window.FBDATA || {};

FBDATA.actionRoles = [
  /* Not yet of age. */
  { id:'underage', conditions:{ ageMax:15 } },
  /* Bound to a lord's land. */
  { id:'bound', conditions:{ station:'isSerf' } },
  /* Free and without a rank of gentle birth. */
  { id:'free_commoner', conditions:{ station:'isFreeholder' } },
  /* A free commoner qualified in a craft, trade, learning or civic office. */
  { id:'local_notable', conditions:{ rolesAny:['free_commoner'],
    qualifiedRoles:['craft', 'trading', 'learned', 'civic'] } },
  /* Gentle rank without land. */
  { id:'unlanded_gentry', conditions:{ station:'isGentry' } },
  /* Holds land and rules it, beyond a church office alone. */
  { id:'landed_ruler', conditions:{ station:'isLanded', churchOfficeOnly:false } },
  /* Holds a see, heads an abbey or holds a papal office. */
  { id:'church_office', conditions:{ anyOf:[{ holdsBishopric:true }, { abbeyHead:true },
    { papalOffice:true }] } },
  /* Serves as clergy in the world. */
  { id:'secular_clergy', conditions:{ careerRoles:['clergy'] } },
  /* Lives under a monastic rule or heads an abbey. */
  { id:'cloistered', conditions:{ anyOf:[{ careerRoles:['cloister'] }, { abbeyHead:true }] } },
  /* Heads a following, as its own leader or under a superior's commission. */
  { id:'following_leader', conditions:{ headsFollowing:'any' } },
  /* Opened the campaign in a historical court's household and holds no land. */
  { id:'court_figure', conditions:{ courtFigure:true, notStation:'isLanded' } },
  /* Holds a rank without land above the rank the player holds. */
  { id:'landless_rank_holder', conditions:{ landlessRankMin:1 } }
];
