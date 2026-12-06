'use strict';

const fs = require('fs');
const path = require('path');
const { cc } = require('playwright/lib/common');

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const e2eRoot = path.resolve(__dirname, '..');
const boundedRuntimeCanaries = {
  'boot.spec.js':true,
  'determinism.spec.js':true
};
// Fixture guards compare shipped sources or content with committed reference
// fixtures (hashes, reconstructed files, pinned snapshots), so a legitimate
// change to one of their inputs fails them until the fixture is updated. Their
// inputs stay registered in bounded changed selection, and the task runner's
// post-merge checks read the same file, so the change that moves a fixture
// runs its guard instead of leaving the failure to the next full suite.
const fixtureGuards = require('./fixture-guards.json');

function specKey(testFile) {
  return path.relative(e2eRoot, path.resolve(testFile)).split(path.sep).join('/');
}

function isFixtureGuard(testFile) {
  return Object.prototype.hasOwnProperty.call(fixtureGuards, specKey(testFile));
}

function filesUnder(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return [target];
  if (!stat.isDirectory()) return [];
  const files = [];
  fs.readdirSync(target, { withFileTypes:true }).forEach(function (entry) {
    const child = path.join(target, entry.name);
    if (entry.isDirectory()) {
      files.push.apply(files, filesUnder(child));
    } else if (entry.isFile()) {
      files.push(child);
    }
  });
  return files;
}

function resolveRuntimePath(relativePath) {
  const absolute = path.resolve(gameRoot, relativePath);
  const withinRoot = path.relative(gameRoot, absolute);
  if (!withinRoot || withinRoot.startsWith('..') || path.isAbsolute(withinRoot)) {
    throw new Error('Runtime dependency must stay inside the game root: ' + relativePath);
  }
  if (!fs.existsSync(absolute)) {
    throw new Error('Runtime dependency does not exist: ' + relativePath);
  }
  return filesUnder(absolute);
}

function shouldRegisterRuntimeDependencies(testFile, bounded) {
  return !bounded || !!boundedRuntimeCanaries[path.basename(testFile)] || isFixtureGuard(testFile);
}

function dependsOnRuntime(testFile, relativePaths) {
  const bounded = process.env.FB_BOUNDED_CHANGED_RUNTIME_DEPENDENCIES === '1';
  if (!shouldRegisterRuntimeDependencies(testFile, bounded)) return;
  const dependencies = [];
  relativePaths.forEach(function (relativePath) {
    dependencies.push.apply(dependencies, resolveRuntimePath(relativePath));
  });
  cc.setExternalDependencies(path.resolve(testFile), dependencies);
}

function dependsOnFixtureGuard(testFile) {
  if (!isFixtureGuard(testFile)) {
    throw new Error('Not a fixture guard in support/fixture-guards.json: ' + specKey(testFile));
  }
  dependsOnRuntime(testFile, fixtureGuards[specKey(testFile)]);
}

module.exports = {
  dependsOnFixtureGuard:dependsOnFixtureGuard,
  dependsOnRuntime:dependsOnRuntime,
  fixtureGuards:fixtureGuards,
  resolveRuntimePath:resolveRuntimePath,
  shouldRegisterRuntimeDependencies:shouldRegisterRuntimeDependencies
};
