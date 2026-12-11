/* Period looks, South: culture profiles for the middle_eastern and african
   traditions. Entries are keyed by culture id and join FBDATA.lookCultures
   (data/looks.js) here; a culture another file already declares is an
   error. Keep each entry a literal so the translation extractor can read
   it.

   Every culture of the two traditions, with the Moorish and Chorasmian
   children, has profiles whose year ranges join without a gap, so each
   bookmark from 451 to 1241 meets a profile of the subject's own culture.
   Each profile sets men's and women's hair, beard kinds and beard cuts, so
   no field falls through to a neighbouring period. The first profile of
   each culture is the pre-Islamic or late antique look. The Islamic faith
   layer is not repeated here: the muslim faith attire keeps every Muslim
   man at a full beard or longer with a full, square, spade or forked cut
   from conversion onward, over whatever these tables draw, while
   Christian, Jewish, Zoroastrian and traditional subjects of the same
   cultures keep the culture's own cuts. Chops and goatees stay out of the
   generated tables (they remain barber choices).

   Basis: attested profiles rest on period images or descriptions (named in
   the comment above each culture); approximated profiles name the culture
   and year they follow. These are game-scale tendencies, not claims about
   any person's appearance. */
window.FBDATA = window.FBDATA || {};

FBDATA.looks_south = {
  /* Arabs. Pre-Islamic poetry and early reports describe men's long hair
     worn loose or in plaited locks and full beards; the Umayyad standing
     caliph coins and reports of the first caliphs show long full beards and
     shoulder-length hair; the Samarra paintings show full beards and women's
     cheek curls; the al-Wasiti Maqamat paintings of the 1230s show full
     beards and cropped hair under the turban. */
  arabic:{ profiles:[
    { basis:'attested', yearMax:633,
      hairStyles:{ m:{ longLoose:3, curledLocks:3, manyBraids:2, curly:2 },
        f:{ braids:4, longLoose:3, manyBraids:2, curly:1 } },
      beardKinds:{ m:{ none:6, stubble:6, short:20, full:38, long:30 } },
      beardCuts:{ m:{ full:5, curledBeard:2, spade:2, pointedBeard:1, square:1 } } },
    { basis:'attested', yearMin:634, yearMax:749,
      hairStyles:{ m:{ longLoose:3, curledLocks:2, curly:2, partedLoose:2, crop:2 },
        f:{ braids:3, longLoose:3, lowBun:2, bun:1 } },
      beardKinds:{ m:{ stubble:2, short:12, full:40, long:46 } },
      beardCuts:{ m:{ full:4, flowingBeard:3, spade:2, pointedBeard:1, square:1 } } },
    { basis:'attested', yearMin:750, yearMax:1037,
      hairStyles:{ m:{ crop:3, curly:3, partedLoose:2, longLoose:2, curledLocks:1 },
        f:{ braids:3, curledLocks:2, earCoils:2, longLoose:2, lowBun:1 } },
      beardKinds:{ m:{ stubble:2, short:14, full:46, long:38 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, flowingBeard:2, curledBeard:1, pointedBeard:1 } } },
    { basis:'attested', yearMin:1038,
      hairStyles:{ m:{ crop:4, curly:2, longLoose:2, partedLoose:1, sidePart:1 },
        f:{ braids:3, longLoose:2, lowBun:2, singlePlait:1 } },
      beardKinds:{ m:{ short:16, full:46, long:38 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, pointedBeard:2, forked:1 } } }
  ] },

  /* Persians. Sasanian rock reliefs, coins and silver plates show men's
     hair in a mass of curls and curled or pointed beards, women's long
     braids and curls. Under the caliphate the dihqan class kept much of
     that look with fuller beards. Seljuk-period painted wares show long
     hair and braids for both sexes and shorter beards. */
  persian:{ profiles:[
    { basis:'attested', yearMax:650,
      hairStyles:{ m:{ curledLocks:5, curly:3, longLoose:2 },
        f:{ braids:3, curledLocks:2, manyBraids:2, longLoose:2 } },
      beardKinds:{ m:{ stubble:3, short:15, full:42, long:40 } },
      beardCuts:{ m:{ curledBeard:5, pointedBeard:3, full:2, spade:1 } } },
    { basis:{ from:'persian', year:640,
        reason:'Sasanian grooming carried on by the Iranian landed class under the caliphate, with fuller beards.' },
      yearMin:651, yearMax:999,
      hairStyles:{ m:{ curly:3, longLoose:3, curledLocks:2, crop:2, partedLoose:1 },
        f:{ braids:3, longLoose:3, curledLocks:2, lowBun:1 } },
      beardKinds:{ m:{ stubble:2, short:14, full:46, long:38 } },
      beardCuts:{ m:{ full:4, curledBeard:2, pointedBeard:2, spade:2, square:1 } } },
    { basis:'attested', yearMin:1000,
      hairStyles:{ m:{ longLoose:3, singlePlait:2, curly:2, crop:2, steppeBraids:1 },
        f:{ manyBraids:3, braids:3, longLoose:2, singlePlait:2 } },
      beardKinds:{ m:{ none:10, stubble:8, short:30, full:32, long:20 } },
      beardCuts:{ m:{ full:3, pointedBeard:2, spade:2, square:1, stache:1 } } }
  ] },

  /* Chorasmians (Khwarazm). Local images are few; the profiles follow
     Persia and the painted halls of the neighbouring Sogdian oases, then
     the Persian look with a Turkic share under the later dynasties. */
  chorasmian:{ profiles:[
    { basis:{ from:'persian', year:600,
        reason:'Follows Sasanian Persia and the Sogdian murals of the neighbouring oases: long hair, moustaches and short beards.' },
      yearMax:711,
      hairStyles:{ m:{ longLoose:4, curledLocks:2, longTiedBack:2, curly:2 },
        f:{ braids:3, longLoose:3, manyBraids:2 } },
      beardKinds:{ m:{ none:8, stubble:8, short:34, full:30, long:20 } },
      beardCuts:{ m:{ full:3, pointedBeard:2, spade:2, stache:2, moustacheLong:1 } } },
    { basis:{ from:'persian', year:1000,
        reason:'Follows the Persian look of the Samanid and Seljuk east, with braided hair from the Turkic soldiery.' },
      yearMin:712,
      hairStyles:{ m:{ longLoose:3, crop:2, curly:2, singlePlait:1, steppeBraids:1 },
        f:{ manyBraids:3, braids:3, longLoose:2, singlePlait:1 } },
      beardKinds:{ m:{ stubble:6, short:28, full:40, long:26 } },
      beardCuts:{ m:{ full:4, pointedBeard:2, spade:2, square:1 } } }
  ] },

  /* Syriac Christians. Late antique Syrian mosaics and the Rabbula Gospels
     (586) show short hair and beards on most men and women's hair dressed
     up under the veil. Under Muslim rule the community keeps that look. */
  syriac:{ profiles:[
    { basis:'attested', yearMax:633,
      hairStyles:{ m:{ crop:3, curly:3, shortFringe:2, sidePart:1 },
        f:{ lowBun:3, bun:2, braids:2, longLoose:1 } },
      beardKinds:{ m:{ none:8, stubble:8, short:28, full:36, long:20 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, pointedBeard:1 } } },
    { basis:{ from:'syriac', year:586,
        reason:'Late antique Syrian Christian grooming kept under Muslim rule, with the fuller beards of church custom.' },
      yearMin:634,
      hairStyles:{ m:{ crop:4, curly:3, shortFringe:1, sidePart:1, partedLoose:1 },
        f:{ lowBun:3, braids:3, bun:2, longLoose:1 } },
      beardKinds:{ m:{ stubble:4, short:24, full:44, long:28 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, forked:1, pointedBeard:1 } } }
  ] },

  /* Berbers. Before Islam they follow the Moorish kingdoms of late antique
     Africa (Numidian and Mauretanian royal portraits: curled hair, pointed
     beards; braided hair for women). After conversion they follow the
     Islamic Arab look with their own short or curled hair. */
  berber:{ profiles:[
    { basis:{ from:'moorish', year:550,
        reason:'Follows the late antique Moorish kingdoms: curled hair and pointed beards in North African royal portraits.' },
      yearMax:699,
      hairStyles:{ m:{ curly:4, curledLocks:3, crop:2, manyBraids:1 },
        f:{ manyBraids:3, braids:3, curly:2, longLoose:1 } },
      beardKinds:{ m:{ none:6, stubble:8, short:26, full:36, long:24 } },
      beardCuts:{ m:{ full:4, pointedBeard:3, spade:2, curledBeard:1 } } },
    { basis:{ from:'arabic', year:800,
        reason:'Muslim Berber dynasties took the full Muslim beard; men kept short or curled hair under the turban or veil.' },
      yearMin:700,
      hairStyles:{ m:{ crop:4, curly:4, curledLocks:1, shavedHead:1 },
        f:{ manyBraids:3, braids:3, curly:2, longLoose:1 } },
      beardKinds:{ m:{ stubble:4, short:24, full:44, long:28 } },
      beardCuts:{ m:{ full:5, spade:2, pointedBeard:2, square:1 } } }
  ] },

  /* Moors. The late antique profile keeps the attested cropped hair for
     about half of men (the tendency moved from data/cultures.js), with the
     Berber tables for the rest. Afterwards they follow the Muslim Berbers. */
  moorish:{ profiles:[
    { basis:'attested', yearMax:649,
      hairTendency:{ m:{ style:'crop', above:120 } },
      hairStyles:{ m:{ curly:4, curledLocks:3, crop:2, manyBraids:1 },
        f:{ manyBraids:3, braids:3, curly:2 } },
      beardKinds:{ m:{ none:8, stubble:8, short:28, full:34, long:22 } },
      beardCuts:{ m:{ full:4, pointedBeard:3, spade:2, curledBeard:1 } } },
    { basis:{ from:'berber', year:800,
        reason:'Moorish communities follow the Muslim Berber look once the late antique kingdoms end.' },
      yearMin:650,
      hairTendency:{ m:null },
      hairStyles:{ m:{ crop:4, curly:4, curledLocks:1, shavedHead:1 },
        f:{ manyBraids:3, braids:3, curly:2, longLoose:1 } },
      beardKinds:{ m:{ stubble:4, short:24, full:44, long:28 } },
      beardCuts:{ m:{ full:5, spade:2, pointedBeard:2, square:1 } } }
  ] },

  /* Andalusis. The first profile follows the Arab and Berber settlers of
     711 (and stands in for any earlier year). From the 820s reports of
     the Cordoban court credit Ziryab with a short cut with a fringe on the
     brow, leaving neck and ears bare. */
  andalusi:{ profiles:[
    { basis:{ from:'arabic', year:711,
        reason:'Follows the Arab and Berber settlers of 711 and their early Islamic look.' },
      yearMax:821,
      hairStyles:{ m:{ longLoose:3, curly:3, crop:2, partedLoose:2 },
        f:{ braids:3, longLoose:3, lowBun:2 } },
      beardKinds:{ m:{ stubble:2, short:16, full:44, long:38 } },
      beardCuts:{ m:{ full:5, spade:2, flowingBeard:2, square:1 } } },
    { basis:'attested', yearMin:822,
      hairStyles:{ m:{ shortFringe:5, crop:3, curly:2 },
        f:{ braids:3, longLoose:2, lowBun:2, partedLoose:2, shortFringe:1 } },
      beardKinds:{ m:{ stubble:4, short:24, full:44, long:28 } },
      beardCuts:{ m:{ full:4, square:3, spade:2, pointedBeard:1 } } }
  ] },

  /* Copts. Coptic textiles, the Bawit and Saqqara monastery paintings and
     early icons show short curly hair, short or full beards and women's hair
     dressed in buns and fillets. Under Muslim rule the look holds, with the
     fuller beards of church custom. */
  coptic:{ profiles:[
    { basis:'attested', yearMax:640,
      hairStyles:{ m:{ curly:4, crop:3, shortFringe:2, sidePart:1 },
        f:{ bun:3, lowBun:2, braids:2, curly:2, curledLocks:1 } },
      beardKinds:{ m:{ none:12, stubble:10, short:30, full:32, long:16 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, pointedBeard:1 } } },
    { basis:{ from:'coptic', year:600,
        reason:'Coptic Christians under Muslim rule kept the late antique look, with fuller beards by church custom.' },
      yearMin:641,
      hairStyles:{ m:{ curly:4, crop:4, shortFringe:1, sidePart:1 },
        f:{ bun:3, lowBun:3, braids:2, curly:1 } },
      beardKinds:{ m:{ stubble:6, short:26, full:42, long:26 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, forked:1, pointedBeard:1 } } }
  ] },

  /* Nubians. The Faras cathedral paintings (8th to 12th centuries) show
     kings, eparchs and bishops with short curly hair and short or full
     beards. Before the conversion of the 540s the Ballana elites are not
     reliably depicted, so that profile is projected back from Faras. */
  nubian:{ profiles:[
    { basis:{ from:'nubian', year:800,
        reason:'Projected back from the Faras paintings; the pre-Christian Ballana elites are not reliably depicted.' },
      yearMax:542,
      hairStyles:{ m:{ crop:4, curly:4, shavedHead:1, manyBraids:1 },
        f:{ manyBraids:4, braids:3, curly:2 } },
      beardKinds:{ m:{ none:20, stubble:14, short:34, full:22, long:10 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, pointedBeard:1 } } },
    { basis:'attested', yearMin:543,
      hairStyles:{ m:{ curly:5, crop:4, shortFringe:1 },
        f:{ manyBraids:3, braids:3, curly:2, lowBun:1 } },
      beardKinds:{ m:{ none:10, stubble:10, short:36, full:30, long:14 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, pointedBeard:1 } } }
  ] },

  /* Abyssinians. Aksumite images give little grooming detail; the profiles
     follow the Christian Nile neighbours and lasting Ethiopian custom of
     curled hair, many braids for women and short beards, and after the fall
     of Aksum the church painting that followed Coptic models. */
  abyssinian:{ profiles:[
    { basis:{ from:'nubian', year:800,
        reason:'Follows the Christian Nile neighbours and lasting Ethiopian custom: curled hair, many braids for women, short beards.' },
      yearMax:959,
      hairStyles:{ m:{ curly:5, manyBraids:2, crop:2, curledLocks:1 },
        f:{ manyBraids:5, braids:3, curly:2 } },
      beardKinds:{ m:{ none:14, stubble:12, short:36, full:26, long:12 } },
      beardCuts:{ m:{ full:5, square:2, spade:2, pointedBeard:1 } } },
    { basis:{ from:'coptic', year:1000,
        reason:'Ethiopian church painting followed Coptic models; men keep short or full beards and curled hair.' },
      yearMin:960,
      hairStyles:{ m:{ curly:5, crop:3, manyBraids:1, curledLocks:1 },
        f:{ manyBraids:5, braids:3, curly:1, lowBun:1 } },
      beardKinds:{ m:{ none:10, stubble:10, short:36, full:30, long:14 } },
      beardCuts:{ m:{ full:5, square:2, pointedBeard:2, spade:1 } } }
  ] }
};

(function () {
  'use strict';
  Object.keys(FBDATA.looks_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookCultures, id))
      throw new Error('Duplicate period look culture: ' + id);
    FBDATA.lookCultures[id] = FBDATA.looks_south[id];
  });
})();
