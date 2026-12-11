/* Figure kinds: the garments, armour, cloaks, gloves and footwear a
   wardrobe rule or an item's art may name for the standing figure and the
   bust. Each record declares:

     layer      where the kind is worn: under, body, over, cloak, gloves or
                feet (docs/designs/characters.md, Figures and garments);
     slot       the equipment slot an item of this kind is worn in;
     name       the display name, routed through FB.dataText;
     silhouette length, sleeves, opening and closure, the cut a painter
                draws;
     fallback   what the painter draws until a painter for the kind is
                registered: a built-in garment shape for under, body and over
                kinds, a built-in footwear drawing (shoes, mail_boots,
                plate_boots) for feet kinds, and none for cloaks and gloves,
                which draw nothing until their painter registers.

   A kind may share its id with a built-in garment shape only when it falls
   back to that shape. Mods add or replace kinds through the figureKinds
   root (docs/MODDING.md, Figures and garments). */
window.FBDATA = window.FBDATA || {};

FBDATA.figureKinds = {
  /* ----- Cloth body kinds ----- */
  /* js/portrait_body_kinds.js paints these from their silhouettes: the
     length sets the hem (a hem above the figure's outline shows the layer
     beneath), the sleeves and opening set the cut and the closure how it
     fastens. No two cloth kinds share a silhouette. */
  undertunic:{ layer:'under', slot:'body', name:'Undertunic', fallback:'tunic',
    silhouette:{ length:'calf', sleeves:'long', opening:'slit', closure:'none' } },
  longTunic:{ layer:'body', slot:'body', name:'Long tunic', fallback:'robe',
    silhouette:{ length:'ankle', sleeves:'long', opening:'slit', closure:'belt' } },
  robe:{ layer:'body', slot:'body', name:'Robe', fallback:'robe',
    silhouette:{ length:'floor', sleeves:'wide', opening:'none', closure:'none' } },
  robeOfHonour:{ layer:'body', slot:'body', name:'Robe of honour', fallback:'court',
    silhouette:{ length:'floor', sleeves:'long', opening:'front', closure:'tie' } },
  coat:{ layer:'body', slot:'body', name:'Coat', fallback:'cote',
    silhouette:{ length:'knee', sleeves:'long', opening:'front', closure:'belt' } },
  ridingCoat:{ layer:'body', slot:'body', name:'Riding coat', fallback:'cote',
    silhouette:{ length:'knee', sleeves:'long', opening:'crossover', closure:'belt' } },
  wrapCoat:{ layer:'body', slot:'body', name:'Wrap coat', fallback:'robe',
    silhouette:{ length:'calf', sleeves:'long', opening:'side', closure:'tie' } },
  surcoat:{ layer:'over', slot:'body', name:'Surcoat', fallback:'tunic',
    silhouette:{ length:'calf', sleeves:'none', opening:'none', closure:'belt' } },
  burnous:{ layer:'over', slot:'body', name:'Burnous', fallback:'robe',
    silhouette:{ length:'floor', sleeves:'none', opening:'front', closure:'none' } },
  dalmatic:{ layer:'body', slot:'body', name:'Dalmatic', fallback:'lateTunic',
    silhouette:{ length:'knee', sleeves:'wide', opening:'slit', closure:'none' } },
  paddedJack:{ layer:'body', slot:'body', name:'Padded jack', fallback:'gambeson',
    silhouette:{ length:'knee', sleeves:'long', opening:'front', closure:'laced' } },
  gown:{ layer:'body', slot:'body', name:'Gown', fallback:'robe',
    silhouette:{ length:'floor', sleeves:'long', opening:'slit', closure:'laced' } },
  /* ----- end cloth body kinds ----- */

  /* ----- Armour kinds ----- */
  mail:{ layer:'over', slot:'body', name:'Mail hauberk', fallback:'mail',
    silhouette:{ length:'knee', sleeves:'long', opening:'none', closure:'none' } },
  scale:{ layer:'over', slot:'body', name:'Scale armour', fallback:'lamellar',
    silhouette:{ length:'knee', sleeves:'short', opening:'none', closure:'laced' } },
  lamellar:{ layer:'over', slot:'body', name:'Lamellar armour', fallback:'lamellar',
    silhouette:{ length:'knee', sleeves:'short', opening:'side', closure:'laced' } },
  brigandine:{ layer:'over', slot:'body', name:'Brigandine', fallback:'plate',
    silhouette:{ length:'hip', sleeves:'short', opening:'front', closure:'buckles' } },
  plate:{ layer:'over', slot:'body', name:'Plate armour', fallback:'plate',
    silhouette:{ length:'knee', sleeves:'long', opening:'side', closure:'buckles' } },
  mailChausses:{ layer:'feet', slot:'feet', name:'Mail chausses', fallback:'mail_boots',
    silhouette:{ length:'thigh', sleeves:'none', opening:'none', closure:'laced' } },
  sabatons:{ layer:'feet', slot:'feet', name:'Sabatons', fallback:'plate_boots',
    silhouette:{ length:'ankle', sleeves:'none', opening:'none', closure:'buckles' } },
  /* ----- end armour kinds ----- */

  /* ----- Cloak and glove kinds ----- */
  pinnedCloak:{ layer:'cloak', slot:'cloak', name:'Pinned cloak', fallback:'none',
    silhouette:{ length:'knee', sleeves:'none', opening:'side', closure:'pin' } },
  tablionCloak:{ layer:'cloak', slot:'cloak', name:'Cloak with tablion', fallback:'none',
    silhouette:{ length:'calf', sleeves:'none', opening:'side', closure:'pin' } },
  semicircularCloak:{ layer:'cloak', slot:'cloak', name:'Semicircular cloak', fallback:'none',
    silhouette:{ length:'calf', sleeves:'none', opening:'front', closure:'pin' } },
  furMantle:{ layer:'cloak', slot:'cloak', name:'Fur-lined mantle', fallback:'none',
    silhouette:{ length:'floor', sleeves:'none', opening:'front', closure:'clasp' } },
  hoodedCloak:{ layer:'cloak', slot:'cloak', name:'Hooded cloak', fallback:'none',
    silhouette:{ length:'calf', sleeves:'none', opening:'front', closure:'clasp' } },
  cape:{ layer:'cloak', slot:'cloak', name:'Cape', fallback:'none',
    silhouette:{ length:'hip', sleeves:'none', opening:'front', closure:'clasp' } },
  gloves:{ layer:'gloves', slot:'gloves', name:'Gloves', fallback:'none',
    silhouette:{ length:'wrist', sleeves:'none', opening:'none', closure:'none' } },
  hawkingGlove:{ layer:'gloves', slot:'gloves', name:'Hawking glove', fallback:'none',
    silhouette:{ length:'forearm', sleeves:'none', opening:'none', closure:'none' } },
  mittens:{ layer:'gloves', slot:'gloves', name:'Mittens', fallback:'none',
    silhouette:{ length:'wrist', sleeves:'none', opening:'none', closure:'none' } },
  mailMittens:{ layer:'gloves', slot:'gloves', name:'Mail mittens', fallback:'none',
    silhouette:{ length:'wrist', sleeves:'none', opening:'none', closure:'laced' } },
  gauntlets:{ layer:'gloves', slot:'gloves', name:'Gauntlets', fallback:'none',
    silhouette:{ length:'forearm', sleeves:'none', opening:'none', closure:'buckles' } },
  /* ----- end cloak and glove kinds ----- */
};
