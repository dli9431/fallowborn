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

/* Seasonal focus yield bands by role: what a Daily Focus offered to a holder
   of the role may pay in a season, as its preview shows it. seasonal gives
   the [min, max] of each resource a preview names; training gives the
   [min, max] chance per season to train one skill. A player holding several
   roles may draw a yield inside the band of any of them, except that a role
   marked alone is the only band that applies while it is held. A yield no
   applicable band covers is out of band. The engine does not read this
   table; it is the authoring reference every playable start and staged role
   is checked against (tests/e2e/specs/action-lists-every-start.spec.js).
   Piety bands leave room for the prayer trait channel (+2), gold bands for
   skill, guild and specialization terms, and a landed ruler's gold for
   revenue that grows with the realm and the cost of patronage. */
FBDATA.actionRoleYieldBands = [
  /* Play and study train skills and pay nothing. */
  { role:'underage', alone:true,
    seasonal:{ gold:[0, 0], piety:[0, 0], prestige:[0, 0] }, training:[0, 0.3] },
  /* Fieldwork and service for the lord; no standing to win. */
  { role:'bound',
    seasonal:{ gold:[0, 4], piety:[0, 5], prestige:[0, 0] }, training:[0, 0.6] },
  /* A free household's own work; community and civic duty win a little name. */
  { role:'free_commoner',
    seasonal:{ gold:[0, 7], piety:[0, 5], prestige:[0, 2] }, training:[0, 0.6] },
  { role:'local_notable',
    seasonal:{ gold:[0, 9], piety:[0, 5], prestige:[0, 2] }, training:[0, 0.6] },
  /* The manor's rents and service in the lord's hall. */
  { role:'unlanded_gentry',
    seasonal:{ gold:[0, 12], piety:[0, 5], prestige:[0, 2] }, training:[0, 0.6] },
  /* Revenue from the realm, less patronage; the court's devotions and hunts. */
  { role:'landed_ruler',
    seasonal:{ gold:[-3, 40], piety:[0, 6], prestige:[0, 3] }, training:[0, 0.6] },
  /* A see's or an abbey's revenue and the church's devotions. */
  { role:'church_office',
    seasonal:{ gold:[-3, 25], piety:[0, 8], prestige:[0, 3] }, training:[0, 0.6] },
  { role:'secular_clergy',
    seasonal:{ gold:[0, 7], piety:[0, 8], prestige:[0, 2] }, training:[0, 0.6] },
  { role:'cloistered',
    seasonal:{ gold:[0, 7], piety:[0, 8], prestige:[0, 2] }, training:[0, 0.6] },
  /* Command pays in readiness, support and loyalty, not coin. */
  { role:'following_leader',
    seasonal:{ gold:[0, 4], piety:[0, 5], prestige:[0, 3] }, training:[0, 0.6] },
  { role:'court_figure',
    seasonal:{ gold:[0, 12], piety:[0, 5], prestige:[0, 2] }, training:[0, 0.6] },
  { role:'landless_rank_holder',
    seasonal:{ gold:[0, 12], piety:[0, 5], prestige:[0, 2] }, training:[0, 0.6] }
];
