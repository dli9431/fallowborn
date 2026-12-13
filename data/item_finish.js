/* Item finish: how quality, rarity and the wearer's wealth show on worn
   gear and wardrobe garments. Finish never changes an item's value,
   effects or eligibility. An empty table leaves every copy as painted
   before. docs/designs/items.md (Figures and garments) describes the
   contract. */
window.FBDATA = window.FBDATA || {};

FBDATA.itemFinish = {
  /* ----- Quality, rarity and wealth finish ----- */
  /* One record per id. applies 'wornItem' finishes a worn item by quality
     and rarity and, optionally, the wearer's rank tier (0 to 7); every
     record that holds applies, in id order. applies 'wardrobeGarment'
     finishes a wardrobe garment no item replaces, by the wearer's rank
     tier; trim and fur are band widths in head heights. A mark is one
     decoration: edging (a band along the collar, chest, front or hem),
     gemRow, mend (a patch), fray, dyeWash (a muted dye) or medallion. */
  finishWornPlain: { applies:'wornItem', quality:['plain'], rarityNot:['famed', 'legendary'], maxTier:1,
    marks:[
      { kind:'dyeWash', color:[112, 104, 92], alpha:.16 },
      { kind:'mend', size:.09, color:'shadeColor', alpha:.75 },
      { kind:'fray', length:.07, color:'shadeColor', alpha:.6, pieces:16 }
    ] },
  finishWellStitched: { applies:'wornItem', quality:['well'],
    marks:[
      { kind:'edging', where:'collar', style:'stitched', width:.016, color:'shadeColor', alpha:.7 },
      { kind:'edging', where:'hem', style:'stitched', width:.016, color:'shadeColor', alpha:.7 }
    ] },
  finishMasterworkEmbroidered: { applies:'wornItem', quality:['masterwork'],
    marks:[
      { kind:'edging', where:'collar', style:'embroidered', width:.05, color:'trimColor', alpha:.95 },
      { kind:'edging', where:'hem', style:'embroidered', width:.06, color:'trimColor', alpha:.95 },
      { kind:'edging', where:'front', style:'stitched', width:.02, color:'goldLightColor', alpha:.85 }
    ] },
  finishFamedRich: { applies:'wornItem', rarity:['famed'],
    marks:[
      { kind:'edging', where:'collar', style:'furred', width:.1, color:'furColor', alpha:.95 },
      { kind:'edging', where:'hem', style:'gilded', width:.035, color:'goldColor', alpha:.95 },
      { kind:'gemRow', where:'chest', pieces:5, size:.03, color:[170, 38, 52] }
    ] },
  finishLegendaryAccent: { applies:'wornItem', rarity:['legendary'],
    marks:[
      { kind:'edging', where:'front', style:'gilded', width:.035, color:'goldColor', alpha:.95 },
      { kind:'gemRow', where:'collar', pieces:7, size:.03, color:[60, 88, 168] },
      { kind:'medallion', size:.12, color:[122, 38, 88], ring:'goldColor' }
    ] },
  finishWealthLowborn: { applies:'wardrobeGarment', minTier:0, maxTier:0, trim:0, fur:0,
    marks:[
      { kind:'dyeWash', color:[112, 104, 92], alpha:.14 },
      { kind:'mend', size:.08, color:'shadeColor', alpha:.7 },
      { kind:'fray', length:.06, color:'shadeColor', alpha:.55, pieces:14 }
    ] },
  finishWealthFreeholder: { applies:'wardrobeGarment', minTier:1, maxTier:1, trim:.02, fur:0,
    marks:[ { kind:'edging', where:'collar', style:'stitched', width:.015, color:'shadeColor', alpha:.65 } ] },
  finishWealthGentry: { applies:'wardrobeGarment', minTier:2, maxTier:2, trim:.05, fur:0,
    marks:[ { kind:'edging', where:'collar', style:'embroidered', width:.035, color:'trimColor', alpha:.9 } ] },
  finishWealthNoble: { applies:'wardrobeGarment', minTier:3, maxTier:3, trim:.07, fur:.06,
    marks:[
      { kind:'edging', where:'collar', style:'embroidered', width:.04, color:'trimColor', alpha:.9 },
      { kind:'edging', where:'hem', style:'embroidered', width:.04, color:'trimColor', alpha:.9 }
    ] },
  finishWealthHigh: { applies:'wardrobeGarment', minTier:4, maxTier:5, trim:.09, fur:.09,
    marks:[
      { kind:'edging', where:'front', style:'gilded', width:.03, color:'goldColor', alpha:.95 },
      { kind:'edging', where:'hem', style:'gilded', width:.035, color:'goldColor', alpha:.95 },
      { kind:'gemRow', where:'collar', pieces:5, size:.025, color:[170, 38, 52] }
    ] },
  finishWealthRoyal: { applies:'wardrobeGarment', minTier:6, maxTier:7, trim:.11, fur:.12,
    marks:[
      { kind:'edging', where:'front', style:'gilded', width:.04, color:'goldColor', alpha:.95 },
      { kind:'edging', where:'hem', style:'gilded', width:.045, color:'goldColor', alpha:.95 },
      { kind:'gemRow', where:'collar', pieces:7, size:.03, color:[170, 38, 52] }
    ] }
  /* ----- end quality, rarity and wealth finish ----- */
};
