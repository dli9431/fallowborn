/* Fallowborn: government powers of early kingdoms. Add rows to
   FBDATA.governmentPowers (data/government_powers.js).

   That file holds the customs many early kings share: a warband, shared spoils,
   a travelling court, and a realm divided between heirs. The rows here give one
   people its own numbers. They have priority 1, so a mod row with a higher
   priority still wins.

     Franks        the shared numbers, division and brother kings. The sons of
                   Clovis divided his realm in 511, so his own realm has the
                   custom from the start and he can plan the shares.
     Burgundians   division and brother kings until 490, and the Gothic warband
     Goths         a royal treasure and a fixed court, no division. Suebi,
                   Vandals, Gepids and Rugians follow these rows through their
                   parent culture.
     Lombards      a smaller warband, a fixed court, and dukes who expect most
                   of the spoils
     Anglo-Saxons  feasts in the hall, and food for a visiting court
     Britons, Irish and Norse keep the shared numbers.

   No row names a Muslim, Nubian, Moorish, Arabian or Caucasian court. Later
   realms with the same government, such as Khwarazm in 1204, hold none of this.

   Hardt (Gold und Herrschaft, 2004) reads royal treasure as a sign of lawful
   succession and a means of rule. Lambert and Leggett (Anglo-Saxon England, 2022)
   read the English food lists as feasts for a visiting king. Paul the Deacon says
   the Lombard dukes lived ten years without a king and in 584 gave Authari half of
   what they had. How far they kept that promise is doubted. The numbers are game
   choices. */
window.FBDATA = window.FBDATA || {};
FBDATA.governmentPowers = FBDATA.governmentPowers || {};

(function () {
  var rows = FBDATA.governmentPowers, kings = ['regnum', 'lineage_kingship'];
  // The shared numbers, with some of them changed.
  function changed(id, change) {
    var numbers = JSON.parse(JSON.stringify(rows[id].numbers));
    (function merge(into, from) {
      Object.keys(from).forEach(function (key) {
        if (from[key] && typeof from[key] === 'object') merge(into[key], from[key]);
        else into[key] = from[key];
      });
    })(numbers, change);
    return numbers;
  }
  Object.assign(rows, {
    clovis_heirs_divide:{ power:'realm_division', governments:['regnum'], cultures:['frankish'], realms:['franks_493'],
      yearMin:481, yearMax:510, priority:1, numbers:changed('frankish_division', {}) },
    clovis_heirs_as_kings:{ power:'brother_kings', governments:['regnum'], cultures:['frankish'], realms:['franks_493'],
      yearMin:481, yearMax:510, priority:1, numbers:changed('frankish_brother_kings', {}) },

    // Warriors serve the court and its treasure, so more of them accept an heir.
    gothic_court_warriors:{ power:'royal_warband', governments:kings.slice(), cultures:['gothic'],
      yearMin:451, yearMax:711, priority:1, numbers:changed('early_royal_warband', { oath:55, gifts:{
        feast:{ men:2, loyalty:6, goodwill:2 }, treasure:{ loyalty:20, goodwill:14 } } }) },
    gothic_royal_treasure:{ power:'shared_spoils', governments:kings.slice(), cultures:['gothic'],
      yearMin:451, yearMax:711, priority:1, numbers:changed('early_shared_spoils', { custom:'keep_all', anger:2 }) },

    lombard_kings_men:{ power:'royal_warband', governments:kings.slice(), cultures:['langobard_568', 'lombard'],
      yearMin:451, yearMax:774, priority:1, numbers:changed('early_royal_warband', { perCounty:3, most:120 }) },
    lombard_dukes_share:{ power:'shared_spoils', governments:kings.slice(), cultures:['langobard_568', 'lombard'],
      yearMin:451, yearMax:774, priority:1, numbers:changed('early_shared_spoils', { custom:'to_great_men', part:60,
        great:{ gold:15, standing:14 } }) },
    // The shared choices row names peoples by group, and the later Lombards are Romance.
    lombard_king_choices:{ power:'king_choices', governments:kings.slice(), cultures:['lombard'],
      yearMin:451, yearMax:774, priority:1, numbers:changed('early_king_choices', {}) },

    english_hall_warriors:{ power:'royal_warband', governments:kings.slice(), cultures:['english'],
      yearMin:451, yearMax:900, priority:1, numbers:changed('early_royal_warband', { giftDays:270, gifts:{
        feast:{ gold:0.4, men:5, loyalty:14, goodwill:5 }, treasure:{ loyalty:12 }, weapon:{ goodwill:5 } } }) },
    english_food_rents:{ power:'travelling_court', governments:kings.slice(), cultures:['english'],
      yearMin:451, yearMax:900, priority:1, numbers:changed('early_travelling_court', { food:100, welcome:5, rest:180,
        reach:{ spring:2, summer:3, autumn:2, winter:1 } }) }
  });
})();

Object.assign(FBDATA.techImpactReviews.features, {
  early_kingdom_customs:{ mode:'none', rationale:'Each people gives its king other numbers for the same powers, and one screen shows them. Treasure, feasts, food for a guest and the claims of dukes are custom, which no discovery grants or ends.' }
});
