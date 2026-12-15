/* Story registry. A story is a registered module with one lifecycle and one
   shared presentation. World stories attach when the campaign's bookmark
   lists them in `stories`; player tracks attach when the chosen start
   scenario lists them in `tracks`. Each attached story keeps one saved
   record at state.stories[id]. Engine code calls only this registry, never
   a story by name, and stories register at load time only. */
(function () {
  'use strict';
  var registry = [], byId = {}, types = {}, typeFiles = {}, validators = {}, sealed = false;
  var typeStorylines = {};
  var nativeStories = [], typesSealed = false;
  var KINDS = { world:true, track:true };
  var HOOKS = ['appliesTo', 'init', 'day', 'season', 'year', 'title', 'intro',
    'status', 'choices', 'quote', 'blocker', 'review', 'reviewFacts', 'apply',
    'validate', 'migrate', 'restore', 'foundRevolt', 'appliesToBookmark', 'observe', 'people',
    'validatesBookmarkReference'];
  function own(o, key) {
    return !!o && Object.prototype.hasOwnProperty.call(o, key);
  }
  function isStoryline(story) {
    return !!(story && story.kind === 'track' &&
      (!story.declaration || typeStorylines[story.declaration.type] !== false));
  }
  function record(s, id) {
    return s && s.stories && own(s.stories, id) ? s.stories[id] : null;
  }
  /* At world creation a story draws its cast on its own stream, so adding or
     changing one story never moves the people of another. */
  function initialRecord(s, story) {
    return s.turn === 0 ? FB.withSeed(FB.creationScope(s, 'story|' + story.id), function () {
      return story.init(s);
    }) : story.init(s);
  }
  function attachedList(s) {
    if (!s || !s.stories) return [];
    return registry.filter(function (story) { return !!record(s, story.id); });
  }
  function run(s, hook) {
    var list = attachedList(s);
    for (var i = 0; i < list.length; i++) {
      if (list[i][hook]) list[i][hook](s, record(s, list[i].id));
      if (hook !== 'restore') observe(s, list[i].id);
    }
  }
  // Observers consume committed facts, including boundaries inside a source
  // dispatch. Restore deliberately never delivers new household opportunities.
  function observe(s, sourceId) {
    attachedList(s).forEach(function (story) {
      if (story.observe) story.observe(s, record(s, story.id), sourceId);
    });
  }

  function plain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function pathValue(row, path) {
    return path.split('.').reduce(function (value, key) {
      return value && own(value, key) ? value[key] : null;
    }, row);
  }
  function referenceValid(ref, def) {
    if (typeof ref === 'string') return !!ref;
    if (!plain(ref)) return false;
    var kind = ref.kind || (ref.storyId ? 'story' : null), keys;
    if (kind === 'realm_ruler') keys = ['kind','realmId'];
    else if (kind === 'story') keys = ['kind','storyId','field'];
    else if (kind === 'opening_actor') keys = ['kind','actorId'];
    else if (kind === 'region') keys = ['kind','regionId'];
    else if (kind === 'provinces') keys = ['kind','provinceIds'];
    else return false;
    if (Object.keys(ref).some(function (key) { return keys.indexOf(key) < 0; })) return false;
    if (kind === 'story') return typeof ref.storyId === 'string' &&
      Array.isArray(def.requires) && def.requires.indexOf(ref.storyId) >= 0 && typeof ref.field === 'string' &&
      /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)*$/.test(ref.field);
    if (kind === 'provinces') return Array.isArray(ref.provinceIds) && !!ref.provinceIds.length &&
      ref.provinceIds.every(function (id, i) { return typeof id === 'string' && !!id && ref.provinceIds.indexOf(id) === i; });
    return typeof ref[keys[1]] === 'string' && !!ref[keys[1]];
  }
  function resolve(s, ref) {
    if (typeof ref === 'string') return ref;
    if (!ref) return null;
    var kind = ref.kind || (ref.storyId ? 'story' : null);
    if (kind === 'story') return pathValue(record(s, ref.storyId), ref.field);
    if (kind === 'realm_ruler') {
      var person = FB.stories.ruler(s, ref.realmId);
      return person && person.id || null;
    }
    if (kind === 'opening_actor') {
      var person = FB.bookmarkActor(s, ref.actorId);
      return person && person.id || null;
    }
    if (kind === 'provinces') return ref.provinceIds.slice();
    if (kind === 'region') {
      var bm = FB.campaignBookmark(s), region = bm.storyRegions && bm.storyRegions[ref.regionId];
      if (!region) return [];
      return (bm.provinces || []).filter(function (p) {
        return !p.wasteland && (region.provinceIds ? region.provinceIds.indexOf(p.id) >= 0 :
          (region.duchies || []).indexOf(p.duchy) >= 0);
      }).map(function (p) { return p.id; }).sort();
    }
    return null;
  }
  function declarationFaults(def, bm, attached, context) {
    var lookup = context || FB.stories;
    var errors = [];
    function bad(detail) { errors.push('story ' + String(def && def.id) + ': ' + detail); }
    if (!plain(def) || !own(types, def.type)) { bad('unknown story type'); return errors; }
    // During compilation this story is not registered yet, so there is no
    // position to compare and no reason to copy the growing registry.
    var entries = Array.isArray(def.requires) && def.requires.length && lookup.get(def.id) ? lookup.list() : null;
    if ((def.firstYear !== undefined || def.lastYear !== undefined) && (!Number.isInteger(def.firstYear) || !Number.isInteger(def.lastYear) ||
        def.firstYear <= 0 || def.lastYear < def.firstYear)) bad('invalid date window');
    function date(d) { return plain(d) && Number.isInteger(d.year) && d.year > 0 &&
      Number.isInteger(d.season) && d.season >= 0 && d.season < 4 &&
      Number.isInteger(d.day) && d.day >= 1 && d.day <= 90; }
    function day(d) { return d.year * 360 + d.season * 90 + d.day; }
    if ((def.firstDate !== undefined || def.lastDate !== undefined) && (!date(def.firstDate) || !date(def.lastDate) ||
        day(def.lastDate) < day(def.firstDate))) bad('invalid date window');
    if (def.requires !== undefined && (!Array.isArray(def.requires) || def.requires.some(function (id, i) {
      return typeof id !== 'string' || id === def.id || def.requires.indexOf(id) !== i ||
        !lookup.get(id) || attached && attached.indexOf(id) < 0 ||
        lookup.get(def.id) && entries.indexOf(lookup.get(id)) >= entries.indexOf(lookup.get(def.id));
    }))) bad('unreachable requires');
    function walk(row) {
      if (!row || typeof row !== 'object') return;
      if (Array.isArray(row)) { row.forEach(walk); return; }
      if (row.kind === 'realm_ruler' || row.kind === 'story' || row.kind === 'opening_actor' ||
          row.kind === 'region' || row.kind === 'provinces' || row.storyId && row.field) {
        if (!referenceValid(row, def)) { bad('invalid reference'); return; }
        if (bm) {
          if (row.kind === 'realm_ruler' && !(bm.realms || []).some(function (r) { return r.id === row.realmId; })) bad('unresolved ruler reference');
          if (row.kind === 'opening_actor' && !own(bm.opening && bm.opening.actors, row.actorId)) bad('unresolved opening actor reference');
          if (row.kind === 'region' && !own(bm.storyRegions, row.regionId)) bad('unresolved region reference');
          if (row.kind === 'provinces' && row.provinceIds.some(function (id) {
            return !(bm.provinces || []).some(function (p) { return p.id === id && !p.wasteland; });
          })) bad('unresolved province reference');
        }
        if (row.storyId) {
          var parent = lookup.get(row.storyId);
          if (!parent || parent.fields && parent.fields.indexOf(row.field) < 0) bad('unresolved story field reference');
        }
        return;
      }
      Object.keys(row).forEach(function (key) { if (key !== 'news') walk(row[key]); });
    }
    walk(def);
    if (bm) {
      (Array.isArray(def.regions) ? def.regions : []).forEach(function (region) {
        if (!plain(region)) return;
        var grant = region.grant;
        var titles = grant && { duchy:bm.duchies, kingdom:bm.kingdoms, empire:bm.empires }[grant.titleKind];
        var knownTitle = grant && (grant.titleKind === 'county' ? (bm.provinces || []).some(function (p) {
          return p.id === grant.titleId && !p.wasteland;
        }) : !!FB.titleIds.resolve(grant.titleKind, grant.titleId, titles));
        if (grant && (!(bm.provinces || []).some(function (p) { return p.id === grant.capital && !p.wasteland; }) ||
            !knownTitle)) bad('unresolved regional grant');
        if (region.titleId && !FB.titleIds.resolve('kingdom', region.titleId, bm.kingdoms)) bad('unresolved regional title');
      });
    }
    if (validators[def.type]) {
      try { validators[def.type](def, lookup, bm); } catch (error) { bad(error.message); }
    }
    return errors;
  }
  function validateModule(def, context) {
    if (!def || typeof def.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(def.id))
      throw new Error('A story needs a lowercase slug id.');
    if (context.get(def.id)) throw new Error('Duplicate story ' + def.id + '.');
    if (!own(KINDS, def.kind) || typeof def.init !== 'function')
      throw new Error('Story ' + def.id + ' needs a kind and init hook.');
    HOOKS.forEach(function (hook) {
      if (def[hook] !== undefined && typeof def[hook] !== 'function')
        throw new Error('Story ' + def.id + ' hook ' + hook + ' must be a function.');
    });
    if (def.requires !== undefined && (!Array.isArray(def.requires) ||
        def.requires.some(function (id) { return !context.get(id); })))
      throw new Error('Story ' + def.id + ' requires a story registered before it.');
  }

  /* Factories build detached products. Their context resolves dependencies in
     this candidate, never by temporarily replacing the live registry. */
  function compile(table) {
    if (!plain(table)) throw new Error('Mod data storyInstances must be an object keyed by id.');
    table = JSON.parse(JSON.stringify(table));
    var ordered = [], index = Object.create(null), visiting = Object.create(null);
    var natives = Object.create(null), ids = Object.keys(table);
    var anchors = {registrationBefore:Object.create(null), registrationAfter:Object.create(null)};
    if (ids.length > 2048) throw new Error('storyInstances exceeds the 2048 instance limit.');
    var context = {
      get:function (id) { return own(index, id) ? index[id] : null; },
      list:function () { return ordered.slice(); },
      isStoryline:function (id) { return isStoryline(context.get(id)); },
      definitionFaults:function (def, bm, attached) { return declarationFaults(def, bm, attached, context); }
    };
    nativeStories.forEach(function (story) { natives[story.id] = story; });
    ids.forEach(function (id) {
      var d = table[id], path = 'storyInstances.' + id;
      if (!plain(d) || d.id !== id || !/^[a-z][a-z0-9_]*$/.test(id) || own(natives, id))
        throw new Error('Invalid or duplicate ' + path + '.');
      if (!own(types, d.type)) throw new Error(path + ': unknown story type.');
      if (d.requires !== undefined && (!Array.isArray(d.requires) || d.requires.length > 32 || d.requires.some(function (ref, i) {
        return typeof ref !== 'string' || ref === id || d.requires.indexOf(ref) !== i || !own(table, ref) && !own(natives, ref);
      }))) throw new Error(path + ': unreachable requires.');
      ['registrationBefore','registrationAfter'].forEach(function (key) {
        if (d[key] !== undefined && (typeof d[key] !== 'string' || d[key] === id || !own(table, d[key]) && !own(natives, d[key])))
          throw new Error(path + '.' + key + ': unknown or cyclic registration anchor.');
        if (d[key] !== undefined) {
          var group = anchors[key][d[key]] || (anchors[key][d[key]] = []);
          group.push(id);
        }
      });
      if (d.registrationBefore && d.registrationAfter) throw new Error(path + ': choose one registration anchor.');
      if (d.news !== undefined) {
        if (!plain(d.news)) throw new Error(path + '.news must be an object.');
        Object.keys(d.news).forEach(function (key) {
          var message = d.news[key];
          if (!plain(message) || !/^(?:news|fx|legend|event)\.[a-z0-9_.-]+$/.test(message.key) || typeof message.text !== 'string')
            throw new Error(path + '.news.' + key + ': invalid message.');
        });
      }
    });
    function add(id, native) {
      if (visiting[id]) throw new Error('Cyclic story registration anchor: ' + id + '.');
      visiting[id] = true;
      batch(id, 'registrationBefore', false);
      var d = table[id], story = native;
      if (!native) {
        var faults = declarationFaults(d, null, null, context);
        if (faults.length) throw new Error('storyInstances.' + id + ': ' + faults.join('\n'));
        story = types[d.type](d, context);
        story.declaration = d;
      }
      validateModule(story, context);
      ordered.push(story); index[id] = story;
      batch(id, 'registrationAfter', false);
      delete visiting[id];
    }
    function batch(anchor, placement, final) {
      // Preserve declaration order without rescanning every unrelated story
      // twice for each dependency visited by the compiler.
      var candidates = final ? ids : anchors[placement][anchor] || [];
      var pending = candidates.filter(function (id) { return !own(index, id); });
      while (pending.length) {
        var ready = [];
        pending.forEach(function (id) {
          if (own(index, id)) { ready.push(id); return; }
          var d = table[id];
          if (final && [d.registrationBefore,d.registrationAfter].some(function (ref) {
            return ref && !own(index, ref);
          })) return;
          if ((d.requires || []).every(function (ref) { return own(index, ref); })) {
            add(id); ready.push(id);
          }
        });
        if (!ready.length) throw new Error('Unreachable story instance dependencies or anchors: ' + pending.join(', ') + '.');
        pending = pending.filter(function (id) { return ready.indexOf(id) < 0; });
      }
    }
    nativeStories.forEach(function (story) { add(story.id, story); });
    batch(null, null, true);
    return context;
  }

  function publish(candidate, messageIds) {
    var next = candidate.list(), nextIndex = Object.create(null);
    next.forEach(function (story) { nextIndex[story.id] = story; });
    var english = FB.englishMessages(), priorEnglish = Object.assign({}, english);
    try {
      next.forEach(function (story) {
        if (messageIds && messageIds.indexOf(story.id) < 0) return;
        var news = story.declaration && story.declaration.news || {};
        Object.keys(news).forEach(function (key) {
          var row = news[key], prior = english[row.key];
          if (messageIds && prior && prior.text === row.text && prior.forms === undefined) return;
          FB.registerMessage(row.key, {text:row.text});
        });
      });
    } catch (error) {
      Object.keys(english).forEach(function (key) { delete english[key]; });
      Object.keys(priorEnglish).forEach(function (key) { english[key] = priorEnglish[key]; });
      throw error;
    }
    registry = next; byId = nextIndex;
  }

  /* Deeds placement. FBDATA.storyPlacements maps story types, and optionally
     single story ids, to the Deeds sections that own their kind of decision.
     Resolution is pure: it reads current statuses, choice lists and the
     section registry, and it stores nothing in the campaign. */
  var PLACEMENT_FIELDS = ['section', 'fallback', 'actionTypeSection', 'icon', 'followStoryline', 'guide'];
  function placementFaults(table, sections) {
    var errors = [], deedSections = Object.create(null);
    (Array.isArray(sections) ? sections : []).forEach(function (section) {
      if (plain(section) && section.type === 'deeds' && typeof section.id === 'string') deedSections[section.id] = section;
    });
    function section(id, layouts, path) {
      var row = typeof id === 'string' && own(deedSections, id) ? deedSections[id] : null;
      if (!row || layouts.indexOf(row.layout) < 0)
        errors.push(path + ' must name a deeds section in the ' + layouts.join(' or ') + ' layout.');
    }
    function record(row, path, companion) {
      if (!plain(row)) { errors.push(path + ' must be an object.'); return; }
      Object.keys(row).forEach(function (key) {
        if (PLACEMENT_FIELDS.indexOf(key) < 0 || key === 'followStoryline' && !companion)
          errors.push(path + '.' + key + ' is not recognized.');
      });
      section(row.section, ['theme', 'both'], path + '.section');
      if (row.fallback !== undefined) {
        if (!Array.isArray(row.fallback) || row.fallback.length > 8) errors.push(path + '.fallback must list at most eight sections.');
        else row.fallback.forEach(function (id, i) {
          if (row.fallback.indexOf(id) !== i || id === row.section) errors.push(path + '.fallback repeats a section.');
          section(id, ['theme', 'both'], path + '.fallback.' + i);
        });
      }
      if (row.actionTypeSection !== undefined) section(row.actionTypeSection, ['action-type', 'both'], path + '.actionTypeSection');
      if (row.icon !== undefined && (typeof row.icon !== 'string' || !row.icon.trim() || row.icon.length > 8))
        errors.push(path + '.icon must be a short non-empty string.');
      if (row.followStoryline !== undefined && typeof row.followStoryline !== 'boolean')
        errors.push(path + '.followStoryline must be a boolean.');
      if (row.guide !== undefined && (typeof row.guide !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(row.guide)))
        errors.push(path + '.guide must name a Guide entry id.');
    }
    if (!plain(table)) return ['storyPlacements must be an object.'];
    Object.keys(table).forEach(function (key) {
      if (['affairs', 'types', 'stories'].indexOf(key) < 0) errors.push('storyPlacements.' + key + ' is not recognized.');
    });
    record(table.affairs, 'storyPlacements.affairs', false);
    if (!plain(table.types)) errors.push('storyPlacements.types must be an object keyed by story type.');
    else Object.keys(table.types).forEach(function (type) {
      if (!own(types, type)) errors.push('storyPlacements.types.' + type + ' names no registered story type.');
      record(table.types[type], 'storyPlacements.types.' + type, true);
    });
    if (table.stories !== undefined && !plain(table.stories)) errors.push('storyPlacements.stories must be an object keyed by story id.');
    else {
      var ids = Object.keys(table.stories || {});
      if (ids.length > 2048) errors.push('storyPlacements.stories exceeds 2048 entries.');
      else ids.forEach(function (id) {
        if (!/^[a-z][a-z0-9_]*$/.test(id)) errors.push('storyPlacements.stories.' + id + ' needs a story id.');
        record(table.stories[id], 'storyPlacements.stories.' + id, true);
      });
    }
    return errors;
  }
  // Mods replace affairs and merge single type or story records by key.
  function mergePlacements(base, additions) {
    if (!plain(additions)) return additions;
    var out = { affairs:base && base.affairs,
      types:Object.assign({}, base && base.types), stories:Object.assign({}, base && base.stories) };
    Object.keys(additions).forEach(function (key) {
      if ((key === 'types' || key === 'stories') && plain(additions[key])) Object.assign(out[key], additions[key]);
      else out[key] = additions[key];
    });
    return out;
  }
  function placementRow(story) {
    var table = FBDATA.storyPlacements || {};
    if (plain(table.stories) && own(table.stories, story.id)) return table.stories[story.id];
    var type = story.declaration && story.declaration.type;
    return type && plain(table.types) && own(table.types, type) ? table.types[type] : null;
  }
  /* The Guide entry a story sheet links to: the story's own placement
     record, else its type's, else the affairs record's (the general entry
     on stories). An id the Guide does not offer opens the Guide itself. */
  function storyGuideEntry(story) {
    var row = placementRow(story), table = FBDATA.storyPlacements || {};
    if (row && typeof row.guide === 'string') return row.guide;
    return plain(table.affairs) && typeof table.affairs.guide === 'string' ? table.affairs.guide : '';
  }
  function placedSection(row, layout, available, order) {
    var candidates = row ? [row.section].concat(row.fallback || []) : [];
    for (var i = 0; i < candidates.length; i++) {
      var id = FB.deeds.sectionForAction({ section:candidates[i],
        actionTypeSection:row.actionTypeSection, flow:'choices' }, layout);
      if (own(available, id)) return id;
    }
    var fallback = FB.deeds.sectionForAction({ flow:'choices' }, layout);
    return own(available, fallback) ? fallback : order[0] || null;
  }
  // A world story with no choice to make is status about others: an affair.
  function storyEntries(s) {
    return FB.stories.cards(s).map(function (card) {
      var story = FB.stories.get(card.id);
      return { id:card.id, kind:card.kind, title:card.title,
        stage:card.stage && card.stage !== card.title ? card.stage : '',
        progress:card.progress, decision:FB.stories.choices(s, card.id).length > 0,
        storyline:isStoryline(story), row:placementRow(story) };
    });
  }
  function placements(s, layout, sectionIds) {
    var available = Object.create(null), order = (sectionIds || []).slice();
    order.forEach(function (id) { available[id] = true; });
    var table = FBDATA.storyPlacements || {};
    var out = { sections:{}, affairs:[], affairsSection:null }, placed = [], companions = [];
    var storylineSection = null;
    storyEntries(s).forEach(function (entry, index) {
      entry.index = index;
      entry.icon = entry.row && entry.row.icon || '📖';
      if (entry.kind === 'world' && !entry.decision) { out.affairs.push(entry); return; }
      if (entry.row && entry.row.followStoryline) { companions.push(entry); return; }
      entry.section = placedSection(entry.row, layout, available, order);
      if (entry.storyline && !storylineSection) storylineSection = entry.section;
      placed.push(entry);
    });
    companions.forEach(function (entry) {
      entry.section = storylineSection || placedSection(entry.row, layout, available, order);
      placed.push(entry);
    });
    // Storylines lead their section, then companion tracks, then world stories.
    function rank(entry) { return entry.storyline ? 0 : entry.kind === 'track' ? 1 : 2; }
    placed.sort(function (a, b) { return rank(a) - rank(b) || a.index - b.index; });
    placed.forEach(function (entry) {
      if (!entry.section) return;
      (out.sections[entry.section] = out.sections[entry.section] || []).push(entry);
    });
    if (out.affairs.length) out.affairsSection = placedSection(table.affairs, layout, available, order);
    return out;
  }

  FB.stories = {
    /* Trusted classic scripts register reusable factories before boot seals
       the registry. Definitions contain data, not executable save fields. */
    registerType:function (id, factory, file, validator, options) {
      if (typesSealed) throw new Error('Story types register at load time only.');
      if (!/^[a-z][a-z0-9_]*$/.test(id) || own(types, id) || typeof factory !== 'function')
        throw new Error('Invalid or duplicate story type ' + id + '.');
      types[id] = factory;
      typeFiles[id] = file;
      validators[id] = validator;
      typeStorylines[id] = !(options && options.storyline === false);
    },
    registerData:function (def) {
      if (sealed) throw new Error('Stories register at load time only.');
      if (!def || !own(types, def.type)) throw new Error('Unknown story type.');
      var table = Object.assign({}, FBDATA.storyInstances || {});
      if (own(table, def.id)) throw new Error('Duplicate story ' + def.id + '.');
      table[def.id] = def;
      var candidate = compile(table);
      FBDATA.storyInstances = table; publish(candidate);
      return byId[def.id];
    },
    /* Native adapters are trusted scripts, never JSON content. */
    register:function (def) {
      if (sealed) throw new Error('Stories register at load time only: ' + String(def && def.id) + '.');
      validateModule(def, FB.stories);
      nativeStories.push(def);
      registry.push(def); byId[def.id] = def;
      return def;
    },
    compile:compile,
    publish:publish,
    load:function () { publish(compile(FBDATA.storyInstances || {})); },
    sealTypes:function () { typesSealed = true; },
    seal:function () { sealed = true; typesSealed = true; },
    typeFiles:function () { return Object.assign({}, typeFiles); },
    definitionFaults:declarationFaults,
    referenceValid:referenceValid,
    resolve:resolve,
    ruler:function (s, rid) {
      rid = FB.startRealmId(s, rid);
      return rid === 'player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s, rid);
    },
    definition:function (s, def) { return FB.startRealmDefinition(s, def); },
    get:function (id) {
      return typeof id === 'string' && own(byId, id) ? byId[id] : null;
    },
    isStoryline:function (id) { return isStoryline(FB.stories.get(id)); },
    list:function () { return registry.slice(); },
    record:record,
    observe:observe,
    attached:function (s) {
      return attachedList(s).map(function (story) { return story.id; });
    },
    /* Legacy campaigns have only their saved records as opt-in evidence.
       Current catalogue additions must never become restore requirements. */
    originalAttachments:function (s, kind) {
      var original = s.start && s.start.storyAttachments;
      return original ? (kind === 'world' ? original.world : original.tracks).slice() :
        attachedList(s).filter(function (story) { return story.kind === kind; }).map(function (story) { return story.id; });
    },
    validateAttachments:function (s) {
      var original = s.start && s.start.storyAttachments;
      if (original === undefined) return true;
      function need(ok) { if (!ok) throw new Error(FB.T('Invalid v4 save field at {path}.',
        {path:'state.start.storyAttachments'})); }
      need(plain(original) && Object.keys(original).length === 3 && original.schema === 1 &&
        Object.keys(original).every(function (key) { return ['schema','world','tracks'].indexOf(key) >= 0; }));
      var seen = Object.create(null);
      ['world','track'].forEach(function (kind) {
        var ids = kind === 'world' ? original.world : original.tracks;
        need(Array.isArray(ids) && ids.length <= 512);
        ids.forEach(function (id) {
          need(typeof id === 'string' && id.length > 0 && id.length <= 200 && !seen[id] &&
            own(byId,id) && byId[id].kind === kind && !!record(s,id));
          seen[id] = true;
        });
      });
      return true;
    },
    /* Campaign creation. World stories listed by the bookmark attach first in
       registration order, then the scenario's tracks. A story attaches only
       when every required story is attached, appliesTo agrees and init
       returns its record. A campaign with no story gets no state.stories. */
    start:function (s, options) {
      var bookmark = FB.campaignBookmark(s);
      var world = bookmark && Array.isArray(bookmark.stories) ? bookmark.stories : [];
      var tracks = options && Array.isArray(options.tracks) ? options.tracks : [];
      var added = [];
      for (var i = 0; i < registry.length; i++) {
        var story = registry[i];
        var wanted = story.kind === 'world' ? world : tracks;
        if (wanted.indexOf(story.id) < 0 || record(s, story.id)) continue;
        if ((story.requires || []).some(function (id) { return !record(s, id); })) continue;
        if (story.appliesTo && !story.appliesTo(s)) continue;
        var created = initialRecord(s, story);
        if (!created || typeof created !== 'object' || Array.isArray(created)) continue;
        if (!s.stories) s.stories = {};
        s.stories[story.id] = created;
        added.push(story.id);
      }
      // Only the final fresh creation call seals the original successful set.
      // Earlier world-only creation calls and all restore paths leave it alone.
      if (options && options.sealAttachments && s.turn === 0 && s.start && !own(s.start,'storyAttachments')) {
        s.start.storyAttachments = {schema:1,
          world:attachedList(s).filter(function (story) { return story.kind === 'world'; }).map(function (story) { return story.id; }),
          tracks:attachedList(s).filter(function (story) { return story.kind === 'track'; }).map(function (story) { return story.id; })};
      }
      return added;
    },
    day:function (s) { run(s, 'day'); },
    season:function (s) { run(s, 'season'); },
    year:function (s) {
      run(s, 'year');
      // Dated uprisings follow the stories, which keep the events they script.
      if (FB.historicalUprisingsYear) FB.historicalUprisingsYear(s);
    },
    restore:function (s) { run(s, 'restore'); },
    /* Called only by the revolt settlement after actual rebel occupation.
       The first attached story accepting this component owns its foundation;
       otherwise the ordinary unnamed independent realm is created. */
    foundRevolt:function (s, group, counties) {
      var list = attachedList(s);
      for (var i = 0; i < list.length; i++) {
        if (!list[i].foundRevolt) continue;
        var realm = list[i].foundRevolt(s, record(s, list[i].id), group, counties);
        if (realm) return realm;
      }
      // Then the foundation a historical uprising behind this revolt names.
      return FB.foundUprisingPolity ? FB.foundUprisingPolity(s, group, counties) : null;
    },
    /* Save migration on the detached copy, before validation. */
    migrate:function (state) {
      for (var i = 0; i < registry.length; i++) {
        if (registry[i].migrate) registry[i].migrate(state);
      }
    },
    /* Story entries: every attached story whose status hook answers. */
    cards:function (s) {
      var out = [];
      attachedList(s).forEach(function (story) {
        var status = story.status && story.status(s, record(s, story.id));
        if (!status) return;
        out.push({ id:story.id, kind:story.kind,
          title:story.title ? story.title(s, record(s, story.id)) : story.id,
          phase:status.phase, name:status.name, stage:status.stage || status.name || '',
          lines:status.lines || [], facts:status.facts || null, progress:status.progress || null });
      });
      return out;
    },
    /* Deeds placement of every story entry for one grouping layout and the
       ids of its available deeds sections: { sections, affairs, affairsSection }. */
    placements:placements,
    // World stories that currently ask nothing of the player.
    affairs:function (s) {
      return storyEntries(s).filter(function (entry) { return entry.kind === 'world' && !entry.decision; });
    },
    validatePlacements:placementFaults,
    mergePlacements:mergePlacements,
    status:function (s, id) {
      var story = FB.stories.get(id), rec = record(s, id);
      return story && rec && story.status ? story.status(s, rec) : null;
    },
    choices:function (s, id) {
      var story = FB.stories.get(id), rec = record(s, id);
      return story && rec && story.choices ? story.choices(s, rec) : [];
    },
    /* Quotes are pure and stamped from current facts; apply rechecks the
       reviewed quote and refuses a decision whose facts changed. */
    quote:function (s, id, choiceId) {
      var story = FB.stories.get(id), rec = record(s, id);
      if (!story || !rec || !story.quote) return { id:choiceId, allowed:false,
        reason:'no_story', facts:null, stamp:'null' };
      return story.quote(s, rec, choiceId);
    },
    apply:function (s, id, choiceId, reviewed) {
      var story = FB.stories.get(id), rec = record(s, id);
      var applied = !!(story && rec && story.apply && story.apply(s, rec, choiceId, reviewed));
      if (applied) {
        observe(s, id);
        if (FB.openingGoals) FB.openingGoals.note(s, { storyId:id, choiceId:choiceId });
      }
      return applied;
    }
  };

  /* The shared story sheet. A story entry in its Deeds section opens a list
     of choices with their effects and conditions; each choice opens a
     reviewed modal, and confirmation rechecks the quote. Back returns to the
     list; Close and the outcome acknowledgment return to the Deeds entry with
     its scroll position and focus (docs/designs/ui-standard.md). A story that has left
     its section, or one reviewed through Affairs of the world, returns to the
     Affairs entry instead. */
  if (FB.ui) {
    var UI = FB.ui;
    var cardNode = function (id) {
      var nodes = document.querySelectorAll('#tab-actions [data-story-card]');
      for (var i = 0; i < nodes.length; i++) {
        if (id && nodes[i].getAttribute('data-story-card') === id) return nodes[i];
      }
      return document.querySelector('#tab-actions [data-story-affairs]');
    };
    var returnToCard = function (id) {
      var scroller = document.getElementById('sidebody');
      var scroll = scroller && scroller.scrollTop;
      return { returnFocus:cardNode(id), onDismiss:function () {
        // Deeds can refresh while the sheet is open. Resolve the current card
        // after modal navigation finishes rather than focusing a detached node.
        window.setTimeout(function () {
          var modal = document.getElementById('genmodal');
          var event = document.getElementById('eventmodal');
          var card = cardNode(id);
          if (!card || !modal.classList.contains('hidden') ||
              !event.classList.contains('hidden')) return;
          if (scroller) scroller.scrollTop = scroll;
          card.focus({ preventScroll:true });
        }, 0);
      } };
    };
    var blockerText = function (story, s, quote) {
      var text = story.blocker && story.blocker(s, record(s, story.id), quote.reason);
      return text || FB.T('The current people, territory, route, or mandate no longer allows this choice.');
    };
    /* Affairs of the world: one Deeds entry opens the read-only world stories
       that ask nothing of the player now. Each opens the shared story sheet,
       whose Back returns to this list. */
    UI.showStoryAffairs = function () {
      var esc = FB.esc, list = FB.stories.affairs(FB.state), html = '';
      list.forEach(function (entry) {
        html += '<button type="button" class="actionbtn" data-story-card="' + esc(entry.id) + '"><b>' +
          esc(entry.title) + '</b>' + (entry.stage ? '<span class="adesc">' + esc(entry.stage) + '</span>' : '') + '</button>';
      });
      if (!list.length) html += '<p class="hint">' + esc(FB.T('Nothing is unfolding elsewhere.')) + '</p>';
      var navigation = returnToCard(null), table = FBDATA.storyPlacements || {};
      if (plain(table.affairs) && typeof table.affairs.guide === 'string')
        navigation.guide = { id:'story-guide', entry:table.affairs.guide, label:FB.T('Guide') };
      UI.openModal(FB.T('Affairs of the world'), html, navigation);
      document.querySelectorAll('#gm-body [data-story-card]').forEach(function (node) {
        node.addEventListener('click', function () {
          UI.showStorySheet(node.getAttribute('data-story-card'), { fromAffairs:true });
        });
      });
    };
    UI.showStorySheet = function (id, options) {
      /* System reach telemetry: the story sheet opened by the player. */
      if (FB.game && FB.game.noteSheetUse) FB.game.noteSheetUse('use_story');
      var s = FB.state, story = FB.stories.get(id), rec = record(s, id);
      if (!story || !rec) return;
      if (s.player.flags && s.start && s.start.onboarding === 'ruler') s.player.flags.tut_ruler_story = 1;
      var esc = FB.esc, status = FB.stories.status(s, id);
      var html = '<div class="gm-body-text">';
      if (story.intro) html += '<p>' + esc(story.intro(s, rec)) + '</p>';
      if (status && !status.facts) {
        html += '<h3>' + esc(status.name) + '</h3>';
        for (var line of status.lines || []) html += '<p class="hint">' + esc(line) + '</p>';
      }
      html += '</div>';
      // A status with facts reads as the shared labeled list, without a heading.
      if (status && status.facts) html += UI._shared.reviewFactsCard('', status.facts.map(function (pair) {
        return UI._shared.rawKv(pair[0], esc(pair[1]));
      }).join('') + (status.lines || []).map(function (line) {
        return '<p class="hint">' + esc(line) + '</p>';
      }).join(''), ' data-story-facts="' + esc(id) + '"');
      var people = story.people ? story.people(s, rec) : [];
      people.forEach(function (person) {
        var c = person.characterId && s.chars[person.characterId];
        html += '<button type="button" class="actionbtn" data-story-person="' + esc(person.characterId || '') +
          '" aria-disabled="' + (!c) + '">' + (c ? FB.faceTag(c, 34, 40) : '') + '<b>' + esc(person.label) + (c ? ': ' + esc(FB.fullName(c)) : '') +
          '</b><br><span class="hint">' + esc(person.detail) + ' ' + esc(person.reason) + '</span></button>';
      });
      for (var choice of FB.stories.choices(s, id)) {
        var quote = FB.stories.quote(s, id, choice.id);
        var detail = choice.detail;
        if (!quote.allowed && (choice.reviewBlocker || choice.showBlocker)) {
          var blocker = blockerText(story, s, quote);
          detail = choice.reviewBlocker ? FB.T('{terms} {blocker}', { terms:detail, blocker:blocker }) : blocker;
        }
        html += '<button type="button" class="actionbtn" data-story-choice="' +
          esc(choice.id) + '" aria-disabled="' + (!quote.allowed) + '">' +
          '<b>' + esc(choice.label) + '</b><br><span class="hint">' +
          esc(detail) + '</span></button>';
      }
      var navigation = returnToCard(id);
      if (options && options.fromAffairs) {
        navigation.historyView = true; navigation.historyBack = true;
      }
      var guideEntry = storyGuideEntry(story);
      if (guideEntry) navigation.guide = { id:'story-guide', entry:guideEntry, label:FB.T('Guide') };
      UI.openModal(story.title ? story.title(s, rec) : id, html, navigation);
      if (people.length) FB.paintFaces(document.getElementById('gm-body'), s);
      document.querySelectorAll('[data-story-choice]').forEach(function (node) {
        node.addEventListener('click', function () {
          reviewChoice(id, node.getAttribute('data-story-choice'));
        });
      });
      document.querySelectorAll('[data-story-person]').forEach(function (node) {
        node.addEventListener('click', function () {
          var cid = node.getAttribute('data-story-person');
          if (cid && FB.state.chars[cid]) UI.showCharModal(cid, { view:'story', storyId:id });
        });
      });
    };
    var reviewChoice = function (id, choiceId) {
      var esc = FB.esc, story = FB.stories.get(id);
      var selected = FB.stories.choices(FB.state, id).filter(function (item) {
        return item.id === choiceId;
      })[0];
      if (!story || !selected) return;
      var reviewed = FB.stories.quote(FB.state, id, choiceId);
      var rec = record(FB.state, id), shared = UI._shared;
      var people = story.reviewPeople ? story.reviewPeople(FB.state, rec, choiceId, reviewed) : [];
      var facts = (reviewed.allowed || selected.reviewBlocker) && story.reviewFacts &&
        story.reviewFacts(FB.state, rec, choiceId, reviewed);
      var warning = reviewed.allowed ? '' : '<p class="hint">' + esc(blockerText(story, FB.state, reviewed)) + '</p>';
      var factCard = facts ? shared.reviewFactsCard('', facts.map(function (pair) {
        return shared.rawKv(pair[0], esc(pair[1]));
      }).join('') + warning) : '';
      var factsFirst = facts && selected.reviewBlocker;
      var body = facts ? (factsFirst ? factCard : '') : '<div class="gm-body-text">' +
        (selected.showBlocker && !reviewed.allowed ? '' : '<p>' + esc(selected.detail) + '</p>') +
        warning + '</div>';
      if (people.length) body += shared.reviewPeopleHtml(people.map(function (row) {
        var person = FB.state.chars[row.characterId];
        return person ? shared.reviewPersonHtml(person, row.label) : '';
      }).join(''));
      if (facts && !factsFirst) body += factCard;
      var navigation = { historyView:true, historyBack:true };
      if ((factsFirst || reviewed.allowed) && story.review) {
        var lines = story.review(FB.state, rec, choiceId, reviewed) || [];
        if (factsFirst) navigation.titleDetailsHtml = lines.map(function (line) {
          return '<p>' + esc(line) + '</p>';
        }).join('');
        else for (var line of lines) body += '<p class="hint">' + esc(line) + '</p>';
      }
      if (reviewed.allowed) {
        var confirmLabel = FB.T('Confirm {choice}', { choice:selected.label });
        body += facts ? shared.reviewActionsHtml(shared.reviewActionCardHtml({ id:'gm-story-confirm', label:confirmLabel })) :
          '<button type="button" class="btn primary" id="gm-story-confirm">' + esc(confirmLabel) + '</button>';
      }
      // The review is titled by the action itself.
      UI.openModal(selected.label, body, navigation);
      if (people.length) FB.paintFaces(document.getElementById('gm-body'), FB.state);
      var confirm = document.getElementById('gm-story-confirm');
      if (!confirm) return;
      confirm.addEventListener('click', function () {
        if (!FB.stories.apply(FB.state, id, choiceId, reviewed)) {
          UI.openModal(FB.T('Terms changed'),
            '<p>' + esc(FB.T('This decision changed while it was open. Return to the situation and review it again.')) + '</p>',
            people.length ? { replaceView:true } : undefined);
          return;
        }
        var deeds = document.getElementById('sidebody');
        var scroll = deeds && deeds.scrollTop;
        UI.closeModal();
        UI.refresh();
        if (deeds) deeds.scrollTop = scroll;
        var updated = FB.stories.status(FB.state, id);
        UI.openModal(FB.T('Decision recorded'),
          '<div class="gm-body-text"><p>' + esc(selected.label) + '</p>' +
          (updated ? '<p>' + esc(updated.name) + '</p>' : '') +
          '</div><button type="button" class="btn primary" id="gm-story-continue">' +
          esc(FB.T('Continue')) + '</button>',
          returnToCard(id));
        document.getElementById('gm-story-continue').addEventListener('click',
          UI.closeModal);
      });
    };
  }
})();
