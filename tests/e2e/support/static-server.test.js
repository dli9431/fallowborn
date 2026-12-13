'use strict';

const assert = require('node:assert/strict');
const http = require('http');
const test = require('node:test');
const {
  close,
  headersTimeoutMs,
  host,
  keepAliveTimeoutMs,
  start
} = require('./static-server');

function requestIndex(port) {
  return new Promise(function (resolve, reject) {
    const request = http.get({
      host,
      path: '/',
      port,
      timeout: 1000
    }, function (response) {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', function (chunk) {
        body += chunk;
      });
      response.on('end', function () {
        resolve({
          body,
          statusCode: response.statusCode
        });
      });
    });
    request.on('error', reject);
    request.on('timeout', function () {
      request.destroy(new Error('Timed out requesting the test server.'));
    });
  });
}

test('the static server starts and closes through its in-process API',
  async function () {
    const diagnostics = [];
    const server = await start({
      logFile: null,
      onDiagnostic: function (line) {
        diagnostics.push(line);
      },
      port: 0
    });
    const address = server.address();
    assert.equal(server.keepAliveTimeout, keepAliveTimeoutMs);
    assert.equal(server.headersTimeout, headersTimeoutMs);
    assert.ok(server.headersTimeout > server.keepAliveTimeout);
    try {
      const response = await requestIndex(address.port);
      assert.equal(response.statusCode, 200);
      assert.match(response.body, /<title>Fallowborn<\/title>/);
    } finally {
      await close(server);
    }
    assert.equal(server.listening, false);
    assert.deepEqual(diagnostics, []);
  });

test('the static server reports stalled and close-time unfinished requests',
  async function () {
    const diagnostics = [];
    let resolveStall;
    const sawStall = new Promise(function (resolve) {
      resolveStall = resolve;
    });
    const server = await start({
      fs: {
        stat: function () {
          // Hold the request open past stallMs and until server close.
        }
      },
      logFile: null,
      onDiagnostic: function (line) {
        diagnostics.push(line);
        if (diagnostics.length === 1) resolveStall();
      },
      port: 0,
      stallMs: 25
    });
    const address = server.address();
    const request = http.get({
      host,
      path: '/js/main.js',
      port: address.port
    });
    request.on('error', function () {});
    try {
      await sawStall;
      assert.equal(diagnostics.length, 1);
      assert.match(diagnostics[0], /^\[static-server\] stall \(>25ms\): 1 stalled/);
      assert.match(diagnostics[0], /socket=1 start=\S+ age=\d+ms \/js\/main\.js/);
    } finally {
      await close(server);
    }
    assert.equal(diagnostics.length, 2);
    assert.match(
      diagnostics[1],
      /^\[static-server\] close with 1 unfinished request\(s\) across 1 socket\(s\):/
    );
    assert.match(diagnostics[1], /socket=1 start=\S+ age=\d+ms \/js\/main\.js/);
  });

// The bounded timeout turns a request that never reaches the stubbed stat into
// a failure instead of a listening server that keeps the test process alive.
test('the static server settles requests that finish within the close grace period',
  { timeout: 5000 },
  async function () {
    const diagnostics = [];
    let resolveStarted;
    const sawRequest = new Promise(function (resolve) {
      resolveStarted = resolve;
    });
    const server = await start({
      fs: {
        stat: function (_filePath, callback) {
          resolveStarted();
          setTimeout(function () {
            callback(new Error('ENOENT'));
          }, 15);
        }
      },
      logFile: null,
      onDiagnostic: function (line) {
        diagnostics.push(line);
      },
      port: 0
    });
    const address = server.address();
    const responsePromise = new Promise(function (resolve, reject) {
      const request = http.get({
        host,
        // A path in a served directory, so the request reaches the stubbed stat;
        // a root file outside the allowlist is refused before stat.
        path: '/js/missing.js',
        port: address.port
      }, function (response) {
        response.resume();
        response.on('end', function () {
          resolve(response.statusCode);
        });
      });
      request.on('error', reject);
    });
    await sawRequest;
    await close(server);
    assert.equal(await responsePromise, 404);
    assert.equal(server.listening, false);
    assert.deepEqual(diagnostics, []);
  });
