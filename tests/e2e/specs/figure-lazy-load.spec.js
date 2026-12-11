'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'Dockerfile',
  'js/main.js',
  'js/portrait.js',
  'js/portrait_anatomy.js',
  'js/portrait_poses.js',
  'js/portrait_figure.js',
  'js/portrait_carry.js',
  'js/ui_panels.js',
  'js/ui_modals.js',
  'data/figure_poses.js',
  'data/wardrobes.js',
  'data/map_data.js',
  'data/eras.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle, prepareGameContent } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Lazy figure loading: the four figure-only scripts are named by hidden
   anchors in index.html and load on the first FB.paintPaperDoll. The cases
   prove that nothing asks for them before that paint (boot, a bust paint and
   a game start included), that the equipment sheet and the death screen show
   a placeholder and then the figure from file:// and from the served origin,
   that a second paint needs no request, that the same pixels come out as
   when the page carries the scripts itself, that a deployment stamp on the
   anchors reaches the requests, and that the offline cache derivation sees
   all four files. */

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const servedOrigin = 'http://127.0.0.1:4173/';
const FIGURE_FILES = ['portrait_anatomy', 'portrait_poses', 'portrait_figure', 'portrait_carry'];
const ORIGINS = [
  { name:'file://', project:'lazy-file', url:pathToFileURL(path.join(gameRoot, 'index.html')).href },
  { name:'the served origin', project:'lazy-served', url:servedOrigin }
];

/* Records every request for a figure file, in network order, as its base
   name plus any query. */
function watchFigureRequests(page) {
  const seen = [];
  page.on('request', function (request) {
    const match = /\/js\/(portrait_(?:anatomy|poses|figure|carry))\.js(\?[^#]*)?$/.exec(request.url());
    if (match) seen.push(match[1] + (match[2] || ''));
  });
  return seen;
}

async function openAt(page, origin) {
  await openTitle(page, { project:{ name:origin.project } });
}

/* In the page: the state the figure paint needs, a sitter and canvas helpers. */
function installProbe() {
  window.__lazy = (function () {
    const dpr = FB.portraitDpr;
    const state = { start:{ id:'867', era:'early_medieval' }, date:{ year:867, season:0, day:1 },
      chars:{}, itemInstances:{}, player:null };
    function sitter(id, sex, culture, religion, tier) {
      const c = { id:id, name:'Lazy ' + id, sex:sex, born:833, culture:culture, religion:religion,
        dyn:'of Lazy', health:8, traits:[], station:tier, role:'none' };
      state.chars[id] = c;
      return c;
    }
    function inked(canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
      return count;
    }
    function hash(canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let value = 2166136261;
      for (let i = 0; i < data.length; i += 4) {
        value ^= data[i] ^ (data[i + 1] << 8) ^ (data[i + 2] << 16) ^ (data[i + 3] << 24);
        value = Math.imul(value, 16777619);
      }
      return value >>> 0;
    }
    function doll(id) {
      const root = document.createElement('div');
      const canvas = document.createElement('canvas');
      canvas.className = 'paperdoll';
      canvas.setAttribute('data-cid', id);
      canvas.width = Math.round(192 * dpr);
      canvas.height = Math.round(360 * dpr);
      root.appendChild(canvas);
      document.body.appendChild(root);
      return { root:root, canvas:canvas };
    }
    function files() {
      return { status:FB.figureFiles.status(), ready:FB.figureFiles.ready(),
        requests:FB.figureFiles.requests(), figure:!!FB.portraitFigure, anatomy:!!FB.portraitAnatomy,
        poses:!!FB.figurePose };
    }
    function look(canvas) {
      return { loading:canvas.getAttribute('data-figure-loading'), busy:canvas.getAttribute('aria-busy'),
        ink:inked(canvas), hash:hash(canvas), stamped:!!canvas._fbPortraitStamp };
    }
    return { state:state, sitter:sitter, inked:inked, hash:hash, doll:doll, files:files, look:look };
  })();
}

test('no page asks for the figure files before the first figure paint', async function ({ page }) {
  const requested = watchFigureRequests(page);
  await openTitle(page, { project:{ name:'lazy-served' } });
  await prepareGameContent(page);
  const boot = await page.evaluate(function () {
    return {
      anchors:Array.prototype.map.call(document.querySelectorAll('a[data-figure-source]'), function (node) {
        return [node.getAttribute('data-figure-source'), node.getAttribute('href'), node.hidden];
      }),
      scripts:Array.prototype.filter.call(document.scripts, function (node) {
        return /portrait_(anatomy|poses|figure|carry)\.js/.test(node.getAttribute('src') || '');
      }).length,
      loader:[typeof FB.figureFiles.load, FB.figureFiles.status(), FB.figureFiles.ready(), FB.figureFiles.requests()],
      globals:[!!FB.portraitFigure, !!FB.portraitAnatomy, !!FB.figurePose],
      eager:[!!FB.portraitShapes.figure, typeof FB.portraitShapes.preview, !!FB.portraitFigureBridge]
    };
  });
  expect(boot.anchors).toEqual(FIGURE_FILES.map(function (name) {
    return [name, 'js/' + name + '.js', true];
  }));
  expect(boot.scripts).toBe(0);
  expect(boot.loader).toEqual(['function', 'idle', false, 0]);
  expect(boot.globals).toEqual([false, false, false]);
  expect(boot.eager).toEqual([true, 'function', true]);

  // A bust paints from the eager files and asks for nothing.
  await page.evaluate(installProbe);
  const painted = await page.evaluate(function () {
    const L = window.__lazy, c = L.sitter('lazy-bust', 'm', 'frankish', 'catholic', 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(96 * FB.portraitDpr);
    canvas.height = Math.round(108 * FB.portraitDpr);
    FB.paintPortrait(canvas, c, 867, { state:L.state, tier:2, profession:'none', loadout:{} });
    return { ink:L.inked(canvas), files:L.files() };
  });
  expect(painted.ink).toBeGreaterThan(0);
  expect(painted.files).toMatchObject({ status:'idle', requests:0, figure:false });
  expect(requested).toEqual([]);
});

for (const origin of ORIGINS) {
  test('the first figure paint shows a placeholder, then the figure, from ' + origin.name,
    async function ({ page }) {
      const requested = watchFigureRequests(page);
      await openAt(page, origin);
      await prepareGameContent(page);
      await page.evaluate(installProbe);
      expect(requested).toEqual([]);

      const first = await page.evaluate(function () {
        const L = window.__lazy;
        L.sitter('lazy-one', 'm', 'frankish', 'catholic', 3);
        const d = L.doll('lazy-one');
        window.__lazyOne = d.canvas;
        FB.paintFaces(d.root, L.state);
        return { look:L.look(d.canvas), files:L.files() };
      });
      // The paint returned at once with a marked, unstamped placeholder.
      expect(first.look.loading).toBe('true');
      expect(first.look.busy).toBe('true');
      expect(first.look.ink).toBeGreaterThan(0);
      expect(first.look.stamped).toBe(false);
      expect(first.files.status).toBe('loading');
      expect(first.files.ready).toBe(false);

      await expect.poll(function () {
        return page.evaluate(function () { return window.__lazyOne.getAttribute('data-figure-loading'); });
      }, { timeout:30 * 1000 }).toBeNull();
      const loaded = await page.evaluate(function () {
        return { look:window.__lazy.look(window.__lazyOne), files:window.__lazy.files() };
      });
      expect(loaded.look.busy).toBeNull();
      expect(loaded.look.stamped).toBe(true);
      expect(loaded.look.ink).toBeGreaterThan(0);
      expect(loaded.look.hash).not.toBe(first.look.hash);
      expect(loaded.files).toEqual({ status:'ready', ready:true, requests:4, figure:true, anatomy:true,
        poses:true });
      expect(requested).toEqual(FIGURE_FILES);

      // A second paint, of another person on a new canvas, needs no request and no wait.
      const second = await page.evaluate(function () {
        const L = window.__lazy;
        L.sitter('lazy-two', 'f', 'greek', 'orthodox', 2);
        const d = L.doll('lazy-two');
        FB.paintFaces(d.root, L.state);
        const again = L.doll('lazy-one');
        FB.paintFaces(again.root, L.state);
        return { look:L.look(d.canvas), same:L.look(again.canvas), first:L.hash(window.__lazyOne),
          files:L.files() };
      });
      expect(second.look.loading).toBeNull();
      expect(second.look.stamped).toBe(true);
      expect(second.look.ink).toBeGreaterThan(0);
      expect(second.same.loading).toBeNull();
      expect(second.same.hash).toBe(second.first);
      expect(second.files.requests).toBe(4);
      expect(requested).toEqual(FIGURE_FILES);
    });

  test('the equipment sheet paints a placeholder and then the figure from ' + origin.name,
    async function ({ page }) {
      const requested = watchFigureRequests(page);
      await openAt(page, origin);
      await startDeterministicGame(page);
      await page.evaluate(installProbe);
      // Starting a game and every screen before the sheet leave the files unrequested.
      expect(requested).toEqual([]);
      expect((await page.evaluate(function () { return window.__lazy.files(); })).status).toBe('idle');

      const opened = await page.evaluate(function () {
        const L = window.__lazy;
        FB.ui.showEquipmentModal(FB.state.player.charId, 'close');
        const canvas = document.querySelector('.paper-sheet canvas.paperdoll');
        window.__sheetDoll = canvas;
        return { look:L.look(canvas), files:L.files() };
      });
      expect(opened.look.loading).toBe('true');
      expect(opened.look.ink).toBeGreaterThan(0);
      expect(opened.look.stamped).toBe(false);
      await expect.poll(function () {
        return page.evaluate(function () { return window.__sheetDoll.getAttribute('data-figure-loading'); });
      }, { timeout:30 * 1000 }).toBeNull();
      const shown = await page.evaluate(function () {
        return { look:window.__lazy.look(window.__sheetDoll), files:window.__lazy.files() };
      });
      expect(shown.look.stamped).toBe(true);
      expect(shown.look.ink).toBeGreaterThan(0);
      expect(shown.look.hash).not.toBe(opened.look.hash);
      expect(shown.files.status).toBe('ready');
      expect(requested).toEqual(FIGURE_FILES);

      // Closing and reopening the sheet paints the figure at once, with no request.
      const again = await page.evaluate(function () {
        FB.ui.closeModal();
        FB.ui.showEquipmentModal(FB.state.player.charId, 'close');
        const canvas = document.querySelector('.paper-sheet canvas.paperdoll');
        return { look:window.__lazy.look(canvas), files:window.__lazy.files() };
      });
      expect(again.look.loading).toBeNull();
      expect(again.look.stamped).toBe(true);
      expect(again.look.hash).toBe(shown.look.hash);
      expect(again.files.requests).toBe(4);
      expect(requested).toEqual(FIGURE_FILES);
    });

  test('the death screen paints a placeholder and then the figure from ' + origin.name,
    async function ({ page }) {
      const requested = watchFigureRequests(page);
      await openAt(page, origin);
      await startDeterministicGame(page);
      await page.evaluate(installProbe);
      expect(requested).toEqual([]);

      const died = await page.evaluate(function () {
        const L = window.__lazy;
        FB.game.die('A bounded death for the lazy figure case.');
        const canvas = document.getElementById('death-paperdoll');
        window.__deathDoll = canvas;
        return { found:!!canvas, look:canvas ? L.look(canvas) : null, files:L.files() };
      });
      expect(died.found).toBe(true);
      expect(died.look.loading).toBe('true');
      expect(died.look.ink).toBeGreaterThan(0);
      expect(died.look.stamped).toBe(false);
      await expect.poll(function () {
        return page.evaluate(function () { return window.__deathDoll.getAttribute('data-figure-loading'); });
      }, { timeout:30 * 1000 }).toBeNull();
      const shown = await page.evaluate(function () {
        return { look:window.__lazy.look(window.__deathDoll), files:window.__lazy.files() };
      });
      expect(shown.look.stamped).toBe(true);
      expect(shown.look.ink).toBeGreaterThan(0);
      expect(shown.look.hash).not.toBe(died.look.hash);
      expect(shown.files).toMatchObject({ status:'ready', requests:4 });
      expect(requested).toEqual(FIGURE_FILES);
    });
}

/* The same index.html with the four anchors replaced by the script tags they
   stood for, or with a deployment stamp on each anchor. */
function indexHtml(transform) {
  const text = fs.readFileSync(path.join(gameRoot, 'index.html'), 'utf8');
  return text.replace(/<a data-figure-source="(portrait_\w+)" href="(js\/portrait_\w+\.js)" hidden><\/a>/g,
    transform);
}

async function serveIndex(page, html) {
  await page.route(servedOrigin, function (route) {
    return route.fulfill({ contentType:'text/html; charset=utf-8', body:html });
  });
}

test('the figure pixels equal those of a page that carries the scripts itself', async function ({ page, browser }) {
  const lazyRequests = watchFigureRequests(page);
  await openTitle(page, { project:{ name:'lazy-served' } });
  await prepareGameContent(page);

  const paint = function () {
    return new Promise(function (resolve, reject) {
      const rows = [
        ['m', 'frankish', 'catholic', 3, { body:'knightly_mail', head:'nasal_helm', rightHand:'pattern_welded_sword',
          leftHand:'kite_shield' }],
        ['f', 'frankish', 'catholic', 2, {}],
        ['m', 'english', 'catholic', 0, { body:'padded_jack', rightHand:'keen_seax', waist:'leather_belt',
          feet:'turnshoe_boots' }],
        ['f', 'greek', 'orthodox', 4, { neck:'devotional_pendant' }]
      ];
      const state = { start:{ id:'867', era:'early_medieval' }, date:{ year:867, season:0, day:1 },
        chars:{}, itemInstances:{}, player:null };
      function hash(canvas) {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let value = 2166136261;
        for (let i = 0; i < data.length; i += 4) {
          value ^= data[i] ^ (data[i + 1] << 8) ^ (data[i + 2] << 16) ^ (data[i + 3] << 24);
          value = Math.imul(value, 16777619);
        }
        return value >>> 0;
      }
      FB.figureFiles.load(function (error) {
        if (error) { reject(error); return; }
        const out = rows.map(function (row, index) {
          const c = { id:'pix-' + index, name:'Pixel ' + index, sex:row[0], born:833, culture:row[1],
            religion:row[2], dyn:'of Pixel', health:8, traits:[], station:row[3], role:'none' };
          state.chars[c.id] = c;
          const loadout = {};
          Object.keys(row[4]).forEach(function (slot, n) {
            loadout[slot] = { defId:row[4][slot], quality:'plain', visualSeed:31 + index * 7 + n };
          });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(192 * FB.portraitDpr);
          canvas.height = Math.round(360 * FB.portraitDpr);
          FB.clearPortraitCache();
          FB.paintPaperDoll(canvas, c, state, { tier:row[3], profession:'none', loadout:loadout });
          return hash(canvas);
        });
        resolve(out);
      });
    });
  };
  const lazy = await page.evaluate(paint);
  expect(lazyRequests).toEqual(FIGURE_FILES);

  const context = await browser.newContext();
  try {
    const eagerPage = await context.newPage();
    const eagerRequests = watchFigureRequests(eagerPage);
    await serveIndex(eagerPage, indexHtml(function (whole, name, href) {
      return '<script src="' + href + '" defer></script>';
    }));
    await openTitle(eagerPage, { project:{ name:'lazy-served' } });
    await prepareGameContent(eagerPage);
    expect(await eagerPage.evaluate(function () {
      return [!!FB.portraitFigure, FB.figureFiles.ready(), FB.figureFiles.requests()];
    })).toEqual([true, true, 0]);
    const eager = await eagerPage.evaluate(paint);
    expect(eagerRequests.length).toBe(FIGURE_FILES.length);
    // The page that carries the scripts never asks the loader for them again.
    expect(await eagerPage.evaluate(function () { return FB.figureFiles.requests(); })).toBe(0);
    expect(lazy.length).toBe(4);
    expect(lazy).toEqual(eager);
  } finally {
    await context.close();
  }
});

test('a deployment stamp on the anchors reaches the figure requests', async function ({ page }) {
  const requested = watchFigureRequests(page);
  await serveIndex(page, indexHtml(function (whole, name, href) {
    return '<a data-figure-source="' + name + '" href="' + href + '?v=stamp-test" hidden></a>';
  }));
  await openTitle(page, { project:{ name:'lazy-served' } });
  await prepareGameContent(page);
  expect(requested).toEqual([]);
  await page.evaluate(installProbe);
  await page.evaluate(function () {
    const L = window.__lazy;
    L.sitter('stamp-one', 'm', 'frankish', 'catholic', 1);
    FB.paintFaces(L.doll('stamp-one').root, L.state);
  });
  await expect.poll(function () {
    return page.evaluate(function () { return FB.figureFiles.status(); });
  }, { timeout:30 * 1000 }).toBe('ready');
  expect(requested).toEqual(FIGURE_FILES.map(function (name) { return name + '?v=stamp-test'; }));
});

test('the deployment stamp and the offline asset list derive all four figure files from index.html',
  function () {
    const html = fs.readFileSync(path.join(gameRoot, 'index.html'), 'utf8');
    const docker = fs.readFileSync(path.join(gameRoot, 'Dockerfile'), 'utf8');
    // The derivation the Dockerfile runs over index.html: every src or href under css, js, data or mods.
    expect(docker).toContain('(src|href)="(css|js|data|mods)/[^"?#]+"');
    const derived = (html.match(/(?:src|href)="(?:css|js|data|mods)\/[^"?#]+"/g) || []).map(function (match) {
      return match.replace(/^(?:src|href)="/, '').replace(/"$/, '');
    });
    FIGURE_FILES.forEach(function (name) {
      const file = 'js/' + name + '.js';
      expect(derived.filter(function (entry) { return entry === file; }), file + ' listed once').toHaveLength(1);
      expect(html, file + ' is not a script tag').not.toContain('<script src="' + file + '"');
      expect(fs.existsSync(path.join(gameRoot, file)), file + ' ships').toBe(true);
    });
    // The anchors are inert: hidden, with no script, link or preload behind them.
    expect((html.match(/<a data-figure-source="[^"]+" href="js\/[^"]+" hidden><\/a>/g) || []).length).toBe(4);
    expect(html).not.toMatch(/<link[^>]+portrait_(anatomy|poses|figure|carry)/);
  });
