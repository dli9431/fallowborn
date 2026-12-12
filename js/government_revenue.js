/* Government receipts retain one canonical calculation per source.
   Economy as data: typed taxes and levies. A realm's tax (c.tax) is the
   total of its typed tax sources (FB.taxSourceRevenue in js/treasury.js),
   and realmIncome also receives those lines as c.sources; the default row
   customary_revenue keeps c.tax the customary assessment. */
(function () {
  'use strict';
  var G = FB.governments;
  var rules = G.register('revenue', 'demesne_revenue', {
    realmIncome:function (state, rid, c) {
      return (c.tax + c.buildings) * Math.max(0, 1 + c.technology);
    },
    buildingIncome:function (state, rid, c) { return c.amount; },
    remittance:function (state, rid, c) { return c.amount * c.share; },
    loanAssignment:function (state, rid, c) { return c.amount * c.share; }
  });
  G.bind('revenue', 'demesne_revenue', 'playerLines', 'playerTaxParts', []);
  G.bind('revenue', 'demesne_revenue', 'countyBase', 'countyTaxBase', ['provinceId','rate','localTaxBonus'], G.countyRealm);
  G.bind('revenue', 'demesne_revenue', 'settlementBase', 'settlementTaxBase', ['provinceId','settlement','rate','shares'], G.countyRealm);
  G.bind('revenue', 'demesne_revenue', 'subjectContribution', 'vassalTaxContribution', ['realmId'], 'realmId');
  G.bind('revenue', 'demesne_revenue', 'fiscalAssignment', 'fiscalAssignedIncome', ['surplus']);
  G.contract('revenue', Object.keys(rules));
})();
