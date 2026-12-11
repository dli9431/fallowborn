/* Fallowborn: pose selection for the standing figure. Loaded after
   js/portrait_anatomy.js; figure-only, so the bust never needs it.
   FB.figurePose.select(period) returns the id of the pose record
   (FBDATA.figurePoses) a subject takes, or empty for the default pose;
   the descriptor's pose selection region calls it and a selected pose
   joins the visual key. Pure: no randomness, no state.
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  /* ===== Figures and garments: pose rules ===== */
  function selectPose(period) {
    return '';
  }
  /* ===== end pose rules ===== */
  FB.figurePose = {
    select:selectPose
  };
})();
