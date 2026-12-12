'use strict';

const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
const { gameRoot, scanSource } = require('../support/source-literals');

const eventPackFiles = fs.readdirSync(path.join(gameRoot, 'data'))
  .filter(function (name) { return /^events_.*\.js$/.test(name); })
  .sort()
  .map(function (name) { return 'data/' + name; });

dependsOnRuntime(__filename, [
  'index.html',
  'js/lexicon.js',
  'js/i18n.js',
  'js/model.js',
  'js/station.js',
  'js/world.js',
  'js/events.js',
  'js/bookmark_sources.js',
  'js/main.js',
  'data/lexicons.js',
  'data/eras.js',
  'data/cultures.js',
  'data/political_institutions.js',
  'data/aristocratic_courts.js',
  'data/assembly_polities.js',
  'data/civic_profiles.js',
  'data/ecclesiastical_profiles.js',
  'data/mobile_confederations.js',
  'data/office_mandates.js',
  'data/bookmark_451_identities.js',
  'data/bookmark_451_presentation.js',
  'data/bookmark_451_composition.js',
  'data/bookmark_476_wider_identities.js',
  'data/bookmark_634_identities.js',
  'data/bookmark_634_courts.js',
  'data/bookmark_634.js',
  'data/bookmark_711_identities.js',
  'data/bookmark_1066_inhabited.js',
  'data/identities_1096.js',
  'data/bookmark_1096.js',
  'data/identities_1241.js',
  'data/bookmark_1241.js'
].concat(eventPackFiles));

const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');

const fixturePath = path.resolve(__dirname, '..', 'fixtures', 'event-term-coverage.json');
const TERM_LIKE = /\{[Tt]erm:[^}]*\}/g;
const TERM_VALID = /^\{[Tt]erm:([a-z][a-z0-9_]*)(?:\.(one|other|title))?\}$/;

function isPlainObject(value) {
  return !!value && Object.prototype.toString.call(value) === '[object Object]';
}

function readCoverageFixture() {
  return JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
}

function scanEventFilesForTerms() {
  const byTerm = {};
  const malformed = [];
  for (let i = 0; i < eventPackFiles.length; i++) {
    const relPath = eventPackFiles[i];
    const source = fs.readFileSync(path.join(gameRoot, relPath), 'utf8').replace(/\r\n/g, '\n');
    const scan = scanSource(source);
    for (let j = 0; j < scan.literals.length; j++) {
      const literal = scan.literals[j];
      TERM_LIKE.lastIndex = 0;
      let match;
      while ((match = TERM_LIKE.exec(literal.value)) !== null) {
        const parsed = TERM_VALID.exec(match[0]);
        if (!parsed) {
          malformed.push(relPath + ':' + literal.line + ': malformed term placeholder ' + match[0]);
          continue;
        }
        const termId = parsed[1];
        if (!byTerm[termId]) byTerm[termId] = [];
        if (byTerm[termId].indexOf(relPath) < 0) byTerm[termId].push(relPath);
      }
    }
  }
  const sorted = {};
  Object.keys(byTerm).sort().forEach(function (termId) {
    sorted[termId] = byTerm[termId].slice().sort();
  });
  return { byTerm:sorted, malformed:malformed };
}

function evaluateCoverageRatchet(report, fixture, baseTermSet) {
  const problems = [];
  if (!isPlainObject(fixture)) {
    problems.push('event-term-coverage fixture must be a JSON object');
    return { problems:problems };
  }
  if (!isPlainObject(fixture.counts)) {
    problems.push('event-term-coverage fixture counts must be an object');
    return { problems:problems };
  }

  const recordedCounts = fixture.counts;
  const recordedKeys = Object.keys(recordedCounts).sort();
  for (let i = 0; i < recordedKeys.length; i++) {
    const termId = recordedKeys[i];
    if (baseTermSet && !baseTermSet.has(termId)) {
      problems.push('fixture counts names unknown base term "' + termId + '"');
    }
    const ceiling = recordedCounts[termId];
    if (!Number.isInteger(ceiling) || ceiling < 0) {
      problems.push('fixture counts has invalid ceiling for "' + termId + '": ' + String(ceiling));
    }
  }

  const samplesByTerm = {};
  if (isPlainObject(report.samplesByTerm)) {
    Object.keys(report.samplesByTerm).forEach(function (termId) {
      samplesByTerm[termId] = report.samplesByTerm[termId].slice(0, 3);
    });
  }
  const fallbacks = Array.isArray(report.fallbacks) ? report.fallbacks : [];
  for (let i = 0; i < fallbacks.length; i++) {
    const row = fallbacks[i];
    if (!samplesByTerm[row.term]) samplesByTerm[row.term] = [];
    if (samplesByTerm[row.term].length < 3) {
      samplesByTerm[row.term].push(
        row.context.era + '/' + row.context.government + '/' + row.context.faithFamily +
        ' (' + row.context.faith + ') -> "' + row.word + '"'
      );
    }
  }

  const terms = Array.isArray(report.evaluatedTerms)
    ? report.evaluatedTerms
    : Object.keys(report.counts || {}).sort();
  for (let i = 0; i < terms.length; i++) {
    const termId = terms[i];
    const actual = (report.counts && report.counts[termId]) || 0;
    const hasRecorded = Object.prototype.hasOwnProperty.call(recordedCounts, termId);
    const ceiling = hasRecorded ? recordedCounts[termId] : 0;
    if (Number.isInteger(ceiling) && ceiling >= 0 && actual > ceiling) {
      const sampleText = samplesByTerm[termId] && samplesByTerm[termId].length
        ? ' (sample: ' + samplesByTerm[termId].join('; ') + ')'
        : '';
      problems.push(
        'term "' + termId + '" fallback count rose: ' +
        String(ceiling) + ' -> ' + String(actual) + sampleText
      );
    }
  }

  return { problems:problems };
}

async function runBrowserCoverage(page, fileTerms, options) {
  const payload = await page.evaluate(function (args) {
    const own = function (obj, key) {
      return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
    };
    const plain = function (obj) {
      return !!obj && typeof obj === 'object' && !Array.isArray(obj);
    };
    const termLike = /\{[Tt]erm:[^}]*\}/g;
    const termValid = /^\{[Tt]erm:([a-z][a-z0-9_]*)(?:\.(one|other|title))?\}$/;

    function collectTermsFromValue(value, eventId, target, malformed) {
      if (typeof value === 'string') {
        termLike.lastIndex = 0;
        let match;
        while ((match = termLike.exec(value)) !== null) {
          const parsed = termValid.exec(match[0]);
          if (!parsed) {
            malformed.push(eventId + ': malformed term placeholder ' + match[0]);
            continue;
          }
          const id = parsed[1];
          if (!target[id]) target[id] = [];
          if (target[id].indexOf(eventId) < 0) target[id].push(eventId);
        }
        return;
      }
      if (!plain(value)) return;
      if (own(value, 'forms')) {
        collectTermsFromValue(value.forms, eventId, target, malformed);
        return;
      }
      if (own(value, 'select') && plain(value.cases)) {
        Object.keys(value.cases).forEach(function (caseKey) {
          collectTermsFromValue(value.cases[caseKey], eventId, target, malformed);
        });
        return;
      }
      if (typeof value.text === 'string') {
        collectTermsFromValue(value.text, eventId, target, malformed);
        return;
      }
      Object.keys(value).forEach(function (key) {
        if (key === 'select' || key === 'param') return;
        collectTermsFromValue(value[key], eventId, target, malformed);
      });
    }

    function collectTermsFromEvents(events) {
      const byTerm = {};
      const malformed = [];
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (!plain(ev)) continue;
        const evId = typeof ev.id === 'string' && ev.id ? ev.id : '<unnamed:' + i + '>';
        collectTermsFromValue(ev.title, evId, byTerm, malformed);
        collectTermsFromValue(ev.text, evId, byTerm, malformed);
        collectTermsFromValue(ev.desc, evId, byTerm, malformed);
        collectTermsFromValue(ev.worldNews, evId, byTerm, malformed);
        if (plain(ev.effects)) {
          collectTermsFromValue(ev.effects.log, evId, byTerm, malformed);
        }
        const options = Array.isArray(ev.options) ? ev.options : [];
        for (let oi = 0; oi < options.length; oi++) {
          const opt = options[oi];
          if (!plain(opt)) continue;
          collectTermsFromValue(opt.label, evId, byTerm, malformed);
          collectTermsFromValue(opt.desc, evId, byTerm, malformed);
          collectTermsFromValue(opt.text, evId, byTerm, malformed);
          if (plain(opt.effects)) {
            collectTermsFromValue(opt.effects.log, evId, byTerm, malformed);
          }
          if (plain(opt.success)) {
            collectTermsFromValue(opt.success.text, evId, byTerm, malformed);
            if (plain(opt.success.effects)) {
              collectTermsFromValue(opt.success.effects.log, evId, byTerm, malformed);
            }
          }
          if (plain(opt.failure)) {
            collectTermsFromValue(opt.failure.text, evId, byTerm, malformed);
            if (plain(opt.failure.effects)) {
              collectTermsFromValue(opt.failure.effects.log, evId, byTerm, malformed);
            }
          }
        }
      }
      const sorted = {};
      Object.keys(byTerm).sort().forEach(function (id) {
        sorted[id] = byTerm[id].slice().sort();
      });
      return { byTerm:sorted, malformed:malformed };
    }

    function buildRepresentativeFaithFamilies() {
      const religions = FBDATA.religions || {};
      const allIds = Object.keys(religions).sort();
      const byFamily = {};
      for (let i = 0; i < allIds.length; i++) {
        const id = allIds[i];
        const family = FB.faithGroup(id, null);
        if (!byFamily[family]) byFamily[family] = [];
        byFamily[family].push(id);
      }
      const defaults = FBDATA.faithDefaults || {};
      const preferredDefaults = [];
      if (typeof defaults.religion === 'string') preferredDefaults.push(defaults.religion);
      if (plain(defaults.offices)) {
        Object.keys(defaults.offices).sort().forEach(function (officeKey) {
          const fid = defaults.offices[officeKey];
          if (typeof fid === 'string' && preferredDefaults.indexOf(fid) < 0) {
            preferredDefaults.push(fid);
          }
        });
      }

      const families = Object.keys(byFamily).sort();
      const out = [];
      for (let i = 0; i < families.length; i++) {
        const family = families[i];
        const members = byFamily[family];
        let picked = null;
        if (religions[family] && religions[family].assignable !== false) {
          picked = family;
        }
        if (!picked) {
          for (let j = 0; j < preferredDefaults.length; j++) {
            const candidate = preferredDefaults[j];
            if (members.indexOf(candidate) >= 0 && religions[candidate] &&
                religions[candidate].assignable !== false) {
              picked = candidate;
              break;
            }
          }
        }
        if (!picked) {
          const directUniversal = members.filter(function (id) {
            const def = religions[id];
            if (!def || def.assignable === false) return false;
            const parent = def.parent || def.group || null;
            const hasBookmarkRestriction = !!(def.availability &&
              Array.isArray(def.availability.bookmarkIds) &&
              def.availability.bookmarkIds.length > 0);
            return parent === family && !hasBookmarkRestriction;
          });
          if (directUniversal.length) picked = directUniversal[0];
        }
        if (!picked) {
          const assignable = members.filter(function (id) {
            return religions[id] && religions[id].assignable !== false;
          });
          if (assignable.length) picked = assignable[0];
        }
        if (!picked) picked = members[0];
        out.push({ family:family, faith:picked });
      }
      return out;
    }

    function evaluateMatrix(termsToCheck, usedEventTerms) {
      const eras = Object.keys(FBDATA.eras || {}).sort();
      const governments = Object.keys(FBDATA.governmentForms || {}).sort().concat(['none']);
      const faithFamilies = buildRepresentativeFaithFamilies();
      const counts = {};
      const byTerm = {};
      const samplesByTerm = {};
      for (let i = 0; i < termsToCheck.length; i++) {
        const termId = termsToCheck[i];
        counts[termId] = 0;
        byTerm[termId] = {
          usedInEvents:own(usedEventTerms, termId),
          count:0,
          word:null,
          eras:[],
          faithFamilies:[],
          governments:[]
        };
        samplesByTerm[termId] = [];
      }
      const fallbacks = [];
      const contextMismatches = [];
      let totalContexts = 0;
      let nonBaselineContexts = 0;

      const rngBefore = FB.getRngState();
      const uidBefore = FB.getUidCounter();

      for (let ei = 0; ei < eras.length; ei++) {
        const era = eras[ei];
        for (let gi = 0; gi < governments.length; gi++) {
          const government = governments[gi];
          const state = {
            start:{ era:era },
            realms:{ probe:{ id:'probe', alive:true, rank:1 } },
            authority:{
              governments:government === 'none' ? {} : { probe:{ formId:government } }
            }
          };
          for (let fi = 0; fi < faithFamilies.length; fi++) {
            const fam = faithFamilies[fi];
            const ctx = government === 'none'
              ? { viewer:null, faith:fam.faith }
              : { viewer:null, realm:'probe', faith:fam.faith };
            const resolvedCtx = FB.lexicon.context(state, ctx);
            const expectedGov = government === 'none' ? null : government;
            if (resolvedCtx.era !== era ||
                resolvedCtx.government !== expectedGov ||
                !Array.isArray(resolvedCtx.faith) || resolvedCtx.faith[0] !== fam.faith ||
                resolvedCtx.culture !== null) {
              contextMismatches.push(
                era + '/' + government + '/' + fam.family + ': got ' + JSON.stringify(resolvedCtx)
              );
            }
            totalContexts++;
            const isNonBaseline = era !== 'high_medieval' || fam.family !== 'christian';
            if (isNonBaseline) nonBaselineContexts++;

            for (let ti = 0; ti < termsToCheck.length; ti++) {
              const termId = termsToCheck[ti];
              const found = FB.lexicon.find(state, termId, ctx);
              const word = FB.term(state, termId, ctx);
              if (isNonBaseline && found && found.source === 'base') {
                counts[termId] = (counts[termId] || 0) + 1;
                const summary = byTerm[termId];
                summary.count = counts[termId];
                if (summary.word === null) summary.word = word;
                if (summary.eras.indexOf(era) < 0) summary.eras.push(era);
                if (summary.faithFamilies.indexOf(fam.family) < 0) summary.faithFamilies.push(fam.family);
                if (summary.governments.indexOf(government) < 0) summary.governments.push(government);
                if (samplesByTerm[termId].length < 3) {
                  samplesByTerm[termId].push(
                    era + '/' + government + '/' + fam.family +
                    ' (' + fam.faith + ') -> "' + word + '"'
                  );
                }
                if (summary.usedInEvents) {
                  fallbacks.push({
                    term:termId,
                    context:{
                      era:era,
                      government:government,
                      faithFamily:fam.family,
                      faith:fam.faith
                    },
                    word:word
                  });
                }
              }
            }
          }
        }
      }

      const pure = rngBefore === FB.getRngState() && uidBefore === FB.getUidCounter();
      return {
        eras:eras,
        governments:governments,
        faithFamilies:faithFamilies,
        totalContexts:totalContexts,
        nonBaselineContexts:nonBaselineContexts,
        evaluatedTerms:termsToCheck,
        counts:counts,
        byTerm:byTerm,
        samplesByTerm:samplesByTerm,
        fallbacks:fallbacks,
        contextMismatches:contextMismatches,
        pure:pure
      };
    }

    const opts = args.options || {};
    const savedLexicons = FBDATA.lexicons;
    const savedEventsLength = (FBDATA.events || []).length;
    try {
      if (opts.stageUnlayered || opts.stageLayered) {
        FBDATA.lexicons = JSON.parse(JSON.stringify(savedLexicons));
      }
      if (opts.stageUnlayered) {
        FBDATA.lexicons.base.terms[opts.stageUnlayered.id] = {
          one:opts.stageUnlayered.one,
          other:opts.stageUnlayered.other
        };
        FBDATA.events.push({
          id:'staged_term_coverage_probe',
          title:'The {term:' + opts.stageUnlayered.id + '} speaks',
          text:'Meet the {Term:' + opts.stageUnlayered.id + '.other}.',
          options:[{ label:'Answer the {term:' + opts.stageUnlayered.id + '}' }]
        });
        FB.lexicon.reset();
      }
      if (opts.stageLayered) {
        FBDATA.lexicons.base.terms[opts.stageLayered.id] = {
          one:opts.stageLayered.one,
          other:opts.stageLayered.other
        };
        if (opts.stageLayered.withLateAntique) {
          FBDATA.lexicons.eras.late_antique.terms[opts.stageLayered.id] = {
            one:opts.stageLayered.lateOne,
            other:opts.stageLayered.lateOther
          };
        }
        FBDATA.events.push({
          id:'staged_layered_term_probe',
          title:'The {term:' + opts.stageLayered.id + '} waits',
          text:'Consult the {term:' + opts.stageLayered.id + '}.',
          options:[]
        });
        FB.lexicon.reset();
      }

      const liveCollected = collectTermsFromEvents(FBDATA.events || []);
      const usedEventTerms = {};
      const unionEventIds = new Set(
        Object.keys(args.fileTerms || {}).concat(Object.keys(liveCollected.byTerm))
      );
      Array.from(unionEventIds).sort().forEach(function (termId) {
        usedEventTerms[termId] = {
          files:(args.fileTerms && args.fileTerms[termId]) || [],
          events:liveCollected.byTerm[termId] || []
        };
      });

      const baseTerms = Object.keys((FBDATA.lexicons && FBDATA.lexicons.base && FBDATA.lexicons.base.terms) || {}).sort();
      const baseSet = new Set(baseTerms);
      const unknownEventTerms = Object.keys(usedEventTerms).filter(function (id) {
        return !baseSet.has(id);
      });

      let termsToCheck;
      if (Array.isArray(opts.onlyTerms) && opts.onlyTerms.length) {
        termsToCheck = opts.onlyTerms.slice().sort();
      } else {
        termsToCheck = Array.from(new Set(baseTerms.concat(Object.keys(usedEventTerms)))).sort();
      }

      const matrix = evaluateMatrix(termsToCheck, usedEventTerms);
      let syntheticExtract = null;
      if (opts.checkSyntheticExtract) {
        syntheticExtract = collectTermsFromEvents([
          {
            id:'synthetic_display_probe',
            trigger:{ flags:['{term:ignored_trigger_term}'] },
            title:{ forms:{ select:'value', param:'era', cases:{
              late_antique:'A {term:county} assembly',
              other:'A {Term:vassal.other} hall'
            } } },
            text:{
              default:'The {term:cleric} visits the {term:temple}.',
              muslim:'The {term:cleric} speaks of {term:tithe.title}.'
            },
            desc:'Note the {term:parish}.',
            worldNews:'Word reaches the {term:faith_head}.',
            effects:{ log:'Logged {term:liege}.' },
            options:[
              {
                label:'Petition {term:baron}',
                desc:'Review {term:fief}',
                text:'Answer {term:manor}',
                effects:{ log:'Paid {term:tallage}.' },
                success:{
                  text:'The {term:abbot} consents.',
                  effects:{ log:'Recorded {term:monastic.other}.' }
                },
                failure:{
                  text:'The {term:sheriff} objects.',
                  effects:{ log:'Fined a {term:minor_coin}.' }
                }
              }
            ]
          }
        ]);
      }

      return JSON.stringify({
        baseTerms:baseTerms,
        usedEventTerms:usedEventTerms,
        unknownEventTerms:unknownEventTerms,
        liveMalformed:liveCollected.malformed,
        syntheticExtract:syntheticExtract,
        report:matrix
      });
    } finally {
      FBDATA.lexicons = savedLexicons;
      if (FBDATA.events && FBDATA.events.length > savedEventsLength) {
        FBDATA.events.length = savedEventsLength;
      }
      FB.lexicon.reset();
    }
  }, { fileTerms:fileTerms, options:options || {} });

  return JSON.parse(payload);
}

test('event lexicon terms stay within per-term fallback ceilings across eras, governments and faiths',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Event term coverage reads data/events_*.js in Node and needs one browser target.');

    const fileScan = scanEventFilesForTerms();
    expect(eventPackFiles.length).toBeGreaterThanOrEqual(30);
    expect(fileScan.malformed).toEqual([]);
    // "judge" is plain prose; the exile and church porch scenes name base terms.
    expect(fileScan.byTerm.judge).toBeUndefined();
    expect(fileScan.byTerm.abbot).toContain('data/events_common.js');
    expect(fileScan.byTerm.temple).toContain('data/events_settlements.js');

    await openGame(page, testInfo);
    const data = await runBrowserCoverage(page, fileScan.byTerm);
    const report = data.report;

    expect(data.liveMalformed).toEqual([]);
    expect(data.unknownEventTerms).toEqual([]);
    expect(report.eras).toEqual(['early_medieval', 'high_medieval', 'late_antique']);
    expect(report.governments).toContain('none');
    expect(report.governments.length).toBeGreaterThanOrEqual(15);
    expect(report.faithFamilies.length).toBeGreaterThanOrEqual(6);
    expect(report.contextMismatches).toEqual([]);
    expect(report.pure).toBe(true);
    expect(Object.keys(data.usedEventTerms)).toContain('county');

    const fullAttachment = {
      eras:report.eras,
      governments:report.governments,
      faithFamilies:report.faithFamilies,
      totalContexts:report.totalContexts,
      nonBaselineContexts:report.nonBaselineContexts,
      eventFiles:eventPackFiles,
      usedEventTerms:data.usedEventTerms,
      counts:report.counts,
      byTerm:report.byTerm,
      fallbacks:report.fallbacks
    };
    const attachmentBody = JSON.stringify(fullAttachment, null, 2);
    await testInfo.attach('event-term-coverage', {
      body:attachmentBody,
      contentType:'application/json'
    });

    expect(report.fallbacks.length).toBeGreaterThan(0);
    const sampleRow = report.fallbacks[0];
    expect(typeof sampleRow.term).toBe('string');
    expect(sampleRow.context).toEqual(expect.objectContaining({
      era:expect.any(String),
      government:expect.any(String),
      faithFamily:expect.any(String),
      faith:expect.any(String)
    }));
    expect(typeof sampleRow.word).toBe('string');
    expect(sampleRow.word.length).toBeGreaterThan(0);

    const invalidBaselineRows = report.fallbacks.filter(function (row) {
      return row.context.era === 'high_medieval' && row.context.faithFamily === 'christian';
    });
    expect(invalidBaselineRows).toEqual([]);

    const totalFallbacks = report.fallbacks.length;
    testInfo.annotations.push({
      type:'event term coverage',
      description:
        String(report.evaluatedTerms.length) + ' terms (' +
        String(Object.keys(data.usedEventTerms).length) + ' in events), ' +
        String(report.eras.length) + ' eras x ' +
        String(report.governments.length) + ' governments x ' +
        String(report.faithFamilies.length) + ' faith families = ' +
        String(report.totalContexts) + ' contexts (' +
        String(report.nonBaselineContexts) + ' non-baseline), ' +
        String(totalFallbacks) + ' fallbacks, ' +
        String(attachmentBody.length) + ' attachment bytes'
    });

    const fixture = readCoverageFixture();
    const evaluation = evaluateCoverageRatchet(report, fixture, new Set(data.baseTerms));
    expect(
      evaluation.problems,
      evaluation.problems.join('\n') + '\nMeasured counts:\n' + JSON.stringify(report.counts)
    ).toEqual([]);
  });

test('staged term with no layers or removed layer raises fallback count and fails the ratchet',
  async function ({ page }, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Staged term coverage regression check runs once.');

    await openGame(page, testInfo);
    const fixture = readCoverageFixture();

    const stagedUnlayered = await runBrowserCoverage(page, {}, {
      stageUnlayered:{ id:'staged_unlayered_term', one:'staged-word', other:'staged-words' },
      onlyTerms:['staged_unlayered_term'],
      checkSyntheticExtract:true
    });

    expect(stagedUnlayered.liveMalformed).toEqual([]);
    expect(stagedUnlayered.unknownEventTerms).toEqual([]);
    expect(Object.keys(stagedUnlayered.usedEventTerms)).toContain('staged_unlayered_term');
    expect(stagedUnlayered.usedEventTerms.staged_unlayered_term.events).toEqual([
      'staged_term_coverage_probe'
    ]);

    const unlayeredReport = stagedUnlayered.report;
    expect(unlayeredReport.pure).toBe(true);
    expect(unlayeredReport.contextMismatches).toEqual([]);
    expect(unlayeredReport.counts.staged_unlayered_term).toBe(unlayeredReport.nonBaselineContexts);
    expect(unlayeredReport.fallbacks.length).toBe(unlayeredReport.nonBaselineContexts);
    expect(unlayeredReport.fallbacks.every(function (row) {
      return row.term === 'staged_unlayered_term' &&
        row.word === 'staged-word' &&
        (row.context.era !== 'high_medieval' || row.context.faithFamily !== 'christian');
    })).toBe(true);

    const unlayeredEval = evaluateCoverageRatchet(
      unlayeredReport,
      fixture,
      new Set(stagedUnlayered.baseTerms)
    );
    expect(unlayeredEval.problems.length).toBe(1);
    expect(unlayeredEval.problems[0]).toContain(
      'term "staged_unlayered_term" fallback count rose: 0 -> ' +
      String(unlayeredReport.nonBaselineContexts)
    );
    expect(unlayeredEval.problems[0]).toContain('-> "staged-word"');

    const withLayer = await runBrowserCoverage(page, {}, {
      stageLayered:{
        id:'staged_layered_term',
        one:'medieval-word',
        other:'medieval-words',
        withLateAntique:true,
        lateOne:'antique-word',
        lateOther:'antique-words'
      },
      onlyTerms:['staged_layered_term']
    });
    const withoutLayer = await runBrowserCoverage(page, {}, {
      stageLayered:{
        id:'staged_layered_term',
        one:'medieval-word',
        other:'medieval-words',
        withLateAntique:false
      },
      onlyTerms:['staged_layered_term']
    });

    const lateContextCount =
      withLayer.report.governments.length * withLayer.report.faithFamilies.length;
    expect(withLayer.report.counts.staged_layered_term).toBe(
      withoutLayer.report.nonBaselineContexts - lateContextCount
    );
    expect(withoutLayer.report.counts.staged_layered_term).toBe(
      withoutLayer.report.nonBaselineContexts
    );

    const layeredFixture = { counts:{ staged_layered_term:withLayer.report.counts.staged_layered_term } };
    expect(
      evaluateCoverageRatchet(withLayer.report, layeredFixture, new Set(withLayer.baseTerms)).problems
    ).toEqual([]);
    const droppedLayerEval = evaluateCoverageRatchet(
      withoutLayer.report,
      layeredFixture,
      new Set(withoutLayer.baseTerms)
    );
    expect(droppedLayerEval.problems.length).toBe(1);
    expect(droppedLayerEval.problems[0]).toContain(
      'term "staged_layered_term" fallback count rose: ' +
      String(withLayer.report.counts.staged_layered_term) + ' -> ' +
      String(withoutLayer.report.counts.staged_layered_term)
    );

    const badFixtureEval = evaluateCoverageRatchet(
      withLayer.report,
      { counts:{ unknown_fixture_term:1, staged_layered_term:-1 } },
      new Set(withLayer.baseTerms)
    );
    expect(badFixtureEval.problems).toContain(
      'fixture counts names unknown base term "unknown_fixture_term"'
    );
    expect(badFixtureEval.problems).toContain(
      'fixture counts has invalid ceiling for "staged_layered_term": -1'
    );

    expect(Object.keys(stagedUnlayered.syntheticExtract.byTerm)).toEqual([
      'abbot', 'baron', 'cleric', 'county', 'faith_head', 'fief', 'liege', 'manor',
      'minor_coin', 'monastic', 'parish', 'sheriff', 'tallage', 'temple', 'tithe', 'vassal'
    ]);
    expect(stagedUnlayered.syntheticExtract.malformed).toEqual([]);
  });
