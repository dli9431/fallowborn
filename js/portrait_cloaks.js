/* Fallowborn: painters for the declared cloak and glove kinds
   (FBDATA.figureKinds, the cloak and glove kinds block). Loaded after
   js/portrait.js. A cloak registers through
   FB.portraitShapes.figure.register('cloak', id, entry) with its back,
   front and shoulders painters; gloves register in the gloves table with a
   hands painter. A kind with no painter draws nothing. Every painter calls
   the kit's formShade, variation and finish hooks.
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: cloak and glove painters ===== */
  /* ===== end cloak and glove painters ===== */
})();
