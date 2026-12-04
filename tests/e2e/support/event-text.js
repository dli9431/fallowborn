'use strict';

/* Static text-only reader for v1 event packs under data/events_*.js.
   It tokenizes and parses FBDATA.events.push(...) object literals without
   importing, evaluating or executing any game script. */

const fs = require('fs');
const path = require('path');

const gameRoot = path.resolve(__dirname, '..', '..', '..');

const V1_EVENT_PACKS = [
  'common', 'noble', 'peasant', 'council', 'intrigue', 'politics', 'war',
  'world', 'travel', 'settlements', 'communities', 'tutorial', 'tournament',
  'parliament', 'paths', 'lifepaths', 'agency', 'artifacts'
];

const PERIOD_LITERAL_WORDS = [
  'liege', 'lieges', 'vassal', 'vassals', 'fief', 'fiefs', 'manor', 'manors',
  'serf', 'serfs', 'serfdom', 'parish', 'parishes', 'tithe', 'tithes',
  'pope', 'papal', 'bishop', 'bishops', 'abbot', 'abbess', 'abbey', 'abbeys',
  'knight', 'knights', 'baron', 'barons', 'herald', 'heralds', 'tourney',
  'joust', 'church', 'churches', 'priest', 'priests', 'monk', 'monks',
  'nun', 'nuns', 'plough', 'crusade', 'crusader', 'excommunicate',
  'excommunication', 'sheriff', 'reeve', 'parliament'
];

const PERIOD_WORD_SET = new Set(PERIOD_LITERAL_WORDS);
const PERIOD_WORD_SORTED = PERIOD_LITERAL_WORDS.slice().sort();
const PERIOD_WORD_RE = new RegExp(
  '\\b(?:' + PERIOD_LITERAL_WORDS.slice().sort(function (a, b) {
    return b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);
  }).join('|') + ')\\b',
  'gi'
);

const REGEX_AFTER_WORDS = new Set([
  'return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete',
  'void', 'throw', 'instanceof', 'yield'
]);
const REGEX_AFTER_PUNCT = '(,=:[!&|?{};+-*%<>~^';

function isPlainObject(value) {
  return !!value && Object.prototype.toString.call(value) === '[object Object]';
}

function isIdentStart(ch) {
  return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch) {
  return /[A-Za-z0-9_$]/.test(ch);
}

function decodeEscape(text, index) {
  const ch = text[index];
  const simple = { n:'\n', t:'\t', r:'\r', b:'\b', f:'\f', v:'\v', 0:'\0' };
  if (ch === 'x') {
    return { value:String.fromCharCode(parseInt(text.substr(index + 1, 2), 16)), length:3 };
  }
  if (ch === 'u' && text[index + 1] === '{') {
    const end = text.indexOf('}', index);
    return {
      value:String.fromCodePoint(parseInt(text.slice(index + 2, end), 16)),
      length:end - index + 1
    };
  }
  if (ch === 'u') {
    return { value:String.fromCharCode(parseInt(text.substr(index + 1, 4), 16)), length:5 };
  }
  if (Object.prototype.hasOwnProperty.call(simple, ch) &&
      !(ch === '0' && /[0-9]/.test(text[index + 1] || ''))) {
    return { value:simple[ch], length:1 };
  }
  if (ch === '\r' && text[index + 1] === '\n') return { value:'', length:2 };
  if (ch === '\n' || ch === '\r') return { value:'', length:1 };
  return { value:ch, length:1 };
}

function tokenizeEventSource(sourceText, fileLabel) {
  const text = String(sourceText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const label = fileLabel || '<source>';
  const tokens = [];
  let i = 0;
  let line = 1;
  let previous = '';
  const length = text.length;

  function regexAllowed() {
    if (!previous) return true;
    if (REGEX_AFTER_WORDS.has(previous)) return true;
    if (previous.length === 1 && REGEX_AFTER_PUNCT.indexOf(previous) >= 0) return true;
    return previous === '}';
  }

  while (i < length) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\f' || ch === '\v' || ch === '\uFEFF') {
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < length && text[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? length : end + 2;
      for (let j = i; j < stop; j++) {
        if (text[j] === '\n') line++;
      }
      i = stop;
      continue;
    }
    if (ch === '\'' || ch === '"') {
      const startLine = line;
      let value = '';
      let j = i + 1;
      let closed = false;
      while (j < length) {
        const c = text[j];
        if (c === '\\') {
          if (text[j + 1] === '\n') line++;
          const escaped = decodeEscape(text, j + 1);
          value += escaped.value;
          j += 1 + escaped.length;
          continue;
        }
        if (c === ch) {
          closed = true;
          j++;
          break;
        }
        if (c === '\n') break;
        value += c;
        j++;
      }
      if (!closed) {
        throw new Error(label + ':' + startLine + ': unterminated string literal');
      }
      tokens.push({ type:'string', value:value, line:startLine });
      previous = 'string';
      i = j;
      continue;
    }
    if (ch === '/' && regexAllowed()) {
      let j = i + 1;
      let inClass = false;
      while (j < length && text[j] !== '\n') {
        const c = text[j];
        if (c === '\\') {
          j += 2;
          continue;
        }
        if (c === '[') inClass = true;
        else if (c === ']') inClass = false;
        else if (c === '/' && !inClass) break;
        j++;
      }
      j++;
      while (j < length && /[a-z]/i.test(text[j])) j++;
      tokens.push({ type:'regex', value:text.slice(i, j), line:line });
      previous = 'regex';
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(next || ''))) {
      const startLine = line;
      let j = i;
      if (ch === '0' && (next === 'x' || next === 'X')) {
        j += 2;
        while (j < length && /[0-9a-fA-F]/.test(text[j])) j++;
      } else {
        while (j < length && /[0-9]/.test(text[j])) j++;
        if (text[j] === '.') {
          j++;
          while (j < length && /[0-9]/.test(text[j])) j++;
        }
        if (text[j] === 'e' || text[j] === 'E') {
          j++;
          if (text[j] === '+' || text[j] === '-') j++;
          while (j < length && /[0-9]/.test(text[j])) j++;
        }
      }
      const raw = text.slice(i, j);
      tokens.push({ type:'number', value:Number(raw), line:startLine });
      previous = 'number';
      i = j;
      continue;
    }
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < length && isIdentPart(text[j])) j++;
      const word = text.slice(i, j);
      tokens.push({ type:'ident', value:word, line:line });
      previous = word;
      i = j;
      continue;
    }
    tokens.push({ type:'punct', value:ch, line:line });
    previous = ch;
    i++;
  }

  return tokens;
}

function parseEventPackSource(sourceText, fileLabel) {
  const label = fileLabel || '<source>';
  const tokens = tokenizeEventSource(sourceText, label);
  const events = [];
  let pos = 0;

  function peek(offset) {
    return tokens[pos + (offset || 0)] || null;
  }

  function consume() {
    const tok = tokens[pos];
    pos++;
    return tok;
  }

  function expectPunct(ch) {
    const tok = peek();
    if (!tok || tok.type !== 'punct' || tok.value !== ch) {
      const where = tok ? label + ':' + tok.line : label + ':EOF';
      const got = tok ? tok.type + '(' + tok.value + ')' : 'EOF';
      throw new Error(where + ': expected "' + ch + '", got ' + got);
    }
    return consume();
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) {
      throw new Error(label + ':EOF: unexpected end of input while parsing event literal');
    }
    if (tok.type === 'string') {
      consume();
      let result = tok.value;
      while (peek() && peek().type === 'punct' && peek().value === '+') {
        consume();
        const nextTok = peek();
        if (!nextTok || nextTok.type !== 'string') {
          const where = nextTok ? label + ':' + nextTok.line : label + ':EOF';
          throw new Error(where + ': expected string literal after "+"');
        }
        result += consume().value;
      }
      return result;
    }
    if (tok.type === 'number') {
      consume();
      return tok.value;
    }
    if (tok.type === 'punct' && (tok.value === '-' || tok.value === '+')) {
      const sign = consume().value;
      const numTok = peek();
      if (!numTok || numTok.type !== 'number') {
        const where = numTok ? label + ':' + numTok.line : label + ':EOF';
        throw new Error(where + ': expected number after unary "' + sign + '"');
      }
      consume();
      return sign === '-' ? -numTok.value : numTok.value;
    }
    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'true') return true;
      if (tok.value === 'false') return false;
      if (tok.value === 'null') return null;
      if (tok.value === 'undefined') return undefined;
      throw new Error(label + ':' + tok.line + ': unsupported identifier in event literal: ' + tok.value);
    }
    if (tok.type === 'punct' && tok.value === '{') {
      return parseObject();
    }
    if (tok.type === 'punct' && tok.value === '[') {
      return parseArray();
    }
    if (tok.type === 'punct' && tok.value === '(') {
      consume();
      const inner = parsePrimary();
      expectPunct(')');
      return inner;
    }
    throw new Error(label + ':' + tok.line + ': unexpected token in event literal: ' + tok.type + '(' + tok.value + ')');
  }

  function parseObject() {
    expectPunct('{');
    const obj = {};
    while (peek() && !(peek().type === 'punct' && peek().value === '}')) {
      const keyTok = peek();
      if (!keyTok || (keyTok.type !== 'ident' && keyTok.type !== 'string' && keyTok.type !== 'number')) {
        const where = keyTok ? label + ':' + keyTok.line : label + ':EOF';
        throw new Error(where + ': expected object property key');
      }
      consume();
      const key = String(keyTok.value);
      expectPunct(':');
      obj[key] = parsePrimary();
      if (peek() && peek().type === 'punct' && peek().value === ',') {
        consume();
      } else {
        break;
      }
    }
    expectPunct('}');
    return obj;
  }

  function parseArray() {
    expectPunct('[');
    const arr = [];
    while (peek() && !(peek().type === 'punct' && peek().value === ']')) {
      arr.push(parsePrimary());
      if (peek() && peek().type === 'punct' && peek().value === ',') {
        consume();
      } else {
        break;
      }
    }
    expectPunct(']');
    return arr;
  }

  function matchesEventsPush() {
    const t0 = peek(0);
    const t1 = peek(1);
    const t2 = peek(2);
    const t3 = peek(3);
    const t4 = peek(4);
    const t5 = peek(5);
    return !!(
      t0 && t0.type === 'ident' && t0.value === 'FBDATA' &&
      t1 && t1.type === 'punct' && t1.value === '.' &&
      t2 && t2.type === 'ident' && t2.value === 'events' &&
      t3 && t3.type === 'punct' && t3.value === '.' &&
      t4 && t4.type === 'ident' && t4.value === 'push' &&
      t5 && t5.type === 'punct' && t5.value === '('
    );
  }

  while (pos < tokens.length) {
    if (!matchesEventsPush()) {
      pos++;
      continue;
    }
    pos += 6;
    while (peek() && !(peek().type === 'punct' && peek().value === ')')) {
      const argStart = peek();
      const item = parsePrimary();
      if (!isPlainObject(item)) {
        throw new Error(label + ':' + argStart.line + ': expected event object in FBDATA.events.push');
      }
      events.push(item);
      if (peek() && peek().type === 'punct' && peek().value === ',') {
        consume();
      } else {
        break;
      }
    }
    expectPunct(')');
  }

  return events;
}

function loadEventPack(packName, rootDir) {
  const root = rootDir || gameRoot;
  const relPath = 'data/events_' + packName + '.js';
  const fullPath = path.join(root, relPath);
  const source = fs.readFileSync(fullPath, 'utf8');
  return parseEventPackSource(source, relPath);
}

function stripPlaceholders(text) {
  let out = String(text || '');
  while (/\{[^{}]*\}/.test(out)) {
    out = out.replace(/\{[^{}]*\}/g, ' ');
  }
  return out;
}

function collectDisplayValue(value, fieldPath, out) {
  if (typeof value === 'string') {
    out.push({ field:fieldPath, text:value });
    return;
  }
  if (!isPlainObject(value)) return;
  if (Object.prototype.hasOwnProperty.call(value, 'forms')) {
    collectDisplayValue(value.forms, fieldPath + '.forms', out);
    return;
  }
  if (Object.prototype.hasOwnProperty.call(value, 'select') && isPlainObject(value.cases)) {
    Object.keys(value.cases).forEach(function (caseKey) {
      collectDisplayValue(value.cases[caseKey], fieldPath + '.' + caseKey, out);
    });
    return;
  }
  if (typeof value.text === 'string') {
    out.push({ field:fieldPath + '.text', text:value.text });
    return;
  }
  Object.keys(value).forEach(function (branchKey) {
    collectDisplayValue(value[branchKey], fieldPath + '.' + branchKey, out);
  });
}

function collectEventDisplayFields(ev) {
  const out = [];
  if (!isPlainObject(ev)) return out;
  collectDisplayValue(ev.title, 'title', out);
  collectDisplayValue(ev.text, 'text', out);
  collectDisplayValue(ev.desc, 'desc', out);
  if (isPlainObject(ev.effects)) {
    collectDisplayValue(ev.effects.log, 'effects.log', out);
  }
  const options = Array.isArray(ev.options) ? ev.options : [];
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    if (!isPlainObject(opt)) continue;
    const prefix = 'options[' + i + ']';
    collectDisplayValue(opt.label, prefix + '.label', out);
    collectDisplayValue(opt.desc, prefix + '.desc', out);
    collectDisplayValue(opt.text, prefix + '.text', out);
    if (isPlainObject(opt.effects)) {
      collectDisplayValue(opt.effects.log, prefix + '.effects.log', out);
    }
    if (isPlainObject(opt.success)) {
      collectDisplayValue(opt.success.text, prefix + '.success.text', out);
      if (isPlainObject(opt.success.effects)) {
        collectDisplayValue(opt.success.effects.log, prefix + '.success.effects.log', out);
      }
    }
    if (isPlainObject(opt.failure)) {
      collectDisplayValue(opt.failure.text, prefix + '.failure.text', out);
      if (isPlainObject(opt.failure.effects)) {
        collectDisplayValue(opt.failure.effects.log, prefix + '.failure.effects.log', out);
      }
    }
  }
  return out;
}

function countPeriodLiteralsInText(text) {
  const cleaned = stripPlaceholders(text);
  const counts = {};
  PERIOD_WORD_RE.lastIndex = 0;
  let match;
  while ((match = PERIOD_WORD_RE.exec(cleaned)) !== null) {
    const word = match[0].toLowerCase();
    counts[word] = (counts[word] || 0) + 1;
  }
  return counts;
}

function sortObjectKeys(obj) {
  const sorted = {};
  Object.keys(obj).sort().forEach(function (key) {
    sorted[key] = obj[key];
  });
  return sorted;
}

function scanEventsForPeriodLiterals(events) {
  const eventIds = new Set();
  const rawTotals = {};
  const byWord = {};
  const byEvent = {};

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const eventId = (ev && typeof ev.id === 'string' && ev.id) ? ev.id : '<unnamed:' + i + '>';
    eventIds.add(eventId);
    const fields = collectEventDisplayFields(ev);
    for (let f = 0; f < fields.length; f++) {
      const found = countPeriodLiteralsInText(fields[f].text);
      const words = Object.keys(found);
      for (let w = 0; w < words.length; w++) {
        const word = words[w];
        const n = found[word];
        rawTotals[word] = (rawTotals[word] || 0) + n;
        if (!byWord[word]) byWord[word] = {};
        byWord[word][eventId] = (byWord[word][eventId] || 0) + n;
        if (!byEvent[eventId]) byEvent[eventId] = {};
        byEvent[eventId][word] = (byEvent[eventId][word] || 0) + n;
      }
    }
  }

  const sortedByWord = {};
  Object.keys(byWord).sort().forEach(function (word) {
    sortedByWord[word] = sortObjectKeys(byWord[word]);
  });
  const sortedByEvent = {};
  Object.keys(byEvent).sort().forEach(function (eventId) {
    sortedByEvent[eventId] = sortObjectKeys(byEvent[eventId]);
  });

  return {
    eventCount:events.length,
    eventIds:eventIds,
    rawCounts:sortObjectKeys(rawTotals),
    byWord:sortedByWord,
    byEvent:sortedByEvent
  };
}

function evaluatePackLiterals(packName, events, fixture) {
  const scan = scanEventsForPeriodLiterals(events);
  const problems = [];

  if (!isPlainObject(fixture)) {
    problems.push('pack "' + packName + '": fixture must be a JSON object');
    return {
      pack:packName,
      eventCount:scan.eventCount,
      counts:scan.rawCounts,
      total:0,
      byWord:scan.byWord,
      problems:problems
    };
  }

  if (fixture.pack !== packName) {
    problems.push('pack "' + packName + '": fixture pack mismatch (' + String(fixture.pack) + ')');
  }

  const recordedCounts = isPlainObject(fixture.counts) ? fixture.counts : null;
  if (!recordedCounts) {
    problems.push('pack "' + packName + '": fixture counts must be an object');
  } else {
    Object.keys(recordedCounts).sort().forEach(function (word) {
      if (!PERIOD_WORD_SET.has(word)) {
        problems.push('pack "' + packName + '": unknown word in counts: ' + word);
        return;
      }
      const limit = recordedCounts[word];
      if (!Number.isInteger(limit) || limit < 0) {
        problems.push('pack "' + packName + '": invalid count ceiling for "' + word + '": ' + String(limit));
      }
    });
  }

  const allowlist = Array.isArray(fixture.allowlist) ? fixture.allowlist : null;
  const allowedPairs = new Set();
  if (!allowlist) {
    problems.push('pack "' + packName + '": fixture allowlist must be an array');
  } else {
    for (let i = 0; i < allowlist.length; i++) {
      const entry = allowlist[i];
      if (!isPlainObject(entry)) {
        problems.push('pack "' + packName + '": allowlist[' + i + '] must be an object');
        continue;
      }
      const evId = typeof entry.event === 'string' ? entry.event.trim() : '';
      const word = typeof entry.word === 'string' ? entry.word : '';
      const reason = typeof entry.reason === 'string' ? entry.reason.trim() : '';
      let valid = true;
      if (!evId || !scan.eventIds.has(evId)) {
        problems.push('pack "' + packName + '": allowlist[' + i + '] names unknown event "' + evId + '"');
        valid = false;
      }
      if (!PERIOD_WORD_SET.has(word)) {
        problems.push('pack "' + packName + '": allowlist[' + i + '] names unknown word "' + word + '"');
        valid = false;
      }
      if (!reason) {
        problems.push('pack "' + packName + '": allowlist[' + i + '] (' + evId + '/' + word + ') needs a reason');
        valid = false;
      }
      if (!valid) continue;
      const pairKey = evId + '\n' + word;
      if (allowedPairs.has(pairKey)) {
        problems.push('pack "' + packName + '": duplicate allowlist entry for ' + evId + '/' + word);
        continue;
      }
      allowedPairs.add(pairKey);
      const rawMatches = (scan.byEvent[evId] && scan.byEvent[evId][word]) || 0;
      if (rawMatches === 0) {
        problems.push('pack "' + packName + '": stale allowlist entry for ' + evId + '/' + word + ' (0 matches)');
      }
    }
  }

  const effectiveCounts = {};
  const effectiveByWord = {};
  let total = 0;

  for (let w = 0; w < PERIOD_WORD_SORTED.length; w++) {
    const word = PERIOD_WORD_SORTED[w];
    const eventMap = scan.byWord[word] || {};
    const eventNames = Object.keys(eventMap).sort();
    let count = 0;
    const contributors = [];
    for (let e = 0; e < eventNames.length; e++) {
      const evId = eventNames[e];
      if (allowedPairs.has(evId + '\n' + word)) continue;
      const n = eventMap[evId];
      count += n;
      contributors.push(evId + ':' + n);
      if (!effectiveByWord[word]) effectiveByWord[word] = {};
      effectiveByWord[word][evId] = n;
    }
    if (count > 0) {
      effectiveCounts[word] = count;
      total += count;
    }
    const ceiling = recordedCounts && Object.prototype.hasOwnProperty.call(recordedCounts, word)
      ? recordedCounts[word] : 0;
    if (Number.isInteger(ceiling) && ceiling >= 0 && count > ceiling) {
      problems.push(
        'pack "' + packName + '" word "' + word + '" exceeded ceiling: ' +
        ceiling + ' -> ' + count + ' (events: ' + contributors.join(', ') + ')'
      );
    }
  }

  return {
    pack:packName,
    eventCount:scan.eventCount,
    counts:effectiveCounts,
    total:total,
    byWord:effectiveByWord,
    problems:problems
  };
}

module.exports = {
  PERIOD_LITERAL_WORDS:PERIOD_LITERAL_WORDS,
  V1_EVENT_PACKS:V1_EVENT_PACKS,
  collectDisplayValue:collectDisplayValue,
  collectEventDisplayFields:collectEventDisplayFields,
  countPeriodLiteralsInText:countPeriodLiteralsInText,
  evaluatePackLiterals:evaluatePackLiterals,
  gameRoot:gameRoot,
  loadEventPack:loadEventPack,
  parseEventPackSource:parseEventPackSource,
  scanEventsForPeriodLiterals:scanEventsForPeriodLiterals,
  stripPlaceholders:stripPlaceholders
};
