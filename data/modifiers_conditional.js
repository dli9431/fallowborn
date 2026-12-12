/* Conditional modifiers: records that attach and detach from data
   conditions. They use the FBDATA.modifiers record shape plus the attach
   fields in docs/designs/modifiers.md (Local life as data), and join
   FBDATA.modifiers at load. Nothing evaluates attach conditions yet, so a
   row here would act only as an ordinary modifier. An id that already
   exists in FBDATA.modifiers is an error, never a replacement. Keep each
   definition a literal object so the translation extractor can read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.modifiers_conditional = {
  /* ----- conditional modifier contract rows ----- */
  /* ----- end conditional modifier contract rows ----- */

  /* ----- conditional modifier content ----- */
  /* ----- end conditional modifier content ----- */
};

(function () {
  'use strict';
  // A missing base table is reported by js/data_check.js; never create it here.
  if (!FBDATA.modifiers) return;
  Object.keys(FBDATA.modifiers_conditional).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.modifiers, id))
      throw new Error('Duplicate conditional modifier: ' + id);
    FBDATA.modifiers[id] = FBDATA.modifiers_conditional[id];
  });
})();
