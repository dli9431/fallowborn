/* Item variation: per-kind tables of the patterns, embroidery bands, trim
   widths, collars, clasps and small cut details a worn copy may draw from
   its visual seed and motif. A kind with no table paints as before.
   A table is keyed by a declared figure kind or an item art kind. Each facet
   (patterns, bands, trims, collars, clasps, cuts) lists options { form,
   weight, cultures } where weight defaults to 1 and cultures multiplies the
   weight for copies made by that culture; trims also carry a width. The
   schema number is the one non-table key.
   docs/designs/items.md (Figures and garments) describes the contract. */
window.FBDATA = window.FBDATA || {};

FBDATA.itemVariation = {
  schema:1,
  /* ----- Per-copy variation tables ----- */
  /* Quilted and padded body wear: plain, banded and checked cloth, plain
     collars and ties, few clasps. */
  jack:{
    patterns:[
      { form:'plain', weight:3 }, { form:'stripe', weight:2 }, { form:'check', weight:2 },
      { form:'lozenge', weight:1, cultures:{ frankish:2, german:2 } },
      { form:'roundels', weight:1, cultures:{ arabic:2, persian:2 } },
      { form:'scatter', weight:1 }
    ],
    bands:[
      { form:'none', weight:3 }, { form:'collar' }, { form:'cuff' }, { form:'hem' }, { form:'chest' },
      { form:'upperSleeve', weight:1 }
    ],
    trims:[
      { form:'bare', width:0, weight:2 }, { form:'narrow', width:1, weight:3 },
      { form:'medium', width:2, weight:2 }, { form:'broad', width:3.5, weight:1 }
    ],
    collars:[
      { form:'round', weight:3 }, { form:'standing', weight:2 }, { form:'square', weight:1 },
      { form:'vee', weight:1 }, { form:'band', weight:1 }, { form:'keyhole', weight:1 }
    ],
    clasps:[
      { form:'none', weight:2 }, { form:'toggle', weight:2 }, { form:'ties', weight:2 },
      { form:'buckle', weight:1 }, { form:'pin', weight:1 }, { form:'frog', weight:1 }
    ],
    cuts:[
      { form:'none', weight:3 }, { form:'sideSlit', weight:2 }, { form:'frontSlit', weight:1 },
      { form:'gores', weight:1 }, { form:'patchPocket', weight:1 }, { form:'vent', weight:1 }
    ]
  },
  paddedJack:{
    patterns:[
      { form:'plain', weight:3 }, { form:'stripe', weight:2 }, { form:'check', weight:2 },
      { form:'lozenge', weight:2 }, { form:'scatter', weight:1 }
    ],
    bands:[ { form:'none', weight:3 }, { form:'collar' }, { form:'hem' }, { form:'chest' } ],
    trims:[
      { form:'bare', width:0, weight:2 }, { form:'narrow', width:1, weight:3 },
      { form:'medium', width:2, weight:2 }
    ],
    collars:[ { form:'round' }, { form:'standing' }, { form:'band' }, { form:'square' } ],
    clasps:[ { form:'toggle' }, { form:'ties' }, { form:'buckle' }, { form:'none' } ],
    cuts:[ { form:'none', weight:3 }, { form:'sideSlit' }, { form:'vent' }, { form:'gores' } ]
  },
  /* Long cloth garments: the richest embroidery and the widest trims. */
  robe:{
    patterns:[
      { form:'plain', weight:3 }, { form:'stripe', weight:2 },
      { form:'lozenge', weight:2, cultures:{ greek:3, roman:3, persian:3 } },
      { form:'roundels', weight:2, cultures:{ greek:3, arabic:2, persian:3 } },
      { form:'scatter', weight:1 }, { form:'check', weight:1 }
    ],
    bands:[
      { form:'none', weight:2 }, { form:'collar', weight:2 }, { form:'cuff', weight:2 },
      { form:'hem', weight:2 }, { form:'chest', weight:1, cultures:{ greek:2, roman:2 } },
      { form:'upperSleeve', weight:1, cultures:{ arabic:3, persian:3 } }
    ],
    trims:[
      { form:'bare', width:0, weight:1 }, { form:'narrow', width:1, weight:2 },
      { form:'medium', width:2.5, weight:3 }, { form:'broad', width:4, weight:2 }
    ],
    collars:[
      { form:'round', weight:2 }, { form:'vee', weight:2 }, { form:'keyhole', weight:2 },
      { form:'band', weight:1 }, { form:'square', weight:1 }, { form:'standing', weight:1 }
    ],
    clasps:[
      { form:'none', weight:2 }, { form:'brooch', weight:2 }, { form:'toggle', weight:1 },
      { form:'pin', weight:1 }, { form:'ties', weight:1 }
    ],
    cuts:[ { form:'none', weight:2 }, { form:'frontSlit' }, { form:'gores' }, { form:'sideSlit' } ]
  },
  longTunic:{
    patterns:[
      { form:'plain', weight:4 }, { form:'stripe', weight:2 }, { form:'check', weight:1 },
      { form:'lozenge', weight:1 }, { form:'scatter', weight:1 }, { form:'roundels', weight:1 }
    ],
    bands:[
      { form:'none', weight:2 }, { form:'collar', weight:2 }, { form:'cuff', weight:2 },
      { form:'hem', weight:2 }, { form:'chest' }, { form:'upperSleeve' }
    ],
    trims:[
      { form:'bare', width:0, weight:2 }, { form:'narrow', width:1, weight:3 },
      { form:'medium', width:2, weight:2 }
    ],
    collars:[
      { form:'round', weight:3 }, { form:'keyhole', weight:2 }, { form:'vee' }, { form:'square' },
      { form:'band' }, { form:'standing' }
    ],
    clasps:[ { form:'none', weight:3 }, { form:'brooch' }, { form:'pin' }, { form:'ties' }, { form:'toggle' } ],
    cuts:[ { form:'none', weight:3 }, { form:'sideSlit' }, { form:'frontSlit' }, { form:'vent' } ]
  },
  coat:{
    patterns:[
      { form:'plain', weight:3 }, { form:'stripe' }, { form:'check' },
      { form:'lozenge', cultures:{ persian:3, arabic:2 } },
      { form:'roundels', cultures:{ persian:3 } }, { form:'scatter' }
    ],
    bands:[ { form:'none', weight:2 }, { form:'collar' }, { form:'cuff' }, { form:'hem' }, { form:'chest' } ],
    trims:[
      { form:'narrow', width:1, weight:2 }, { form:'medium', width:2 }, { form:'broad', width:3.5 },
      { form:'bare', width:0 }
    ],
    collars:[ { form:'standing', weight:3 }, { form:'round' }, { form:'square' }, { form:'vee' }, { form:'band' } ],
    clasps:[ { form:'frog', weight:2 }, { form:'toggle', weight:2 }, { form:'buckle' }, { form:'pin' }, { form:'none' } ],
    cuts:[
      { form:'sideSlit', weight:2 }, { form:'none', weight:2 }, { form:'frontSlit' }, { form:'patchPocket' },
      { form:'vent' }, { form:'gores' }
    ]
  },
  dalmatic:{
    patterns:[ { form:'plain', weight:3 }, { form:'stripe', weight:2 }, { form:'roundels' }, { form:'lozenge' } ],
    bands:[
      { form:'none' }, { form:'collar', weight:2 }, { form:'cuff', weight:2 }, { form:'hem', weight:2 },
      { form:'chest', weight:2 }, { form:'upperSleeve', weight:2 }
    ],
    trims:[ { form:'narrow', width:1.5 }, { form:'medium', width:3, weight:2 }, { form:'broad', width:4.5 } ],
    collars:[ { form:'round', weight:2 }, { form:'keyhole' }, { form:'band' }, { form:'square' } ],
    clasps:[ { form:'none', weight:3 }, { form:'brooch' }, { form:'pin' } ],
    cuts:[ { form:'none', weight:2 }, { form:'sideSlit', weight:2 }, { form:'gores' } ]
  },
  gown:{
    patterns:[
      { form:'plain', weight:3 }, { form:'stripe' }, { form:'check' }, { form:'lozenge' },
      { form:'scatter', weight:2 }, { form:'roundels' }
    ],
    bands:[
      { form:'none', weight:2 }, { form:'collar', weight:2 }, { form:'cuff', weight:2 }, { form:'hem', weight:2 },
      { form:'chest', weight:2 }, { form:'upperSleeve' }
    ],
    trims:[
      { form:'bare', width:0 }, { form:'narrow', width:1, weight:2 }, { form:'medium', width:2.5, weight:2 },
      { form:'broad', width:4 }
    ],
    collars:[
      { form:'square', weight:2 }, { form:'round', weight:2 }, { form:'vee', weight:2 }, { form:'keyhole' },
      { form:'band' }
    ],
    clasps:[ { form:'none', weight:3 }, { form:'brooch' }, { form:'ties' }, { form:'pin' } ],
    cuts:[ { form:'none', weight:3 }, { form:'frontSlit' }, { form:'gores', weight:2 }, { form:'sideSlit' } ]
  }
  /* ----- end per-copy variation tables ----- */
};
