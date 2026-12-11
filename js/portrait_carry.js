/* Fallowborn: carried hand items on the standing figure. Loaded after
   js/portrait_figure.js; figure-only, so the bust never needs it. A hand
   item art kind registers through
   FB.portraitShapes.figure.register('carry', kind, entry) with a paint
   function and a label; the figure's carried stage paints it at the
   hand's pose anchor (FBDATA.itemCarry). A kind with no painter stays in
   the figure card's inset panels. docs/designs/items.md (Figures and
   garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: carried item painters ===== */
  /* ===== end carried item painters ===== */
})();
