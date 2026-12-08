'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'data/map_data.js', 'data/counties.js', 'data/cultures.js', 'data/eras.js', 'data/technology.js',
  'data/bookmark_manifest.js', 'data/bookmark_451_identities.js',
  'js/items.js', 'js/fortifications.js', 'js/technology.js', 'js/lordships.js', 'js/title_ids.js',
  'js/population.js', 'js/model.js', 'js/world.js', 'js/mods.js', 'js/bookmark_sources.js',
  'js/ui_modals.js'
]);

const { test, expect } = require('../support/fixture');
const { openGame, openTitle } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startDeterministicGame } = require('../support/game/start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

/* Two ordinary JSON items. The cloak starts in one county and spreads with a
   technology; the knife uses titles, faith, culture and learning instead. */
const MOD = {
  name:'Two made-in examples',
  items:{
    e2e_marsh_cloak:{
      name:'Marsh Cloak', icon:'🧥', rarity:'common', value:20, unique:false, slot:'body',
      fx:{ ste:1 }, qualityFx:{ ste:1 }, art:{ kind:'jack', cloths:['#76664a'], threads:['#b49a69'] },
      desc:'A cloak of waxed wool.',
      madeIn:[
        { applicability:{ countyIds:['london'] } },
        { requiresTech:'plate_armor', applicability:{ yearMin:860 } }
      ]
    },
    e2e_chapel_knife:{
      name:'Chapel Knife', icon:'🗡', rarity:'common', value:20, unique:false, slot:'hand',
      fx:{ dip:1 }, qualityFx:{ dip:1 }, art:{ kind:'sword', metals:['#777d7c'] },
      desc:'A small knife for cutting bread.',
      madeIn:[
        { applicability:{ kingdoms:['england'], religionGroups:['christian'], yearMax:900 } },
        { requiresTech:['plate_armor'],
          applicability:{ empires:['francia'], cultures:['frankish'], traditions:['latin'] } }
      ]
    }
  }
};

test('an item is made in its homeland and spreads next door with the local realm’s technology',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, MOD);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, id = 'e2e_marsh_cloak', home = 'london', all = FBDATA.items;
      const homeRealm = FB.techRealmId(s, FB.settlementCountyHolder(s, home));
      const next = Object.keys(FB.world.adj[home]).sort().find(function (pid) {
        const holder = FB.settlementCountyHolder(s, pid);
        return holder && FB.techRealmId(s, holder) !== homeRealm;
      });
      const nextRealm = FB.techRealmId(s, FB.settlementCountyHolder(s, next));
      function learn(rid) { FB.realmTechRecord(s, rid).completed.push('plate_armor'); }
      function stocked(pid) {
        delete s.player.shopStock;
        FBDATA.items = { e2e_marsh_cloak:all.e2e_marsh_cloak };
        try { return FB.shopStock(s, pid, 'town').offers.length; } finally { FBDATA.items = all; }
      }
      const out = { player:FB.techRealmId(s) === homeRealm, differs:nextRealm !== homeRealm };
      const state = JSON.stringify(s), rng = FB.getRngState();
      out.home = FB.itemAvailability(s, id, home, 1);
      out.next = FB.itemAvailability(s, id, next, 2);
      out.pure = state === JSON.stringify(s) && rng === FB.getRngState();
      out.stockBefore = [stocked(home), stocked(next)];
      // The player's own sovereign learning it changes nothing next door.
      learn(homeRealm);
      out.playerKnows = FB.itemAvailability(s, id, next).code;
      learn(nextRealm);
      out.learned = FB.itemAvailability(s, id, next, 1);
      out.nextId = next;
      out.stockAfter = stocked(next);
      s.date.year = 859;
      out.early = FB.itemAvailability(s, id, next);
      out.homeEarly = FB.itemAvailability(s, id, home).ready;
      s.date.year = 867;
      // A realm without a technology record, or no realm at all, knows nothing.
      const before = s.realmTech[nextRealm];
      delete s.realmTech[nextRealm];
      out.noRecord = FB.itemAvailability(s, id, next).code;
      out.noRecordCreated = Object.prototype.hasOwnProperty.call(s.realmTech, nextRealm);
      s.realmTech[nextRealm] = before;
      delete s.holder[next];
      delete s.owner[next];
      out.unheld = FB.itemAvailability(s, id, next).code;
      return out;
    });
    expect(result.player).toBe(true);
    expect(result.differs).toBe(true);
    expect(result.home).toEqual({ ready:true, code:'', missing:[], reason:'', where:['london'] });
    // London is the only maker, so asking for two places still names one.
    expect(result.next).toEqual({ ready:false, code:'tech', missing:['plate_armor'],
      reason:'Requires Plate Armor.', where:['london'] });
    expect(result.pure).toBe(true);
    expect(result.stockBefore).toEqual([1, 0]);
    expect(result.playerKnows).toBe('tech');
    expect(result.learned).toEqual({ ready:true, code:'', missing:[], reason:'', where:[result.nextId] });
    expect(result.stockAfter).toBe(1);
    expect(result.early).toMatchObject({ ready:false, code:'yearMin', reason:'Available from 860.' });
    expect(result.homeEarly).toBe(true);
    expect(result.noRecord).toBe('tech');
    expect(result.noRecordCreated).toBe(false);
    expect(result.unheld).toBe('tech');

    const detail = await page.evaluate(function () {
      FB.ui.showTechDetail('plate_armor');
      return document.getElementById('genmodal').textContent;
    });
    expect(detail).toContain('Marsh Cloak');
  });

test('a scope reads titles, faith, inherited culture and the holder’s learning',
  async function ({ page }, testInfo) {
    await openGameWithMods(page, testInfo, MOD);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, id = 'e2e_chapel_knife';
      const london = s.population.counties.london.identity, paris = s.population.counties.paris.identity;
      const realm = FB.techRealmId(s, FB.settlementCountyHolder(s, 'paris'));
      function check(pid) { return FB.itemAvailability(s, id, pid); }
      const out = { england:check('london').ready, toledo:check('toledo') };
      const faith = london.religion;
      london.religion = 'sunni';
      out.otherFaith = check('london').code;
      london.religion = faith;
      s.date.year = 901;
      out.ended = check('london');
      s.date.year = 867;
      out.unlearned = check('paris');
      FB.realmTechRecord(s, realm).completed.push('plate_armor');
      out.learned = check('paris').ready;
      out.derivedKnown = FB.cultureExists('alamannic', s);
      paris.culture = 'alamannic';
      out.derived = check('paris').ready;
      paris.culture = 'norse';
      out.otherCulture = check('paris').ready;
      paris.culture = 'frankish';
      s.realms[realm].techTraditions = ['islamic'];
      out.otherLearning = check('paris').ready;
      return out;
    });
    expect(result.england).toBe(true);
    expect(result.toledo).toMatchObject({ ready:false, code:'kingdoms', reason:'Not made in this region.' });
    expect(result.otherFaith).toBe('religionGroups');
    expect(result.ended).toMatchObject({ ready:false, code:'yearMax', reason:'No longer made after 900.' });
    expect(result.unlearned).toMatchObject({ ready:false, code:'tech', missing:['plate_armor'] });
    expect(result.learned).toBe(true);
    expect(result.derivedKnown).toBe(true);
    expect(result.derived).toBe(true);
    expect(result.otherCulture).toBe(false);
    expect(result.otherLearning).toBe(false);
  });

test('a 451 campaign that reaches 1205 stocks Knightly Mail where its rules pass',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const result = await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        // The hidden review date is opened for this isolated page only.
        FBDATA.bookmarks['451'].hidden = false;
        FB.activateBookmark('451', null, function (error) {
          if (error) { reject(error); return; }
          const all = FBDATA.items;
          try {
            FB.game.pending = { bookmarkId:'451', seed:'ITEM-PRODUCTION-451' };
            if (FB.game.startObserve() === false) throw new Error('The start was rejected.');
            FB.game.setPaused(true);
            const s = FB.state, id = 'knightly_mail';
            const pid = FB.world.provs.filter(function (province) {
              return !province.wasteland && FB.settlementCountyHolder(s, province.id);
            })[0].id;
            const record = FB.realmTechRecord(s, FB.settlementCountyHolder(s, pid));
            const identity = s.population.counties[pid].identity;
            identity.culture = 'frankish';
            const out = { start:s.start.id, opening:s.date.year, era:FB.campaignEra(s) };
            record.completed = record.completed.filter(function (tech) { return tech !== 'mail_hauberks'; });
            s.date.year = 1205;
            out.unlearned = FB.itemAvailability(s, id, pid).code;
            record.completed.push('mail_hauberks');
            out.made = FB.itemAvailability(s, id, pid, 1);
            out.pid = pid;
            s.date.year = 1199;
            out.early = FB.itemAvailability(s, id, pid).reason;
            s.date.year = 1205;
            FBDATA.items = { knightly_mail:all.knightly_mail };
            out.stock = FB.shopStock(s, pid, 'town').offers.map(function (offer) {
              return FB.resolveItem(s, offer.ref).defId;
            });
            FBDATA.items = all;
            identity.culture = 'finnic';
            out.foreign = FB.itemAvailability(s, id, pid).reason;
            resolve(out);
          } catch (failure) { reject(failure); } finally { FBDATA.items = all; }
        });
      });
    });
    expect(result).toMatchObject({ start:'451', opening:451, era:'late_antique',
      unlearned:'tech', made:{ ready:true, where:[result.pid] }, early:'Available from 1200.',
      stock:['knightly_mail'], foreign:'Not made in this region.' });
  });

test('bundled and imported madeIn lists are checked by the shared scope validator',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    // Before the dated sources load, a dated culture cannot be judged yet.
    const cold = await page.evaluate(function () {
      const def = Object.assign({}, FBDATA.items.padded_jack,
        { madeIn:[{ applicability:{ cultures:['hunnic_451'], kingdoms:['not_loaded_yet'] } }] });
      FBDATA.items.e2e_dated = def;
      const waiting = FB.validateItemPresentation();
      def.madeIn = [{ applicability:{ cultures:['hunnic_451'], eras:['missing_era'] } }];
      const era = FB.validateItemPresentation();
      delete FBDATA.items.e2e_dated;
      return { loaded:FB.bookmarkSources.datesLoaded(null), waiting:waiting, era:era };
    });
    expect(cold.loaded).toBe(false);
    expect(cold.waiting).toEqual([]);
    expect(cold.era).toHaveLength(1);
    expect(cold.era[0]).toContain('e2e_dated');

    await openGame(page, testInfo);
    const result = await page.evaluate(function (mod) {
      const before = JSON.stringify(FBDATA.items), rng = FB.getRngState();
      function faults(madeIn) {
        const candidate = JSON.parse(JSON.stringify(mod));
        candidate.items.e2e_marsh_cloak.madeIn = madeIn;
        const imported = FB.mods.validate(candidate).join(' ');
        FBDATA.items.e2e_bundled = Object.assign({}, FBDATA.items.padded_jack, { madeIn:madeIn });
        const bundled = FB.validateItemPresentation().join(' ');
        delete FBDATA.items.e2e_bundled;
        return [imported.indexOf('madeIn') >= 0, bundled.indexOf('madeIn') >= 0];
      }
      const added = JSON.parse(JSON.stringify(mod));
      added.cultures = { e2e_fenfolk:JSON.parse(JSON.stringify(FBDATA.cultures.english)) };
      added.cultures.e2e_fenfolk.name = 'Fenfolk';
      added.items.e2e_marsh_cloak.madeIn = [{ applicability:{ cultures:['e2e_fenfolk'] } }];
      return {
        shipped:FB.validateItemPresentation(),
        valid:FB.mods.validate(mod),
        sameMod:FB.mods.validate(added),
        dated:faults([{ applicability:{ cultures:['hunnic_451'] } }]),
        rejected:[null, [], {}, [null], [[]], [{ tech:'plate_armor' }], [{ requiresTech:[] }],
          [{ requiresTech:'missing_tech' }], [{ requiresTech:['plate_armor', 'plate_armor'] }],
          [{ applicability:null }], [{ applicability:{ unknown:true } }],
          [{ applicability:{ yearMin:901, yearMax:900 } }], [{ applicability:{ kingdoms:[] } }],
          [{ applicability:{ kingdoms:['missing_kingdom'] } }], [{ applicability:{ kingdoms:['k_england'] } }],
          [{ applicability:{ empires:['england'] } }], [{ applicability:{ religionGroups:['missing_faith'] } }],
          [{ applicability:{ countyIds:['london', 'london'] } }], [{}, { applicability:{ cultures:['missing'] } }]
        ].map(faults),
        // Buildings keep their own narrower set of lists.
        building:FB.validateBuildingData(Object.assign({}, FBDATA.buildings, {
          e2e_hall:Object.assign({}, FBDATA.buildings.windmill, { applicability:{ kingdoms:['england'] } })
        }), true).filter(function (fault) { return fault.indexOf('e2e_hall') >= 0; }),
        review:FBDATA.techImpactReviews.features.item_production_places.mode,
        pure:before === JSON.stringify(FBDATA.items) && rng === FB.getRngState()
      };
    }, MOD);
    expect(result.shipped).toEqual([]);
    expect(result.valid).toEqual([]);
    expect(result.sameMod).toEqual([]);
    expect(result.dated).toEqual([false, false]);
    expect(result.rejected).toEqual(Array(19).fill([true, true]));
    expect(result.building).toEqual(['Building e2e_hall applicability has unknown key kingdoms.']);
    expect(result.review).toBe('none');
    expect(result.pure).toBe(true);
  });
