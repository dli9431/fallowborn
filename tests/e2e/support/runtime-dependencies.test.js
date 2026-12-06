'use strict';

const assert = require('node:assert/strict');
const path = require('path');
const test = require('node:test');
const { cc } = require('playwright/lib/common');

const fs = require('fs');

const {
  dependsOnFixtureGuard,
  dependsOnRuntime,
  fixtureGuards,
  resolveRuntimePath,
  shouldRegisterRuntimeDependencies
} = require('./runtime-dependencies');

test('runtime dependency declarations participate in Playwright changed-file selection',
  function () {
    const spec = path.resolve(__dirname, '..', 'specs', 'dependency-fixture.spec.js');
    const world = resolveRuntimePath('js/world.js')[0];

    cc.startCollectingFileDeps();
    cc.stopCollectingFileDeps(spec);
    dependsOnRuntime(spec, ['js/world.js']);

    assert.deepEqual(cc.affectedTestFiles([world]), [spec]);
  });

test('runtime dependency directories expand to their shipped files', function () {
  const dependencies = resolveRuntimePath('js');
  assert.ok(dependencies.length > 1);
  assert.ok(dependencies.includes(resolveRuntimePath('js/main.js')[0]));
  assert.ok(dependencies.includes(resolveRuntimePath('js/world.js')[0]));
});

test('fixture guards name existing specs that declare their inputs through the shared list',
  function () {
    const e2e = path.resolve(__dirname, '..');
    const guards = Object.keys(fixtureGuards);
    assert.ok(guards.length > 0);
    guards.forEach(function (key) {
      assert.match(key, /^specs\/([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.spec\.js$/);
      const source = fs.readFileSync(path.join(e2e, key), 'utf8');
      assert.match(source, /dependsOnFixtureGuard\(__filename\)/, key);
      assert.doesNotMatch(source, /dependsOnRuntime\(/, key);
      assert.ok(fixtureGuards[key].length > 0, key);
      fixtureGuards[key].forEach(function (input) {
        assert.ok(resolveRuntimePath(input).length > 0, key + ' ' + input);
      });
      assert.equal(shouldRegisterRuntimeDependencies(path.join(e2e, key), true), true, key);
    });
  });

test('a fixture guard registers its listed inputs for changed selection', function () {
  const e2e = path.resolve(__dirname, '..');
  const key = Object.keys(fixtureGuards)[0];
  const spec = path.join(e2e, key);
  const input = resolveRuntimePath(fixtureGuards[key][0])[0];

  cc.startCollectingFileDeps();
  cc.stopCollectingFileDeps(spec);
  dependsOnFixtureGuard(spec);

  assert.ok(cc.affectedTestFiles([input]).includes(spec));
  assert.throws(function () {
    dependsOnFixtureGuard(path.join(e2e, 'specs', 'raiding-mechanic.spec.js'));
  }, /Not a fixture guard/);
});

test('bounded changed selection keeps only the whole-runtime canaries and fixture guards', function () {
  const specs = path.resolve(__dirname, '..', 'specs');
  assert.equal(shouldRegisterRuntimeDependencies(
    path.join(specs, 'boot.spec.js'), true), true);
  assert.equal(shouldRegisterRuntimeDependencies(
    path.join(specs, 'determinism.spec.js'), true), true);
  assert.equal(shouldRegisterRuntimeDependencies(
    path.join(specs, 'raiding-mechanic.spec.js'), true), false);
  assert.equal(shouldRegisterRuntimeDependencies(
    path.join(specs, 'raiding-mechanic.spec.js'), false), true);
});

test('runtime dependencies cannot escape the game root', function () {
  assert.throws(function () {
    resolveRuntimePath('../outside.js');
  }, /must stay inside the game root/i);
});
