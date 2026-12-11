/* Fallowborn: painters for the declared armour kinds (FBDATA.figureKinds,
   the armour kinds block), including armoured feet. Loaded after
   js/portrait.js. Each kind registers through
   FB.portraitShapes.figure.register('bodyKind', id, entry); a kind with no
   painter draws as its fallback, today's armour and boots. Every painter
   calls the kit's formShade, variation and finish hooks.
   docs/designs/characters.md (Figures and garments) is the reference. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var figure = FB.portraitShapes && FB.portraitShapes.figure;
  if (!figure) return;
  /* ===== Figures and garments: armour painters ===== */
  /* ===== end armour painters ===== */
})();
