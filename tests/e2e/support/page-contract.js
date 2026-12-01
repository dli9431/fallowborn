'use strict';

const path = require('path');
const { fileURLToPath } = require('url');

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const servedOrigin = 'http://127.0.0.1:4173';
const runtimeRootFiles = new Set(['index.html', 'LICENSE']);
const runtimeDirectories = new Set([
  'css',
  'data',
  'docs',
  'js',
  'music',
  'mods',
  'static'
]);

function runtimePathAllowed(relativePath) {
  let normalized = String(relativePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized) normalized = 'index.html';
  const parts = normalized.split('/');
  if (!normalized || parts.includes('..') || parts.includes('.')) return false;
  if (parts.length === 1) return runtimeRootFiles.has(parts[0]);
  return runtimeDirectories.has(parts[0]);
}

function requestAllowed(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch (error) {
    return false;
  }
  if (url.protocol === 'about:' || url.protocol === 'blob:' ||
      url.protocol === 'data:') return true;
  if (url.protocol === 'file:') {
    let absolute;
    try {
      absolute = fileURLToPath(url);
    } catch (error) {
      return false;
    }
    const relative = path.relative(gameRoot, absolute);
    if (relative.startsWith('..') || path.isAbsolute(relative)) return false;
    return runtimePathAllowed(relative);
  }
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    return url.origin === servedOrigin && runtimePathAllowed(url.pathname);
  }
  return false;
}

/* A browser's media player cancels some of its own byte-range reads of a
   same-page blob while probing the file, then reads that blob again. WebKit
   reports the cancellation as "Load request cancelled" and Chromium as
   net::ERR_ABORTED. It is engine behavior, not a game fault. Every other failed
   request, including a cancelled blob load without a Range header, still counts. */
const mediaRangeCancellations = new Set(['Load request cancelled', 'net::ERR_ABORTED']);

function mediaRangeCancellation(url, headers, errorText) {
  return /^blob:/.test(String(url || '')) && mediaRangeCancellations.has(errorText) &&
    !!headers && Object.keys(headers).some(function (name) { return name.toLowerCase() === 'range'; });
}

function installPageGuards(page) {
  const faults = [];
  const seen = new Set();

  function record(kind, detail) {
    const message = kind + ': ' + detail;
    if (!seen.has(message)) {
      seen.add(message);
      faults.push(message);
    }
  }

  page.on('pageerror', function (error) {
    record('page exception', error && error.stack ? error.stack : String(error));
  });
  page.on('console', function (message) {
    if (message.type() === 'error') record('console error', message.text());
  });
  page.on('request', function (request) {
    if (!requestAllowed(request.url())) {
      record('unexpected network request', request.method() + ' ' + request.url());
    }
  });
  page.on('requestfailed', function (request) {
    const failure = request.failure();
    const headers = request.headers();
    if (mediaRangeCancellation(request.url(), headers, failure && failure.errorText)) return;
    // A blob fault names its Range header, so an engine cancellation can be told apart.
    const range = /^blob:/.test(request.url()) && headers ? Object.keys(headers).filter(function (name) {
      return name.toLowerCase() === 'range';
    }).map(function (name) { return headers[name]; })[0] : undefined;
    record('failed request', request.url() + ' - ' +
      (failure && failure.errorText ? failure.errorText : 'unknown failure') +
      (/^blob:/.test(request.url()) ? ' (range ' + (range === undefined ? 'none' : range) + ')' : ''));
  });
  page.on('response', function (response) {
    if (response.status() >= 400) {
      record('HTTP error', response.status() + ' ' + response.url());
    }
  });

  return {
    faults: faults
  };
}

module.exports = {
  installPageGuards:installPageGuards,
  mediaRangeCancellation:mediaRangeCancellation,
  requestAllowed:requestAllowed,
  runtimePathAllowed:runtimePathAllowed
};
