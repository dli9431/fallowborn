'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { URL } = require('url');

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const host = '127.0.0.1';
const defaultPort = Number(process.env.FALLOWBORN_TEST_PORT || 4173);
const defaultStallMs = 5000;
const closeGraceMs = 100;
// Keep idle sockets open well past inter-step pauses in browser tests so client
// connection reuse is less likely to race a server-initiated idle close; Node
// requires headersTimeout to exceed keepAliveTimeout.
const keepAliveTimeoutMs = 120 * 1000;
const headersTimeoutMs = 125 * 1000;
const defaultDiagnosticLog = path.resolve(
  __dirname,
  '..',
  'test-results',
  'static-server-diagnostics.log'
);
const maxDiagnosticEntries = 10;
const allowedRootFiles = new Set(['index.html', 'LICENSE']);
const allowedDirectories = new Set([
  'css',
  'data',
  'docs',
  'js',
  'music',
  'mods',
  'static'
]);
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.opus': 'audio/ogg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

function resolveRequest(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://' + host).pathname);
  } catch (error) {
    return null;
  }
  if (pathname === '/') pathname = '/index.html';
  const relative = pathname.replace(/^\/+/, '').replace(/\\/g, '/');
  const parts = relative.split('/');
  if (!relative || parts.includes('..') || parts.includes('.')) return null;
  if (parts.length === 1 && !allowedRootFiles.has(parts[0])) return null;
  if (parts.length > 1 && !allowedDirectories.has(parts[0])) return null;
  const absolute = path.resolve(gameRoot, ...parts);
  const withinRoot = path.relative(gameRoot, absolute);
  if (withinRoot.startsWith('..') || path.isAbsolute(withinRoot)) return null;
  return absolute;
}

function createServer(options) {
  const settings = options || {};
  const fileSystem = settings.fs || fs;
  const stallMs = settings.stallMs === undefined ? defaultStallMs : settings.stallMs;
  const logFile = settings.logFile === undefined ? defaultDiagnosticLog : settings.logFile;
  const onDiagnostic = typeof settings.onDiagnostic === 'function'
    ? settings.onDiagnostic
    : function (line) {
      process.stderr.write(line + '\n');
      if (logFile) {
        try {
          fs.mkdirSync(path.dirname(logFile), { recursive: true });
          fs.appendFileSync(logFile, line + '\n');
        } catch (error) {
          // Diagnostic file persistence is best-effort alongside stderr.
        }
      }
    };

  const socketIds = new WeakMap();
  let nextSocketId = 0;
  function socketIdOf(socket) {
    if (!socket) return 0;
    let id = socketIds.get(socket);
    if (!id) {
      id = ++nextSocketId;
      socketIds.set(socket, id);
    }
    return id;
  }

  const inFlight = new Set();
  let drainWaiters = [];
  let stallTimer = null;
  let closeReported = false;

  function notifyDrained() {
    if (inFlight.size !== 0 || drainWaiters.length === 0) return;
    const waiters = drainWaiters;
    drainWaiters = [];
    for (const resolve of waiters) resolve();
  }

  function waitForInFlight(graceMs) {
    if (inFlight.size === 0 || !(graceMs > 0)) return Promise.resolve();
    return new Promise(function (resolve) {
      let timer = null;
      function settle() {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        const index = drainWaiters.indexOf(settle);
        if (index !== -1) drainWaiters.splice(index, 1);
        resolve();
      }
      drainWaiters.push(settle);
      timer = setTimeout(settle, graceMs);
      if (timer.unref) timer.unref();
    });
  }

  function formatEntries(entries, now) {
    const shown = entries.slice(0, maxDiagnosticEntries).map(function (entry) {
      return 'socket=' + entry.socketId +
        ' start=' + new Date(entry.startedAt).toISOString() +
        ' age=' + (now - entry.startedAt) + 'ms ' +
        entry.url;
    });
    if (entries.length > maxDiagnosticEntries) {
      shown.push('+' + (entries.length - maxDiagnosticEntries) + ' more');
    }
    return shown.join('; ');
  }

  function clearStallTimer() {
    if (stallTimer !== null) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
  }

  function scheduleStallCheck() {
    if (stallTimer !== null || !(stallMs > 0) || closeReported) return;
    let earliest = Infinity;
    for (const entry of inFlight) {
      if (!entry.reported && entry.startedAt < earliest) earliest = entry.startedAt;
    }
    if (earliest === Infinity) return;
    const delay = Math.max(0, earliest + stallMs - Date.now()) + 20;
    stallTimer = setTimeout(checkStalledRequests, delay);
    if (stallTimer.unref) stallTimer.unref();
  }

  function checkStalledRequests() {
    stallTimer = null;
    if (closeReported) return;
    const now = Date.now();
    const cutoff = now - stallMs;
    const stalled = [];
    const sockets = new Set();
    for (const entry of inFlight) {
      sockets.add(entry.socketId);
      if (!entry.reported && entry.startedAt <= cutoff) {
        entry.reported = true;
        stalled.push(entry);
      }
    }
    if (stalled.length > 0) {
      onDiagnostic('[static-server] stall (>' + stallMs + 'ms): ' +
        stalled.length + ' stalled (' + inFlight.size + ' open across ' +
        sockets.size + ' socket(s)): ' + formatEntries(stalled, now));
    }
    scheduleStallCheck();
  }

  function reportUnfinishedOnClose() {
    if (closeReported) return;
    closeReported = true;
    clearStallTimer();
    if (inFlight.size === 0) return;
    const now = Date.now();
    const open = Array.from(inFlight);
    const sockets = new Set(open.map(function (entry) { return entry.socketId; }));
    onDiagnostic('[static-server] close with ' + open.length +
      ' unfinished request(s) across ' + sockets.size + ' socket(s): ' +
      formatEntries(open, now));
  }

  const server = http.createServer(function (request, response) {
    const entry = {
      reported: false,
      socketId: socketIdOf(request.socket),
      startedAt: Date.now(),
      url: String(request.url || '')
    };
    inFlight.add(entry);
    scheduleStallCheck();

    let settled = false;
    function done() {
      if (settled) return;
      settled = true;
      inFlight.delete(entry);
      if (inFlight.size === 0) {
        clearStallTimer();
        notifyDrained();
      }
    }
    response.once('finish', done);
    response.once('close', done);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end();
      return;
    }

    const absolute = resolveRequest(request.url);
    if (!absolute) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }

    fileSystem.stat(absolute, function (statError, stat) {
      if (settled || response.destroyed) return;
      if (statError || !stat.isFile()) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not found');
        return;
      }
      const type = contentTypes[path.extname(absolute).toLowerCase()] ||
        'application/octet-stream';
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Length': stat.size,
        'Content-Type': type
      });
      if (request.method === 'HEAD') {
        response.end();
        return;
      }
      const stream = fileSystem.createReadStream(absolute);
      stream.on('error', function () {
        if (!response.destroyed) response.destroy();
      });
      response.once('close', function () {
        if (!stream.destroyed) stream.destroy();
      });
      stream.pipe(response);
    });
  });

  server.on('connection', function (socket) {
    socketIdOf(socket);
  });
  server.keepAliveTimeout = keepAliveTimeoutMs;
  server.headersTimeout = headersTimeoutMs;
  server._reportUnfinishedOnClose = reportUnfinishedOnClose;
  server._waitForInFlight = waitForInFlight;
  server.once('close', reportUnfinishedOnClose);
  return server;
}

function start(options) {
  const settings = options || {};
  const server = createServer(settings);
  const port = settings.port === undefined ? defaultPort : settings.port;
  return new Promise(function (resolve, reject) {
    function onError(error) {
      server.removeListener('listening', onListening);
      reject(error);
    }
    function onListening() {
      server.removeListener('error', onError);
      resolve(server);
    }
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, settings.host || host);
  });
}

async function close(server) {
  if (!server || !server.listening) return;
  if (server.closeIdleConnections) server.closeIdleConnections();
  if (typeof server._waitForInFlight === 'function') {
    await server._waitForInFlight(closeGraceMs);
  }
  if (!server.listening) return;
  if (typeof server._reportUnfinishedOnClose === 'function') {
    server._reportUnfinishedOnClose();
  }
  await new Promise(function (resolve, reject) {
    server.close(function (error) {
      if (error) reject(error);
      else resolve();
    });
    if (server.closeAllConnections) server.closeAllConnections();
  });
}

async function runCommand() {
  const server = await start();
  const address = server.address();
  process.stdout.write('Fallowborn test server listening on http://' +
    address.address + ':' + address.port + '\n');
  let closing = false;
  function shutdown() {
    if (closing) return;
    closing = true;
    close(server).catch(function (error) {
      process.stderr.write(error.stack || String(error));
      process.exitCode = 1;
    });
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  runCommand().catch(function (error) {
    process.stderr.write((error.stack || String(error)) + '\n');
    process.exitCode = 1;
  });
}

module.exports = {
  close,
  defaultPort,
  headersTimeoutMs,
  host,
  keepAliveTimeoutMs,
  start
};
