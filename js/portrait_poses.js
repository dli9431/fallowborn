/* Fallowborn: pose selection for the standing figure. Loaded after
   js/portrait_anatomy.js; figure-only, so the bust never needs it.
   FB.figurePose.select(period) returns the id of the pose record
   (FBDATA.figurePoses) a subject takes, or empty for the default pose;
   the descriptor's pose selection region calls it and a selected pose
   joins the visual key. Pure: no randomness, no state. The choice reads
   only what the descriptor holds: the spec (station, age, sex and
   profession), the character's rank and the equipped hand items.
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  /* ===== Figures and garments: pose rules ===== */
  /* The pose a figure takes when no rule row matches. */
  var FALLBACK_POSE = 'relaxed';
  /* Life stages by age in years: child under 13, youth under 16, adult under
     55, elder after. Words sit in space-separated lists, so no id is quoted. */
  var STAGES = 'child youth adult elder'.split(' ');
  var HAND_SLOTS = 'rightHand leftHand'.split(' ');
  function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function isObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
  function table() { return isObject(FBDATA.figurePoses) ? FBDATA.figurePoses : {}; }
  /* A table entry with arms is a pose record; one that names a pose with
     select is a rule row. */
  function isPose(record) { return isObject(record) && isObject(record.arms); }
  function isRow(record) { return isObject(record) && typeof record.select === 'string'; }
  function stageOf(age) {
    return age < 13 ? STAGES[0] : age < 16 ? STAGES[1] : age < 55 ? STAGES[2] : STAGES[3];
  }
  function inRange(range, value) {
    if (!isObject(range)) return true;
    if (range.min !== undefined && value < range.min) return false;
    if (range.max !== undefined && value > range.max) return false;
    return true;
  }
  function listed(list, value) { return Array.isArray(list) && list.indexOf(value) >= 0; }
  function hasRole(profession, roles) {
    return typeof FB.professionHasRole === 'function' && FB.professionHasRole(profession, roles);
  }
  function weightOf(row) { return row.weight > 0 ? row.weight : 1; }
  /* The facts a rule row reads, taken from the descriptor's period. */
  function facts(period) {
    var spec = period.spec || {}, c = period.c || {}, state = period.state || null;
    var subject = state && state.player && c.id === state.player.charId ? state.player : c;
    var kinds = [], loadout = period.loadout || {};
    HAND_SLOTS.forEach(function (slot) {
      var item = loadout[slot];
      if (item && item.art && typeof item.art.kind === 'string') kinds.push(item.art.kind);
    });
    return { tier:isFinite(spec.tier) ? spec.tier : 0, rank:Number(subject.rank) || 0,
      profession:typeof spec.profession === 'string' ? spec.profession : 'none',
      stage:stageOf(isFinite(spec.age) ? spec.age : 30), sex:spec.female ? 'f' : 'm',
      identity:spec.identity >>> 0, hands:kinds };
  }
  function rowMatches(row, f) {
    if (!inRange(row.tier, f.tier) || !inRange(row.rank, f.rank)) return false;
    if (row.stages !== undefined && !listed(row.stages, f.stage)) return false;
    if (row.sex !== undefined && !listed(row.sex, f.sex)) return false;
    if (row.roles !== undefined && !hasRole(f.profession, row.roles)) return false;
    if (row.notRoles !== undefined && hasRole(f.profession, row.notRoles)) return false;
    if (row.hand !== undefined && !f.hands.some(function (kind) { return listed(row.hand, kind); })) return false;
    return true;
  }
  /* A deterministic unit value from the identity: no generator state. */
  function unit(identity) {
    var h = Math.imul(identity ^ 0x9e3779b9, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  /* Every row whose conditions hold, in id order. */
  function matching(f) {
    var poses = table();
    return Object.keys(poses).sort().filter(function (id) {
      var row = poses[id];
      return isRow(row) && own(poses, row.select) && isPose(poses[row.select]) && rowMatches(row, f);
    }).map(function (id) { return poses[id]; });
  }
  function selectPose(period) {
    var f = facts(period), rows = matching(f), poses = table(), total = 0, i, pick;
    for (i = 0; i < rows.length; i++) total += weightOf(rows[i]);
    if (rows.length) {
      pick = unit(f.identity) * total;
      for (i = 0; i < rows.length; i++) {
        pick -= weightOf(rows[i]);
        if (pick < 0) return rows[i].select;
      }
      return rows[rows.length - 1].select;
    }
    return own(poses, FALLBACK_POSE) && isPose(poses[FALLBACK_POSE]) ? FALLBACK_POSE : '';
  }
  /* The work tool a pose gives the subject: its tools table names an item
     art kind per profession role, taken in role id order. */
  function toolOf(period, id) {
    var poses = table(), record = own(poses, id) ? poses[id] : null, profession, roles, i;
    if (!isPose(record) || !isObject(record.tools)) return '';
    profession = facts(period).profession;
    roles = Object.keys(record.tools).sort();
    for (i = 0; i < roles.length; i++) {
      if (typeof record.tools[roles[i]] === 'string' && hasRole(profession, roles[i])) return record.tools[roles[i]];
    }
    return '';
  }
  /* ===== end pose rules ===== */
  FB.figurePose = {
    select:selectPose,
    tool:toolOf,
    stages:STAGES.slice(),
    stageOf:stageOf,
    fallback:FALLBACK_POSE
  };
})();
