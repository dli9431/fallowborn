/* Fallowborn — runtime mod loader (JSON merged over FBDATA)
   Mods persist in localStorage and re-apply on every page load,
   BEFORE the world is generated. Bundled mods (mods/*.js scripts)
   register into window.FBMODS and are toggled from the Mods dialog;
   the enabled ids persist in localStorage too. See docs/MODDING.md. */
window.FB = window.FB || {};
window.FBMODS = window.FBMODS || [];

(function () {
  'use strict';

  const M = {};
  FB.mods = M;
  const KEY = FB.storageKey('fb_mods');
  const BKEY = FB.storageKey('fb_mods_bundled');
  const legacyWorldBookmarkId = FBDATA.defaultBookmark;
  let currencySupplied = false;
  let currencyInvalid = false;
  let legacyBookmarkLimited = false;
  let effectiveFingerprint = '';
  let modFailure = '';
  const authoringRoots = ['fortProfiles','siegeSupportProfiles','buildingProfiles','positionRules','policyGovernance','marketRaidYields','authoringDefaults','actionPolicies','rulerFaithTargets','federateServiceStarts','federateMigrations','rankPrestigeYearly','historicalAmbitions','federateContractTerms','tenureArchetypes','tenureDuties','tenureRights','freedomBargaining','freedomTerms','storyInstances','focusRoutines','deedRoutines','deedEvents','eventChances','eventSubscriptions','tournamentRules','councilSeatRoles','enterpriseMechanics','specializationMarketEffects','householdStandardDemand','abbeys','householdServiceRoles','religiousOfficeRanks','papacyRules','travelRules','travelDefaults','parliamentAgendas','agencyRules','quickStarts','traitMechanics','authorityOffices','legitimacySources','customaryBases','storyPlacements'];
  const authoredRoots = Object.create(null);
  authoringRoots.push('aiDecisionPolicies');
  authoringRoots.push('industryLaws');
  authoringRoots.push('holyWarCauses');
  authoringRoots.push('risePaths');
  authoringRoots.push('freedomRoutes');
  authoringRoots.push('governmentLadders');
  authoringRoots.push('systemFollows');
  authoringRoots.push('rulerConversionTargets');
  authoringRoots.push('courtChanges');
  authoringRoots.push('governmentPowers');
  authoringRoots.push('herdKinds');
  authoringRoots.push('herdPerils');
  authoringRoots.push('actionRoles');
  authoringRoots.push('focusDefaults');
  authoringRoots.push('focusSuccessors');
  authoringRoots.push('captivityProfiles');
  authoringRoots.push('gatheringFactions');
  authoringRoots.push('mapLook');
  let baseCatalogues = null;
  let baseRootFingerprints = null;
  let installedCatalogues = null;
  let compatibilityProof = null;
  // Failed predecessor proofs for one exact input set, keyed by declaration.
  let compatibilityFailure = null;
  let applyingStored = false;
  var timingAllowed = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(location.hostname);
  var timingEnabled = timingAllowed && /(?:^|[?&])modTiming=1(?:&|$)/.test(location.search);
  var timingRows = [];
  M.timing = {
    enable:function (on) { timingEnabled = timingAllowed && !!on; timingRows = []; return timingEnabled; },
    read:function () { return timingRows.map(function (row) { return Object.assign({}, row); }); }
  };
  function timeStart() { return timingEnabled ? performance.now() : null; }
  function timeEnd(kind, start, facts) {
    if (start === null) return;
    var row = Object.assign({ operation:kind, elapsedMs:performance.now() - start }, facts || {});
    timingRows.push(row); if (timingRows.length > 64) timingRows.shift();
  }
  function captureBaseCatalogues() {
    if (baseCatalogues) return;
    var started = timeStart(), definitions = {};
    // Retain read-only auxiliary references; copy only the authorable inputs.
    // Generated locale/music catalogues never enter this serialized snapshot.
    Object.keys(PUBLIC_KEYS).concat(['faithDefaults','defaultGeography']).forEach(function (key) {
      if (own(FBDATA, key)) definitions[key] = FBDATA[key];
    });
    var serialized = null;
    try {
      var snapshot = FB.contentValues.jsonSnapshot(definitions);
      if (started !== null) serialized = JSON.stringify(snapshot);
      baseCatalogues = Object.assign({}, FBDATA, snapshot);
    } finally {
      timeEnd('base_snapshot', started, { roots:Object.keys(definitions).length,
        jsonCodeUnits:serialized === null ? 0 : serialized.length, accepted:!!baseCatalogues });
    }
  }

  M.assertReady = function () {
    if (modFailure) throw new Error(modFailure);
  };

  /* Canonical JSON and synchronous SHA-256 keep file:// saves independent of
     WebCrypto availability. This runs at mod installation, never per tick. */
  var valueFingerprints = new WeakMap();
  M.fingerprint = function (value) {
    var normalized = FB.contentValues.jsonSnapshot(value);
    var retained = normalized && typeof normalized === 'object';
    if (retained && valueFingerprints.has(normalized)) return valueFingerprints.get(normalized);
    var text = FB.contentValues.canonical(normalized);
    // UTF-8 needs at most three bytes per UTF-16 code unit. Reserve padding
    // once; avoid growing boxed byte arrays for complete world catalogues.
    var bytes = new Uint8Array(Math.ceil((text.length * 3 + 9) / 64) * 64), length = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length &&
          text.charCodeAt(i + 1) >= 0xdc00 && text.charCodeAt(i + 1) <= 0xdfff)
        c = 0x10000 + ((c - 0xd800) << 10) + text.charCodeAt(++i) - 0xdc00;
      else if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
      if (c < 128) bytes[length++] = c;
      else if (c < 2048) { bytes[length++] = 192 | c >> 6; bytes[length++] = 128 | c & 63; }
      else if (c < 65536) { bytes[length++] = 224 | c >> 12; bytes[length++] = 128 | c >> 6 & 63; bytes[length++] = 128 | c & 63; }
      else { bytes[length++] = 240 | c >> 18; bytes[length++] = 128 | c >> 12 & 63; bytes[length++] = 128 | c >> 6 & 63; bytes[length++] = 128 | c & 63; }
    }
    var bits = length * 8;
    bytes[length++] = 128;
    while (length % 64 !== 56) length++;
    var high = Math.floor(bits / 4294967296), low = bits >>> 0;
    for (i = 3; i >= 0; i--) bytes[length++] = high >>> (i * 8) & 255;
    for (i = 3; i >= 0; i--) bytes[length++] = low >>> (i * 8) & 255;
    var h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var k = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    function rotate(n, by) { return n >>> by | n << (32 - by); }
    var w = new Int32Array(64);
    for (var offset = 0; offset < length; offset += 64) {
      var a = h[0], b = h[1], c0 = h[2], d = h[3], e = h[4], f = h[5], g = h[6], h0 = h[7];
      for (i = 0; i < 64; i++) {
        if (i < 16) {
          var j = offset + i * 4;
          w[i] = bytes[j] << 24 | bytes[j + 1] << 16 | bytes[j + 2] << 8 | bytes[j + 3];
        } else {
          var x = w[i - 15], y = w[i - 2];
          w[i] = (w[i - 16] + (rotate(x,7) ^ rotate(x,18) ^ x >>> 3) +
            w[i - 7] + (rotate(y,17) ^ rotate(y,19) ^ y >>> 10)) | 0;
        }
        var t1 = (h0 + (rotate(e,6) ^ rotate(e,11) ^ rotate(e,25)) +
          ((e & f) ^ (~e & g)) + k[i] + w[i]) | 0;
        var t2 = ((rotate(a,2) ^ rotate(a,13) ^ rotate(a,22)) + ((a & b) ^ (a & c0) ^ (b & c0))) | 0;
        h0 = g; g = f; f = e; e = (d + t1) | 0; d = c0; c0 = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0;
      h[2] = (h[2] + c0) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0;
      h[6] = (h[6] + g) | 0; h[7] = (h[7] + h0) | 0;
    }
    var fingerprint = h.map(function (n) { return ('00000000' + (n >>> 0).toString(16)).slice(-8); }).join('');
    if (retained) valueFingerprints.set(normalized,fingerprint);
    return fingerprint;
  };

  function own(obj, key) {
    return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
  }

  /* JSON.parse keeps "__proto__" as an ordinary own key, but assigning that
     key into a table replaces the table's prototype. Mods may not use the
     reserved prototype names as object keys at any depth. */
  function reservedKey(key) {
    return key === '__proto__' || key === 'constructor' || key === 'prototype';
  }
  // Returns the first reserved key path in deterministic key order, or ''.
  function reservedKeyPath(value) {
    const seen = new WeakSet();
    function visit(row, path) {
      if (!row || typeof row !== 'object' || seen.has(row)) return '';
      seen.add(row);
      if (Array.isArray(row)) {
        for (let i = 0; i < row.length; i++) {
          const found = visit(row[i], path + '[' + i + ']');
          if (found) return found;
        }
        return '';
      }
      const keys = Object.keys(row);
      for (let i = 0; i < keys.length; i++) {
        const next = path ? path + '.' + keys[i] : keys[i];
        if (reservedKey(keys[i])) return next;
        const found = visit(row[keys[i]], next);
        if (found) return found;
      }
      return '';
    }
    return visit(value, '');
  }

  function readAll() {
    try {
      var rows = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(rows) || rows.some(function (row) { return typeof row !== 'string'; }))
        throw new Error('Expected a list of JSON mods.');
      return rows;
    } catch (e) { modFailure = 'Unreadable stored mod configuration: ' + e.message; return []; }
  }

  function readEnabled() {
    try {
      var rows = JSON.parse(localStorage.getItem(BKEY) || '[]');
      if (!Array.isArray(rows) || rows.some(function (row, i) { return typeof row !== 'string' || rows.indexOf(row) !== i; }))
        throw new Error('Expected unique bundled mod ids.');
      return rows;
    } catch (e) { modFailure = 'Unreadable enabled mod configuration: ' + e.message; return []; }
  }

  M.bundled = function () { return window.FBMODS; };

  M.isEnabled = function (id) { return readEnabled().indexOf(id) !== -1; };

  M.toggle = function (id) {
    const on = readEnabled();
    const i = on.indexOf(id);
    if (i === -1) on.push(id); else on.splice(i, 1);
    try { localStorage.setItem(BKEY, JSON.stringify(on)); }
    catch (e) {
      if (FB.ui) FB.ui.toast('Could not store mod setting: {message}', { message: e.message });
      return;
    }
    _sig = null; compatibilityProof = null; compatibilityFailure = null;
    location.reload();
  };

  M.count = function () { return readAll().length + readEnabled().length; };
  // Menu previews read declarations only. Installation, signatures and every
  // validation remain deferred until the player requests campaign content.
  M.menuDeclarations = function () {
    var enabled = readEnabled(), result = M.bundled().filter(function (mod) {
      return enabled.indexOf(mod.id) >= 0;
    }).map(function (mod) { return mod.data; });
    readAll().forEach(function (text) {
      try {
        const declaration = JSON.parse(text);
        if (!reservedKeyPath(declaration)) result.push(declaration);
      } catch (error) { /* applyStored owns the diagnostic */ }
    });
    return result;
  };
  M.currencyInvalid = function () { return currencyInvalid; };
  M.bookmarkAvailable = function (id) {
    return !modFailure && (id !== '1066' || !legacyBookmarkLimited);
  };
  M.bookmarkWarning = function () {
    return legacyBookmarkLimited
      ? 'Spring 1066 is hidden for new games because an active legacy mod changes the world without providing a complete 1066 bookmark. Existing matching saves can still load.'
      : '';
  };

  /* the stored mods as {name, kb} for display — a mod may carry an
     optional cosmetic "name" field (ignored by the merge) */
  M.list = function () {
    const out = [];
    for (const text of readAll()) {
      let name = 'Unnamed mod';
      try {
        const m = JSON.parse(text);
        if (m && typeof m.name === 'string' && m.name) name = m.name;
      } catch (e) { name = 'Broken mod (bad JSON)'; }
      out.push({ name: name, kb: Math.max(1, Math.round(text.length / 1024)) });
    }
    return out;
  };

  /* The signature binds stored configuration to the validated effective data,
     including bundled payloads and inherited definitions. The unmodded base
     remains ''. Every successful apply invalidates this session cache. */
  let _sig = null;
  M.sig = function () {
    M.assertReady();
    if (_sig === null) _sig = computeSig();
    return _sig;
  };
  function computeSig() {
    const all = readAll();
    const on = readEnabled().slice().sort();
    M.assertReady();
    if (!all.length && !on.length && !effectiveFingerprint) return '';
    if (!effectiveFingerprint) throw new Error('The active mod catalogue has not been validated.');
    return 'effective-1-' + M.fingerprint({stored:all, bundled:on, catalogue:effectiveFingerprint});
  }

  function catalogueDefinitions(data, roots) {
    var effective = {};
    Object.keys(PUBLIC_KEYS).concat(['faithDefaults','defaultGeography']).forEach(function (key) {
      if (roots && authoringRoots.indexOf(key) >= 0 && !roots[key]) return;
      // An optional new claim catalogue cannot restamp unchanged older mods.
      // Claims themselves pin their exact native definition on first review.
      if (roots && (key === 'episcopalClaims' || key === 'religiousCases') && !roots[key]) return;
      if (own(data, key)) effective[key] = data[key];
    });
    if (roots && effective.religiousCases) {
      // Keep the pre-extension signature for mods that inherit a native
      // profile with a prospective fee option. Enacted terms pin the full
      // declaration in the court ledger.
      var cases = Object.assign({},effective.religiousCases), authored = roots.religiousProfiles || {};
      Object.keys(cases).forEach(function (id) {
        if (!own(cases[id] || {},'synodalFee') || own(authored,id)) return;
        var inherited = Object.assign({},cases[id]);
        delete inherited.synodalFee;
        cases[id] = inherited;
      });
      effective.religiousCases = cases;
    }
    if (roots && effective.techImpactReviews && !roots.synodalFeeImpact) {
      // This native review is metadata. Authored replacements remain exact.
      var features = Object.assign({},effective.techImpactReviews.features);
      delete features.synodal_settlement_fee;
      effective.techImpactReviews = Object.assign({},effective.techImpactReviews,{features:features});
    }
    if (roots) courtLifeSignatureView(effective, roots);
    return effective;
  }
  // Native authoring evidence for roots deliberately omitted from effective-1
  // until authored by a mod. Pin the predecessor's complete baseline, including
  // declaration order, rather than silently borrowing today's default tables.
  M.retainedCatalogueRoots = function () {
    if (!baseCatalogues) throw new Error('Retained catalogue evidence requires complete publication.');
    if (!baseRootFingerprints) {
      baseRootFingerprints = {};
      authoringRoots.forEach(function (key) {
        baseRootFingerprints[key] = own(baseCatalogues,key) ? M.fingerprint(JSON.stringify(baseCatalogues[key])) : null;
      });
    }
    return Object.assign({},baseRootFingerprints);
  };
  function sameDefinition(a, b) {
    if (a === undefined || b === undefined) return a === b;
    function equal(left,right) {
      if (left === right) return true;
      if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
      var keys = Object.keys(left);
      return keys.length === Object.keys(right).length && keys.every(function (key) {
        return own(right,key) && equal(left[key],right[key]);
      });
    }
    // Match fingerprint JSON semantics without allocating SHA byte buffers for
    // structural comparisons. Signature and native evidence hashing stay exact.
    return equal(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));
  }
  function transitionFault(path) { throw new Error(path); }
  function transitionData(value) {
    var count = 0, units = 0, parents = [];
    function visit(row, depth) {
      if (++count > 250000 || depth > 64) transitionFault('declaration.limits');
      if (typeof row === 'string') units += row.length;
      if (units > 4194304) transitionFault('declaration.limits');
      if (row === null || typeof row === 'string' || typeof row === 'boolean' ||
          typeof row === 'number' && isFinite(row)) return;
      if (!row || typeof row !== 'object' ||
          !Array.isArray(row) && Object.getPrototypeOf(row) !== Object.prototype && Object.getPrototypeOf(row) !== null ||
          parents.indexOf(row) >= 0) transitionFault('declaration.JSON');
      if (Object.getOwnPropertySymbols && Object.getOwnPropertySymbols(row).length) transitionFault('declaration.JSON');
      parents.push(row);
      Object.getOwnPropertyNames(row).forEach(function (key) {
        if (Array.isArray(row) && key === 'length') return;
        var field = Object.getOwnPropertyDescriptor(row,key);
        if (key === '__proto__' || !field.enumerable || !own(field,'value')) transitionFault('declaration.JSON');
        units += key.length; visit(field.value,depth + 1);
      });
      if (Array.isArray(row) && (Object.keys(row).length !== row.length || Object.keys(row).some(function (key) {
        return !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= row.length;
      }))) transitionFault('declaration.JSON');
      parents.pop();
    }
    visit(value,0);
  }
  function transitionFields(value, keys, path) {
    if (!plainObject(value) || Object.keys(value).some(function (key) { return keys.indexOf(key) < 0; }) ||
        keys.some(function (key) { return !own(value,key); })) transitionFault(path);
  }
  // Only a default revision pointer and an enumerated set of new revisions may
  // differ. In particular, no arbitrary paths or inferred historical removals
  // participate in the proof. Existing raw layers remain exact as authored.
  function transitionWorlds(before, after, declaration) {
    if (!plainObject(before) || !plainObject(after)) transitionFault('bookmarks.' + declaration.bookmarkId);
    var a = Object.assign({},before), b = Object.assign({},after);
    delete a.revision; delete a.revisions; delete b.revision; delete b.revisions;
    if (!sameDefinition(a,b)) transitionFault('bookmark.authoredRoot');
    var previous = before.revisions || {baseline:{}}, current = after.revisions;
    if (!plainObject(previous) || !plainObject(current)) transitionFault('bookmark.revisions');
    if (Object.keys(previous).length > 32 || Object.keys(current).length > 40) transitionFault('bookmark.revisions.limits');
    var added = Object.keys(current).filter(function (id) { return !own(previous,id); });
    if (!sameDefinition(added.slice().sort(),declaration.addedRevisions.slice().sort())) transitionFault('bookmark.addedRevisions');
    Object.keys(previous).forEach(function (id) {
      if (!own(current,id) || !sameDefinition(previous[id],current[id])) transitionFault('bookmark.revisions.' + id);
    });
    var retained = Array.isArray(declaration.retainedRevision) ? declaration.retainedRevision : [declaration.retainedRevision];
    if (declaration.addedRevisions.indexOf(after.revision) < 0 ||
        !own(previous,before.revision || 'baseline') || retained.some(function (id) { return !own(previous,id); }))
      transitionFault('bookmark.defaultRevision');
    var oldWorlds = FB.bookmarkRevisions(declaration.bookmarkId,before);
    var newWorlds = FB.bookmarkRevisions(declaration.bookmarkId,after);
    oldWorlds.forEach(function (world) {
      var revision = world.revision || 'baseline';
      var next = newWorlds.filter(function (row) { return (row.revision || 'baseline') === revision; })[0];
      if (!next || !sameDefinition(Object.assign({},world,{revision:revision}),next)) transitionFault('bookmark.effective.' + revision);
    });
  }
  function validateTransition(row) {
    transitionData(row);
    var fields = ['schema','id','bookmarkId','retainedRevision','predecessor','current','predecessorRoots','addedRevisions','bundled'];
    if (own(row,'sharedDefinitions')) fields.push('sharedDefinitions');
    transitionFields(row,fields,'declaration.fields');
    transitionFields(row.predecessorRoots,authoringRoots,'declaration.predecessorRoots');
    authoringRoots.forEach(function (key) {
      if (row.predecessorRoots[key] !== null && (typeof row.predecessorRoots[key] !== 'string' || !/^[a-f0-9]{64}$/.test(row.predecessorRoots[key])))
        transitionFault('declaration.predecessorRoots.' + key);
    });
    if (row.schema !== 1 || ['id','bookmarkId'].some(function (key) {
      return typeof row[key] !== 'string' || !/^[a-z0-9_]{1,100}$/i.test(row[key]);
    })) transitionFault('declaration.identity');
    var retained = Array.isArray(row.retainedRevision) ? row.retainedRevision : [row.retainedRevision];
    if (!retained.length || retained.length > 32 || retained.some(function (id,i) {
      return typeof id !== 'string' || !/^[a-z0-9_]{1,100}$/i.test(id) || retained.indexOf(id) !== i;
    })) transitionFault('declaration.retainedRevision');
    if (!Array.isArray(row.addedRevisions) || !row.addedRevisions.length || row.addedRevisions.length > 8 ||
        row.addedRevisions.some(function (id,i) { return typeof id !== 'string' || !/^[a-z0-9_]{1,100}$/i.test(id) || row.addedRevisions.indexOf(id) !== i; }))
      transitionFault('declaration.addedRevisions');
    if (!Array.isArray(row.bundled) || row.bundled.length > 16) transitionFault('declaration.bundled');
    row.bundled.forEach(function (bundle,i) {
      transitionFields(bundle,['id','data'],'declaration.bundled');
      if (typeof bundle.id !== 'string' || !bundle.id || bundle.id.length > 100 || !plainObject(bundle.data) ||
          row.bundled.some(function (other,j) { return j < i && other.id === bundle.id; })) transitionFault('declaration.bundled');
    });
    if (!plainObject(row.predecessor) || !plainObject(row.current) || row.predecessor.id !== row.bookmarkId || row.current.id !== row.bookmarkId)
      transitionFault('declaration.bookmarkId');
    transitionWorlds(row.predecessor,row.current,row);
    if (own(row,'sharedDefinitions')) {
      // Older declarations retain their exact three-root shape. Government
      // catalogue additions use the same absence/current-definition proof.
      var sharedRoots = ['religions','legalTraditions','startScenarios'];
      ['governmentForms','administrationProfiles','aristocraticProfiles'].forEach(function (root) {
        if (plainObject(row.sharedDefinitions) && own(row.sharedDefinitions,root)) sharedRoots.push(root);
      });
      transitionFields(row.sharedDefinitions,sharedRoots,'declaration.sharedDefinitions');
      var count = 0;
      Object.keys(row.sharedDefinitions).forEach(function (root) {
        var records = row.sharedDefinitions[root];
        if (!Array.isArray(records) || records.length > 32) transitionFault('declaration.sharedDefinitions.limits');
        records.forEach(function (record,i) {
          if (++count > 64) transitionFault('declaration.sharedDefinitions.limits');
          transitionFields(record,['id','predecessor','current'],'declaration.sharedDefinitions.' + root);
          if (typeof record.id !== 'string' || !/^[a-z][a-z0-9_]{0,99}$/.test(record.id) ||
              records.some(function (other,j) { return j < i && other.id === record.id; }) ||
              !plainObject(record.current)) transitionFault('declaration.sharedDefinitions.' + root);
          // Shared definitions used by saved actors cannot be replaced. New
          // identities are explicit additions, with absence as old evidence.
          if (root !== 'startScenarios') {
            if (record.predecessor !== null) transitionFault('declaration.sharedDefinitions.addition');
          } else {
            if (!plainObject(record.predecessor) || record.predecessor.id !== record.id || record.current.id !== record.id ||
                !record.predecessor.fixedProvinceId || !record.current.fixedProvinceId ||
                !sameDefinition(record.predecessor.bookmarkIds,[row.bookmarkId]) ||
                !sameDefinition(record.current.bookmarkIds,[row.bookmarkId])) transitionFault('declaration.sharedDefinitions.start');
            FB.bookmarkRevisions(row.bookmarkId,row.predecessor).forEach(function (world) {
              if (!sameDefinition(FB.startIdentity(record.predecessor,world),FB.startIdentity(record.current,world)))
                transitionFault('declaration.sharedDefinitions.startIdentity');
            });
          }
        });
      });
    }
  }
  function historicalDefinitions(catalogue,row,checkCurrent) {
    var result = Object.assign({},catalogue);
    Object.keys(row.sharedDefinitions || {}).forEach(function (root) {
      var records = row.sharedDefinitions[root];
      result[root] = root === 'startScenarios' ? catalogue[root].slice() : Object.assign({},catalogue[root]);
      records.forEach(function (record) {
        var index = root === 'startScenarios' ? result[root].findIndex(function (start) { return start.id === record.id; }) : -1;
        var actual = root === 'startScenarios' ? result[root][index] : result[root][record.id];
        if (checkCurrent && !sameDefinition(actual,record.current)) transitionFault('declaration.sharedDefinitions.current.' + root + '.' + record.id);
        if (root === 'startScenarios') {
          if (index < 0) transitionFault('declaration.sharedDefinitions.start');
          result[root][index] = record.predecessor;
        } else delete result[root][record.id];
      });
    });
    return result;
  }
  function replayCatalogue(base, stored, bundles) {
    var live = FBDATA, roots = Object.create(null);
    try {
      // Validators may normalize detached technology records. Never share
      // mutable predecessor data with the installer baseline or live world.
      var definitions = {};
      Object.keys(PUBLIC_KEYS).concat(['faithDefaults','defaultGeography']).forEach(function (key) {
        if (own(base,key)) definitions[key] = base[key];
      });
      window.FBDATA = Object.assign({},base,JSON.parse(JSON.stringify(definitions)));
      prepareRequirements({});
      bundles.map(function (row) { return row.data; }).concat(stored.map(function (text) { return JSON.parse(text); })).forEach(function (mod) {
        var prepared = prepareRequirements(mod), normalized = FB.titleIds.normalizeMod(mod);
        window.FBDATA = sameDefinition(mod,normalized) ? prepared.data : prepareRequirements(normalized).data;
        mod = normalized;
        authoringRoots.forEach(function (key) { if (own(mod,key)) roots[key] = true; });
        noteCourtLifeAuthoring(mod, roots);
        // A former policy record now sets its deed or focus routine, so the routine is authored.
        var legacyPolicies = own(mod,'actionPolicies') && FB.legacyActionPolicyRoutines ?
          FB.legacyActionPolicyRoutines(mod.actionPolicies,FBDATA.deedRoutines,FBDATA.focusRoutines) : null;
        if (legacyPolicies && Object.keys(legacyPolicies.deedRoutines).length) roots.deedRoutines = true;
        if (legacyPolicies && Object.keys(legacyPolicies.focusRoutines).length) roots.focusRoutines = true;
      });
      return {all:catalogueDefinitions(FBDATA,null),effective:catalogueDefinitions(FBDATA,roots)};
    } finally {
      window.FBDATA = live;
      FB.invalidateCultureData(); FB.invalidateReligionData(); FB.lexicon.reset();
    }
  }
  var activationAliases = ['provinces','realms','duchies','kingdoms','empires','straits','crossingClasses','scripted','balance'];
  function normalizedTechFingerprint(table) {
    var copy = JSON.parse(JSON.stringify(table));
    Object.keys(copy).forEach(function (id) { FB.normalizeTechDefinition(id,copy[id]); });
    return M.fingerprint(copy);
  }
  function sameStrings(a,b) {
    return a.length === b.length && a.every(function (text,i) { return text === b[i]; });
  }
  function projectedBalance(catalogue,stored,bundles) {
    var balance = Object.assign({},catalogue.balance), era = catalogue.eras[FB.activeEra];
    Object.assign(balance,era && era.balance,FB.activeBookmark && FB.activeBookmark.balance);
    bundles.map(function (row) { return row.data; }).concat(stored.map(function (text) { return JSON.parse(text); })).forEach(function (mod) {
      Object.keys(mod.balance || {}).forEach(function (key) {
        if (reservedKey(key)) return;
        var value = mod.balance[key];
        balance[key] = key === 'countyCommunityProjectPolicies' && plainObject(value)
          ? Object.assign({},balance[key],value) : value;
      });
    });
    return balance;
  }
  // Observe plain property values without repeatedly hashing the complete
  // catalogue. Any replacement, insertion, deletion, edit or accessor requires
  // a fresh proof. Activation's aliases and canonical tech defaults are separate.
  function observeDefinitions() {
    var roots = {}, observations = [], seen = new WeakSet(), count = 0;
    function capture(value) {
      if (!value || typeof value !== 'object' || seen.has(value)) return;
      seen.add(value);
      var keys = Object.keys(value), values = [];
      if ((count += keys.length) > 8000000) transitionFault('catalogue.limits');
      keys.forEach(function (key) {
        var field = Object.getOwnPropertyDescriptor(value,key);
        if (!field || !own(field,'value')) transitionFault('catalogue.accessor');
        values.push(field.value); capture(field.value);
      });
      observations.push({value:value,keys:keys,values:values});
    }
    Object.keys(PUBLIC_KEYS).concat(['faithDefaults','defaultGeography']).forEach(function (key) {
      if (activationAliases.indexOf(key) >= 0 || key === 'tech') return;
      roots[key] = {present:own(FBDATA,key),value:FBDATA[key]}; capture(FBDATA[key]);
    });
    return function () {
      return Object.keys(roots).every(function (key) {
        return own(FBDATA,key) === roots[key].present && FBDATA[key] === roots[key].value;
      }) && observations.every(function (row) {
        var keys = Object.keys(row.value);
        return sameStrings(keys,row.keys) && keys.every(function (key,i) {
          var field = Object.getOwnPropertyDescriptor(row.value,key);
          return field && own(field,'value') && field.value === row.values[i];
        });
      });
    };
  }
  // One transient proof can serve nested load preflights. Recheck exact native
  // evidence, JSON bytes, bundles and observed definitions on every request.
  M.saveCompatibility = function (data) {
    var signature = M.sig(), saved = data && data.mods;
    function result(ok, path, id) { return {compatible:ok,path:path || null,transition:id || null}; }
    if (saved === signature || saved === undefined && !signature) return result(true);
    // Lives exported from the retired CrazyGames edition used different content.
    if (/^crazygames-content-/.test(saved || '')) return result(false,'edition');
    if (typeof saved !== 'string' || !/^effective-1-[a-f0-9]{64}$/.test(saved) || !baseCatalogues)
      return result(false,'signature');
    var start = data && data.state && data.state.start;
    if (!start || typeof start.id !== 'string' || start.revision !== undefined && (typeof start.revision !== 'string' || !start.revision)) return result(false,'state.start');
    var declarations = FB.bookmarkSources.retainedCatalogueTransitions();
    if (declarations.length > 8) return result(false,'declaration.limits');
    var revision = start.revision === undefined ? 'baseline' : start.revision;
    // The signature covers every date. An additive transition also changes
    // signatures of campaigns in untouched worlds, which need the same proof.
    var ownRows = declarations.filter(function (row) { return row && row.bookmarkId === start.id; });
    var rows = ownRows.length ? ownRows.filter(function (row) {
      return Array.isArray(row.retainedRevision) ? row.retainedRevision.indexOf(revision) >= 0 : row.retainedRevision === revision;
    }) : declarations;
    if (!rows.length) return result(false,'transition.missing');
    // Each declaration proves every predecessor revision unchanged. Select by
    // the actual reconstructed signature, never by date alone or list order.
    // Duplicate successful proofs remain ambiguous; transitions never chain.
    try { rows.forEach(validateTransition); }
    catch (error) { return result(false,error.message); }
    var candidateProof = null, selectionKey = JSON.stringify(rows), checkedFailure = null;
    // A failed proof is reused only for the exact inputs a successful proof
    // checks: saved signature, world, catalogues, declaration, stored and
    // enabled mods, observed definitions and technology. Any change recomputes.
    function failureMatches(failed,keys) {
      if (!failed || failed.saved !== saved || failed.bookmarkId !== start.id || failed.revision !== revision ||
          failed.current !== effectiveFingerprint || failed.base !== baseCatalogues || failed.installed !== installedCatalogues ||
          !sameStrings(failed.stored,keys.stored) || !sameStrings(failed.enabled,keys.enabled)) return false;
      if (checkedFailure === failed) return true;
      if (!failed.observed() || failed.tech !== normalizedTechFingerprint(FBDATA.tech)) return false;
      checkedFailure = failed;
      return true;
    }
    function rememberFailure(keys,declarationKey,path) {
      var failed = compatibilityFailure;
      try {
        if (!failureMatches(failed,keys)) {
          failed = {saved:saved,bookmarkId:start.id,revision:revision,current:effectiveFingerprint,base:baseCatalogues,installed:installedCatalogues,
            stored:keys.stored.slice(),enabled:keys.enabled.slice(),observed:observeDefinitions(),tech:normalizedTechFingerprint(FBDATA.tech),faults:Object.create(null)};
          checkedFailure = failed;
        }
      } catch (error) { compatibilityFailure = null; return; }
      failed.faults[declarationKey] = path;
      compatibilityFailure = failed;
    }
    function prove(row) {
      var failureKeys = null, failureDeclaration = null, proofStarted = null;
      try {
        if (!sameDefinition(baseCatalogues.bookmarks[row.bookmarkId],row.current)) transitionFault('declaration.current');
        function savedWorld(catalogue) {
          var raw = catalogue.bookmarks && catalogue.bookmarks[start.id];
          if (!raw) transitionFault('state.start.id');
          var world = FB.bookmarkRevisions(start.id,raw).find(function (candidate) {
            return (candidate.revision || 'baseline') === revision;
          });
          if (!world) transitionFault('state.start.revision');
          // Older unlayered worlds omit the equivalent baseline stamp.
          return Object.assign({},world,{revision:revision});
        }
        savedWorld(installedCatalogues || {});
        var baselineRoots = M.retainedCatalogueRoots();
        authoringRoots.forEach(function (key) {
          if (baselineRoots[key] !== row.predecessorRoots[key]) transitionFault('catalogue.predecessorRoots.' + key);
        });
        var stored = readAll(), enabled = readEnabled(), bundles = M.bundled().filter(function (bundle) { return enabled.indexOf(bundle.id) >= 0; });
        M.assertReady();
        if (stored.length > 32 || enabled.length > 16 || stored.reduce(function (total,text) { return total + text.length; },0) > 4194304) transitionFault('configuration.limits');
        var expected = row.bundled.filter(function (bundle) { return enabled.indexOf(bundle.id) >= 0; });
        var payloads = bundles.map(function (bundle) { return {id:bundle.id,data:bundle.data}; });
        try { transitionData(payloads); } catch (payloadError) { transitionFault('bundled.JSON'); }
        if (JSON.stringify(payloads) !== JSON.stringify(expected) || bundles.length !== enabled.length)
          transitionFault('bundled.payloadsAndOrder');
        if (!installedCatalogues || !sameDefinition(projectedBalance(installedCatalogues,stored,bundles),FBDATA.balance))
          transitionFault('catalogue.live.balance');
        var declarationKey = JSON.stringify(row), enabledOrder = enabled.slice().sort(), cached = compatibilityProof;
        if (cached && cached.saved === saved && cached.bookmarkId === start.id && cached.revision === revision &&
            cached.current === effectiveFingerprint && cached.base === baseCatalogues && cached.declaration === declarationKey) {
          if (!sameStrings(cached.stored,stored) || !sameStrings(cached.enabled,enabledOrder)) transitionFault('configuration.changed');
          if (cached.observed() && cached.tech === normalizedTechFingerprint(FBDATA.tech)) {
            candidateProof = cached;
            return result(true,null,row.id);
          }
        }
        var keys = {stored:stored,enabled:enabledOrder}, failed = compatibilityFailure;
        if (failed && own(failed.faults,declarationKey) && failureMatches(failed,keys)) {
          timeEnd('compatibility_failure', timeStart(), {reused:true,path:failed.faults[declarationKey]});
          transitionFault(failed.faults[declarationKey]);
        }
        failureKeys = keys; failureDeclaration = declarationKey; proofStarted = timeStart();
        var current = installedCatalogues;
        if (!current) transitionFault('catalogue.current');
        // Activation projects only these legacy aliases and layered balance.
        // Every definition root used to resolve a retained campaign stays exact.
        Object.keys(current).forEach(function (key) {
          var expectedRoot = current[key], liveRoot = FBDATA[key];
          if (key === 'tech') {
            expectedRoot = normalizedTechFingerprint(expectedRoot); liveRoot = normalizedTechFingerprint(liveRoot);
          }
          var equal = authoringRoots.indexOf(key) >= 0
            ? JSON.stringify(expectedRoot) === JSON.stringify(liveRoot) : sameDefinition(expectedRoot,liveRoot);
          if (activationAliases.indexOf(key) < 0 && !equal) transitionFault('catalogue.live.' + key);
        });
        var predecessor = historicalDefinitions(baseCatalogues,row,true);
        predecessor.bookmarks = Object.assign({},baseCatalogues.bookmarks);
        predecessor.bookmarks[row.bookmarkId] = row.predecessor;
        predecessor = replayCatalogue(predecessor,stored,bundles);
        // The installed current side already includes the same ordered replay.
        // A mod may replace a start, but may not erase its retained meaning.
        var historicalCurrent = historicalDefinitions(current,row,false);
        Object.keys(row.sharedDefinitions || {}).forEach(function (root) {
          row.sharedDefinitions[root].forEach(function (record) {
            if (root !== 'startScenarios') {
              if (own(predecessor.all[root],record.id)) transitionFault('catalogue.sharedDefinitions.predecessor.' + root);
              return;
            }
            var oldStart = predecessor.all.startScenarios.find(function (start) { return start.id === record.id; });
            var newStart = current.startScenarios.find(function (start) { return start.id === record.id; });
            FB.bookmarkRevisions(row.bookmarkId,predecessor.all.bookmarks[row.bookmarkId]).forEach(function (world) {
              if (!sameDefinition(FB.startIdentity(oldStart,world),FB.startIdentity(newStart,world)))
                transitionFault('catalogue.sharedDefinitions.startIdentity');
            });
            var index = historicalCurrent.startScenarios.findIndex(function (start) { return start.id === record.id; });
            historicalCurrent.startScenarios[index] = oldStart;
          });
        });
        transitionWorlds(predecessor.all.bookmarks[row.bookmarkId],current.bookmarks[row.bookmarkId],row);
        if (!sameDefinition(savedWorld(predecessor.all),savedWorld(current))) transitionFault('bookmark.savedRevision');
        var oldRoots = Object.assign({},predecessor.all,{bookmarks:Object.assign({},predecessor.all.bookmarks)});
        var newRoots = Object.assign({},historicalCurrent,{bookmarks:Object.assign({},current.bookmarks)});
        delete oldRoots.bookmarks[row.bookmarkId]; delete newRoots.bookmarks[row.bookmarkId];
        var rootKeys = Object.keys(oldRoots);
        Object.keys(newRoots).forEach(function (key) { if (rootKeys.indexOf(key) < 0) rootKeys.push(key); });
        rootKeys.forEach(function (key) {
          if (!sameDefinition(oldRoots[key],newRoots[key])) transitionFault('catalogue.retainedDefinitions.' + key);
        });
        var exact = 'effective-1-' + M.fingerprint({stored:stored,bundled:enabledOrder,catalogue:M.fingerprint(predecessor.effective)});
        if (saved !== exact) transitionFault('signature.predecessor');
        candidateProof = {saved:saved,bookmarkId:start.id,revision:revision,current:effectiveFingerprint,base:baseCatalogues,declaration:declarationKey,
          stored:stored.slice(),enabled:enabledOrder,observed:observeDefinitions(),tech:normalizedTechFingerprint(FBDATA.tech)};
        return result(true,null,row.id);
      } catch (error) {
        if (failureKeys) {
          rememberFailure(failureKeys,failureDeclaration,error.message);
          timeEnd('compatibility_failure', proofStarted, {reused:false,path:error.message});
        }
        return result(false,error.message);
      }
    }
    // A successful selection proves the complete candidate set unambiguous.
    // Reuse it only when the set is byte-identical and the existing live-data,
    // JSON, bundle and saved-world guards still reuse that same proof object.
    // This avoids replaying known nonmatches at every nested load boundary.
    var selected = compatibilityProof;
    if (selected && selected.selection === selectionKey && selected.saved === saved &&
        selected.bookmarkId === start.id && selected.revision === revision &&
        selected.current === effectiveFingerprint && selected.base === baseCatalogues) {
      var selectedRow = rows.find(function (row) { return JSON.stringify(row) === selected.declaration; });
      if (selectedRow) {
        var reused = prove(selectedRow);
        if (reused.compatible && candidateProof === selected) return reused;
      }
    }
    var match = null, matchedProof = null, failure = result(false,'signature.predecessor');
    for (var i = 0; i < rows.length; i++) {
      var checked = prove(rows[i]);
      if (!checked.compatible) { failure = checked; continue; }
      if (match) { compatibilityProof = null; return result(false,'transition.ambiguous'); }
      match = checked;
      matchedProof = candidateProof;
    }
    if (match) {
      matchedProof.selection = selectionKey;
      compatibilityProof = matchedProof;
    }
    return match || failure;
  };

  M.store = function (jsonText) {
    let mod;
    try { mod = JSON.parse(jsonText); }
    catch (e) {
      if (FB.ui) FB.ui.toast('Invalid JSON: {message}', { message: e.message });
      return;
    }
    if (typeof mod !== 'object' || mod === null) { if (FB.ui) FB.ui.toast('Mod must be a JSON object.'); return; }
    const all = readAll();
    // re-applying a mod (same text, or same "name") replaces the stored
    // copy rather than stacking another on the pile
    let idx = -1;
    for (let i = 0; i < all.length && idx < 0; i++) {
      if (all[i] === jsonText) idx = i;
      else if (mod.name) {
        try {
          const o = JSON.parse(all[i]);
          if (o && o.name === mod.name) idx = i;
        } catch (e) { /* unreadable stored mod — leave it be */ }
      }
    }
    if (idx >= 0) all[idx] = jsonText; else all.push(jsonText);
    const requirementErrors = validateStoredStack(all);
    if (timingEnabled && window.console && console.info) console.info('Mod authoring timing', JSON.stringify(M.timing.read()));
    if (requirementErrors.length) {
      if (FB.ui) FB.ui.toast('Mod requirements failed: {message}', { message:requirementErrors.join(' ') });
      return false;
    }
    try { localStorage.setItem(KEY, JSON.stringify(all)); }
    catch (e) {
      if (FB.ui) FB.ui.toast('Could not store mod: {message}', { message: e.message });
      return;
    }
    _sig = null; compatibilityProof = null; compatibilityFailure = null;
    location.reload();
  };

  M.removeAt = function (i) {
    const all = readAll();
    if (i < 0 || i >= all.length) return;
    all.splice(i, 1);
    if (all.length) localStorage.setItem(KEY, JSON.stringify(all));
    else localStorage.removeItem(KEY);
    _sig = null; compatibilityProof = null; compatibilityFailure = null;
    location.reload();
  };

  M.clear = function () {
    localStorage.removeItem(KEY);
    localStorage.removeItem(BKEY);
    _sig = null; compatibilityProof = null; compatibilityFailure = null;
    location.reload();
  };

  /* merge one mod object into FBDATA. Validation rejects reserved keys first;
     these helpers also skip them so no table can acquire a new prototype. */
  function mergeById(list, additions, idKey) {
    for (const item of additions) {
      if (item && typeof item === 'object' && Object.keys(item).some(reservedKey)) continue;
      let replaced = false;
      for (let i = 0; i < list.length; i++) {
        if (list[i][idKey] === item[idKey]) { list[i] = item; replaced = true; break; }
      }
      if (!replaced) list.push(item);
    }
  }

  function mergeTable(table, additions) {
    for (const k in additions) if (own(additions, k) && !reservedKey(k)) table[k] = additions[k];
  }

  /* This is the complete public top-level runtime-mod surface. Tables that
     are generated artifacts or engine aliases are intentionally absent. */
  const PUBLIC_KEYS = {
    rulerFaithTargets:true, federateServiceStarts:true, federateMigrations:true,
    actionPolicies:true, deedRoutines:true,
    actionRoles:true,
    focusDefaults:true,
    focusSuccessors:true,
    rankPrestigeYearly:true,
    historicalAmbitions:true, federateContractTerms:true,
    name:true, bookmarks:true, defaultBookmark:true, eras:true, wardrobes:true,
    startScenarios:true, familyPresets:true, quickStarts:true, storyInstances:true, storyPlacements:true,
    authorityOffices:true, legitimacySources:true, customaryBases:true,
    focuses:true, focusRoutines:true, deedEvents:true, deeds:true, deedSections:true, countyCommunityPolicies:true,
    provinces:true, realms:true, empires:true, kingdoms:true, duchies:true,
    events:true, eventPacks:true, eventChances:true, eventSubscriptions:true, straits:true, crossingClasses:true, scripted:true,
    cultureTraditions:true, cultures:true, cultureDoctrineDefaults:true,
    doctrineCatalogs:true, religions:true, religiousPaths:true, religiousOfficeRanks:true,
    religiousAffiliations:true, religiousInstitutionProfiles:true, religiousActivities:true, religiousPatronage:true,
    episcopalClaims:true, holyWarCauses:true,
    religiousCases:true,
    traits:true, traitMechanics:true, aiDecisionPolicies:true,
    ailments:true, modifiers:true, buildings:true, forts:true, siteResourceProfiles:true,
    buildingInstitutionProfiles:true, buildingOperationProfiles:true, buildingProfiles:true, fortProfiles:true, productionGoods:true, productionRecipes:true, productionExchangeProfiles:true, productionProducerProfiles:true, siegeSupportProfiles:true, relayServiceProfiles:true,
    buildingSeasonProfiles:true, maritimeWorkProfiles:true,
    techDomains:true, techTraditions:true, tech:true, techCaps:true,
    capabilities:true,
    techImpactReviews:true, unitClasses:true, holdings:true, careers:true,
    positionRules:true, policyGovernance:true, marketRaidYields:true, authoringDefaults:true,
    positions:true, localCouncilMotions:true, industryLaws:true, feudalServiceCharters:true,
    tenureArchetypes:true, tenureDuties:true, tenureRights:true, freedomTerms:true, freedomBargaining:true,
    schooling:true, abbeys:true, householdServiceRoles:true, enterprises:true, enterpriseMechanics:true, specializationMarketEffects:true, householdStandardDemand:true, auctionLotTypes:true,
    householdStandards:true, marketGoods:true, marketEndowmentTypes:true,
    marketEndowments:true, travelPurposes:true, travelRules:true, travelDefaults:true, travelSites:true, tournaments:true, tournamentRules:true,
    finance:true, plots:true, intrigue:true, legalTraditions:true, justiceSentences:true, governmentForms:true, administrationProfiles:true, aristocraticProfiles:true, items:true, itemPools:true,
    rulerTraits:true, raidingTraditions:true, councilSeats:true, constituencyProfiles:true, mobileProfiles:true, civicProfiles:true, ecclesiasticalProfiles:true,
    councilRules:true, councilSeatRoles:true, politicalBlocs:true, parliamentAgendas:true, agencyRules:true,
    policies:true, elections:true, privileges:true, collectiveDemands:true,
    settlementNames:true, settlementSites:true, settlementLayouts:true, titles:true, papacy:true, papacyRules:true,
    currency:true, balance:true, land:true, seas:true, rivers:true,
    bounds:true, geographies:true, seasonKinds:true, climateZones:true,
    lexicons:true, architectureStyles:true, risePaths:true, freedomRoutes:true, governmentLadders:true, systemFollows:true,
    rulerConversionTargets:true,
    courtChanges:true,
    governmentPowers:true,
    herdKinds:true, herdPerils:true,
    captivityProfiles:true,
    gatheringFactions:true,
    mapLook:true
  };

  function plainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function fail(path, message) {
    throw new Error('Mod data ' + path + ' ' + message);
  }

  function onlyFields(value, allowed, path) {
    if (!plainObject(value)) fail(path, 'must be an object.');
    for (const key in value) {
      if (own(value, key) && !own(allowed, key)) {
        fail(path + '.' + key, 'is not recognized.');
      }
    }
  }

  function combinedTable(base, additions, path) {
    const out = {};
    for (const key in (base || {})) {
      if (own(base, key)) out[key] = base[key];
    }
    if (additions !== undefined) {
      if (!plainObject(additions)) fail(path, 'must be an object.');
      for (const key in additions) {
        if (own(additions, key) && reservedKey(key)) fail(path + '.' + key, 'is a reserved key.');
        if (own(additions, key)) out[key] = additions[key];
      }
    }
    return out;
  }

  function finiteNumber(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function validateIdList(list, path, known, allowEmpty) {
    if (!Array.isArray(list) || (!allowEmpty && !list.length)) {
      fail(path, 'must be ' + (allowEmpty ? 'an array.' : 'a non-empty array.'));
    }
    const seen = {};
    for (let i = 0; i < list.length; i++) {
      const id = list[i];
      if (typeof id !== 'string' || !id) {
        fail(path + '[' + i + ']', 'must be a non-empty id.');
      }
      if (seen[id]) fail(path, 'must not repeat ' + id + '.');
      if (known && !own(known, id)) fail(path, 'references unknown id ' + id + '.');
      seen[id] = true;
    }
  }

  function combinedList(base, additions, path) {
    if (!Array.isArray(additions)) fail(path, 'must be an array.');
    const out = (base || []).slice();
    const supplied = {};
    for (let i = 0; i < additions.length; i++) {
      const item = additions[i];
      if (!plainObject(item) || typeof item.id !== 'string' ||
          !/^[a-z][a-z0-9_]*$/.test(item.id)) {
        fail(path + '[' + i + '].id', 'must be a lowercase start-code id.');
      }
      if (supplied[item.id]) fail(path, 'must not repeat ' + item.id + '.');
      supplied[item.id] = true;
      let replaced = false;
      for (let j = 0; j < out.length; j++) {
        if (out[j].id === item.id) {
          out[j] = item;
          replaced = true;
          break;
        }
      }
      if (!replaced) out.push(item);
    }
    return out;
  }

  function cloneActionDefinition(definition) {
    const out = {};
    for (const key in definition) {
      if (!own(definition, key)) continue;
      const value = definition[key];
      if (key === 'choices' && Array.isArray(value)) {
        out[key] = value.map(function (choice) {
          return plainObject(choice) ? cloneActionDefinition(choice) : choice;
        });
      } else if ((key === 'availability' || key === 'visibility' || key === 'eligibility' ||
          key === 'costs' || key === 'effects' || key === 'seasonal' ||
          key === 'dailyEffects' || key === 'skillChances') &&
          plainObject(value)) {
        const nested = {};
        for (const field in value) {
          if (!own(value, field)) continue;
          nested[field] = Array.isArray(value[field])
            ? value[field].slice() : value[field];
        }
        out[key] = nested;
      } else {
        out[key] = Array.isArray(value) ? value.slice() : value;
      }
    }
    return out;
  }

  /* A record's variants after a mod's own: a new variant id appends after the
     record's earlier variants, and an id an earlier mod added is replaced in
     place. Shipped variant ids stay as authored. The catalogue validator
     checks the merged list. */
  function mergeActionVariants(existing, additions, kind, path) {
    if (!Array.isArray(additions)) fail(path + '.variants', 'must be an array.');
    const out = existing && Array.isArray(existing.variants)
      ? existing.variants.map(function (variant) { return JSON.parse(JSON.stringify(variant)); }) : [];
    const supplied = {};
    additions.forEach(function (variant, i) {
      const at = path + '.variants[' + i + ']';
      if (!plainObject(variant) || typeof variant.id !== 'string') fail(at, 'must be a variant record with an id.');
      if (own(supplied, variant.id)) fail(path + '.variants', 'must not repeat ' + variant.id + '.');
      supplied[variant.id] = true;
      if (existing && FB.builtinActionVariant && FB.builtinActionVariant(kind, existing.id, variant.id)) {
        fail(at + '.id', 'cannot replace the built-in variant ' + variant.id + '.');
      }
      const copy = JSON.parse(JSON.stringify(variant));
      const index = out.findIndex(function (row) { return row && row.id === variant.id; });
      if (index >= 0) out[index] = copy;
      else out.push(copy);
    });
    return out;
  }

  function actionOverrides(base, additions, kind) {
    const out = (base || []).map(cloneActionDefinition);
    if (additions === undefined) return out;
    if (!Array.isArray(additions)) fail(kind, 'must be an array.');
    const baselineAllowed = kind === 'focuses'
      ? { id:true, label:true, desc:true, order:true, eligibility:true,
          system:true, systems:true, variants:true,
          visibility:true, contexts:true, childhood:true, duesNote:true, art:true }
      : { id:true, label:true, desc:true, order:true, group:true, layoutGroup:true,
          section:true, actionTypeSection:true, availableWhileTraveling:true,
          cooldownDays:true, requiresTech:true, visibility:true, eligibility:true,
          system:true, systems:true, variants:true };
    const declarativeDeedAllowed = {
      id:true, handler:true, label:true, desc:true, order:true, group:true,
      layoutGroup:true,
      section:true, actionTypeSection:true, availableWhileTraveling:true,
      cooldownDays:true, spendsDay:true, requiresTech:true, visibility:true,
      eligibility:true, costs:true, effects:true, queueEvent:true,
      capability:true, choices:true, system:true, systems:true, variants:true
    };
    const declarativeFocusAllowed = {
      id:true, handler:true, label:true, desc:true, order:true, contexts:true,
      vocational:true, requiresTech:true, visibility:true, eligibility:true,
      seasonal:true, dailyEffects:true, skillChances:true,
      capability:true, fallbackScore:true, system:true, systems:true, variants:true,
      childhood:true, duesNote:true, art:true
    };
    const indexes = {};
    const supplied = {};
    for (let i = 0; i < out.length; i++) indexes[out[i].id] = i;
    for (let i = 0; i < additions.length; i++) {
      const override = additions[i];
      const path = kind + '[' + i + ']';
      if (!plainObject(override)) fail(path, 'must be an object.');
      if (typeof override.id !== 'string' ||
          !/^[a-z][a-z0-9_]*$/.test(override.id)) {
        fail(path + '.id', 'must be a lowercase action id.');
      }
      if (own(supplied, override.id)) fail(kind, 'must not repeat ' + override.id + '.');
      const existing = own(indexes, override.id)
        ? out[indexes[override.id]] : null;
      const declarativeHandler = kind === 'focuses'
        ? 'declarative_focus' : 'declarative_deed';
      const declarative =
        (!existing && override.handler === declarativeHandler) ||
        (existing && existing.handler === declarativeHandler);
      const declarativeAllowed = kind === 'focuses'
        ? declarativeFocusAllowed : declarativeDeedAllowed;
      onlyFields(override, declarative ? declarativeAllowed
        : baselineAllowed, path);
      if (!existing && !declarative) {
        fail(path + '.id', 'cannot add unknown baseline id ' + override.id + '.');
      }
      supplied[override.id] = true;
      if (declarative && override.handler !== declarativeHandler) {
        fail(path + '.handler', 'must be ' + declarativeHandler + '.');
      }
      /* Added actions and later replacements are complete records. Inheriting
         an omitted executable field from an earlier mod would make meaning
         depend on load order and hide the effective transaction from review. */
      const next = declarative ? { id:override.id } :
        cloneActionDefinition(existing);
      // A replaced record keeps the variants already appended to it.
      const authored = Object.assign({}, override);
      delete authored.variants;
      if (existing || override.variants !== undefined) {
        const variants = mergeActionVariants(existing,
          override.variants !== undefined ? override.variants : [], kind, path);
        if (variants.length) next.variants = variants;
        else delete next.variants;
      }
      for (const key in authored) {
        if (!own(authored, key) || key === 'id') continue;
        if (key === 'choices' && Array.isArray(override[key])) {
          const wrappedChoices = {};
          wrappedChoices.choices = override[key];
          next[key] = cloneActionDefinition(wrappedChoices).choices;
        } else if ((key === 'availability' || key === 'visibility' || key === 'eligibility' ||
            key === 'costs' || key === 'effects' || key === 'seasonal' ||
            key === 'dailyEffects' || key === 'skillChances') &&
            plainObject(override[key])) {
          const wrapped = {};
          wrapped[key] = override[key];
          next[key] = cloneActionDefinition(wrapped)[key];
        } else {
          next[key] = Array.isArray(override[key])
            ? override[key].slice() : override[key];
        }
      }
      if (declarative && kind === 'deeds') {
        next.flow = next.capability === 'resource_choice'
          ? 'choices' : (next.spendsDay ? 'immediate' : 'no_day');
      }
      if (kind === 'deeds' && own(override, 'group') && !own(override, 'section')) {
        next.section = override.group;
      }
      if (existing) out[indexes[override.id]] = next;
      else {
        indexes[override.id] = out.length;
        out.push(next);
      }
    }
    return out;
  }

  function prepareActionCatalogs(mod) {
    if (!own(mod, 'focuses') && !own(mod, 'deeds') && !own(mod, 'deedSections') && !own(mod, 'focusRoutines') && !own(mod, 'deedEvents') && !own(mod, 'deedRoutines') && !own(mod, 'actionPolicies') && !own(mod, 'focusDefaults') && !own(mod, 'focusSuccessors')) return null;
    if (!FB.validateActionData || !FB.installActionData) {
      fail('actions', 'cannot be configured before the action engine loads.');
    }
    const focuses = actionOverrides(FBDATA.focuses, mod.focuses, 'focuses');
    const deeds = actionOverrides(FBDATA.deeds, mod.deeds, 'deeds');
    const sections = (FBDATA.deedSections || []).map(cloneActionDefinition);
    if (own(mod, 'deedSections')) {
      if (!Array.isArray(mod.deedSections)) fail('deedSections', 'must be an array.');
      const supplied = {};
      for (const addition of mod.deedSections) {
        if (!plainObject(addition) || typeof addition.id !== 'string') {
          fail('deedSections', 'must contain section records with ids.');
        }
        if (own(supplied, addition.id)) fail('deedSections', 'must not repeat ' + addition.id + '.');
        supplied[addition.id] = true;
        const index = sections.findIndex(function (section) { return section.id === addition.id; });
        if (index < 0) sections.push(cloneActionDefinition(addition));
        else sections[index] = Object.assign(sections[index], cloneActionDefinition(addition));
      }
    }
    const references = {
      deedSections:sections,
      actionPolicies:FBDATA.actionPolicies, focusRoutines:FBDATA.focusRoutines, deedEvents:FBDATA.deedEvents, deedRoutines:FBDATA.deedRoutines,
      actionRoles:FBDATA.actionRoles,
      focusDefaults:FBDATA.focusDefaults,
      focusSuccessors:FBDATA.focusSuccessors,
      tech:combinedTable(FBDATA.tech, mod.tech, 'tech'),
      careers:combinedTable(FBDATA.careers, mod.careers, 'careers'),
      traits:combinedTable(FBDATA.traits, mod.traits, 'traits'),
      religions:combinedTable(FBDATA.religions, mod.religions, 'religions'),
      cultures:combinedTable(FBDATA.cultures, mod.cultures, 'cultures'),
      events:(FBDATA.events || []).concat(own(mod, 'events')
        ? combinedList([], mod.events, 'events') : [])
    };
    const errors = FB.validateActionData(focuses, deeds, references);
    if (errors.length) fail('actions', errors.join(' '));
    return { focuses:focuses, deeds:deeds, sections:sections };
  }

  function requiredText(value, path) {
    if (typeof value !== 'string' || !value.trim()) {
      fail(path, 'must be a non-empty string.');
    }
  }

  function integerRange(value, min, max, path) {
    if (!finiteNumber(value) || Math.floor(value) !== value ||
        value < min || value > max) {
      fail(path, 'must be an integer from ' + min + ' to ' + max + '.');
    }
  }

  function startItemFits(def, slot) {
    if (!def || typeof def.slot !== 'string') return false;
    if (def.slot === 'hand') return slot === 'leftHand' || slot === 'rightHand';
    return def.slot === slot;
  }

  function validateStartEffects(effects, scenario, refs, path) {
    if (effects === undefined) return;
    onlyFields(effects, {
      landPlots:true, holdings:true, careerRank:true, careerExperience:true,
      flags:true, warService:true, items:true, skills:true, focus:true
    }, path);
    if (own(effects, 'landPlots')) {
      integerRange(effects.landPlots, 0, 20, path + '.landPlots');
    }
    if (own(effects, 'holdings')) {
      validateIdList(effects.holdings, path + '.holdings', refs.holdings, true);
      for (let i = 0; i < effects.holdings.length; i++) {
        if (!plainObject(refs.holdings[effects.holdings[i]])) {
          fail(path + '.holdings[' + i + ']', 'must resolve to a holding definition.');
        }
      }
    }
    if (own(effects, 'careerRank')) {
      const career = refs.careers[scenario.profession];
      if (typeof effects.careerRank !== 'string' || !career || !career.ranks ||
          !own(career.ranks, effects.careerRank)) {
        fail(path + '.careerRank', 'references an unknown rank for ' +
          scenario.profession + '.');
      }
    }
    if (own(effects, 'careerExperience')) {
      integerRange(effects.careerExperience, 0, 200,
        path + '.careerExperience');
    }
    if (own(effects, 'flags')) {
      if (!plainObject(effects.flags)) fail(path + '.flags', 'must be an object.');
      for (const flag in effects.flags) {
        if (!own(effects.flags, flag)) continue;
        if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(flag)) {
          fail(path + '.flags.' + flag, 'has an invalid flag id.');
        }
        const value = effects.flags[flag];
        if (typeof value !== 'boolean' && typeof value !== 'string' &&
            !finiteNumber(value)) {
          fail(path + '.flags.' + flag, 'must be a string, number, or boolean.');
        }
      }
    }
    if (own(effects, 'warService')) {
      integerRange(effects.warService, 0, 1000, path + '.warService');
    }
    if (own(effects, 'skills')) {
      if (!plainObject(effects.skills)) fail(path + '.skills', 'must be an object.');
      for (const skill in effects.skills) {
        if (!own(effects.skills, skill)) continue;
        if (['dip','mar','ste','int','lea'].indexOf(skill) < 0) {
          fail(path + '.skills.' + skill, 'is not a recognized skill.');
        }
        integerRange(effects.skills[skill], -20, 20,
          path + '.skills.' + skill);
      }
    }
    if (own(effects, 'focus')) {
      if (typeof effects.focus !== 'string' || !own(refs.focuses, effects.focus)) {
        fail(path + '.focus', 'references unknown focus ' + effects.focus + '.');
      }
    }
    if (own(effects, 'items')) {
      if (!Array.isArray(effects.items) || effects.items.length > 20) {
        fail(path + '.items', 'must be an array of at most 20 entries.');
      }
      for (let i = 0; i < effects.items.length; i++) {
        const entry = effects.items[i];
        const itemPath = path + '.items[' + i + ']';
        onlyFields(entry, { item:true, pool:true, quality:true, equip:true }, itemPath);
        if ((own(entry, 'item') ? 1 : 0) + (own(entry, 'pool') ? 1 : 0) !== 1) {
          fail(itemPath, 'must name exactly one item or pool.');
        }
        let ids;
        if (own(entry, 'item')) {
          if (typeof entry.item !== 'string' || !own(refs.items, entry.item) ||
              !plainObject(refs.items[entry.item])) {
            fail(itemPath + '.item', 'references unknown item ' + entry.item + '.');
          }
          ids = [entry.item];
        } else {
          if (typeof entry.pool !== 'string' || !own(refs.itemPools, entry.pool)) {
            fail(itemPath + '.pool', 'references unknown item pool ' + entry.pool + '.');
          }
          ids = refs.itemPools[entry.pool];
        }
        for (let j = 0; j < ids.length; j++) {
          if (!own(refs.items, ids[j]) || !plainObject(refs.items[ids[j]])) {
            fail(itemPath, 'references unknown item ' + ids[j] + '.');
          }
        }
        if (own(entry, 'quality') &&
            ['plain','well','masterwork'].indexOf(entry.quality) < 0) {
          fail(itemPath + '.quality', 'must be plain, well, or masterwork.');
        }
        if (own(entry, 'equip')) {
          if (typeof entry.equip !== 'string' ||
              FB.ITEM_SLOTS.indexOf(entry.equip) < 0) {
            fail(itemPath + '.equip', 'is not a recognized loadout slot.');
          }
          for (let j = 0; j < ids.length; j++) {
            if (!startItemFits(refs.items[ids[j]], entry.equip)) {
              fail(itemPath + '.equip', 'does not fit item ' + ids[j] + '.');
            }
          }
        }
      }
    }
  }

  /* Bookmark definitions after this mod: its own replace or add by id. */
  function combinedBookmarks(mod) {
    const out = combinedTable(FBDATA.bookmarks, undefined, 'bookmarks');
    if (Array.isArray(mod.bookmarks)) {
      const supplied = {};
      for (let i = 0; i < mod.bookmarks.length; i++) {
        const definition = mod.bookmarks[i], path = 'bookmarks[' + i + ']';
        if (!plainObject(definition) || typeof definition.id !== 'string' || !/^[a-z0-9_]+$/i.test(definition.id))
          fail(path + '.id', 'must be a bookmark id.');
        if (reservedKey(definition.id)) fail(path + '.id', 'is a reserved key.');
        if (own(supplied, definition.id)) fail(path + '.id', 'must not repeat ' + definition.id + '.');
        supplied[definition.id] = true;
        out[definition.id] = definition;
      }
    } else if (plainObject(mod.bookmarks)) {
      for (const id in mod.bookmarks) {
        if (own(mod.bookmarks, id) && plainObject(mod.bookmarks[id])) {
          out[id] = mod.bookmarks[id];
        }
      }
    }
    return out;
  }

  /* Start rules a scenario carries as data (docs/MODDING.md): where it is
     offered, its fixed birthplace and identity, its family shapes and its
     player-track stories. */
  function validateStartRules(scenario, rules, path, stories, runtimeWorld) {
    if (own(scenario,'revisionIdentities')) {
      const identities = scenario.revisionIdentities;
      if (!scenario.fixedProvinceId || typeof scenario.startReligion !== 'string' || !own(rules.religions,scenario.startReligion) ||
          !Array.isArray(scenario.bookmarkIds) || !plainObject(identities) ||
          !Object.keys(identities).length || Object.keys(identities).length > 16)
        fail(path + '.revisionIdentities','needs a fixed start and a bounded bookmark map.');
      let count = 0;
      Object.keys(identities).forEach(function (id) {
        const rows = identities[id], raw = rules.bookmarks[id];
        if (scenario.bookmarkIds.indexOf(id) < 0 || !raw || !plainObject(rows) || !Object.keys(rows).length)
          fail(path + '.revisionIdentities','names an unknown or foreign bookmark.');
        const worlds = FB.bookmarkRevisions(id,raw);
        Object.keys(rows).forEach(function (revision) {
          if (++count > 32 || !worlds.some(function (world) { return (world.revision || 'baseline') === revision; }))
            fail(path + '.revisionIdentities','names an unknown revision or exceeds 32 records.');
          const identity = rows[revision];
          onlyFields(identity,{startReligion:true,governmentForm:true},path + '.revisionIdentities.' + id + '.' + revision);
          if (!own(identity,'startReligion') && !own(identity,'governmentForm'))
            fail(path + '.revisionIdentities','needs a faith or government identity.');
          if (own(identity,'startReligion') && (typeof identity.startReligion !== 'string' ||
              !own(rules.religions,identity.startReligion)))
            fail(path + '.revisionIdentities','needs a known startReligion.');
          if (own(identity,'governmentForm') && (!scenario.rulerRealmId ||
              typeof identity.governmentForm !== 'string' || !own(rules.governmentForms,identity.governmentForm)))
            fail(path + '.revisionIdentities','needs an existing ruler and a known governmentForm.');
        });
      });
      scenario.bookmarkIds.forEach(function (id) {
        if (!rules.bookmarks[id]) fail(path + '.bookmarkIds','names an unknown bookmark.');
        const all = runtimeWorld ? (runtimeWorld.id === id ? [runtimeWorld] : []) : FB.bookmarkRevisions(id,rules.bookmarks[id]);
        const worlds = all.filter(function (world) { return !Array.isArray(world.starts) || world.starts.indexOf(scenario.id) >= 0; });
        // Withheld starts still need the same fresh-world schema check as
        // ordinary starts; exclusion cannot hide malformed identity rules.
        if (!worlds.length && all.length) worlds.push(all.find(function (world) {
          return (world.revision || 'baseline') === (rules.bookmarks[id].revision || 'baseline');
        }) || all[0]);
        worlds.forEach(function (world) {
          validateStartRules(FB.startIdentity(scenario,world),rules,path,stories,world);
        });
      });
      return;
    }
    function freshBookmark(id) {
      if (runtimeWorld && runtimeWorld.id === id) return runtimeWorld;
      var raw = rules.bookmarks[id];
      return FB.bookmarkRevisions(id, raw).find(function (bm) {
        return (bm.revision || 'baseline') === (raw.revision || 'baseline');
      });
    }
    /* A fixed start is checked in each world revision that offers
       it: one that lists it, or, without a starts list, one holding its fixed
       birthplace. A start no revision offers keeps the fresh-world check. */
    function offeringBookmarks(id, scenario) {
      if (runtimeWorld) return runtimeWorld.id === id ? [runtimeWorld] : [];
      var all = FB.bookmarkRevisions(id, rules.bookmarks[id]);
      var offered = all.filter(function (bm) {
        return Array.isArray(bm.starts) ? bm.starts.indexOf(scenario.id) >= 0
          : FB.startProvinceAllowed(scenario, bm, scenario.fixedProvinceId, stories);
      });
      return offered.length ? offered : [freshBookmark(id)];
    }
    if (own(scenario, 'bookmarkIds')) {
      validateIdList(scenario.bookmarkIds, path + '.bookmarkIds', rules.bookmarks);
    }
    if (own(scenario, 'eras')) {
      validateIdList(scenario.eras, path + '.eras', FBDATA.eras || {});
    }
    if (own(scenario, 'alwaysUnlocked') && typeof scenario.alwaysUnlocked !== 'boolean') {
      fail(path + '.alwaysUnlocked', 'must be true or false.');
    }
    if (own(scenario, 'hidden') && typeof scenario.hidden !== 'boolean') fail(path + '.hidden', 'must be true or false.');
    if (own(scenario, 'broughtFrom')) {
      const originFault = FB.startOriginFault(scenario, rules.cultures, rules.religions);
      if (originFault) fail(path + '.broughtFrom', originFault);
    }
    if (own(scenario, 'birthplaces')) {
      const rule = scenario.birthplaces, rulePath = path + '.birthplaces';
      if (!rule || typeof rule !== 'object' || Array.isArray(rule) || !Object.keys(rule).length) {
        fail(rulePath, 'must name at least one birthplace selector.');
      } else {
        onlyFields(rule, { institutions:true, capitalsOf:true, realms:true, counties:true, storyCounties:true }, rulePath);
        ['institutions', 'capitalsOf', 'realms', 'counties'].forEach(function (key) {
          if (own(rule, key) && (!Array.isArray(rule[key]) || !rule[key].length || rule[key].some(function (id, index) {
            return typeof id !== 'string' || !id || rule[key].indexOf(id) !== index;
          }))) fail(rulePath + '.' + key, 'must be a non-empty list of unique ids.');
        });
        if (Array.isArray(rule.capitalsOf)) rule.capitalsOf.forEach(function (id) {
          if (typeof id === 'string' && !own(FBDATA.governmentForms || {}, id)) {
            fail(rulePath + '.capitalsOf', 'unknown government form ' + id + '.');
          }
        });
        if (own(rule, 'storyCounties') && (rule.storyCounties !== true || !scenario.trackLocations)) {
          fail(rulePath + '.storyCounties', 'must be true and needs trackLocations.');
        }
      }
    }
    if (own(scenario, 'onboarding') && scenario.onboarding !== 'ruler') fail(path + '.onboarding', 'must be ruler.');
    if (own(scenario, 'rulerRealmId')) {
      // Delegated leadership seats a representative, who may be unnamed.
      const delegated = !!scenario.governmentForm && FBDATA.governmentForms[scenario.governmentForm] &&
        !FB.governments.problems(scenario.governmentForm).length &&
        !!(FB.governments.resolve(scenario.governmentForm).use.succession.delegatedLeadership ||
          FB.governments.resolve(scenario.governmentForm).use.succession.commandLeadership);
      if (typeof scenario.rulerRealmId !== 'string' || !scenario.rulerRealmId ||
          !scenario.bookmarkIds || !scenario.bookmarkIds.length || !scenario.fixedProvinceId ||
          !scenario.characterName && !delegated || !scenario.governmentForm ||
          scenario.onboarding !== 'ruler' || !scenario.familyPresets ||
          Object.keys(scenario.familyPresets).join(',') !== 'standard')
        fail(path + '.rulerRealmId', 'needs a fixed bookmark, named identity, government, ruler onboarding and standard court family.');
      if (!delegated || own(scenario, 'characterName')) requiredText(scenario.characterName, path + '.characterName');
      // Start codes carry an authored ruler's exact name, so only bound its length.
      if (scenario.characterName && scenario.characterName.length > 40 || !FBDATA.governmentForms[scenario.governmentForm])
        fail(path + '.characterName', 'needs a start-code name and a known government.');
      for (const bookmark of [].concat.apply([], scenario.bookmarkIds.map(function (bookmarkId) {
        return offeringBookmarks(bookmarkId, scenario);
      }))) {
        const realm = (bookmark.realms || []).filter(function (row) { return row.id === scenario.rulerRealmId; })[0];
        const ruler = FB.startRulerProfile(bookmark, realm, scenario.governmentForm);
        const eraId = FB.bookmarkEra(bookmark), era = FBDATA.eras[eraId];
        if (!ruler || ruler.name !== scenario.characterName || ruler.sex !== scenario.sex ||
            ruler.culture !== scenario.startCulture || FB.startRulerFaith(bookmark, realm) !== scenario.startReligion ||
            !era || (realm.government || era.defaultGovernment) !== scenario.governmentForm ||
            !delegated && FB.station.realmRank({ tier:scenario.tier, formId:scenario.governmentForm, era:eraId }, {}) !== realm.rank)
          fail(path + '.rulerRealmId', 'must match the authored ruler and government in every offered bookmark.');
      }
    } else if (!own(scenario, 'existingPerson') && !own(scenario, 'originalPrincipal') && !own(scenario, 'mobilePrincipal') && (own(scenario, 'characterName') || own(scenario, 'governmentForm') || own(scenario, 'onboarding')))
      fail(path + '.rulerRealmId', 'is required for an existing-ruler identity.');
    if (own(scenario, 'existingPerson')) {
      if (!Array.isArray(scenario.bookmarkIds) || !scenario.bookmarkIds.length) fail(path + '.existingPerson', 'needs an explicit bookmark.');
      scenario.bookmarkIds.forEach(function (id) {
        offeringBookmarks(id, scenario).forEach(function (bookmark) {
          if (!FB.existingPersonStartProfile(scenario, bookmark, stories))
            fail(path + '.existingPerson', 'must select a matching living authored adult, declared household home and storyline in every offered revision.');
        });
      });
    }
    if (own(scenario, 'originalPrincipal')) {
      if (!Array.isArray(scenario.bookmarkIds) || !scenario.bookmarkIds.length)
        fail(path + '.originalPrincipal', 'needs an explicit bookmark.');
      scenario.bookmarkIds.forEach(function (id) {
        offeringBookmarks(id, scenario).forEach(function (bookmark) {
          if (!FB.originalPrincipalStartProfile(scenario, bookmark, stories))
            fail(path + '.originalPrincipal', 'must select the matching original guarded adult, home and storyline in every offered revision.');
        });
      });
    }
    if (own(scenario, 'mobilePrincipal')) {
      if (!Array.isArray(scenario.bookmarkIds) || !scenario.bookmarkIds.length)
        fail(path + '.mobilePrincipal', 'needs an explicit bookmark.');
      (Array.isArray(scenario.bookmarkIds) ? scenario.bookmarkIds : []).forEach(function (id) {
        offeringBookmarks(id, scenario).forEach(function (bookmark) {
          if (!FB.mobilePrincipalStartProfile(scenario, bookmark, stories))
            fail(path + '.mobilePrincipal', 'must select a matching coalition member, identity, home and storyline in every offered revision.');
        });
      });
    }
    // A start's own family: royalCourt members bound to its person and opening actors.
    if (own(scenario, 'family')) {
      if (!Array.isArray(scenario.bookmarkIds) || !scenario.bookmarkIds.length)
        fail(path + '.family', 'needs an explicit bookmark.');
      (Array.isArray(scenario.bookmarkIds) ? scenario.bookmarkIds : []).forEach(function (id) {
        offeringBookmarks(id, scenario).forEach(function (bookmark) {
          const faults = FB.startFamilyFaults(scenario, bookmark);
          if (faults.length) fail(path + '.family', faults[0]);
        });
      });
    }
    if (own(scenario, 'startAge')) integerRange(scenario.startAge, 16, 80, path + '.startAge');
    for (const field of ['startCulture', 'startReligion']) {
      if (!own(scenario, field)) continue;
      const known = field === 'startCulture' ? rules.cultures : rules.religions;
      if (typeof scenario[field] !== 'string' || !own(known, scenario[field])) {
        fail(path + '.' + field, 'references unknown id ' + scenario[field] + '.');
      }
    }
    if (own(scenario, 'fixedProvinceId')) {
      if (typeof scenario.fixedProvinceId !== 'string' || !scenario.fixedProvinceId) {
        fail(path + '.fixedProvinceId', 'must be a county id.');
      }
      if (!own(scenario, 'bookmarkIds') || !own(scenario, 'startCulture') ||
          !own(scenario, 'startReligion')) {
        fail(path + '.fixedProvinceId',
          'needs bookmarkIds, startCulture and startReligion.');
      }
      /* Ordinary starts choose a resident community. Existing rulers keep
         the court identity already checked above, even among other residents. */
      for (const bookmark of [].concat.apply([], scenario.bookmarkIds.map(function (bookmarkId) {
        return offeringBookmarks(bookmarkId, scenario);
      }))) {
        const provinces = bookmark.provinces || [];
        const county = provinces.filter(function (province) {
          return province && province.id === scenario.fixedProvinceId &&
            !province.wasteland;
        })[0];
        const locations = bookmark.startLocations && bookmark.startLocations[scenario.id];
        if (!county || !(Array.isArray(locations) && !locations.length) &&
            !FB.startProvinceAllowed(scenario, bookmark, county.id, stories)) {
          fail(path + '.fixedProvinceId', 'is not a settled county of bookmark ' +
            bookmark.id + '.');
        }
        const paired = !!scenario.rulerRealmId || !!scenario.existingPerson || !!scenario.originalPrincipal || !!scenario.mobilePrincipal || FB.provinceCommunities(county).some(function (community) {
          return community.culture === scenario.startCulture &&
            community.religion === scenario.startReligion;
        });
        if (!paired) {
          fail(path + '.startCulture', 'and startReligion must be a community of ' +
            scenario.fixedProvinceId + ' in bookmark ' + bookmark.id + '.');
        }
      }
    }
    if (own(scenario, 'familyPresets')) {
      const presets = scenario.familyPresets;
      if (!plainObject(presets) || !Object.keys(presets).length) {
        fail(path + '.familyPresets', 'must be a non-empty object keyed by family preset id.');
      }
      for (const presetId in presets) {
        if (!own(presets, presetId)) continue;
        const presetPath = path + '.familyPresets.' + presetId;
        if (!own(rules.familyPresets, presetId)) {
          fail(presetPath, 'references unknown family preset ' + presetId + '.');
        }
        onlyFields(presets[presetId], { name:true, diff:true, desc:true }, presetPath);
        for (const field of ['name', 'diff', 'desc']) {
          if (own(presets[presetId], field)) {
            requiredText(presets[presetId][field], presetPath + '.' + field);
          }
        }
      }
    }
    if (own(scenario, 'tracks')) {
      const tracks = {};
      for (const story of ((stories || FB.stories).list())) {
        if (story.kind === 'track') tracks[story.id] = story;
      }
      validateIdList(scenario.tracks, path + '.tracks', tracks, true);
    }
    if (scenario.fixedProvinceId && !scenario.rulerRealmId) {
      (scenario.bookmarkIds || []).forEach(function (id) {
        offeringBookmarks(id, scenario).forEach(function (bookmark) {
          if (!FB.startStoryTracks(scenario, scenario.fixedProvinceId, stories, bookmark).length)
            fail(path + '.tracks', 'a fixed-place household needs a player track at its fixed birthplace.');
        });
      });
    }
    if (own(scenario, 'trackLocations')) {
      const places = scenario.trackLocations;
      if (!plainObject(places) || !Object.keys(places).length) {
        fail(path + '.trackLocations', 'must be a non-empty object keyed by track id.');
      } else {
        for (const trackId in places) {
          if (!own(places, trackId)) continue;
          const placePath = path + '.trackLocations.' + trackId;
          const list = places[trackId];
          if (!Array.isArray(scenario.tracks) || scenario.tracks.indexOf(trackId) < 0) {
            fail(placePath, 'must name one of the scenario’s tracks.');
          }
          if (!Array.isArray(list) || !list.length || list.some(function (id, index) {
            return typeof id !== 'string' || !id || list.indexOf(id) !== index;
          })) {
            fail(placePath, 'must be a non-empty list of unique county ids.');
            continue;
          }
          for (const bookmarkId of (Array.isArray(scenario.bookmarkIds) ? scenario.bookmarkIds : [])) {
            if (!own(rules.bookmarks, bookmarkId) || runtimeWorld && runtimeWorld.id !== bookmarkId) continue;
            const revisions = scenario.fixedProvinceId ? offeringBookmarks(bookmarkId, scenario) : [freshBookmark(bookmarkId)];
            for (const bookmark of revisions) {
              // Effective replacement maps are checked per revision by world validation.
              if (FB.startTrackSet(scenario, bookmark) !== scenario) continue;
              const locations = bookmark && bookmark.startLocations && bookmark.startLocations[scenario.id];
              for (const provinceId of list) {
                const province = bookmark && Array.isArray(bookmark.provinces) &&
                  bookmark.provinces.find(function (p) { return p.id === provinceId; });
                if (!province || province.wasteland ||
                    (!(Array.isArray(locations) && !locations.length) && !FB.startProvinceAllowed(scenario, bookmark, provinceId, stories))) {
                  fail(placePath, provinceId + ' is not an available beginning of bookmark ' + bookmarkId + '.');
                }
              }
            }
          }
        }
      }
    }
  }

  function validateStartScenarios(mod, stories, scope) {
    const scenarios = scope ? [scope.scenario] : combinedList(FBDATA.startScenarios,
      mod.startScenarios, 'startScenarios');
    const refs = {
      careers:combinedTable(FBDATA.careers, mod.careers, 'careers'),
      holdings:combinedTable(FBDATA.holdings, mod.holdings, 'holdings'),
      items:combinedTable(FBDATA.items, mod.items, 'items'),
      itemPools:combinedTable(FBDATA.itemPools, mod.itemPools, 'itemPools'),
      focuses:{}
    };
    for (const focus of (FBDATA.focuses || [])) refs.focuses[focus.id] = focus;
    if (Array.isArray(mod.focuses)) {
      for (const focus of mod.focuses) {
        if (plainObject(focus) && typeof focus.id === 'string') {
          refs.focuses[focus.id] = focus;
        }
      }
    }
    const rules = {
      bookmarks:combinedBookmarks(mod),
      cultures:combinedTable(FBDATA.cultures, mod.cultures, 'cultures'),
      religions:combinedTable(FBDATA.religions, mod.religions, 'religions'),
      governmentForms:combinedTable(FBDATA.governmentForms, mod.governmentForms, 'governmentForms'),
      familyPresets:{}
    };
    if (own(mod, 'familyPresets')) {
      for (const preset of combinedList(FBDATA.familyPresets,
        mod.familyPresets, 'familyPresets')) {
        rules.familyPresets[preset.id] = preset;
      }
    } else {
      for (const preset of (FBDATA.familyPresets || [])) {
        if (preset && preset.id) rules.familyPresets[preset.id] = preset;
      }
    }
    const baselineTiers = {
      serf:0, farmer:1, apprentice:1, monk:1, soldier:1, knight:2, baron:3
    };
    const found = {};
    for (let i = 0; i < scenarios.length; i++) {
      const scenario = scenarios[i];
      const path = 'startScenarios.' + (scenario && scenario.id || i);
      onlyFields(scenario, {
        id:true, name:true, desc:true, tier:true, profession:true,
        gold:true, prestige:true, piety:true, sex:true,
        intro:true, intro_f:true, intro_muslim:true, intro_other:true,
        startEffects:true, bookmarkIds:true, eras:true, alwaysUnlocked:true,
        fixedProvinceId:true, startAge:true, startCulture:true,
        startReligion:true, revisionIdentities:true, familyPresets:true, tracks:true, trackLocations:true, hidden:true,
        rulerRealmId:true, existingPerson:true, originalPrincipal:true, mobilePrincipal:true, governmentForm:true, characterName:true, onboarding:true, requirements:true,
        system:true, systems:true, birthplaces:true, broughtFrom:true, pathIntros:true, officeFamily:true,
        landlessRank:true, bornHere:true,
        family:true
      }, path);
      // A known person born at the start's own place; never claimed by default.
      if (own(scenario, 'bornHere')) {
        if (scenario.bornHere !== true) fail(path + '.bornHere', 'must be true when present.');
        else if (!scenario.rulerRealmId && !scenario.existingPerson && !scenario.originalPrincipal &&
          !scenario.mobilePrincipal) {
          fail(path + '.bornHere', 'needs a fixed identity (rulerRealmId, existingPerson, originalPrincipal or mobilePrincipal).');
        }
      }
      // The family of a ruler whose church office is not inherited.
      if (own(scenario, 'officeFamily')) {
        const fault = FB.startOfficeFamilyFault(scenario);
        if (fault) fail(path + '.officeFamily', fault);
      }
      // A rank a fixed landless person holds without land.
      if (own(scenario, 'landlessRank')) {
        const fault = FB.startLandlessRankFault(scenario);
        if (fault) fail(path + '.landlessRank', fault);
      }
      if (!/^[a-z][a-z0-9_]*$/.test(scenario.id || '')) {
        fail(path + '.id', 'must be a lowercase start-code id.');
      }
      if (found[scenario.id]) fail('startScenarios', 'must not repeat ' + scenario.id + '.');
      found[scenario.id] = scenario;
      requiredText(scenario.name, path + '.name');
      requiredText(scenario.desc, path + '.desc');
      requiredText(scenario.intro, path + '.intro');
      for (const introField of ['intro_f','intro_muslim','intro_other']) {
        if (own(scenario, introField)) {
          requiredText(scenario[introField], path + '.' + introField);
        }
      }
      integerRange(scenario.tier, 0, scenario.rulerRealmId ? FB.station.bandCount - 1 : 3, path + '.tier');
      if (own(scenario, 'pathIntros')) {
        const fault = FB.startPathIntroFault(scenario, combinedTable(FBDATA.risePaths, mod.risePaths, 'risePaths'));
        if (fault) fail(path + '.pathIntros', fault);
      }
      if (typeof scenario.profession !== 'string' ||
          !own(refs.careers, scenario.profession) ||
          !plainObject(refs.careers[scenario.profession])) {
        fail(path + '.profession', 'references unknown profession ' +
          scenario.profession + '.');
      }
      const career = refs.careers[scenario.profession];
      if (career.maleOnly && scenario.sex !== 'm') {
        fail(path + '.profession', 'requires a male-only scenario.');
      }
      // A rise path may put a bound person to work in a career of free people.
      const boundWork = FB.station.isSerf(scenario, null) && FB.risePaths.startsBoundIn(scenario.profession,
        scenario.startEffects && scenario.startEffects.flags, combinedTable(FBDATA.risePaths, mod.risePaths, 'risePaths'));
      if ((!FB.station.reaches(scenario, career.tierMin, null) && !boundWork) ||
          (FB.station.exceeds(scenario, career.tierMax, null))) {
        fail(path + '.profession', 'is unavailable at tier ' + scenario.tier + '.');
      }
      for (const resource of ['gold','prestige','piety']) {
        if (!finiteNumber(scenario[resource]) || scenario[resource] < 0) {
          fail(path + '.' + resource, 'must be a non-negative number.');
        }
      }
      if (own(scenario, 'sex') && scenario.sex !== 'm' && scenario.sex !== 'f') {
        fail(path + '.sex', 'must be m or f.');
      }
      validateStartEffects(scenario.startEffects, scenario, refs,
        path + '.startEffects');
      validateStartRules(scenario, rules, path, stories, scope && scope.bookmark);
    }
    for (const id in baselineTiers) {
      if (scope && id !== scope.scenario.id) continue;
      if (!found[id]) fail('startScenarios', 'must retain baseline id ' + id + '.');
      if (found[id].tier !== baselineTiers[id]) {
        fail('startScenarios.' + id + '.tier', 'must remain ' + baselineTiers[id] + '.');
      }
    }
  }

  function validateFamilyPresets(mod) {
    const presets = combinedList(FBDATA.familyPresets,
      mod.familyPresets, 'familyPresets');
    const found = {};
    for (let i = 0; i < presets.length; i++) {
      const preset = presets[i];
      const path = 'familyPresets.' + (preset && preset.id || i);
      onlyFields(preset, {
        id:true, name:true, diff:true, desc:true, age:true,
        spouseAge:true, children:true, eldestMin:true
      }, path);
      if (!/^[a-z][a-z0-9_]*$/.test(preset.id || '')) {
        fail(path + '.id', 'must be a lowercase start-code id.');
      }
      if (found[preset.id]) fail('familyPresets', 'must not repeat ' + preset.id + '.');
      found[preset.id] = preset;
      requiredText(preset.name, path + '.name');
      requiredText(preset.diff, path + '.diff');
      requiredText(preset.desc, path + '.desc');
      if (preset.id === 'standard') {
        if (preset.age !== 0 || own(preset, 'spouseAge') ||
            own(preset, 'children') || own(preset, 'eldestMin')) {
          fail(path, 'must retain the historical age and unmarried family shape.');
        }
        continue;
      }
      integerRange(preset.age, 16, 80, path + '.age');
      const hasFamily = own(preset, 'spouseAge') || own(preset, 'children') ||
        own(preset, 'eldestMin');
      if (!hasFamily) continue;
      if (!Array.isArray(preset.spouseAge) || preset.spouseAge.length !== 2) {
        fail(path + '.spouseAge', 'must be a two-integer range.');
      }
      integerRange(preset.spouseAge[0], -40, 40, path + '.spouseAge[0]');
      integerRange(preset.spouseAge[1], -40, 40, path + '.spouseAge[1]');
      if (preset.spouseAge[0] > preset.spouseAge[1] ||
          preset.age + preset.spouseAge[0] < 16 ||
          preset.age + preset.spouseAge[1] > 80) {
        fail(path + '.spouseAge', 'must keep every possible spouse aged 16 to 80.');
      }
      if (!Array.isArray(preset.children) || preset.children.length !== 2) {
        fail(path + '.children', 'must be a two-integer range.');
      }
      integerRange(preset.children[0], 0, 8, path + '.children[0]');
      integerRange(preset.children[1], 0, 8, path + '.children[1]');
      if (preset.children[0] > preset.children[1]) {
        fail(path + '.children', 'must run from minimum to maximum.');
      }
      integerRange(preset.eldestMin, 1, 64, path + '.eldestMin');
      const oldestPossible = Math.min(preset.age,
        preset.age + preset.spouseAge[0]) - 16;
      if (preset.children[1] > 0 && preset.eldestMin > oldestPossible) {
        fail(path + '.eldestMin', 'must fit both parents’ possible ages.');
      }
    }
    for (const id of ['standard','established','elder']) {
      if (!found[id]) fail('familyPresets', 'must retain baseline id ' + id + '.');
    }
  }

  /* ===== Court life as data: validators =====
     One region per court life contract (docs/MODDING.md, Court life as
     data). The constant groups moved out of js/intrigue.js and
     js/tournaments.js merge field by field over the live group, so a mod
     may change one number; the owning engine file checks the merged group. */
  const COURT_LIFE_INTRIGUE_GROUPS = ['schemeOdds','captiveEscape','sacredOffense'];
  /* Every moved field. They stay out of the effective catalogue fingerprint
     until a mod authors one of the same root, so unchanged older stacks
     keep their signatures. */
  const COURT_LIFE_INTRIGUE_FIELDS = COURT_LIFE_INTRIGUE_GROUPS.concat(['aiAccompliceChance','aiSeasonProgressDays']);
  function courtLifeFields(root) {
    return root === 'intrigue' ? COURT_LIFE_INTRIGUE_FIELDS : FB.tournaments.constantGroups().concat(['hostingProfiles']);
  }
  function noteCourtLifeAuthoring(mod, roots) {
    [['intrigue','courtLifeIntrigue'],['tournamentRules','courtLifeGatherings']].forEach(function (row) {
      const patch = mod && mod[row[0]];
      if (plainObject(patch) && courtLifeFields(row[0]).some(function (key) { return own(patch, key); })) roots[row[1]] = true;
    });
    notePlotKindAuthoring(mod, roots);
  }
  function courtLifeSignatureView(effective, roots) {
    [['intrigue','courtLifeIntrigue'],['tournamentRules','courtLifeGatherings']].forEach(function (row) {
      if (!plainObject(effective[row[0]]) || roots[row[1]]) return;
      const view = Object.assign({}, effective[row[0]]);
      courtLifeFields(row[0]).forEach(function (key) { delete view[key]; });
      effective[row[0]] = view;
    });
    plotKindSignatureView(effective, roots);
  }
  function courtLifeGroup(base, patch, path) {
    return plainObject(base) && plainObject(patch) ? combinedTable(base, patch, path) : patch;
  }
  /* ----- Court life as data: plot kind validators -----
     FB.intriguePlotKindFaults (js/intrigue.js) checks every hostile row of
     the merged plot table against the mod's combined traits, modifiers and
     government forms, the systems and the effective foothold kinds;
     validateIntrigue below calls this. The newer row fields, object
     outcomes, the foothold kinds and the plot kind review stay out of the
     effective catalogue fingerprint until a mod authors one, so unchanged
     older stacks keep their signatures. */
  const PLOT_KIND_FIELDS = ['severity','violent','warning','targetLimits','ai','eligibility'];
  const PLOT_KIND_INTRIGUE_FIELDS = ['footholdKinds','footholdFavorLoss'];
  const PLOT_KIND_REVIEW = 'plot_kinds';
  function validatePlotKinds(mod, effectiveIntrigue) {
    const footholdFaults = FB.intrigueFootholdFaults(effectiveIntrigue);
    if (footholdFaults.length) fail('intrigue', footholdFaults.join(' '));
    const plots = combinedTable(FBDATA.plots, mod.plots, 'plots');
    const faults = FB.intriguePlotKindFaults(plots, {
      traits:combinedTable(FBDATA.traits, mod.traits, 'traits'),
      modifiers:combinedTable(FBDATA.modifiers, mod.modifiers, 'modifiers'),
      governmentForms:combinedTable(FBDATA.governmentForms, mod.governmentForms, 'governmentForms'),
      systems:FBDATA.systems,
      footholdKinds:effectiveIntrigue.footholdKinds
    });
    if (faults.length) fail('plots', faults.join(' '));
  }
  function plotKindRow(row) {
    return plainObject(row) && (plainObject(row.outcome) ||
      PLOT_KIND_FIELDS.some(function (key) { return own(row, key); }));
  }
  function notePlotKindAuthoring(mod, roots) {
    const plots = mod && plainObject(mod.plots) ? mod.plots : {};
    const intrigue = mod && plainObject(mod.intrigue) ? mod.intrigue : {};
    const reviews = mod && plainObject(mod.techImpactReviews) ? mod.techImpactReviews : {};
    const features = plainObject(reviews.features) ? reviews.features : {};
    if (Object.keys(plots).some(function (id) { return plotKindRow(plots[id]); }) ||
        PLOT_KIND_INTRIGUE_FIELDS.some(function (key) { return own(intrigue, key); }) ||
        own(features, PLOT_KIND_REVIEW)) roots.courtLifePlotKinds = true;
  }
  /* The plot rows, intrigue constants and reviews as an older catalogue
     declared them: each object outcome back to its string, the newer row
     fields and foothold constants left out. Copies only. */
  function plotKindSignatureView(effective, roots) {
    if (roots.courtLifePlotKinds) return;
    if (plainObject(effective.plots)) {
      const plots = {};
      Object.keys(effective.plots).forEach(function (id) {
        let row = effective.plots[id];
        if (plotKindRow(row)) {
          row = Object.assign({}, row);
          if (plainObject(row.outcome)) {
            row.outcome = row.outcome.kind === 'countyModifier' ? row.outcome.modifier : row.outcome.kind;
          }
          PLOT_KIND_FIELDS.forEach(function (key) { delete row[key]; });
        }
        plots[id] = row;
      });
      effective.plots = plots;
    }
    if (plainObject(effective.intrigue)) {
      const view = Object.assign({}, effective.intrigue);
      PLOT_KIND_INTRIGUE_FIELDS.forEach(function (key) { delete view[key]; });
      effective.intrigue = view;
    }
    const reviews = effective.techImpactReviews;
    if (plainObject(reviews) && plainObject(reviews.features) && own(reviews.features, PLOT_KIND_REVIEW)) {
      const features = Object.assign({}, reviews.features);
      delete features[PLOT_KIND_REVIEW];
      effective.techImpactReviews = Object.assign({}, reviews, { features:features });
    }
  }
  /* ----- end court life plot kind validators ----- */
  /* ----- Court life as data: gathering validators -----
     FB.tournaments.validateData checks the gathering contract on the staged
     catalogue: resolutions, prize accounts, programme outcomes, incident
     schedules, competitors, label variants, tournamentRules.hostingProfiles
     and the gatheringFactions root. The gatheringFactions root and
     tournamentRules.hostingProfiles stay out of the effective catalogue
     fingerprint until a mod authors them. */
  /* ----- end court life gathering validators ----- */
  /* ----- Court life as data: historical ambition validators -----
     The requirement, reward and AI pursuit fields of one ambition record.
     FB.validateHistoricalAmbitions calls this against the complete candidate
     catalogue; it reads FBDATA and changes nothing. The key tables below
     name schema fields, not content. */
  const AMBITION_REQUIREMENTS = { cultures:1, faiths:1, eras:1, yearMin:1, yearMax:1,
    governmentForms:1, governmentLabel:1, holySite:1, landmark:1, buildingRole:1,
    vassals:1, treasury:1 };
  const AMBITION_REWARDS = { modifiers:1, legitimacy:1, technology:1, tradition:1, title:1 };
  const AMBITION_MODIFIER = { id:1, on:1 };
  const AMBITION_TARGETS = { capital:1, region:1, held:1 };
  const AMBITION_PURSUIT = { chance:1, cost:1 };
  const AMBITION_AI = { chance:1, cost:1, governmentForms:1 };
  function ambitionObject(value, keys, path, errors) {
    if (!plainObject(value) || !Object.keys(value).length) {
      errors.push(path + ' requires a non-empty object.');
      return false;
    }
    Object.keys(value).forEach(function (key) {
      if (!own(keys, key)) errors.push(path + '.' + key + ' is unsupported.');
    });
    return true;
  }
  function ambitionId(value, table, path, errors) {
    if (typeof value !== 'string' || !table || !own(table, value)) errors.push(path + ' is unknown.');
  }
  function ambitionIds(value, table, path, errors) {
    if (!Array.isArray(value) || !value.length || value.length > 64 || value.some(function (id, i) {
      return typeof id !== 'string' || !table || !own(table, id) || value.indexOf(id) !== i;
    })) errors.push(path + ' needs unique known ids.');
  }
  function ambitionNumber(value, min, max, whole, path, errors) {
    if (typeof value !== 'number' || !isFinite(value) || value < min || value > max ||
        whole && !Number.isInteger(value)) errors.push(path + ' is out of bounds.');
  }
  function ambitionPursuit(value, keys, path, errors) {
    if (!ambitionObject(value, keys, path, errors)) return;
    if (value.chance !== undefined) ambitionNumber(value.chance, 0, 1, false, path + '.chance', errors);
    if (value.cost !== undefined) ambitionNumber(value.cost, 0, 10000000, false, path + '.cost', errors);
  }
  function ambitionRequirements(req, path, errors) {
    if (!ambitionObject(req, AMBITION_REQUIREMENTS, path, errors)) return;
    if (req.cultures !== undefined) ambitionIds(req.cultures, FBDATA.cultures, path + '.cultures', errors);
    if (req.faiths !== undefined) ambitionIds(req.faiths, FBDATA.religions, path + '.faiths', errors);
    if (req.eras !== undefined) ambitionIds(req.eras, FBDATA.eras, path + '.eras', errors);
    ['yearMin','yearMax'].forEach(function (key) {
      if (req[key] !== undefined) ambitionNumber(req[key], 1, 10000, true, path + '.' + key, errors);
    });
    if (req.yearMin > req.yearMax) errors.push(path + '.yearMin must not exceed yearMax.');
    if (req.governmentForms !== undefined || req.governmentLabel !== undefined) {
      ambitionIds(req.governmentForms, FBDATA.governmentForms, path + '.governmentForms', errors);
      if (typeof req.governmentLabel !== 'string' || !req.governmentLabel || req.governmentLabel.length > 2000)
        errors.push(path + '.governmentLabel needs bounded text.');
    }
    if (req.holySite !== undefined && !(FBDATA.travelSites || []).some(function (site) {
      return site.id === req.holySite && !!(site.religions || site.religionGroups);
    })) errors.push(path + '.holySite needs a travel site restricted to its faiths.');
    if (req.landmark !== undefined) {
      const known = typeof req.landmark === 'string' && own(FBDATA.buildings, req.landmark);
      if (!known || !FBDATA.buildings[req.landmark].landmark) errors.push(path + '.landmark needs a landmark building.');
    }
    if (req.buildingRole !== undefined) ambitionId(req.buildingRole, FB.BUILDING_ROLES, path + '.buildingRole', errors);
    if (req.vassals !== undefined) ambitionNumber(req.vassals, 1, 1000, true, path + '.vassals', errors);
    if (req.treasury !== undefined) ambitionNumber(req.treasury, 1, 10000000, false, path + '.treasury', errors);
  }
  /* A recognition source an ambition may grant: one a county or a realm issues. */
  function ambitionSource(id) {
    const source = typeof id === 'string' && own(FBDATA.legitimacySources, id) && FBDATA.legitimacySources[id];
    const realmKind = FB.political.realmReference('').kind;
    return !!source && !source.institutional && Array.isArray(source.issuerKinds) &&
      source.issuerKinds.some(function (kind) { return kind === 'county' || kind === realmKind; });
  }
  function ambitionRewards(rewards, path, errors) {
    if (!ambitionObject(rewards, AMBITION_REWARDS, path, errors)) return;
    if (rewards.modifiers !== undefined) {
      const rows = rewards.modifiers;
      if (!Array.isArray(rows) || !rows.length || rows.length > 8) errors.push(path + '.modifiers needs one to eight rows.');
      else rows.forEach(function (row, index) {
        const at = path + '.modifiers[' + index + ']';
        if (!ambitionObject(row, AMBITION_MODIFIER, at, errors)) return;
        const known = typeof row.id === 'string' && own(FBDATA.modifiers, row.id);
        if (!known || FBDATA.modifiers[row.id].scope !== 'county') errors.push(at + '.id needs a county modifier.');
        if (!own(AMBITION_TARGETS, row.on)) errors.push(at + '.on must be capital, region or held.');
      });
    }
    if (rewards.legitimacy !== undefined && !ambitionSource(rewards.legitimacy))
      errors.push(path + '.legitimacy needs a source a county or realm can issue.');
    if (rewards.technology !== undefined) ambitionId(rewards.technology, FBDATA.tech, path + '.technology', errors);
    if (rewards.tradition !== undefined) ambitionId(rewards.tradition, FBDATA.techTraditions, path + '.tradition', errors);
    if (rewards.title !== undefined && typeof rewards.title !== 'boolean') errors.push(path + '.title must be true or false.');
  }
  FB.historicalAmbitionContractFaults = function (row, path) {
    const errors = [];
    if (row.requirements !== undefined) ambitionRequirements(row.requirements, path + '.requirements', errors);
    if (row.rewards !== undefined) ambitionRewards(row.rewards, path + '.rewards', errors);
    if (row.ai !== undefined) {
      const at = path + '.ai';
      ambitionPursuit(row.ai, AMBITION_AI, at, errors);
      const forms = plainObject(row.ai) ? row.ai.governmentForms : undefined;
      if (forms !== undefined) {
        if (!plainObject(forms) || !Object.keys(forms).length) errors.push(at + '.governmentForms requires a non-empty object.');
        else Object.keys(forms).forEach(function (id) {
          if (!own(FBDATA.governmentForms || {}, id)) errors.push(at + '.governmentForms.' + id + ' is unknown.');
          ambitionPursuit(forms[id], AMBITION_PURSUIT, at + '.governmentForms.' + id, errors);
        });
      }
    }
    return errors;
  };
  /* ----- end court life historical ambition validators ----- */
  /* ===== end court life validators ===== */

  function mergedIntrigue(additions) {
    const base = FBDATA.intrigue || {};
    const out = {};
    for (const key in base) if (own(base, key)) out[key] = base[key];
    out.methodProfiles = combinedTable(base.methodProfiles,
      additions ? additions.methodProfiles : undefined,
      'intrigue.methodProfiles');
    if (additions) {
      for (const key in additions) {
        if (own(additions, key) && key !== 'methodProfiles') {
          out[key] = COURT_LIFE_INTRIGUE_GROUPS.indexOf(key) >= 0
            ? courtLifeGroup(out[key], additions[key], 'intrigue.' + key) : additions[key];
        }
      }
    }
    return out;
  }

  function validateIntrigue(mod) {
    const additions = own(mod, 'intrigue') ? mod.intrigue : null;
    if (additions) {
      onlyFields(additions, {
        maxAiSchemes:true, aiStartsPerYear:true,
        aiPlayerFacingPerYear:true, aiActorCooldownYears:true,
        leverageDays:true, captiveRansoms:true, methodProfiles:true,
        schemeOdds:true, aiAccompliceChance:true, aiSeasonProgressDays:true,
        captiveEscape:true, sacredOffense:true,
        footholdKinds:true, footholdFavorLoss:true
      }, 'intrigue');
    } else if (own(mod, 'intrigue')) {
      fail('intrigue', 'must be an object.');
    }
    const effective = mergedIntrigue(additions);
    const constantFaults = FB.intrigueConstantFaults(effective);
    if (constantFaults.length) fail('intrigue', constantFaults.join(' '));
    validatePlotKinds(mod, effective);
    const boundedIntegers = FB.intriguePoolLimitMaximum();
    for (const key in boundedIntegers) {
      const value = effective[key];
      if (!finiteNumber(value) || Math.floor(value) !== value || value < 0 ||
          value > boundedIntegers[key]) {
        fail('intrigue.' + key, 'must be an integer from 0 to ' +
          boundedIntegers[key] + '.');
      }
    }
    if (!finiteNumber(effective.aiActorCooldownYears) ||
        effective.aiActorCooldownYears < 0) {
      fail('intrigue.aiActorCooldownYears', 'must be a non-negative number.');
    }
    if (!finiteNumber(effective.leverageDays) ||
        Math.floor(effective.leverageDays) !== effective.leverageDays ||
        effective.leverageDays < 1) {
      fail('intrigue.leverageDays', 'must be a positive integer.');
    }
    if (!Array.isArray(effective.captiveRansoms) ||
        !effective.captiveRansoms.length) {
      fail('intrigue.captiveRansoms', 'must be a non-empty array.');
    }
    for (let i = 0; i < effective.captiveRansoms.length; i++) {
      if (!finiteNumber(effective.captiveRansoms[i]) ||
          effective.captiveRansoms[i] < 0) {
        fail('intrigue.captiveRansoms[' + i + ']',
          'must be a non-negative number.');
      }
    }
    const profileFields = {
      progress:true, success:true, discovery:true,
      stationCost:true, martial:true
    };
    for (const profileId in effective.methodProfiles) {
      if (!own(effective.methodProfiles, profileId)) continue;
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(profileId)) {
        fail('intrigue.methodProfiles.' + profileId,
          'has an invalid profile id.');
      }
      const profile = effective.methodProfiles[profileId];
      onlyFields(profile, profileFields,
        'intrigue.methodProfiles.' + profileId);
      if (own(profile, 'progress') &&
          (!finiteNumber(profile.progress) || profile.progress <= 0)) {
        fail('intrigue.methodProfiles.' + profileId + '.progress',
          'must be a positive number.');
      }
      for (const field of ['success','discovery']) {
        if (own(profile, field) && !finiteNumber(profile[field])) {
          fail('intrigue.methodProfiles.' + profileId + '.' + field,
            'must be a number.');
        }
      }
      for (const field of ['stationCost','martial']) {
        if (own(profile, field) && typeof profile[field] !== 'boolean') {
          fail('intrigue.methodProfiles.' + profileId + '.' + field,
            'must be true or false.');
        }
      }
    }
    const plots = combinedTable(FBDATA.plots, mod.plots, 'plots');
    for (const plotId in plots) {
      const methods = plots[plotId] && plots[plotId].methods;
      if (!Array.isArray(methods)) continue;
      for (let i = 0; i < methods.length; i++) {
        const profileId = methods[i] && methods[i].profile;
        if (profileId && !own(effective.methodProfiles, profileId)) {
          fail('plots.' + plotId + '.methods[' + i + '].profile',
            'references unknown intrigue profile ' + profileId + '.');
        }
      }
    }
  }

  function validateItemPools(mod) {
    const items = combinedTable(FBDATA.items, mod.items, 'items');
    const pools = combinedTable(FBDATA.itemPools, mod.itemPools, 'itemPools');
    for (const poolId in pools) {
      if (!own(pools, poolId)) continue;
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(poolId)) {
        fail('itemPools.' + poolId, 'has an invalid pool id.');
      }
      validateIdList(pools[poolId], 'itemPools.' + poolId, items, false);
    }
  }

  /* Engine rules ask for a career's role, so every career a mod adds or
     replaces declares one from the engine's role list. */
  function validateCareers(mod) {
    if (!plainObject(mod.careers)) fail('careers', 'must be an object.');
    const known = FB.CAREER_ROLES;
    for (const id in mod.careers) {
      if (!own(mod.careers, id)) continue;
      const def = mod.careers[id];
      const path = 'careers.' + id;
      if (!plainObject(def)) fail(path, 'must be an object.');
      if (typeof def.role !== 'string' || !own(known, def.role)) {
        fail(path + '.role', 'must be one of ' + Object.keys(known).join(', ') + '.');
      }
      if (own(def, 'roles')) validateIdList(def.roles, path + '.roles', known, true);
      const periodFault = FB.contentPeriodFault(def);
      if (periodFault) fail(path, periodFault);
    }
  }

  function validateRulerTraits(mod) {
    const traits = combinedTable(FBDATA.traits, mod.traits, 'traits');
    validateIdList(mod.rulerTraits, 'rulerTraits', traits, false);
  }

  function validateRaidingTraditions(mod) {
    onlyFields(mod.raidingTraditions, {
      cultures:true, faiths:true, faithGroups:true,
      victims:true, profiles:true, fallbackProfile:true
    }, 'raidingTraditions');
    const rules = {};
    const base = FBDATA.raidingTraditions || {};
    for (const key of ['cultures','faiths','faithGroups']) {
      rules[key] = own(mod.raidingTraditions, key)
        ? mod.raidingTraditions[key] : base[key];
    }
    const cultures = combinedTable(FBDATA.cultures, mod.cultures, 'cultures');
    const religions = combinedTable(FBDATA.religions, mod.religions, 'religions');
    validateIdList(rules.cultures, 'raidingTraditions.cultures',
      cultures, true);
    validateIdList(rules.faiths, 'raidingTraditions.faiths',
      religions, true);
    validateIdList(rules.faithGroups, 'raidingTraditions.faithGroups',
      religions, true);
    for (let i = 0; i < rules.faithGroups.length; i++) {
      const groupId = rules.faithGroups[i];
      if (religions[groupId] && religions[groupId].group) {
        fail('raidingTraditions.faithGroups[' + i + ']',
          'must name a root faith group.');
      }
    }
    validateHistoricRaids(mod.raidingTraditions, base, cultures, religions);
  }

  /* The historic raid families: profiles, the ordered victims rules that
     choose one, and the fallback. Each is replaced whole; the composed
     result must still resolve every profile it names. */
  function validateHistoricRaids(raids, base, cultures, religions) {
    const profiles = own(raids, 'profiles') ? raids.profiles : base.profiles;
    const victims = own(raids, 'victims') ? raids.victims : base.victims;
    const fallback = own(raids, 'fallbackProfile')
      ? raids.fallbackProfile : base.fallbackProfile;
    if (!plainObject(profiles)) fail('raidingTraditions.profiles', 'must be an object.');
    for (const id in profiles) {
      if (!own(profiles, id)) continue;
      const path = 'raidingTraditions.profiles.' + id;
      onlyFields(profiles[id], { cultures:true, faiths:true }, path);
      if (own(profiles[id], 'cultures')) {
        validateIdList(profiles[id].cultures, path + '.cultures', cultures, true);
      }
      if (own(profiles[id], 'faiths')) {
        validateIdList(profiles[id].faiths, path + '.faiths', religions, true);
      }
    }
    if (!Array.isArray(victims)) fail('raidingTraditions.victims', 'must be an array.');
    for (let i = 0; i < victims.length; i++) {
      const path = 'raidingTraditions.victims[' + i + ']';
      const rule = victims[i];
      onlyFields(rule, { cultures:true, faiths:true, profile:true }, path);
      if (!own(rule, 'cultures') && !own(rule, 'faiths')) {
        fail(path, 'must name cultures, faiths or both.');
      }
      if (own(rule, 'cultures')) validateIdList(rule.cultures, path + '.cultures', cultures, false);
      if (own(rule, 'faiths')) validateIdList(rule.faiths, path + '.faiths', religions, false);
      if (typeof rule.profile !== 'string' || !own(profiles, rule.profile)) {
        fail(path + '.profile', 'must name a raidingTraditions profile.');
      }
    }
    if (typeof fallback !== 'string' || !own(profiles, fallback)) {
      fail('raidingTraditions.fallbackProfile', 'must name a raidingTraditions profile.');
    }
  }

  const BASELINE_RELIGIOUS_RANKS = {
    catholic_lay:['parishioner','almsgiver','pilgrim','church_patron'],
    catholic_monastic:['novice','professed','prior','abbot','bishop'],
    catholic_clerical:['clerk','acolyte','deacon','priest','archpriest','bishop'],
    muslim_lay:['believer','almsgiver','hajji','waqf_patron'],
    muslim_scholar:[
      'student','licensed_scholar','mudarris','mufti','qadi','chief_qadi'
    ],
    muslim_mosque:['mosque_servant','muezzin','imam','khatib','chief_imam']
  };

  function localReligiousRoutes(def) {
    if (!plainObject(def)) return undefined;
    if (plainObject(def.properties) && own(def.properties, 'religiousPaths')) {
      return def.properties.religiousPaths;
    }
    return own(def, 'religiousPaths') ? def.religiousPaths : undefined;
  }

  function validateReligiousPaths(mod) {
    const paths = combinedTable(FBDATA.religiousPaths,
      mod.religiousPaths, 'religiousPaths');
    const religions = combinedTable(FBDATA.religions,
      mod.religions, 'religions');
    const careers = combinedTable(FBDATA.careers, mod.careers, 'careers');
    for (const pathId in paths) {
      if (!own(paths, pathId)) continue;
      const path = 'religiousPaths.' + pathId;
      if (!/^[a-z][a-z0-9_]*$/.test(pathId)) {
        fail(path, 'has an invalid path id.');
      }
      const def = paths[pathId];
      onlyFields(def, {
        kind:true, faiths:true, system:true, systems:true, professions:true, ranks:true
      }, path);
      if (def.kind !== 'lay' && def.kind !== 'vocation') {
        fail(path + '.kind', 'must be lay or vocation.');
      }
      if (own(def, 'faiths')) {
        validateIdList(def.faiths, path + '.faiths', religions, false);
      }
      if (own(def, 'systems')) {
        validateIdList(def.systems, path + '.systems', null, false);
        for (let i = 0; i < def.systems.length; i++) {
          if (!FB.systems.known(def.systems[i])) {
            fail(path + '.systems[' + i + ']',
              'must be a lowercase system id.');
          }
        }
      }
      if (own(def, 'professions')) {
        validateIdList(def.professions, path + '.professions', careers, false);
      }
      if (!Array.isArray(def.ranks) || !def.ranks.length ||
          def.ranks.length > 20) {
        fail(path + '.ranks', 'must be an array of 1 to 20 ranks.');
      }
      const rankIds = {};
      const flags = {};
      for (let i = 0; i < def.ranks.length; i++) {
        const rank = def.ranks[i];
        const rankPath = path + '.ranks[' + i + ']';
        onlyFields(rank, {
          id:true, name:true, name_f:true, age:true, years:true,
          learning:true, gold:true, prestige:true, piety:true,
          prestigeGain:true, pietyYield:true, station:true, tier:true,
          flag:true, maleOnly:true
        }, rankPath);
        if (typeof rank.id !== 'string' ||
            !/^[a-z][a-z0-9_]*$/.test(rank.id)) {
          fail(rankPath + '.id', 'must be a lowercase rank id.');
        }
        if (rankIds[rank.id]) fail(path + '.ranks',
          'must not repeat rank id ' + rank.id + '.');
        rankIds[rank.id] = true;
        requiredText(rank.name, rankPath + '.name');
        if (own(rank, 'name_f')) requiredText(rank.name_f, rankPath + '.name_f');
        for (const field of ['age','years','learning']) {
          if (own(rank, field)) integerRange(rank[field], 0, 100,
            rankPath + '.' + field);
        }
        for (const field of [
          'gold','prestige','piety','prestigeGain','pietyYield'
        ]) {
          if (own(rank, field) && (!finiteNumber(rank[field]) ||
              rank[field] < 0 || rank[field] > 100000)) {
            fail(rankPath + '.' + field,
              'must be a number from 0 to 100000.');
          }
        }
        if (own(rank, 'station')) integerRange(rank.station, 0, 4,
          rankPath + '.station');
        if (own(rank, 'tier')) integerRange(rank.tier, 0, 7,
          rankPath + '.tier');
        if (own(rank, 'maleOnly') && typeof rank.maleOnly !== 'boolean') {
          fail(rankPath + '.maleOnly', 'must be true or false.');
        }
        if (own(rank, 'flag')) {
          if (typeof rank.flag !== 'string' ||
              !/^[A-Za-z][A-Za-z0-9_]*$/.test(rank.flag)) {
            fail(rankPath + '.flag', 'has an invalid compatibility flag id.');
          }
          if (flags[rank.flag]) fail(path + '.ranks',
            'must not repeat compatibility flag ' + rank.flag + '.');
          flags[rank.flag] = true;
        }
      }
    }
    for (const pathId in BASELINE_RELIGIOUS_RANKS) {
      const expected = BASELINE_RELIGIOUS_RANKS[pathId];
      const def = paths[pathId];
      if (!def) fail('religiousPaths', 'must retain baseline id ' + pathId + '.');
      if (def.ranks.length < expected.length) {
        fail('religiousPaths.' + pathId + '.ranks',
          'must retain every baseline rank.');
      }
      for (let i = 0; i < expected.length; i++) {
        if (def.ranks[i].id !== expected[i]) {
          fail('religiousPaths.' + pathId + '.ranks[' + i + '].id',
            'must remain ' + expected[i] + '.');
        }
      }
    }
    for (const religionId in religions) {
      if (!own(religions, religionId)) continue;
      const routes = localReligiousRoutes(religions[religionId]);
      if (routes === undefined || routes === null) continue;
      const path = 'religions.' + religionId + '.properties.religiousPaths';
      onlyFields(routes, { lay:true, professions:true }, path);
      if (typeof routes.lay !== 'string' || !own(paths, routes.lay)) {
        fail(path + '.lay', 'references unknown religious path ' +
          routes.lay + '.');
      }
      if (paths[routes.lay].kind !== 'lay') {
        fail(path + '.lay', 'must reference a lay path.');
      }
      if (!plainObject(routes.professions)) {
        fail(path + '.professions', 'must be an object.');
      }
      for (const profession in routes.professions) {
        if (!own(routes.professions, profession)) continue;
        const pathId = routes.professions[profession];
        if (!own(careers, profession)) {
          fail(path + '.professions.' + profession,
            'references unknown profession ' + profession + '.');
        }
        if (typeof pathId !== 'string' || !own(paths, pathId)) {
          fail(path + '.professions.' + profession,
            'references unknown religious path ' + pathId + '.');
        }
        if (paths[pathId].kind !== 'vocation') {
          fail(path + '.professions.' + profession,
            'must reference a vocation path.');
        }
        if (Array.isArray(paths[pathId].professions) &&
            paths[pathId].professions.indexOf(profession) < 0) {
          fail(path + '.professions.' + profession,
            'must reference a path that allows profession ' + profession + '.');
        }
      }
    }
  }

  const BASELINE_COUNCIL_SEATS = [
    'seneschal','constable','treasurer','almoner','chamberlain'
  ];

  function validateCouncilDefinitions(mod) {
    const seats = combinedTable(FBDATA.councilSeats,
      mod.councilSeats, 'councilSeats');
    const traits = combinedTable(FBDATA.traits, mod.traits, 'traits');
    for (const seatId in seats) {
      if (!own(seats, seatId)) continue;
      const path = 'councilSeats.' + seatId;
      if (!/^[a-z][a-z0-9_]*$/.test(seatId)) {
        fail(path, 'has an invalid seat id.');
      }
      const def = seats[seatId];
      onlyFields(def, {
        name:true, desc:true, icon:true, bonusKey:true, bonusAmount:true,
        station:true, tierMin:true, holderEligibility:true, system:true, systems:true
      }, path);
      requiredText(def.name, path + '.name');
      requiredText(def.desc, path + '.desc');
      requiredText(def.icon, path + '.icon');
      if (def.icon.length > 16) fail(path + '.icon', 'must be at most 16 characters.');
      /* Economy as data: a council bonus key with its own consumer, or a
         realm-scope key of the effect key registry. */
      const bonusFault = FB.councilBonusKeyFault(def.bonusKey, FBDATA);
      if (bonusFault) fail(path + '.bonusKey', bonusFault);
      if (!finiteNumber(def.bonusAmount) || def.bonusAmount < 0 ||
          def.bonusAmount > 100) {
        fail(path + '.bonusAmount', 'must be a number from 0 to 100.');
      }
      if (def.station !== undefined && FB.station.meanings.indexOf(def.station) < 0)
        fail(path + '.station', 'must name a station permission.');
      if (def.tierMin !== undefined) integerRange(def.tierMin, 0, 7, path + '.tierMin');
      if (def.station === undefined && def.tierMin === undefined)
        fail(path, 'needs station or tierMin.');
      if (typeof def.holderEligibility !== 'string' ||
          !own(FBDATA.councilEligibility || {}, def.holderEligibility)) {
        fail(path + '.holderEligibility', 'must name a councilEligibility kind.');
      }
    }
    for (const seatId of BASELINE_COUNCIL_SEATS) {
      if (!own(seats, seatId)) {
        fail('councilSeats', 'must retain baseline id ' + seatId + '.');
      }
    }
    const roles = FBDATA.councilSeatRoles;
    if (!plainObject(roles)) fail('councilSeatRoles', 'must be an object keyed by seat id.');
    for (const id of Object.keys(roles)) {
      if (!own(seats, id)) fail('councilSeatRoles.' + id, 'names an unknown seat.');
      validateIdList(roles[id], 'councilSeatRoles.' + id, { market:true,muster:true,almonry:true }, true);
    }
    const confirmationSeats = {};
    for (const id of Object.keys(FBDATA.elections)) {
      const election = FBDATA.elections[id];
      if (election.kind !== 'council') continue;
      if (!own(seats, election.office) || confirmationSeats[election.office]) fail('elections.' + id, 'needs a unique existing council office.');
      confirmationSeats[election.office] = true;
    }
    const rules = own(mod, 'councilRules')
      ? mod.councilRules : FBDATA.councilRules;
    onlyFields(rules, { schemerTraits:true }, 'councilRules');
    validateIdList(rules.schemerTraits, 'councilRules.schemerTraits',
      traits, true);
  }

  function validateRemainingAuthoring(mod) {
    function fields(row, names, at) {
      var allowed = {}; names.forEach(function (key) { allowed[key] = true; }); onlyFields(row, allowed, at);
    }
    function rows(table, at, limit) {
      if (!plainObject(table) || Object.keys(table).length > limit) fail(at, 'exceeds its record limit.');
      Object.keys(table).forEach(function (id) {
        if (!/^[a-z][a-z0-9_]*$/.test(id) || !plainObject(table[id])) fail(at + '.' + id, 'needs a stable id and record.');
      });
    }
    function amount(value, low, high, at) {
      if (!finiteNumber(value) || value < low || value > high) fail(at, 'is outside its numeric bounds.');
    }
    ['positions','localCouncilMotions'].forEach(function (root) {
      var table = FBDATA[root]; rows(table, root, 128);
      Object.keys(table).forEach(function (id) {
        var d = table[id], at = root + '.' + id;
        fields(d, root === 'positions' ? ['name','desc','icon','kind','profession','minTier','pay','quality','maleOnly','fx'] : ['name','desc','icon','fx'], at);
        requiredText(d.name, at + '.name'); requiredText(d.desc, at + '.desc');
        if (root === 'positions') {
          if (['earned','retainer','service'].indexOf(d.kind) < 0) fail(at + '.kind', 'is unsupported.');
          if (d.profession !== undefined && !own(FBDATA.careers, d.profession)) fail(at + '.profession', 'is unknown.');
          if (d.minTier !== undefined) integerRange(d.minTier, 0, FB.station.bandCount - 1, at + '.minTier');
          if (d.pay !== undefined) amount(d.pay, 0, 10000, at + '.pay');
          if (d.quality !== undefined) amount(d.quality, 0, 100, at + '.quality');
          if (d.maleOnly !== undefined && typeof d.maleOnly !== 'boolean') fail(at + '.maleOnly', 'must be boolean.');
        }
        if (d.fx !== undefined) {
          fields(d.fx, root === 'positions' ? ['gold','enterprise','retinue','tax'] : ['gold','enterprise','retinue'], at + '.fx');
          Object.keys(d.fx).forEach(function (key) { amount(d.fx[key], 0, key === 'enterprise' || key === 'tax' ? 2 : 10000, at + '.fx.' + key); });
        }
      });
    });
    rows(FBDATA.positionRules, 'positionRules', 128);
    Object.keys(FBDATA.positionRules).forEach(function (id) {
      var rule = FBDATA.positionRules[id], def = FBDATA.positions[id], at = 'positionRules.' + id;
      fields(rule, ['teaches','localCouncil'], at);
      if (!def) fail(at, 'needs an effective position.');
      Object.keys(rule).forEach(function (key) { if (typeof rule[key] !== 'boolean') fail(at + '.' + key, 'must be boolean.'); });
      if (rule.teaches && def.kind !== 'retainer' || rule.localCouncil && def.kind !== 'earned') fail(at, 'does not match its position kind.');
    });
    rows(FBDATA.policyGovernance, 'policyGovernance', 64);
    Object.keys(FBDATA.policyGovernance).forEach(function (id) {
      var levels = FBDATA.policyGovernance[id], def = FBDATA.policies[id], at = 'policyGovernance.' + id;
      rows(levels, at, 32);
      if (!def || def.institution !== 'crown' || !Array.isArray(def.levels)) fail(at, 'needs a crown policy with levels.');
      Object.keys(levels).forEach(function (level) {
        var rule = levels[level]; fields(rule, ['tolerance','coercivePressure','coerciveResistance','peacefulResistance','protectsWorship'], at + '.' + level);
        if (!def.levels.some(function (row) { return row.id === level; })) fail(at + '.' + level, 'needs an effective policy level.');
        Object.keys(rule).forEach(function (key) {
          if (key === 'tolerance') { if (['persecution','preference','tolerant'].indexOf(rule[key]) < 0) fail(at, 'needs a supported tolerance.'); }
          else if (key === 'protectsWorship') { if (typeof rule[key] !== 'boolean') fail(at + '.' + level + '.' + key, 'must be boolean.'); }
          else amount(rule[key], -1, 1, at + '.' + level + '.' + key);
        });
      });
    });
    rows(FBDATA.marketRaidYields, 'marketRaidYields', 128);
    Object.keys(FBDATA.marketRaidYields).forEach(function (id) {
      var rule = FBDATA.marketRaidYields[id], at = 'marketRaidYields.' + id;
      fields(rule, ['gold','provisions','wares','materials','transport','luxuries'], at);
      if (mod.marketRaidYields && own(mod.marketRaidYields, id) && !own(FBDATA.marketEndowmentTypes, id)) fail(at, 'needs an effective endowment.');
      Object.keys(rule).forEach(function (key) { amount(rule[key], 0, 1000, at + '.' + key); });
    });
    var defaults = FBDATA.authoringDefaults;
    fields(defaults, ['learning','intrigueLaw','motionPostures'], 'authoringDefaults');
    rows(defaults.motionPostures, 'authoringDefaults.motionPostures', 128);
    Object.keys(defaults.motionPostures).forEach(function (id) {
      var row = defaults.motionPostures[id], at = 'authoringDefaults.motionPostures.' + id;
      if (!own(FBDATA.policies,id)) fail(at, 'needs an effective policy.');
      fields(row,['aidSlope','martialSlope','ageSlope','economicPowerSlope','traits'],at);
      Object.keys(row).forEach(function (key) {
        if (key !== 'traits') amount(row[key],-1000,1000,at + '.' + key);
        else {
          if (!plainObject(row.traits) || Object.keys(row.traits).length > 128) fail(at + '.traits','needs at most 128 weights.');
          Object.keys(row.traits).forEach(function (trait) {
            if (!own(FBDATA.traits,trait)) fail(at + '.traits.' + trait,'needs an effective trait.');
            amount(row.traits[trait],-100,100,at + '.traits.' + trait);
          });
        }
      });
    });
    if (!own(FBDATA.techTraditions, defaults.learning)) fail('authoringDefaults.learning', 'needs a learning tradition.');
    var law = defaults.intrigueLaw;
    fields(law, ['default','cultures','realms'], 'authoringDefaults.intrigueLaw');
    if (!own(FBDATA.legalTraditions, law.default)) fail('authoringDefaults.intrigueLaw.default', 'needs a legal tradition.');
    ['cultures','realms'].forEach(function (key) {
      var map = law[key];
      if (!plainObject(map) || Object.keys(map).length > 256) fail('authoringDefaults.intrigueLaw.' + key, 'needs at most 256 mappings.');
      Object.keys(map).forEach(function (id) {
        if (!own(FBDATA.legalTraditions, map[id]) || key === 'cultures' && !own(FBDATA.cultures, id)) fail('authoringDefaults.intrigueLaw.' + key + '.' + id, 'has an unknown reference.');
        if (key === 'realms' && mod.authoringDefaults && own(mod.authoringDefaults, 'intrigueLaw') && !Object.keys(FBDATA.bookmarks).some(function (bid) {
          return FB.bookmarkRevisions(bid, FBDATA.bookmarks[bid]).some(function (bm) {
            return (bm.realms || []).some(function (realm) { return realm.id === id; });
          });
        })) fail('authoringDefaults.intrigueLaw.realms.' + id, 'needs a bookmark realm.');
      });
    });
  }

  function validateInstitutionDefinitions() {
    function table(name) {
      const value = FBDATA[name];
      if (!plainObject(value) || Object.keys(value).length > 256) fail(name,'needs at most 256 records.');
      for (const id of Object.keys(value)) if (!/^[a-z][a-z0-9_]*$/.test(id) || !plainObject(value[id])) fail(name + '.' + id,'needs a stable id and record.');
      return value;
    }
    function fields(row,names,path) { const allowed = {}; names.forEach(function (key) { allowed[key] = true; }); onlyFields(row,allowed,path); }
    function amount(value,low,high,path) { if (!finiteNumber(value) || value < low || value > high) fail(path,'is outside its numeric bounds.'); }
    function strings(value,path) { if (!Array.isArray(value) || value.length > 32 || value.some(function (text) { return typeof text !== 'string' || !text || text.length > 2000; })) fail(path,'needs at most 32 bounded text entries.'); }
    const elections = table('elections'), privileges = table('privileges'), demands = table('collectiveDemands');
    for (const id of Object.keys(elections)) {
      const d = elections[id], at = 'elections.' + id;
      fields(d,['name','desc','icon','system','systems','kind','office','order','termDays','campaignDays','nominationCost','defeatCooldownDays','requiredRank','minimumOfficeDays','stewardship','prestige','guildStanding','merchantLearning','electorates','rivals','tactics'],at);
      requiredText(d.name,at + '.name'); requiredText(d.desc,at + '.desc');
      if (d.kind !== 'guild' && d.kind !== 'council') fail(at + '.kind','must be guild or council.');
      if (d.kind === 'guild' ? ['officer','guildmaster'].indexOf(d.office) < 0 : !own(FBDATA.councilSeats,d.office)) fail(at + '.office','is not a supported office.');
      for (const key of ['termDays','campaignDays','defeatCooldownDays']) integerRange(d[key],1,36000,at + '.' + key);
      amount(d.nominationCost,0,100000,at + '.nominationCost');
      for (const key of ['order','minimumOfficeDays','stewardship','prestige','guildStanding','merchantLearning']) if (d[key] !== undefined) amount(d[key],0,100000,at + '.' + key);
      if (d.requiredRank !== undefined && ['master','officer'].indexOf(d.requiredRank) < 0) fail(at + '.requiredRank','is unsupported.');
      if (!Array.isArray(d.electorates) || !d.electorates.length || d.electorates.length > 32) fail(at + '.electorates','needs one to 32 constituencies.');
      const voters = {};
      for (const row of d.electorates) {
        fields(row,['id','name','weight','base','standingRate','stewardshipRate','diplomacyRate','martialRate','prestigeRate','rankRate'],at + '.electorates');
        if (typeof row.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(row.id) || own(voters,row.id)) fail(at + '.electorates','needs unique stable ids.');
        voters[row.id] = true; requiredText(row.name,at + '.electorates.name');
        integerRange(row.weight,1,100,at + '.electorates.weight'); amount(row.base,0,1,at + '.electorates.base');
        for (const key of ['standingRate','stewardshipRate','diplomacyRate','martialRate','prestigeRate','rankRate']) if (row[key] !== undefined) amount(row[key],-1,1,at + '.electorates.' + key);
      }
      if (!Array.isArray(d.rivals) || !d.rivals.length || d.rivals.length > 32) fail(at + '.rivals','needs one to 32 rivals.');
      const rivals = {};
      for (const row of d.rivals) { fields(row,['id','name'],at + '.rivals'); requiredText(row.name,at + '.rivals.name'); if (typeof row.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(row.id) || own(rivals,row.id)) fail(at + '.rivals','needs unique stable ids.'); rivals[row.id] = true; }
      if (!plainObject(d.tactics) || !Object.keys(d.tactics).length || Object.keys(d.tactics).length > 32) fail(at + '.tactics','needs one to 32 tactics.');
      for (const key of Object.keys(d.tactics)) {
        const tactic = d.tactics[key], path = at + '.tactics.' + key;
        if (!/^[a-z][a-z0-9_]*$/.test(key)) fail(path,'needs a stable id.');
        fields(tactic,['name','desc','icon','support','gold','guildStanding','authority'],path);
        requiredText(tactic.name,path + '.name'); requiredText(tactic.desc,path + '.desc');
        for (const cost of ['gold','guildStanding','authority']) if (tactic[cost] !== undefined) amount(tactic[cost],0,cost === 'gold' ? 100000 : 100,path + '.' + cost);
        if (!plainObject(tactic.support)) fail(path + '.support','must be a constituency map.');
        for (const voter of Object.keys(tactic.support)) { if (!own(voters,voter)) fail(path + '.support','names an unknown constituency.'); amount(tactic.support[voter],-1,1,path + '.support.' + voter); }
      }
    }
    for (const id of Object.keys(privileges)) {
      const d = privileges[id], at = 'privileges.' + id;
      fields(d,['name','desc','icon','order','system','systems','requiresTech','holderTypes','scopeTypes','rights','exemptions','obligations','duration','revocation','effect','sourceEvents'],at);
      requiredText(d.name,at + '.name'); requiredText(d.desc,at + '.desc');
      validateIdList(d.holderTypes,at + '.holderTypes',{house:1,guild:1,county:1,faith:1,institution:1},false);
      validateIdList(d.scopeTypes,at + '.scopeTypes',{county:1,realm:1},false);
      for (const key of ['rights','exemptions','obligations']) strings(d[key],at + '.' + key);
      if (['contract','modifier','indefinite','policy'].indexOf(d.duration) < 0 || ['term_only','protected_term','estates_vote','council_consent','policy_change'].indexOf(d.revocation) < 0) fail(at,'has an unknown duration or revocation rule.');
      const effect = d.effect; fields(effect,['kind','id','seats'],at + '.effect');
      if (effect.kind === 'modifier') { if (!own(FBDATA.modifiers,effect.id)) fail(at + '.effect.id','names an unknown modifier.'); }
      else if (effect.kind === 'obligation') { if (effect.id !== 'revocationConsent') fail(at + '.effect.id','is not a supported obligation.'); }
      else if (effect.kind === 'council_confirmation') {
        validateIdList(effect.seats,at + '.effect.seats',FBDATA.councilSeats,false);
        if (effect.seats.some(function (seat) { return !Object.keys(elections).some(function (id) { return elections[id].kind === 'council' && elections[id].office === seat; }); })) fail(at + '.effect.seats','needs an election for every confirmed office.');
      } else if (effect.kind !== 'guild_monopoly') fail(at + '.effect.kind','is not a supported privilege operation.');
      if (effect.kind !== 'council_confirmation' && effect.seats !== undefined || ['modifier','obligation'].indexOf(effect.kind) < 0 && effect.id !== undefined) fail(at + '.effect','has incompatible operation fields.');
      if (d.sourceEvents !== undefined) {
        validateIdList(d.sourceEvents,at + '.sourceEvents',null,true);
        if (d.sourceEvents.length > 32 || d.sourceEvents.some(function (id) { return !/^[a-z][a-z0-9_]*$/.test(id); })) fail(at + '.sourceEvents','needs bounded provenance ids.');
      }
    }
    const gates = ['collective_demand_commons','collective_demand_tax','collective_demand_guild','collective_demand_sanctuary','collective_demand_magnates'];
    for (const id of Object.keys(demands)) {
      const d = demands[id], at = 'collectiveDemands.' + id;
      fields(d,['name','constituency','privilege','order','minTier','gate','cooldownYears','system','systems'],at);
      requiredText(d.name,at + '.name');
      if (!own(privileges,d.privilege) || gates.indexOf(d.gate) < 0 || ['commons','guild','faith','magnates'].indexOf(d.constituency) < 0) fail(at,'needs a known privilege, constituency and registered gate.');
      integerRange(d.minTier,0,7,at + '.minTier'); integerRange(d.cooldownYears,0,100,at + '.cooldownYears'); amount(d.order,0,100000,at + '.order');
    }
  }

  function validateSerfFreedomEventEffects(mod) {
    if (!own(mod, 'events')) return;
    if (!Array.isArray(mod.events)) fail('events', 'must be an array.');
    for (let eventIndex = 0; eventIndex < mod.events.length; eventIndex++) {
      const event = mod.events[eventIndex];
      if (!event || !Array.isArray(event.options)) continue;
      for (let optionIndex = 0; optionIndex < event.options.length; optionIndex++) {
        const option = event.options[optionIndex] || {};
        const branches = [
          { name:'effects', value:option.effects },
          { name:'success.effects', value:option.success && option.success.effects },
          { name:'failure.effects', value:option.failure && option.failure.effects }
        ];
        for (let branchIndex = 0; branchIndex < branches.length; branchIndex++) {
          const branch = branches[branchIndex];
          try {
            if (FB.validateSerfFreedomEffect) {
              FB.validateSerfFreedomEffect(branch.value);
            }
          } catch (error) {
            fail('events[' + eventIndex + '].options[' + optionIndex + '].' +
              branch.name, error.message || 'has invalid serfFreedom data.');
          }
        }
      }
    }
  }

  function validateEventParticipants(mod) {
    if (!own(mod, 'events') || !Array.isArray(mod.events)) return;
    for (let eventIndex = 0; eventIndex < mod.events.length; eventIndex++) {
      try {
        if (FB.validateEventParticipants) {
          FB.validateEventParticipants(mod.events[eventIndex]);
        }
      } catch (error) {
        fail('events[' + eventIndex + '].participants',
          error.message || 'has invalid participant data.');
      }
    }
  }

  function validateEducationEvents(mod) {
    if (!own(mod, 'events') || !Array.isArray(mod.events)) return;
    const traits = combinedTable(FBDATA.traits, mod.traits, 'traits');
    for (let eventIndex = 0; eventIndex < mod.events.length; eventIndex++) {
      try {
        if (FB.validateEducationEvent) {
          FB.validateEducationEvent(mod.events[eventIndex], traits);
        }
      } catch (error) {
        fail('events[' + eventIndex + ']',
          error.message || 'has invalid education event data.');
      }
    }
  }

  function communityEventReferenceTables(mod) {
    const provinces = {};
    const combinedProvinces = own(mod, 'provinces')
      ? combinedList(FBDATA.provinces, mod.provinces, 'provinces')
      : (FBDATA.provinces || []);
    for (let i = 0; i < combinedProvinces.length; i++) {
      const province = combinedProvinces[i];
      if (province && province.id) provinces[province.id] = province;
    }
    const bookmarks = combinedTable(FBDATA.bookmarks, mod.bookmarks, 'bookmarks');
    Object.keys(bookmarks).forEach(function (id) {
      FB.bookmarkRevisions(id, bookmarks[id]).forEach(function (bm) {
        (bm.provinces || []).forEach(function (p) {provinces[p.id]=p;});
      });
    });
    return {
      cultures:combinedTable(FBDATA.cultures, mod.cultures, 'cultures'),
      religions:combinedTable(FBDATA.religions, mod.religions, 'religions'),
      provinces:provinces,
      policies:combinedTable(FBDATA.countyCommunityPolicies,
        mod.countyCommunityPolicies, 'countyCommunityPolicies')
    };
  }

  function validateCommunityPolicies(mod) {
    const suppliesPolicies = own(mod, 'countyCommunityPolicies');
    const suppliesMechanics = !!(mod.balance &&
      own(mod.balance, 'countyCommunityProjectPolicies'));
    if (!suppliesPolicies && !suppliesMechanics) return;
    const policies = communityEventReferenceTables(mod).policies;
    const modifiers = combinedTable(
      FBDATA.modifiers, mod.modifiers, 'modifiers');
    const mechanics = {};
    const baseMechanics = FBDATA.balance.countyCommunityProjectPolicies || {};
    for (const id in baseMechanics) mechanics[id] = baseMechanics[id];
    const modMechanics = suppliesMechanics
      ? mod.balance.countyCommunityProjectPolicies : undefined;
    if (modMechanics !== undefined && !plainObject(modMechanics)) {
      fail('balance.countyCommunityProjectPolicies', 'must be an object.');
    }
    for (const id in (modMechanics || {})) mechanics[id] = modMechanics[id];
    const ids = {};
    if (suppliesPolicies) {
      for (const id in mod.countyCommunityPolicies) ids[id] = true;
    }
    for (const id in (modMechanics || {})) ids[id] = true;
    for (const id in ids) {
      const policy = policies[id];
      const path = 'countyCommunityPolicies.' + id;
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !plainObject(policy)) {
        fail(path, 'must be an object under a lowercase id.');
      }
      if (policy.id !== undefined && policy.id !== id) {
        fail(path + '.id', 'must match its table key.');
      }
      if (typeof policy.label !== 'string' || !policy.label ||
          typeof policy.desc !== 'string' || !policy.desc) {
        fail(path, 'must contain non-empty label and desc strings.');
      }
      if (policy.modifier !== undefined && !modifiers[policy.modifier]) {
        fail(path + '.modifier', 'references an unknown modifier.');
      }
      const profile = mechanics[id];
      if (!plainObject(profile)) {
        fail('balance.countyCommunityProjectPolicies.' + id,
          'must define mechanics for this policy.');
      }
      for (const key of ['pressure','resistance','maxRate','holdout','migration']) {
        if (!finiteNumber(profile[key])) {
          fail('balance.countyCommunityProjectPolicies.' + id + '.' + key,
            'must be a finite number.');
        }
      }
    }
  }

  function validateCommunityEvents(mod) {
    if (!own(mod, 'events') || !Array.isArray(mod.events) ||
        !FB.validateCommunityEvent) return;
    const refs = communityEventReferenceTables(mod);
    for (let i = 0; i < mod.events.length; i++) {
      try {
        FB.validateCommunityEvent(mod.events[i], refs);
      } catch (error) {
        fail('events[' + i + ']',
          error.message || 'has invalid community event data.');
      }
    }
  }

  /* ===== Local life as data: validators =====
     validateBeforeApply calls validateLocalLife after the county community
     policies; M.apply calls applyLocalLife after it merges modifiers. Each
     labelled region below owns one part. localFolkProfiles,
     localFolkVenues, settlementKinds and settlementKindWorlds are mod keys;
     fxKeys is not, so a mod naming it is refused as unsupported. The
     conditional modifier region checks every mod's composed modifier
     catalogue, the local folk region checks a mod's own profile and venue
     rows, and the settlement kind region checks and merges the settlement
     kind tables a mod names. The moved local life balance keys are
     checked with every balance layer in js/balance.js. Design:
     docs/MODDING.md (Local life as data). */
  function validateLocalLife(mod) {
    validateConditionalModifiers(mod);
    validateLocalFolkProfiles(mod);
    validateSettlementKinds(mod);
    validatePlaceNames(mod);
  }
  function applyLocalLife(mod) {
    applyConditionalModifiers(mod);
    applyLocalFolkProfiles(mod);
    applySettlementKinds(mod);
    applyPlaceNames(mod);
  }

  /* ===== Local life: conditional modifier and effect key validator ===== */
  /* FBDATA here is the mod's staged composition, so the whole modifier
     catalogue is checked as it would run: every fx key registered in
     FBDATA.fxKeys for the row's scope, and well-formed attach conditions
     naming known terrains, climate zones, season kinds, settlement kinds,
     holy sites and landmarks. A mod changing those references is checked
     too. fxKeys itself is not a mod key: a key needs engine code to read
     it. */
  function validateConditionalModifiers(mod) {
    if (!FB.modifierCatalogFaults) return mod;
    if (own(mod, 'modifiers') && !plainObject(mod.modifiers)) fail('modifiers', 'must be an object keyed by id.');
    const faults = FB.modifierCatalogFaults(FBDATA);
    if (faults.length) fail('modifiers', faults[0]);
    return mod;
  }
  // Merged rows change FBDATA.modifiers in place; recompile the index.
  function applyConditionalModifiers(mod) {
    if (FB.invalidateModifierCatalogue) FB.invalidateModifierCatalogue();
    return mod;
  }
  /* ===== end conditional modifier and effect key validator ===== */

  /* ===== Local life: local folk profile and venue validator ===== */
  /* localFolkProfiles and localFolkVenues are mod keys: rows are added or
     replaced by id, and each root stays out of the effective catalogue
     fingerprint until a mod authors it. Validation reads the staged
     catalogue, so a row may name a culture, faith, era or event the same
     mod adds; FB.localFolkFaults (js/localfolk.js) is pure. */
  var LOCAL_FOLK_ROOTS = ['localFolkProfiles', 'localFolkVenues'];
  LOCAL_FOLK_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateLocalFolkProfiles(mod) {
    var keys = LOCAL_FOLK_ROOTS.filter(function (key) { return own(mod, key); });
    if (!keys.length) return mod;
    keys.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    var faults = FB.localFolkFaults(FBDATA, mod);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyLocalFolkProfiles(mod) {
    LOCAL_FOLK_ROOTS.forEach(function (key) {
      if (!own(mod, key)) return;
      if (!plainObject(FBDATA[key])) FBDATA[key] = {};
      mergeTable(FBDATA[key], mod[key]);
    });
    return mod;
  }
  /* ===== end local folk profile and venue validator ===== */

  /* ===== Local life: settlement kind validator ===== */
  /* Mods may add or replace settlement kinds (settlementKinds) and the
     kinds a world keeps (settlementKindWorlds), each merged by id. Both
     roots stay out of the effective catalogue fingerprint until a mod
     authors them. Validation reads the staged catalogue, so a kind may name
     a technology, era or name pool the same mod adds, and the same mod's
     layout may use a kind it adds; nothing is written before every check
     passes. The checks themselves are FB.settlementKinds.faults in
     js/market.js. */
  var SETTLEMENT_KIND_ROOTS = ['settlementKinds', 'settlementKindWorlds'];
  SETTLEMENT_KIND_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateSettlementKinds(mod) {
    var touched = SETTLEMENT_KIND_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length) return mod;
    if (!FB.settlementKinds || typeof FB.settlementKinds.faults !== 'function') {
      fail(touched[0], 'needs the settlement kinds, which are not loaded.');
    }
    var faults = FB.settlementKinds.faults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applySettlementKinds(mod) {
    var touched = SETTLEMENT_KIND_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(FBDATA[key])) FBDATA[key] = {};
      mergeTable(FBDATA[key], mod[key]);
    });
    if (touched.length && FB.settlementKinds) FB.settlementKinds.invalidate();
    return mod;
  }
  /* ===== end settlement kind validator ===== */

  /* ===== Local life: place name validator ===== */
  /* Mods may add or replace the name groups of cultures (placeNameGroups)
     and the names of counties (placeNames) and settlements (placeSiteNames),
     each merged by id: an entry the mod names replaces the one before it
     whole. The roots stay out of the effective catalogue fingerprint until a
     mod authors them. The checks are FB.placeNames.faults in
     js/place_names.js, read on the staged catalogue, so a name may use a
     group, culture, county or site the same mod adds. */
  FB.placeNames.roots().forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function placeNameRoots(mod) {
    return FB.placeNames.roots().filter(function (key) { return own(mod, key); });
  }
  function validatePlaceNames(mod) {
    var touched = placeNameRoots(mod);
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length) return mod;
    var faults = FB.placeNames.faults(FBDATA);
    if (faults.length) throw new Error(faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyPlaceNames(mod) {
    placeNameRoots(mod).forEach(function (key) {
      if (!plainObject(FBDATA[key])) FBDATA[key] = {};
      mergeTable(FBDATA[key], mod[key]);
    });
    return mod;
  }
  /* ===== end place name validator ===== */
  /* ===== end local life validators ===== */

  /* Mod buildings merge by id, so check the composed table: known roles,
     fort set exactly for the fortification role, and still exactly one
     fortification. The complete bookmark gate additionally requires an
     explicit role on every effective building. */
  function validateBuildings(mod) {
    if (!plainObject(mod.buildings)) fail('buildings', 'must be an object.');
    const composed = {};
    for (const k in FBDATA.buildings) if (own(FBDATA.buildings, k)) composed[k] = FBDATA.buildings[k];
    for (const k in mod.buildings) if (own(mod.buildings, k)) composed[k] = mod.buildings[k];
    const errors = FB.validateBuildingData(composed, false);
    if (errors.length) fail('buildings', 'are invalid: ' + errors[0]);
  }

  /* Geography bases merge by id. Each supplied base is checked against the
     composed table before anything is applied; bookmarks that name it are
     checked again at activation. */
  function validateGeographies(mod) {
    if (!plainObject(mod.geographies)) fail('geographies', 'must be an object keyed by id.');
    const composed = Object.assign({}, FBDATA.geographies, mod.geographies);
    const saved = FBDATA.geographies, savedZones = FBDATA.climateZones;
    let errors = [];
    try {
      FBDATA.geographies = composed;
      // a base may assign a zone the same mod adds
      FBDATA.climateZones = combinedTable(savedZones, mod.climateZones, 'climateZones');
      for (const id in mod.geographies) {
        if (!own(mod.geographies, id)) continue;
        if (!/^[a-z][a-z0-9_]*$/.test(id)) fail('geographies.' + id, 'needs a snake_case id.');
        errors = errors.concat(FB.validateGeography(id));
      }
    } finally {
      FBDATA.geographies = saved;
      FBDATA.climateZones = savedZones;
    }
    if (errors.length) fail('geographies', 'are invalid: ' + errors[0]);
  }

  /* Season kinds and climate zones merge by id; the composed tables must
     stay valid, and mod event triggers may name only known season kinds. */
  function validateClimate(mod) {
    const kinds = combinedTable(FBDATA.seasonKinds, mod.seasonKinds, 'seasonKinds');
    const zones = combinedTable(FBDATA.climateZones, mod.climateZones, 'climateZones');
    const errors = FB.validateClimateData(kinds, zones, FBDATA.defaultClimateZone);
    if (errors.length) fail('climate', 'is invalid: ' + errors[0]);
    if (!own(mod, 'events') || !Array.isArray(mod.events)) return;
    for (let i = 0; i < mod.events.length; i++) {
      const fault = FB.seasonKindTriggerFault(mod.events[i] && mod.events[i].trigger, kinds);
      if (fault) fail('events[' + i + '].trigger', fault);
    }
  }

  /* Lexicon entries merge into FBDATA.lexicons: a layer entry merges its
     terms by term id, its labels by kind and id and its ruler titles by era,
     and a supplied rank ladder replaces the old one. Offices merge by realm.
     The composed table is checked before anything is applied; faiths and
     cultures the same mod adds count as known. */
  const LEXICON_LAYERS = ['eras', 'governments', 'faiths', 'cultures'];
  function mergeLexiconEntry(target, addition) {
    if (plainObject(addition.terms)) {
      target.terms = Object.assign({}, target.terms, addition.terms);
    }
    if (own(addition, 'rank')) target.rank = addition.rank;
    if (own(addition, 'rulerTitles')) {
      target.rulerTitles = plainObject(addition.rulerTitles)
        ? Object.assign({}, target.rulerTitles, addition.rulerTitles) : addition.rulerTitles;
    }
    if (plainObject(addition.labels)) {
      const labels = target.labels = Object.assign({}, target.labels);
      for (const kind in addition.labels) {
        if (own(addition.labels, kind)) {
          labels[kind] = Object.assign({}, labels[kind], addition.labels[kind]);
        }
      }
    }
    return target;
  }
  function composeLexicons(base, additions) {
    const out = { base:mergeLexiconEntry(Object.assign({}, base.base),
      additions.base || {}) };
    if (base.offices || additions.offices) out.offices = Object.assign({}, base.offices, additions.offices);
    for (const layer of LEXICON_LAYERS) {
      out[layer] = Object.assign({}, base[layer]);
      const extra = additions[layer];
      if (!plainObject(extra)) continue;
      for (const id in extra) {
        if (own(extra, id)) {
          out[layer][id] = mergeLexiconEntry(Object.assign({}, out[layer][id]), extra[id]);
        }
      }
    }
    return out;
  }
  function validateLexicons(mod) {
    if (!plainObject(mod.lexicons)) fail('lexicons', 'must be an object keyed by layer.');
    for (const key in mod.lexicons) {
      if (own(mod.lexicons, key) && key !== 'base' && key !== 'offices' &&
          LEXICON_LAYERS.indexOf(key) < 0) {
        fail('lexicons.' + key, 'is not a lexicon layer.');
      }
      if (own(mod.lexicons, key) && !plainObject(mod.lexicons[key])) {
        fail('lexicons.' + key, 'must be an object.');
      }
    }
    const saved = FBDATA.lexicons;
    let errors = [];
    try {
      FBDATA.lexicons = composeLexicons(saved, mod.lexicons);
      errors = FB.lexicon.validate({ faiths:mod.religions || {}, cultures:mod.cultures || {} });
    } finally {
      FBDATA.lexicons = saved;
    }
    if (errors.length) fail('lexicons', 'are invalid: ' + errors[0]);
  }

  /* Mod unit classes merge by id, so check the composed table: known roles,
     hired exactly for the mercenary role, and a class for every core role.
     The complete bookmark gate additionally requires a role on every
     effective class; legacy replacements retain their prior role below. */
  /* A legacy replacement of an existing class that omits `role` keeps the
     replaced class's role, as a replaced culture keeps its tradition. */
  function unitClassWithRole(previous, next) {
    if (!previous || typeof previous.role !== 'string' || !plainObject(next) ||
        own(next, 'role')) return next;
    const compatible = {};
    for (const field in next) if (own(next, field)) compatible[field] = next[field];
    compatible.role = previous.role;
    return compatible;
  }

  function validateUnitClasses(mod) {
    if (!plainObject(mod.unitClasses)) fail('unitClasses', 'must be an object.');
    const composed = {};
    for (const k in FBDATA.unitClasses) {
      if (own(FBDATA.unitClasses, k)) composed[k] = FBDATA.unitClasses[k];
    }
    for (const k in mod.unitClasses) {
      if (own(mod.unitClasses, k)) {
        composed[k] = unitClassWithRole(composed[k], mod.unitClasses[k]);
      }
    }
    const errors = FB.validateUnitClassRoles(composed, false);
    if (errors.length) fail('unitClasses', 'are invalid: ' + errors[0]);
  }

  /* Capabilities are records; a technology may only grant a capability the
     composed table defines. */
  function validateCapabilities(mod) {
    const composed = {};
    for (const k in FBDATA.capabilities) {
      if (own(FBDATA.capabilities, k)) composed[k] = FBDATA.capabilities[k];
    }
    if (own(mod, 'capabilities')) {
      if (!plainObject(mod.capabilities)) fail('capabilities', 'must be an object.');
      for (const k in mod.capabilities) {
        if (!own(mod.capabilities, k)) continue;
        const def = mod.capabilities[k];
        if (!plainObject(def)) fail('capabilities.' + k, 'must be an object.');
        if (def.stacks !== undefined && typeof def.stacks !== 'boolean') {
          fail('capabilities.' + k + '.stacks', 'must be true or false.');
        }
        composed[k] = def;
      }
    }
    if (!plainObject(mod.tech)) return;
    for (const id in mod.tech) {
      if (!own(mod.tech, id) || !plainObject(mod.tech[id])) continue;
      const granted = mod.tech[id].capabilities;
      if (granted === undefined) continue;
      if (!Array.isArray(granted)) fail('tech.' + id + '.capabilities', 'must be an array.');
      for (const capability of granted) {
        if (typeof capability !== 'string' || !own(composed, capability)) {
          fail('tech.' + id + '.capabilities', 'references unknown capability ' + capability + '.');
        }
      }
    }
  }

  function validateContentPeriods(mod) {
    if (own(mod, 'events') && !Array.isArray(mod.events)) fail('events', 'must be an array.');
    const packs = combinedTable(FBDATA.eventPacks, mod.eventPacks, 'eventPacks');
    for (const id in packs) {
      const selected = {}; selected[id] = packs[id];
      const faults = FB.validateEventPacks(selected, {data:FBDATA});
      if (faults.length) fail('eventPacks.' + id, faults.join(' '));
    }
    /* A pack edit can invalidate the effective window of an existing event. */
    const events = (FBDATA.events || []).filter(function (ev) {
      return !(mod.events || []).some(function (replacement) { return replacement.id === ev.id; });
    }).concat(mod.events || []);
    for (const ev of events) {
      // Every pack passed the stricter check above.
      const fault = FB.validateEventPeriod(ev, packs, undefined, true);
      if (fault) fail('events.' + ev.id, fault);
    }
    for (const id in mod.cultures || {}) {
      if (!plainObject(mod.cultures[id])) fail('cultures.' + id, 'must be an object.');
      const fault = FB.cultureNameErasFault(mod.cultures[id]) ||
        FB.cultureNameFaithsFault(mod.cultures[id]);
      if (fault) fail('cultures.' + id, fault);
    }
    for (const id in mod.items || {}) {
      const fault = FB.itemPresentationFault(mod.items[id]) ||
        FB.itemProductionFault(mod.items[id]);
      if (fault) fail('items.' + id, fault);
    }
    if (own(mod, 'papacy')) {
      const def = mod.papacy;
      if (!plainObject(def)) fail('papacy', 'must be an object.');
      for (const rows of [def.regnalSeeds, def.authority && def.authority.starts]) {
        const fault = FB.yearTableFault(rows);
        if (fault) fail('papacy', fault);
      }
      for (const row of def.regnalSeeds) {
        if (!plainObject(row.counts)) fail('papacy.regnalSeeds', 'counts must be an object.');
        for (const name in row.counts) integerRange(row.counts[name], 0, 10000, 'papacy.regnalSeeds.' + name);
      }
      for (const row of def.authority.starts) integerRange(row.value, 0, 100, 'papacy.authority.starts.value');
      if (!plainObject(def.institutions)) fail('papacy.institutions', 'must be an object.');
      for (const id in def.institutions) {
        const row = def.institutions[id];
        const fault = FB.contentPeriodFault({ yearMin:row && row.from, yearMax:row && row.through });
        if (!plainObject(row) || row.from === undefined || fault) fail('papacy.institutions.' + id, fault || 'from is required.');
      }
    }
  }

  function validateJustice(mod) {
    const traditions = combinedTable(FBDATA.legalTraditions, mod.legalTraditions, 'legalTraditions');
    const sentences = combinedTable(FBDATA.justiceSentences, mod.justiceSentences, 'justiceSentences');
    const forms = combinedTable(FBDATA.governmentForms, mod.governmentForms, 'governmentForms');
    const profiles = combinedTable(FBDATA.administrationProfiles, mod.administrationProfiles, 'administrationProfiles');
    const aristocraticProfiles = combinedTable(FBDATA.aristocraticProfiles, mod.aristocraticProfiles, 'aristocraticProfiles');
    const civicProfiles = combinedTable(FBDATA.civicProfiles, mod.civicProfiles, 'civicProfiles');
    const constituencies = combinedTable(FBDATA.constituencyProfiles, mod.constituencyProfiles, 'constituencyProfiles');
    const civicErrors = FB.civicGovernment.profileFaults(civicProfiles,forms,constituencies);
    if (civicErrors.length) fail('civicProfiles',civicErrors[0]);
    const ecclesiasticalErrors = FB.ecclesiasticalGovernment.profileFaults(combinedTable(FBDATA.ecclesiasticalProfiles,mod.ecclesiasticalProfiles,'ecclesiasticalProfiles'));
    if (ecclesiasticalErrors.length) fail('ecclesiasticalProfiles',ecclesiasticalErrors[0]);
    const profileErrors = FB.validateAdministrationProfiles(profiles);
    if (profileErrors.length) fail('administrationProfiles', profileErrors[0]);
    const errors = FB.validateLegalTraditions(traditions, sentences, forms);
    for (const id in mod.religions || {}) if (own(mod.religions, id)) {
      const d = mod.religions[id], legal = d && d.properties && d.properties.legalTradition;
      if (legal !== undefined && !own(traditions, legal)) fail('religions.' + id + '.properties.legalTradition', 'names an unknown tradition.');
    }
    if (errors.length) fail('legalTraditions', errors[0]);
    if (mod.governmentForms || mod.administrationProfiles || mod.aristocraticProfiles || mod.civicProfiles || mod.constituencyProfiles) {
      const saved = FBDATA.governmentForms;
      const savedProfiles = FBDATA.administrationProfiles;
      const savedAristocraticProfiles = FBDATA.aristocraticProfiles;
      const savedCivic = FBDATA.civicProfiles, savedConstituencies = FBDATA.constituencyProfiles;
      let problems;
      try { FBDATA.governmentForms = forms; FBDATA.administrationProfiles = profiles;
        FBDATA.aristocraticProfiles = aristocraticProfiles;
        FBDATA.civicProfiles = civicProfiles; FBDATA.constituencyProfiles = constituencies; problems = FB.governments.validate(); }
      finally { FBDATA.governmentForms = saved; FBDATA.administrationProfiles = savedProfiles; FBDATA.aristocraticProfiles = savedAristocraticProfiles;
        FBDATA.civicProfiles = savedCivic; FBDATA.constituencyProfiles = savedConstituencies; }
      if (problems.length) fail('governmentForms', problems[0]);
    }
  }

  function validateAuthorityDefinitions(mod) {
    var fields = {
      authorityOffices:{ name:true, desc:true, powers:true, scopes:true, succession:true, recognitionSources:true, appointment:true, publicRole:true, homePowers:true, mandate:true },
      legitimacySources:{ name:true, succession:true, issuerKinds:true, characterRoles:true, mandate:true, countyRights:true, institutional:true },
      customaryBases:{}
    };
    Object.keys(fields).forEach(function (key) {
      Object.keys(mod[key] || {}).forEach(function (id) {
        var d = mod[key][id], path = key + '.' + id;
        onlyFields(d, fields[key], path);
        if (key !== 'customaryBases') requiredText(d.name, path + '.name');
        if (d.appointment !== undefined) onlyFields(d.appointment,
          { gold:true, prestige:true, skill:true, minimum:true, imperialOnly:true, annual:true }, path + '.appointment');
      });
    });
    var errors = FB.validateAuthorityData();
    if (errors.length) fail('authority', errors.join(' '));
  }

  function validateQuickStarts(mod) {
    if (!own(mod, 'quickStarts')) return;
    if (!Array.isArray(mod.quickStarts) || FBDATA.quickStarts.length > 64) fail('quickStarts', 'must contain at most 64 effective starts.');
    const seen = {}, scenarios = {}, presets = {};
    FBDATA.startScenarios.forEach(function (row) { scenarios[row.id] = row; });
    FBDATA.familyPresets.forEach(function (row) { presets[row.id] = row; });
    mod.quickStarts.forEach(function (row) {
      const path = 'quickStarts.' + (row && row.id);
      onlyFields(row, { id:true,bookmarkId:true,provinceId:true,settlementSite:true,culture:true,religion:true,
        sex:true,characterName:true,portraitProfile:true,scenarioId:true,familyPreset:true,firstDeedTip:true }, path);
      if (typeof row.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(row.id) || seen[row.id]) fail(path, 'needs a unique snake_case id.');
      seen[row.id] = true;
      requiredText(row.characterName, path + '.characterName');
      if (row.sex !== 'm' && row.sex !== 'f') fail(path + '.sex', 'must be m or f.');
      if (!own(scenarios, row.scenarioId) || !own(presets, row.familyPreset)) fail(path, 'needs an existing scenario and family preset.');
      if (row.firstDeedTip !== undefined) requiredText(row.firstDeedTip, path + '.firstDeedTip');
      if (row.portraitProfile !== undefined && !own(FBDATA.portraitProfiles, row.portraitProfile)) fail(path + '.portraitProfile', 'is unknown.');
      const bm = FB.bookmark(row.bookmarkId), scenario = FB.startIdentity(scenarios[row.scenarioId],bm);
      if (!bm || !FB.startProvinceAllowed(scenario, bm, row.provinceId) ||
          scenario.bookmarkIds && scenario.bookmarkIds.indexOf(row.bookmarkId) < 0 ||
          scenario.eras && scenario.eras.indexOf(FB.bookmarkEra(bm)) < 0 ||
          scenario.familyPresets && !own(scenario.familyPresets, row.familyPreset) ||
          scenario.sex && scenario.sex !== row.sex ||
          scenario.startCulture && scenario.startCulture !== row.culture ||
          scenario.startReligion && scenario.startReligion !== row.religion ||
          scenario.characterName && scenario.characterName !== row.characterName)
        fail(path, 'conflicts with its scenario requirements.');
      const pr = bm && (bm.provinces || []).filter(function (p) { return p.id === row.provinceId && !p.wasteland; })[0];
      if (!pr || !(pr.settlements || []).some(function (site) { return site.site === row.settlementSite; }) ||
          !FB.provinceCommunities(pr).some(function (community) { return community.culture === row.culture && community.religion === row.religion; }))
        fail(path, 'needs a settled site and represented community in its bookmark.');
    });
  }

  function validateBeforeApply(mod, stories, composition) {
    if (!plainObject(mod)) throw new Error('Mod data must be an object.');
    if (own(mod,'siteResourceProfiles') && !plainObject(mod.siteResourceProfiles))
      fail('siteResourceProfiles','must be an object keyed by id.');
    ['productionGoods','productionRecipes','productionExchangeProfiles','productionProducerProfiles','maritimeWorkProfiles','relayServiceProfiles'].forEach(function (key) {
      if (own(mod,key) && !plainObject(mod[key])) fail(key,'must be an object keyed by id.');
    });
    if (own(mod,'buildingProfiles') && !plainObject(mod.buildingProfiles)) fail('buildingProfiles','must be an object keyed by id.');
    if (own(mod,'fortProfiles') && !plainObject(mod.fortProfiles)) fail('fortProfiles','must be an object keyed by building profile id.');
    var fortProfileErrors = FB.fortProfiles.catalogFaults(FBDATA);
    if (fortProfileErrors.length) fail('fortProfiles',fortProfileErrors.join(' '));
    var profileErrors = FB.buildingProfiles.catalogFaults(FBDATA);
    if (profileErrors.length) fail('buildingProfiles',profileErrors.join(' '));
    if (own(mod,'buildingSeasonProfiles') && !plainObject(mod.buildingSeasonProfiles)) fail('buildingSeasonProfiles','must be an object keyed by id.');
    var seasonErrors = FB.buildingSeasons.catalogFaults(FBDATA);
    if (seasonErrors.length) fail('buildingSeasonProfiles',seasonErrors.join(' '));
    if (own(mod,'siegeSupportProfiles') && !plainObject(mod.siegeSupportProfiles)) fail('siegeSupportProfiles','must be an object keyed by id.');
    var siegeErrors = FB.siegeSupport.catalogFaults(FBDATA);
    if (siegeErrors.length) fail('siegeSupportProfiles',siegeErrors.join(' '));
    var productionErrors = FB.production.catalogFaults(FBDATA).concat(FB.productionEconomy.catalogFaults(FBDATA),FB.maritimeWork.catalogFaults(FBDATA),FB.relayServices.catalogFaults(FBDATA));
    if (productionErrors.length) fail('production',productionErrors.join(' '));
    var resourceErrors = FB.siteResources.profileFaults(FBDATA.siteResourceProfiles);
    if (resourceErrors.length) fail('siteResourceProfiles',resourceErrors.join(' '));
    for (const key in mod) {
      if (own(mod, key) && !own(PUBLIC_KEYS, key)) {
        fail(key, 'is not a supported top-level mod key.');
      }
    }
    if (own(mod, 'name') && (typeof mod.name !== 'string' || !mod.name)) {
      fail('name', 'must be a non-empty string.');
    }
    if (own(mod, 'mapLook')) {
      if (!plainObject(mod.mapLook)) fail('mapLook', 'must be an object of palette sections.');
      if (/"(__proto__|constructor|prototype)"/.test(JSON.stringify(mod.mapLook))) fail('mapLook', 'holds a reserved key.');
      const lookFaults = FB.mapLook.catalogFaults(FB.mapLook.merge(FBDATA.mapLook, mod.mapLook));
      if (lookFaults.length) fail('mapLook', lookFaults.join(' '));
    }
    if (own(mod, 'bookmarks')) {
      if (!Array.isArray(mod.bookmarks) && !plainObject(mod.bookmarks)) fail('bookmarks', 'must be an object or array.');
      Object.keys(mod.bookmarks).forEach(function (key) {
        const def = mod.bookmarks[key], path = 'bookmarks.' + key;
        if (!plainObject(def)) fail(path, 'must be an object.');
        if (own(def, 'hidden') && typeof def.hidden !== 'boolean') fail(path + '.hidden', 'must be true or false.');
      });
    }
    const ladderFaults = own(mod, 'governmentLadders') ? FB.governments.ladderFaults() : [];
    if (ladderFaults.length) fail('governmentLadders', ladderFaults.join(' '));
    if (own(mod, 'legalTraditions') || own(mod, 'justiceSentences') || own(mod, 'governmentForms') || own(mod, 'administrationProfiles') || own(mod, 'aristocraticProfiles') || own(mod, 'religions') || own(mod, 'civicProfiles') || own(mod, 'ecclesiasticalProfiles') || own(mod, 'constituencyProfiles')) validateJustice(mod);
    if (mod.authorityOffices || mod.legitimacySources || mod.customaryBases) validateAuthorityDefinitions(mod);
    if (mod.constituencyProfiles) {
      const profiles = combinedTable(FBDATA.constituencyProfiles, mod.constituencyProfiles, 'constituencyProfiles');
      const problems = FB.governments.support.validateProfiles(profiles);
      if (problems.length) fail('constituencyProfiles', problems[0]);
    }
    if (mod.mobileProfiles) {
      const profiles = combinedTable(FBDATA.mobileProfiles, mod.mobileProfiles, 'mobileProfiles');
      const forms=FBDATA.governmentForms;
      let problems;
      try {
        FBDATA.governmentForms=combinedTable(forms,mod.governmentForms,'governmentForms');
        problems=FB.mobile.validateProfiles(profiles,combinedTable(FBDATA.unitClasses,mod.unitClasses,'unitClasses'),
          combinedTable(FBDATA.federateContractTerms,mod.federateContractTerms,'federateContractTerms'),
          {seasonKinds:combinedTable(FBDATA.seasonKinds,mod.seasonKinds,'seasonKinds'),
            climateZones:combinedTable(FBDATA.climateZones,mod.climateZones,'climateZones')});
      } finally {FBDATA.governmentForms=forms;}
      if (problems.length) fail('mobileProfiles', problems[0]);
    }
    if (own(mod, 'intrigue') || own(mod, 'plots')) validateIntrigue(mod);
    if (own(mod, 'itemPools')) validateItemPools(mod);
    if (own(mod, 'careers')) validateCareers(mod);
    if (own(mod, 'rulerTraits')) validateRulerTraits(mod);
    if (own(mod, 'raidingTraditions')) validateRaidingTraditions(mod);
    if (own(mod, 'startScenarios') && !composition) validateStartScenarios(mod, stories);
    if (own(mod, 'familyPresets')) validateFamilyPresets(mod);
    if (own(mod, 'religiousPaths') || own(mod, 'religions')) {
      validateReligiousPaths(mod);
    }
    var institutionFaults = FB.religiousInstitutionCatalogFaults(FBDATA);
    if (institutionFaults.length) fail('religiousInstitutionProfiles', institutionFaults.join(' '));
    var activityFaults = FB.religiousActivityCatalogFaults(FBDATA);
    if (activityFaults.length) fail('religiousActivities', activityFaults.join(' '));
    if (own(mod,'episcopalClaims') && !plainObject(mod.episcopalClaims)) fail('episcopalClaims','must be an object keyed by id.');
    var claimFaults = FB.episcopalClaims.catalogFaults(FBDATA);
    if (claimFaults.length) fail('episcopalClaims',claimFaults.join(' '));
    var causeFaults = FB.holyWarCauseCatalogFaults(FBDATA);
    if (causeFaults.length) fail('holyWarCauses',causeFaults.join(' '));
    if (own(mod,'religiousCases') && !plainObject(mod.religiousCases)) fail('religiousCases','must be an object keyed by id.');
    var religiousFaults = FB.religiousCases.catalogFaults(FBDATA);
    if (religiousFaults.length) fail('religiousCases',religiousFaults.join(' '));
    if (own(mod, 'councilSeats') || own(mod, 'councilRules') || own(mod, 'councilSeatRoles') || own(mod, 'elections') || own(mod, 'privileges') || own(mod, 'collectiveDemands')) {
      validateCouncilDefinitions(mod);
      validateInstitutionDefinitions();
    }
    if (own(mod, 'buildings')) validateBuildings(mod);
    if (own(mod,'buildingOperationProfiles') && !plainObject(mod.buildingOperationProfiles)) fail('buildingOperationProfiles','must be an object keyed by id.');
    var operationFaults = FB.buildingOperations.catalogFaults(FBDATA);
    if (operationFaults.length) fail('buildingOperationProfiles',operationFaults.join(' '));
    var buildingInstitutionFaults = FB.buildingInstitutionCatalogFaults(FBDATA);
    if (own(mod, 'buildingInstitutionProfiles') && !plainObject(mod.buildingInstitutionProfiles)) fail('buildingInstitutionProfiles', 'must be an object keyed by id.');
    if (buildingInstitutionFaults.length) fail('buildingInstitutionProfiles', buildingInstitutionFaults[0]);
    if (own(mod, 'architectureStyles')) {
      if (!plainObject(mod.architectureStyles)) fail('architectureStyles', 'must be an object keyed by id.');
      for (const id in mod.architectureStyles) if (own(mod.architectureStyles, id)) {
        if (!/^[a-z][a-z0-9_]*$/.test(id)) fail('architectureStyles.' + id, 'needs a snake_case id.');
        const faults = FB.architectureStyleFaults(mod.architectureStyles[id]);
        if (faults.length) fail('architectureStyles.' + id, faults[0]);
      }
    }
    if (own(mod, 'geographies')) validateGeographies(mod);
    if (own(mod, 'seasonKinds') || own(mod, 'climateZones') || own(mod, 'events')) {
      validateClimate(mod);
    }
    if (own(mod, 'lexicons')) validateLexicons(mod);
    const routeFaults = FB.riseFreedom.routeFaults(FBDATA);
    if (routeFaults.length) fail('freedomRoutes', routeFaults.join(' '));
    const herdFaults = FB.riseHerds.catalogFaults(FBDATA);
    if (herdFaults.length) fail('herdKinds', herdFaults.join(' '));
    const pathFaults = FB.risePaths.catalogFaults(FBDATA, mod.risePaths);
    if (pathFaults.length) fail('risePaths', pathFaults.join(' '));
    if (own(mod, 'unitClasses')) validateUnitClasses(mod);
    if (own(mod, 'capabilities') || own(mod, 'tech')) validateCapabilities(mod);
    validateRemainingAuthoring(mod);
    validateCommunityPolicies(mod);
    validateLocalLife(mod);
    validateCommunityEvents(mod);
    validateSerfFreedomEventEffects(mod);
    validateEventParticipants(mod);
    validateEducationEvents(mod);
    validateContentPeriods(mod);
    validatePeriodAppearance(mod);
    validateFiguresAndGarments(mod);
    validateRevoltsAndDescent(mod);
    validateTypedTaxes(mod);
    validateInstitutionVocabulary(mod);
    validateSupplyTraditions(mod);
    validateMarketContent(mod);
    validateWeather(mod);
    for (const ev of FBDATA.events) {
      const faults = FB.validateEventStateConditions(ev,{data:FBDATA});
      if (faults.length) fail('events',faults.join(' '));
    }
    validateQuickStarts(mod);
    if (own(mod, 'tournaments')) onlyFields(mod.tournaments, { scales:true,programmes:true,tracks:true,tactics:true }, 'tournaments');
    if (own(mod, 'marketGoods') || own(mod, 'marketEndowmentTypes') || own(mod, 'marketEndowments')) {
      const marketFaults = FB.validateMarketData(FBDATA.marketGoods, FBDATA.marketEndowmentTypes, FBDATA.marketEndowments,
        { provinces:FBDATA.provinces, duchies:FBDATA.duchies });
      if (marketFaults.length) fail('market', marketFaults.join(' '));
    }
    /* Economy as data: one validator region per contract. Each is a pure
       check of the balance table this mod composes over the active one, so
       an override is checked together with the keys it leaves alone. */
    if (own(mod, 'balance') && plainObject(mod.balance)) {
      const economyBalance = Object.assign({}, FBDATA.balance, mod.balance);
      const economyGoods = Object.assign({}, FBDATA.marketGoods,
        plainObject(mod.marketGoods) ? mod.marketGoods : {});
      /* Council and Estates (js/council.js). */
      const institutionFaults = FB.institutionBalanceFaults(economyBalance);
      if (institutionFaults.length) fail('balance', institutionFaults.join(' '));
      /* Typed taxes and levies (js/treasury.js). */
      const revenueFaults = FB.revenueBalanceFaults(economyBalance, economyGoods);
      if (revenueFaults.length) fail('balance', revenueFaults.join(' '));
      /* Market profiles (js/market.js). */
      const profileFaults = FB.marketProfileBalanceFaults(economyBalance, economyGoods);
      if (profileFaults.length) fail('balance', profileFaults.join(' '));
      /* Supply traditions (js/logistics.js). */
      const supplyFaults = FB.supplyBalanceFaults(economyBalance);
      if (supplyFaults.length) fail('balance', supplyFaults.join(' '));
    }
    const rankFaults = FB.validateRankPrestige(FBDATA.rankPrestigeYearly);
    if (rankFaults.length) fail('rankPrestigeYearly', rankFaults.join(' '));
    const ambitionFaults = FB.validateHistoricalAmbitions(FBDATA.historicalAmbitions);
    if (ambitionFaults.length) fail('historicalAmbitions', ambitionFaults.join(' '));
    const conversionFaults = FB.rulerConversionTargetFaults(mod.rulerConversionTargets);
    if (conversionFaults.length) fail('rulerConversionTargets', conversionFaults.join(' '));
    const courtChangeFaults = FB.courtChanges.faults(mod.courtChanges);
    if (courtChangeFaults.length) fail('courtChanges', courtChangeFaults.join(' '));
    const powerFaults = FB.governmentPowers.faults(mod.governmentPowers);
    if (powerFaults.length) fail('governmentPowers', powerFaults.join(' '));
    const religionInstitutionFaults = FB.validateReligionInstitutionsData();
    if (religionInstitutionFaults.length) fail('rulerFaithTargets', religionInstitutionFaults.join(' '));
    const federateFaults = FB.validateFederateData(stories);
    if (federateFaults.length) fail('federateContractTerms', federateFaults.join(' '));
    FB.validateTenureData(FBDATA.tenureArchetypes, FBDATA.tenureDuties, FBDATA.tenureRights, FBDATA.events);
    FB.validateFreedomTerms(FBDATA.freedomTerms, FBDATA.freedomBargaining);
    const agencyFaults = FB.validateAgencyRules(FBDATA.agencyRules);
    if (agencyFaults.length) fail('agencyRules', agencyFaults.join(' '));
    const agendaFaults = FB.validateParliamentAgendas(FBDATA.parliamentAgendas);
    if (agendaFaults.length) fail('parliamentAgendas', agendaFaults.join(' '));
    const travelFaults = FB.validateTravelRules();
    if (travelFaults.length) fail('travelRules', travelFaults.join(' '));
    const papacyRuleFaults = FB.validatePapacyRules();
    if (papacyRuleFaults.length) fail('papacyRules', papacyRuleFaults.join(' '));
    const officeRankFaults = FB.validateReligiousOfficeRanks(FBDATA.religiousOfficeRanks);
    if (officeRankFaults.length) fail('religiousOfficeRanks', officeRankFaults.join(' '));
    const abbeyFaults = FB.validateAbbeyData(FBDATA.abbeys);
    if (abbeyFaults.length) fail('abbeys', abbeyFaults.join(' '));
    const serviceFaults = FB.validateHouseholdServiceRoles(FBDATA.householdServiceRoles);
    if (serviceFaults.length) fail('householdServiceRoles', serviceFaults.join(' '));
    const enterpriseFaults = FB.validateEnterpriseMechanics();
    if (enterpriseFaults.length) fail('enterpriseMechanics', enterpriseFaults.join(' '));
    const industryFaults = FB.industryLaws.definitionFaults(FBDATA.industryLaws, FBDATA);
    if (industryFaults.length) fail('industryLaws', industryFaults.join(' '));
    const tournamentFaults = FB.tournaments.validateData(FBDATA.tournaments, FBDATA.tournamentRules);
    if (tournamentFaults.length) fail('tournamentRules', tournamentFaults.join(' '));
    const lifecycleFaults = FB.validateEventLifecycle(FBDATA.eventSubscriptions, FBDATA.events);
    if (lifecycleFaults.length) fail('events', lifecycleFaults.join(' '));
    const traitFaults = FB.validateTraitMechanics(FBDATA.traitMechanics);
    if (traitFaults.length) fail('traitMechanics', traitFaults.join(' '));
    if (own(mod,'aiDecisionPolicies') && !plainObject(mod.aiDecisionPolicies))
      fail('aiDecisionPolicies','must be an object keyed by id.');
    const decisionFaults = FB.aiDecisions.catalogFaults(FBDATA,mod.balance);
    if (decisionFaults.length) fail('aiDecisionPolicies',decisionFaults.join(' '));
    const chanceFaults = FB.validateEventChances(FBDATA.eventChances, FBDATA.events);
    if (chanceFaults.length) fail('eventChances', chanceFaults.join(' '));
    for (const tableId of ['events','traits','policies','privileges','elections',
        'politicalBlocs','religiousPaths','feudalServiceCharters','councilSeats']) {
      const table = mod[tableId] || {};
      for (const id in table) if (own(table, id)) {
        const errors = FB.systems.validateContent(table[id], tableId + '.' + id);
        if (errors.length) fail(tableId + '.' + id, errors.join(' '));
      }
    }
    for (const id in mod.religions || {}) if (own(mod.religions, id)) {
      const def = mod.religions[id];
      const layer = own(def, 'systems') ? def.systems : def.properties && def.properties.systems;
      const errors = FB.systems.validateLayer(layer, 'religions.' + id);
      if (errors.length) fail('religions.' + id, errors.join(' '));
    }
    for (const id in mod.cultures || {}) if (own(mod.cultures, id) && plainObject(mod.cultures[id])) {
      const errors = FB.systems.validateLayer(mod.cultures[id].systems, 'cultures.' + id);
      if (errors.length) fail('cultures.' + id, errors.join(' '));
    }
    const followFaults = own(mod, 'systemFollows') ? FB.systems.followsFaults(mod.systemFollows) : [];
    if (followFaults.length) fail('systemFollows', followFaults.join(' '));
    for (const id in mod.bookmarks || {}) if (own(mod.bookmarks, id)) {
      const errors = FB.systems.validateLayer(mod.bookmarks[id].systems, 'bookmarks.' + id);
      if (errors.length) fail('bookmarks.' + id, errors.join(' '));
    }
    // Roles read the staged catalogue, including this mod's own careers and faiths.
    const roleFaults = FB.actionConditions.roleFaults(FBDATA.actionRoles, FBDATA);
    if (roleFaults.length) fail('actionRoles', roleFaults.join(' '));
    const actions = prepareActionCatalogs(mod);
    // Placement names the effective deeds sections, including this mod's own.
    const placementFaults = FB.stories.validatePlacements(FBDATA.storyPlacements,
      actions ? actions.sections : FBDATA.deedSections);
    if (placementFaults.length) fail('storyPlacements', placementFaults.join(' '));
    return { actions:actions };
  }

  /* Cap groups are configuration maps rather than atomic definitions. A mod
     can raise one unit/cost cap without silently dropping every sibling cap. */
  function mergeTechCaps(additions) {
    const nested = { costFloor:true, units:true, aiUnits:true };
    for (const k in additions) {
      if (!own(additions, k) || reservedKey(k)) continue;
      const value = additions[k];
      if (nested[k] && value && typeof value === 'object' &&
          !Array.isArray(value) && FBDATA.techCaps[k] &&
          typeof FBDATA.techCaps[k] === 'object' &&
          !Array.isArray(FBDATA.techCaps[k])) {
        mergeTable(FBDATA.techCaps[k], value);
      } else {
        FBDATA.techCaps[k] = value;
      }
    }
  }

  /* A pre-settlement-site legacy mod replaces a whole province record and may
     therefore omit its new optional presentation list. Preserve the previous
     slot labels privately so world compilation can keep old saves and their
     numeric property references legible, while still generating fresh sites. */
  function retainLegacySettlementPresentation(replacements) {
    if (!Array.isArray(replacements)) return;
    for (const replacement of replacements) {
      if (!replacement || own(replacement, 'settlements')) continue;
      let previous = null;
      for (const province of (FBDATA.provinces || [])) {
        if (province && province.id === replacement.id) {
          previous = province;
          break;
        }
      }
      const entries = previous &&
        (previous._legacySettlementPresentation || previous.settlements);
      if (!Array.isArray(entries)) continue;
      Object.defineProperty(replacement, '_legacySettlementPresentation', {
        configurable:true,
        value:entries.map(function (entry) {
          return { name:entry.name, kind:entry.kind };
        }),
        writable:true
      });
    }
  }

  /* Validate the same composed catalogues activation will read. Temporary
     tables are detached, including technologies normalized by their schema
     validator. Never run story init, install actions, or consume RNG here. */
  function prepareRequirements(mod, composition) {
    if (!plainObject(mod)) throw new Error('Mod data must be an object.');
    // Imported, stored and bundled JSON mods reject reserved keys before any
    // composition reads them. Trusted composers keep their own plain-data gate.
    if (!composition) {
      var reservedPath = reservedKeyPath(mod);
      if (reservedPath) fail(reservedPath, 'is a reserved key; mods cannot use __proto__, constructor or prototype as a field name.');
    }
    var worlds = Array.isArray(mod.bookmarks) ? mod.bookmarks : Object.keys(mod.bookmarks || {}).map(function (id) { return mod.bookmarks[id]; });
    worlds.forEach(function (world) {
      ['retainedCatalogueTransitions','retainCatalogueTransition','allowedSignatures','saveCompatibility','sharedDefinitions'].forEach(function (key) {
        if (own(world,key)) fail('bookmarks.' + key,'is trusted native metadata, not JSON mod data.');
      });
    });
    var live = FBDATA, staged = Object.assign({}, live), prepared;
    if (own(mod, 'industryLaws') && !plainObject(mod.industryLaws)) fail('industryLaws', 'must be an object keyed by id.');
    if (own(mod, 'holyWarCauses') && !plainObject(mod.holyWarCauses)) fail('holyWarCauses', 'must be an object keyed by id.');
    if (own(mod, 'risePaths') && !plainObject(mod.risePaths)) fail('risePaths', 'must be an object keyed by id.');
    if (own(mod, 'herdKinds') && !plainObject(mod.herdKinds)) fail('herdKinds', 'must be an object keyed by id.');
    if (own(mod, 'gatheringFactions') && !plainObject(mod.gatheringFactions)) fail('gatheringFactions', 'must be an object keyed by id.');
    if (own(mod, 'herdPerils') && !plainObject(mod.herdPerils)) fail('herdPerils', 'must be an object keyed by id.');
    if (own(mod, 'freedomRoutes') && !Array.isArray(mod.freedomRoutes)) fail('freedomRoutes', 'must be an array.');
    if (own(mod, 'governmentLadders') && !plainObject(mod.governmentLadders)) fail('governmentLadders', 'must be an object keyed by id.');
    if (own(mod, 'systemFollows') && !plainObject(mod.systemFollows)) fail('systemFollows', 'must be an object keyed by system id.');
    if (own(mod, 'rulerConversionTargets') && !plainObject(mod.rulerConversionTargets)) fail('rulerConversionTargets', 'must be an object keyed by id.');
    if (own(mod, 'courtChanges') && !plainObject(mod.courtChanges)) fail('courtChanges', 'must be an object keyed by id.');
    if (own(mod, 'governmentPowers') && !plainObject(mod.governmentPowers)) fail('governmentPowers', 'must be an object keyed by id.');
    ['positionRules','policyGovernance','marketRaidYields','authoringDefaults','actionPolicies','federateServiceStarts','federateMigrations','rankPrestigeYearly','federateContractTerms','tenureArchetypes','tenureDuties','tenureRights','freedomBargaining','eras','wardrobes','settlementLayouts','storyInstances','focusRoutines','deedRoutines','deedEvents','eventChances','eventSubscriptions','tournamentRules','councilSeatRoles','enterpriseMechanics','specializationMarketEffects','householdStandardDemand','abbeys','householdServiceRoles','religiousOfficeRanks','papacyRules','travelRules','travelDefaults','parliamentAgendas','agencyRules','traitMechanics','authorityOffices','legitimacySources','customaryBases','storyPlacements'].forEach(function (key) {
      if (own(mod, key) && !plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    var lists = ['historicalAmbitions','freedomTerms','startScenarios','familyPresets','quickStarts','events','travelSites','provinces','realms'];
    lists.push('actionRoles');
    lists.push('focusDefaults');
    lists.push('focusSuccessors');
    Object.keys(mod).forEach(function (key) {
      if (['name','bookmarks','lexicons','balance','techCaps','forts','tournaments','tournamentRules','intrigue','papacy','papacyRules','abbeys','currency',
          'bounds','land','seas','rivers','straits','scripted','defaultBookmark','mapLook'].indexOf(key) >= 0) return;
      if (lists.indexOf(key) >= 0) staged[key] = combinedList(live[key], mod[key], key);
      else if (own(PUBLIC_KEYS, key) && plainObject(mod[key])) staged[key] = combinedTable(live[key], mod[key], key);
    });
    if (own(mod, 'freedomRoutes')) staged.freedomRoutes = FB.riseFreedom.combineRoutes(live.freedomRoutes, mod.freedomRoutes);
    // The map look merges key by key inside each section, not by whole row.
    if (own(mod, 'mapLook') && plainObject(mod.mapLook)) staged.mapLook = FB.mapLook.merge(live.mapLook, mod.mapLook);
    // A former actionPolicies record of a routine-run deed or focus sets that routine.
    var legacyRoutines = FB.legacyActionPolicyRoutines ? FB.legacyActionPolicyRoutines(staged.actionPolicies, staged.deedRoutines, staged.focusRoutines) : null;
    if (legacyRoutines) {
      Object.keys(legacyRoutines.deedRoutines).forEach(function (id) {
        if (own(mod, 'deedRoutines') && own(mod.deedRoutines, id)) fail('actionPolicies.' + id, 'cannot be set together with deedRoutines.' + id + '; set the routine.');
      });
      Object.keys(legacyRoutines.focusRoutines).forEach(function (id) {
        if (own(mod, 'focusRoutines') && own(mod.focusRoutines, id)) fail('actionPolicies.' + id, 'cannot be set together with focusRoutines.' + id + '; set the routine.');
      });
      staged.actionPolicies = legacyRoutines.actionPolicies;
      staged.deedRoutines = combinedTable(staged.deedRoutines, legacyRoutines.deedRoutines, 'deedRoutines');
      staged.focusRoutines = combinedTable(staged.focusRoutines, legacyRoutines.focusRoutines, 'focusRoutines');
    }
    // A null government power row removes the row it names.
    Object.keys(mod.governmentPowers || {}).forEach(function (id) {
      if (mod.governmentPowers[id] !== null) return;
      if (!own(live.governmentPowers, id)) fail('governmentPowers.' + id, 'removes a row that does not exist.');
      delete staged.governmentPowers[id];
    });
    // Story placement merges type and story records individually, as activation does.
    if (own(mod, 'storyPlacements')) staged.storyPlacements = FB.stories.mergePlacements(live.storyPlacements, mod.storyPlacements);
    staged.bookmarks = combinedBookmarks(mod);
    // Bookmark table keys are authoritative; keep the caller's records intact.
    Object.keys(staged.bookmarks).forEach(function (id) {
      staged.bookmarks[id] = Object.assign({}, staged.bookmarks[id], { id:id });
    });
    if (mod.lexicons) staged.lexicons = composeLexicons(live.lexicons, mod.lexicons);
    if (mod.techCaps) {
      staged.techCaps = Object.assign({}, live.techCaps, mod.techCaps);
      ['costFloor','units','aiUnits'].forEach(function (key) {
        if (plainObject(mod.techCaps[key])) staged.techCaps[key] = Object.assign({}, live.techCaps[key], mod.techCaps[key]);
      });
    }
    if (mod.techImpactReviews) staged.techImpactReviews = Object.assign({}, live.techImpactReviews,
      { features:Object.assign({}, live.techImpactReviews.features, mod.techImpactReviews.features) });
    if (mod.forts) staged.forts = Object.assign({}, live.forts, mod.forts,
      { levels:Object.assign({}, live.forts.levels, mod.forts.levels) });
    if (mod.papacy) staged.papacy = mod.papacy;
    if (mod.papacyRules) {
      staged.papacyRules = Object.assign({}, live.papacyRules, mod.papacyRules);
      ['tactics','orders','policies'].forEach(function (key) {
        staged.papacyRules[key] = combinedTable(live.papacyRules[key], mod.papacyRules[key], 'papacyRules.' + key);
      });
    }
    if (mod.abbeys) staged.abbeys = Object.assign({}, live.abbeys, mod.abbeys,
      { actions:combinedTable(live.abbeys.actions, mod.abbeys.actions, 'abbeys.actions') });
    ['marketGoods','marketEndowmentTypes','marketEndowments'].forEach(function (key) {
      if (own(mod, key)) staged[key] = mod[key];
    });
    if (own(mod, 'rulerFaithTargets')) {
      if (!Array.isArray(mod.rulerFaithTargets)) fail('rulerFaithTargets','must be an array.');
      staged.rulerFaithTargets = mod.rulerFaithTargets.slice();
    }
    if (mod.rulerTraits) staged.rulerTraits = mod.rulerTraits.slice();
    if (mod.intrigue) {
      staged.intrigue = Object.assign({}, live.intrigue, mod.intrigue,
        { methodProfiles:combinedTable(live.intrigue.methodProfiles, mod.intrigue.methodProfiles, 'intrigue.methodProfiles') });
      COURT_LIFE_INTRIGUE_GROUPS.forEach(function (group) {
        if (own(mod.intrigue, group)) staged.intrigue[group] = courtLifeGroup(live.intrigue[group], mod.intrigue[group], 'intrigue.' + group);
      });
    }
    if (mod.tournaments) {
      staged.tournaments = JSON.parse(JSON.stringify(live.tournaments));
      ['scales','programmes','tracks','tactics'].forEach(function (group) {
        Object.keys(mod.tournaments[group] || {}).forEach(function (id) {
          if (!plainObject(mod.tournaments[group][id])) fail('tournaments.' + group + '.' + id, 'must be an object.');
          staged.tournaments[group][id] = Object.assign({}, staged.tournaments[group][id], mod.tournaments[group][id]);
        });
      });
    }
    if (mod.tournaments && mod.tournaments.programmes) {
      staged.tournamentRules = JSON.parse(JSON.stringify(live.tournamentRules));
      Object.keys(mod.tournaments.programmes).forEach(function (id) {
        var patch = mod.tournaments.programmes[id], rule = staged.tournamentRules.programmes[id];
        if (!rule) return;
        if (own(patch, 'headline')) rule.contests[0] = patch.headline;
        if (own(patch, 'requiresTech')) {
          if (patch.requiresTech) rule.capability = staged.tournamentRules.legacyProgrammeCapability;
          else delete rule.capability;
        }
      });
    }
    if (own(mod, 'tournamentRules')) {
      var priorRules = staged.tournamentRules;
      staged.tournamentRules = Object.assign({}, staged.tournamentRules, mod.tournamentRules);
      ['scales','programmes','tracks','tactics','hostingProfiles'].forEach(function (group) {
        staged.tournamentRules[group] = combinedTable(priorRules[group], mod.tournamentRules[group], 'tournamentRules.' + group);
      });
      FB.tournaments.constantGroups().forEach(function (group) {
        if (own(mod.tournamentRules, group)) staged.tournamentRules[group] = courtLifeGroup(priorRules[group], mod.tournamentRules[group], 'tournamentRules.' + group);
      });
    }
    if (own(mod, 'currency')) staged.currency = mod.currency;
    if (mod.doctrineCatalogs) {
      staged.doctrineCatalogs = Object.assign({}, live.doctrineCatalogs);
      Object.keys(mod.doctrineCatalogs).forEach(function (kind) {
        staged.doctrineCatalogs[kind] = combinedTable(live.doctrineCatalogs[kind], mod.doctrineCatalogs[kind], 'doctrineCatalogs.' + kind);
      });
    }
    if (['bounds','land','seas','rivers','provinces'].some(function (key) { return own(mod, key); })) {
      staged.geographies = Object.assign({}, staged.geographies);
      var base = staged.geographies[live.defaultGeography] = Object.assign({}, staged.geographies[live.defaultGeography]);
      ['bounds','land','seas','rivers'].forEach(function (key) { if (own(mod, key)) base[key] = mod[key]; });
      if (mod.provinces) base.provinces = combinedList(base.provinces, mod.provinces, 'provinces');
    }
    staged.tech = JSON.parse(JSON.stringify(staged.tech));
    if (mod.unitClasses) Object.keys(mod.unitClasses).forEach(function (id) {
      staged.unitClasses[id] = unitClassWithRole(live.unitClasses[id], mod.unitClasses[id]);
    });
    if (mod.cultures) Object.keys(mod.cultures).forEach(function (id) {
      var next = staged.cultures[id], prior = live.cultures[id];
      if (plainObject(next) && prior && prior.tradition && !own(next, 'tradition'))
        staged.cultures[id] = Object.assign({}, next, { tradition:prior.tradition });
    });
    if (own(mod, 'defaultBookmark')) staged.defaultBookmark = mod.defaultBookmark;
    function reset() {
      FB.invalidateCultureData(); FB.invalidateReligionData(); FB.lexicon.reset();
    }
    try {
      window.FBDATA = staged; reset();
      var stories = FB.stories.compile(staged.storyInstances || {});
      if (composition && composition.graph) {
        FB.bookmarkRevisions(composition.worldId, staged.bookmarks[composition.worldId]).forEach(function (world) {
          var graphErrors = FB.bookmarkWorldRequirementFaults(world, stories);
          if (graphErrors.length) fail('requirements', graphErrors.join(' '));
        });
        return {data:staged, stories:stories};
      }
      prepared = validateBeforeApply(mod, stories, composition);
      Object.keys(mod.religions || {}).forEach(function (id) {
        var head = FB.religionOf(id, null).head;
        if (!head || head.succession !== 'political_incumbent') return;
        var found = Object.keys(staged.bookmarks).some(function (bookmarkId) {
          return FB.bookmarkRevisions(bookmarkId, staged.bookmarks[bookmarkId]).some(function (world) {
            return (world.realms || []).some(function (r) { return r.id === head.realm; });
          });
        });
        if (!found) fail('religions.' + id, 'political_incumbent references an unknown source realm.');
      });
      prepared.stories = stories;
      var problems = FB.balanceLayers.problems(mod.balance);
      if (problems.length) fail('balance', problems.map(FB.balanceLayers.describe).join(' '));
      // Project legacy patches into the original default world, as boot does.
      // Whole-bookmark additions retain their atomic replacement semantics.
      if (['provinces','realms','duchies','kingdoms','empires','straits','scripted','crossingClasses'].some(function (key) { return own(mod, key); })) {
        var legacy = staged.bookmarks[legacyWorldBookmarkId];
        var replacesDefault = Array.isArray(mod.bookmarks) ? mod.bookmarks.some(function (bm) {
          return bm && bm.id === legacyWorldBookmarkId;
        }) : own(mod.bookmarks, legacyWorldBookmarkId);
        if (legacy && !replacesDefault) {
          legacy = staged.bookmarks[legacyWorldBookmarkId] = Object.assign({}, legacy);
          ['provinces','realms'].forEach(function (key) {
            if (mod[key]) legacy[key] = combinedList(legacy[key], mod[key], key);
          });
          ['duchies','kingdoms','empires','crossingClasses'].forEach(function (key) {
            if (mod[key]) legacy[key] = combinedTable(legacy[key], mod[key], key);
          });
          if (mod.straits) legacy.straits = legacy.straits.concat(mod.straits);
          if (mod.scripted) {
            legacy.scripted = legacy.scripted.filter(function (old) {
              return !mod.scripted.some(function (next) { return next.year === old.year && next.realm === old.realm; });
            }).concat(mod.scripted);
          }
        }
      }
      // The complete gate below includes world checks for every revision.
      // Mandatory-only reviews still run the world gate before adding starts.
      var ids = composition ? (composition.complete ? [] : [composition.worldId]) : Object.keys(staged.bookmarks);
      var bookmarkErrors = composition ? null : FB.validateBookmarks(ids.map(function (id) { return staged.bookmarks[id]; }), stories, false, true);
      for (var i = 0; i < ids.length; i++) {
        var errors = composition ? [].concat.apply([], FB.validateBookmarkWorlds(FB.bookmarkRevisions(ids[i], staged.bookmarks[ids[i]]), stories))
          : bookmarkErrors[i];
        if (errors.length) fail('requirements', errors.join(' '));
      }
      var compositionStarts = composition && mod.startScenarios || [];
      var compositionWorlds = compositionStarts.length ? FB.bookmarkRevisions(composition.worldId, staged.bookmarks[composition.worldId]) : [];
      var startReports = compositionWorlds.map(function (world) {
        try { return FB.startRequirementReports(compositionStarts, world, null, stories); }
        catch (error) { error.compositionRevision = world.revision || null; throw error; }
      });
      compositionStarts.forEach(function (start, startIndex) {
        var hosted = false;
        compositionWorlds.forEach(function (world, worldIndex) {
          try {
            var report = startReports[worldIndex][startIndex];
            if (report.selectorFaults.length) fail('startScenarios.' + start.id, report.selectorFaults.join(' '));
            if (report.faults.length) fail('startScenarios.' + start.id, report.faults.join(' '));
            if (!report.matches || !report.applicable) return;
            var shape = M.startDefinitionFaults(start, world, stories);
            if (shape.length) fail('startScenarios.' + start.id, shape.join(' '));
            hosted = true;
          } catch (error) { error.compositionRevision = world.revision || null; throw error; }
        });
        if (!hosted) fail('startScenarios.' + start.id, 'is not hosted by the composition world.');
      });
      if (composition && composition.complete) {
        // Exhaustive authoring for this ownership unit, including dangling
        // explicit world bindings, without importing unrelated start faults.
        var allStarts = staged.startScenarios, referenced = Object.create(null);
        FB.bookmarkRevisions(composition.worldId, staged.bookmarks[composition.worldId]).forEach(function (world) {
          (Array.isArray(world.starts) ? world.starts : []).forEach(function (id) { referenced[id] = true; });
          Object.keys(world.startLocations || {}).forEach(function (id) { referenced[id] = true; });
          Object.keys(world.startTrackOverrides && world.startTrackOverrides.entries || {}).forEach(function (id) { referenced[id] = true; });
          var geography = staged.geographies[world.geography || staged.defaultGeography];
          Object.keys(geography && geography.knowledge && geography.knowledge.starts || {}).forEach(function (id) { referenced[id] = true; });
        });
        (mod.startScenarios || []).forEach(function (start) { referenced[start.id] = true; });
        try {
          staged.startScenarios = allStarts.filter(function (start) { return start && own(referenced, start.id); });
          var completeErrors = FB.validateBookmark(staged.bookmarks[composition.worldId], false, stories);
          if (completeErrors.length) fail('requirements', completeErrors.join(' '));
        } finally { staged.startScenarios = allStarts; }
      }
      if (!own(staged.bookmarks, staged.defaultBookmark)) fail('defaultBookmark', 'must name a registered bookmark.');
      // Match activation's title-reference gate before storing or reloading.
      FB.titleIds.normalizeMod(mod);
      if (prepared.actions) {
        staged.focuses = prepared.actions.focuses; staged.deeds = prepared.actions.deeds;
        staged.deedSections = prepared.actions.sections;
      }
      if (mod.balance) staged.balance = Object.assign({}, staged.balance, mod.balance);
    } finally {
      window.FBDATA = live; reset();
    }
    prepared.data = staged;
    return prepared;
  }

  /* Replacing a stored mod must not validate against its removed records.
     Recompose the proposed ordered stack without publishing any products. */
  function validateStoredStack(all) {
    var live = FBDATA, started = timeStart(), validated = 0;
    try {
      window.FBDATA = baseCatalogues || live;
      var enabled = readEnabled(), bundled = M.bundled();
      enabled.forEach(function (id) {
        if (!bundled.some(function (mod) { return mod.id === id; })) throw new Error('Missing enabled mod: ' + id);
      });
      bundled.forEach(function (mod) {
        if (enabled.indexOf(mod.id) >= 0) { window.FBDATA = prepareRequirements(mod.data).data; validated++; }
      });
      all.forEach(function (source) { window.FBDATA = prepareRequirements(JSON.parse(source)).data; validated++; });
      return [];
    } catch (error) { return [error.message]; }
    finally {
      window.FBDATA = live;
      FB.invalidateCultureData(); FB.invalidateReligionData(); FB.lexicon.reset();
      timeEnd('stored_stack', started, { validated:validated });
    }
  }

  // Reuse record/schema rules for one current-world beginning. Whole imports
  // keep their original all-record/all-revision validation and atomic commit.
  M.startDefinitionFaults = function (scenario, bookmark, stories) {
    try {
      const selected = FB.startTrackSet(scenario, bookmark);
      if (selected !== scenario) {
        scenario = Object.assign({}, scenario, {tracks:selected.tracks});
        if (selected.trackLocations === undefined) delete scenario.trackLocations;
        else scenario.trackLocations = selected.trackLocations;
      }
      validateStartScenarios({}, stories || FB.stories, {scenario:scenario, bookmark:bookmark});
      return [];
    } catch (error) { return [error.message]; }
  };

  /* Trusted composers share detached import preparation without changing
     storage, fingerprints, registries or ordinary all-or-nothing imports.
     The 'graph' scope reviews only the world's identities and attached
     stories; the caller must follow it with the complete proof. */
  M.prepareComposition = function (mod, worldId, base, complete) {
    var live = FBDATA, graph = complete === 'graph';
    try {
      if (base) window.FBDATA = base;
      return prepareRequirements(mod, {worldId:worldId,complete:!!complete && !graph,graph:graph});
    } finally {
      window.FBDATA = live;
      FB.invalidateCultureData(); FB.invalidateReligionData(); FB.lexicon.reset();
    }
  };

  M.validate = function (mod) {
    try { prepareRequirements(mod); return []; }
    catch (error) { return [error.message]; }
  };

  M.apply = function (mod) {
    const started = timeStart();
    var prepared;
    try { prepared = prepareRequirements(mod); }
    finally { timeEnd('apply_validation', started, {accepted:!!prepared}); }
    mod = FB.titleIds.normalizeMod(mod);
    if (own(mod, 'marketGoods') || own(mod, 'marketEndowmentTypes') ||
        own(mod, 'marketEndowments')) {
      const marketGoods = own(mod, 'marketGoods')
        ? mod.marketGoods : FBDATA.marketGoods;
      const marketTypes = own(mod, 'marketEndowmentTypes')
        ? mod.marketEndowmentTypes : FBDATA.marketEndowmentTypes;
      const marketRegions = own(mod, 'marketEndowments')
        ? mod.marketEndowments : FBDATA.marketEndowments;
      const marketGeography = {
        provinces:(FBDATA.provinces || []).slice(),
        duchies:{}
      };
      for (const duchyId in (FBDATA.duchies || {})) {
        marketGeography.duchies[duchyId] = FBDATA.duchies[duchyId];
      }
      if (Array.isArray(mod.provinces)) {
        for (let i = 0; i < mod.provinces.length; i++) {
          marketGeography.provinces.push(mod.provinces[i]);
        }
      }
      for (const duchyId in (mod.duchies || {})) {
        marketGeography.duchies[duchyId] = mod.duchies[duchyId];
      }
      const marketFaults = FB.validateMarketData
        ? FB.validateMarketData(marketGoods, marketTypes, marketRegions,
          marketGeography)
        : ['market engine is unavailable.'];
      if (marketFaults.length) throw new Error(marketFaults.join(' '));
      if (own(mod, 'marketGoods')) FBDATA.marketGoods = marketGoods;
      if (own(mod, 'marketEndowmentTypes')) {
        FBDATA.marketEndowmentTypes = marketTypes;
      }
      if (own(mod, 'marketEndowments')) FBDATA.marketEndowments = marketRegions;
    }
    const legacyWorldKeys = [
      'provinces','realms','empires','kingdoms','duchies','straits',
      'crossingClasses','scripted','bounds','land','seas'
    ];
    let changesLegacyWorld = false;
    for (let wi = 0; wi < legacyWorldKeys.length; wi++) {
      if (own(mod, legacyWorldKeys[wi])) { changesLegacyWorld = true; break; }
    }
    // replacing the default base redraws every bookmark on it, like bounds
    if (plainObject(mod.geographies) && own(mod.geographies, FBDATA.defaultGeography)) {
      changesLegacyWorld = true;
    }
    let supplies1066 = false;
    if (mod.bookmarks) {
      if (Array.isArray(mod.bookmarks)) {
        for (const definition of mod.bookmarks) {
          if (!definition || !definition.id || reservedKey(definition.id)) continue;
          FBDATA.bookmarks[definition.id] = definition;
          if (definition.id === '1066') supplies1066 = true;
        }
      } else {
        for (const bookmarkId in mod.bookmarks) {
          if (!own(mod.bookmarks, bookmarkId) || reservedKey(bookmarkId)) continue;
          const definition = mod.bookmarks[bookmarkId];
          if (!definition || typeof definition !== 'object') continue;
          // The table key is authoritative, just like ids in merge-by-id arrays.
          definition.id = bookmarkId;
          FBDATA.bookmarks[bookmarkId] = definition;
          if (bookmarkId === '1066') supplies1066 = true;
        }
      }
    }
    if (changesLegacyWorld && !supplies1066) legacyBookmarkLimited = true;
    if (mod.eventPacks) {
      mergeTable(FBDATA.eventPacks, mod.eventPacks);
      FB.invalidateEventIndex();
    }
    if (mod.events) {
      mergeById(FBDATA.events, mod.events, 'id');
      if (FB.invalidateEventIndex) FB.invalidateEventIndex();
    }
    if (mod.countyCommunityPolicies) {
      mergeTable(FBDATA.countyCommunityPolicies,
        mod.countyCommunityPolicies);
    }
    if (mod.provinces) {
      retainLegacySettlementPresentation(mod.provinces);
      mergeById(FBDATA.provinces, mod.provinces, 'id');
    }
    if (mod.realms) mergeById(FBDATA.realms, mod.realms, 'id');
    if (mod.empires) mergeTable(FBDATA.empires, mod.empires);
    if (mod.kingdoms) mergeTable(FBDATA.kingdoms, mod.kingdoms);
    if (mod.duchies) mergeTable(FBDATA.duchies, mod.duchies);
    if (mod.straits) {
      for (const strait of mod.straits) FBDATA.straits.push(strait);
    }
    if (mod.crossingClasses) {
      for (const crossingKey in mod.crossingClasses) {
        if (own(mod.crossingClasses, crossingKey) && !reservedKey(crossingKey)) {
          FBDATA.crossingClasses[crossingKey] = mod.crossingClasses[crossingKey];
        }
      }
    }
    // scripted entries are replaced only on a (year, realm) match — several
    // realms may act in the same year without clobbering one another
    if (mod.scripted) {
      for (const item of mod.scripted) {
        let replaced = false;
        for (let i = 0; i < FBDATA.scripted.length; i++) {
          if (FBDATA.scripted[i].year === item.year && FBDATA.scripted[i].realm === item.realm) {
            FBDATA.scripted[i] = item; replaced = true; break;
          }
        }
        if (!replaced) FBDATA.scripted.push(item);
      }
    }
    if (mod.cultureTraditions) {
      mergeTable(FBDATA.cultureTraditions, mod.cultureTraditions);
    }
    if (mod.cultures) {
      for (const k in mod.cultures) {
        if (!own(mod.cultures, k) || reservedKey(k)) continue;
        const nextCulture = mod.cultures[k];
        const previousCulture = FBDATA.cultures[k];
        if (previousCulture && previousCulture.tradition && nextCulture &&
            typeof nextCulture === 'object' && !Array.isArray(nextCulture) &&
            !own(nextCulture, 'tradition')) {
          const compatibleCulture = {};
          for (const field in nextCulture) {
            if (own(nextCulture, field) && !reservedKey(field)) compatibleCulture[field] = nextCulture[field];
          }
          compatibleCulture.tradition = previousCulture.tradition;
          FBDATA.cultures[k] = compatibleCulture;
        } else {
          FBDATA.cultures[k] = nextCulture;
        }
      }
    }
    if (mod.cultureDoctrineDefaults) {
      mergeTable(FBDATA.cultureDoctrineDefaults, mod.cultureDoctrineDefaults);
    }
    if (mod.doctrineCatalogs) {
      for (const kind in mod.doctrineCatalogs) {
        if (!own(mod.doctrineCatalogs, kind) || reservedKey(kind)) continue;
        if (!FBDATA.doctrineCatalogs[kind]) FBDATA.doctrineCatalogs[kind] = {};
        mergeTable(FBDATA.doctrineCatalogs[kind], mod.doctrineCatalogs[kind]);
      }
    }
    if (mod.settlementNames) mergeTable(FBDATA.settlementNames, mod.settlementNames);
    /* Physical settlement sites merge by site id into the shared table.
       Per-county `settlements` presentations ride inside complete bookmark or
       legacy province replacements, never as a standalone patch. */
    if (mod.settlementSites) mergeTable(FBDATA.settlementSites, mod.settlementSites);
    if (mod.religiousPaths) mergeTable(FBDATA.religiousPaths,
      mod.religiousPaths);
    if (mod.religiousAffiliations) mergeTable(FBDATA.religiousAffiliations, mod.religiousAffiliations);
    if (mod.religiousInstitutionProfiles) mergeTable(FBDATA.religiousInstitutionProfiles, mod.religiousInstitutionProfiles);
    if (mod.religiousActivities) mergeTable(FBDATA.religiousActivities, mod.religiousActivities);
    if (mod.religiousPatronage) mergeTable(FBDATA.religiousPatronage, mod.religiousPatronage);
    if (mod.episcopalClaims) mergeTable(FBDATA.episcopalClaims, mod.episcopalClaims);
    if (mod.holyWarCauses) mergeTable(FBDATA.holyWarCauses, mod.holyWarCauses);
    if (mod.risePaths) mergeTable(FBDATA.risePaths, mod.risePaths);
    if (mod.herdKinds) mergeTable(FBDATA.herdKinds, mod.herdKinds);
    if (mod.herdPerils) mergeTable(FBDATA.herdPerils, mod.herdPerils);
    if (mod.freedomRoutes) mergeById(FBDATA.freedomRoutes, mod.freedomRoutes, 'route');
    if (mod.governmentLadders) { mergeTable(FBDATA.governmentLadders, mod.governmentLadders); FB.governments.invalidate(); }
    if (mod.systemFollows) mergeTable(FBDATA.systemFollows, mod.systemFollows);
    if (mod.rulerConversionTargets) mergeTable(FBDATA.rulerConversionTargets, mod.rulerConversionTargets);
    if (mod.courtChanges) mergeTable(FBDATA.courtChanges, mod.courtChanges);
    if (mod.governmentPowers) {
      mergeTable(FBDATA.governmentPowers, mod.governmentPowers);
      for (const rowId in mod.governmentPowers) {
        if (FBDATA.governmentPowers[rowId] === null) delete FBDATA.governmentPowers[rowId];
      }
      FB.governmentPowers.invalidate();
    }
    if (mod.religiousCases) mergeTable(FBDATA.religiousCases, mod.religiousCases);
    if (mod.fortProfiles) mergeTable(FBDATA.fortProfiles, mod.fortProfiles);
    if (mod.buildingProfiles) mergeTable(FBDATA.buildingProfiles, mod.buildingProfiles);
    if (mod.buildingInstitutionProfiles) mergeTable(FBDATA.buildingInstitutionProfiles, mod.buildingInstitutionProfiles);
    if (mod.legalTraditions) mergeTable(FBDATA.legalTraditions, mod.legalTraditions);
    if (mod.justiceSentences) mergeTable(FBDATA.justiceSentences, mod.justiceSentences);
    if (mod.governmentForms) { mergeTable(FBDATA.governmentForms, mod.governmentForms); FB.governments.invalidate(); }
    if (mod.constituencyProfiles) mergeTable(FBDATA.constituencyProfiles, mod.constituencyProfiles);
    if (mod.mobileProfiles) mergeTable(FBDATA.mobileProfiles, mod.mobileProfiles);
    if (mod.civicProfiles) { mergeTable(FBDATA.civicProfiles,mod.civicProfiles); FB.governments.invalidate(); }
    if (mod.ecclesiasticalProfiles) { mergeTable(FBDATA.ecclesiasticalProfiles,mod.ecclesiasticalProfiles); FB.governments.invalidate(); }
    if (mod.administrationProfiles) { mergeTable(FBDATA.administrationProfiles, mod.administrationProfiles); FB.governments.invalidate(); }
    if (mod.aristocraticProfiles) { mergeTable(FBDATA.aristocraticProfiles, mod.aristocraticProfiles); FB.governments.invalidate(); }
    if (mod.religions) mergeTable(FBDATA.religions, mod.religions);
    if (mod.traits) mergeTable(FBDATA.traits, mod.traits);
    if (mod.ailments) mergeTable(FBDATA.ailments, mod.ailments);
    if (mod.modifiers) mergeTable(FBDATA.modifiers, mod.modifiers);
    applyLocalLife(mod);
    if (mod.buildings) mergeTable(FBDATA.buildings, mod.buildings);
    if (mod.forts) {
      const modFortLevels = mod.forts.levels;
      for (const fortKey in mod.forts) {
        if (fortKey !== 'levels' && own(mod.forts, fortKey) && !reservedKey(fortKey)) {
          FBDATA.forts[fortKey] = mod.forts[fortKey];
        }
      }
      if (modFortLevels) {
        mergeTable(FBDATA.forts.levels, modFortLevels);
        FBDATA.fortLevels = FBDATA.forts.levels;
      }
      if (FB.invalidateFortIndex) FB.invalidateFortIndex();
    }
    if ((mod.tech || mod.techCaps || mod.capabilities) && FB.invalidateTechBonuses) {
      FB.invalidateTechBonuses();
    }
    if (mod.tech) mergeTable(FBDATA.tech, mod.tech);
    if (mod.techDomains) mergeTable(FBDATA.techDomains, mod.techDomains);
    if (mod.techTraditions) mergeTable(FBDATA.techTraditions, mod.techTraditions);
    if (mod.techCaps) mergeTechCaps(mod.techCaps);
    if (mod.capabilities) mergeTable(FBDATA.capabilities, mod.capabilities);
    if (mod.unitClasses) {
      for (const k in mod.unitClasses) {
        if (!own(mod.unitClasses, k) || reservedKey(k)) continue;
        FBDATA.unitClasses[k] = unitClassWithRole(
          own(FBDATA.unitClasses, k) ? FBDATA.unitClasses[k] : null, mod.unitClasses[k]);
      }
    }
    if (mod.techImpactReviews && mod.techImpactReviews.features) {
      mergeTable(FBDATA.techImpactReviews.features,
        mod.techImpactReviews.features);
    }
    if (mod.holdings) mergeTable(FBDATA.holdings, mod.holdings);
    if (mod.careers) mergeTable(FBDATA.careers, mod.careers);
    if (mod.positions) mergeTable(FBDATA.positions, mod.positions);
    if (mod.localCouncilMotions) {
      mergeTable(FBDATA.localCouncilMotions, mod.localCouncilMotions);
    }
    if (mod.feudalServiceCharters) {
      mergeTable(FBDATA.feudalServiceCharters, mod.feudalServiceCharters);
    }
    if (mod.schooling) mergeTable(FBDATA.schooling, mod.schooling);
    ['enterpriseMechanics','specializationMarketEffects','householdStandardDemand'].forEach(function (key) {
      if (mod[key]) mergeTable(FBDATA[key], mod[key]);
    });
    if (mod.enterprises) mergeTable(FBDATA.enterprises, mod.enterprises);
    if (mod.industryLaws) mergeTable(FBDATA.industryLaws, mod.industryLaws);
    if (mod.auctionLotTypes) mergeTable(FBDATA.auctionLotTypes,
      mod.auctionLotTypes);
    if (mod.householdStandards) {
      mergeTable(FBDATA.householdStandards, mod.householdStandards);
    }
    if (mod.travelPurposes) {
      mergeTable(FBDATA.travelPurposes, mod.travelPurposes);
    }
    if (mod.travelSites) mergeById(FBDATA.travelSites, mod.travelSites, 'id');
    if (mod.tournaments) {
      ['scales','programmes','tracks','tactics'].forEach(function (group) {
        if (!mod.tournaments[group]) return;
        for (const id in mod.tournaments[group]) {
          if (!own(mod.tournaments[group], id) || reservedKey(id)) continue;
          FBDATA.tournaments[group][id] = Object.assign({}, FBDATA.tournaments[group][id], mod.tournaments[group][id]);
        }
      });
    }
    if (mod.finance) mergeTable(FBDATA.finance, mod.finance);
    if (mod.plots) mergeTable(FBDATA.plots, mod.plots);
    if (mod.items) mergeTable(FBDATA.items, mod.items);
    if (mod.itemPools) mergeTable(FBDATA.itemPools, mod.itemPools);
    if (mod.startScenarios) {
      mergeById(FBDATA.startScenarios, mod.startScenarios, 'id');
    }
    if (mod.familyPresets) {
      mergeById(FBDATA.familyPresets, mod.familyPresets, 'id');
    }
    if (mod.councilSeatRoles) mergeTable(FBDATA.councilSeatRoles, mod.councilSeatRoles);
    if (mod.councilSeats) mergeTable(FBDATA.councilSeats, mod.councilSeats);
    if (own(mod, 'councilRules')) FBDATA.councilRules = mod.councilRules;
    if (own(mod, 'rulerTraits')) {
      FBDATA.rulerTraits = mod.rulerTraits.slice();
      FB.RULER_TRAITS = FBDATA.rulerTraits;
    }
    if (mod.raidingTraditions) {
      for (const key of ['cultures','faiths','faithGroups']) {
        if (own(mod.raidingTraditions, key)) {
          FBDATA.raidingTraditions[key] = mod.raidingTraditions[key].slice();
        }
      }
      const raids = mod.raidingTraditions;
      if (own(raids, 'victims')) FBDATA.raidingTraditions.victims = raids.victims.slice();
      if (own(raids, 'profiles')) FBDATA.raidingTraditions.profiles = raids.profiles;
      if (own(raids, 'fallbackProfile')) {
        FBDATA.raidingTraditions.fallbackProfile = raids.fallbackProfile;
      }
    }
    if (mod.intrigue) {
      for (const key in mod.intrigue) {
        if (!own(mod.intrigue, key) || reservedKey(key)) continue;
        if (key === 'methodProfiles') {
          mergeTable(FBDATA.intrigue.methodProfiles,
            mod.intrigue.methodProfiles);
        } else if (COURT_LIFE_INTRIGUE_GROUPS.indexOf(key) >= 0) {
          FBDATA.intrigue[key] = courtLifeGroup(FBDATA.intrigue[key],
            mod.intrigue[key], 'intrigue.' + key);
        } else {
          FBDATA.intrigue[key] = mod.intrigue[key];
        }
      }
    }
    if (mod.titles) {
      for (const k in mod.titles) {
        if (!own(mod.titles, k) || reservedKey(k)) continue;
        FBDATA.titles[k] = mod.titles[k];
        /* Title tables predate the lexicon. Mirror the historical group keys
           into its rank ladders so an existing title-only mod keeps changing
           live rulers as well as old saved snapshots: christian is the base
           ladder, the other groups are faith-layer entries. */
        const female = k.slice(-2) === '_f';
        const rootId = female ? k.slice(0, -2) : k;
        if (FBDATA.faithDefaults.legacyGroups.indexOf(rootId) < 0) continue;
        const lex = FBDATA.lexicons;
        const owner = rootId === FBDATA.faithDefaults.titleGroup ? lex.base
          : (lex.faiths[rootId] = lex.faiths[rootId] || {});
        const rank = owner.rank = Object.assign({}, owner.rank);
        rank[female ? 'f' : 'm'] = mod.titles[k];
        if (!rank.m) rank.m = FBDATA.titles[rootId];
        if (!rank.f) rank.f = FBDATA.titles[rootId + '_f'] || FBDATA.titles[rootId];
      }
    }
    if (mod.lexicons) FBDATA.lexicons = composeLexicons(FBDATA.lexicons, mod.lexicons);
    if ((mod.lexicons || mod.titles) && FB.lexicon) FB.lexicon.reset();
    if (mod.politicalBlocs) {
      mergeTable(FBDATA.politicalBlocs, mod.politicalBlocs);
    }
    if (mod.policies) {
      mergeTable(FBDATA.policies, mod.policies);
    }
    if (mod.elections) {
      mergeTable(FBDATA.elections, mod.elections);
    }
    if (mod.privileges) {
      mergeTable(FBDATA.privileges, mod.privileges);
    }
    if (mod.collectiveDemands) {
      mergeTable(FBDATA.collectiveDemands, mod.collectiveDemands);
    }
    if (own(mod, 'papacy')) FBDATA.papacy = mod.papacy;
    if (own(mod, 'currency')) {
      FBDATA.currency = mod.currency;
      currencySupplied = true;
    }
    /* Mod balance is the last layer over the global, era and bookmark
       values (js/balance.js); project policies merge by policy id. */
    if (mod.balance) for (const k in mod.balance) {
      if (!own(mod.balance, k) || reservedKey(k)) continue;
      FB.balanceLayers.applyMod(k, mod.balance[k],
        k === 'countyCommunityProjectPolicies' && plainObject(mod.balance[k]));
    }
    applyRevoltsAndDescent(mod);
    applyTypedTaxes(mod);
    applyInstitutionVocabulary(mod);
    applySupplyTraditions(mod);
    applyMarketContent(mod);
    if (mod.seasonKinds) mergeTable(FBDATA.seasonKinds, mod.seasonKinds);
    if (mod.climateZones) mergeTable(FBDATA.climateZones, mod.climateZones);
    applyWeather(mod);
    if (mod.eras) mergeTable(FBDATA.eras, mod.eras);
    if (mod.wardrobes) mergeTable(FBDATA.wardrobes, mod.wardrobes);
    applyPeriodAppearance(mod);
    applyFiguresAndGarments(mod);
    if (mod.settlementLayouts) mergeTable(FBDATA.settlementLayouts, mod.settlementLayouts);
    if (mod.buildingSeasonProfiles) mergeTable(FBDATA.buildingSeasonProfiles, mod.buildingSeasonProfiles);
    if (mod.siegeSupportProfiles) mergeTable(FBDATA.siegeSupportProfiles, mod.siegeSupportProfiles);
    if (mod.productionGoods) mergeTable(FBDATA.productionGoods, mod.productionGoods);
    if (mod.productionRecipes) mergeTable(FBDATA.productionRecipes, mod.productionRecipes);
    if (mod.productionExchangeProfiles) mergeTable(FBDATA.productionExchangeProfiles, mod.productionExchangeProfiles);
    if (mod.productionProducerProfiles) mergeTable(FBDATA.productionProducerProfiles, mod.productionProducerProfiles);
    if (mod.maritimeWorkProfiles) mergeTable(FBDATA.maritimeWorkProfiles, mod.maritimeWorkProfiles);
    if (mod.relayServiceProfiles) mergeTable(FBDATA.relayServiceProfiles, mod.relayServiceProfiles);
    if (mod.mapLook) FBDATA.mapLook = FB.mapLook.merge(FBDATA.mapLook, mod.mapLook);
    if (mod.siteResourceProfiles) mergeTable(FBDATA.siteResourceProfiles, mod.siteResourceProfiles);
    if (mod.buildingOperationProfiles) mergeTable(FBDATA.buildingOperationProfiles, mod.buildingOperationProfiles);
    if (mod.geographies) mergeTable(FBDATA.geographies, mod.geographies);
    if (mod.architectureStyles) mergeTable(FBDATA.architectureStyles, mod.architectureStyles);
    /* The legacy top-level geometry keys replace the geometry of the default
       geography base, the base those tables describe, so every bookmark on
       it changes exactly as the shared global geometry did before. */
    const legacyGeography = FB.geography(FBDATA.defaultGeography);
    if (mod.bounds) {
      FBDATA.bounds = mod.bounds;
      if (legacyGeography) legacyGeography.bounds = mod.bounds;
    }
    if (mod.land) {
      FBDATA.land = mod.land;
      if (legacyGeography) legacyGeography.land = mod.land;
    }
    if (mod.seas) {
      FBDATA.seas = mod.seas;
      if (legacyGeography) legacyGeography.seas = mod.seas;
    }
    if (mod.rivers) {
      FBDATA.rivers = mod.rivers;
      if (legacyGeography) legacyGeography.rivers = mod.rivers;
    }
    if (own(mod, 'defaultBookmark')) FBDATA.defaultBookmark = mod.defaultBookmark;
    if (mod.rulerFaithTargets) FBDATA.rulerFaithTargets = mod.rulerFaithTargets.slice();
    if (mod.rankPrestigeYearly) mergeTable(FBDATA.rankPrestigeYearly, mod.rankPrestigeYearly);
    if (mod.historicalAmbitions) {
      mergeById(FBDATA.historicalAmbitions, mod.historicalAmbitions, 'id');
      FB.registerAmbitionMessages();
    }
    ['federateServiceStarts','federateMigrations','federateContractTerms','tenureArchetypes','tenureDuties','tenureRights','freedomBargaining'].forEach(function (key) { if (mod[key]) mergeTable(FBDATA[key], mod[key]); });
    if (mod.freedomTerms) mergeById(FBDATA.freedomTerms, mod.freedomTerms, 'id');
    if (mod.freedomTerms || mod.freedomBargaining) FB.invalidateFreedomTerms();
    if (mod.tenureArchetypes || mod.tenureDuties || mod.tenureRights) FB.invalidateEventIndex();
    if (mod.actionPolicies) {
      mergeTable(FBDATA.actionPolicies,mod.actionPolicies);
      // Former policy records of routine-run deeds and focuses move onto their routines.
      const legacyRoutines = FB.legacyActionPolicyRoutines(FBDATA.actionPolicies,FBDATA.deedRoutines,FBDATA.focusRoutines);
      if (legacyRoutines) {
        Object.keys(legacyRoutines.deedRoutines).concat(Object.keys(legacyRoutines.focusRoutines)).forEach(function (id) { delete FBDATA.actionPolicies[id]; });
        mergeTable(FBDATA.deedRoutines,legacyRoutines.deedRoutines);
        mergeTable(FBDATA.focusRoutines,legacyRoutines.focusRoutines);
      }
    }
    if (mod.deedRoutines) { mergeTable(FBDATA.deedRoutines,mod.deedRoutines); FB.registerDeedRoutineMessages(); }
    if (mod.deedEvents) mergeTable(FBDATA.deedEvents, mod.deedEvents);
    if (mod.focusRoutines) mergeTable(FBDATA.focusRoutines, mod.focusRoutines);
    if (mod.actionRoles) { mergeById(FBDATA.actionRoles, mod.actionRoles, 'id'); FB.actionRoles.invalidate(); }
    if (mod.focusDefaults) mergeById(FBDATA.focusDefaults, mod.focusDefaults, 'id');
    if (mod.focusSuccessors) mergeById(FBDATA.focusSuccessors, mod.focusSuccessors, 'id');
    if (prepared.actions) {
      FB.installActionData(prepared.actions.focuses, prepared.actions.deeds, prepared.actions.sections);
    }
    if ((mod.items || mod.cultures || mod.religions || mod.traits || mod.ailments) &&
        FB.clearPortraitCache) FB.clearPortraitCache();
    if ((mod.religions || mod.titles || mod.raidingTraditions) && FB.invalidateReligionData) {
      FB.invalidateReligionData();
    }
    if ((mod.cultures || mod.architectureStyles || mod.cultureTraditions || mod.cultureDoctrineDefaults ||
        mod.doctrineCatalogs || mod.techTraditions) && FB.invalidateCultureData) {
      FB.invalidateCultureData();
    }
    ['authorityOffices','legitimacySources','customaryBases'].forEach(function (key) {
      if (mod[key]) mergeTable(FBDATA[key], mod[key]);
    });
    ['positionRules','policyGovernance','marketRaidYields','authoringDefaults'].forEach(function (key) {
      if (mod[key]) mergeTable(FBDATA[key], mod[key]);
    });
    if (mod.traitMechanics) mergeTable(FBDATA.traitMechanics, mod.traitMechanics);
    if (mod.aiDecisionPolicies) mergeTable(FBDATA.aiDecisionPolicies,mod.aiDecisionPolicies);
    FB.aiDecisions.invalidate();
    if (mod.tournaments || mod.tournamentRules) Object.assign(FBDATA.tournamentRules, prepared.data.tournamentRules);
    if (mod.gatheringFactions) mergeTable(FBDATA.gatheringFactions, mod.gatheringFactions);
    if (mod.agencyRules) mergeTable(FBDATA.agencyRules, mod.agencyRules);
    if (mod.parliamentAgendas) mergeTable(FBDATA.parliamentAgendas, mod.parliamentAgendas);
    if (mod.travelRules) mergeTable(FBDATA.travelRules, mod.travelRules);
    if (mod.travelDefaults) mergeTable(FBDATA.travelDefaults, mod.travelDefaults);
    if (mod.papacyRules) Object.assign(FBDATA.papacyRules, prepared.data.papacyRules);
    if (mod.religiousOfficeRanks) mergeTable(FBDATA.religiousOfficeRanks, mod.religiousOfficeRanks);
    if (mod.abbeys) Object.assign(FBDATA.abbeys, prepared.data.abbeys);
    if (mod.householdServiceRoles) mergeTable(FBDATA.householdServiceRoles, mod.householdServiceRoles);
    if (mod.quickStarts) mergeById(FBDATA.quickStarts, mod.quickStarts, 'id');
    if (mod.eventSubscriptions) {
      mergeTable(FBDATA.eventSubscriptions, mod.eventSubscriptions);
      FB.invalidateEventIndex();
    }
    if (mod.eventChances) mergeTable(FBDATA.eventChances, mod.eventChances);
    if (mod.storyInstances) mergeTable(FBDATA.storyInstances, mod.storyInstances);
    if (mod.storyPlacements) FBDATA.storyPlacements = FB.stories.mergePlacements(FBDATA.storyPlacements, mod.storyPlacements);
    FB.stories.publish(prepared.stories);
    authoringRoots.forEach(function (key) { if (own(mod, key)) authoredRoots[key] = true; });
    if (own(mod,'episcopalClaims')) authoredRoots.episcopalClaims = true;
    if (own(mod,'religiousCases')) authoredRoots.religiousCases = true;
    if (own(mod,'religiousCases')) {
      authoredRoots.religiousProfiles = authoredRoots.religiousProfiles || Object.create(null);
      Object.keys(mod.religiousCases || {}).forEach(function (id) { authoredRoots.religiousProfiles[id] = true; });
    }
    if (own(mod.techImpactReviews && mod.techImpactReviews.features || {},'synodal_settlement_fee')) authoredRoots.synodalFeeImpact = true;
    noteCourtLifeAuthoring(mod, authoredRoots);
    // Newly exposed roots join the fingerprint only when authored. Otherwise
    // exposing an existing engine table would invalidate unchanged older mods.
    // Bind to the definitions actually installed, including inherited defaults
    // and bundled payloads. Snapshot before activation swaps the legacy tables.
    effectiveFingerprint = M.fingerprint(catalogueDefinitions(FBDATA,authoredRoots));
    if (!applyingStored) captureInstalledCatalogues();
    compatibilityProof = null; compatibilityFailure = null;
    _sig = null;
  };

  M.applyStored = function () {
    compatibilityProof = null; compatibilityFailure = null; installedCatalogues = null;
    captureBaseCatalogues();
    currencySupplied = false;
    currencyInvalid = false;
    legacyBookmarkLimited = false;
    modFailure = '';
    const on = readEnabled();
    on.forEach(function (id) {
      if (!M.bundled().some(function (mod) { return mod.id === id; }))
        modFailure = 'Missing enabled mod: ' + id;
    });
    applyingStored = true;
    try {
    for (const mod of M.bundled()) {
      if (modFailure) break;
      if (on.indexOf(mod.id) === -1) continue;
      try { M.apply(mod.data); }
      catch (e) { modFailure = 'Invalid enabled mod ' + mod.id + ': ' + e.message; }
    }
    const all = readAll();
    for (const text of all) {
      if (modFailure) break;
      try { M.apply(JSON.parse(text)); }
      catch (e) { modFailure = 'Invalid stored mod: ' + e.message; }
    }
    } finally { applyingStored = false; }
    if (!modFailure) captureInstalledCatalogues();
    finishConfiguration();
  };
  function captureInstalledCatalogues() {
    installedCatalogues = effectiveFingerprint && FB.bookmarkSources.hasRetainedCatalogueTransitions()
      ? JSON.parse(JSON.stringify(catalogueDefinitions(FBDATA,null))) : null;
  }
  // A bundled campaign needs the shared runtime configuration, but has no
  // installed mod stack or global authoring snapshot to fingerprint. Keep the
  // pristine baseline capture in applyStored, after complete publication.
  M.prepareUnmodded = function () {
    if (M.count()) throw new Error('Stored mods require complete catalogue preparation.');
    M.assertReady();
    const faults = FB.aiDecisions.catalogFaults(FBDATA,null,{worlds:false}).concat(FB.holyWarCauseCatalogFaults(FBDATA));
    if (faults.length) throw new Error(faults.join(' '));
    configureRuntime();
  };
  function finishConfiguration() {
    if (!modFailure) {
      const faults = FB.aiDecisions.catalogFaults(FBDATA,null,{worlds:false}).concat(FB.holyWarCauseCatalogFaults(FBDATA));
      if (faults.length) modFailure = faults.join(' ');
    }
    configureRuntime();
  }
  function configureRuntime() {
    FB.aiDecisions.invalidate();
    if (FB.configureCurrency) {
      currencyInvalid = !FB.configureCurrency(
        currencySupplied ? FBDATA.currency : null,
        currencySupplied,
        FBDATA.balance && FBDATA.balance.coinageSymbol
      );
    }
  }

  /* Revolts and descent. validateBeforeApply calls validateRevoltsAndDescent
     after figures and garments; M.apply calls applyRevoltsAndDescent after
     the mod balance layer. Each labelled region below owns one table: revolt
     kinds, historical uprisings, breakaway profiles, descent paths and
     captivity profiles. Each of the five tables is a mod key. */
  function validateRevoltsAndDescent(mod) {
    validateRevoltKinds(mod);
    validateHistoricalUprisings(mod);
    validateBreakawayProfiles(mod);
    validateDescentPaths(mod);
    validateCaptivityProfiles(mod);
  }
  function applyRevoltsAndDescent(mod) {
    applyRevoltKinds(mod);
    applyHistoricalUprisings(mod);
    applyBreakawayProfiles(mod);
    applyDescentPaths(mod);
    applyCaptivityProfiles(mod);
  }

  /* ===== Revolts and descent: revolt kind validator =====
     Mods may add or replace revolt kinds (revoltKinds), merged by kind id; a
     kind the mod names replaces the one before it whole. The root stays out
     of the effective catalogue fingerprint until a mod authors it. Each row
     is checked by FB.revoltKindFaults (js/rebellions.js) against the staged
     catalogue, so it may name a privilege, modifier, office or event the
     same mod adds, and the default kind cannot be removed. Validation writes
     nothing; applying the rows has the engine recompile its kind index. */
  var REVOLT_KINDS_ROOT = 'revoltKinds';
  PUBLIC_KEYS[REVOLT_KINDS_ROOT] = true;
  if (authoringRoots.indexOf(REVOLT_KINDS_ROOT) < 0) authoringRoots.push(REVOLT_KINDS_ROOT);
  function validateRevoltKinds(mod) {
    if (!own(mod, REVOLT_KINDS_ROOT)) return mod;
    var rows = mod[REVOLT_KINDS_ROOT];
    if (!plainObject(rows)) fail(REVOLT_KINDS_ROOT, 'must be an object keyed by id.');
    if (!FB.revoltKindFaults) fail(REVOLT_KINDS_ROOT, 'needs the revolt engine, which is not loaded.');
    var staged = FBDATA[REVOLT_KINDS_ROOT] || {}, fallback = FB.revoltKindDefault();
    if (!plainObject(staged[fallback])) fail(REVOLT_KINDS_ROOT + '.' + fallback, 'is the default revolt kind and cannot be removed.');
    var faults = [];
    Object.keys(rows).forEach(function (id) {
      faults.push.apply(faults, FB.revoltKindFaults(id, rows[id], FBDATA));
    });
    if (faults.length) fail(REVOLT_KINDS_ROOT, faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyRevoltKinds(mod) {
    if (!own(mod, REVOLT_KINDS_ROOT) || !plainObject(mod[REVOLT_KINDS_ROOT])) return mod;
    if (!plainObject(FBDATA[REVOLT_KINDS_ROOT])) FBDATA[REVOLT_KINDS_ROOT] = {};
    mergeTable(FBDATA[REVOLT_KINDS_ROOT], mod[REVOLT_KINDS_ROOT]);
    if (FB.revoltKindsChanged) FB.revoltKindsChanged();
    return mod;
  }
  /* ===== end revolt kind validator ===== */

  /* ===== Revolts and descent: historical uprising validator =====
     historicalUprisings rows are added or replaced by id. The root stays out
     of the effective catalogue fingerprint until a mod authors it. A row may
     name a bookmark or place a campaign lacks; it is inert there. */
  PUBLIC_KEYS.historicalUprisings = true;
  authoringRoots.push('historicalUprisings');
  function validateHistoricalUprisings(mod) {
    if (!own(mod, 'historicalUprisings')) return mod;
    if (!plainObject(mod.historicalUprisings)) fail('historicalUprisings', 'must be an object keyed by id.');
    Object.keys(mod.historicalUprisings).forEach(function (id) {
      validateUprisingRow(mod.historicalUprisings[id], id, 'historicalUprisings.' + id);
    });
    return mod;
  }
  function validateUprisingRow(row, id, path) {
    if (!/^[a-z][a-z0-9_]*$/.test(id)) fail(path, 'needs a lower case id.');
    onlyFields(row, { name:true, news:true, kind:true, window:true, places:true, conditions:true,
      chance:true, leader:true, storyFoundation:true }, path);
    ['name', 'news'].forEach(function (key) {
      if (typeof row[key] !== 'string' || !row[key].trim()) fail(path + '.' + key, 'must be non-empty text.');
    });
    // The default revolt kind is a shipped row no mod may remove.
    if (typeof row.kind !== 'string' || !own(FBDATA.revoltKinds || {}, row.kind))
      fail(path + '.kind', 'names no revolt kind.');
    onlyFields(row.window, { yearMin:true, yearMax:true }, path + '.window');
    var from = row.window.yearMin, to = row.window.yearMax;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to - from > 500)
      fail(path + '.window', 'needs whole years with yearMin no later than yearMax, at most 500 apart.');
    if (!plainObject(row.places) || !Object.keys(row.places).length)
      fail(path + '.places', 'must list county or title ids by bookmark id.');
    Object.keys(row.places).forEach(function (bookmark) {
      var list = row.places[bookmark];
      validateIdList(list, path + '.places.' + bookmark);
      if (list.some(function (place) { return !/^[a-z0-9_]+$/.test(place); }))
        fail(path + '.places.' + bookmark, 'holds a value that is not a county or title id.');
    });
    if (row.conditions !== undefined) {
      var conditions = row.conditions, at = path + '.conditions';
      onlyFields(conditions, { holderFaiths:true, holderCultures:true, supportBelow:true,
        atWar:true, governments:true }, at);
      [['holderFaiths', FBDATA.religions], ['holderCultures', FBDATA.cultures],
        ['governments', FBDATA.governmentForms]].forEach(function (pair) {
        if (conditions[pair[0]] !== undefined) validateIdList(conditions[pair[0]], at + '.' + pair[0], pair[1]);
      });
      if (conditions.supportBelow !== undefined && (!finiteNumber(conditions.supportBelow) ||
          conditions.supportBelow < -100 || conditions.supportBelow > 100))
        fail(at + '.supportBelow', 'must be a support value from -100 to 100.');
      if (conditions.atWar !== undefined && typeof conditions.atWar !== 'boolean')
        fail(at + '.atWar', 'must be true or false.');
    }
    if (!finiteNumber(row.chance) || row.chance <= 0 || row.chance > 1)
      fail(path + '.chance', 'must be a yearly chance above 0 and at most 1.');
    var leader = row.leader;
    onlyFields(leader, { generate:true, characterId:true }, path + '.leader');
    if ((leader.generate === undefined) === (leader.characterId === undefined))
      fail(path + '.leader', 'needs exactly one of generate or characterId.');
    if (leader.generate !== undefined) {
      var made = leader.generate, madeAt = path + '.leader.generate';
      onlyFields(made, { culture:true, faith:true, sex:true }, madeAt);
      if (!own(FBDATA.cultures, made.culture)) fail(madeAt + '.culture', 'names no culture.');
      if (!own(FBDATA.religions, made.faith)) fail(madeAt + '.faith', 'names no faith.');
      if (made.sex !== undefined && made.sex !== 'm' && made.sex !== 'f') fail(madeAt + '.sex', 'must be m or f.');
    } else if (typeof leader.characterId !== 'string' || !leader.characterId) {
      fail(path + '.leader.characterId', 'must be a character or bookmark actor id.');
    }
    if (row.storyFoundation !== undefined) {
      var story = (FBDATA.storyInstances || {})[row.storyFoundation] ||
        (FBDATA.storyFoundations || {})[row.storyFoundation];
      if (!story || story.type !== 'polity_foundation')
        fail(path + '.storyFoundation', 'names no polity foundation.');
    }
  }
  function applyHistoricalUprisings(mod) {
    if (!own(mod, 'historicalUprisings')) return mod;
    FBDATA.historicalUprisings = combinedTable(FBDATA.historicalUprisings,
      mod.historicalUprisings, 'historicalUprisings');
    FB.registerUprisingMessages(mod.historicalUprisings);
    return mod;
  }
  /* ===== end historical uprising validator ===== */

  /* ===== Revolts and descent: breakaway profile validator ===== */
  /* breakawayProfiles rows are keyed by government form id or default, and a
     mod row replaces the whole row. The root stays out of the effective
     catalogue fingerprint until a mod authors it. */
  var BREAKAWAY_ROOT = 'breakawayProfiles';
  PUBLIC_KEYS[BREAKAWAY_ROOT] = true;
  if (authoringRoots.indexOf(BREAKAWAY_ROOT) < 0) authoringRoots.push(BREAKAWAY_ROOT);
  function validateBreakawayProfiles(mod) {
    if (!own(mod, BREAKAWAY_ROOT)) return mod;
    if (!plainObject(mod[BREAKAWAY_ROOT])) fail(BREAKAWAY_ROOT, 'must be an object keyed by government form id or default.');
    // Only the mod's own rows are checked, against the staged catalogue, so a
    // row may name a form, culture, faith, era or event the same mod adds.
    var faults = FB.breakawayProfileFaults(mod[BREAKAWAY_ROOT], FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyBreakawayProfiles(mod) {
    if (!own(mod, BREAKAWAY_ROOT)) return mod;
    if (!plainObject(FBDATA[BREAKAWAY_ROOT])) FBDATA[BREAKAWAY_ROOT] = {};
    mergeTable(FBDATA[BREAKAWAY_ROOT], mod[BREAKAWAY_ROOT]);
    FB.breakawayProfilesReset();
    return mod;
  }
  /* ===== end breakaway profile validator ===== */

  /* ===== Revolts and descent: descent path validator =====
     Mods may add or replace descent paths (descentPaths), merged by path
     id. The root stays out of the effective catalogue fingerprint until a
     mod authors it. Validation reads the staged catalogue, so a path may
     name an event, government form, legal tradition, culture or era the
     same mod adds; FB.descent.catalogFaults (js/wars.js) is pure, and
     nothing is written before every check passes. Applying recompiles the
     path index. */
  PUBLIC_KEYS.descentPaths = true;
  if (authoringRoots.indexOf('descentPaths') < 0) authoringRoots.push('descentPaths');
  function validateDescentPaths(mod) {
    if (!own(mod, 'descentPaths')) return mod;
    if (!plainObject(mod.descentPaths)) fail('descentPaths', 'must be an object keyed by path id.');
    if (!FB.descent || typeof FB.descent.catalogFaults !== 'function') {
      fail('descentPaths', 'needs the descent path resolver, which is not loaded.');
    }
    var faults = FB.descent.catalogFaults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyDescentPaths(mod) {
    if (!own(mod, 'descentPaths')) return mod;
    if (!plainObject(FBDATA.descentPaths)) FBDATA.descentPaths = {};
    mergeTable(FBDATA.descentPaths, mod.descentPaths);
    FB.descent.invalidate();
    return mod;
  }
  /* ===== end descent path validator ===== */

  /* ===== Revolts and descent: captivity profile validator ===== */
  function validateCaptivityProfiles(mod) {
    if (!own(mod, 'captivityProfiles')) return mod;
    const additions = mod.captivityProfiles;
    const table = combinedTable(FBDATA.captivityProfiles, additions, 'captivityProfiles');
    const traditions = combinedTable(FBDATA.legalTraditions, mod.legalTraditions, 'legalTraditions');
    const raids = mod.raidingTraditions && mod.raidingTraditions.profiles ||
      (FBDATA.raidingTraditions || {}).profiles || {};
    const events = Object.create(null);
    [FBDATA.events, mod.events].forEach(function (list) {
      (Array.isArray(list) ? list : []).forEach(function (ev) {
        if (ev && typeof ev.id === 'string') events[ev.id] = true;
      });
    });
    const forms = { coin:true, land:true, hostages:true };
    function number(value, min, max, path) {
      if (!finiteNumber(value) || value < min || value > max) {
        fail(path, 'must be a number from ' + min + ' to ' + max + '.');
      }
    }
    function group(value, ranges, path) {
      onlyFields(value, ranges, path);
      for (const key in value) if (own(value, key)) {
        number(value[key], ranges[key][0], ranges[key][1], path + '.' + key);
      }
    }
    function eventId(id, path) {
      if (typeof id !== 'string' || !events[id]) fail(path, 'must name an existing event.');
    }
    function row(value, path) {
      onlyFields(value, { cultures:true, capture:true, escape:true, ransomByTier:true, release:true,
        health:true, authorityLoss:true, hostageAge:true, settlement:true, treatments:true,
        events:true }, path);
      if (own(value, 'capture')) group(value.capture, { base:[0, 1], encircled:[0, 1] }, path + '.capture');
      if (own(value, 'escape')) group(value.escape, { cap:[0, 1], divisor:[1, 100000], floor:[0, 1] },
        path + '.escape');
      if (value.release !== undefined) group(value.release,
        { seasonChance:[0, 1], intrigueDivisor:[1, 100000], cap:[0, 1] }, path + '.release');
      if (own(value, 'health')) group(value.health, { chance:[0, 1], loss:[0, 100], floor:[1, 100] },
        path + '.health');
      if (own(value, 'authorityLoss')) number(value.authorityLoss, 0, 100, path + '.authorityLoss');
      if (own(value, 'hostageAge')) number(value.hostageAge, 0, 100, path + '.hostageAge');
      if (own(value, 'ransomByTier')) {
        const prices = value.ransomByTier;
        if (!Array.isArray(prices) || !prices.length || prices.length > 8) {
          fail(path + '.ransomByTier', 'must be an array of 1 to 8 prices.');
        }
        prices.forEach(function (price, i) {
          number(price, 0, 1000000, path + '.ransomByTier[' + i + ']');
        });
      }
      if (own(value, 'settlement')) {
        const list = value.settlement;
        if (!Array.isArray(list) || !list.length || list.some(function (form, i) {
          return !own(forms, form) || list.indexOf(form) !== i;
        })) fail(path + '.settlement', 'must list coin, land or hostages once each.');
      }
      if (own(value, 'treatments')) {
        const list = value.treatments, seen = Object.create(null);
        if (!Array.isArray(list) || list.length > 8) {
          fail(path + '.treatments', 'must be an array of at most 8 treatments.');
        }
        list.forEach(function (entry, i) {
          const at = path + '.treatments[' + i + ']';
          onlyFields(entry, { id:true, event:true, chance:true, raidProfile:true }, at);
          if (typeof entry.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(entry.id) || seen[entry.id]) {
            fail(at + '.id', 'needs a unique snake_case id.');
          }
          seen[entry.id] = true;
          eventId(entry.event, at + '.event');
          number(entry.chance, 0, 1, at + '.chance');
          if (own(entry, 'raidProfile') && (typeof entry.raidProfile !== 'string' ||
              !own(raids, entry.raidProfile))) {
            fail(at + '.raidProfile', 'must name a raid profile.');
          }
        });
      }
      if (own(value, 'events')) {
        onlyFields(value.events, { ransom:true, release:true }, path + '.events');
        for (const moment in value.events) if (own(value.events, moment)) {
          eventId(value.events[moment], path + '.events.' + moment);
        }
      }
    }
    const listed = Object.create(null);
    for (const id in table) if (own(table, id)) {
      const value = table[id], path = 'captivityProfiles.' + id;
      const isDefault = value === table.default;
      if (own(additions, id)) {
        if (!/^[a-z][a-z0-9_]*$/.test(id)) fail(path, 'needs a snake_case id.');
        row(value, path);
        if (isDefault && own(value, 'cultures')) fail(path + '.cultures', 'is not used by the default row.');
        if (!isDefault && !own(traditions, id) && !own(value, 'cultures')) {
          fail(path, 'must be keyed by a legal tradition or list cultures.');
        }
      }
      if (!own(value, 'cultures')) continue;
      if (!Array.isArray(value.cultures) || !value.cultures.length) {
        fail(path + '.cultures', 'must be a non-empty array of culture ids.');
      }
      value.cultures.forEach(function (culture, i) {
        if (typeof culture !== 'string' || !/^[a-z][a-z0-9_]*$/.test(culture) || listed[culture]) {
          fail(path + '.cultures[' + i + ']', 'must be a culture id listed by one row only.');
        }
        listed[culture] = true;
      });
    }
    /* A mod may replace the default row, which every other row falls back on. */
    const base = table.default;
    if (!base || !base.escape || base.escape.cap === undefined || base.escape.divisor === undefined ||
        base.escape.floor === undefined || !base.release || base.release.intrigueDivisor === undefined ||
        base.release.cap === undefined || !base.health || base.health.chance === undefined ||
        base.health.loss === undefined || base.health.floor === undefined ||
        base.authorityLoss === undefined || base.hostageAge === undefined || !base.settlement ||
        !base.events || !base.events.ransom) {
      fail('captivityProfiles.default', 'must keep escape, release, health, authorityLoss, ' +
        'hostageAge, settlement and a ransom event.');
    }
    return mod;
  }
  function applyCaptivityProfiles(mod) {
    if (mod.captivityProfiles) {
      FBDATA.captivityProfiles = FBDATA.captivityProfiles || {};
      mergeTable(FBDATA.captivityProfiles, mod.captivityProfiles);
    }
    if (FB.invalidateCaptivityProfiles) FB.invalidateCaptivityProfiles();
    return mod;
  }
  /* ===== end captivity profile validator ===== */

  /* ===== Economy as data: typed tax source and levy validator =====
     Mods may add or replace tax sources (taxSources) and extraordinary
     levies (extraordinaryLevies), merged by id; a row the mod names
     replaces the one before it whole, so the default customary_revenue row
     can be retuned but never removed. The roots stay out of the effective
     catalogue fingerprint until a mod authors them. validateBeforeApply
     calls validateTypedTaxes after revolts and descent, on the staged
     catalogue, so a row may name a faith, culture, government form or era
     the same mod adds; M.apply calls applyTypedTaxes after the mod balance
     layer. Applying replaces each table rather than changing it in place,
     which is what refreshes the compiled tables (js/treasury.js). */
  var TAX_ROOTS = ['taxSources', 'extraordinaryLevies'];
  TAX_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateTypedTaxes(mod) {
    var touched = TAX_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length) return mod;
    var faults = FB.taxSourceFaults(FBDATA);
    if (faults.length) fail(touched[0], faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyTypedTaxes(mod) {
    TAX_ROOTS.forEach(function (key) {
      if (own(mod, key)) FBDATA[key] = combinedTable(FBDATA[key], mod[key], key);
    });
    return mod;
  }
  /* ===== end typed tax source and levy validator ===== */

  /* ===== Economy as data: council and Estates vocabulary validator =====
     Mods may add or replace rule rows per government form or culture
     (institutionRules), council holder eligibility kinds
     (councilEligibility), motion and agenda effects (institutionEffects),
     period councils and assemblies (periodCouncils, periodAssemblies) and
     their availability rows (institutionAvailability), merged by id; a row
     the mod names replaces the one before it whole, and no row can be
     removed. The roots stay out of the effective catalogue fingerprint until
     a mod authors them. validateBeforeApply calls
     validateInstitutionVocabulary after typed taxes, on the staged
     catalogue, so a row may name a government form, culture, faith, bloc,
     modifier, privilege, policy or agenda the same mod adds; M.apply calls
     applyInstitutionVocabulary after typed taxes. Applying replaces each
     table, which is what refreshes the compiled indexes (js/council.js) and
     registers each effect's handler as an event custom effect
     (js/parliament.js). */
  var INSTITUTION_ROOTS = ['institutionRules', 'councilEligibility', 'institutionEffects',
    'periodCouncils', 'periodAssemblies', 'institutionAvailability'];
  INSTITUTION_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateInstitutionVocabulary(mod) {
    var touched = INSTITUTION_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length && !own(mod, 'councilSeats')) return mod;
    var faults = FB.institutionRuleFaults(FBDATA)
      .concat(FB.councilEligibilityFaults(FBDATA), FB.periodInstitutionFaults(FBDATA));
    var effects = FBDATA.institutionEffects || {}, owners = {};
    Object.keys(effects).forEach(function (id) {
      var row = effects[id];
      var name = plainObject(row) && typeof row.handler === 'string' ? row.handler : id;
      if (!own(owners, name)) owners[name] = id;
      faults.push.apply(faults, FB.institutionEffectFaults(id, row, FBDATA, owners));
    });
    if (faults.length) fail(touched[0] || 'councilSeats', faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyInstitutionVocabulary(mod) {
    var touched = INSTITUTION_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      FBDATA[key] = combinedTable(FBDATA[key], mod[key], key);
    });
    if (!touched.length && !own(mod, 'councilSeats')) return mod;
    if (FB.institutionVocabularyChanged) FB.institutionVocabularyChanged();
    if (FB.institutionEffectsChanged) FB.institutionEffectsChanged();
    return mod;
  }
  /* ===== end council and Estates vocabulary validator ===== */

  /* ===== Economy as data: supply tradition validator =====
     Mods may add or replace supply traditions (supplyTraditions) and depots
     (supplyDepots), merged by id; a row the mod names replaces the one
     before it whole, so the default customary_supply row can be retuned
     but never removed. A supply train is an ordinary unitClasses row with
     the supply_train role and supplyDays, checked with the unit classes.
     validateBeforeApply calls validateSupplyTraditions after the council
     and Estates vocabulary, on the staged catalogue, so a row may name a
     culture, faith or government form the same mod adds; M.apply calls
     applySupplyTraditions after applyInstitutionVocabulary. Applying replaces each table, and it also refreshes
     the compiled tables (js/logistics.js) because the same mod may have
     changed unit classes or buildings in place. */
  var SUPPLY_ROOTS = ['supplyTraditions', 'supplyDepots'];
  SUPPLY_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateSupplyTraditions(mod) {
    var touched = SUPPLY_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length) return mod;
    var faults = FB.supplyTraditionFaults(FBDATA);
    if (faults.length) fail(touched[0], faults.slice(0, 6).join(' '));
    return mod;
  }
  function applySupplyTraditions(mod) {
    SUPPLY_ROOTS.forEach(function (key) {
      if (own(mod, key)) FBDATA[key] = combinedTable(FBDATA[key], mod[key], key);
    });
    if (FB.invalidateSupplyTraditions) FB.invalidateSupplyTraditions();
    return mod;
  }
  /* ===== end supply tradition validator ===== */

  /* ===== Economy as data: typed market table validator =====
     Mods may add or replace terrain output rows (marketTerrainOutput),
     demand profiles (marketDemandProfiles), declared shocks (marketShocks)
     and bookmark world endowment tables (marketEndowmentWorlds), merged by
     id; a row the mod names replaces the one before it whole. The roots stay
     out of the effective catalogue fingerprint until a mod authors them.
     validateBeforeApply calls validateMarketContent after the supply
     traditions, on the staged catalogue, so a row may name a good, culture,
     faith, climate zone or endowment the same mod adds; only the mod's own
     rows are checked. M.apply calls applyMarketContent after the supply
     traditions and replaces each table, which refreshes the compiled demand
     profiles. */
  var MARKET_ROOTS = ['marketTerrainOutput', 'marketDemandProfiles', 'marketShocks', 'marketEndowmentWorlds'];
  MARKET_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateMarketContent(mod) {
    var touched = MARKET_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length) return mod;
    var faults = FB.marketContentFaults(FBDATA, mod);
    if (faults.length) fail(touched[0], faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyMarketContent(mod) {
    MARKET_ROOTS.forEach(function (key) {
      if (own(mod, key)) FBDATA[key] = combinedTable(FBDATA[key], mod[key], key);
    });
    return mod;
  }
  /* ===== end typed market table validator ===== */

  /* ===== Weather table validator =====
     Mods may add or replace kinds of season (weatherKinds), kinds of day
     (dayWeatherKinds) and long climate episodes (climateEpisodes), merged by
     id; a row the mod names replaces the one before it whole and keeps its
     place in the order, and a new row goes last, because the order decides
     which kind a front's value picks. dayWeather and weatherRules are one
     record each, of which a mod names only the fields it changes. The roots
     stay out of the effective catalogue fingerprint until a mod authors
     them. validateBeforeApply calls validateWeather after the market tables,
     on the staged catalogue, so a zone, an episode or an event trigger may
     name a kind the same mod adds. M.apply calls applyWeather after the
     season kinds and climate zones; each table is replaced rather than
     changed in place, and the derived weather (js/weather.js) is dropped,
     also because the same mod may have changed zones or unit classes in
     place. */
  var WEATHER_ROOTS = ['weatherKinds', 'climateEpisodes', 'dayWeatherKinds', 'dayWeather', 'weatherRules'];
  WEATHER_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validateWeather(mod) {
    var touched = WEATHER_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object.');
    });
    if (!touched.length) return mod;
    var faults = FB.validateClimateData();
    if (faults.length) fail(touched[0], faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyWeather(mod) {
    WEATHER_ROOTS.forEach(function (key) {
      if (own(mod, key)) FBDATA[key] = combinedTable(FBDATA[key], mod[key], key);
    });
    FB.weatherReset();
    return mod;
  }
  /* ===== end weather table validator ===== */

  /* Period appearance. validateBeforeApply calls validatePeriodAppearance
     after content periods; M.apply calls applyPeriodAppearance after it
     merges wardrobes. Each labelled region below owns one part. They are
     currently inert: no period appearance mod key exists. */
  function validatePeriodAppearance(mod) {
    validatePeriodLooks(mod);
    validatePeriodWardrobes(mod);
    validatePeriodItemArt(mod);
  }
  function applyPeriodAppearance(mod) {
    applyPeriodLooks(mod);
    applyPeriodWardrobes(mod);
    applyPeriodItemArt(mod);
  }

  /* ===== Period appearance: look profile validator =====
     Mods may add or replace the general look fields (looks) and culture,
     tradition and faith look records (lookCultures, lookTraditions,
     lookFaiths), each merged by key. The roots stay out of the effective
     catalogue fingerprint until a mod authors them. Validation reads the
     staged catalogue, so a record may name a culture or faith the same mod
     adds; nothing is written before every check passes. */
  var LOOK_ROOTS = ['looks', 'lookCultures', 'lookTraditions', 'lookFaiths'];
  LOOK_ROOTS.forEach(function (key) {
    PUBLIC_KEYS[key] = true;
    if (authoringRoots.indexOf(key) < 0) authoringRoots.push(key);
  });
  function validatePeriodLooks(mod) {
    var touched = LOOK_ROOTS.filter(function (key) { return own(mod, key); });
    touched.forEach(function (key) {
      if (!plainObject(mod[key])) fail(key, 'must be an object keyed by id.');
    });
    if (!touched.length) return mod;
    if (!FB.periodLooks || typeof FB.periodLooks.faults !== 'function') {
      fail(touched[0], 'needs the look resolver, which is not loaded.');
    }
    var faults = FB.periodLooks.faults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyPeriodLooks(mod) {
    LOOK_ROOTS.forEach(function (key) {
      if (!own(mod, key)) return;
      if (!plainObject(FBDATA[key])) FBDATA[key] = {};
      mergeTable(FBDATA[key], mod[key]);
    });
    return mod;
  }
  /* ===== end look profile validator ===== */

  /* ===== Period appearance: wardrobe selection validator =====
     A mod's wardrobes may declare dresses entries (the culture, tradition
     or faith and years a wardrobe dresses, with basis) and the default
     mark; its looks may set courtLatitude and courtDress, checked by the
     look validator. wardrobes merge by key through the existing wardrobes
     root, so nothing more is applied here. Validation reads the staged
     catalogue, so an entry may name a culture or faith the same mod adds. */
  function validatePeriodWardrobes(mod) {
    if (!own(mod, 'wardrobes') && !own(mod, 'looks')) return mod;
    if (!FB.periodDress || typeof FB.periodDress.faults !== 'function') {
      fail(own(mod, 'wardrobes') ? 'wardrobes' : 'looks', 'needs the wardrobe selection, which is not loaded.');
    }
    var faults = FB.periodDress.faults(FBDATA);
    if (faults.length) fail('wardrobes', faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyPeriodWardrobes(mod) {
    return mod;
  }
  /* ===== end wardrobe selection validator ===== */

  /* ===== Period appearance: item art validator =====
     Mods may add or replace item art profiles (itemArtProfiles), merged by
     profile id; a profile the mod names replaces the one before it whole.
     The root stays out of the effective catalogue fingerprint until a mod
     authors it. Validation reads the staged catalogue, so a profile may name
     a culture, faith or item the same mod adds; nothing is written before
     every check passes. */
  var ITEM_ART_ROOT = 'itemArtProfiles';
  PUBLIC_KEYS[ITEM_ART_ROOT] = true;
  if (authoringRoots.indexOf(ITEM_ART_ROOT) < 0) authoringRoots.push(ITEM_ART_ROOT);
  function validatePeriodItemArt(mod) {
    if (!own(mod, ITEM_ART_ROOT)) return mod;
    if (!plainObject(mod[ITEM_ART_ROOT])) fail(ITEM_ART_ROOT, 'must be an object keyed by id.');
    if (!FB.periodItemArt || typeof FB.periodItemArt.faults !== 'function') {
      fail(ITEM_ART_ROOT, 'needs the item art resolver, which is not loaded.');
    }
    var faults = FB.periodItemArt.faults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyPeriodItemArt(mod) {
    if (!own(mod, ITEM_ART_ROOT)) return mod;
    if (!plainObject(FBDATA[ITEM_ART_ROOT])) FBDATA[ITEM_ART_ROOT] = {};
    mergeTable(FBDATA[ITEM_ART_ROOT], mod[ITEM_ART_ROOT]);
    return mod;
  }
  /* ===== end item art validator ===== */

  /* Figures and garments. validateBeforeApply calls
     validateFiguresAndGarments after period appearance; M.apply calls
     applyFiguresAndGarments after period appearance. Each labelled region
     below owns one part; only the figure kinds root exists yet, and a
     mod's wardrobes may name declared kinds through the wardrobe validator
     (FB.validateWardrobeData) that bookmark validation runs. */
  function validateFiguresAndGarments(mod) {
    validateFigureKinds(mod);
    validateFigurePoses(mod);
    validateFigureSlots(mod);
    validateItemVariation(mod);
    validateItemFinish(mod);
    validateItemCarry(mod);
  }
  function applyFiguresAndGarments(mod) {
    applyFigureKinds(mod);
    applyFigurePoses(mod);
    applyFigureSlots(mod);
    applyItemVariation(mod);
    applyItemFinish(mod);
    applyItemCarry(mod);
  }

  /* ===== Figures and garments: figure kind validator =====
     Mods may add or replace declared figure kinds (figureKinds), merged by
     kind id; a kind the mod names replaces the one before it whole. The
     root stays out of the effective catalogue fingerprint until a mod
     authors it. Validation reads the staged catalogue; nothing is written
     before every check passes. */
  var FIGURE_KINDS_ROOT = 'figureKinds';
  PUBLIC_KEYS[FIGURE_KINDS_ROOT] = true;
  if (authoringRoots.indexOf(FIGURE_KINDS_ROOT) < 0) authoringRoots.push(FIGURE_KINDS_ROOT);
  function validateFigureKinds(mod) {
    if (!own(mod, FIGURE_KINDS_ROOT)) return mod;
    if (!plainObject(mod[FIGURE_KINDS_ROOT])) fail(FIGURE_KINDS_ROOT, 'must be an object keyed by id.');
    if (!FB.figureKinds || typeof FB.figureKinds.faults !== 'function') {
      fail(FIGURE_KINDS_ROOT, 'needs the figure painter, which is not loaded.');
    }
    var faults = FB.figureKinds.faults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyFigureKinds(mod) {
    if (!own(mod, FIGURE_KINDS_ROOT)) return mod;
    if (!plainObject(FBDATA[FIGURE_KINDS_ROOT])) FBDATA[FIGURE_KINDS_ROOT] = {};
    mergeTable(FBDATA[FIGURE_KINDS_ROOT], mod[FIGURE_KINDS_ROOT]);
    return mod;
  }
  /* ===== end figure kind validator ===== */

  /* ===== Figures and garments: pose validator =====
     figurePoses is an object keyed by id, merged by id (an entry the mod
     names replaces the one before it whole). An entry with arms is a pose
     record; an entry with select is a rule row naming a pose record. The
     check is pure and reads the staged catalogue. Field and vocabulary
     names sit in space-separated lists, so the validator quotes no id. */
  var FIGURE_POSES_ROOT = 'figurePoses';
  PUBLIC_KEYS[FIGURE_POSES_ROOT] = true;
  if (authoringRoots.indexOf(FIGURE_POSES_ROOT) < 0) authoringRoots.push(FIGURE_POSES_ROOT);
  function poseWords(text) { return text.split(' '); }
  var POSE_POINTS = poseWords('shoulder neckBase chest bust waist hip knee ankle sole');
  var POSE_HANDS = poseWords('relaxed fist open clasped onBelt onHilt holding');
  var POSE_STAGES = poseWords('child youth adult elder');
  var POSE_SIDES = poseWords('right left');
  var POSE_ARM_FIELDS = poseWords('wrist swivel shrug hand');
  /* an arm is solved from its wrist and swivel: the elbow and shoulder
     points of the first pose format are not taken */
  var POSE_OLD_JOINTS = poseWords('shoulder elbow');
  var POSE_TARGET_FIELDS = poseWords('at x y z female');
  var POSE_OFFSET_FIELDS = poseWords('x y z');
  var POSE_SHRUG_FIELDS = poseWords('x y');
  var POSE_ANCHOR_FIELDS = poseWords('side x y angle');
  var POSE_RANGE_FIELDS = poseWords('min max');
  var POSE_FIELDS = poseWords('arms default anchor tools uprightGrip');
  var POSE_ROW_FIELDS = poseWords('select weight tier rank roles notRoles stages sex hand');
  var POSE_ID = /^[A-Za-z][A-Za-z0-9_]*$/;
  function poseFaults(data) {
    data = data || FBDATA;
    var out = [], table = data[FIGURE_POSES_ROOT], defaults = 0;
    function bad(path, message) { out.push(path + ' ' + message); }
    function offset(value) { return typeof value === 'number' && isFinite(value) && value >= -4 && value <= 4; }
    function fields(record, allowed, path, label) {
      Object.keys(record).forEach(function (field) {
        if (allowed.indexOf(field) < 0) bad(path + '.' + field, 'is not ' + label + '.');
      });
    }
    function target(value, path) {
      if (!plainObject(value)) { bad(path, 'must be an object.'); return; }
      fields(value, POSE_TARGET_FIELDS, path, 'a target field');
      if (POSE_POINTS.indexOf(value.at) < 0) bad(path + '.at', 'must be one of ' + POSE_POINTS.join(', ') + '.');
      if (!offset(value.x)) bad(path + '.x', 'must be a number from -4 to 4.');
      if (!offset(value.y)) bad(path + '.y', 'must be a number from -4 to 4.');
      if (value.z !== undefined && !offset(value.z)) bad(path + '.z', 'must be a number from -4 to 4.');
      if (value.female !== undefined) {
        if (!plainObject(value.female)) { bad(path + '.female', 'must be an object.'); return; }
        fields(value.female, POSE_OFFSET_FIELDS, path + '.female', 'an offset');
        Object.keys(value.female).forEach(function (field) {
          if (!offset(value.female[field])) bad(path + '.female.' + field, 'must be a number from -4 to 4.');
        });
      }
    }
    function names(list, path) {
      if (!Array.isArray(list) || !list.length) { bad(path, 'must be a nonempty list.'); return; }
      list.forEach(function (name, i) {
        if (typeof name !== 'string' || !POSE_ID.test(name)) bad(path + '.' + i, 'must be a plain id.');
      });
    }
    function range(value, path, top) {
      if (!plainObject(value)) { bad(path, 'must be an object with min or max.'); return; }
      fields(value, POSE_RANGE_FIELDS, path, 'min or max');
      var found = POSE_RANGE_FIELDS.filter(function (field) { return value[field] !== undefined; });
      found.forEach(function (field) {
        if (typeof value[field] !== 'number' || value[field] % 1 !== 0 || value[field] < 0 || value[field] > top) {
          bad(path + '.' + field, 'must be a whole number from 0 to ' + top + '.');
        }
      });
      if (!found.length) bad(path, 'needs min or max.');
      if (found.length === 2 && value.min > value.max) bad(path, 'has min above max.');
    }
    function arm(value, path) {
      if (!plainObject(value)) { bad(path, 'must be an object.'); return; }
      Object.keys(value).forEach(function (field) {
        if (POSE_OLD_JOINTS.indexOf(field) >= 0) {
          bad(path + '.' + field, 'is not an arm field: an arm takes wrist (with depth z), swivel, shrug and hand, ' +
            'and its elbow follows from them.');
        } else if (POSE_ARM_FIELDS.indexOf(field) < 0) {
          bad(path + '.' + field, 'is not an arm field.');
        }
      });
      target(value.wrist, path + '.wrist');
      if (value.swivel !== undefined && (typeof value.swivel !== 'number' || !isFinite(value.swivel) ||
          value.swivel < -90 || value.swivel > 180)) {
        bad(path + '.swivel', 'must be a number of degrees from -90 to 180.');
      }
      if (value.shrug !== undefined) {
        if (!plainObject(value.shrug)) {
          bad(path + '.shrug', 'must be an object with x or y.');
        } else {
          fields(value.shrug, POSE_SHRUG_FIELDS, path + '.shrug', 'x or y');
          POSE_SHRUG_FIELDS.forEach(function (field) {
            var n = value.shrug[field];
            if (n !== undefined && (typeof n !== 'number' || !isFinite(n) || n < -1 || n > 1)) {
              bad(path + '.shrug.' + field, 'must be a number from -1 to 1.');
            }
          });
        }
      }
      if (POSE_HANDS.indexOf(value.hand) < 0) bad(path + '.hand', 'must be one of ' + POSE_HANDS.join(', ') + '.');
    }
    function anchor(value, path) {
      if (!plainObject(value)) { bad(path, 'must be an object.'); return; }
      fields(value, POSE_ANCHOR_FIELDS, path, 'an anchor field');
      if (POSE_SIDES.indexOf(value.side) < 0) bad(path + '.side', 'must be right or left.');
      if (!offset(value.x)) bad(path + '.x', 'must be a number from -4 to 4.');
      if (!offset(value.y)) bad(path + '.y', 'must be a number from -4 to 4.');
      if (typeof value.angle !== 'number' || !isFinite(value.angle) || value.angle < -360 || value.angle > 360) {
        bad(path + '.angle', 'must be a number of degrees from -360 to 360.');
      }
    }
    function pose(record, path) {
      fields(record, POSE_FIELDS, path, 'a pose field');
      if (!plainObject(record.arms)) {
        bad(path + '.arms', 'must be an object with right and left.');
      } else {
        fields(record.arms, POSE_SIDES, path + '.arms', 'right or left');
        POSE_SIDES.forEach(function (side) { arm(record.arms[side], path + '.arms.' + side); });
      }
      if (record.default !== undefined) {
        if (typeof record.default !== 'boolean') bad(path + '.default', 'must be true or false.');
        else if (record.default) defaults++;
      }
      if (record.anchor !== undefined) anchor(record.anchor, path + '.anchor');
      if (record.uprightGrip !== undefined) {
        if (typeof record.uprightGrip !== 'boolean') bad(path + '.uprightGrip', 'must be true or false.');
        else if (record.uprightGrip && !plainObject(record.anchor)) bad(path + '.uprightGrip', 'needs an anchor.');
      }
      if (record.tools !== undefined) {
        if (!plainObject(record.tools)) {
          bad(path + '.tools', 'must be an object keyed by career role.');
        } else {
          Object.keys(record.tools).forEach(function (role) {
            if (!POSE_ID.test(role)) bad(path + '.tools.' + role, 'needs a career role id as its key.');
            else if (typeof record.tools[role] !== 'string' || !POSE_ID.test(record.tools[role])) {
              bad(path + '.tools.' + role, 'must be an item art kind id.');
            }
          });
        }
      }
    }
    function row(record, path) {
      fields(record, POSE_ROW_FIELDS, path, 'a rule field');
      var named = own(table, record.select) ? table[record.select] : null;
      if (!plainObject(named) || !plainObject(named.arms)) bad(path + '.select', 'must name a pose record.');
      if (typeof record.weight !== 'number' || record.weight % 1 !== 0 || record.weight < 1 || record.weight > 1000) {
        bad(path + '.weight', 'must be a whole number from 1 to 1000.');
      }
      if (record.tier !== undefined) range(record.tier, path + '.tier', 7);
      if (record.rank !== undefined) range(record.rank, path + '.rank', 9);
      if (record.roles !== undefined) names(record.roles, path + '.roles');
      if (record.notRoles !== undefined) names(record.notRoles, path + '.notRoles');
      if (record.hand !== undefined) names(record.hand, path + '.hand');
      if (record.stages !== undefined && (!Array.isArray(record.stages) || !record.stages.length ||
          record.stages.some(function (stage) { return POSE_STAGES.indexOf(stage) < 0; }))) {
        bad(path + '.stages', 'must be a nonempty list from ' + POSE_STAGES.join(', ') + '.');
      }
      if (record.sex !== undefined && (!Array.isArray(record.sex) || !record.sex.length ||
          record.sex.some(function (sex) { return sex !== 'm' && sex !== 'f'; }))) {
        bad(path + '.sex', 'must be a nonempty list of m or f.');
      }
    }
    if (table === undefined) return out;
    if (!plainObject(table)) { bad(FIGURE_POSES_ROOT, 'must be an object keyed by id.'); return out; }
    var ids = Object.keys(table);
    ids.forEach(function (id) {
      var record = table[id], path = FIGURE_POSES_ROOT + '.' + id;
      if (!POSE_ID.test(id)) { bad(path, 'needs a letter followed by letters, digits or underscores.'); return; }
      if (!plainObject(record)) { bad(path, 'must be an object.'); return; }
      if (record.arms !== undefined && record.select !== undefined) {
        bad(path, 'is both a pose record and a rule row.');
      } else if (record.arms !== undefined) {
        pose(record, path);
      }
    });
    ids.forEach(function (id) {
      var record = table[id], path = FIGURE_POSES_ROOT + '.' + id;
      if (!POSE_ID.test(id) || !plainObject(record) || record.arms !== undefined) return;
      if (record.select !== undefined) row(record, path);
      else bad(path, 'needs arms (a pose record) or select (a rule row).');
    });
    if (defaults !== 1) bad(FIGURE_POSES_ROOT, 'needs exactly one default pose record, found ' + defaults + '.');
    return out;
  }
  M.figurePoseFaults = poseFaults;
  function validateFigurePoses(mod) {
    if (!own(mod, FIGURE_POSES_ROOT)) return mod;
    if (!plainObject(mod[FIGURE_POSES_ROOT])) fail(FIGURE_POSES_ROOT, 'must be an object keyed by id.');
    var faults = poseFaults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyFigurePoses(mod) {
    if (!own(mod, FIGURE_POSES_ROOT)) return mod;
    if (!plainObject(FBDATA[FIGURE_POSES_ROOT])) FBDATA[FIGURE_POSES_ROOT] = {};
    mergeTable(FBDATA[FIGURE_POSES_ROOT], mod[FIGURE_POSES_ROOT]);
    return mod;
  }
  /* ===== end pose validator ===== */

  /* ===== Figures and garments: cloak and gloves slot validator =====
     Mod items may be worn in the cloak and gloves slots. Each item the mod
     names, and every item when the mod changes figure kinds, must agree
     with the declared kinds through FB.itemSlotFault (js/items.js): an item
     in either slot names a kind declared for that slot, a declared gloves
     kind is worn only in the gloves slot and a declared cloak kind only in
     the cloak or body slot. Validation reads the staged catalogue and
     writes nothing. */
  function validateFigureSlots(mod) {
    if (!own(mod, 'items') && !own(mod, FIGURE_KINDS_ROOT)) return mod;
    var items = FBDATA.items || {};
    var ids = own(mod, FIGURE_KINDS_ROOT) ? Object.keys(items)
      : Object.keys(plainObject(mod.items) ? mod.items : {});
    for (var i = 0; i < ids.length; i++) {
      var fault = own(items, ids[i]) ? FB.itemSlotFault(items[ids[i]]) : null;
      if (fault) fail('items.' + ids[i], fault);
    }
    return mod;
  }
  function applyFigureSlots(mod) {
    return mod;
  }
  /* ===== end cloak and gloves slot validator ===== */

  /* ===== Figures and garments: item variation validator =====
     Mods may add or replace per-kind variation tables (itemVariation),
     merged by kind id; a kind the mod names replaces its table whole. The
     root stays out of the effective catalogue fingerprint until a mod
     authors it. Validation reads the staged catalogue, so an option may
     weight a culture the same mod adds; nothing is written before every
     check passes. */
  var ITEM_VARIATION_ROOT = 'itemVariation';
  PUBLIC_KEYS[ITEM_VARIATION_ROOT] = true;
  if (authoringRoots.indexOf(ITEM_VARIATION_ROOT) < 0) authoringRoots.push(ITEM_VARIATION_ROOT);
  function validateItemVariation(mod) {
    if (!own(mod, ITEM_VARIATION_ROOT)) return mod;
    if (!plainObject(mod[ITEM_VARIATION_ROOT])) fail(ITEM_VARIATION_ROOT, 'must be an object keyed by kind id.');
    if (!FB.itemVariation || typeof FB.itemVariation.faults !== 'function') {
      fail(ITEM_VARIATION_ROOT, 'needs the variation painter, which is not loaded.');
    }
    var faults = FB.itemVariation.faults(FBDATA);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyItemVariation(mod) {
    if (!own(mod, ITEM_VARIATION_ROOT)) return mod;
    if (!plainObject(FBDATA[ITEM_VARIATION_ROOT])) FBDATA[ITEM_VARIATION_ROOT] = {};
    mergeTable(FBDATA[ITEM_VARIATION_ROOT], mod[ITEM_VARIATION_ROOT]);
    return mod;
  }
  /* ===== end item variation validator ===== */

  /* ===== Figures and garments: item finish validator =====
     Mods may add or replace finish records (itemFinish, for worn items and
     wardrobe garments), merged by id: a record the mod names replaces the
     one before it whole.
     The root stays out of the effective catalogue fingerprint until a mod
     authors it. Validation reads the staged catalogue; nothing is written
     before every check passes. */
  var ITEM_FINISH_ROOT = 'itemFinish';
  PUBLIC_KEYS[ITEM_FINISH_ROOT] = true;
  if (authoringRoots.indexOf(ITEM_FINISH_ROOT) < 0) authoringRoots.push(ITEM_FINISH_ROOT);
  function validateItemFinish(mod) {
    if (!own(mod, ITEM_FINISH_ROOT)) return mod;
    if (!plainObject(mod[ITEM_FINISH_ROOT])) fail(ITEM_FINISH_ROOT, 'must be an object keyed by id.');
    if (!FB.itemFinish || typeof FB.itemFinish.faults !== 'function') {
      fail(ITEM_FINISH_ROOT, 'needs the finish painter, which is not loaded.');
    }
    var faults = FB.itemFinish.faults(FBDATA[ITEM_FINISH_ROOT]);
    if (faults.length) throw new Error('Mod data ' + faults.slice(0, 6).join(' '));
    return mod;
  }
  function applyItemFinish(mod) {
    if (!own(mod, ITEM_FINISH_ROOT)) return mod;
    if (!plainObject(FBDATA[ITEM_FINISH_ROOT])) FBDATA[ITEM_FINISH_ROOT] = {};
    mergeTable(FBDATA[ITEM_FINISH_ROOT], mod[ITEM_FINISH_ROOT]);
    return mod;
  }
  /* ===== end item finish validator ===== */

  /* ===== Figures and garments: item carry validator ===== */
  /* Mods may add or replace how a hand item art kind is carried
     (itemCarry), merged by kind; a kind the mod names replaces the record
     before it whole. Every field is checked on the candidate alone, so a
     rejected mod changes nothing. The field vocabulary is spelled as
     object keys, never quoted, so no content id is named here. */
  var ITEM_CARRY_ROOT = 'itemCarry';
  PUBLIC_KEYS[ITEM_CARRY_ROOT] = true;
  if (authoringRoots.indexOf(ITEM_CARRY_ROOT) < 0) authoringRoots.push(ITEM_CARRY_ROOT);
  var CARRY_FIELDS = { name:1, rest:1, anchored:1, twoHanded:1, length:1, top:1, bottom:1,
    half:1, grip:1, gripX:1, grasp:1, tilt:1, narrow:1, places:1, sheath:1 };
  var CARRY_GRASPS = { fist:1, pinch:1 };
  var CARRY_MODES = { hip:1, belt:1, back:1, arm:1, held:1, grounded:1, across:1 };
  var CARRY_POINTS = { neckBase:1, chest:1, bust:1, waist:1, hip:1, shoulder:1, knee:1, ankle:1,
    sole:1, wrist:1, elbow:1, forearm:1, hand:1 };
  var CARRY_PLACE_FIELDS = { at:1, x:1, y:1, angle:1 };
  var CARRY_SHEATH_FIELDS = { length:1, hilt:1, width:1, guard:1 };
  function carryNumber(value, low, high, path) {
    if (typeof value !== 'number' || !isFinite(value) || value < low || value > high) {
      fail(path, 'must be a number from ' + low + ' to ' + high + '.');
    }
  }
  function carryFields(value, allowed, path) {
    if (!plainObject(value)) fail(path, 'must be an object.');
    Object.keys(value).forEach(function (field) {
      if (!own(allowed, field)) fail(path + '.' + field, 'is not a field here.');
    });
  }
  function carryMode(value, path) {
    if (typeof value !== 'string' || !own(CARRY_MODES, value)) {
      fail(path, 'must be one of ' + Object.keys(CARRY_MODES).join(', ') + '.');
    }
  }
  function checkCarryRecord(id, record) {
    var path = ITEM_CARRY_ROOT + '.' + id;
    if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(id)) {
      fail(path, 'needs a letter followed by letters, digits or underscores.');
    }
    carryFields(record, CARRY_FIELDS, path);
    var display = record.name;
    if (!(typeof display === 'string' && display) &&
        !(plainObject(display) && typeof display.default === 'string' && display.default)) {
      fail(path + '.name', 'needs display text.');
    }
    carryMode(record.rest, path + '.rest');
    if (record.anchored !== undefined) carryMode(record.anchored, path + '.anchored');
    if (record.twoHanded !== undefined) carryMode(record.twoHanded, path + '.twoHanded');
    carryNumber(record.length, .2, 8, path + '.length');
    carryNumber(record.top, -80, -1, path + '.top');
    carryNumber(record.bottom, 1, 80, path + '.bottom');
    carryNumber(record.half, 1, 80, path + '.half');
    if (record.grip !== undefined) carryNumber(record.grip, record.top, record.bottom, path + '.grip');
    if (record.gripX !== undefined) carryNumber(record.gripX, -record.half, record.half, path + '.gripX');
    if (record.grasp !== undefined && (typeof record.grasp !== 'string' || !own(CARRY_GRASPS, record.grasp))) {
      fail(path + '.grasp', 'must be one of ' + Object.keys(CARRY_GRASPS).join(', ') + '.');
    }
    if (record.tilt !== undefined) carryNumber(record.tilt, -90, 90, path + '.tilt');
    if (record.narrow !== undefined) carryNumber(record.narrow, .2, 1, path + '.narrow');
    if (record.places !== undefined) {
      carryFields(record.places, CARRY_MODES, path + '.places');
      Object.keys(record.places).forEach(function (mode) {
        var place = record.places[mode], where = path + '.places.' + mode;
        carryFields(place, CARRY_PLACE_FIELDS, where);
        if (typeof place.at !== 'string' || !own(CARRY_POINTS, place.at)) {
          fail(where + '.at', 'must be one of ' + Object.keys(CARRY_POINTS).join(', ') + '.');
        }
        carryNumber(place.x, -4, 4, where + '.x');
        carryNumber(place.y, -4, 4, where + '.y');
        carryNumber(place.angle, -180, 180, where + '.angle');
      });
    }
    if (record.sheath !== undefined) {
      var sheath = record.sheath, where = path + '.sheath';
      carryFields(sheath, CARRY_SHEATH_FIELDS, where);
      carryNumber(sheath.length, .3, 4, where + '.length');
      carryNumber(sheath.hilt, .1, sheath.length, where + '.hilt');
      carryNumber(sheath.width, .03, 1, where + '.width');
      carryNumber(sheath.guard, .05, 1, where + '.guard');
    }
  }
  function validateItemCarry(mod) {
    if (!own(mod, ITEM_CARRY_ROOT)) return mod;
    var table = mod[ITEM_CARRY_ROOT];
    if (!plainObject(table)) fail(ITEM_CARRY_ROOT, 'must be an object keyed by item art kind.');
    Object.keys(table).forEach(function (id) { checkCarryRecord(id, table[id]); });
    return mod;
  }
  function applyItemCarry(mod) {
    if (!own(mod, ITEM_CARRY_ROOT)) return mod;
    if (!plainObject(FBDATA[ITEM_CARRY_ROOT])) FBDATA[ITEM_CARRY_ROOT] = {};
    mergeTable(FBDATA[ITEM_CARRY_ROOT], mod[ITEM_CARRY_ROOT]);
    return mod;
  }
  /* ===== end item carry validator ===== */
})();
