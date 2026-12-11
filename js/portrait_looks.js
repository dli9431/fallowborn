/* Fallowborn: period look resolver. Loaded after js/portrait.js.

   portraitDescriptor reaches this file through the look resolver hook at the
   end of js/portrait.js, after the painter's own grooming rolls and before
   authored portrait profiles and saved appearance choices override them. The
   resolver picks hair and beard grooming from the profiles of data/looks.js
   and its regional files by culture, faith and campaign year and writes the
   result into the portrait spec.

   Resolution is a pure read: no RNG, no state change, every draw taken from
   the identity salts the painter already uses, so a character keeps a stable
   look. Engine code names no culture, faith, trait, tradition or style; every
   id comes from data. Schema: docs/MODDING.md (Period appearance, Look
   resolver and grooming profiles); rule: docs/designs/characters.md. */
window.FB = window.FB || {};

(function () {
  'use strict';

  var own = Object.prototype.hasOwnProperty;
  var SEXES = ['m', 'f'];
  var BEARD_SEXES = ['m'];
  var MAX_ROWS = 64;
  var P = {};
  FB.periodLooks = P;

  /* Fields a later script adds to FBDATA.looks (looks) or to a profile
     (profile), each a checker(value, path, data) returning a fault message
     or ''. The validator rejects any other unknown field. */
  var EXTENSIONS = FB.periodLookFields = FB.periodLookFields || {};
  if (!EXTENSIONS.looks) EXTENSIONS.looks = {};
  if (!EXTENSIONS.profile) EXTENSIONS.profile = {};

  var PROFILE_FIELDS = { basis:1, yearMin:1, yearMax:1, typical:1, hairStyles:1,
    newerCuts:1, hairTendency:1, beardKinds:1, beardCuts:1 };
  var RECORD_FIELDS = { lookFrom:1, profiles:1 };

  function plain(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function has(table, key) {
    return plain(table) && own.call(table, key);
  }
  function shapes() {
    return FB.portraitShapes;
  }
  function byteOf(seed, salt, index) {
    return shapes().kit.saltedByte(seed, salt, index);
  }
  function unitOf(seed, salt, index) {
    return shapes().kit.saltedUnit(seed, salt, index);
  }
  function looksData() {
    return window.FBDATA && plain(FBDATA.looks) ? FBDATA.looks : null;
  }
  function isTable(table) {
    if (Array.isArray(table)) return table.length > 0;
    return plain(table) && Object.keys(table).length > 0;
  }

  /* ---------- Weighted tables ----------
     A list gives each entry one share and is drawn by the identity byte
     modulo its length, the way the painter's built-in rosters are; repeat an
     id to weight it. An object maps ids to positive weights and is drawn by
     the byte's position along their running total. */
  function drawTable(table, value) {
    if (Array.isArray(table)) return table.length ? table[value % table.length] : null;
    if (!plain(table)) return null;
    var keys = Object.keys(table), total = 0, i;
    for (i = 0; i < keys.length; i++) total += table[keys[i]];
    if (!(total > 0)) return null;
    var at = (value + .5) * total / 256, sum = 0;
    for (i = 0; i < keys.length; i++) {
      sum += table[keys[i]];
      if (at < sum) return keys[i];
    }
    return keys[keys.length - 1];
  }
  /* Adds a table to a union, each table weighing one share in all. */
  function addShares(into, table) {
    if (Array.isArray(table)) {
      table.forEach(function (id) { into[id] = (into[id] || 0) + 1 / table.length; });
      return;
    }
    var total = 0;
    Object.keys(table).forEach(function (id) { total += table[id]; });
    Object.keys(table).forEach(function (id) { into[id] = (into[id] || 0) + table[id] / total; });
  }
  /* Hair style sex eligibility (FBDATA.looks.hairSex): a style listed there
     is drawn only for the sexes it names. */
  function eligible(style, sex, looks) {
    var rule = has(looks.hairSex, style) ? looks.hairSex[style] : null;
    return !Array.isArray(rule) || rule.indexOf(sex) >= 0;
  }
  function eligibleTable(table, sex, looks) {
    if (Array.isArray(table)) {
      return table.filter(function (id) { return eligible(id, sex, looks); });
    }
    var out = {};
    Object.keys(table).forEach(function (id) {
      if (eligible(id, sex, looks)) out[id] = table[id];
    });
    return out;
  }
  /* A drawn style the sex may not wear is drawn again from the eligible
     styles with the salt's third byte; an eligible draw is kept. */
  function drawHair(table, seed, salt, index, sex, looks) {
    var pick = drawTable(table, byteOf(seed, salt, index));
    if (pick === null || eligible(pick, sex, looks)) return pick;
    var subset = eligibleTable(table, sex, looks);
    return isTable(subset) ? drawTable(subset, byteOf(seed, salt, 2)) : pick;
  }

  /* ---------- Look records ---------- */
  function cultureRecord(id) {
    var regional = window.FBDATA && FBDATA.lookCultures, looks = looksData();
    if (has(regional, id) && plain(regional[id])) return regional[id];
    var base = looks && looks.baseCultures;
    return has(base, id) && plain(base[id]) ? base[id] : null;
  }
  function traditionRecord(id) {
    var table = window.FBDATA && FBDATA.lookTraditions;
    return has(table, id) && plain(table[id]) ? table[id] : null;
  }
  function faithRecord(id) {
    var table = window.FBDATA && FBDATA.lookFaiths;
    return has(table, id) && plain(table[id]) ? table[id] : null;
  }
  function yearBounds(profile) {
    return {
      lo:typeof profile.yearMin === 'number' ? profile.yearMin : -Infinity,
      hi:typeof profile.yearMax === 'number' ? profile.yearMax : Infinity
    };
  }
  function covers(profile, year) {
    var b = yearBounds(profile);
    return year >= b.lo && year <= b.hi;
  }
  /* A record's profiles nearest the year first: the one covering it, then
     the others by distance, an earlier one first on a tie. */
  function datedRows(record, year, owner, tag, link) {
    var list = record && Array.isArray(record.profiles) ? record.profiles : [];
    var rows = [], i;
    for (i = 0; i < list.length; i++) {
      var profile = list[i];
      if (!plain(profile)) continue;
      var b = yearBounds(profile);
      var later = year < b.lo, gap = later ? b.lo - year : (year > b.hi ? year - b.hi : 0);
      rows.push({
        profile:profile, index:i, gap:gap, later:later, owner:owner,
        yearMin:profile.yearMin, yearMax:profile.yearMax,
        link:link || (gap === 0 ? 'sameDate' : (later ? 'laterDate' : 'earlierDate')),
        key:tag + ':' + owner + ':' + (b.lo === -Infinity ? '' : b.lo) + '-' +
          (b.hi === Infinity ? '' : b.hi)
      });
    }
    rows.sort(function (a, b) {
      return a.gap - b.gap || (a.later ? 1 : 0) - (b.later ? 1 : 0) || a.index - b.index;
    });
    return rows;
  }
  function cultureExists(id, state) {
    return !!(FB.cultureExists && FB.cultureExists(id, state));
  }
  function lineageOf(id, state) {
    var lineage = FB.cultureLineage ? FB.cultureLineage(id, state) : [];
    return lineage.length ? lineage : [id];
  }
  /* The culture whose looks a subject wears. A culture without appearance
     data borrows the campaign era's default culture in the painter; it
     borrows that culture's looks too unless it or an ancestor has look data
     of its own. */
  function lookCulture(state, culture, profile) {
    var source = profile && typeof profile.source === 'string' ? profile.source : '';
    if (!source || source === culture) return culture;
    var lineage = lineageOf(culture, state);
    for (var i = 0; i < lineage.length; i++) if (cultureRecord(lineage[i])) return culture;
    return source;
  }
  /* The culture chain: the culture's own profiles nearest the year first,
     its lookFrom cultures in declared order (and theirs, depth first), its
     ancestors nearest first, then its tradition. */
  function cultureLinks(ctx) {
    var links = [], seen = Object.create(null), year = ctx.year;
    function push(rows) { Array.prototype.push.apply(links, rows); }
    var first = cultureRecord(ctx.culture);
    seen[ctx.culture] = true;
    push(datedRows(first, year, ctx.culture, 'c', null));
    (function follow(record) {
      var from = record && Array.isArray(record.lookFrom) ? record.lookFrom : [];
      for (var i = 0; i < from.length; i++) {
        var id = from[i];
        if (typeof id !== 'string' || seen[id]) continue;
        seen[id] = true;
        var next = cultureRecord(id);
        push(datedRows(next, year, id, 'c', 'lookFrom'));
        follow(next);
      }
    })(first);
    var lineage = lineageOf(ctx.culture, ctx.state);
    for (var i = 1; i < lineage.length; i++) {
      if (seen[lineage[i]]) continue;
      seen[lineage[i]] = true;
      push(datedRows(cultureRecord(lineage[i]), year, lineage[i], 'c', 'parentCulture'));
    }
    if (ctx.tradition) {
      push(datedRows(traditionRecord(ctx.tradition), year, ctx.tradition, 't', 'traditionProfile'));
    }
    return links;
  }
  /* The faith layer: the faith's own profiles, then its ancestors'. */
  function faithLinks(ctx) {
    var links = [];
    ctx.faithLineage.forEach(function (id) {
      Array.prototype.push.apply(links,
        datedRows(faithRecord(id), ctx.year, id, 'r', 'faithProfile'));
    });
    return links;
  }
  /* First link supplying a field (for a sex, when given). A per-sex null is
     a hit: that profile follows the general look and borrows nothing. */
  function firstHit(links, field, sex) {
    for (var i = 0; i < links.length; i++) {
      var value = links[i].profile[field];
      if (!plain(value)) continue;
      if (sex) {
        if (!own.call(value, sex)) continue;
        return { value:value[sex], row:links[i] };
      }
      return { value:value, row:links[i] };
    }
    return null;
  }
  /* A culture's appearance.hair tendency (data/cultures.js or a mod's
     cultures) is still read when the culture that declares it has no look
     record; a culture with look data follows its profiles instead. */
  function appearanceTendency(ctx, sex) {
    var profile = ctx.profile, hair = profile && profile.hair;
    if (!plain(hair) || (hair.sex !== undefined && hair.sex !== sex)) return null;
    var source = typeof profile.source === 'string' ? profile.source : ctx.culture;
    var declarer = source;
    if (FB.cultureValue) {
      var era = FB.campaignEra ? FB.campaignEra(ctx.state) : null;
      var variant = FB.cultureValue(ctx.state, source, 'appearanceEras.' + era + '.hair');
      declarer = plain(variant.value) ? variant.sourceId
        : FB.cultureValue(ctx.state, source, 'appearance.hair').sourceId;
    }
    if (declarer && cultureRecord(declarer)) return null;
    return { value:hair, row:{ link:'appearanceHair', owner:declarer || source,
      key:'appearance:' + (declarer || source) } };
  }
  function faithWeight(ctx, looks) {
    var weight = typeof looks.faithWeight === 'number' ? looks.faithWeight : 1;
    var weights = plain(looks.traitWeights) ? looks.traitWeights : {};
    var counted = Object.create(null);
    ctx.traits.forEach(function (trait) {
      if (typeof trait !== 'string' || counted[trait] || !has(weights, trait)) return;
      counted[trait] = true;
      var entry = weights[trait];
      if (plain(entry) && typeof entry.faith === 'number' && isFinite(entry.faith)) {
        weight += entry.faith;
      }
    });
    return Math.max(0, Math.min(1, weight));
  }
  /* The union of every profile of the subject's tradition covering the year:
     culture profiles of that tradition and the tradition's own. */
  function poolTable(ctx, looks, field, sex) {
    if (!ctx.tradition) return null;
    var into = Object.create(null), any = false, seen = Object.create(null);
    function add(record) {
      var list = record && Array.isArray(record.profiles) ? record.profiles : [];
      list.forEach(function (profile) {
        if (!plain(profile) || !covers(profile, ctx.year)) return;
        var value = profile[field];
        if (!has(value, sex) || !isTable(value[sex])) return;
        addShares(into, value[sex]);
        any = true;
      });
    }
    [window.FBDATA && FBDATA.lookCultures, looks.baseCultures].forEach(function (table) {
      if (!plain(table)) return;
      Object.keys(table).forEach(function (id) {
        if (seen[id]) return;
        seen[id] = true;
        if (!plain(table[id]) || !cultureExists(id, ctx.state) ||
            FB.cultureGroup(id, ctx.state) !== ctx.tradition) return;
        add(table[id]);
      });
    });
    add(traditionRecord(ctx.tradition));
    return any ? into : null;
  }
  function kindOfAmount(amount, looks, kinds) {
    var thresholds = plain(looks.beardAmounts) ? looks.beardAmounts : {};
    var found = 0;
    for (var i = 0; i < kinds.length; i++) {
      if (has(thresholds, kinds[i]) && amount >= thresholds[kinds[i]]) found = i;
    }
    return found;
  }
  function generalReady(looks) {
    return has(looks.hairStyles, 'm') && isTable(looks.hairStyles.m) &&
      has(looks.hairStyles, 'f') && isTable(looks.hairStyles.f) &&
      has(looks.beardKinds, 'm') && isTable(looks.beardKinds.m) &&
      (isTable(looks.beardRoster) || (has(looks.beardCuts, 'm') && isTable(looks.beardCuts.m)));
  }
  function contextOf(period) {
    var state = period.state || null, spec = period.spec, c = period.c || {};
    var year = Math.floor(Number(period.year) || 0);
    var culture = lookCulture(state, String(period.culture || ''), period.profile);
    var religion = period.religion;
    var faith = religion && typeof religion.id === 'string' ? religion.id : '';
    var faithLineage = faith && FB.faithLineage ? FB.faithLineage(faith, state) : [];
    if (faith && !faithLineage.length) faithLineage = [faith];
    return {
      state:state, year:year, culture:culture, profile:period.profile,
      tradition:cultureExists(culture, state) && FB.cultureGroup ? FB.cultureGroup(culture, state) : '',
      faith:faith, faithLineage:faithLineage,
      attire:plain(period.attire) ? period.attire : {},
      traits:Array.isArray(c.traits) ? c.traits : [],
      identity:spec.identity, profession:spec.profession || ''
    };
  }
  function rowInfo(hit, varied) {
    var row = hit && hit.row;
    if (!row) return { link:'generalProfile' };
    var out = { link:row.link };
    if (row.owner !== undefined) out.owner = row.owner;
    if (row.yearMin !== undefined) out.yearMin = row.yearMin;
    if (row.yearMax !== undefined) out.yearMax = row.yearMax;
    if (varied) out.varied = true;
    return out;
  }

  /* Resolves and writes a subject's grooming. Children keep the painter's
     child styles; women and youths keep the painter's beard fields. */
  function resolveGrooming(period, looks, capture) {
    var spec = period.spec, ctx = contextOf(period);
    var sex = spec.female ? 'f' : 'm', id = ctx.identity, keys = [], fields = {};
    var cultureSide = cultureLinks(ctx), faithSide = faithLinks(ctx);
    var faithWins = false;
    if (faithSide.length) {
      var weightOfFaith = faithWeight(ctx, looks);
      faithWins = weightOfFaith >= 1 || unitOf(id, 'look-faith', 0) < weightOfFaith;
    }
    var mixUnit = null;

    function general(field, which) {
      if (field === 'hairStyles') return { value:looks.hairStyles[which], general:true };
      if (field === 'hairTendency') {
        return has(looks.hairTendency, which) && plain(looks.hairTendency[which])
          ? { value:looks.hairTendency[which], general:true } : null;
      }
      if (field === 'beardKinds') return { value:looks.beardKinds.m, general:true };
      if (isTable(looks.beardRoster)) {
        return { value:looks.beardRoster, general:true, row:{ link:'beardRoster' } };
      }
      return { value:looks.beardCuts.m, general:true };
    }
    /* Faith over culture (decision 2), then the culture side, then the
       general look. */
    function choose(field, which) {
      if (faithWins) {
        var fromFaith = firstHit(faithSide, field, which);
        if (fromFaith && fromFaith.value !== null) {
          fromFaith.faith = true;
          return fromFaith;
        }
      }
      var hit = (field === 'hairTendency' ? appearanceTendency(ctx, which) : null) ||
        firstHit(cultureSide, field, which);
      if (hit && hit.value !== null) return hit;
      return general(field, which);
    }
    /* The strong tendency (decision 1): a culture-side table is typical for
       the identities under its typical weight; the rest draw from the union
       of their tradition's profiles for the year. A faith look holds. */
    function vary(hit, field, which) {
      if (!hit || hit.faith || hit.general) return hit;
      var profile = hit.row && hit.row.profile;
      var weight = profile && typeof profile.typical === 'number' ? profile.typical
        : (typeof looks.typical === 'number' ? looks.typical : 1);
      if (weight >= 1) return hit;
      if (mixUnit === null) mixUnit = unitOf(id, 'look-typical', 0);
      if (mixUnit < weight) return hit;
      var pool = poolTable(ctx, looks, field, which);
      if (!pool) return hit;
      return { value:pool, pool:true, row:{ link:'traditionPool', owner:ctx.tradition,
        key:'pool:' + ctx.tradition + ':' + ctx.year } };
    }
    function note(field, hit, varied) {
      fields[field] = rowInfo(hit, varied);
      if (hit && hit.faith) fields[field].fromFaith = true;
      if (hit && !hit.general && hit.row && hit.row.key) keys.push(field + '=' + hit.row.key);
    }

    /* Hair: the drawn style, a newer cut for a bounded minority of adults,
       age, then the tendency claim. */
    var typical = {};
    var hairTypical = choose('hairStyles', sex);
    var hairHit = vary(hairTypical, 'hairStyles', sex);
    typical.hairStyles = hairTypical.value;
    var style, tonsure = looks.tonsureHair;
    if (sex === 'm' && plain(tonsure) && ctx.attire.tonsure && Array.isArray(tonsure.roles) &&
        FB.professionHasRole && FB.professionHasRole(ctx.profession, tonsure.roles)) {
      style = tonsure.style;
    } else {
      style = drawHair(hairHit.value, id, 'wardrobe-hair', 0, sex, looks);
    }
    var newer = hairHit.pool ? null
      : (hairHit.general ? looks.newerCuts : hairHit.row.profile.newerCuts);
    if (spec.adult && plain(newer) && isTable(newer.styles) &&
        !(Array.isArray(newer.keep) && newer.keep.indexOf(style) >= 0) &&
        byteOf(id, 'wardrobe-hair-new', 0) > newer.above) {
      style = drawHair(newer.styles, id, 'wardrobe-hair-new', 1, sex, looks);
    }
    var ages = Array.isArray(looks.hairAges) ? looks.hairAges : [], recede = null;
    ages.forEach(function (rule) {
      if (!plain(rule) || rule.sex !== sex || !(spec.age > rule.above)) return;
      if (recede === null) recede = unitOf(id, 'wardrobe-recede', 0);
      if (recede > rule.roll) style = rule.style;
    });
    var tendHit = choose('hairTendency', sex), tend = tendHit && tendHit.value;
    if (plain(tend) && shapes().known('hair', tend.style) &&
        (tend.sex === undefined || (tend.sex === 'f') === spec.female) &&
        byteOf(id, 'wardrobe-hair', 1) > (Number(tend.above) || 0)) {
      style = tend.style;
    }
    spec.hairStyle = style;
    note('hairStyles', hairHit, !!hairHit.pool);
    if (tendHit) note('hairTendency', tendHit, false);

    /* Beard: kind and cut tables, then the faith attire floor and cuts and
       the role-scoped faith rules. */
    if (sex === 'm' && spec.adult) {
      var kinds = FB.PORTRAIT_BEARD_KINDS || [];
      var kindTypical = choose('beardKinds', 'm'), kindHit = vary(kindTypical, 'beardKinds', 'm');
      var cutTypical = choose('beardCuts', 'm'), cutHit = vary(cutTypical, 'beardCuts', 'm');
      typical.beardKinds = kindTypical.value;
      typical.beardCuts = cutTypical.value;
      var index = kinds.indexOf(drawTable(kindHit.value, byteOf(id, 'identity-beard', 0)));
      if (index < 0) index = Math.max(0, kinds.indexOf(spec.beardKind));
      var floor = 0, ceiling = kinds.length - 1, allowed = null;
      var custom = plain(ctx.attire.beard) ? ctx.attire.beard : null;
      if (custom && isFinite(custom.min)) floor = kindOfAmount(Number(custom.min), looks, kinds);
      if (custom && Array.isArray(custom.cuts) && custom.cuts.length) allowed = custom.cuts;
      var rules = Array.isArray(looks.faithRules) ? looks.faithRules : [];
      rules.forEach(function (rule, at) {
        if (!plain(rule) || ctx.faithLineage.indexOf(rule.faith) < 0 ||
            !Array.isArray(rule.roles) || !plain(rule.beard) ||
            !(FB.professionHasRole && FB.professionHasRole(ctx.profession, rule.roles))) return;
        var beard = rule.beard;
        if (kinds.indexOf(beard.min) >= 0) floor = Math.max(floor, kinds.indexOf(beard.min));
        if (kinds.indexOf(beard.max) >= 0) ceiling = Math.min(ceiling, kinds.indexOf(beard.max));
        if (Array.isArray(beard.cuts) && beard.cuts.length) allowed = beard.cuts;
        keys.push('rule=' + at);
      });
      index = Math.min(Math.max(index, floor), ceiling);
      var cut = drawTable(cutHit.value, byteOf(id, 'identity-beard-cut', 0));
      if (allowed && allowed.indexOf(cut) < 0) {
        cut = allowed[byteOf(id, 'identity-beard-cut', 1) % allowed.length];
      }
      spec.beardKind = kinds[index];
      spec.beardCut = cut;
      if (has(looks.beardAmounts, kinds[index]) &&
          kindOfAmount(Number(spec.beardAmount) || 0, looks, kinds) !== index) {
        spec.beardAmount = looks.beardAmounts[kinds[index]];
      }
      note('beardKinds', kindHit, !!kindHit.pool);
      note('beardCuts', cutHit, !!cutHit.pool);
    }
    if (capture) {
      capture.applied = true;
      capture.culture = ctx.culture;
      capture.tradition = ctx.tradition;
      capture.faith = ctx.faith;
      capture.faithWins = faithWins;
      capture.varied = mixUnit !== null && Object.keys(fields).some(function (field) {
        return !!fields[field].varied;
      });
      capture.fields = fields;
      capture.typical = typical;
      capture.keys = keys.slice();
    }
    return keys;
  }

  var capturing = null;
  /* Called by the look resolver hook in js/portrait.js with the portrait's
     period context. Missing general tables leave the painter's grooming. */
  P.apply = function (period) {
    var looks = looksData(), spec = period && period.spec;
    if (!looks || !spec || spec.child || !generalReady(looks) || !shapes()) return period;
    var keys = resolveGrooming(period, looks, capturing);
    if (keys.length && Array.isArray(period.keys)) Array.prototype.push.apply(period.keys, keys);
    return period;
  };
  /* What the resolver chose for one subject: the look culture, tradition,
     faith, whether the faith look won, the source of each grooming field and
     the typical tables before the strong-tendency mix. Pure; the barber and
     tests read it. */
  P.explain = function (c, year, state, opts) {
    var out = { applied:false };
    var previous = capturing;
    capturing = out;
    try { if (FB.characterLook) FB.characterLook(c, year, state, opts || {}); }
    finally { capturing = previous; }
    return out;
  };
  /* The ordered culture and faith links for a culture, faith and year, for
     later period appearance fields resolved through the same chain. */
  P.chain = function (state, culture, faithId, year) {
    var lineage = faithId && FB.faithLineage ? FB.faithLineage(faithId, state) : [];
    if (faithId && !lineage.length) lineage = [faithId];
    var ctx = { state:state || null, year:Math.floor(Number(year) || 0), culture:culture,
      tradition:cultureExists(culture, state || null) && FB.cultureGroup
        ? FB.cultureGroup(culture, state || null) : '',
      faithLineage:lineage };
    return { culture:cultureLinks(ctx), faith:faithLinks(ctx) };
  };
  P.first = firstHit;
  /* Court latitude by station tier (FBDATA.looks.courtLatitude): the freedom
     a subject at a foreign court has to keep their own dress, 0 to 1. A
     shorter list repeats its last value; no curve returns null. */
  P.courtLatitude = function (tier) {
    var looks = looksData();
    var curve = looks && Array.isArray(looks.courtLatitude) ? looks.courtLatitude : null;
    if (!curve || !curve.length) return null;
    var index = Math.max(0, Math.min(curve.length - 1, Math.round(Number(tier) || 0)));
    return curve[index];
  };

  /* ---------- Validation ----------
     Pure checks of FBDATA.looks, lookCultures, lookTraditions and
     lookFaiths. Returns readable faults; an empty list means valid. */
  P.faults = function (data) {
    data = data || window.FBDATA || {};
    var out = [], kinds = FB.PORTRAIT_BEARD_KINDS || [];
    function bad(path, message) { out.push(path + ' ' + message); }
    function hairStyle(id) {
      return typeof id === 'string' && !!(shapes() && shapes().paints && shapes().paints('hair', id));
    }
    function selectableHair(id) {
      return typeof id === 'string' && !!(shapes() && shapes().known('hair', id));
    }
    function beardCut(id) {
      return typeof id === 'string' && !!(shapes() && shapes().known('beard', id));
    }
    function beardKind(id) {
      return typeof id === 'string' && kinds.indexOf(id) >= 0;
    }
    function bookmarkCulture(id) {
      var bookmarks = plain(data.bookmarks) ? data.bookmarks : {};
      return Object.keys(bookmarks).some(function (key) {
        var def = bookmarks[key];
        if (!plain(def)) return false;
        if (has(def.cultures, id)) return true;
        var revisions = plain(def.revisions) ? def.revisions : {};
        return Object.keys(revisions).some(function (r) {
          return plain(revisions[r]) && has(revisions[r].cultures, id);
        });
      });
    }
    function bookmarkFaith(id) {
      var bookmarks = plain(data.bookmarks) ? data.bookmarks : {};
      return Object.keys(bookmarks).some(function (key) {
        var def = bookmarks[key];
        if (!plain(def)) return false;
        if (has(def.religions, id)) return true;
        var revisions = plain(def.revisions) ? def.revisions : {};
        return Object.keys(revisions).some(function (r) {
          return plain(revisions[r]) && has(revisions[r].religions, id);
        });
      });
    }
    function knownCulture(id) {
      return typeof id === 'string' && (has(data.cultures, id) || bookmarkCulture(id) ||
        cultureExists(id, null));
    }
    function knownFaith(id) {
      return typeof id === 'string' && (has(data.religions, id) || bookmarkFaith(id) ||
        !!(FB.faithExists && FB.faithExists(id, null)));
    }
    function knownTradition(id) {
      return typeof id === 'string' && has(data.cultureTraditions, id);
    }
    function knownRole(role) {
      var careers = plain(data.careers) ? data.careers : {};
      if (typeof role === 'string' && has(FB.CAREER_ROLES, role)) return true;
      return typeof role === 'string' && Object.keys(careers).some(function (key) {
        var def = careers[key];
        return plain(def) && (def.role === role ||
          (Array.isArray(def.roles) && def.roles.indexOf(role) >= 0));
      });
    }
    function unitNumber(value) {
      return typeof value === 'number' && isFinite(value) && value >= 0 && value <= 1;
    }
    function byteThreshold(value) {
      return typeof value === 'number' && Math.floor(value) === value && value >= -1 && value <= 255;
    }
    function tableFault(table, known, noun) {
      var i;
      if (Array.isArray(table)) {
        if (!table.length || table.length > MAX_ROWS) return 'must list 1 to 64 ids.';
        for (i = 0; i < table.length; i++) {
          if (!known(table[i])) return 'names an unknown ' + noun + ' ' + String(table[i]) + '.';
        }
        return '';
      }
      if (!plain(table)) return 'must be a list of ids or an object of id weights.';
      var keys = Object.keys(table);
      if (!keys.length || keys.length > MAX_ROWS) return 'must weigh 1 to 64 ids.';
      for (i = 0; i < keys.length; i++) {
        if (!known(keys[i])) return 'names an unknown ' + noun + ' ' + keys[i] + '.';
        var weight = table[keys[i]];
        if (typeof weight !== 'number' || !isFinite(weight) || weight <= 0) {
          return 'gives ' + keys[i] + ' a weight that is not a positive number.';
        }
      }
      return '';
    }
    function table(value, path, known, noun) {
      var fault = tableFault(value, known, noun);
      if (fault) bad(path, fault);
    }
    function rolesFault(roles) {
      if (!Array.isArray(roles) || !roles.length || roles.length > 16) return 'must list 1 to 16 roles.';
      for (var i = 0; i < roles.length; i++) {
        if (!knownRole(roles[i])) return 'names a role no career has: ' + String(roles[i]) + '.';
      }
      return '';
    }
    function onlyKeys(value, allowed, path) {
      Object.keys(value).forEach(function (key) {
        if (!own.call(allowed, key)) bad(path + '.' + key, 'is not recognized.');
      });
    }
    function perSex(value, path, sexes, allowNull, check) {
      if (value === undefined) return;
      if (!plain(value)) { bad(path, 'must be an object keyed by sex (m, f).'); return; }
      Object.keys(value).forEach(function (sex) {
        var at = path + '.' + sex;
        if (sexes.indexOf(sex) < 0) { bad(at, 'is not a sex this field takes.'); return; }
        if (value[sex] === null) {
          if (!allowNull) bad(at, 'cannot be null in the general look.');
          return;
        }
        check(value[sex], at);
      });
    }
    function tendencyCheck(value, path) {
      if (!plain(value)) { bad(path, 'must be an object with a style.'); return; }
      onlyKeys(value, { style:1, above:1, sex:1 }, path);
      if (!selectableHair(value.style)) bad(path + '.style', 'must name a selectable hair style.');
      if (value.above !== undefined && !byteThreshold(value.above)) {
        bad(path + '.above', 'must be an integer from -1 to 255.');
      }
      if (value.sex !== undefined && SEXES.indexOf(value.sex) < 0) bad(path + '.sex', 'must be m or f.');
    }
    function newerCheck(value, path) {
      if (!plain(value)) { bad(path, 'must be an object.'); return; }
      onlyKeys(value, { above:1, styles:1, keep:1 }, path);
      if (!byteThreshold(value.above)) bad(path + '.above', 'must be an integer from -1 to 255.');
      table(value.styles, path + '.styles', hairStyle, 'hair style');
      if (value.keep !== undefined && (!Array.isArray(value.keep) || value.keep.length > MAX_ROWS ||
          !value.keep.every(hairStyle))) {
        bad(path + '.keep', 'must list known hair styles.');
      }
    }
    /* The grooming fields a profile or the general look may hold. */
    function grooming(holder, path, isGeneral) {
      perSex(holder.hairStyles, path + '.hairStyles', SEXES, !isGeneral, function (v, at) {
        table(v, at, hairStyle, 'hair style');
      });
      if (holder.newerCuts !== undefined) {
        newerCheck(holder.newerCuts, path + '.newerCuts');
        if (!isGeneral && holder.hairStyles === undefined) {
          bad(path + '.newerCuts', 'needs hairStyles in the same profile.');
        }
      }
      perSex(holder.hairTendency, path + '.hairTendency', SEXES, !isGeneral, tendencyCheck);
      perSex(holder.beardKinds, path + '.beardKinds', BEARD_SEXES, !isGeneral, function (v, at) {
        table(v, at, beardKind, 'beard kind');
      });
      perSex(holder.beardCuts, path + '.beardCuts', BEARD_SEXES, !isGeneral, function (v, at) {
        table(v, at, beardCut, 'beard cut');
      });
      if (isGeneral) {
        if (!has(holder.hairStyles, 'm') || !has(holder.hairStyles, 'f')) {
          bad(path + '.hairStyles', 'needs tables for m and f.');
        }
        if (!has(holder.beardKinds, 'm')) bad(path + '.beardKinds', 'needs a table for m.');
        if (!has(holder.beardCuts, 'm')) bad(path + '.beardCuts', 'needs a table for m.');
      }
    }
    function basisCheck(basis, path) {
      if (basis === 'attested') return;
      if (!plain(basis)) {
        bad(path, 'is required: attested, or {from, year, reason} for an approximation.');
        return;
      }
      onlyKeys(basis, { from:1, year:1, reason:1 }, path);
      if (!(knownCulture(basis.from) || knownFaith(basis.from) || knownTradition(basis.from))) {
        bad(path + '.from', 'must name the culture, faith or tradition it follows.');
      }
      if (typeof basis.year !== 'number' || Math.floor(basis.year) !== basis.year) {
        bad(path + '.year', 'must be an integer year.');
      }
      if (typeof basis.reason !== 'string' || !basis.reason.trim() || basis.reason.length > 240) {
        bad(path + '.reason', 'must be a one-line reason of 1 to 240 characters.');
      }
    }
    function profileCheck(profile, path) {
      if (!plain(profile)) { bad(path, 'must be an object.'); return; }
      Object.keys(profile).forEach(function (key) {
        if (own.call(PROFILE_FIELDS, key)) return;
        if (typeof EXTENSIONS.profile[key] === 'function') {
          var fault = EXTENSIONS.profile[key](profile[key], path + '.' + key, data);
          if (fault) bad(path + '.' + key, fault);
          return;
        }
        bad(path + '.' + key, 'is not a recognized profile field.');
      });
      basisCheck(profile.basis, path + '.basis');
      ['yearMin', 'yearMax'].forEach(function (key) {
        var value = profile[key];
        if (value !== undefined && (typeof value !== 'number' || Math.floor(value) !== value)) {
          bad(path + '.' + key, 'must be an integer year.');
        }
      });
      if (typeof profile.yearMin === 'number' && typeof profile.yearMax === 'number' &&
          profile.yearMin > profile.yearMax) {
        bad(path, 'has yearMin after yearMax.');
      }
      if (profile.typical !== undefined && !unitNumber(profile.typical)) {
        bad(path + '.typical', 'must be a number from 0 to 1.');
      }
      grooming(profile, path, false);
    }
    function recordsCheck(records, path, keyKnown, unknownKey, takesLookFrom) {
      if (records === undefined) return;
      if (!plain(records)) { bad(path, 'must be an object keyed by id.'); return; }
      Object.keys(records).forEach(function (id) {
        var record = records[id], at = path + '.' + id;
        if (!keyKnown(id)) bad(at, unknownKey);
        if (!plain(record)) { bad(at, 'must be an object.'); return; }
        onlyKeys(record, RECORD_FIELDS, at);
        if (record.lookFrom !== undefined) {
          if (!takesLookFrom) {
            bad(at + '.lookFrom', 'is read only on culture records.');
          } else if (!Array.isArray(record.lookFrom) || record.lookFrom.length > 16) {
            bad(at + '.lookFrom', 'must list up to 16 cultures.');
          } else {
            var seen = {};
            record.lookFrom.forEach(function (from) {
              if (!knownCulture(from)) bad(at + '.lookFrom', 'names an unknown culture ' + String(from) + '.');
              else if (from === id) bad(at + '.lookFrom', 'names its own culture.');
              else if (seen[from]) bad(at + '.lookFrom', 'names ' + from + ' twice.');
              seen[from] = true;
            });
          }
        }
        if (record.profiles === undefined) return;
        if (!Array.isArray(record.profiles) || record.profiles.length > MAX_ROWS) {
          bad(at + '.profiles', 'must list up to 64 profiles.');
          return;
        }
        record.profiles.forEach(function (profile, i) {
          profileCheck(profile, at + '.profiles[' + i + ']');
        });
        var spans = record.profiles.filter(plain).map(yearBounds).sort(function (a, b) {
          return a.lo - b.lo;
        });
        for (var i = 1; i < spans.length; i++) {
          if (spans[i].lo <= spans[i - 1].hi) {
            bad(at + '.profiles', 'has overlapping year ranges.');
            break;
          }
        }
      });
    }
    /* Fields of FBDATA.looks beyond the general grooming tables. */
    var LOOK_FIELDS = {
      hairStyles:null, newerCuts:null, hairTendency:null, beardKinds:null, beardCuts:null,
      typical:function (value, path) {
        if (!unitNumber(value)) bad(path, 'must be a number from 0 to 1.');
      },
      faithWeight:function (value, path) {
        if (!unitNumber(value)) bad(path, 'must be a number from 0 to 1.');
      },
      traitWeights:function (value, path) {
        if (!plain(value)) { bad(path, 'must be an object keyed by trait.'); return; }
        Object.keys(value).forEach(function (trait) {
          var at = path + '.' + trait, entry = value[trait];
          if (!has(data.traits, trait)) bad(at, 'names an unknown trait.');
          if (!plain(entry)) { bad(at, 'must be an object of weights.'); return; }
          onlyKeys(entry, { faith:1 }, at);
          if (entry.faith !== undefined && !(typeof entry.faith === 'number' &&
              isFinite(entry.faith) && entry.faith >= -1 && entry.faith <= 1)) {
            bad(at + '.faith', 'must be a number from -1 to 1.');
          }
        });
      },
      hairAges:function (value, path) {
        if (!Array.isArray(value) || value.length > 8) { bad(path, 'must list up to 8 rules.'); return; }
        value.forEach(function (rule, i) {
          var at = path + '[' + i + ']';
          if (!plain(rule)) { bad(at, 'must be an object.'); return; }
          onlyKeys(rule, { sex:1, above:1, roll:1, style:1 }, at);
          if (SEXES.indexOf(rule.sex) < 0) bad(at + '.sex', 'must be m or f.');
          if (typeof rule.above !== 'number' || !isFinite(rule.above) || rule.above < 0) {
            bad(at + '.above', 'must be an age of 0 or more.');
          }
          if (!unitNumber(rule.roll)) bad(at + '.roll', 'must be a number from 0 to 1.');
          if (!hairStyle(rule.style)) bad(at + '.style', 'must name a hair style the painter draws.');
        });
      },
      tonsureHair:function (value, path) {
        if (!plain(value)) { bad(path, 'must be an object.'); return; }
        onlyKeys(value, { roles:1, style:1 }, path);
        var fault = rolesFault(value.roles);
        if (fault) bad(path + '.roles', fault);
        if (!hairStyle(value.style)) bad(path + '.style', 'must name a hair style the painter draws.');
      },
      beardAmounts:function (value, path) {
        if (!plain(value)) { bad(path, 'must be an object keyed by beard kind.'); return; }
        Object.keys(value).forEach(function (kind) {
          if (!beardKind(kind)) bad(path + '.' + kind, 'is not a beard kind.');
        });
        var last = -Infinity;
        kinds.forEach(function (kind) {
          var amount = value[kind];
          if (!unitNumber(amount)) { bad(path + '.' + kind, 'must be a number from 0 to 1.'); return; }
          if (amount < last) bad(path + '.' + kind, 'must not be below the previous kind.');
          last = amount;
        });
      },
      baseCultures:function (value, path) {
        recordsCheck(value, path, knownCulture, 'names an unknown culture.', true);
      },
      beardRoster:function (value, path) {
        table(value, path, beardCut, 'beard cut');
      },
      hairSex:function (value, path) {
        if (!plain(value)) { bad(path, 'must be an object keyed by hair style.'); return; }
        Object.keys(value).forEach(function (style) {
          var at = path + '.' + style, sexes = value[style];
          if (!hairStyle(style)) bad(at, 'is not a hair style the painter draws.');
          if (!Array.isArray(sexes) || !sexes.length || sexes.length > 2 ||
              !sexes.every(function (sex, i) {
                return SEXES.indexOf(sex) >= 0 && sexes.indexOf(sex) === i;
              })) {
            bad(at, 'must list the sexes that wear it (m, f).');
          }
        });
      },
      faithRules:function (value, path) {
        if (!Array.isArray(value) || value.length > MAX_ROWS) { bad(path, 'must list up to 64 rules.'); return; }
        value.forEach(function (rule, i) {
          var at = path + '[' + i + ']';
          if (!plain(rule)) { bad(at, 'must be an object.'); return; }
          onlyKeys(rule, { faith:1, roles:1, beard:1 }, at);
          if (!knownFaith(rule.faith)) bad(at + '.faith', 'must name a known faith.');
          var fault = rolesFault(rule.roles);
          if (fault) bad(at + '.roles', fault);
          var beard = rule.beard;
          if (!plain(beard)) { bad(at + '.beard', 'must be an object of min, max or cuts.'); return; }
          onlyKeys(beard, { min:1, max:1, cuts:1 }, at + '.beard');
          if (beard.min !== undefined && !beardKind(beard.min)) bad(at + '.beard.min', 'must name a beard kind.');
          if (beard.max !== undefined && !beardKind(beard.max)) bad(at + '.beard.max', 'must name a beard kind.');
          if (beardKind(beard.min) && beardKind(beard.max) &&
              kinds.indexOf(beard.min) > kinds.indexOf(beard.max)) {
            bad(at + '.beard', 'has a floor above its ceiling.');
          }
          if (beard.cuts !== undefined) {
            if (!Array.isArray(beard.cuts)) bad(at + '.beard.cuts', 'must list beard cuts.');
            else table(beard.cuts, at + '.beard.cuts', beardCut, 'beard cut');
          }
          if (beard.min === undefined && beard.max === undefined && beard.cuts === undefined) {
            bad(at + '.beard', 'must set min, max or cuts.');
          }
        });
      },
      courtLatitude:function (value, path) {
        if (!Array.isArray(value) || !value.length || value.length > 8 || !value.every(unitNumber)) {
          bad(path, 'must list 1 to 8 numbers from 0 to 1, one per station tier.');
        }
      }
    };

    var looks = data.looks;
    if (looks !== undefined) {
      if (!plain(looks)) {
        bad('looks', 'must be an object.');
      } else {
        Object.keys(looks).forEach(function (key) {
          var path = 'looks.' + key;
          if (own.call(LOOK_FIELDS, key)) {
            if (LOOK_FIELDS[key]) LOOK_FIELDS[key](looks[key], path);
            return;
          }
          if (typeof EXTENSIONS.looks[key] === 'function') {
            var fault = EXTENSIONS.looks[key](looks[key], path, data);
            if (fault) bad(path, fault);
            return;
          }
          bad(path, 'is not a recognized look field.');
        });
        grooming(looks, 'looks', true);
      }
    }
    recordsCheck(data.lookCultures, 'lookCultures', knownCulture, 'names an unknown culture.', true);
    recordsCheck(data.lookTraditions, 'lookTraditions', knownTradition, 'names an unknown tradition.', false);
    recordsCheck(data.lookFaiths, 'lookFaiths', knownFaith, 'names an unknown faith.', false);

    /* lookFrom cycles across the culture records the resolver reads. */
    var regional = plain(data.lookCultures) ? data.lookCultures : {};
    var base = plain(looks) && plain(looks.baseCultures) ? looks.baseCultures : {};
    function recordOf(id) {
      if (own.call(regional, id) && plain(regional[id])) return regional[id];
      return own.call(base, id) && plain(base[id]) ? base[id] : null;
    }
    var color = Object.create(null), cycle = '';
    function visit(id, trail) {
      if (cycle) return;
      if (color[id] === 2) return;
      if (color[id] === 1) { cycle = trail.concat([id]).join(' > '); return; }
      color[id] = 1;
      var record = recordOf(id);
      var from = record && Array.isArray(record.lookFrom) ? record.lookFrom : [];
      for (var i = 0; i < from.length && !cycle; i++) {
        if (typeof from[i] === 'string') visit(from[i], trail.concat([id]));
      }
      color[id] = 2;
    }
    Object.keys(regional).concat(Object.keys(base)).forEach(function (id) { visit(id, []); });
    if (cycle) bad('lookCultures', 'lookFrom forms a cycle: ' + cycle + '.');
    return out;
  };
})();
