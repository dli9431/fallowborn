'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'js/events.js',
  'js/main.js',
  'js/music.js',
  'js/portrait.js',
  'js/ui_misc.js',
  'js/ui_modals.js',
  'js/ui_panels.js',
  'js/actions.js',
  'js/armies.js',
  'js/stories.js',
  'js/bookmark_sources.js',
  'js/starts.js',
  'data/actions.js',
  'data/bookmark_manifest.js',
  'data/bookmark_476.js',
  'data/bookmarks.js',
  'data/cultures.js',
  'data/events_tutorial.js',
  'data/starts.js'
]);

const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const {
  START_CODE, startDeterministicGame, unlockStartTier
} = require('../support/game/start');

test('telemetry accepts only the exact official play origin and stays silent locally',
  async function ({ page }, testInfo) {
    await page.addInitScript(function () {
      window.__umamiCalls = [];
      window.umami = {
        track:function (name, data) {
          window.__umamiCalls.push({ name:name, data:data });
        }
      };
    });
    await openTitle(page, testInfo);

    expect(await page.evaluate(function () {
      return {
        official:FB.telemetry.isOfficialPlay({
          protocol:'https:', hostname:'play.fallowborn.com'
        }),
        insecureOfficial:FB.telemetry.isOfficialPlay({
          protocol:'http:', hostname:'play.fallowborn.com'
        }),
        localhost:FB.telemetry.isOfficialPlay({
          protocol:'http:', hostname:'127.0.0.1'
        }),
        itch:FB.telemetry.isOfficialPlay({
          protocol:'https:', hostname:'html-classic.itch.zone'
        }),
        lookalike:FB.telemetry.isOfficialPlay({
          protocol:'https:', hostname:'play.fallowborn.com.example.org'
        }),
        enabledHere:FB.telemetry.enabled(),
        trackerScripts:document.querySelectorAll(
          'script[src="https://stats.fallowborn.com/fb-client.js"]').length
      };
    })).toEqual({
      official:true,
      insecureOfficial:false,
      localhost:false,
      itch:false,
      lookalike:false,
      enabledHere:false,
      trackerScripts:0
    });

    await startDeterministicGame(page);
    expect(await page.evaluate(function () {
      FB.telemetry.track('local-probe', { synthetic:true });
      FB.music.setEnabled(false, 'boot-choice');
      FB.trackTelemetry('sound-changed', { sound_source:'settings' });
      return window.__umamiCalls;
    })).toEqual([]);
  });

test('New Game telemetry reports each setup screen once per attempt',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await unlockStartTier(page, 1);

    await page.getByRole('button', { name:'New Game', exact:true }).click();
    for (let i = 0; i < 2; i++) {
      await page.locator('#btn-bm-seed').click();
      await page.getByRole('button', { name:'Close', exact:true }).click();
    }
    await page.locator('#bookmarklist [data-bookmark="867"]').click();
    await page.getByRole('button', { name:/Free Farmer/ }).click();
    await page.getByRole('button', { name:'Random Province', exact:true }).click();
    await page.getByRole('button', { name:'Continue', exact:true }).click();
    await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();

    // Revisit every guided screen; none should emit a second view.
    await page.locator('#btn-cg-back').click();
    await page.locator('#btn-pick-back').click();
    await page.locator('#btn-pick-back').click();
    await page.locator('#btn-ng-back').click();
    await page.locator('#bookmarklist [data-bookmark="867"]').click();

    const events = await page.evaluate(function () {
      return window.__telemetryEvents.filter(function (event) {
        return event.name.indexOf('new-game-') === 0;
      });
    });
    expect(events.map(function (event) { return event.name; })).toEqual([
      'new-game-starting-date-viewed',
      'new-game-seed-dialog-viewed',
      'new-game-beginning-viewed',
      'new-game-birthplace-viewed',
      'new-game-character-viewed'
    ]);
    expect(events[0].data).toEqual(expect.objectContaining({
      telemetry_schema:3,
      game_version:expect.stringMatching(/^\d+\.\d+\.\d+$/),
      locale:'en'
    }));
    expect(events[2].data).toEqual(expect.objectContaining({
      start_bookmark:'867'
    }));
    expect(events[3].data).toEqual(expect.objectContaining({
      start_bookmark:'867',
      scenario:'farmer'
    }));
    expect(events[4].data).toEqual(expect.objectContaining({
      start_bookmark:'867',
      scenario:'farmer'
    }));
    expect(events.filter(function (event) {
      return Object.prototype.hasOwnProperty.call(event.data, 'start_bookmark');
    }).every(function (event) {
      return !Object.prototype.hasOwnProperty.call(event.data, 'game_year');
    })).toBe(true);
    expect(events.some(function (event) {
      return ['name', 'dynasty', 'seed', 'province', 'save'].some(function (key) {
        return Object.prototype.hasOwnProperty.call(event.data, key);
      });
    })).toBe(false);
  });

test('gameplay telemetry reports descriptive lifecycle and engagement events',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
      window.__telemetryRealNow = Date.now;
      window.__telemetryNow = Date.now();
      Date.now = function () { return window.__telemetryNow; };
    });

    await startDeterministicGame(page);
    let events = await page.evaluate(function () {
      return window.__telemetryEvents;
    });
    const campaignStarted = events.filter(function (event) {
      return event.name === 'campaign-started';
    })[0];
    expect(campaignStarted).toEqual({
      name:'campaign-started',
      data:expect.objectContaining({
        telemetry_schema:3,
        game_version:expect.stringMatching(/^\d+\.\d+\.\d+$/),
        locale:'en',
        start_bookmark:'867',
        player_tier:1,
        dynasty_generation:1,
        game_year:867,
        entry_type:'new-campaign',
        quick_start:'custom',
        scenario:'farmer',
        family_preset:'standard',
        starting_location:'london',
        starting_culture:'english',
        starting_religion:'catholic'
      })
    });
    expect(['name', 'dynasty', 'seed', 'province', 'save'].filter(function (key) {
      return Object.prototype.hasOwnProperty.call(campaignStarted.data, key);
    })).toEqual([]);
    expect(await page.evaluate(function () {
      return FB.state.telemetry;
    })).toEqual({
      version:1,
      quickStart:'custom',
      startingLocation:'london', startingCulture:'english',
      startingReligion:'catholic', scenario:'farmer', familyPreset:'standard',
      firstDayAdvanced:0,
      firstEventResolved:0,
      firstDeedDone:0,
      firstFocusSet:0,
      firstPlayPressed:0
    });

    await page.evaluate(function () {
      FB.game.passDay({ deferUi:true });
      const ev = FB.eventById('tut_welcome');
      FB.resolveEventOption(FB.state, ev, ev.options[0],
        FB.eventContext(FB.state, {}), { automated:false });
    });

    await page.evaluate(function () {
      for (let i = 0; i < 240; i++) {
        window.__telemetryNow += 15000;
        document.dispatchEvent(new Event('visibilitychange'));
      }
      window.dispatchEvent(new Event('pagehide'));
      Date.now = window.__telemetryRealNow;
      delete window.__telemetryRealNow;
      delete window.__telemetryNow;
    });
    events = await page.evaluate(function () {
      return window.__telemetryEvents;
    });
    expect(events.map(function (event) { return event.name; })).toEqual([
      'new-game-starting-date-viewed',
      'new-game-seed-dialog-viewed',
      'new-game-character-viewed',
      'campaign-started',
      'hint-shown',
      'first-day-advanced',
      'first-event-resolved',
      'active-play-reached-1-minute',
      'active-play-reached-5-minutes',
      'active-play-reached-15-minutes',
      'active-play-reached-30-minutes',
      'active-play-reached-60-minutes',
      'active-play-checkpoint'
    ]);
    expect(events[events.length - 1].data).toEqual(expect.objectContaining({
      entry_type:'new-campaign',
      active_seconds:3600,
      checkpoint_reason:'page-hide',
      game_year:867,
      quick_start:'custom',
      starting_location:'london', starting_culture:'english',
      starting_religion:'catholic', scenario:'farmer', family_preset:'standard'
    }));
    expect(events.filter(function (event) {
      return event.name === 'first-event-resolved';
    })[0].data).toEqual(expect.objectContaining({
      resolution_mode:'manual',
      quick_start:'custom'
    }));
    expect(events.filter(function (event) {
      return event.name.indexOf('new-game-') !== 0 &&
        Object.prototype.hasOwnProperty.call(event.data, 'start_bookmark');
    }).every(function (event) {
      return Number.isFinite(event.data.game_year);
    })).toBe(true);

    const saved = await page.evaluate(function () {
      return JSON.parse(FB.save.serialize());
    });
    await page.evaluate(function (data) {
      window.__telemetryResumeRealNow = Date.now;
      window.__telemetryResumeNow = Date.now();
      Date.now = function () { return window.__telemetryResumeNow; };
      return new Promise(function (resolve, reject) {
        if (!FB.game.loadData(data, resolve)) {
          reject(new Error('Synthetic save was rejected'));
        }
      });
    }, saved);
    events = await page.evaluate(function () {
      return window.__telemetryEvents;
    });
    expect(events[events.length - 1]).toEqual({
      name:'campaign-resumed',
      data:expect.objectContaining({
        telemetry_schema:3,
        game_version:expect.stringMatching(/^\d+\.\d+\.\d+$/),
        start_bookmark:'867',
        game_year:867,
        entry_type:'resumed-campaign',
        quick_start:'custom',
        starting_location:'london', starting_culture:'english',
        starting_religion:'catholic', scenario:'farmer', family_preset:'standard'
      })
    });

    await page.evaluate(function () {
      for (let i = 0; i < 4; i++) {
        window.__telemetryResumeNow += 15000;
        document.dispatchEvent(new Event('visibilitychange'));
      }
    });

    await page.evaluate(function (data) {
      return new Promise(function (resolve, reject) {
        if (!FB.game.loadData(data, resolve)) {
          reject(new Error('Second synthetic save was rejected'));
        }
      });
    }, saved);
    expect(await page.evaluate(function () {
      for (let i = 0; i < 16; i++) {
        window.__telemetryResumeNow += 15000;
        document.dispatchEvent(new Event('visibilitychange'));
      }
      Date.now = window.__telemetryResumeRealNow;
      delete window.__telemetryResumeRealNow;
      delete window.__telemetryResumeNow;
      const resumeEvents = window.__telemetryEvents.filter(function (event) {
        return event.name === 'campaign-resumed';
      });
      const resumedMilestones = window.__telemetryEvents.filter(function (event) {
        return event.data.entry_type === 'resumed-campaign' &&
          event.name.indexOf('active-play-reached-') === 0;
      });
      return {
        resumes:resumeEvents.length,
        milestones:resumedMilestones.map(function (event) {
          return event.name;
        }),
        origins:resumedMilestones.map(function (event) {
          return event.data.quick_start;
        })
      };
    })).toEqual({
      resumes:1,
      milestones:[
        'active-play-reached-1-minute',
        'active-play-reached-5-minutes'
      ],
      origins:['custom', 'custom']
    });

    await page.evaluate(function () {
      FB.game.toTitle();
      FB.game.startObserve();
    });
    events = await page.evaluate(function () {
      return window.__telemetryEvents;
    });
    expect(events.slice(-2).map(function (event) { return event.name; }))
      .toEqual(['returned-to-title', 'observer-mode-started']);
    expect(events[events.length - 1].data).toEqual(expect.objectContaining({
      game_version:expect.stringMatching(/^\d+\.\d+\.\d+$/),
      start_bookmark:'867',
      game_year:867,
      entry_type:'observer-mode'
    }));
  });

test('campaign telemetry identifies the selected quick start',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });

    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('[data-quick-start="wulfric_1066"]').click();
    await expect(page.getByRole('heading', {
      name:'Your Story Begins', exact:true
    })).toBeVisible({ timeout:30 * 1000 });

    const events = await page.evaluate(function () {
      return window.__telemetryEvents;
    });
    const campaignStarted = events.filter(function (event) {
      return event.name === 'campaign-started';
    });
    expect(campaignStarted).toHaveLength(1);
    expect(campaignStarted[0].data).toEqual(expect.objectContaining({
      telemetry_schema:3,
      entry_type:'new-campaign',
      quick_start:'wulfric_1066',
      scenario:'serf',
      start_bookmark:'1066',
      starting_location:'lewes',
      starting_culture:'english',
      starting_religion:'catholic'
    }));
    expect(await page.evaluate(function () {
      return FB.state.telemetry;
    })).toEqual({
      version:1,
      quickStart:'wulfric_1066',
      startingLocation:'lewes', startingCulture:'english',
      startingReligion:'catholic', scenario:'serf', familyPreset:'standard',
      firstDayAdvanced:0,
      firstEventResolved:0,
      firstDeedDone:0,
      firstFocusSet:0,
      firstPlayPressed:0
    });
    expect(events.filter(function (event) {
      return event.name.indexOf('new-game-') === 0;
    }).map(function (event) { return event.name; })).toEqual([
      'new-game-starting-date-viewed'
    ]);

    const resumed = await page.evaluate(function () {
      FB.state.player.culture = 'gaelic';
      FB.state.player.religion = 'norse_pagan';
      FB.state.generation = 7;
      const saved = JSON.parse(FB.save.serialize());
      FB.game.passDay({ deferUi:true });
      return new Promise(function (resolve, reject) {
        if (!FB.game.loadData(saved, function () {
          resolve({
            record:FB.state.telemetry,
            resumeEvent:window.__telemetryEvents.filter(function (event) {
              return event.name === 'campaign-resumed';
            })[0],
            firstDayEvent:window.__telemetryEvents.filter(function (event) {
              return event.name === 'first-day-advanced';
            })[0]
          });
        })) reject(new Error('Synthetic quick-start save was rejected'));
      });
    });
    expect(resumed.record).toEqual({
      version:1,
      quickStart:'wulfric_1066',
      startingLocation:'lewes', startingCulture:'english',
      startingReligion:'catholic', scenario:'serf', familyPreset:'standard',
      firstDayAdvanced:0,
      firstEventResolved:0,
      firstDeedDone:0,
      firstFocusSet:0,
      firstPlayPressed:0
    });
    expect(resumed.resumeEvent.data).toEqual(expect.objectContaining({
      entry_type:'resumed-campaign',
      quick_start:'wulfric_1066',
      starting_location:'lewes', starting_culture:'english',
      starting_religion:'catholic', scenario:'serf', family_preset:'standard'
    }));
    expect(resumed.firstDayEvent.data).toEqual(expect.objectContaining({
      entry_type:'new-campaign',
      quick_start:'wulfric_1066',
      starting_location:'lewes', starting_culture:'english',
      starting_religion:'catholic', scenario:'serf', family_preset:'standard'
    }));
  });

test('campaign telemetry identifies a Quick Start on a date that loads on demand',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });

    await page.getByRole('button', { name:'New Game', exact:true }).click();
    expect(await page.evaluate(function () {
      return FB.bookmarkSources.dateLoaded('476');
    })).toBe(false);
    await page.locator('[data-quick-start="flavia_476"]').click();
    await expect(page.getByRole('heading', {
      name:'Your Story Begins', exact:true
    })).toBeVisible({ timeout:60 * 1000 });

    const result = await page.evaluate(function () {
      return {
        record:FB.state.telemetry,
        events:window.__telemetryEvents
      };
    });
    const campaignStarted = result.events.filter(function (event) {
      return event.name === 'campaign-started';
    });
    expect(campaignStarted).toHaveLength(1);
    expect(campaignStarted[0].data).toEqual(expect.objectContaining({
      entry_type:'new-campaign',
      quick_start:'flavia_476',
      scenario:'colonus_476',
      family_preset:'standard',
      start_bookmark:'476',
      game_year:476,
      starting_location:'ravenna',
      starting_culture:'roman',
      starting_religion:'nicene'
    }));
    expect(result.record).toEqual(expect.objectContaining({
      quickStart:'flavia_476',
      startingLocation:'ravenna', startingCulture:'roman',
      startingReligion:'nicene', scenario:'colonus_476', familyPreset:'standard'
    }));
    expect(result.events.filter(function (event) {
      return event.name.indexOf('new-game-') === 0;
    }).map(function (event) { return event.name; })).toEqual([
      'new-game-starting-date-viewed'
    ]);
  });

test('a campaign begun from a retired Quick Start keeps that origin when loaded',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      function load(quickStart) {
        const saved = JSON.parse(FB.save.serialize());
        saved.state.telemetry.quickStart = quickStart;
        return new Promise(function (resolve, reject) {
          if (!FB.game.loadData(saved, function () {
            resolve(FB.state.telemetry.quickStart);
          })) reject(new Error('Synthetic Quick Start save was rejected'));
        });
      }
      window.__telemetryEvents = [];
      return load('biera_1066').then(function (retired) {
        const resumed = window.__telemetryEvents.filter(function (event) {
          return event.name === 'campaign-resumed';
        });
        return load('never_shipped_867').then(function (unlisted) {
          return { retired:retired, resumed:resumed, unlisted:unlisted };
        });
      });
    });
    expect(result.retired).toBe('biera_1066');
    expect(result.resumed).toHaveLength(1);
    expect(result.resumed[0].data).toEqual(expect.objectContaining({
      entry_type:'resumed-campaign',
      quick_start:'biera_1066'
    }));
    // Only ids that shipped are kept; anything else still normalizes.
    expect(result.unlisted).toBe('unknown');
  });

for (const legacyOrigin of ['missing', 'unknown', 'invalid-code']) {
  test('legacy telemetry recovers original setup without inventing activation: ' + legacyOrigin,
    async function ({ page }, testInfo) {
      await openTitle(page, testInfo);
      await page.evaluate(function () {
        window.__telemetryEvents = [];
        FB.telemetry = {
          enabled:function () { return true; },
          track:function (name, data) {
            window.__telemetryEvents.push({ name:name, data:data });
            return true;
          }
        };
      });
      await startDeterministicGame(page);

      const result = await page.evaluate(function (originMode) {
        const saved = JSON.parse(FB.save.serialize());
        delete saved.state.telemetry;
        if (originMode === 'unknown') {
          saved.state.telemetry = { version:1, quickStart:'unknown',
            firstDayAdvanced:1, firstEventResolved:1 };
        }
        if (originMode === 'invalid-code') saved.state.seed = 'invalid-start-code';
        saved.state.generation = 7;
        saved.state.player.culture = 'sami';
        saved.state.player.religion = 'norse_pagan';
        window.__telemetryEvents = [];
        return new Promise(function (resolve, reject) {
          if (!FB.game.loadData(saved, function () {
            FB.game.passDay({ deferUi:true });
            const ev = FB.eventById('tut_welcome');
            FB.resolveEventOption(FB.state, ev, ev.options[0],
              FB.eventContext(FB.state, {}), { automated:false });
            resolve({
              record:FB.state.telemetry,
              events:window.__telemetryEvents
            });
          })) reject(new Error('Synthetic legacy save was rejected'));
        });
      }, legacyOrigin);
      if (legacyOrigin === 'invalid-code') {
        expect(result.record.quickStart).toBe('unknown');
        expect(result.record.startingLocation).toBeUndefined();
        expect(result.events.map(function (event) { return event.name; }))
          .toEqual(['campaign-resumed']);
        expect(result.events[0].data.starting_location).toBeUndefined();
        expect(result.events[0].data.starting_culture).toBeUndefined();
        expect(result.events[0].data.starting_religion).toBeUndefined();
        return;
      }
      expect(result.record).toEqual({
        version:1,
        quickStart:'unknown',
        startingLocation:'london', startingCulture:'english',
        startingReligion:'catholic', scenario:'farmer', familyPreset:'standard',
        firstDayAdvanced:1,
        firstEventResolved:1,
        firstDeedDone:1,
        firstFocusSet:1,
        firstPlayPressed:1
      });
      expect(result.events.map(function (event) { return event.name; }))
        .toEqual(['campaign-resumed']);
      expect(result.events[0].data).toEqual(expect.objectContaining({
        quick_start:'unknown',
        starting_location:'london', starting_culture:'english',
        starting_religion:'catholic', scenario:'farmer', family_preset:'standard'
      }));
      expect(JSON.stringify(result.events)).not.toContain(START_CODE);
    });

}

test('visibility checkpoints require meaningful new active time',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);

    expect(await page.evaluate(function () {
      window.__telemetryEvents = [];
      const realNow = Date.now;
      let now = Date.now();
      let hidden = false;
      Date.now = function () { return now; };
      Object.defineProperty(document, 'hidden', {
        configurable:true,
        get:function () { return hidden; }
      });
      function addVisibleSeconds(seconds) {
        hidden = false;
        now += seconds * 1000;
        document.dispatchEvent(new Event('visibilitychange'));
      }
      function hidePage() {
        hidden = true;
        document.dispatchEvent(new Event('visibilitychange'));
        hidden = false;
        document.dispatchEvent(new Event('visibilitychange'));
      }
      addVisibleSeconds(10);
      hidePage();
      addVisibleSeconds(30);
      hidePage();
      addVisibleSeconds(30);
      hidePage();
      addVisibleSeconds(15);
      window.dispatchEvent(new Event('pagehide'));
      Date.now = realNow;
      delete document.hidden;
      return window.__telemetryEvents.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).map(function (event) {
        return {
          seconds:event.data.active_seconds,
          reason:event.data.checkpoint_reason
        };
      });
    })).toEqual([
      { seconds:10, reason:'page-hidden' },
      { seconds:70, reason:'page-hidden' },
      { seconds:85, reason:'page-hide' }
    ]);
  });

test('engagement links emit only bounded community and rating click telemetry',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);

    const menuLinks = await page.evaluate(function () {
      FB.ui.showMenu();
      const community = document.getElementById('m-community');
      const rating = document.getElementById('m-rate');
      [community, rating].forEach(function (link) {
        link.addEventListener('click', function (event) {
          event.preventDefault();
        }, { once:true });
        link.click();
      });
      FB.ui.showReport();
      const report = document.getElementById('rp-community');
      report.addEventListener('click', function (event) {
        event.preventDefault();
      }, { once:true });
      report.click();
      return {
        community:community.href,
        rating:rating.href,
        report:report.href,
        targets:[community.target, rating.target, report.target],
        rels:[community.rel, rating.rel, report.rel]
      };
    });
    expect(menuLinks).toEqual({
      community:'https://discord.gg/G8E67hY2pj',
      rating:'https://dli9431.itch.io/fallowborn/rate',
      report:'https://discord.gg/G8E67hY2pj',
      targets:['_blank', '_blank', '_blank'],
      rels:['noopener', 'noopener', 'noopener']
    });

    const result = await page.evaluate(function () {
      const s = FB.state;
      const me = s.chars[s.player.charId];
      const heirs = FB.heirsOf(s);
      for (let i = 0; i < heirs.length; i++) heirs[i].dead = true;
      me.dead = true;
      s.player.dead = true;
      FB.ui.gameOver();
      document.getElementById('gm-saga-share').click();
      const community = document.getElementById('saga-community');
      const rating = document.getElementById('saga-rate');
      [community, rating].forEach(function (link) {
        link.addEventListener('click', function (event) {
          event.preventDefault();
        }, { once:true });
        link.click();
      });
      const ctaEvents = window.__telemetryEvents.filter(function (event) {
        return event.name === 'community-cta-clicked' ||
          event.name === 'rating-cta-clicked';
      });
      return {
        sagaCommunity:community.href,
        sagaRating:rating.href,
        events:ctaEvents.map(function (event) {
          return {
            name:event.name,
            surface:event.data.cta_surface,
            schema:event.data.telemetry_schema,
            bookmark:event.data.start_bookmark,
            year:event.data.game_year,
            hasUrl:Object.prototype.hasOwnProperty.call(event.data, 'url'),
            hasLabel:Object.prototype.hasOwnProperty.call(event.data, 'label'),
            hasText:Object.prototype.hasOwnProperty.call(event.data, 'text')
          };
        })
      };
    });
    expect(result).toEqual({
      sagaCommunity:'https://discord.gg/G8E67hY2pj',
      sagaRating:'https://dli9431.itch.io/fallowborn/rate',
      events:[
        { name:'community-cta-clicked', surface:'menu', schema:3,
          bookmark:'867', year:867, hasUrl:false, hasLabel:false, hasText:false },
        { name:'rating-cta-clicked', surface:'menu', schema:3,
          bookmark:'867', year:867, hasUrl:false, hasLabel:false, hasText:false },
        { name:'community-cta-clicked', surface:'report', schema:3,
          bookmark:'867', year:867, hasUrl:false, hasLabel:false, hasText:false },
        { name:'community-cta-clicked', surface:'saga', schema:3,
          bookmark:'867', year:867, hasUrl:false, hasLabel:false, hasText:false },
        { name:'rating-cta-clicked', surface:'saga', schema:3,
          bookmark:'867', year:867, hasUrl:false, hasLabel:false, hasText:false }
      ]
    });
  });

test('first-time hints report shown, interaction, dismissal, and opt-out actions',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });

    await unlockStartTier(page, 1);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill(START_CODE);
    await page.getByRole('button', { name:/Use this seed/ }).click();
    await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
    await page.getByRole('button', { name:'Begin', exact:true }).click();

    await expect(page.locator('.coachmark', { hasText:'as your first deed' }))
      .toBeVisible();
    await page.evaluate(function () {
      /* Isolate this assertion from the first display's telemetry while
         reconstructing the unread Deeds prompt under test. */
      FB.ui.coachmarkReset();
      window.__telemetryEvents = [];
      FB.ui.resumeFirstPlayerTip();
    });
    const coach = page.locator('.coachmark', { hasText:'as your first deed' });
    await expect(coach).toBeVisible();
    await page.evaluate(function () {
      /* Count the highlighted-control click without running the deed, so
         only the hint telemetry under test is recorded. This capture
         listener runs after the coachmark's own one on the same button. */
      document.querySelector('#tab-actions [data-action-id="go_to_town"]')
        .addEventListener('click', function (event) {
          event.stopImmediatePropagation();
        }, true);
    });
    await page.locator('#tab-actions [data-action-id="go_to_town"]').click();
    await expect(coach).toHaveCount(0);
    const flow = page.locator('.coachmark', { hasText:'choose your Daily Focus' });
    await expect(flow).toBeVisible();
    await flow.getByRole('button', { name:'Got it', exact:true }).click();

    await page.evaluate(function () {
      FB.game.uiPrefs.hideTips = false;
      FB.ui.maybeTip('telemetry-opt-out', 'Synthetic opt-out lesson',
        '#timebtns', { noNext:true });
    });
    const optOut = page.locator('.coachmark', { hasText:'Synthetic opt-out lesson' });
    await expect(optOut).toBeVisible();
    await optOut.getByRole('button', { name:'Stop tips', exact:true }).click();

    const events = await page.evaluate(function () {
      return window.__telemetryEvents.filter(function (event) {
        return event.name.indexOf('hint-') === 0 ||
          event.name === 'tips-disabled';
      });
    });
    expect(events.map(function (event) { return event.name; })).toEqual([
      'hint-shown',
      'hint-interacted',
      'hint-dismissed',
      'hint-shown',
      'hint-dismissed',
      'hint-shown',
      'tips-disabled'
    ]);
    expect(events[0].data).toEqual(expect.objectContaining({
      telemetry_schema:3,
      hint_id:'first-deed',
      hint_kind:'first-time'
    }));
    expect(events[1].data).toEqual(expect.objectContaining({
      hint_id:'first-deed',
      interaction:'highlighted-control'
    }));
    expect(events[2].data).toEqual(expect.objectContaining({
      hint_id:'first-deed',
      dismiss_action:'highlighted-control'
    }));
    expect(events[3].data).toEqual(expect.objectContaining({
      hint_id:'first-focus',
      hint_kind:'first-time'
    }));
    expect(events[4].data).toEqual(expect.objectContaining({
      hint_id:'first-focus',
      dismiss_action:'got-it'
    }));
    expect(events[6].data).toEqual(expect.objectContaining({
      hint_id:'telemetry-opt-out',
      disable_scope:'first-time',
      disable_source:'coachmark'
    }));
  });

test('the first one-time deed of a campaign is reported once with its time and deed',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await unlockStartTier(page, 1);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill(START_CODE);
    await page.getByRole('button', { name:/Use this seed/ }).click();
    await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
    await page.getByRole('button', { name:'Begin', exact:true }).click();
    await expect(page.locator('.coachmark', { hasText:'as your first deed' }))
      .toBeVisible();

    await page.locator('#tab-actions [data-action-id="go_to_town"]').click();
    await page.locator('[data-settlement-option]:not([disabled])').first().click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.state.telemetry.firstDeedDone; });
    }).toBe(1);

    const result = await page.evaluate(function () {
      // A later deed in the same campaign is not a first deed.
      FB.noteDeedCompleted(FB.state, 'mediate');
      const events = window.__telemetryEvents;
      return {
        names:events.map(function (event) { return event.name; }),
        deeds:events.filter(function (event) {
          return event.name === 'first-deed-done';
        }).map(function (event) { return event.data; }),
        saved:JSON.parse(FB.save.serialize()).state.telemetry.firstDeedDone
      };
    });
    expect(result.deeds).toHaveLength(1);
    expect(result.deeds[0]).toEqual(expect.objectContaining({
      telemetry_schema:3,
      deed:'go_to_town',
      entry_type:'new-campaign',
      quick_start:'custom',
      start_bookmark:'867'
    }));
    expect(typeof result.deeds[0].entry_id).toBe('string');
    expect(Number.isFinite(result.deeds[0].active_seconds)).toBe(true);
    // The deed is reported before the day it spends.
    expect(result.names.indexOf('first-deed-done'))
      .toBeLessThan(result.names.indexOf('first-day-advanced'));
    expect(result.saved).toBe(1);
  });

test('the time loop reports the first focus and the first Play once each',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await unlockStartTier(page, 1);
    await page.getByRole('button', { name:'New Game', exact:true }).click();
    await page.locator('#btn-bm-seed').click();
    await page.locator('#ng-seed').fill(START_CODE);
    await page.getByRole('button', { name:/Use this seed/ }).click();
    await page.getByRole('button', { name:'Begin Your Story', exact:true }).click();
    await page.getByRole('button', { name:'Begin', exact:true }).click();
    await expect(page.locator('.coachmark', { hasText:'as your first deed' }))
      .toBeVisible();
    // Lessons stay out of the way: this test measures the controls themselves.
    const current = await page.evaluate(function () {
      FB.ui.coachmarkReset();
      FB.game.uiPrefs.hideTips = true;
      FB.ui.revealFocusChoice(FB.state.player.focus);
      return FB.state.player.focus;
    });

    // Choosing the current focus counts as choosing one.
    await page.locator('#tab-actions .focused[data-focus-id="' + current + '"]').click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.state.telemetry.firstFocusSet; });
    }).toBe(1);
    const other = page.locator('#tab-actions [data-focus-id]:not(.focused):not([disabled])').first();
    if (await other.count()) await other.click();

    await page.locator('#btn-endturn').click();
    await expect.poll(function () {
      return page.evaluate(function () { return FB.state.telemetry.firstPlayPressed; });
    }).toBe(1);
    const result = await page.evaluate(function () {
      // Later pauses and plays in the same campaign are not first ones.
      FB.game.setPaused(true);
      FB.game.setPaused(false);
      FB.game.setPaused(true);
      const events = window.__telemetryEvents;
      const saved = JSON.parse(FB.save.serialize()).state;
      return {
        names:events.map(function (event) { return event.name; }),
        focus:events.filter(function (event) {
          return event.name === 'first-focus-set';
        }).map(function (event) { return event.data; }),
        play:events.filter(function (event) {
          return event.name === 'first-play-pressed';
        }).map(function (event) { return event.data; }),
        saved:{ focus:saved.telemetry.firstFocusSet, play:saved.telemetry.firstPlayPressed },
        flags:{ focus:!!saved.player.flags.tut_focus, play:!!saved.player.flags.tut_unpause }
      };
    });
    expect(result.focus).toHaveLength(1);
    expect(result.focus[0]).toEqual(expect.objectContaining({
      telemetry_schema:3,
      focus:current,
      entry_type:'new-campaign'
    }));
    expect(Number.isFinite(result.focus[0].active_seconds)).toBe(true);
    expect(result.play).toHaveLength(1);
    expect(result.play[0]).toEqual(expect.objectContaining({
      telemetry_schema:3,
      entry_type:'new-campaign',
      fast_forward:0,
      focus_chosen:1,
      deed_done:0
    }));
    expect(typeof result.play[0].entry_id).toBe('string');
    expect(Number.isFinite(result.play[0].active_seconds)).toBe(true);
    expect(result.names.indexOf('first-focus-set'))
      .toBeLessThan(result.names.indexOf('first-play-pressed'));
    expect(result.saved).toEqual({ focus:1, play:1 });
    expect(result.flags).toEqual({ focus:true, play:true });
  });

test('death telemetry distinguishes succession from a completed saga',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);

    expect(await page.evaluate(function () {
      const firstHeir = FB.heirsOf(FB.state)[0];
      FB.game.die('Synthetic test death');
      FB.ui.closeModal();
      const succeeded = FB.game.succeedTo(firstHeir.id);
      const remainingHeirs = FB.heirsOf(FB.state);
      for (const heir of remainingHeirs) heir.dead = true;
      FB.game.die('Synthetic final death');
      FB.ui.closeModal();
      FB.game.toTitle();
      return {
        succeeded:succeeded,
        eventNames:window.__telemetryEvents.filter(function (event) {
          return event.name.indexOf('hint-') !== 0 &&
            event.name.indexOf('new-game-') !== 0 &&
            event.name !== 'tips-disabled';
        }).map(function (event) { return event.name; }),
        missingCampaignYear:window.__telemetryEvents.filter(function (event) {
          return event.name.indexOf('new-game-') !== 0 &&
            Object.prototype.hasOwnProperty.call(event.data, 'start_bookmark') &&
            !Number.isFinite(event.data.game_year);
        }).map(function (event) { return event.name; }),
        finalEvent:window.__telemetryEvents[window.__telemetryEvents.length - 1]
      };
    })).toEqual({
      succeeded:true,
      eventNames:[
        'campaign-started',
        'player-life-ended',
        'succession-completed',
        'campaign-ended-no-heir'
      ],
      missingCampaignYear:[],
      finalEvent:{
        name:'campaign-ended-no-heir',
        data:expect.objectContaining({
          telemetry_schema:3,
          game_version:expect.stringMatching(/^\d+\.\d+\.\d+$/),
          start_bookmark:'867',
          game_year:867,
          entry_type:'new-campaign',
          quick_start:'custom',
          peak_player_tier:1
        })
      }
    });
  });

test('living succession reports a completed retirement explicitly',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);

    const result = await page.evaluate(function () {
      const firstHeir = FB.heirsOf(FB.state)[0];
      const succeeded = FB.game.succeedTo(firstHeir.id, {
        livingAbdication:true,
        retirement:true
      });
      return {
        succeeded:succeeded,
        event:window.__telemetryEvents[window.__telemetryEvents.length - 1]
      };
    });
    expect(result).toEqual({
      succeeded:true,
      event:{
        name:'retirement-completed',
        data:expect.objectContaining({
          telemetry_schema:3,
          start_bookmark:'867',
          game_year:867,
          entry_type:'new-campaign',
          quick_start:'custom',
          dynasty_generation:2
        })
      }
    });
  });

/* The reach keys an event carries: every use_, act_, map_ and ev_ counter. */
function reachOf(data) {
  const out = {};
  Object.keys(data).sort().forEach(function (key) {
    if (/^(use|act|map|ev)_/.test(key)) out[key] = data[key];
  });
  return out;
}

test('a play entry counts deliberate system use and reports it with its entry id',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
    });
    await startDeterministicGame(page);

    const first = await page.evaluate(function () {
      FB.game.setPaused(true);
      window.__telemetryRealNow = Date.now;
      let now = Date.now();
      Date.now = function () { return now; };
      window.__telemetryAdvance = function (ms) { now += ms; };
      /* The player's own input opens the counting window. */
      function input() {
        now += 100;
        document.dispatchEvent(new KeyboardEvent('keydown', { key:'Shift' }));
      }
      const G = FB.game;
      const places = Object.keys(FB.world.byId), place = places[1];
      /* Known starting selection and panels, then a baseline checkpoint:
         anything counted so far is subtracted, so the test sees only its
         own uses. */
      FB.ui.selectProvince(places[0]);
      FB.ui.showTab('actions');
      FB.ui.showTab('char');
      window.__telemetryAdvance(1000);
      window.dispatchEvent(new Event('pagehide'));
      const baseline = window.__telemetryEvents.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).pop();
      const counted = {};
      input(); FB.ui.showTab('family');
      input(); FB.ui.showTab('prov');
      input(); FB.ui.showTab('network');
      input(); FB.ui.selectProvince(place);
      input(); FB.ui.showGuide();
      const guideOpen = !document.getElementById('genmodal').classList.contains('hidden');
      input(); counted.guideAgain = G.noteSheetUse('use_guide');
      input(); counted.tech = G.noteSheetUse('use_tech');
      FB.ui.closeModal();
      input(); counted.guideReopened = G.noteSheetUse('use_guide');
      input();
      counted.offices = G.noteDeedUse({ section:'offices' });
      counted.church = G.noteDeedUse({ section:'church_dealings' });
      counted.modded = G.noteDeedUse({ section:'a_modded_section' });
      counted.auto = G.noteEventResolution(true);
      /* No input for three seconds: nothing counts but automation. */
      window.__telemetryAdvance(3000);
      counted.late = G.noteSystemUse('use_council');
      counted.lateHand = G.noteEventResolution(false);
      counted.lateAuto = G.noteEventResolution(true);
      input();
      counted.hand = G.noteEventResolution(false);
      counted.unknown = G.noteSystemUse('use_everything');
      window.__telemetryAdvance(5000);
      window.dispatchEvent(new Event('pagehide'));
      const events = window.__telemetryEvents;
      const started = events.filter(function (event) { return event.name === 'campaign-started'; })[0];
      const checkpoint = events.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).pop();
      const telemetryRecord = JSON.stringify(FB.state.telemetry || {});
      FB.game.toTitle();
      const ended = window.__telemetryEvents[window.__telemetryEvents.length - 1];
      return {
        guideOpen:guideOpen,
        counted:counted,
        baseline:baseline.data,
        startedId:started.data.entry_id,
        checkpointId:checkpoint.data.entry_id,
        endedName:ended.name,
        endedId:ended.data.entry_id,
        schema:checkpoint.data.telemetry_schema,
        checkpoint:checkpoint.data,
        ended:ended.data,
        saved:telemetryRecord.indexOf('use_') >= 0 || telemetryRecord.indexOf(started.data.entry_id) >= 0
      };
    });
    expect(first.guideOpen, 'the Guide sheet opened').toBe(true);
    expect(first.counted).toEqual({
      guideAgain:false, tech:true, guideReopened:true,
      offices:true, church:true, modded:true, auto:true,
      late:false, lateHand:false, lateAuto:true,
      hand:true, unknown:false
    });
    expect(first.startedId).toMatch(/^[0-9a-f]{16}$/);
    expect([first.checkpointId, first.endedId]).toEqual([first.startedId, first.startedId]);
    expect(first.endedName).toBe('returned-to-title');
    expect(first.schema).toBe(3);
    /* Counters are cumulative for the entry: the test's own uses are the
       final values less the baseline. */
    const before = reachOf(first.baseline);
    function added(data) {
      const after = reachOf(data), out = {};
      Object.keys(after).forEach(function (key) {
        const value = after[key] - (before[key] || 0);
        if (value) out[key] = value;
      });
      return out;
    }
    const expected = {
      act_faith:1, act_other:1, act_realm:1, ev_auto:2, ev_hand:1,
      map_place:1, use_guide:2, use_kin:1, use_land:2, use_network:1, use_tech:1
    };
    expect(added(first.checkpoint)).toEqual(expected);
    expect(reachOf(first.ended)).toEqual(reachOf(first.checkpoint));
    expect(Object.values(reachOf(first.ended)).every(function (value) {
      return Number.isInteger(value) && value > 0 && value <= 999;
    })).toBe(true);
    expect(first.saved, 'counters and the entry id stay out of the save').toBe(false);

    /* A new play entry has its own id and starts its counters from zero. */
    await page.evaluate(function () {
      Date.now = window.__telemetryRealNow;
      delete window.__telemetryRealNow;
      delete window.__telemetryAdvance;
      window.__telemetryEvents = [];
    });
    await startDeterministicGame(page);
    const second = await page.evaluate(function () {
      FB.game.setPaused(true);
      const realNow = Date.now;
      let now = Date.now() + 5000;
      Date.now = function () { return now; };
      window.dispatchEvent(new Event('pagehide'));
      Date.now = realNow;
      const events = window.__telemetryEvents;
      const started = events.filter(function (event) { return event.name === 'campaign-started'; })[0];
      const checkpoint = events.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).pop();
      return { startedId:started.data.entry_id, checkpoint:checkpoint.data };
    });
    expect(second.startedId).toMatch(/^[0-9a-f]{16}$/);
    expect(second.startedId).not.toBe(first.startedId);
    expect(second.checkpoint.entry_id).toBe(second.startedId);
    /* Only the panel switches of the start itself can have counted; none of
       the first entry's sheet, deed, place or event counts carried over. */
    expect(Object.keys(reachOf(second.checkpoint)).filter(function (key) {
      return !/^use_(deeds|self|kin|network|land|chronicle)$/.test(key);
    })).toEqual([]);
  });

test('a periodic checkpoint reports every five foreground minutes',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    await page.evaluate(function () {
      window.__telemetryEvents = [];
      FB.telemetry = {
        enabled:function () { return true; },
        track:function (name, data) {
          window.__telemetryEvents.push({ name:name, data:data });
          return true;
        }
      };
      /* Capture the entry timer so the test can run its ticks directly. */
      const realSetInterval = window.setInterval;
      window.__telemetryTicks = [];
      window.setInterval = function (fn, ms) {
        if (ms === 15000 && String(fn).indexOf('telemetryPulse') >= 0) window.__telemetryTicks.push(fn);
        return realSetInterval.apply(this, arguments);
      };
      window.__telemetryRealSetInterval = realSetInterval;
    });
    await startDeterministicGame(page);

    const checkpoints = await page.evaluate(function () {
      window.setInterval = window.__telemetryRealSetInterval;
      FB.game.setPaused(true);
      const tick = window.__telemetryTicks[window.__telemetryTicks.length - 1];
      if (typeof tick !== 'function') return 'no entry timer captured';
      const realNow = Date.now;
      let now = Date.now();
      Date.now = function () { return now; };
      window.__telemetryEvents = [];
      /* Each tick adds at most 30 seconds of foreground time. */
      for (let i = 0; i < 21; i++) {
        now += 30000;
        tick();
      }
      Date.now = realNow;
      return window.__telemetryEvents.filter(function (event) {
        return event.name === 'active-play-checkpoint';
      }).map(function (event) {
        return [event.data.checkpoint_reason, event.data.active_seconds, !!event.data.entry_id];
      });
    });
    expect(checkpoints.map(function (row) { return row[0]; })).toEqual(['periodic', 'periodic']);
    expect(checkpoints.map(function (row) { return row[1] >= 300; })).toEqual([true, true]);
    expect(checkpoints[1][1] - checkpoints[0][1]).toBeGreaterThanOrEqual(300);
    expect(checkpoints.every(function (row) { return row[2]; })).toBe(true);
  });
