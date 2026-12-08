/* Western and late Roman rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Three sets of rules cover the peoples of the Latin West.
   1. Campaigns that begin in 650 or later have landed lords in their era
      ladder (data/eras.js). That ladder is the Western climb: serf,
      freeholder, gentry, baron. No path here selects those households, so
      their quotes, waits, words and battlefield barony stay as they are.
   2. Campaigns that begin earlier use the late antique ladder and the Roman
      civic and federate ladders (data/government_ladders.js) until 750:
      dependent, free citizen, town councillor or host notable, local notable.
      Each government names those ranks itself, so no path selects them.
   3. From 751 those same campaigns use the western path below. A rank,
      office or price already agreed stays, and only the next step changes.

   Why 751. Capitularies of the 740s let the Frankish mayors place fighting
   men on church land for rent. In 751 their family took the throne. Verhulst
   treats the estate worked by tenants' labor as the main change of the
   Carolingian age. Reynolds warns against reading later fiefs and vassals
   into it, and town councils faded at different times in different places.
   One year for the whole West is a simplification of a slow change. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_west = {
  western:{
    priority:10,
    selector:{
      eraLandsLords:false, yearMin:751,
      // Cultures also match through their parents: roman covers Gallo-Romans
      // and Hispano-Romans, gothic covers Vandals, Burgundians and Sueves.
      cultures:['frankish', 'german', 'norman', 'lombard', 'italian', 'occitan', 'iberian', 'basque', 'ashkenazi',
        'roman', 'gothic', 'langobard_568']
    },
    rank:{
      m:['Serf', 'Freeholder', 'Gentry', 'Baron'],
      f:['Serf', 'Freeholder', 'Gentlewoman', 'Baroness']
    },
    /* The manor and barony rules keep their ordinary numbers and both waits
       for an heir. Both are open to women. Service asks for the same wait,
       prestige and payment as a manor, with a career and a patron in place
       of the land. */
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        manor:{ rule:'manor' },
        service:{ requires:{ laterGeneration:true, roles:['arms', 'clergy', 'civic'], years:6, prestige:150,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:200, prestige:100, piety:0 } }
      } },
      2:{ routes:{ settlement:{ rule:'barony' } } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    // Surviving Roman courts and federate hosts also let a count give a place.
    settlementsFrom:['roman_civic', 'federate_polity']
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_west[id];
  });
})();
