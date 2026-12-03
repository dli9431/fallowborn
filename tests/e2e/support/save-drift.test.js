'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { NO_DRIFT, jsonDrift, stateDrift } = require('./save-drift');

test('identical snapshots equal NO_DRIFT', function () {
  const save = JSON.stringify({ state:{ gold:5, list:[1, 2] }, meta:{} });
  assert.deepEqual(stateDrift({ save:save, rng:7 }, { save:save, rng:7 }),
    NO_DRIFT);
});

test('changed leaves are named in document order with previews', function () {
  const before = { state:{ a:1, b:{ c:'x', d:[1, 2, 3] }, 'odd key':true } };
  const after = { state:{ a:1, b:{ c:'y', d:[1, 5] }, 'odd key':false } };
  assert.deepEqual(jsonDrift(before, after), {
    count:4,
    paths:[
      { path:'$.state.b.c', before:'"x"', after:'"y"' },
      { path:'$.state.b.d[1]', before:'2', after:'5' },
      { path:'$.state.b.d[2]', before:'3', after:'(absent)' },
      { path:'$.state["odd key"]', before:'true', after:'false' }
    ]
  });
});

test('added and removed keys and type changes are leaves', function () {
  assert.deepEqual(jsonDrift({ a:{ x:1 }, b:[1] }, { a:null, b:{ 0:1 }, c:2 }), {
    count:3,
    paths:[
      { path:'$.a', before:'{"x":1}', after:'null' },
      { path:'$.b', before:'[1]', after:'{"0":1}' },
      { path:'$.c', before:'(absent)', after:'2' }
    ]
  });
});

test('the path list is capped while the count stays complete', function () {
  const before = [];
  const after = [];
  for (let i = 0; i < 30; i++) {
    before.push(i);
    after.push(i + 1);
  }
  const drift = jsonDrift(before, after, { limit:3 });
  assert.equal(drift.count, 30);
  assert.deepEqual(drift.paths.map(function (row) { return row.path; }),
    ['$[0]', '$[1]', '$[2]']);
});

test('long previews are shortened', function () {
  const drift = jsonDrift({ text:'a'.repeat(500) }, { text:'b' });
  assert.equal(drift.paths[0].before.length, 120);
  assert.ok(drift.paths[0].before.endsWith('…'));
});

test('scalar values beside the save are compared exactly', function () {
  const save = JSON.stringify({ state:{ gold:5 } });
  const changed = JSON.stringify({ state:{ gold:4 } });
  assert.deepEqual(stateDrift(
    { save:save, rng:7, uid:3 },
    { save:changed, rng:8, uid:3 }), {
    values:{ rng:{ before:7, after:8 } },
    count:1,
    paths:[{ path:'$.state.gold', before:'5', after:'4' }]
  });
});

test('unparseable save text falls back to one whole-save difference', function () {
  const drift = stateDrift({ save:'FBS2.abc' }, { save:'FBS2.abd' });
  assert.equal(drift.count, 1);
  assert.equal(drift.paths[0].path, '$');
  assert.equal(drift.paths[0].before, 'unparsed string "FBS2.abc"');
});
