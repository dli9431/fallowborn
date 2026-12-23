'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js',
  'js/actions.js',
  'js/world.js', 'js/ui_modals.js', 'js/ui_misc.js', 'js/armies.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

test('Swear Fealty only offers and accepts rulers above the player title rank',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      var center = FB.world.provs.filter(function (province) {
        if (province.wasteland) return false;
        var neighbors = Object.keys(FB.world.adj[province.id] || {}).filter(
          function (id) {
            return FB.world.byId[id] && !FB.world.byId[id].wasteland;
          });
        return neighbors.length >= 3;
      })[0];
      var neighbors = Object.keys(FB.world.adj[center.id]).filter(
        function (id) {
          return FB.world.byId[id] && !FB.world.byId[id].wasteland;
        }).slice(0, 3);
      var dukeId = 'fealty_duke';
      var kingId = 'fealty_king';
      var emperorId = 'fealty_emperor';

      function addRealm(id, name, rank, capital) {
        s.realms[id] = {
          id:id,
          name:name,
          color:'#704830',
          capital:capital,
          aggression:0,
          rank:rank,
          liege:null,
          alive:true,
          war:null,
          ruler:{
            name:name + ' Ruler',
            sex:'m',
            culture:me.culture,
            age:40,
            mar:7,
            generation:1
          }
        };
        s.owner[capital] = id;
        s.holder[capital] = id;
      }

      p.tier = 6;
      p.liege = null;
      p.provs = [center.id];
      p.provinceId = center.id;
      p.war = null;
      s.owner[center.id] = 'player';
      s.holder[center.id] = 'player';
      FB.foundPlayerRealm(s);
      s.realms.player.war = null;

      addRealm(dukeId, 'Neighboring Duchy', 2, neighbors[0]);
      addRealm(kingId, 'Neighboring Kingdom', 3, neighbors[1]);
      addRealm(emperorId, 'Neighboring Empire', 4, neighbors[2]);
      FB.invalidateRealmCache();

      var targets = FB.fealtyTargets(s);
      var readyWithEmperor = FB.instantStatus(s, 'swear_fealty');
      // With somebody to swear to, a war on either side is the reason given.
      function reasonAtWar(rid) {
        var real = FB.isRealmAtWar;
        FB.isRealmAtWar = function (state, id) { return id === rid; };
        try {
          var status = FB.instantStatus(s, 'swear_fealty');
          return [status.shown, status.can, status.reason, FB.fealtyTargets(s).length];
        } finally { FB.isRealmAtWar = real; }
      }
      var ownWar = reasonAtWar(FB.playerRealmId(s)), theirWar = reasonAtWar(emperorId);
      var ownerBeforeRejectedOath = s.owner[center.id];
      var rejectedLowerRank = FB.swearFealty(s, dukeId);
      var rejectedOathUntouched = !p.liege &&
        s.realms.player.liege === null &&
        s.owner[center.id] === ownerBeforeRejectedOath;

      p.tier = 7;
      s.realms.player.rank = 4;
      var emperorTargets = FB.fealtyTargets(s);
      var emptyPickerStatus = FB.instantStatus(s, 'swear_fealty');
      var rejectedEqualRank = FB.swearFealty(s, emperorId);
      var equalOathUntouched = !p.liege && s.realms.player.liege === null &&
        s.owner[center.id] === ownerBeforeRejectedOath;
      FB.ui.showFealty();
      var emptyPickerReason = document.getElementById('gm-body').textContent;
      var emptyPickerTargets = document.querySelectorAll('#gm-body [data-rid]').length;
      FB.ui.closeModal();
      p.tier = 6;
      s.realms.player.rank = 3;
      var acceptedHigherRank = FB.swearFealty(s, emperorId);

      return {
        targets:targets,
        readyWithEmperor:readyWithEmperor.can,
        rejectedLowerRank:rejectedLowerRank,
        rejectedOathUntouched:rejectedOathUntouched,
        emperorTargets:emperorTargets,
        ownWar:ownWar, theirWar:theirWar,
        emptyDeed:[emptyPickerStatus.shown, emptyPickerStatus.can, emptyPickerStatus.reason],
        rejectedEqualRank:rejectedEqualRank,
        equalOathUntouched:equalOathUntouched,
        emptyPickerReason:emptyPickerReason.indexOf('No higher-ranked neighboring sovereign would take your oath.') >= 0,
        emptyPickerTargets:emptyPickerTargets,
        acceptedHigherRank:acceptedHigherRank,
        directLiege:p.liege,
        realmLiege:s.realms.player.liege,
        owner:s.owner[center.id]
      };
    });

    expect(result).toEqual({
      targets:['fealty_emperor'],
      readyWithEmperor:true,
      rejectedLowerRank:false,
      rejectedOathUntouched:true,
      emperorTargets:[],
      ownWar:[true, false, 'Your realm is at war. Swear fealty once there is peace.', 0],
      theirWar:[true, false, 'Every neighboring sovereign who ranks above you is at war.', 0],
      emptyDeed:[true, false, 'No neighboring sovereign ranks above you.'],
      rejectedEqualRank:false,
      equalOathUntouched:true,
      emptyPickerReason:true,
      emptyPickerTargets:0,
      acceptedHigherRank:true,
      directLiege:'fealty_emperor',
      realmLiege:'fealty_emperor',
      owner:'fealty_emperor'
    });
  });
