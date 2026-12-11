/* Fallowborn: the variation and finish kit hooks. Loaded after
   js/portrait.js. Per-copy variation (FBDATA.itemVariation) and finish by
   quality, rarity and wealth (FBDATA.itemFinish) install through
   FB.portraitShapes.figure.setHook('variation' or 'finish', fn); a hook
   returns a decoration, null or { paint(ctx, part) }, and the default adds
   nothing. docs/designs/items.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: per-copy variation ===== */
  /* ===== end per-copy variation ===== */

  /* ===== Figures and garments: quality, rarity and wealth finish ===== */
  /* ===== end quality, rarity and wealth finish ===== */
})();
