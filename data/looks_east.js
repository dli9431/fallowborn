/* Period looks, East: culture profiles for the byzantine_caucasian,
   slavic_baltic, steppe and uralic traditions. Entries are keyed by culture
   id and join FBDATA.lookCultures (data/looks.js) here; a culture another
   file already declares is an error. Keep each entry a literal so the
   translation extractor can read it.

   Each record's profiles cover every year without a gap, so every bookmark
   resolves a dated profile of the culture itself. A profile is a strong
   tendency, not a rule: the resolver lets a minority of subjects draw from
   their tradition's other profiles for the year. Faith customs still apply
   on top (the Islamic beard floor for Muslim Turks, the clergy faith rules
   of data/looks.js). Cultures defined by one start only are not keyed
   here: the Isaurians of 476, the Khitan court of 1204 and the Mongols of
   1241 wear their parent culture's looks, and the parentless steppe
   followings of 476 wear the steppe tradition record at the end of this
   file. The Greek record replaces the late antique crop
   tendency of looks.baseCultures and restates it as the hair table of its
   first profile. Tables weigh styles relative to each other; the lists of
   shaven, cropped or braided looks are tendencies drawn from period art
   and writers, not claims about any one person. */
window.FBDATA = window.FBDATA || {};

FBDATA.looks_east = {
  /* Greeks and Byzantines: cropped and mostly shaven in late antiquity,
     bearded from the Heraclian age, long pointed and forked beards under
     the Macedonian and Komnenian emperors, long full beards after 1204. */
  greek:{ profiles:[
    { basis:'attested', yearMax:599,
      hairStyles:{ m:{ crop:5, shortFringe:4, curly:1 },
        f:{ crownBraid:3, bun:3, lowBun:2, braids:1 } },
      beardKinds:{ m:{ none:55, stubble:20, short:18, full:7 } },
      beardCuts:{ m:{ full:3, square:2, stache:1 } } },
    { basis:'attested', yearMin:600, yearMax:842,
      hairStyles:{ m:{ shortFringe:3, crop:3, curly:2, partedLoose:2 },
        f:{ lowBun:3, bun:2, braids:2, crownBraid:1 } },
      beardKinds:{ m:{ stubble:8, short:22, full:45, long:25 } },
      beardCuts:{ m:{ full:4, square:2, pointedBeard:2, spade:1 } } },
    { basis:'attested', yearMin:843, yearMax:1080,
      hairStyles:{ m:{ partedLoose:4, curly:2, sidePart:2, shortFringe:1, longLoose:1 },
        f:{ lowBun:3, braids:2, bun:2, partedLoose:1 } },
      beardKinds:{ m:{ stubble:5, short:20, full:45, long:30 } },
      beardCuts:{ m:{ pointedBeard:4, full:3, forked:1, square:1 } } },
    { basis:'attested', yearMin:1081, yearMax:1203,
      hairStyles:{ m:{ partedLoose:4, longLoose:3, curly:1, sidePart:1 },
        f:{ braids:3, lowBun:2, partedLoose:1, singlePlait:1 } },
      beardKinds:{ m:{ short:15, full:40, long:45 } },
      beardCuts:{ m:{ forked:4, pointedBeard:3, full:2, flowingBeard:1 } } },
    { basis:'attested', yearMin:1204,
      hairStyles:{ m:{ longLoose:4, partedLoose:4, curly:1 },
        f:{ braids:3, lowBun:3, partedLoose:1 } },
      beardKinds:{ m:{ short:12, full:38, long:50 } },
      beardCuts:{ m:{ forked:3, flowingBeard:3, pointedBeard:2, full:2 } } }
  ] },

  /* Armenians: long hair and full beards under Persian influence, curled
     and pointed beards in the Bagratid and Artsruni reliefs, shorter beards
     in Cilicia beside Byzantine and crusader courts. */
  armenian:{ profiles:[
    { basis:{ from:'persian', year:600,
        reason:'Armenian nobles of the Sasanian age are shown with Persian court grooming: long hair and full beards.' },
      yearMax:884,
      hairStyles:{ m:{ longLoose:3, curly:3, curledLocks:2, partedLoose:1 },
        f:{ braids:3, lowBun:2, manyBraids:1, singlePlait:1 } },
      beardKinds:{ m:{ short:15, full:45, long:40 } },
      beardCuts:{ m:{ full:3, spade:2, curledBeard:2, square:1, pointedBeard:1 } } },
    { basis:'attested', yearMin:885, yearMax:1079,
      hairStyles:{ m:{ curly:3, partedLoose:3, longLoose:2, curledLocks:1 },
        f:{ braids:3, lowBun:2, manyBraids:1, singlePlait:1 } },
      beardKinds:{ m:{ short:15, full:45, long:40 } },
      beardCuts:{ m:{ pointedBeard:3, full:3, curledBeard:2, forked:1 } } },
    { basis:'attested', yearMin:1080,
      hairStyles:{ m:{ partedLoose:3, longLoose:2, crop:2, sidePart:1 },
        f:{ braids:3, lowBun:3, singlePlait:1 } },
      beardKinds:{ m:{ stubble:5, short:25, full:45, long:25 } },
      beardCuts:{ m:{ full:3, pointedBeard:2, square:2, forked:1 } } }
  ] },

  /* Georgians: Persian-influenced Kartli before the Bagratid kingdom, then
     the long pointed and forked beards of the royal donor frescoes. */
  georgian:{ profiles:[
    { basis:{ from:'armenian', year:600,
        reason:'Early Kartli is thinly pictured; follows its Armenian neighbours under the same Persian court influence.' },
      yearMax:850,
      hairStyles:{ m:{ longLoose:3, curly:3, curledLocks:1, partedLoose:2 },
        f:{ braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ short:15, full:45, long:40 } },
      beardCuts:{ m:{ full:3, spade:2, curledBeard:1, pointedBeard:2 } } },
    { basis:'attested', yearMin:851,
      hairStyles:{ m:{ longLoose:3, partedLoose:3, curly:2 },
        f:{ braids:3, singlePlait:2, earCoils:1, lowBun:2 } },
      beardKinds:{ m:{ short:15, full:40, long:45 } },
      beardCuts:{ m:{ pointedBeard:3, full:3, forked:2, flowingBeard:1 } } }
  ] },

  /* Slavs: long hair, full beards and long moustaches; West Slavic courts
     after 1000 add the shorter cuts of their Latin neighbours. Unmarried
     women wear a single plait. */
  slavic:{ profiles:[
    { basis:{ from:'rus', year:971,
        reason:'Early Slavic grooming is thinly recorded; follows the tenth-century East Slavic beard and long moustache without the Rus forelock.' },
      yearMax:999,
      hairStyles:{ m:{ longLoose:4, partedLoose:3, crop:2, longTiedBack:1 },
        f:{ singlePlait:4, braids:3, lowBun:2 } },
      beardKinds:{ m:{ stubble:5, short:25, full:45, long:25 } },
      beardCuts:{ m:{ full:4, moustacheLong:3, square:1, spade:1 } } },
    { basis:'attested', yearMin:1000,
      hairStyles:{ m:{ partedLoose:3, longLoose:2, bowl:2, crop:2 },
        f:{ singlePlait:3, braids:3, lowBun:3 } },
      beardKinds:{ m:{ stubble:8, short:27, full:45, long:20 } },
      beardCuts:{ m:{ full:4, moustacheLong:2, square:2, pointedBeard:1 } } }
  ] },

  /* Rus: warriors of the tenth century with the shaved head and forelock
     and the long moustache, then the full beards and parted hair of the
     Christian princes of Kiev and Vladimir. */
  rus:{ profiles:[
    { basis:'attested', yearMax:999,
      hairStyles:{ m:{ forelock:3, shavedHead:1, longLoose:3, partedLoose:2, longTiedBack:1 },
        f:{ singlePlait:3, braids:3, lowBun:2 } },
      beardKinds:{ m:{ stubble:10, short:35, full:35, long:20 } },
      beardCuts:{ m:{ moustacheLong:5, full:3, braidedBeard:1, square:1 } } },
    { basis:'attested', yearMin:1000, yearMax:1149,
      hairStyles:{ m:{ partedLoose:4, longLoose:3, forelock:1, crop:1 },
        f:{ lowBun:3, singlePlait:3, braids:2 } },
      beardKinds:{ m:{ stubble:5, short:20, full:50, long:25 } },
      beardCuts:{ m:{ full:4, moustacheLong:2, pointedBeard:2, spade:1 } } },
    { basis:'attested', yearMin:1150,
      hairStyles:{ m:{ partedLoose:4, longLoose:3, crop:1 },
        f:{ lowBun:3, singlePlait:3, braids:2 } },
      beardKinds:{ m:{ short:20, full:50, long:30 } },
      beardCuts:{ m:{ full:4, pointedBeard:2, forked:1, moustacheLong:1, flowingBeard:1 } } }
  ] },

  /* Balts: long hair, often tied, beards and moustaches; women's braids
     under a headband crown. */
  baltic:{ profiles:[
    { basis:{ from:'slavic', year:1000,
        reason:'Baltic grooming is barely recorded; follows Slavic neighbours with the longer tied hair of the pagan north.' },
      hairStyles:{ m:{ longLoose:4, partedLoose:2, longTiedBack:2, crop:1 },
        f:{ singlePlait:3, braids:3, crownBraid:2 } },
      beardKinds:{ m:{ stubble:8, short:30, full:42, long:20 } },
      beardCuts:{ m:{ full:4, moustacheLong:2, square:1, braidedBeard:1 } } }
  ] },

  /* Magyars: the steppe look of the conquest age, shaved heads with braids
     or a lock and long moustaches, then the long hair and beards of the
     Christian kingdom. */
  magyar:{ profiles:[
    { basis:{ from:'turkic', year:900,
        reason:'Conquest-age Magyar grooming is described only in passing; follows the steppe braids, shaved heads and long moustaches of their Turkic neighbours.' },
      yearMax:999,
      hairStyles:{ m:{ steppeBraids:4, shavedHead:2, forelock:2, longLoose:2 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ stubble:10, short:40, full:35, long:15 } },
      beardCuts:{ m:{ moustacheLong:4, steppeTuft:2, full:2, square:1 } } },
    { basis:'attested', yearMin:1000,
      hairStyles:{ m:{ longLoose:3, partedLoose:3, bowl:1, crop:1, steppeBraids:1 },
        f:{ braids:3, lowBun:3, singlePlait:2 } },
      beardKinds:{ m:{ stubble:5, short:30, full:45, long:20 } },
      beardCuts:{ m:{ full:4, moustacheLong:2, square:2, pointedBeard:1 } } }
  ] },

  /* Turkic peoples: the sparse beards Roman writers saw on the steppe
     riders of the Hunnic age, the braided hair and long moustaches of the
     Turk khaganates, the braids and beards of the Karakhanid, Seljuk and
     Cuman age, then the steppe of the Mongol conquest: a shaved crown with
     a forelock and braids behind the ears. Muslim Turks keep their faith's
     beard floor and cuts. */
  turkic:{ profiles:[
    { basis:'attested', yearMax:599,
      hairStyles:{ m:{ steppeBraids:3, longLoose:3, longTiedBack:2 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ none:30, stubble:30, short:30, full:10 } },
      beardCuts:{ m:{ moustacheLong:4, steppeTuft:3, full:1 } } },
    { basis:'attested', yearMin:600, yearMax:949,
      hairStyles:{ m:{ steppeBraids:4, manyBraids:3, longLoose:2 },
        f:{ manyBraids:4, braids:2, singlePlait:2 } },
      beardKinds:{ m:{ none:5, stubble:15, short:45, full:25, long:10 } },
      beardCuts:{ m:{ moustacheLong:5, steppeTuft:3, full:1, pointedBeard:1 } } },
    { basis:'attested', yearMin:950, yearMax:1199,
      hairStyles:{ m:{ steppeBraids:4, longTiedBack:2, longLoose:2, manyBraids:1, forelock:1 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ stubble:10, short:35, full:35, long:20 } },
      beardCuts:{ m:{ moustacheLong:3, steppeTuft:2, pointedBeard:2, full:2, forked:1 } } },
    { basis:'attested', yearMin:1200,
      hairStyles:{ m:{ forelock:4, steppeBraids:4, longTiedBack:1, longLoose:1 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ none:5, stubble:20, short:45, full:20, long:10 } },
      beardCuts:{ m:{ moustacheLong:4, steppeTuft:3, pointedBeard:1, full:2 } } }
  ] },

  /* Khazars: no grooming of their own is recorded; they follow the Turkic
     steppe of the same age, whatever the faith of their court. */
  khazar:{ profiles:[
    { basis:{ from:'turkic', year:800,
        reason:'No Khazar grooming is recorded; follows the Turkic khaganates they came from.' },
      yearMax:949,
      hairStyles:{ m:{ steppeBraids:4, manyBraids:2, longLoose:3 },
        f:{ manyBraids:4, braids:2, singlePlait:2 } },
      beardKinds:{ m:{ none:5, stubble:15, short:40, full:28, long:12 } },
      beardCuts:{ m:{ moustacheLong:5, steppeTuft:2, full:2, pointedBeard:1 } } },
    { basis:{ from:'turkic', year:1000,
        reason:'The late Khazar remnant is unrecorded; follows the neighbouring Turkic peoples of the same age.' },
      yearMin:950,
      hairStyles:{ m:{ steppeBraids:4, longTiedBack:2, longLoose:2, manyBraids:1 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ stubble:10, short:35, full:35, long:20 } },
      beardCuts:{ m:{ moustacheLong:3, steppeTuft:2, pointedBeard:2, full:2, forked:1 } } }
  ] },

  /* Finnic peoples: long hair and beards like their Norse and Baltic
     neighbours; women's braids and plaits. */
  finnic:{ profiles:[
    { basis:{ from:'norse', year:900,
        reason:'Finnic grooming is thinly recorded; follows Norse and Baltic neighbours of the Iron Age.' },
      hairStyles:{ m:{ longLoose:4, partedLoose:2, longTiedBack:2, crop:1 },
        f:{ braids:3, singlePlait:3, crownBraid:1, lowBun:1 } },
      beardKinds:{ m:{ stubble:10, short:30, full:40, long:20 } },
      beardCuts:{ m:{ full:4, square:2, braidedBeard:1, moustacheLong:1 } } }
  ] },

  /* Sámi: long hair, lighter beards. */
  sami:{ profiles:[
    { basis:{ from:'finnic', year:900,
        reason:'Sámi grooming before the modern record is unknown; follows Finnic neighbours with lighter beards.' },
      hairStyles:{ m:{ longLoose:4, longTiedBack:2, partedLoose:2 },
        f:{ braids:3, singlePlait:3 } },
      beardKinds:{ m:{ none:10, stubble:20, short:35, full:25, long:10 } },
      beardCuts:{ m:{ full:3, square:1, moustacheLong:1 } } }
  ] }
};

/* Tradition records, keyed by cultureTraditions id, joined into
   FBDATA.lookTraditions. A culture of the tradition with no record of its
   own or of a parent (the Oghuric and central steppe followings of 476)
   wears these profiles. They follow the Turkic profiles above. */
FBDATA.looks_east_traditions = {
  steppe:{ profiles:[
    { basis:{ from:'turkic', year:476,
        reason:'Steppe peoples without a record of their own follow the Turkic look of the Hunnic age.' },
      yearMax:599,
      hairStyles:{ m:{ steppeBraids:3, longLoose:3, longTiedBack:2 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ none:30, stubble:30, short:30, full:10 } },
      beardCuts:{ m:{ moustacheLong:4, steppeTuft:3, full:1 } } },
    { basis:{ from:'turkic', year:700,
        reason:'Steppe peoples without a record of their own follow the Turkic look of the khaganates.' },
      yearMin:600, yearMax:949,
      hairStyles:{ m:{ steppeBraids:4, manyBraids:3, longLoose:2 },
        f:{ manyBraids:4, braids:2, singlePlait:2 } },
      beardKinds:{ m:{ none:5, stubble:15, short:45, full:25, long:10 } },
      beardCuts:{ m:{ moustacheLong:5, steppeTuft:3, full:1, pointedBeard:1 } } },
    { basis:{ from:'turkic', year:1066,
        reason:'Steppe peoples without a record of their own follow the Turkic look of the Seljuk and Cuman age.' },
      yearMin:950, yearMax:1199,
      hairStyles:{ m:{ steppeBraids:4, longTiedBack:2, longLoose:2, manyBraids:1, forelock:1 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ stubble:10, short:35, full:35, long:20 } },
      beardCuts:{ m:{ moustacheLong:3, steppeTuft:2, pointedBeard:2, full:2, forked:1 } } },
    { basis:{ from:'turkic', year:1241,
        reason:'Steppe peoples without a record of their own follow the Turkic look of the Mongol conquest.' },
      yearMin:1200,
      hairStyles:{ m:{ forelock:4, steppeBraids:4, longTiedBack:1, longLoose:1 },
        f:{ manyBraids:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ none:5, stubble:20, short:45, full:20, long:10 } },
      beardCuts:{ m:{ moustacheLong:4, steppeTuft:3, pointedBeard:1, full:2 } } }
  ] }
};

(function () {
  'use strict';
  Object.keys(FBDATA.looks_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookCultures, id))
      throw new Error('Duplicate period look culture: ' + id);
    FBDATA.lookCultures[id] = FBDATA.looks_east[id];
  });
  FBDATA.lookTraditions = FBDATA.lookTraditions || {};
  Object.keys(FBDATA.looks_east_traditions).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookTraditions, id))
      throw new Error('Duplicate period look tradition: ' + id);
    FBDATA.lookTraditions[id] = FBDATA.looks_east_traditions[id];
  });
})();
