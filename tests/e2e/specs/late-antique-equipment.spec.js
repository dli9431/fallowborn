'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/technology.js', 'data/eras.js', 'data/cultures.js',
  'js/items.js', 'js/technology.js', 'js/population.js', 'js/model.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Dated cultures join the catalogue only after its complete preparation. */
test('late antique counties produce early equipment by technology while medieval goods stay out',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state;
      const pid = s.player.provinceId;
      const record = FB.realmTechRecord(s);
      const identity = s.population.counties[pid].identity;
      const medievalDisk = FB.itemAvailability(s, 'cipher_disk').reason;
      s.start.era = 'late_antique';
      s.date.year = 568;
      function ready(id, culture, known) {
        const tech = FBDATA.items[id].requiresTech;
        record.completed = record.completed.filter(function (entry) { return entry !== tech; });
        if (known) record.completed.push(tech);
        identity.culture = culture;
        return FB.itemAvailability(s, id, pid).ready;
      }
      /* The stamped era stays late antique, but dated goods follow the year. */
      s.date.year = 1205;
      const longCampaign = {
        mail:ready('knightly_mail', 'frankish', true),
        unlearned:ready('knightly_mail', 'frankish', false),
        foreign:ready('knightly_mail', 'finnic', true)
      };
      s.date.year = 1467;
      const laterDisk = FB.itemAvailability(s, 'cipher_disk').ready;
      s.date.year = 568;
      return {
        longCampaign:longCampaign,
        laterDisk:laterDisk,
        registered:['gothic', 'vandal', 'hunnic_451', 'oghuric_476'].map(function (id) {
          return FB.cultureExists(id, s);
        }),
        medievalDisk:medievalDisk,
        lateDisk:FB.itemAvailability(s, 'cipher_disk').reason,
        lateMail:ready('knightly_mail', 'frankish', true),
        made:[
          ready('pattern_welded_sword', 'gothic', true),
          ready('pattern_welded_sword', 'vandal', true),
          ready('steppe_bow', 'hunnic_451', true),
          ready('steppe_bow', 'oghuric_476', true),
          ready('steppe_bow', 'central_steppe_476', true),
          ready('lamellar_cuirass', 'central_steppe_476', true),
          ready('lamellar_cuirass', 'hunnic_451', true),
          ready('lamellar_cuirass', 'oghuric_476', true),
          ready('crucible_sword', 'persian', true)
        ],
        blocked:[
          ready('pattern_welded_sword', 'gothic', false),
          ready('steppe_bow', 'gothic', true)
        ]
      };
    });
    expect(result.registered).toEqual([true, true, true, true]);
    expect(result.medievalDisk).toBe('Available from 1467.');
    expect(result.lateDisk).toBe('Available from 1467.');
    expect(result.laterDisk).toBe(true);
    expect(result.lateMail).toBe(false);
    expect(result.longCampaign).toEqual({ mail:true, unlearned:false, foreign:false });
    expect(result.made).toEqual(Array(9).fill(true));
    expect(result.blocked).toEqual([false, false]);
  });
