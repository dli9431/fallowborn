'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['js/mapview.js', 'js/ui_misc.js', 'js/ui_modals.js', 'js/main.js', 'css/style.css']);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* The gliding zoom (js/mapview.js): the wheel and the zoom buttons set the zoom
   the map is to reach, and the animation frames take it there. The clock and
   the frames are staged, so nothing here depends on the speed of the machine,
   and the map itself is not drawn. */
test('the wheel and the buttons glide to their zoom around the pointer', async function ({ page }, testInfo) {
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
  // stays on the page for the second part, with reduced motion
  await page.evaluate(function () {
    const M = FB.map, H = window.glideCheck = {};
    FB.game.setPaused(true);
    H.stage = function (body) {
      const frame = window.requestAnimationFrame, render = M.render, capture = M.canvas.setPointerCapture;
      let time = performance.now(), due = [];
      if (M._raf) { cancelAnimationFrame(M._raf); M._raf = null; }
      performance.now = function () { return time; };
      window.requestAnimationFrame = function (fn) { due.push(fn); return due.length; };
      M.render = function () {};
      M.canvas.setPointerCapture = function () {}; // there is no real pointer to capture
      const box = M.canvas.getBoundingClientRect();
      const x = Math.round(box.left + box.width * 0.7), y = Math.round(box.top + box.height * 0.3);
      const t = {
        // one animation frame, this long after the last
        frame:function (ms) { const now = due; time += ms; due = []; now.forEach(function (fn) { fn(time); }); },
        begin:function () { M.centerOnXY(FB.world.W / 2, FB.world.H / 2, 4, true); t.frame(1); },
        wheel:function (deltaY, more) {
          M.canvas.dispatchEvent(new WheelEvent('wheel', Object.assign({ deltaY:deltaY, clientX:x, clientY:y,
            bubbles:true, cancelable:true }, more)));
        },
        pointer:function (type) {
          M.canvas.dispatchEvent(new PointerEvent(type, { pointerId:77, pointerType:'mouse', clientX:x, clientY:y,
            bubbles:true, cancelable:true }));
        },
        // the zoom reached, against the one at the beginning
        arrive:function () { for (let i = 0; i < 60; i++) t.frame(10); return M.zoom / 4; },
        under:function () {
          return [M.viewX + (x - box.left) * M.dpr / M.zoom, M.viewY + (y - box.top) * M.dpr / M.zoom];
        }
      };
      try { return body(t); } finally {
        FB.game.fastForwarding = false;
        window.requestAnimationFrame = frame;
        delete performance.now;
        M.render = render;
        M.canvas.setPointerCapture = capture;
        M._raf = null;
        due.forEach(function (fn) { frame.call(window, fn); });
        M.request();
      }
    };
  });

  const result = await page.evaluate(function () {
    return window.glideCheck.stage(function (t) {
      const M = FB.map, out = { zooms:[], drift:0 };
      t.begin();
      const point = t.under();
      t.wheel(-100);
      out.before = M.zoom;
      out.busy = M.isInteracting();
      while (out.zooms.length < 60 && M._raf) {
        t.frame(7);
        out.zooms.push(M.zoom);
        const at = t.under();
        out.drift = Math.max(out.drift, Math.abs(at[0] - point[0]), Math.abs(at[1] - point[1]));
      }
      // slow frames go further
      t.begin(); t.wheel(-100); t.frame(60); t.frame(60); t.frame(60);
      out.slow = M.zoom / 4;
      // a second notch on the way, and one back
      t.begin(); t.wheel(-100); t.frame(10); t.wheel(-100);
      out.two = t.arrive();
      t.begin(); t.wheel(-100); t.frame(10); t.wheel(100);
      out.back = t.arrive();
      // a press on the map stops it there
      t.begin(); t.wheel(-100); t.frame(10); t.pointer('pointerdown');
      const pressed = M.zoom;
      out.pressedAt = pressed / 4;
      out.pressedMoved = t.arrive() * 4 - pressed;
      t.pointer('pointercancel');
      // centring drops the rest
      t.begin(); t.wheel(-100); t.frame(10); t.begin();
      out.centred = t.arrive();
      // the size of a wheel event
      out.sizes = [[-10], [-3, { deltaMode:1 }], [-1000], [1000], [-5, { ctrlKey:true }], [-100, { ctrlKey:true }],
        [0, { deltaX:100 }]].map(function (row) {
        t.begin(); t.wheel(row[0], row[1]);
        return t.arrive();
      });
      t.begin(); t.wheel(0, { deltaX:100 });
      out.sideways = !!M._raf;
      // the buttons glide, the calls behind them do not
      t.begin(); document.getElementById('btn-zoomin').click();
      out.buttonBefore = M.zoom / 4;
      out.button = t.arrive();
      t.begin(); document.getElementById('btn-zoomout').click();
      out.buttonOut = t.arrive();
      t.begin(); M.zoomIn();
      out.direct = M.zoom / 4;
      // during a skip there are no frames to glide in
      t.begin(); FB.game.fastForwarding = true; t.wheel(-100);
      out.skip = M.zoom / 4;
      FB.game.fastForwarding = false;
      t.begin(); t.wheel(-100); FB.game.fastForwarding = true; t.frame(1);
      out.skipBegan = M.zoom / 4;
      FB.game.fastForwarding = false;
      t.begin();
      return out;
    });
  });
  expect(result.before, 'nothing jumps with the event').toBe(4);
  expect(result.busy, 'panels wait for the zoom').toBe(true);
  expect(result.zooms.length, 'frames of 7 ms for one notch').toBeGreaterThan(15);
  expect(result.zooms.length, 'frames of 7 ms for one notch').toBeLessThan(35);
  result.zooms.forEach(function (zoom, i) {
    expect(zoom, 'frame ' + i + ' goes on').toBeGreaterThan(i ? result.zooms[i - 1] : 4);
  });
  expect(result.zooms[0], 'the first frame goes part of the way').toBeLessThan(4.5);
  expect(result.zooms[result.zooms.length - 1]).toBeCloseTo(4 * 1.18, 6);
  expect(result.drift, 'the land under the pointer stays').toBeLessThan(1e-6);
  expect(result.slow, 'three frames of 60 ms are enough').toBeCloseTo(1.18, 6);
  expect(result.two).toBeCloseTo(1.18 * 1.18, 6);
  expect(result.back).toBeCloseTo(1, 6);
  expect(result.pressedAt).toBeGreaterThan(1);
  expect(result.pressedAt).toBeLessThan(1.18);
  expect(result.pressedMoved, 'a press holds the map').toBe(0);
  expect(result.centred).toBe(1);
  [Math.pow(1.18, 0.1), 1.18, Math.pow(1.18, 3), Math.pow(1.18, -3), Math.pow(1.18, 0.5), 1.18, 1].forEach(function (want, i) {
    expect(result.sizes[i], 'wheel event ' + i).toBeCloseTo(want, 6);
  });
  expect(result.sideways, 'sideways scrolling asks for no frame').toBe(false);
  expect(result.buttonBefore).toBe(1);
  expect(result.button).toBeCloseTo(1.35, 6);
  expect(result.buttonOut).toBeCloseTo(1 / 1.35, 6);
  expect(result.direct).toBeCloseTo(1.35, 6);
  expect(result.skip).toBeCloseTo(1.18, 6);
  expect(result.skipBegan).toBeCloseTo(1.18, 6);

  await page.emulateMedia({ reducedMotion:'reduce' });
  const reduced = await page.evaluate(function () {
    return window.glideCheck.stage(function (t) {
      t.begin(); t.wheel(-100);
      return FB.map.zoom / 4;
    });
  });
  expect(reduced, 'with reduced motion the zoom is set at once').toBeCloseTo(1.18, 6);

  // the setting changes what a scroll does, not what a button does
  await page.locator('#btn-menu').click();
  await page.locator('#m-settings').click();
  await page.locator('#settings-tab-map').click();
  const slider = page.locator('#set-scroll-zoom');
  await expect(page.locator('label[for="set-scroll-zoom"]')).toHaveText('Scroll zoom speed');
  await expect(slider).toHaveValue('100');
  expect((await slider.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await slider.fill('200');
  await expect(page.locator('#set-scroll-zoom-hint')).toContainText('200%');
  const set = await page.evaluate(function () {
    return window.glideCheck.stage(function (t) {
      const prefs = FB.game.uiPrefs, out = {
        stored:JSON.parse(localStorage.getItem(FB.storageKey('fb_ui'))).scrollZoomSpeed
      };
      t.begin(); t.wheel(-100);
      out.wheel = FB.map.zoom / 4;
      t.begin(); FB.map.glideIn();
      out.button = FB.map.zoom / 4;
      out.odd = ['fast', null, 0, 99].map(function (value) {
        prefs.scrollZoomSpeed = value;
        return FB.map.scrollZoomSpeed();
      });
      prefs.scrollZoomSpeed = 1;
      return out;
    });
  });
  expect(set.stored).toBe(2);
  expect(set.wheel).toBeCloseTo(1.18 * 1.18, 6);
  expect(set.button).toBeCloseTo(1.35, 6);
  expect(set.odd, 'a faulty stored value').toEqual([1, 1, 0.25, 3]);
});
