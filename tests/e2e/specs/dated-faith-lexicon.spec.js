'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/lexicon.js', 'js/bookmark_sources.js', 'js/mods.js', 'js/world.js', 'js/model.js', 'js/events.js',
  'data/lexicons.js', 'data/cultures.js', 'data/bookmark_manifest.js', 'data/bookmark_sources.js',
  'data/bookmark_451_identities.js', 'data/bookmark_451_presentation.js', 'data/bookmark_451_composition.js',
  'data/bookmark_476_wider_identities.js', 'data/bookmark_711_identities.js',
  'data/bookmark_1066_inhabited.js', 'data/identities_1096.js', 'data/bookmark_1096.js',
  'data/identities_1241.js', 'data/bookmark_1241.js',
  'data/events_world.js', 'data/events_travel.js', 'data/events_paths.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle, openGame } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

const SHARED_FAITHS = ['germanic_pagan', 'berber_traditional', 'jain', 'muslim', 'pagan',
  'zoroastrian', 'jewish', 'samaritan'];
const HUNNIC = 'hunnic_court_practices_451';

/* The words that differ between local traditions: farm animal, wedding gift,
   quarry and drink. Their ritual words are the same. */
const LOCAL = {
  insular_traditional_476:['cow', 'calf', 'stag', 'ale'],
  finnic_traditional_476:['cow', 'calf', 'elk', 'ale'],
  woodland_traditional_476:['cow', 'calf', 'elk', 'mead'],
  steppe_traditional_476:['mare', 'foal', 'stag', 'mare’s milk'],
  caucasian_traditional_476:['ewe', 'lamb', 'stag', 'wine'],
  nile_traditional_476:['cow', 'calf', 'antelope', 'beer'],
  horn_traditional_476:['cow', 'goat', 'antelope', 'beer'],
  arabian_traditional_476:['ewe', 'lamb', 'oryx', 'milk'],
  iranian_traditional_476:['ewe', 'lamb', 'stag', 'wine'],
  sogdian_traditional_476:['ewe', 'lamb', 'stag', 'wine'],
  sahel_traditional_476:['cow', 'goat', 'antelope', 'beer'],
  ghana_local_practice_1066:['cow', 'goat', 'antelope', 'beer'],
  ghana_local_practice_1096:['cow', 'goat', 'antelope', 'beer'],
  sahel_local_practice_1241:['cow', 'goat', 'antelope', 'beer'],
  niger_traditional_1066:['cow', 'goat', 'antelope', 'beer'],
  niger_traditional_1096:['cow', 'goat', 'antelope', 'beer'],
  hunnic_court_practices_451:['mare', 'foal', 'stag', 'mead']
};
const LIVING_TERMS = ['farm_sow', 'wedding_livestock', 'hunt_quarry', 'hospitality_drink'];
const RITUAL_TERMS = ['altar', 'clergy', 'pilgrimage', 'pulpit', 'sacred_emblem', 'abbot', 'faith_head'];
const LOCAL_RITUAL = ['offering place', 'ritual keepers', 'sacred journey', 'speaking place',
  'sacred image', 'ritual keeper', 'ritual elders'];
const BUDDHIST = ['shrine', 'monastics', 'pilgrimage', 'teaching seat', 'Buddha image', 'abbot',
  'senior monastics', 'cow', 'calf', 'stag', 'buttermilk'];
const HINDU = ['shrine', 'priests', 'pilgrimage', 'recitation platform', 'sacred image', 'senior priest',
  'temple elders', 'cow', 'cow', 'stag', 'buttermilk'];

function setupReport(page, id) {
  return page.evaluate(function (id) {
    const report = FB.bookmarkSources.prepareSetup(id);
    return { published:report.published, faults:FB.validateBookmark(FB.bookmark(id)),
      lexicon:FB.lexicon.validate(), layer:Object.keys(FBDATA.lexicons.faiths),
      registered:Object.keys(FBDATA.faithLexicons),
      unpublished:Object.keys(FBDATA.faithLexicons).filter(function (faith) { return !FBDATA.religions[faith]; }) };
  }, id);
}

test('867 stays valid before and after another date registers words with its faith',
  async function ({ page }, testInfo) {
    await openTitle(page, testInfo);
    const boot = await setupReport(page, '867');
    expect(boot).toMatchObject({ published:true, faults:[], lexicon:[], layer:SHARED_FAITHS });
    // These faiths belong to dates whose sources have not loaded.
    expect(boot.unpublished).toEqual(expect.arrayContaining(
      ['ghana_local_practice_1096', 'niger_traditional_1096', 'sahel_local_practice_1241']));
    expect(boot.registered).not.toContain(HUNNIC);

    await page.evaluate(function () {
      return new Promise(function (resolve, reject) {
        FB.bookmarkSources.loadDates(['451'], function (error) { if (error) reject(error); else resolve(); });
      });
    });
    const dated = await setupReport(page, '451');
    expect(dated).toMatchObject({ published:true, faults:[], lexicon:[], layer:SHARED_FAITHS });
    expect(dated.registered).toContain(HUNNIC);
    expect(dated.unpublished).not.toContain(HUNNIC);
    expect(await page.evaluate(function (faith) {
      const ctx = { viewer:null, faith:faith };
      return [FB.term(null, 'altar', ctx), FB.lexicon.find(null, 'altar', ctx).source,
        Object.keys(FBDATA.bookmarkLexicons451)];
    }, HUNNIC)).toEqual(['offering place', 'faiths.' + HUNNIC, []]);

    const again = await setupReport(page, '867');
    expect(again).toMatchObject({ published:true, faults:[], lexicon:[], layer:SHARED_FAITHS });
    expect(again.unpublished).toContain(HUNNIC);
  });

test('every dated Buddhist, Hindu and local faith reads its own words in complete content',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    const faiths = Object.keys(LOCAL).concat(['buddhist_476', 'buddhist_711', 'brahmanical_476', 'hindu_711']);
    const result = await page.evaluate(function (input) {
      const rng = FB.getRngState(), uid = FB.getUidCounter();
      const words = {}, base = [];
      input.faiths.forEach(function (faith) {
        words[faith] = input.terms.map(function (term) {
          const ctx = { viewer:null, faith:faith };
          if (FB.lexicon.find(null, term, ctx).source === 'base') base.push(faith + '.' + term);
          return FB.term(null, term, ctx);
        });
      });
      function read(term, faith, sex) { return FB.term(null, term, { viewer:null, faith:faith, sex:sex }); }
      return { words:words, base:base, errors:FB.lexicon.validate(),
        registered:Object.keys(FBDATA.faithLexicons).sort(),
        unpublished:Object.keys(FBDATA.faithLexicons).filter(function (id) { return !FBDATA.religions[id]; }),
        abbess:read('abbot', 'buddhist_476', 'f'),
        nigerAltar:FB.lexicon.find(null, 'altar', { viewer:null, faith:'niger_traditional_1096' }).source,
        others:[read('altar', 'catholic'), read('pulpit', 'catholic'), read('altar', 'sunni'),
          read('altar', 'norse_pagan'), read('farm_sow', 'norse_pagan')],
        pure:rng === FB.getRngState() && uid === FB.getUidCounter() };
    }, { faiths:faiths, terms:RITUAL_TERMS.concat(LIVING_TERMS) });

    const expected = { buddhist_476:BUDDHIST, buddhist_711:BUDDHIST, brahmanical_476:HINDU, hindu_711:HINDU };
    Object.keys(LOCAL).forEach(function (id) { expected[id] = LOCAL_RITUAL.concat(LOCAL[id]); });
    expect(result.words).toEqual(expected);
    expect(result.base).toEqual([]);
    expect(result.errors).toEqual([]);
    // A misspelled or retired faith id would stay here unpublished.
    expect(result.unpublished).toEqual([]);
    expect(result.registered).toEqual(faiths.slice().sort());
    expect(result.abbess).toBe('abbess');
    expect(result.nigerAltar).toBe('faiths.pagan');
    expect(result.others).toEqual(['altar', 'pulpit', 'prayer hall', 'offering place', 'sow']);
    expect(result.pure).toBe(true);
  });

test('faith selectors keep Christian text and give dated faiths neutral text',
  async function ({ page }, testInfo) {
    await openGame(page, testInfo);
    await startDeterministicGame(page);
    const result = await page.evaluate(function () {
      const s = FB.state, me = s.chars[s.player.charId], saved = me.religion, out = {};
      function text(id, path) { return FB.eventText(s, me.id, FB.eventById(id), path, {}); }
      try {
        ['catholic', 'buddhist_476', 'hindu_711', 'sahel_traditional_476'].forEach(function (faith) {
          me.religion = faith;
          out[faith] = [text('pestilence_rages', 'options.2.desc'), text('pestilence_ends', 'title'),
            text('devastation_raiders', 'text').split(' from the next village')[0],
            text('frontier_work_faith', 'text').split('. Only you')[0].replace(/ in .+?, no /, ' in the waste, no '),
            text('heresy_whiff', 'options.1.desc'), text('heresy_whiff', 'options.1.failure.text')];
        });
      } finally { me.religion = saved; }
      return out;
    });
    function neutral(chapel) {
      return ['Somewhere the wailing is not heard. Perhaps.', 'The Wailing Falls Silent',
        'Smoke on the home road, and the alarm horn blowing',
        'There is no ' + chapel + ' in the waste, no fellow worshipper, no one to share the rites',
        'Brilliance could vindicate you — or bring a scholars’ rebuke down on you.',
        'You are made to retract the idea before the assembled scholars.'];
    }
    expect(result).toEqual({
      catholic:['Somewhere the bells are not ringing. Perhaps.', 'The Bells Fall Silent',
        'Smoke on the home road, and the church bell ringing backwards',
        'There is no chapel in the waste, no bell, no one to say the responses',
        'Brilliance could vindicate you — or put you barefoot in the snow.',
        'You are made to do public penance, barefoot in the snow.'],
      buddhist_476:neutral('temple'), hindu_711:neutral('temple'), sahel_traditional_476:neutral('shrine')
    });
  });
