'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'js/armies.js', 'js/mapview.js', 'js/util.js', 'js/main.js', 'data/units.js'
]);
const { test, expect } = require('../support/fixture');
const { openTitle } = require('../support/game/navigation');
const { startDeterministicGame } = require('../support/game/start');

/* Host markers are painted once into a small cached canvas and copied. These
   cases stage hosts directly and read what FB.renderArmies copies to the map:
   the shape of a side, spears for size, pennons for riders, drawn badges for
   battle and cut off, the strength tag, and the fixed cache limit. */

test.beforeEach(async function ({ page }, testInfo) {
  await openTitle(page, testInfo);
  await startDeterministicGame(page);
});

test('a host marker shows its side by shape, its size by spears and riders by pennons',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      const otherId = Object.keys(s.realms).find(function (id) {
        return id !== 'player' && s.realms[id].alive;
      });
      const foeId = Object.keys(s.realms).find(function (id) {
        return id !== 'player' && id !== otherId && s.realms[id].alive;
      });
      // the same dye on both realms: only the shape can tell them apart
      s.realms[otherId].color = '#b8352a';
      s.realms[foeId].color = '#b8352a';
      s.player.war = { enemy:foeId, target:home, wins:0, losses:0, seasons:0,
        defending:false, strength:1 };
      const rng = FB.getRngState();
      // this case is about shape, so no staged host is ever cut off
      FB.hostCutOff = function () { return false; };
      const canvas = document.createElement('canvas');
      canvas.width = 1000; canvas.height = 800;
      const ctx = canvas.getContext('2d'), blit = ctx.drawImage, fill = ctx.fillText;
      let images = [], texts = [];
      ctx.drawImage = function (image) { images.push(image); return blit.apply(this, arguments); };
      ctx.fillText = function (text) { texts.push(String(text)); return fill.apply(this, arguments); };
      const toScreen = function () { return [400, 400]; };
      function shot(host) {
        s.armies = [Object.assign({ id:'marker-host', realm:'player', at:home, from:home,
          men:400, size:400, units:{ levy:400 }, path:[], moveLeft:0, supply:100 }, host)];
        FB.selectArmy(null);
        images = []; texts = [];
        FB.renderArmies(ctx, toScreen, 2, 1);
        return { look:FB.armyMarkerLook(s, s.armies[0]), image:images[0],
          count:images.length, texts:texts.slice(),
          url:images[0] ? images[0].toDataURL() : '' };
      }
      FB.armyMarkerCacheClear();
      const small = shot({ men:299, units:{ levy:299 } });
      const mid = shot({ men:300, units:{ levy:300 } });
      const midTop = shot({ men:999, units:{ levy:999 } });
      const large = shot({ men:1000, units:{ levy:1000 } });
      const riders = shot({ men:300, units:{ cav:200, levy:100 } });
      const heavy = shot({ men:300, units:{ cataphract:200, levy:100 } });
      const foot = shot({ men:300, units:{ cav:100, levy:200 } });
      const mine = shot({});
      const again = shot({});
      const enemy = shot({ realm:foeId });
      const other = shot({ realm:otherId });
      const pos = FB.armyWorldPos(s, s.armies[0]);
      const tapped = FB.armyAtWorld(s, pos[0], pos[1], 24 / FB.map.zoom);
      return {
        tiers:[small, mid, midTop, large].map(function (r) { return r.look.tier; }),
        tierUrls:new Set([small.url, mid.url, large.url]).size,
        sameBand:mid.url === midTop.url,
        riderFlags:[riders.look.mounted, heavy.look.mounted, foot.look.mounted, mid.look.mounted],
        riderUrls:new Set([mid.url, riders.url]).size,
        sides:[mine.look.side, enemy.look.side, other.look.side],
        colors:[enemy.look.color, other.look.color],
        sideUrls:new Set([mine.url, enemy.url, other.url]).size,
        copied:mine.image === again.image,
        tags:[small.texts.indexOf('299') >= 0, large.texts.indexOf('1k') >= 0],
        emoji:[small, mine].some(function (r) {
          return r.texts.some(function (t) { return /[⚔✂🚩]/.test(t); });
        }),
        perHost:[small.count, mine.count],
        tapped:tapped === s.armies[0],
        pure:FB.getRngState() === rng
      };
    });
    expect(result.tiers).toEqual([0, 1, 1, 2]);
    expect(result.tierUrls).toBe(3);
    expect(result.sameBand).toBe(true);
    expect(result.riderFlags).toEqual([true, true, false, false]);
    expect(result.riderUrls).toBe(2);
    expect(result.sides).toEqual(['mine', 'enemy', 'other']);
    expect(result.colors[0]).toBe(result.colors[1]);
    expect(result.sideUrls).toBe(3);
    expect(result.copied).toBe(true);
    expect(result.tags).toEqual([true, true]);
    expect(result.emoji).toBe(false);
    expect(result.perHost).toEqual([1, 1]);
    expect(result.tapped).toBe(true);
    expect(result.pure).toBe(true);
  });

test('the frames of one movement share which hosts the player commands, until anything about it changes',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId, M = FB.map, controls = FB.playerControlsHost;
      const other = Object.keys(s.realms).find(function (id) { return id !== 'player' && s.realms[id].alive; });
      s.armies = ['a', 'b'].map(function (id) {
        return { id:id, realm:other, at:home, from:home, men:400, size:400, units:{ levy:400 },
          path:[], moveLeft:0, supply:100 };
      });
      let asked = 0, given = 'a';
      FB.playerControlsHost = function (state, host) { asked++; return host.id === given; };
      // which hosts count as commanded, and how many were asked about
      function ask(moving) {
        const before = asked;
        M.inFrame = M.viewMoved = moving;
        const row = FB.commandedHosts(s);
        return [Object.keys(row.ids).join(), row.first ? row.first.id : null, asked - before];
      }
      try {
        const out = { first:ask(true), moving:ask(true) };
        given = 'b';
        out.still = ask(false);
        out.again = ask(true);
        given = 'a';
        s.date.day++;
        out.nextDay = ask(true);
        s.date.day--;
        s.armies = s.armies.slice(1);
        out.hosts = ask(true);
        given = 'b';
        s.player.militaryCommand = { hostId:'b' };
        out.appointed = ask(true);
        // a still animation frame: once for all it draws, and again for the next
        function draw() {
          const before = asked;
          M.inFrame = true; M.viewMoved = false;
          return [FB.commandedHosts(s) === FB.commandedHosts(s), asked - before];
        }
        M.frameCount++;
        out.frame = draw();
        given = 'a';
        M.frameCount++;
        out.nextFrame = draw().concat(Object.keys(FB.commandedHosts(s).ids).join());
        given = 'b';
        s.player.militaryCommand = null;
        out.appointedInFrame = Object.keys(FB.commandedHosts(s).ids).join();
        return out;
      } finally { FB.playerControlsHost = controls; M.inFrame = M.viewMoved = false; }
    });
    expect(result).toEqual({ first:['a', 'a', 2], moving:['a', 'a', 0], still:['b', 'b', 2], again:['b', 'b', 0],
      nextDay:['a', 'a', 2], hosts:['', null, 1], appointed:['b', 'b', 1],
      frame:[true, 1], nextFrame:[true, 1, ''], appointedInFrame:'b' });
  });

test('battle and cut-off warnings are drawn badges and stay out of the shield',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      const foeId = Object.keys(s.realms).find(function (id) {
        return id !== 'player' && s.realms[id].alive;
      });
      const hostileBefore = FB.armiesHostile, cutBefore = FB.hostCutOff;
      FB.armiesHostile = function (state, a, b) { return a.realm !== b.realm; };
      FB.hostCutOff = function () { return false; };
      const canvas = document.createElement('canvas');
      canvas.width = 1000; canvas.height = 800;
      const ctx = canvas.getContext('2d'), blit = ctx.drawImage;
      const fill = ctx.fillText, stroke = ctx.strokeText;
      let images = [], texts = [];
      ctx.drawImage = function (image) { images.push(image); return blit.apply(this, arguments); };
      ctx.fillText = function (text) { texts.push(String(text)); return fill.apply(this, arguments); };
      ctx.strokeText = function (text) { texts.push(String(text)); return stroke.apply(this, arguments); };
      function host(id, realm, at, men) {
        return { id:id, realm:realm, at:at, from:at, men:men, size:men,
          units:{ levy:men }, path:[], moveLeft:0, supply:100 };
      }
      function render(hosts) {
        s.armies = hosts;
        FB.selectArmy(null);
        images = []; texts = [];
        FB.renderArmies(ctx, function () { return [400, 400]; }, 2, 1);
        return { images:images.slice(), texts:texts.slice() };
      }
      try {
        FB.armyMarkerCacheClear();
        const u = Math.max(15, 14 + Math.min(8, 2 * 1.25));
        const battleCanvas = FB.armyMarkerSprite(u, { kind:'battle' }).canvas;
        const cutCanvas = FB.armyMarkerSprite(u, { kind:'cutoff' }).canvas;
        const quiet = render([host('quiet', 'player', home, 400)]);
        const fight = render([host('mine', 'player', home, 400), host('foe', foeId, home, 500)]);
        const looks = s.armies.map(function (a) { return FB.armyMarkerLook(s, a); });
        FB.hostCutOff = function (state, army) { return army.id === 'mine'; };
        const cut = render([host('mine', 'player', home, 400), host('foe', foeId, home, 500)]);
        const cutLooks = s.armies.map(function (a) { return FB.armyMarkerLook(s, a); });
        const lone = render([host('mine', 'player', home, 400)]);
        const count = function (list, image) {
          return list.filter(function (item) { return item === image; }).length;
        };
        return {
          distinct:battleCanvas.toDataURL() !== cutCanvas.toDataURL(),
          quiet:[count(quiet.images, battleCanvas), count(quiet.images, cutCanvas)],
          fight:[count(fight.images, battleCanvas), count(fight.images, cutCanvas)],
          fightLooks:looks.map(function (l) { return [l.battle, l.cutOff]; }),
          cut:[count(cut.images, battleCanvas), count(cut.images, cutCanvas)],
          cutLooks:cutLooks.map(function (l) { return [l.battle, l.cutOff]; }),
          lone:[count(lone.images, battleCanvas), count(lone.images, cutCanvas)],
          emoji:fight.texts.concat(cut.texts).some(function (t) { return /[⚔✂]/.test(t); }),
          tags:fight.texts.indexOf('400') >= 0 && fight.texts.indexOf('500') >= 0
        };
      } finally {
        FB.armiesHostile = hostileBefore;
        FB.hostCutOff = cutBefore;
      }
    });
    expect(result.distinct).toBe(true);
    expect(result.quiet).toEqual([0, 0]);
    expect(result.fight).toEqual([2, 0]);
    expect(result.fightLooks).toEqual([[true, false], [true, false]]);
    expect(result.cut).toEqual([2, 1]);
    expect(result.cutLooks).toEqual([[true, true], [true, false]]);
    expect(result.lone).toEqual([0, 1]);
    expect(result.emoji).toBe(false);
    expect(result.tags).toBe(true);
  });

test('marker images are cached under a fixed limit and reused across frames',
  async function ({ page }) {
    const result = await page.evaluate(function () {
      const s = FB.state, home = s.player.provinceId;
      const limit = FB.ARMY_MARKER_CACHE_LIMIT;
      const count = limit + 12, colors = [];
      for (let i = 0; i < count; i++) {
        const id = 'marker-realm-' + i;
        const color = '#' + ('00' + (20 + i * 3).toString(16)).slice(-2) +
          ('00' + (200 - i * 2).toString(16)).slice(-2) + '44';
        colors.push(color);
        s.realms[id] = { id:id, name:'Marker realm ' + i, alive:true, color:color,
          capital:home, rank:4 };
      }
      function hosts(n) {
        return colors.slice(0, n).map(function (color, i) {
          return { id:'marker-' + i, realm:'marker-realm-' + i, at:home, from:home,
            men:200, size:200, units:{ levy:200 }, path:[], moveLeft:0, supply:100 };
        });
      }
      const cutBefore = FB.hostCutOff;
      const zoom = FB.map.zoom, ratio = FB.map.dpr;
      FB.hostCutOff = function () { return false; };
      const canvas = document.createElement('canvas');
      canvas.width = 1000; canvas.height = 800;
      const ctx = canvas.getContext('2d'), blit = ctx.drawImage;
      let images = [];
      ctx.drawImage = function (image) { images.push(image); return blit.apply(this, arguments); };
      const toScreen = function () { return [400, 400]; };
      const has = function (list, color) {
        return list.some(function (key) { return key.indexOf('|' + color + '|') >= 0; });
      };
      try {
        FB.armyMarkerCacheClear();
        const empty = FB.armyMarkerCache().size;

        // twenty hosts fit: the second frame copies the same canvases
        s.armies = hosts(20); FB.selectArmy(null);
        images = [];
        FB.renderArmies(ctx, toScreen, zoom, ratio);
        const firstFrame = images.slice(), firstKeys = FB.armyMarkerCache().keys;
        images = [];
        FB.renderArmies(ctx, toScreen, zoom, ratio);
        const secondFrame = images.slice(), secondKeys = FB.armyMarkerCache().keys;
        const reused = firstFrame.length === 20 && secondFrame.length === 20 &&
          firstFrame.every(function (image, i) { return image === secondFrame[i]; });

        // sixty hosts do not: the oldest images are dropped, every host is still drawn
        FB.armyMarkerCacheClear();
        s.armies = hosts(count); FB.selectArmy(null);
        images = [];
        FB.renderArmies(ctx, toScreen, zoom, ratio);
        const full = FB.armyMarkerCache();
        const drawOrder = s.armies.map(function (a, i) {
          return { color:colors[i], y:FB.armyWorldPos(s, a)[1], i:i };
        }).sort(function (p, q) { return p.y - q.y || p.i - q.i; })
          .map(function (row) { return row.color; });
        const dropped = drawOrder.slice(0, count - limit), kept = drawOrder.slice(count - limit);

        // zoom changes the marker size; the cache never grows past its limit
        let widest = 0;
        [0.8, 1.5, 3, 5, 6.4].forEach(function (z) {
          FB.renderArmies(ctx, toScreen, z, 2);
          widest = Math.max(widest, FB.armyMarkerCache().size);
        });
        return { limit:limit, empty:empty, reused:reused,
          keysKept:firstKeys.length === 20 && secondKeys.join('\n') === firstKeys.join('\n'),
          drawn:images.length >= count, size:full.size,
          droppedGone:dropped.every(function (color) { return !has(full.keys, color); }),
          keptHeld:kept.every(function (color) { return has(full.keys, color); }),
          widest:widest, afterLimit:FB.armyMarkerCache().limit };
      } finally {
        FB.hostCutOff = cutBefore;
      }
    });
    expect(result.limit).toBe(48);
    expect(result.empty).toBe(0);
    expect(result.reused).toBe(true);
    expect(result.keysKept).toBe(true);
    expect(result.drawn).toBe(true);
    expect(result.size).toBe(result.limit);
    expect(result.droppedGone).toBe(true);
    expect(result.keptHeld).toBe(true);
    expect(result.widest).toBeLessThanOrEqual(result.limit);
    expect(result.afterLimit).toBe(48);
  });
