'use strict';

/* Field-level drift between two saved-game snapshots.

   A boolean "FB.save.serialize() and the RNG are unchanged" check reports
   only that something moved. stateDrift names the moved save paths and the
   changed scalar values, so a failure, including one that does not repeat
   on retry, identifies its own cause in the report.

   This module is pure Node. It compares the serialized text and values the
   page returned and never loads or executes game scripts. */

const DEFAULT_LIMIT = 20;
const PREVIEW_LENGTH = 120;

const NO_DRIFT = Object.freeze({
  values:Object.freeze({}),
  count:0,
  paths:Object.freeze([])
});

function kind(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function preview(value) {
  if (value === undefined) return '(absent)';
  const text = JSON.stringify(value);
  return text.length > PREVIEW_LENGTH ?
    text.slice(0, PREVIEW_LENGTH - 1) + '…' : text;
}

function childPath(path, key, isArray) {
  if (isArray) return path + '[' + key + ']';
  return /^[A-Za-z_$][\w$]*$/.test(key) ?
    path + '.' + key : path + '[' + JSON.stringify(key) + ']';
}

function childKeys(before, after, isArray) {
  if (isArray) {
    const keys = [];
    const length = Math.max(before.length, after.length);
    for (let i = 0; i < length; i++) keys.push(i);
    return keys;
  }
  const seen = Object.create(null);
  const keys = [];
  for (const source of [before, after]) {
    for (const key of Object.keys(source)) {
      if (!seen[key]) {
        seen[key] = true;
        keys.push(key);
      }
    }
  }
  return keys.sort();
}

/* Compares two parsed JSON values. Every differing leaf counts; the first
   `limit` paths, in document order, carry short before/after previews. */
function jsonDrift(before, after, options) {
  const limit = options && options.limit > 0 ? options.limit : DEFAULT_LIMIT;
  const paths = [];
  let count = 0;
  const stack = [{ path:'$', before:before, after:after }];
  while (stack.length) {
    const item = stack.pop();
    const a = item.before;
    const b = item.after;
    if (a === b) continue;
    const kindA = kind(a);
    if (kindA === kind(b) && (kindA === 'object' || kindA === 'array')) {
      const isArray = kindA === 'array';
      const keys = childKeys(a, b, isArray);
      for (let i = keys.length - 1; i >= 0; i--) {
        const key = keys[i];
        stack.push({
          path:childPath(item.path, key, isArray),
          before:a[key],
          after:b[key]
        });
      }
      continue;
    }
    count++;
    if (paths.length < limit) {
      paths.push({ path:item.path, before:preview(a), after:preview(b) });
    }
  }
  return { count:count, paths:paths };
}

function parseSave(text) {
  if (typeof text !== 'string') return { ok:false, value:text };
  try {
    return { ok:true, value:JSON.parse(text) };
  } catch (error) {
    return { ok:false, value:text };
  }
}

/* before and after are plain snapshots such as { save, rng, uid }. The save
   key holds FB.save.serialize() text and is compared field by field; every
   other key is compared exactly. An unchanged pair returns a value equal to
   NO_DRIFT, so expect(stateDrift(a, b)).toEqual(NO_DRIFT) prints the moved
   paths and values when it fails. */
function stateDrift(before, after, options) {
  const values = {};
  const keys = childKeys(before || {}, after || {}, false);
  let count = 0;
  let paths = [];
  for (const key of keys) {
    const a = before ? before[key] : undefined;
    const b = after ? after[key] : undefined;
    if (key !== 'save') {
      if (a !== b) values[key] = { before:a, after:b };
      continue;
    }
    if (a === b) continue;
    const parsedA = parseSave(a);
    const parsedB = parseSave(b);
    if (parsedA.ok && parsedB.ok) {
      const drift = jsonDrift(parsedA.value, parsedB.value, options);
      count = drift.count;
      paths = drift.paths;
    } else {
      count = 1;
      paths = [{
        path:'$',
        before:'unparsed ' + kind(parsedA.value) + ' ' + preview(parsedA.value),
        after:'unparsed ' + kind(parsedB.value) + ' ' + preview(parsedB.value)
      }];
    }
  }
  return { values:values, count:count, paths:paths };
}

/* Reads the current serialized save and RNG state from the page. The
   function runs in the browser; no game script is loaded in Node. */
function readSaveSnapshot(page) {
  return page.evaluate(function () {
    return { save:FB.save.serialize(), rng:FB.getRngState() };
  });
}

module.exports = {
  NO_DRIFT:NO_DRIFT,
  jsonDrift:jsonDrift,
  stateDrift:stateDrift,
  readSaveSnapshot:readSaveSnapshot
};
