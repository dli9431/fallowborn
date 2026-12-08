'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/title_ids.js',
  'js/modifiers.js',
  'js/items.js',
  'js/travel.js',
  'data/travel.js',
  'data/actions.js',
  'js/actions.js',
  'js/events.js',
  'js/world.js',
  'data/map_data.js',
  'data/cultures.js',
  'js/lexicon.js',
  'data/lexicons.js',
  'js/i18n.js',
  'data/events_artifacts.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Legendary and sacred artifacts: each definition's `artifact` gate (faith,
   culture, de jure region of the home county) decides whether the rumor can
   surface; claiming one stamps state.artifacts once per save; loss is derived
   from FB.itemOwner so a departed artifact never re-enters a pool. Every
   artifact carries a double-edged fx profile, and alienating a sacred
   artifact of the player's own faith costs piety and Popular support. */

test('gates each artifact by faith, culture, and de jure region',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      function move(empireOrKingdom, key) {
        const prov = FB.world.provs.filter(function (p) {
          return FB.dejureOf(p.id)[key] === empireOrKingdom;
        })[0];
        s.player.provinceId = prov.id;
        return prov.id;
      }
      const out = {};

      /* Excalibur: a christian in Britannia only */
      me.religion = 'norse_pagan';
      move('britannia', 'empire');
      out.paganInBritannia = FB.artifactEligible(s, 'excalibur');
      me.religion = 'catholic';
      out.catholicInBritannia = FB.artifactEligible(s, 'excalibur');
      move('persia', 'empire');
      out.catholicInPersia = FB.artifactEligible(s, 'excalibur');

      /* Mjölnir: norse pagan in Scandinavia */
      me.religion = 'norse_pagan';
      move('scandinavia', 'empire');
      out.norseInScandinavia = FB.artifactEligible(s, 'mjolnir_amulet');
      me.religion = 'catholic';
      out.catholicInScandinavia = FB.artifactEligible(s, 'mjolnir_amulet');

      /* the Book of Kells adds a culture gate: gaelic only */
      me.religion = 'catholic';
      move('ireland', 'kingdom');
      const oldCulture = me.culture;
      me.culture = 'frankish';
      out.frankishInIreland = FB.artifactEligible(s, 'book_of_kells');
      me.culture = 'gaelic';
      out.gaelicInIreland = FB.artifactEligible(s, 'book_of_kells');
      me.culture = oldCulture;

      /* the rumor selector sees exactly the eligible set */
      me.religion = 'catholic';
      move('britannia', 'empire');
      const rumors = FB.artifactRumorContexts(s).map(function (c) {
        return c.artifact;
      });
      out.rumorHasExcalibur = rumors.indexOf('excalibur') >= 0;
      out.rumorHasMjolnir = rumors.indexOf('mjolnir_amulet') >= 0;
      out.selectorMatches = FB.eventContextOptions(s, 'artifact_rumors')
        .length === rumors.length;
      return out;
    });

    expect(result.paganInBritannia).toBe(false);
    expect(result.catholicInBritannia).toBe(true);
    expect(result.catholicInPersia).toBe(false);
    expect(result.norseInScandinavia).toBe(true);
    expect(result.catholicInScandinavia).toBe(false);
    expect(result.frankishInIreland).toBe(false);
    expect(result.gaelicInIreland).toBe(true);
    expect(result.rumorHasExcalibur).toBe(true);
    expect(result.rumorHasMjolnir).toBe(false);
    expect(result.selectorMatches).toBe(true);
  });

test('dated artifacts stay unknown before their year and reject malformed periods',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'catholic';
      function at(id, key, place, culture, year) {
        s.player.provinceId = FB.world.provs.filter(function (p) {
          return FB.dejureOf(p.id)[key] === place;
        })[0].id;
        if (culture) me.culture = culture;
        s.date.year = year;
        return FB.artifactEligible(s, id);
      }
      function fault(artifact) {
        return FB.itemPresentationFault({ name:'Test relic', artifact:artifact });
      }
      function period(gate, year) {
        FBDATA.items.test_relic = { name:'Test relic', artifact:gate };
        s.date.year = year;
        const open = FB.artifactEligible(s, 'test_relic');
        delete FBDATA.items.test_relic;
        return open;
      }
      return {
        yearMax:[period({ yearMax:900 }, 900), period({ yearMax:900 }, 901)],
        eras:[period({ eras:['early_medieval'] }, 867), period({ eras:['late_antique'] }, 867)],
        durendal:[at('durendal', 'empire', 'francia', null, 778),
          at('durendal', 'empire', 'francia', null, 779)],
        kells:[at('book_of_kells', 'kingdom', 'ireland', 'gaelic', 799),
          at('book_of_kells', 'kingdom', 'ireland', 'gaelic', 800)],
        excalibur:at('excalibur', 'empire', 'britannia', null, 711),
        faults:[fault({ yearMin:'779' }), fault({ yearMin:900, yearMax:800 }),
          fault({ eras:['unknown'] })].map(Boolean),
        valid:fault({ yearMin:779, eras:['early_medieval'] }),
        catalogue:FB.validateItemPresentation()
      };
    });

    expect(result.yearMax).toEqual([true, false]);
    expect(result.eras).toEqual([true, false]);
    expect(result.durendal).toEqual([false, true]);
    expect(result.kells).toEqual([false, true]);
    expect(result.excalibur).toBe(true);
    expect(result.faults).toEqual([true, true, true]);
    expect(result.valid).toBeNull();
    expect(result.catalogue).toEqual([]);
  });

/* Every legend, with a bearer who passes its faith, culture and region gate and
   the first year its story fits (null: the story is older than every start). */
const LEGENDS = [
  ['excalibur', 'catholic', 'empire', 'britannia', null, 540],
  ['tyrfing', 'norse_pagan', 'empire', 'scandinavia', null, null],
  ['gungnir', 'norse_pagan', 'empire', 'scandinavia', null, null],
  ['mjolnir_amulet', 'norse_pagan', 'empire', 'scandinavia', null, null],
  ['durendal', 'catholic', 'empire', 'francia', null, 779],
  ['zulfiqar', 'sunni', 'kingdom', 'iraq', null, 661],
  ['holy_lance', 'catholic', 'empire', 'byzantium', null, 614],
  ['true_cross_fragment', 'catholic', 'kingdom', 'syria', null, 614],
  ['crown_of_thorns', 'catholic', 'kingdom', 'hellas', null, 1204],
  ['book_of_kells', 'catholic', 'kingdom', 'ireland', 'gaelic', 800],
  ['ring_of_solomon', 'jewish', 'kingdom', 'syria', null, null],
  ['derafsh_kaviani', 'zoroastrian', 'empire', 'persia', null, 636]
];

test('no legend surfaces before its story can fit',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function (legends) {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      return {
        catalogue:Object.keys(FBDATA.items).filter(function (id) {
          return !!FBDATA.items[id].artifact;
        }).sort(),
        rows:legends.map(function (row) {
          me.religion = row[1];
          if (row[4]) me.culture = row[4];
          s.player.provinceId = FB.world.provs.filter(function (p) {
            return FB.dejureOf(p.id)[row[2]] === row[3];
          })[0].id;
          return [row[5] === null ? 451 : row[5] - 1, row[5] === null ? 451 : row[5]]
            .map(function (year) {
              s.date.year = year;
              return FB.artifactEligible(s, row[0]);
            });
        })
      };
    }, LEGENDS);

    expect(result.catalogue).toEqual(LEGENDS.map(function (row) { return row[0]; }).sort());
    LEGENDS.forEach(function (row, index) {
      expect(result.rows[index], row[0]).toEqual([row[5] === null, true]);
    });
  });

test('every legend names settled counties for its search, and their people search from home',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function (legends) {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      return legends.map(function (row) {
        me.religion = row[1];
        if (row[4]) me.culture = row[4];
        s.date.year = row[5] === null ? 867 : row[5];
        const counties = FBDATA.items[row[0]].artifact.site.countyIds;
        return counties.length > 0 && counties.every(function (pid) {
          s.player.provinceId = pid;
          return !FB.world.byId[pid].wasteland && FB.artifactEligible(s, row[0]);
        });
      });
    }, LEGENDS);

    expect(result).toEqual(LEGENDS.map(function () { return true; }));
  });

test('claims an artifact exactly once and derives its loss forever',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'catholic';
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).empire === 'britannia';
      })[0].id;
      const out = {};
      out.granted = FB.fns.artifact_grant(s, { artifact:'excalibur' });
      out.stamped = !!(s.artifacts && s.artifacts.excalibur);
      out.held = FB.artifactStatus(s, 'excalibur');
      out.regrant = FB.fns.artifact_grant(s, { artifact:'excalibur' });
      out.stillRumored = FB.artifactRumorContexts(s).some(function (c) {
        return c.artifact === 'excalibur';
      });
      out.coveted = FB.eventContextOptions(s, 'artifact_held').some(
        function (c) { return c.artifact === 'excalibur'; });
      /* succession wipes per-life event memory, not the artifact stamp */
      s.player.fired = {};
      s.player.cooldowns = {};
      s.player.flags = {};
      out.eligibleAfterSuccessionReset = FB.artifactEligible(s, 'excalibur');
      /* selling the legend ends it for this save */
      s.player.gold = 0;
      FB.sellItem(s, 'excalibur');
      out.goneStatus = FB.artifactStatus(s, 'excalibur');
      out.eligibleAfterLoss = FB.artifactEligible(s, 'excalibur');
      out.rumoredAfterLoss = FB.artifactRumorContexts(s).some(function (c) {
        return c.artifact === 'excalibur';
      });
      return out;
    });

    expect(result.granted).toBe(true);
    expect(result.stamped).toBe(true);
    expect(result.held).toBe('held');
    expect(result.regrant).toBe(false);
    expect(result.stillRumored).toBe(false);
    expect(result.coveted).toBe(true);
    expect(result.eligibleAfterSuccessionReset).toBe(false);
    expect(result.goneStatus).toBe('gone');
    expect(result.eligibleAfterLoss).toBe(false);
    expect(result.rumoredAfterLoss).toBe(false);
  });

test('the trial offering charges exactly the scaled value once',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'norse_pagan';
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).empire === 'scandinavia';
      })[0].id;
      const cost = FB.artifactOfferingCost(s, 'gungnir');
      const expected = Math.max(1, Math.ceil(
        FBDATA.items.gungnir.value * FBDATA.balance.artifactOfferingRatio));
      s.player.gold = cost - 1;
      const poor = FB.fns.artifact_offering(s, { artifact:'gungnir' });
      s.player.gold = cost;
      const rich = FB.fns.artifact_offering(s, { artifact:'gungnir' });
      return {
        cost:cost,
        expected:expected,
        poorRefused:poor === false,
        richPaid:rich === true && s.player.gold === 0,
        held:FB.artifactStatus(s, 'gungnir')
      };
    });

    expect(result.cost).toBe(result.expected);
    expect(result.poorRefused).toBe(true);
    expect(result.richPaid).toBe(true);
    expect(result.held).toBe('held');
  });

test('a held artifact can be seized and never returns',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'catholic';
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).empire === 'britannia';
      })[0].id;
      const out = {};
      out.seizeUnclaimed = FB.fns.artifact_seize(s, { artifact:'excalibur' });
      FB.fns.artifact_grant(s, { artifact:'excalibur' });
      out.seized = FB.fns.artifact_seize(s, { artifact:'excalibur' });
      out.status = FB.artifactStatus(s, 'excalibur');
      out.owner = FB.itemOwner(s, 'excalibur');
      out.eligible = FB.artifactEligible(s, 'excalibur');
      return out;
    });

    expect(result.seizeUnclaimed).toBe(false);
    expect(result.seized).toBe(true);
    expect(result.status).toBe('gone');
    expect(result.owner).toBe(null);
    expect(result.eligible).toBe(false);
  });

test('selling a sacred artifact of your own faith costs the devout',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'catholic';
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).empire === 'francia';
      })[0].id;
      s.player.piety = 50;
      FB.setCountySupport(s, s.player.provinceId, 0);
      FB.fns.artifact_grant(s, { artifact:'durendal' });
      FB.sellItem(s, 'durendal');
      const out = {
        piety:s.player.piety,
        pop:FB.countySupportBase(s, s.player.provinceId)
      };
      /* a non-sacred legend parts without the muttering */
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).empire === 'britannia';
      })[0].id;
      s.player.piety = 50;
      FB.setCountySupport(s, s.player.provinceId, 0);
      FB.fns.artifact_grant(s, { artifact:'excalibur' });
      FB.sellItem(s, 'excalibur');
      out.pietyAfterMundane = s.player.piety;
      out.popAfterMundane = FB.countySupportBase(s, s.player.provinceId);
      return out;
    });

    expect(result.piety).toBe(42);
    expect(result.pop).toBe(-4);
    expect(result.pietyAfterMundane).toBeGreaterThan(42);
    expect(result.popAfterMundane).toBe(0);
  });

test('artifact drawbacks flow through the same bonus channels as boons',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'catholic';
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).empire === 'britannia';
      })[0].id;
      FB.fns.artifact_grant(s, { artifact:'excalibur' });
      FB.equipItem(s, s.player.charId, 'rightHand', 'excalibur');
      return {
        mar:FB.itemBonus(s, 'mar'),
        battle:FB.itemBonus(s, 'battle'),
        health:FB.itemBonus(s, 'health'),
        prestige:FB.itemBonus(s, 'prestige'),
        skillFloor:FB.skillOf(me, 'mar') >= 0
      };
    });

    expect(result.mar).toBe(3);
    expect(result.battle).toBeCloseTo(0.05, 5);
    expect(result.prestige).toBe(2);
    expect(result.health).toBeCloseTo(-0.004, 5);
    expect(result.skillFloor).toBe(true);
  });

test('artifact stories use faith and period words while keeping the medieval Christian wording',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      var s = FB.state;
      var me = s.chars[s.player.charId];
      var savedEra = s.start.era;
      var savedReligion = me.religion;
      var rumor = FB.eventById('artifact_rumor');
      var trial = FB.eventById('artifact_trial');
      var coveted = FB.eventById('artifact_coveted');
      function text(event, artifact) {
        return FB.eventText(s, me.id, event, 'text', { artifact:artifact, province:'Marchland' });
      }
      try {
        s.start.era = 'early_medieval';
        me.religion = 'catholic';
        var medieval = {
          excalibur:text(rumor, 'excalibur'),
          durendal:text(rumor, 'durendal'),
          lance:text(trial, 'holy_lance'),
          cross:text(trial, 'true_cross_fragment'),
          kells:text(trial, 'book_of_kells'),
          bishop:text(coveted, 'durendal'),
          abbot:text(coveted, 'book_of_kells')
        };
        me.religion = 'zoroastrian';
        var zoroastrian = text(trial, 'derafsh_kaviani');
        return { medieval:medieval, zoroastrian:zoroastrian };
      } finally {
        s.start.era = savedEra;
        me.religion = savedReligion;
      }
    });
    expect(result.medieval.excalibur).toContain('older than the churches here.');
    expect(result.medieval.durendal).toContain('A dying knight of the Marches');
    expect(result.medieval.lance).toContain('The priest in charge is tired');
    expect(result.medieval.cross).toContain('beneath a fallen church.');
    expect(result.medieval.kells).toContain('The monks who guard it');
    expect(result.medieval.bishop).toContain('A bishop writes');
    expect(result.medieval.abbot).toContain('An abbot of great wealth');
    expect(result.zoroastrian).toContain('guarded by mobeds who remember');
  });

/* [event, artifact, Christian reading for a Latin viewer, every other faith's] */
const CHRISTIAN_RELIC_TEXTS = [
  ['artifact_rumor', 'true_cross_fragment',
    'A monk of Jerusalem, gaunt from the road, carries a secret: a splinter of the True Cross was hidden from the conquerors, and the map to it is dying with him.',
    'A traveler from Jerusalem, gaunt from the road, carries a secret: a splinter of the True Cross was hidden from the conquerors, and the map to it is dying with him.'],
  ['artifact_rumor', 'book_of_kells',
    'Word travels from the monasteries of the west: the great Gospel book of Columba’s house, its pages bright as jewels, has been moved for fear of raiders — and not everyone who moved it came back.',
    'Word travels from the west: the great Gospel book of Columba’s house, its pages bright as jewels, has been moved by its keepers for fear of raiders, and not all of them came back.'],
  ['artifact_trial', 'holy_lance',
    'The Lance — if this is the Lance — lies in a chapel treasury under three locks and the gaze of men who have killed for it before. The priest in charge is tired, and rich men are circling.',
    'The Lance, if this is the Lance, lies in a guarded treasury under three locks and the gaze of men who have killed for it before. The keeper in charge is tired, and rich men are circling.'],
  ['artifact_trial', 'true_cross_fragment',
    'The monk’s map ends at a cistern beneath a fallen church. Down in the dark, behind the third course of stone, waits a thing kings have marched to possess.',
    'The traveler’s map ends at a cistern beneath a fallen sanctuary. Down in the dark, behind the third course of stone, waits a thing kings have marched to possess.'],
  ['artifact_trial', 'book_of_kells',
    'The book travels by night, from cell to cell, one step ahead of the raiders. The monks who guard it will surrender it only to a hand they trust — or lose it to one they cannot stop.',
    'The book travels by night, from hiding place to hiding place, one step ahead of the raiders. Its keepers will surrender it only to a hand they trust, or lose it to one they cannot stop.'],
  ['artifact_coveted', 'durendal',
    'A bishop writes with honeyed insistence: Roland’s sword belongs in a cathedral treasury, and your family’s “temporary stewardship” has grown notable. Men of consequence are asking after it.',
    'The keeper of a rich treasury writes with honeyed insistence: Roland’s sword belongs there under guard, and your family’s “temporary stewardship” has grown notable. Men of consequence are asking after it.'],
  ['artifact_coveted', 'holy_lance',
    'Prelates and princes have begun writing to each other about your family’s Lance. This week’s letter is addressed to you, and the seal on it is royal.',
    'Treasury keepers and princes have begun writing to each other about your family’s Lance. This week’s letter is addressed to you, and the seal on it is royal.'],
  ['artifact_coveted', 'true_cross_fragment',
    'Patriarchs have heard whispers about the splinter your family keeps. An envoy arrives with a heavy purse and a heavier threat, wrapped in scripture.',
    'Keepers of great treasuries have heard whispers about the splinter your family keeps. An envoy arrives with a heavy purse and a heavier threat, wrapped in fine words.'],
  ['artifact_coveted', 'book_of_kells',
    'An abbot of great wealth has traced the wandering Gospel book to your hall, and offers gold, prayers, and — quietly — mentions how exposed a single house can be.',
    'A wealthy keeper of books has traced the wandering Gospel book to your hall, offers gold and favor, then quietly mentions how exposed a single house can be.']
];

test('Christian relic stories keep their custodians for Christians and name neutral keepers to others',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function (rows) {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      function read(faith, era) {
        me.religion = faith;
        s.start.era = era;
        return rows.map(function (row) {
          return FB.eventText(s, me.id, FB.eventById(row[0]), 'text',
            { artifact:row[1] });
        });
      }
      const savedEra = s.start.era;
      const savedReligion = me.religion;
      const out = { christian:{}, other:{} };
      try {
        out.christian.early = read('catholic', 'early_medieval');
        out.christian.high = read('catholic', 'high_medieval');
        out.christian.greek = read('orthodox', 'high_medieval');
        ['sunni', 'jewish', 'zoroastrian', 'norse_pagan'].forEach(function (faith) {
          out.other[faith] = read(faith, 'early_medieval');
        });
      } finally {
        s.start.era = savedEra;
        me.religion = savedReligion;
      }
      return out;
    }, CHRISTIAN_RELIC_TEXTS);

    const christian = CHRISTIAN_RELIC_TEXTS.map(function (row) { return row[2]; });
    const neutral = CHRISTIAN_RELIC_TEXTS.map(function (row) { return row[3]; });
    expect(result.christian.early).toEqual(christian);
    expect(result.christian.high).toEqual(christian);
    CHRISTIAN_RELIC_TEXTS.forEach(function (row, i) {
      expect(result.christian.greek[i], row[0] + ' ' + row[1])
        .not.toBe(neutral[i]);
    });
    Object.keys(result.other).forEach(function (faith) {
      expect(result.other[faith], faith).toEqual(neutral);
    });
  });

test('an heir of another faith can still be pressed for a Christian relic and yield it',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      me.religion = 'catholic';
      s.player.provinceId = FB.world.provs.filter(function (p) {
        return FB.dejureOf(p.id).kingdom === 'syria';
      })[0].id;
      function lists(selector) {
        return FB.eventContextOptions(s, selector).some(function (c) {
          return c.artifact === 'true_cross_fragment';
        });
      }
      const out = {};
      out.christianRumor = lists('artifact_rumors');
      out.christianTrial = FB.fns.artifact_trial_valid(s,
        { artifact:'true_cross_fragment' });
      out.pressedUnheld = lists('artifact_held');
      FB.fns.artifact_grant(s, { artifact:'true_cross_fragment' });
      me.religion = 'sunni';
      out.pressedHeld = lists('artifact_held');
      const event = FB.eventById('artifact_coveted');
      const context = { artifact:'true_cross_fragment' };
      out.text = FB.eventText(s, me.id, event, 'text', context);
      const prestige = s.player.prestige;
      out.resolved = FB.resolveEventOption(s, event, event.options[0], context) !== false;
      out.gained = s.player.prestige - prestige;
      out.status = FB.artifactStatus(s, 'true_cross_fragment');
      delete s.artifacts.true_cross_fragment;
      out.otherFaithRumor = lists('artifact_rumors');
      out.otherFaithTrial = FB.fns.artifact_trial_valid(s,
        { artifact:'true_cross_fragment' });
      return out;
    });

    expect(result.christianRumor).toBe(true);
    expect(result.christianTrial).toBe(true);
    expect(result.pressedUnheld).toBe(false);
    expect(result.pressedHeld).toBe(true);
    expect(result.text).toContain('Keepers of great treasuries');
    expect(result.text).not.toContain('Patriarchs');
    expect(result.resolved).toBe(true);
    expect(result.gained).toBeGreaterThan(0);
    expect(result.status).toBe('gone');
    expect(result.otherFaithRumor).toBe(false);
    expect(result.otherFaithTrial).toBe(false);
  });
