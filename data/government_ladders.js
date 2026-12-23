/* =========================================================================
   Fallowborn: GOVERNMENT LADDERS
   =========================================================================
   How a government changes the eight ranks of its era. A government form
   (FBDATA.governmentForms) names one row here as its ladder. The row is laid
   over the era's ladder (FBDATA.stationLadders, data/eras.js) field by field,
   so a field a row leaves out keeps the era's value.

   Each row may hold:
     bands: ranks 0 to 7 of a person
       promotion: the step to another rank, or null where there is none
         route: freedom, manor, barony, county, higher or standing
         next: the rank it leads to
         cost: { gold, prestige, piety } for a standing step
         paths: for a standing step, the ways to qualify. Every requirement
           in one way must be met: wealth, prestige, years, counties,
           standing, roles, office, sovereign, source (js/progression.js)
         countyGrant: true where the step also brings a granted county
         officeHolder: true where only a person with a Roman office may step
       succession: personal or dynastic, what an heir keeps of the rank
       and any permission of FB.station (js/station.js), true or false
     ranks: realm ranks 0 to 4, for the station of a realm's ruler
     social: social classes 0 to 4

   The special ladder id inherited_ladder belongs to the engine. It changes
   nothing, so the era's ladder applies. A mod may add a row or replace a
   whole row; FB.governments.ladderFaults checks the table.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

(function () {
  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  /* Where leaders are chosen or serve a community or church, a person's rank
     is local and personal. It brings no land, command, court or county. */
  function localBands(steps) {
    var bands = {};
    for (var rank = 0; rank < 8; rank++) bands[rank] = {
      succession:'personal', promotion:steps[rank] || null, maySeekCounty:false, sitsInEstates:false,
      mayHoldCouncil:false, rulesRealm:false, holdsCounty:false, isRoyal:false, isImperial:false,
      isBaron:false, isCount:false, isDuke:false, isKing:false, isEmperor:false, isLanded:false,
      mayArrangeDynasticMarriage:false, mayCommand:false, mayAdministerJustice:false
    };
    return bands;
  }

  FBDATA.governmentLadders = {
    roman_civic:{ bands:{
      2:{ promotion:{ route:'standing', next:3, cost:{ gold:50, prestige:20, piety:0 },
        paths:[{ roles:['civic'], years:5, wealth:100, prestige:60 }, { office:true, prestige:30 }] } },
      4:{ succession:'personal' }, 5:{ succession:'personal' },
      6:{ succession:'personal' }, 7:{ succession:'personal' }
    } },

    federate_polity:{ bands:{
      1:{ promotion:{ route:'standing', next:2, cost:{ gold:20, prestige:10, piety:0 },
        paths:[{ roles:['arms'], years:2, prestige:20 }, { office:true, prestige:10 }, { wealth:120, prestige:40 }] } },
      2:{ succession:'personal', promotion:{ route:'standing', next:3, cost:{ gold:40, prestige:20, piety:0 },
        paths:[{ roles:['arms'], years:5, prestige:60 }, { office:true, prestige:30 }, { wealth:250, prestige:80 }] } },
      3:{ succession:'personal' }
    } },

    local_standing:{ bands:{
      1:{ promotion:{ route:'standing', next:2, cost:{ gold:20, prestige:10, piety:0 },
        paths:[{ wealth:120, prestige:40 }, { roles:['labor','craft','arms','clergy','cloister','learned'], years:3, prestige:25 }] } },
      2:{ succession:'personal', promotion:{ route:'standing', next:3, cost:{ gold:30, prestige:20, piety:0 },
        paths:[{ roles:['labor','craft','arms','clergy','cloister','learned'], years:6, prestige:60 }, { wealth:250, prestige:80 }] } },
      3:{ succession:'personal', promotion:null, maySeekCounty:false },
      4:{ succession:'personal', promotion:null, sitsInEstates:false },
      5:{ succession:'personal', promotion:null, sitsInEstates:false },
      6:{ succession:'personal', promotion:null, mayHoldCouncil:false },
      7:{ succession:'personal', promotion:null, mayHoldCouncil:false }
    } },

    local_service:{
      bands:localBands({
        0:{ route:'freedom', next:1 },
        1:{ route:'standing', next:2, cost:{ gold:0, prestige:0, piety:0 },
          paths:[{ roles:['civic','arms','craft','labor'], years:2, prestige:10 }], countyGrant:false }
      }),
      ranks:{
        1:{ tier:1 }, 2:{ tier:1, isRoyal:false, isImperial:false },
        3:{ tier:1, isRoyal:false, isImperial:false }, 4:{ tier:1, isRoyal:false, isImperial:false }
      }
    },

    /* Realm rank describes an institution's size, apart from the personal
       station of a magistrate or prelate. These two rows leave it alone, so a
       polity keeps its public account. */
    civic_careers:{ bands:localBands({
      0:{ route:'freedom', next:1 },
      1:{ route:'standing', next:2, cost:{ gold:10, prestige:5, piety:0 },
        paths:[{ roles:['civic','craft','labor','arms'], years:2, prestige:10 }, { wealth:100, prestige:20 }] },
      2:{ route:'standing', next:3, cost:{ gold:20, prestige:10, piety:0 },
        paths:[{ roles:['civic','craft','arms'], years:4, prestige:30 }] }
    }) },

    ecclesiastical_careers:{ bands:localBands({
      0:{ route:'freedom', next:1 },
      1:{ route:'standing', next:2, cost:{ gold:10, prestige:5, piety:0 },
        paths:[{ roles:['clergy','cloister','civic','labor','craft','arms'], years:2, prestige:10 }] },
      2:{ route:'standing', next:3, cost:{ gold:20, prestige:10, piety:0 },
        paths:[{ roles:['clergy','cloister','civic','craft','arms'], years:4, prestige:30 }] }
    }) },

    /* Public service states every field, so it plays the same in any era. */
    public_careers:copy(FBDATA.stationLadders.administrative_monarchy),
    aristocratic_careers:copy(FBDATA.stationLadders.administrative_monarchy)
  };

  Object.assign(FBDATA.techImpactReviews.features, {
    government_ladders:{ mode:'none', rationale:'The steps and permissions of rank under a government are a political matter. No discovery grants or blocks them. Commands, offices and enterprises that a step asks for keep their own technology gates.' }
  });
})();
