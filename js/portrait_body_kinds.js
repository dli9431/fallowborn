/* Fallowborn: painters for the declared cloth body kinds
   (FBDATA.figureKinds, the cloth body kinds block). Loaded after
   js/portrait.js. Each kind registers through
   FB.portraitShapes.figure.register('bodyKind', id, entry) with its figure,
   sleeves and shoulders painters; a kind with no painter draws as its
   fallback garment. Every painter calls the kit's formShade, variation and
   finish hooks. docs/designs/characters.md (Figures and garments) is the
   reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: cloth body kind painters ===== */
  /* ===== end cloth body kind painters ===== */
})();
