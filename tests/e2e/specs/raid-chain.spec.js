'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/actions.js',
  'js/actions.js',
  'js/armies.js',
  'js/events.js',
  'js/world.js',
  'data/cultures.js',
  'js/lexicon.js',
  'data/lexicons.js',
  'data/events_world.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

async function startGame(page, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
}

test('the extraordinary raid selector is pure and cultures every non-ruler profile',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];
      p.tier = 1;
      var cases = [
        { religion:'catholic', culture:'english', profile:'northmen', word:'Northmen' },
        { religion:'sunni', culture:'andalusi', profile:'cross_banners', word:'Cross-bannered' },
        { religion:'norse_pagan', culture:'norse', profile:'saxon_host', word:'Mail-shirted' },
        { religion:'slavic_pagan', culture:'slavic', profile:'steppe_riders', word:'Mounted raiders' },
        { religion:'tengri', culture:'turkic', profile:'rus_raiders', word:'river-boats' },
        { religion:'zoroastrian', culture:'persian', profile:'steppe_riders', word:'Mounted raiders' },
        { religion:'jewish', culture:'khazar', profile:'rus_raiders', word:'river-boats' },
        { religion:'jewish', culture:'english', profile:'rival_raiders', word:'enemy war-band' }
      ];
      var opener = FB.eventById('historic_raid');
      var profiles = cases.map(function (entry) {
        me.religion = entry.religion;
        me.culture = entry.culture;
        var before = FB.save.serialize();
        var rngBefore = FB.getRngState();
        var options = FB.eventContextOptions(s, 'historic_raider');
        var after = FB.save.serialize();
        var first = options[0];
        var target = first && FB.world.byId[first.destinationId];
        var context = first ? FB.eventContext(s, first) : {};
        var matched = !target ? false :
          (entry.profile === 'northmen'
            ? target.culture === 'norse' ||
              FB.faithIsA(target.religion, 'norse_pagan', s)
            : entry.profile === 'cross_banners'
              ? FB.faithIsA(target.religion, 'christian', s)
              : entry.profile === 'saxon_host'
                ? ['german','frankish','english'].indexOf(target.culture) >= 0 ||
                  FB.faithIsA(target.religion, 'christian', s)
                : entry.profile === 'steppe_riders'
                  ? ['turkic','magyar'].indexOf(target.culture) >= 0 ||
                    FB.faithIsA(target.religion, 'tengri', s)
                  : entry.profile === 'rus_raiders'
                    ? ['slavic','norse'].indexOf(target.culture) >= 0 ||
                      FB.faithIsA(target.religion, 'slavic_pagan', s) ||
                      FB.faithIsA(target.religion, 'orthodox', s)
                    : target.culture !== entry.culture ||
                      target.religion !== entry.religion);
        return {
          expected:entry.profile,
          count:options.length,
          profile:first && first.raidProfile,
          destination:first && first.destinationId,
          targetCulture:target && target.culture,
          targetReligion:target && target.religion,
          body:FB.eventText(s, me.id, opener, 'text', context),
          word:entry.word,
          matched:matched,
          pure:before === after && rngBefore === FB.getRngState()
        };
      });
      var pursuit = FB.eventById('historic_raid_pursuit');
      var captive = FB.eventById('historic_raid_captive');
      p.tier = 3;
      return {
        opener:{
          once:opener.once,
          childhood:opener.childhood,
          tierMax:opener.trigger.tierMax,
          chance:opener.trigger.chance,
          weight:opener.weight,
          selector:opener.contextSelector
        },
        profiles:profiles,
        rulerContexts:FB.eventContextOptions(s, 'historic_raider').length,
        pursuitValidator:pursuit.contextValidator,
        captiveValidator:captive.contextValidator,
        captureCustom:captive.options[0].effects.custom,
        lethal:captive.options[1].failure.effects.health,
        lethalKind:captive.options[1].failure.effects.deathProvenance.kind,
        escapeChance:captive.options[1].chance
      };
    });

    expect(result.opener).toEqual({
      once:true,
      childhood:true,
      tierMax:2,
      chance:0.035,
      weight:2,
      selector:'historic_raider'
    });
    expect(result.rulerContexts).toBe(0);
    result.profiles.forEach(function (profile) {
      expect(profile.count).toBeGreaterThan(0);
      expect(profile.count).toBeLessThanOrEqual(6);
      expect(profile.profile).toBe(profile.expected);
      expect(profile.destination).toBeTruthy();
      expect(profile.body).toContain(profile.word);
      expect(profile.matched).toBe(true);
      expect(profile.pure).toBe(true);
    });
    expect(result).toMatchObject({
      pursuitValidator:'historic_raid_context_valid',
      captiveValidator:'historic_raid_context_valid',
      captureCustom:'raid_enslave',
      lethal:-10,
      lethalKind:'raid',
      escapeChance:0.25
    });
  });

test('raid plunder takes represented wealth and capture relocates the dispossessed household',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var p = s.player;
      var me = s.chars[p.charId];

      function emptyPortableWealth() {
        var refs = FB.itemList(s).slice();
        refs.forEach(function (ref) {
          FB.destroyItem(s, ref, { force:true });
        });
        p.holdings = [];
        p.householdStandards = {};
        p.landPlots = [];
        p.landPlotMigration = 1;
        p.gold = 0;
      }

      var plunder = {};
      emptyPortableWealth();
      var itemRef = FB.grantItem(s, 'keen_seax');
      FB.fns.raid_plunder(s, {});
      plunder.item = FB.itemList(s).indexOf(itemRef) < 0;

      emptyPortableWealth();
      p.holdings = ['orchard'];
      FB.fns.raid_plunder(s, {});
      plunder.holding = p.holdings.length;

      emptyPortableWealth();
      p.householdStandards = { wares:2 };
      FB.fns.raid_plunder(s, {});
      plunder.standard = p.householdStandards.wares;

      emptyPortableWealth();
      p.landPlots = [{ provinceId:p.provinceId, settlement:0 }];
      FB.fns.raid_plunder(s, {});
      plunder.plot = p.landPlots.length;

      emptyPortableWealth();
      p.gold = 100;
      FB.fns.raid_plunder(s, {});
      plunder.gold = p.gold;

      me.religion = 'catholic';
      me.culture = 'english';
      FB.setPlayerTier(s, 2);
      var selected = FB.eventContextOptions(s, 'historic_raider')[0];
      var ctx = FB.eventContext(s, selected);
      var oldHome = p.provinceId;
      p.gold = 75;
      p.holdings = ['orchard'];
      p.enterprises = [{ id:'raid-test-enterprise', type:'farmstead' }];
      p.householdStandards = { wares:1 };
      p.landPlots = [
        { provinceId:oldHome, settlement:0 },
        { provinceId:oldHome, settlement:0 }
      ];
      p.manor = { provinceId:oldHome, settlement:0 };
      var validBefore = FB.fns.historic_raid_context_valid(s, ctx);
      var applied = FB.fns.raid_enslave(s, ctx);
      var validAfter = FB.fns.historic_raid_context_valid(s, ctx);
      var captive = FB.eventById('historic_raid_captive');
      var preview = FB.previewEventOption(s, captive, captive.options[0], ctx);
      return {
        plunder:plunder,
        capture:{
          validBefore:validBefore,
          applied:applied,
          validAfter:validAfter,
          oldHome:oldHome,
          destination:ctx.destinationId,
          home:p.provinceId,
          tier:p.tier,
          gold:p.gold,
          holdings:p.holdings.length,
          enterprises:p.enterprises.length,
          standards:Object.keys(p.householdStandards).length,
          plots:p.landPlots.length,
          manor:p.manor,
          liege:p.liege,
          profession:p.profession,
          culture:me.culture,
          religion:me.religion,
          previewTypes:preview.compact.map(function (record) {
            return record.type + ':' + (record.action || record.system || '');
          })
        }
      };
    });

    expect(result.plunder).toEqual({
      item:true,
      holding:0,
      standard:1,
      plot:0,
      gold:80
    });
    expect(result.capture).toMatchObject({
      validBefore:true,
      applied:true,
      validAfter:false,
      tier:0,
      gold:0,
      holdings:0,
      enterprises:0,
      standards:0,
      plots:0,
      manor:null,
      liege:null,
      profession:'farmer',
      culture:'english',
      religion:'catholic'
    });
    expect(result.capture.home).toBe(result.capture.destination);
    expect(result.capture.home).not.toBe(result.capture.oldHome);
    expect(result.capture.previewTypes).toContain('rank:serfdom');
    expect(result.capture.previewTypes).toContain('home:changed');
    expect(result.capture.previewTypes).toContain('system:enslavement');
  });

test('world events keep medieval wording, adapt terms and faith words, and gate the skald by abstention',
  async function ({ page }, testInfo) {
    await startGame(page, testInfo);
    var result = await page.evaluate(function () {
      var s = FB.state;
      var me = s.chars[s.player.charId];
      var savedEra = s.start.era;
      var savedReligion = me.religion;
      var savedYear = s.date.year;
      var savedSex = me.sex;
      var raiders =FB.eventById('raiders_come');
      var raidOpener = FB.eventById('historic_raid');
      var captive = FB.eventById('historic_raid_captive');
      var levy = FB.eventById('levy_call');
      var rages = FB.eventById('pestilence_rages');
      var ends = FB.eventById('pestilence_ends');
      var skald = FB.eventById('wandering_skald');
      var bounty = FB.eventById('strange_bounty');
      var envoy = FB.eventById('diplomacy_insulted_envoy');
      var fire = FB.eventById('devastation_raiders');
      var bargain = FB.eventById('devastation_protection');
      function text(ev, path, ctx) { return FB.eventText(s, me.id, ev, path, ctx || {}); }
      function faithOnly(require) {
        var out = {};
        if (require.faithProps) out.faithProps = require.faithProps;
        if (require.notFaithProps) out.notFaithProps = require.notFaithProps;
        return out;
      }
      try {
        me.sex = 'm';
        var period = {};
        [711, 800, 867, 1066].forEach(function (year) {
          s.date.year = year;
          period[year] = FB.checkTrigger(s, {
            yearMin:raiders.trigger.yearMin, yearMax:raiders.trigger.yearMax
          }, {});
        });
        s.date.year = savedYear;

        me.religion = 'catholic';
        var medieval = {
          raidersText:text(raiders, 'text'),
          raidersHide:text(raiders, 'options.2.label'),
          raidersHideDesc:text(raiders, 'options.2.desc'),
          raidersHideLoss:text(raiders, 'options.2.failure.text'),
          raidersStand:text(raiders, 'options.1.label'),
          crossText:text(raidOpener, 'text', { raidProfile:'cross_banners' }),
          captiveTitle:text(captive, 'title', { raidProfile:'other' }),
          levyTitle:text(levy, 'title'),
          levyText:text(levy, 'text'),
          levyMarch:text(levy, 'options.0.label'),
          levyLog:FB.renderMessage(FB.eventLogMessage(s, levy.options[0].effects, {}),
            { state:s, viewer:me.id }),
          levyDodge:text(levy, 'options.2.success.text'),
          ragesFlee:text(rages, 'options.2.desc'),
          endsTitle:text(ends, 'title'),
          bountyDesc:text(bounty, 'options.0.desc'),
          envoyText:text(envoy, 'text', { rulername:'Hale', rname:'Wessex' }),
          envoyBlame:text(envoy, 'options.2.label'),
          fireText:text(fire, 'text'),
          bargainText:text(bargain, 'text'),
          bargainCommend:text(bargain, 'options.0.desc'),
          bargainFree:text(bargain, 'options.1.desc')
        };
        var faiths = {};
        ['catholic', 'sunni', 'zoroastrian', 'jewish', 'norse_pagan'].forEach(function (faithId) {
          me.religion = faithId;
          faiths[faithId] = {
            ale:FB.checkTrigger(s, faithOnly(skald.options[0].require), {}),
            supper:FB.checkTrigger(s, faithOnly(skald.options[1].require), {}),
            ragesFlee:text(rages, 'options.2.desc'),
            endsTitle:text(ends, 'title'),
            fireText:text(fire, 'text')
          };
        });
        me.religion = 'sunni';
        var muslimRaiders = text(raiders, 'text');

        me.religion = 'catholic';
        s.start.era = 'late_antique';
        var lateAntique = {
          crossText:text(raidOpener, 'text', { raidProfile:'cross_banners' }),
          captiveTitle:text(captive, 'title', { raidProfile:'other' }),
          levyTitle:text(levy, 'title'),
          levyMarch:text(levy, 'options.0.label'),
          levyDodge:text(levy, 'options.2.success.text'),
          fireText:text(fire, 'text'),
          bargainText:text(bargain, 'text'),
          bargainCommend:text(bargain, 'options.0.desc')
        };
        return { period:period, medieval:medieval, faiths:faiths,
          muslimRaiders:muslimRaiders, lateAntique:lateAntique,
          minYear:raiders.trigger.yearMin, maxYear:raiders.trigger.yearMax };
      } finally {
        s.start.era = savedEra;
        s.date.year = savedYear;
        me.religion = savedReligion;
        me.sex = savedSex;
      }
    });

    expect(result.minYear).toBe(790);
    expect(result.maxYear).toBe(1000);
    expect(result.period[711]).toBe(false);
    expect(result.period[800]).toBe(true);
    expect(result.period[867]).toBe(true);
    expect(result.period[1066]).toBe(false);

    expect(result.medieval.raidersText).toContain('toward the village and its church.');
    expect(result.medieval.raidersHide).toBe('Hide in the church and pray.');
    expect(result.medieval.raidersHideDesc).toContain('may shield the altar');
    expect(result.medieval.raidersHideLoss).toBe('The church is exactly where they went first.');
    expect(result.medieval.raidersStand).toBe('Stand with the levy at the bridge.');
    expect(result.medieval.crossText).toContain('faster than any levy.');
    expect(result.medieval.captiveTitle).toBe('Bound for a Foreign County');
    expect(result.medieval.levyTitle).toBe('The Levy Is Called');
    expect(result.medieval.levyText).toContain('The reeve reads the summons');
    expect(result.medieval.levyMarch).toBe('March with the levy.');
    expect(result.medieval.levyLog).toBe('Marched to war with the levy.');
    expect(result.medieval.levyDodge).toBe('You dodge the levy — and the war.');
    expect(result.medieval.ragesFlee).toBe('Somewhere the bells are not ringing. Perhaps.');
    expect(result.medieval.endsTitle).toBe('The Bells Fall Silent');
    expect(result.medieval.bountyDesc).toContain('The sea pays no tithe, but');
    expect(result.medieval.envoyText).toContain('Your marshal seats');
    expect(result.medieval.envoyText).toContain('below a minor abbot');
    expect(result.medieval.envoyBlame).toBe('Blame the marshal.');
    expect(result.medieval.fireText).toContain('and the church bell ringing backwards');
    expect(result.medieval.fireText).toContain('your holding lies in its path');
    expect(result.medieval.bargainText).toContain('The lord’s steward finds you');
    expect(result.medieval.bargainCommend).toContain('his serfs.');
    expect(result.medieval.bargainFree).toBe('Better a freehold in ashes than a warm cot in bondage.');

    expect(result.muslimRaiders).toContain('its mosque.');

    expect(result.faiths.catholic.ale).toBe(true);
    expect(result.faiths.catholic.supper).toBe(false);
    expect(result.faiths.sunni.ale).toBe(false);
    expect(result.faiths.sunni.supper).toBe(true);
    ['zoroastrian', 'jewish', 'norse_pagan'].forEach(function (faithId) {
      expect(result.faiths[faithId].ale).toBe(true);
      expect(result.faiths[faithId].supper).toBe(false);
    });
    expect(result.faiths.catholic.endsTitle).toBe('The Bells Fall Silent');
    expect(result.faiths.sunni.ragesFlee).toBe('Somewhere the wailing is not heard. Perhaps.');
    expect(result.faiths.sunni.endsTitle).toBe('The Wailing Falls Silent');
    expect(result.faiths.sunni.fireText).toContain('the alarm horn blowing');
    expect(result.faiths.sunni.fireText).not.toContain('bell');
    expect(result.faiths.zoroastrian.endsTitle).toBe('The Wailing Falls Silent');
    expect(result.faiths.jewish.ragesFlee).toBe('Somewhere the wailing is not heard. Perhaps.');
    expect(result.faiths.norse_pagan.ragesFlee).toBe('Somewhere the pyres are not burning. Perhaps.');
    expect(result.faiths.norse_pagan.endsTitle).toBe('The Pyres Burn Low');

    expect(result.lateAntique.crossText).toContain('faster than any muster.');
    expect(result.lateAntique.captiveTitle).toBe('Bound for a Foreign Civitas');
    expect(result.lateAntique.levyTitle).toBe('The Muster Is Called');
    expect(result.lateAntique.levyMarch).toBe('March with the muster.');
    expect(result.lateAntique.levyDodge).toBe('You dodge the muster — and the war.');
    expect(result.lateAntique.fireText).toContain('your estate lies in its path');
    expect(result.lateAntique.bargainText).toContain('steward finds you');
    expect(result.lateAntique.bargainCommend).toContain('his dependents.');
  });
