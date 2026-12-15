/* Fallowborn — utilities, RNG, projection */
window.FB = window.FB || {};

(function () {
  'use strict';

  /* ---------- seeded RNG (mulberry32) ---------- */
  let _rngState = 12345;
  FB.seedRng = function (seed) { _rngState = seed >>> 0; };
  FB.getRngState = function () { return _rngState; };
  FB.setRngState = function (s) { _rngState = s >>> 0; };
  FB.rng = function () {
    _rngState |= 0; _rngState = (_rngState + 0x6D2B79F5) | 0;
    let t = Math.imul(_rngState ^ (_rngState >>> 15), 1 | _rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  FB.ri = function (a, b) { return a + Math.floor(FB.rng() * (b - a + 1)); }; // inclusive
  FB.rf = function (a, b) { return a + FB.rng() * (b - a); };
  FB.pick = function (arr) { return arr[Math.floor(FB.rng() * arr.length)]; };
  FB.chance = function (p) { return FB.rng() < p; };

  /* turn a player-facing seed string into a uint32 for FB.seedRng — the same
     imul-31 hash FB.drawCrest uses, so any text is a valid seed */
  FB.hashSeed = function (str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0;
    return h >>> 0;
  };

  /* Run fn on a private stream seeded from a stable identifier, then hand the
     shared world stream back untouched. Generation that may happen at world
     creation, at first interaction, or on the load of an old save must not
     depend on which of those came first: the scope string decides the result,
     never the call order. All randomness inside fn still flows through FB.rng
     and friends, so nothing here reaches for Math.random. */
  FB.withSeed = function (scope, fn) {
    const prev = FB.getRngState();
    FB.seedRng(FB.hashSeed(String(scope)));
    try { return fn(); } finally { FB.setRngState(prev); }
  };

  /* Scope string for one step of world creation: the world seed and bookmark
     (never the whole start code, so a political world does not vary with the
     household picked in it) plus a key naming the step and, where the step
     makes several independent things, the stored id of this one. Keys name
     what is made and never its position, so adding or removing one
     declaration leaves the draws of every other unchanged. */
  FB.creationScope = function (state, key) {
    return 'create|' + String((state && state.seed) || '').split('-')[0] + '|' +
      ((state && state.start && state.start.id) || '867') + '|' + key;
  };

  FB.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };

  /* Scoped, additive player protections shared by management assistants.
     A protection is advisory to automation and batch recommendations; the
     corresponding manual screen may still let the player remove it and act.
     Arrays keep arbitrary generated ids safe as JSON keys and make old saves
     need no migration. Read paths never create or normalize save state. */
  FB.protectionIds = function (state, scope) {
    const protections = state && state.player && state.player.protections;
    const ids = protections && protections[scope];
    return Array.isArray(ids) ? ids : [];
  };
  FB.isProtected = function (state, scope, id) {
    if (id === undefined || id === null) return false;
    return FB.protectionIds(state, scope).indexOf(String(id)) >= 0;
  };
  FB.setProtected = function (state, scope, id, protectedValue) {
    if (!state || !state.player || !scope || id === undefined || id === null) {
      return false;
    }
    const key = String(id);
    let protections = state.player.protections;
    if (!protections || typeof protections !== 'object' ||
        Array.isArray(protections)) {
      if (!protectedValue) return false;
      protections = state.player.protections = {};
    }
    let ids = protections[scope];
    if (!Array.isArray(ids)) {
      if (!protectedValue) return false;
      ids = protections[scope] = [];
    }
    const at = ids.indexOf(key);
    if (protectedValue && at < 0) ids.push(key);
    else if (!protectedValue && at >= 0) ids.splice(at, 1);
    if (!ids.length) delete protections[scope];
    return FB.isProtected(state, scope, key);
  };

  /* A title's broad social audience. Political position (vassal, sovereign,
     liege) stays orthogonal: two counts share a societal role even when only
     one answers to a king. */
  FB.SOCIETAL_ROLES = ['serf', 'commoner', 'gentry', 'lord', 'crowned'];
  FB.societalRole = function (stateOrTier) {
    const tier = typeof stateOrTier === 'number'
      ? stateOrTier
      : (stateOrTier && stateOrTier.player ? stateOrTier.player.tier : 0);
    return FB.station.societalRole(tier, typeof stateOrTier === 'number' ? undefined : stateOrTier);
  };

  /* deterministic 2D hash noise in [0,1), independent of the RNG stream */
  FB.noise2 = function (x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  /* ---------- Mercator projection: lon/lat -> grid px ---------- */
  const DEG = Math.PI / 180;
  function mercY(lat) { return Math.log(Math.tan(Math.PI / 4 + (lat * DEG) / 2)) / DEG; }

  FB.proj = { W: 0, H: 0, scale: 0, lonMin: 0, mercTop: 0 };

  /* The projection window and grid width come from the active geography
     base (data/geographies.js); the world build passes them explicitly. */
  FB.initProjection = function (gridW, bounds) {
    const b = bounds || FB.activeGeography.bounds;
    const spanLon = b.lonMax - b.lonMin;
    const top = mercY(b.latMax), bot = mercY(b.latMin);
    FB.proj.W = gridW;
    FB.proj.scale = gridW / spanLon;
    FB.proj.H = Math.round((top - bot) * FB.proj.scale);
    FB.proj.lonMin = b.lonMin;
    FB.proj.mercTop = top;
  };
  FB.lonToX = function (lon) { return (lon - FB.proj.lonMin) * FB.proj.scale; };
  FB.latToY = function (lat) { return (FB.proj.mercTop - mercY(lat)) * FB.proj.scale; };

  /* ---------- misc ---------- */
  let _uid = 1;
  FB.uid = function () { return 'c' + (_uid++); };
  FB.setUidCounter = function (n) { _uid = n; };
  FB.getUidCounter = function () { return _uid; };

  FB.SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  FB.dateOrdinal = function (date) {
    return date.year * 360 + date.season * 90 + (date.day - 1);
  };
  FB.dateFromOrdinal = function (ordinal) {
    const year = Math.floor(ordinal / 360);
    let rest = ordinal - year * 360;
    const season = Math.floor(rest / 90);
    rest -= season * 90;
    return { year:year, season:season, day:rest + 1 };
  };
  FB.startOf = function (state) {
    const start = state && state.start;
    return start ? {
      id:start.id || '867',
      year:start.year,
      season:start.season === undefined ? 0 : start.season,
      day:start.day === undefined ? 1 : start.day
    } : { id:'867', year:867, season:0, day:1 };
  };
  /* Turn deadlines are converted through the saved current date, not a
     hard-coded epoch. This works for old v3 saves and every bookmark date. */
  FB.dateAtTurn = function (state, turn) {
    const delta = Number(turn) - Number(state.turn || 0);
    return FB.dateFromOrdinal(FB.dateOrdinal(state.date) + delta);
  };
  FB.campaignYears = function (state) {
    const start = FB.startOf(state);
    return Math.max(0,
      Math.floor((FB.dateOrdinal(state.date) - FB.dateOrdinal(start)) / 360));
  };
  FB.seasonName = function (season) {
    const name = FB.SEASONS[season] || '';
    return FB.T ? FB.T(name) : name;
  };

  /* coarse-pointer (touch) devices hide keyboard hint badges */
  FB.isTouch = typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  /* phone-sized screens (matches the css mobile breakpoint) */
  FB.isSmallScreen = function () {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 820px), (max-height: 520px)').matches;
  };

  /* ---------- distribution / host detection ----------
     Which target is the game running on? Lets features be gated per platform
     at runtime — one main branch, no git surgery — as the complement to the
     per-release notes\itch-release deploy tool. itch HTML5 games run inside an
     iframe served from itch content CDNs (itch.zone / hwcdn.net), not itch.io
     itself, so match those hosts. */
  FB.platform = (function () {
    let host = '', proto = '';
    try { host = (window.location.hostname || '').toLowerCase(); } catch (e) {}
    try { proto = (window.location.protocol || '').toLowerCase(); } catch (e) {}
    const isFile = proto === 'file:' || host === '';
    const isLocal = isFile || host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    const isItch = /(^|\.)itch\.(zone|io)$/.test(host) || /(^|\.)hwcdn\.net$/.test(host);
    const isPlay = proto === 'https:' && host === 'play.fallowborn.com';
    const name = isItch ? 'itch' : (isPlay ? 'play' : (isLocal ? 'local' : 'web'));
    return { name: name, host: host, isItch: isItch, isPlay: isPlay,
      isLocal: isLocal, isFile: isFile };
  })();

  /* Storage scope. A test build served under a branch path on a shared
     origin sets window.FB_STORAGE_SCOPE (lowercase letters, digits and dashes)
     so its saves, settings, language, automation and mods never mix with
     another build there. Every other distribution leaves it unset, which keeps
     each existing key and database name exactly as before. An optional
     window.FB_BUILD_LABEL names the test build on the title screen. */
  FB.storageScope = (function () {
    const scope = window.FB_STORAGE_SCOPE;
    return typeof scope === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(scope) ? scope : '';
  })();
  FB.storageKey = function (name) {
    return FB.storageScope ? name + '@' + FB.storageScope : name;
  };
  FB.buildLabel = (function () {
    const label = window.FB_BUILD_LABEL;
    return typeof label === 'string' ? label.slice(0, 80) : '';
  })();

  /* Install metadata belongs only to the first-party hosted origin. Keeping it
     out of static index markup avoids file:// and itch manifest fetches. */
  if (FB.platform.isPlay) {
    try {
      const theme = document.createElement('meta');
      const manifest = document.createElement('link');
      theme.name = 'theme-color';
      theme.content = '#171310';
      manifest.rel = 'manifest';
      manifest.href = '/manifest.webmanifest';
      document.head.appendChild(theme);
      document.head.appendChild(manifest);
    } catch (error) {
      /* Install metadata is progressive enhancement. */
    }
  }

  /* Per-platform feature switches. Map a feature name to the platforms it is
     HIDDEN from: an array of platform names ('itch','play','local','web'), or
     true to hide everywhere, or a function(platform) returning truthy to hide.
     Anything not listed is enabled everywhere. Gate code with FB.feature(name),
     or read FB.platform.isItch / .isPlay directly. Example:
       FB.FEATURES = { experimentalWar: ['itch'] };  // off on itch, on elsewhere
       if (FB.feature('experimentalWar')) { ... } */
  FB.FEATURES = FB.FEATURES || {};
  FB.feature = function (name) {
    const rule = FB.FEATURES[name];
    if (rule == null) return true;              // unlisted -> on everywhere
    if (rule === true) return false;            // hard-off everywhere
    if (typeof rule === 'function') {
      try { return !rule(FB.platform); } catch (e) { return true; }
    }
    for (let i = 0; i < rule.length; i++) {
      if (rule[i] === FB.platform.name) return false;   // hidden on this platform
    }
    return true;
  };

  FB.esc = function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /* color helpers for map tinting */
  FB.hexToRgb = function (hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  FB.mix = function (c1, c2, t) {
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * t),
      Math.round(c1[1] + (c2[1] - c1[1]) * t),
      Math.round(c1[2] + (c2[2] - c1[2]) * t)
    ];
  };

  function standard(ctx, hash, c1, c2) {
    ctx.strokeStyle = '#d8b24a'; ctx.lineWidth = 0.045;
    ctx.beginPath(); ctx.moveTo(0.2, 0.04); ctx.lineTo(0.2, 0.96); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.24, 0.12); ctx.lineTo(0.9, 0.12);
    ctx.lineTo(0.9, 0.7); ctx.lineTo(0.57, 0.61); ctx.lineTo(0.24, 0.7);
    ctx.closePath(); ctx.fillStyle = c1; ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.fillRect(0.3, 0.22, 0.54, 0.12);
    ctx.fillRect(0.3 + (hash >>> 5) % 3 * 0.16, 0.37, 0.14, 0.15);
  }
  function medallion(ctx, c1) {
    ctx.beginPath(); ctx.arc(0.5, 0.5, 0.42, 0, Math.PI * 2);
    ctx.fillStyle = c1; ctx.fill();
    ctx.strokeStyle = '#d8b24a'; ctx.lineWidth = 0.045; ctx.stroke();
  }
  function chiRho(ctx, hash, c1, c2) {
    medallion(ctx, c1);
    ctx.strokeStyle = c2; ctx.lineWidth = 0.055;
    ctx.beginPath(); ctx.moveTo(0.5, 0.21); ctx.lineTo(0.5, 0.8);
    ctx.moveTo(0.29, 0.39); ctx.lineTo(0.71, 0.75);
    ctx.moveTo(0.71, 0.39); ctx.lineTo(0.29, 0.75);
    ctx.moveTo(0.5, 0.21);
    ctx.bezierCurveTo(0.79, 0.15, 0.79, 0.46, 0.5, 0.44); ctx.stroke();
  }
  function tamga(ctx, hash, c1, c2) {
    medallion(ctx, c1);
    ctx.strokeStyle = c2; ctx.lineWidth = 0.055;
    ctx.beginPath(); ctx.moveTo(0.5, 0.23); ctx.lineTo(0.5, 0.76);
    ctx.moveTo(0.29, 0.28); ctx.lineTo(0.29, 0.48);
    ctx.lineTo(0.71, 0.48); ctx.lineTo(0.71, 0.28);
    const spread = 0.12 + (hash >>> 5) % 3 * 0.035;
    ctx.moveTo(0.5 - spread, 0.77); ctx.lineTo(0.5, 0.63);
    ctx.lineTo(0.5 + spread, 0.77); ctx.stroke();
  }
  const EMBLEMS = { standard:standard, chi_rho:chiRho, tamga:tamga };
  FB.isEmblemStyle = function (id) {
    return id === 'heraldry' || Object.prototype.hasOwnProperty.call(EMBLEMS, id);
  };
  FB.emblemStyle = function (state) {
    if (state === null) return 'heraldry'; // explicit title-shell art
    if (state === undefined) state = FB.state;
    const id = FB.campaignEra ? FB.campaignEra(state) : null;
    const era = id && FBDATA.eras[id];
    return era && FB.isEmblemStyle(era.emblem) ? era.emblem : 'heraldry';
  };
  FB.crestVisualKey = function (seed, state) {
    return FB.emblemStyle(state) + '|' + String(seed || 'Fallowborn');
  };

  /* Procedural house art. The default shield's paths and hash stay intact. */
  FB.drawCrest = function (canvas, seedStr, state) {
    if (!canvas || typeof canvas.getContext !== 'function') return false;
    let ctx;
    try {
      ctx = canvas.getContext('2d');
    } catch (error) {
      return false;
    }
    if (!ctx) return false;
    seedStr = String(seedStr || 'Fallowborn');
    const w = canvas.width, h = canvas.height;
    let hsh = 0;
    for (let i = 0; i < seedStr.length; i++) hsh = (Math.imul(hsh, 31) + seedStr.charCodeAt(i)) | 0;
    const hue1 = ((hsh >>> 3) % 360), hue2 = (hue1 + 120 + ((hsh >>> 9) % 120)) % 360;
    const c1 = 'hsl(' + hue1 + ',55%,38%)', c2 = 'hsl(' + hue2 + ',60%,62%)';
    ctx.clearRect(0, 0, w, h);
    const style = FB.emblemStyle(state);
    if (style !== 'heraldry') {
      ctx.save(); ctx.scale(w, h);
      EMBLEMS[style](ctx, hsh, c1, c2);
      ctx.restore();
      return true;
    }
    // shield path
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.08);
    ctx.lineTo(w * 0.9, h * 0.08);
    ctx.lineTo(w * 0.9, h * 0.55);
    ctx.quadraticCurveTo(w * 0.9, h * 0.85, w * 0.5, h * 0.97);
    ctx.quadraticCurveTo(w * 0.1, h * 0.85, w * 0.1, h * 0.55);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = c1; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    const pat = (hsh >>> 5) % 5;
    if (pat === 0) ctx.fillRect(w * 0.38, 0, w * 0.24, h);                    // pale
    else if (pat === 1) ctx.fillRect(0, h * 0.36, w, h * 0.24);               // fess
    else if (pat === 2) {                                                     // bend
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.3, 0);
      ctx.lineTo(w, h * 0.7); ctx.lineTo(w, h); ctx.lineTo(w * 0.7, h);
      ctx.lineTo(0, h * 0.3); ctx.closePath(); ctx.fill();
    } else if (pat === 3) {                                                   // chevron
      ctx.beginPath(); ctx.moveTo(0, h * 0.6); ctx.lineTo(w * 0.5, h * 0.25);
      ctx.lineTo(w, h * 0.6); ctx.lineTo(w, h * 0.8); ctx.lineTo(w * 0.5, h * 0.45);
      ctx.lineTo(0, h * 0.8); ctx.closePath(); ctx.fill();
    } else {                                                                  // cross
      ctx.fillRect(w * 0.4, 0, w * 0.2, h); ctx.fillRect(0, h * 0.3, w, h * 0.2);
    }
    ctx.restore();
    // border
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.08);
    ctx.lineTo(w * 0.9, h * 0.08);
    ctx.lineTo(w * 0.9, h * 0.55);
    ctx.quadraticCurveTo(w * 0.9, h * 0.85, w * 0.5, h * 0.97);
    ctx.quadraticCurveTo(w * 0.1, h * 0.85, w * 0.1, h * 0.55);
    ctx.closePath();
    ctx.strokeStyle = '#d8b24a'; ctx.lineWidth = Math.max(1.5, w * 0.05); ctx.stroke();
    return true;
  };

  /* crest markup for cards: painted by FB.paintCrests once the html lands */
  FB.crestTag = function (seed, w, h) {
    return '<canvas class="crest" data-seed="' + FB.esc(seed) + '" width="' + w + '" height="' + h + '"></canvas>';
  };
  FB.paintCrests = function (root) {
    if (!root) return;
    const list = root.querySelectorAll('canvas.crest[data-seed]');
    for (let i = 0; i < list.length; i++) FB.drawCrest(list[i], list[i].getAttribute('data-seed'));
  };
})();
