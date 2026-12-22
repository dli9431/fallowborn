/* Fallowborn: provincial church councils and public ruler profession.
   Optional institutions use living offices and saved community projections.
   Quotes are read-only; reviewed decisions revalidate before any payment. */
window.FB = window.FB || {};
(function () {
  'use strict';
  const COUNCIL_SYSTEM = 'church_councils';
  const CONVERSION_SYSTEM = 'ruler_conversion';
  const FAITH = 'faith', RULER = 'ruler';
  function own(o, key) { return Object.prototype.hasOwnProperty.call(o || {}, key); }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function balance(key, fallback) {
    const v = FBDATA.balance[key];
    return v === undefined ? fallback : Number(v);
  }
  function enabled(s, id, rid) {
    return !!(s && FB.systemEnabled(s, id, { realm:rid }) &&
      FB.systemEnabled(s, 'episcopal_sees', { realm:rid }));
  }
  function ruler(s, rid) {
    return rid === 'player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s, rid);
  }
  function court(s, rid) {
    if (rid === 'player') return FB.householdMembers(s).filter(function (c) { return c && !c.dead; });
    const c = ruler(s, rid);
    if (!c) return [];
    const ids = [c.id];
    FB.spousesSnapshot(s, c).forEach(function (spouse) { ids.push(spouse.id); });
    (c.childrenIds || []).forEach(function (id) {
      const child = s.chars[id];
      if (child && !child.dead && FB.ageOf(child, s.date.year) < 18) ids.push(id);
    });
    return ids.filter(function (id, i) { return ids.indexOf(id) === i; }).map(function (id) { return s.chars[id]; });
  }
  /* The yearly AI pass quotes every realm against every target faith. The
     office table and each faith's bishops depend on neither, so one pass
     shares them until a conversion changes the world. */
  let passMemo = null;
  function pass(s) { return passMemo && passMemo.state === s ? passMemo : null; }
  function officeTable(s) {
    const memo = pass(s);
    if (!memo) return FB.religiousOffices(s);
    return memo.offices || (memo.offices = FB.religiousOffices(s));
  }
  function bishops(s, faith) {
    const memo = pass(s);
    if (memo && own(memo.bishops, faith)) return memo.bishops[faith].map(function (b) { return Object.assign({}, b); });
    const table = officeTable(s);
    const out = FB.localInstitutionList(s, 'church').map(function (item) {
      const holder = FB.religiousOfficeSnapshot(s, item.def.officeId, table);
      return holder && FB.faithInFold(s, item.def.religion, faith) ?
        { institutionId:item.id, officeId:item.def.officeId, charId:holder.id, provinceId:item.def.provinceId } : null;
    }).filter(Boolean).sort(function (a, b) { return a.officeId < b.officeId ? -1 : 1; });
    if (memo) memo.bishops[faith] = out.map(function (b) { return Object.assign({}, b); });
    return out;
  }
  function share(s, pid, faith, excluded) { return shareOf(s, FB.countyCommunities(s, pid), faith, excluded); }
  function shareOf(s, communities, faith, excluded) {
    let total = 0, matching = 0;
    communities.forEach(function (row) {
      total += row.count;
      if (FB.faithInFold(s, row.religion, faith) && (!excluded || !FB.faithInFold(s, row.religion, excluded))) matching += row.count;
    });
    return total ? matching / total : 0;
  }
  function protect(s, rid, pid) {
    const g = FB.political.governingIdentity(s, rid);
    const local = FB.political.communityGovernance(s, pid);
    return !(g && g.tolerance === 'persecution') &&
      !(local && local.identity && local.realmId === rid &&
        rid === 'player' && FB.realmPolicyActive(s) && FB.realmPolicyGovernance(s).tolerance === 'persecution') &&
      FB.political.worshipProtected(s, pid);
  }
  function recognize(s, officeId, rid, pid) {
    const subject = { kind:'realm', id:rid }, scope = { kind:'county', id:pid };
    const prior = FB.legitimacyByMandate(s, subject, scope, 'religious_head').filter(function (r) {
      return r.issuer.id === officeId;
    })[0];
    if (prior) return prior.id;
    /* Replaced bishops must consent anew; an obsolete row cannot prevent
       an explicit fresh act, and never acquires its replacement's signature. */
    (s.authority && s.authority.recognitions || []).forEach(function (r) {
      if (r.status === 'active' && FB.legitimacySourceHasMandate(r.source,'religious_head') && r.issuer.id === officeId &&
          r.subject.kind === 'realm' && r.subject.id === rid && r.scope && r.scope.id === pid)
        FB.authorityRecognitionTransition(s, r.id, 'revoke');
    });
    const rec = FB.authorityRecognize(s, { source:FB.legitimacySourceFor(s,'religious_head',{kind:'religious-office',id:officeId}),
      issuer:{ kind:'religious-office', id:officeId }, subject:subject, scope:scope });
    return rec && rec.id;
  }
  function rulerReason(s, rid, system) {
    return enabled(s, system, rid) ? courtReason(s, rid) : FB.T('This institution is unavailable in this campaign.');
  }
  function courtReason(s, rid) {
    const r = s && s.realms && s.realms[rid], c = r && ruler(s, rid);
    if (!r || !r.alive || !c || c.dead || rid === 'player' &&
        (s.player.dead || !FB.station.rulesRealm(s.player, s))) return FB.T('Only a living ruler may make this decision.');
    if (FB.ageOf(c, s.date.year) < 18) return FB.T('The ruler must be an adult.');
    if (!FB.realmHeldCounties(s, rid).length) return FB.T('The ruler must hold a settled county.');
    if (FB.isRealmAtWar(s, rid)) return FB.T('You must first make peace.');
    return '';
  }

  FB.churchCouncilQuote = function (s, rid, faith) {
    const out = { allowed:false, reason:rulerReason(s, rid, COUNCIL_SYSTEM), realmId:rid,
      faithId:faith, goldCost:balance('churchCouncilGold', 30),
      support:balance('churchCouncilSupport', 8), bishops:[], counties:[], turn:s.turn };
    const r = s.realms[rid], c = r && ruler(s, rid);
    out.charId = c && c.id || null;
    out.generation = r && FB.realmRulerGeneration(s, rid) || 0;
    const held = FB.realmHeldCounties(s, rid);
    const people = {};
    out.bishops = bishops(s, faith).filter(function (b) {
      if (held.indexOf(b.provinceId) < 0 || people[b.charId]) return false;
      people[b.charId] = true;
      return true;
    });
    out.counties = out.bishops.map(function (b) { return b.provinceId; }).filter(function (id, i, ids) { return ids.indexOf(id) === i; });
    const prior = s.churchCouncils && s.churchCouncils[rid];
    if (!out.reason && out.bishops.length < 2) out.reason = FB.T('A provincial council needs two living bishops of the same communion in your lands.');
    if (!out.reason && out.counties.some(function (pid) { return !protect(s, rid, pid); }))
      out.reason = FB.T('Protect worship in every participating county before convening the bishops.');
    if (!out.reason && prior && s.turn - prior.turn < balance('churchCouncilCooldown', 720))
      out.reason = FB.T('Ready in {days} days.', { days:balance('churchCouncilCooldown', 720) - (s.turn - prior.turn) });
    out.funds = rid === 'player' ? s.player.gold : FB.treasuryAvailable(s, rid);
    if (!out.reason && out.funds < out.goldCost) out.reason = FB.T('Requires {money:cost}.', { cost:out.goldCost });
    out.allowed = !out.reason;
    out.stamp = JSON.stringify(out);
    return out;
  };
  FB.conveneChurchCouncil = function (s, reviewed) {
    if (!reviewed) return null;
    const q = FB.churchCouncilQuote(s, reviewed.realmId, reviewed.faithId);
    if (!q.allowed || q.stamp !== reviewed.stamp) return null;
    if (q.realmId === 'player') s.player.gold -= q.goldCost;
    else if (!FB.treasurySpend(s, q.realmId, q.goldCost)) return null;
    const ids = [];
    q.bishops.forEach(function (b) { ids.push(recognize(s, b.officeId, q.realmId, b.provinceId)); });
    q.counties.forEach(function (pid) { FB.adjustCountySupport(s, pid, q.support); });
    const result = { realmId:q.realmId, faithId:q.faithId, charId:q.charId,
      generation:q.generation, turn:s.turn, goldCost:q.goldCost,
      bishops:copy(q.bishops), counties:q.counties.slice(), recognitionIds:ids };
    if (!s.churchCouncils) s.churchCouncils = {};
    s.churchCouncils[q.realmId] = result;
    FB.news(s, FB.msg('news.religion.provincial_council',
      '☧ The bishops of {faith} meet under the protection of {realm}; their congregations gain a hearing.',
      { faith:{ $data:'religion', id:q.faithId }, realm:FB.realmNameParam(s, q.realmId) }));
    return copy(result);
  };
  /* Event condition over the player realm's last council. It stays recent while
     it still delays the next one. sameCommunion compares the ruler's own faith
     with the faith of the bishops who met; omit it to accept either. */
  FB.eventStateReaders.register({id:'recent_church_council', system:'religion', systemId:COUNCIL_SYSTEM,
    args:{type:'object',fields:{sameCommunion:{type:'boolean',optional:'absent'}}},
    read:function (s,a) {
      const record = s.churchCouncils && s.churchCouncils.player;
      if (!record || !FB.station.rulesRealm(s.player, s) ||
          s.turn - record.turn >= balance('churchCouncilCooldown', 720)) return false;
      return a.sameCommunion === undefined ||
        FB.faithInFold(s, s.chars[s.player.charId].religion, record.faithId) === a.sameCommunion;
    }});

  /* What a change of official faith does to a court: support and unrest in
     each county by its communities, the realms that share the old faith, the
     vassals, and the bishops who withdraw or offer recognition. Read only. */
  function courtTerms(s, rid, from, target, held) {
    const out = { oldFoldRealmIds:[], vassalIds:[], counties:[], bishops:bishops(s, target), lostRecognitionIds:[] };
    out.counties = held.map(function (pid) {
      const old = share(s, pid, from, target), next = share(s, pid, target);
      const gain = Math.round(share(s, pid, target, from) * balance('rulerConversionSupportGain', 20));
      const loss = Math.round(old * balance('rulerConversionOldFaithLoss', 30));
      return { provinceId:pid, oldShare:old, targetShare:next,
        support:gain - loss, unrest:old >= balance('rulerConversionUnrestShare', 0.15),
        currentSupport:FB.countyPopularSupport(s, pid), protected:protect(s, rid, pid) };
    });
    for (const id in s.realms) {
      if (id === rid || !s.realms[id].alive) continue;
      if (FB.faithInFold(s, FB.realmReligionId(s, id), from) &&
          !FB.faithInFold(s, FB.realmReligionId(s, id), target)) out.oldFoldRealmIds.push(id);
      if (s.realms[id].liege === rid) out.vassalIds.push(id);
    }
    const offices = officeTable(s);
    (s.authority && s.authority.recognitions || []).forEach(function (rec) {
      const office = offices[rec.issuer.id];
      if (rec.status === 'active' && FB.legitimacySourceHasMandate(rec.source,'religious_head') && rec.subject.kind === 'realm' &&
          rec.subject.id === rid && office && FB.faithInFold(s, office.religionId, from) &&
          !FB.faithInFold(s, office.religionId, target)) out.lostRecognitionIds.push(rec.id);
    });
    return out;
  }
  function settleCounties(s, rid, q) {
    q.lostRecognitionIds.forEach(function (id) { FB.authorityRecognitionTransition(s, id, 'revoke'); });
    q.counties.forEach(function (row) {
      FB.adjustCountySupport(s, row.provinceId, row.support);
      if (row.unrest) FB.addModifier(s, 'zealot_unrest', row.provinceId, { silent:true });
      if (row.protected) q.bishops.forEach(function (b) {
        if (b.provinceId === row.provinceId || row.provinceId === s.realms[rid].capital)
          recognize(s, b.officeId, rid, row.provinceId);
      });
    });
  }
  /* official is the court's own faith until now. It starts or turns the slow
     change of the court in js/court_change.js. */
  function recordConversion(s, rid, charId, generation, from, target, official) {
    if (!s.rulerFaithDecisions) s.rulerFaithDecisions = { conversions:{} };
    s.rulerFaithDecisions.conversions[rid] = { charId:charId, generation:generation, turn:s.turn, from:from, to:target };
    FB.courtChanges.converted(s, rid, official, target);
  }
  /* The player's realm conversion where js/actions.js owns the gates and the
     price. The official faith is what the court abandons; a ruler who only
     catches up with it abandons their own. */
  FB.playerConversionTerms = function (s, target) {
    const official = FB.realmReligionId(s, 'player');
    const from = official && official !== target ? official : s.chars[s.player.charId].religion;
    return Object.assign({ abandonedFaith:from, officialFaith:official }, courtTerms(s, 'player', from, target, (s.player.provs || []).filter(function (pid) {
      return FB.world.byId[pid];
    })));
  };
  FB.settlePlayerConversion = function (s, target, q) {
    settleCounties(s, 'player', q);
    recordConversion(s, 'player', s.player.charId, FB.realmRulerGeneration(s, 'player'), q.abandonedFaith, target, q.officialFaith);
  };

  /* ---------- dated targets ----------
     FBDATA.rulerConversionTargets says when and why a court may accept a
     faith. The rows serve campaigns whose period and start say nothing about
     the public conversion institution. A period that enables it uses
     FBDATA.rulerFaithTargets, and one that switches it off has neither. */
  function datedBookmark(s) {
    const bm = FB.campaignBookmark(s), era = bm && FBDATA.eras[FB.bookmarkEra(bm)];
    return bm && ![era && era.systems, bm.systems].some(function (layer) {
      return own(FB.systems.layerMap(layer), CONVERSION_SYSTEM);
    }) ? bm : null;
  }
  function overlaps(wanted, lineage) {
    return wanted.some(function (id) { return lineage.indexOf(id) >= 0; });
  }
  /* The rows open this year, each with the first faith its campaign allows. */
  function openRows(s) {
    const memo = pass(s);
    if (memo && memo.rows) return memo.rows;
    const bm = datedBookmark(s), year = s.date.year, table = bm && FBDATA.rulerConversionTargets || {}, out = [];
    for (const id in table) if (own(table, id)) {
      const row = table[id];
      if (row.yearMin > year || row.yearMax < year) continue;
      const target = row.faiths.filter(function (faith) {
        return FB.faithHistoricalAvailable(faith, bm, RULER);
      })[0];
      if (target) out.push({ id:id, row:row, target:target });
    }
    if (memo) memo.rows = out;
    return out;
  }
  /* The open rows that could replace one official faith. */
  function rowsFrom(s, faith) {
    const memo = pass(s);
    if (memo && own(memo.faiths, faith)) return memo.faiths[faith];
    const lineage = FB.faithLineage(faith, s), out = openRows(s).filter(function (open) {
      return (!open.row.from || overlaps(open.row.from, lineage)) && !FB.faithInFold(s, faith, open.target);
    });
    if (memo) memo.faiths[faith] = out;
    return out;
  }
  /* The rows one court may consider. The player decides for their own realm. */
  function courtRows(s, rid) {
    const r = s && s.realms && s.realms[rid];
    if (rid === 'player' || !r || !r.alive) return [];
    const faith = FB.realmReligionId(s, rid), rows = faith ? rowsFrom(s, faith) : [];
    if (!rows.length || FB.systemEnabled(s, CONVERSION_SYSTEM, { realm:rid })) return [];
    const lineage = rows.some(function (open) { return open.row.cultures; }) ?
      FB.cultureLineage(FB.realmCultureId(s, rid), s) : [];
    return rows.filter(function (open) { return !open.row.cultures || overlaps(open.row.cultures, lineage); });
  }
  // Neighboring courts ask about the same few powers, so one pass asks once.
  function strength(s, rid) {
    const memo = pass(s);
    if (!memo) return FB.realmStrength(s, rid);
    if (!own(memo.strength, rid)) memo.strength[rid] = FB.realmStrength(s, rid);
    return memo.strength[rid];
  }
  /* The living world around one court, read once for all its rows. */
  function surroundings(s, rid) {
    const held = FB.realmHeldCounties(s, rid), top = FB.topRealm(s, rid);
    const strong = strength(s, top) *balance('rulerConversionNeighborRatio', 1.5);
    const realms = {}, markets = {}, people = {};
    let total = 0;
    held.forEach(function (pid) {
      FB.countyCommunities(s, pid).forEach(function (row) {
        total += row.count;
        people[row.religion] = (people[row.religion] || 0) + row.count;
      });
      for (const near in FB.world.adj[pid] || {}) {
        const lord = s.owner[near] && FB.topRealm(s, s.owner[near]);
        if (lord && lord !== top && s.realms[lord] && s.realms[lord].alive) realms[lord] = true;
        if (s.holder[near] !== rid && s.dev[near] >= balance('rulerConversionMarketDev', 4)) markets[near] = true;
      }
    });
    return { realmId:rid, ruler:ruler(s, rid), faith:FB.realmReligionId(s, rid), held:held,
      markets:Object.keys(markets),
      powers:Object.keys(realms).filter(function (id) { return strength(s, id) >= strong; })
        .map(function (id) { return FB.realmReligionId(s, id); }),
      share:function (faith, excluded) {
        let count = 0;
        for (const id in people) if (FB.faithInFold(s, id, faith) && !(excluded && FB.faithInFold(s, id, excluded))) count += people[id];
        return total ? count / total : 0;
      } };
  }
  function community(s, pid, target) {
    return share(s, pid, target) >= balance('rulerConversionCommunityShare', 0.02);
  }
  /* Each reason answers from 0 to 1 and the row multiplies it by its points. */
  const REASONS = {
    // A much stronger independent realm of the new faith on the border.
    neighbor:function (s, around, target) {
      return around.powers.some(function (faith) { return FB.faithInFold(s, faith, target); });
    },
    // Two such realms of rival faiths, neither of them the old or the new one.
    between:function (s, around, target) {
      const rivals = around.powers.filter(function (faith) {
        return faith && !FB.faithInFold(s, faith, target) && !FB.faithInFold(s, faith, around.faith);
      });
      return rivals.some(function (faith) { return !FB.faithInFold(s, faith, rivals[0]); });
    },
    spouse:function (s, around, target) {
      return !!around.ruler && FB.spousesSnapshot(s, around.ruler).some(function (person) {
        return !person.dead && FB.faithInFold(s, person.religion, target);
      });
    },
    // A rich county next door where followers live.
    trade:function (s, around, target) {
      return around.markets.some(function (pid) { return community(s, pid, target); });
    },
    // A mission, a living bishop or a first community in the ruler's lands.
    missionaries:function (s, around, target) {
      return around.held.some(function (pid) {
        const project = FB.countyCommunityProject(s, pid, FAITH);
        return project && FB.faithInFold(s, project.target, target) || community(s, pid, target);
      }) || bishops(s, target).some(function (b) { return around.held.indexOf(b.provinceId) >= 0; });
    },
    subjects:function (s, around, target) { return around.share(target); },
    overlord:function (s, around, target) {
      const liege = s.realms[around.realmId].liege;
      return !!(liege && s.realms[liege] && FB.faithInFold(s, FB.realmReligionId(s, liege), target));
    }
  };
  const RESIST = {
    followers:function (s, around, target) { return around.share(around.faith, target); },
    /* The share of direct vassals outside the new faith who already dislike
       their ruler. Without vassals, the capital's anger decides. */
    court:function (s, around, target) {
      const vassals = FB.realmDirectVassals(s, around.realmId).filter(function (id) { return s.realms[id].alive; });
      if (!vassals.length) {
        const seat = s.realms[around.realmId].capital || around.held[0];
        return !!seat && FB.countyPopularSupport(s, seat) <= balance('rulerConversionHostileSupport', -15);
      }
      return vassals.filter(function (id) {
        return !FB.faithInFold(s, FB.realmReligionId(s, id), target) && FB.rulerRegard(s, id, around.realmId) < 0;
      }).length / vassals.length;
    }
  };
  function weigh(s, readers, weights, around, target) {
    const out = {};
    for (const id in weights || {}) if (own(readers, id)) out[id] = Math.round(weights[id] * Number(readers[id](s, around, target)));
    return out;
  }
  function sum(points) {
    return Object.keys(points).reduce(function (total, id) { return total + points[id]; }, 0);
  }
  /* Every dated faith one court is weighing, best first, with its points for
     and against. Draws nothing and changes nothing. */
  FB.rulerConversionOptions = function (s, rid) { return weighCourt(s, rid, courtRows(s, rid)); };
  function weighCourt(s, rid, rows) {
    if (!rows.length || !ruler(s, rid)) return [];
    const around = surroundings(s, rid), best = {};
    rows.forEach(function (open) {
      const row = open.row, option = { rowId:open.id, targetId:open.target,
        reasons:weigh(s, REASONS, row.reasons, around, open.target),
        resist:weigh(s, RESIST, row.resist, around, open.target),
        chance:row.chance === undefined ? FB.balanceFor(s, rid, 'rulerConversionDatedChance') : row.chance,
        threshold:row.threshold === undefined ? FB.balanceFor(s, rid, 'rulerConversionAIThreshold') : row.threshold };
      option.resist.zeal = FB.traitMechanic(around.ruler, 'conversionResistance', true);
      option.targetShare = around.share(open.target);
      option.score = sum(option.reasons) - sum(option.resist);
      option.willing = option.score >= option.threshold;
      const prior = best[open.target];
      if (!prior || option.score > prior.score) best[open.target] = option;
    });
    return Object.keys(best).map(function (id) { return best[id]; }).sort(function (a, b) {
      return b.score - a.score || (a.targetId < b.targetId ? -1 : 1);
    });
  }
  function rowsSpec(known) {
    const id = { type:'string', pattern:'^[a-z][a-z0-9_]{0,79}$' };
    const year = { type:'integer', min:1, max:9999, optional:'absent' };
    function ids(table, max, needed) {
      const items = Object.assign({}, id);
      if (known) items.ref = { table:table };
      if (known && needed) items.test = function (faith) { return FB.faithAssignable(faith, null); };
      const spec = { type:'array', minItems:1, maxItems:max, unique:true, items:items };
      if (!needed) spec.optional = 'absent';
      return spec;
    }
    function points(readers, optional) {
      const spec = { type:'object', fields:{} };
      Object.keys(readers).forEach(function (key) {
        spec.fields[key] = { type:'number', min:0, max:100, optional:'absent' };
      });
      if (optional) spec.optional = 'absent';
      else spec.minProperties = 1;
      return spec;
    }
    return { type:'object', maxProperties:256, keys:id, values:{ type:'object', fields:{
      faiths:ids('religions', 8, true), from:ids('religions', 64), cultures:ids('cultures', 128),
      yearMin:year, yearMax:year, reasons:points(REASONS), resist:points(RESIST, true),
      chance:{ type:'number', min:0, max:1, optional:'absent' },
      threshold:{ type:'number', min:1, max:400, optional:'absent' }
    }, test:function (row) {
      return row.yearMin === undefined || row.yearMax === undefined || row.yearMin <= row.yearMax;
    } } };
  }
  /* A bundled row may name a faith or culture that a dated source has not
     published yet, so only a mod's own rows must name known ones. */
  FB.rulerConversionTargetFaults = function (authored) {
    const path = 'rulerConversionTargets', faults = FB.schema.faults(FBDATA.rulerConversionTargets || {}, rowsSpec(false), path);
    return faults.length || !authored ? faults : FB.schema.faults(authored, rowsSpec(true), path);
  };

  /* Three gates of the quote below, which willingTargets also asks alone. */
  function targetAvailable(s, target) {
    return FB.faithAvailable(target, s) && FB.faithAvailable(target, s, RULER);
  }
  function alreadyLed(s, rid, charId, generation) {
    const prior = s.rulerFaithDecisions && s.rulerFaithDecisions.conversions && s.rulerFaithDecisions.conversions[rid];
    return !!prior && prior.charId === charId && prior.generation === generation;
  }
  function relationPrice(relation) {
    const keys = { in_fold:'faithConversionInFoldMult', schismatic:'faithConversionSchismaticMult', foreign:'faithConversionForeignMult', hostile:'faithConversionHostileMult' };
    return keys[relation] ? balance(keys[relation], 1) : 1;
  }
  function courtGold(mult) { return Math.ceil(balance('rulerConversionAIGold', 60) * mult); }

  FB.rulerFaithConversionStatus = function (s, rid, target) {
    const r = s && s.realms && s.realms[rid], c = r && ruler(s, rid);
    const dated = courtRows(s, rid).some(function (open) { return open.target === target; });
    const out = { ok:false, reason:dated ? courtReason(s, rid) : rulerReason(s, rid, 'ruler_conversion'), rulerDecision:true,
      realmId:rid, charId:c && c.id || null, generation:r && FB.realmRulerGeneration(s, rid) || 0,
      kind:'faith', scope:'realm', targetId:target, targetValid:targetAvailable(s, target),
      from:r && r.religion || c && c.religion || null, relation:null, relationMult:1,
      pietyCost:0, prestigeCost:0, goldCost:0, popularOpinion:0, foldStanding:balance('faithConversionRealmRealmStanding', -25),
      vassalStanding:balance('faithConversionVassalStanding', -35), oldFoldRealmIds:[], vassalIds:[],
      excommunicates:false, counties:[], bishops:[], lostRecognitionIds:[], householdIds:[], turn:s.turn };
    if (dated) out.dated = true;
    if (!out.targetValid || !dated && (FBDATA.rulerFaithTargets || []).indexOf(target) < 0)
      out.reason = out.reason || FB.T('That faith is not available for a public ruler conversion.');
    if (!out.reason && target === out.from) out.reason = FB.T('The realm already confesses that faith.');
    if (!out.reason && (alreadyLed(s, rid, out.charId, out.generation) ||
        rid === 'player' && s.player.realmFaithConversion && s.player.realmFaithConversion.charId === out.charId))
      out.reason = FB.T('This ruler has already led the realm to a new faith.');
    if (rid === 'player') {
      out.encountered = FB.conversionTargetEncountered(s, FAITH, target);
      if (!out.reason && !out.encountered) out.reason = FB.T('Encounter this faith before adopting it.');
      const cds = s.player.cooldowns || {};
      ['convert_faith','convert_faith:self','convert_faith:household','convert_faith:realm'].forEach(function (id) {
        const days = balance(id === 'convert_faith:self' ? 'faithConversionSelfCooldown' : 'faithConversionHouseholdCooldown', id === 'convert_faith:self' ? 730 : 1460);
        if (!out.reason && own(cds, id) && s.turn - cds[id] < days)
          out.reason = FB.T('Ready in {days} days.', { days:days - (s.turn - cds[id]) });
      });
    }
    if (out.targetValid && out.from) {
      out.relation = FB.faithRelation(s, out.from, target);
      out.relationMult = relationPrice(out.relation);
      if (rid === 'player') {
        out.pietyCost = Math.ceil(balance('faithConversionRealmPiety', 600) * out.relationMult);
        out.prestigeCost = Math.ceil(balance('faithConversionRealmPrestige', 400) * out.relationMult);
      } else out.goldCost = courtGold(out.relationMult);
      out.householdIds = court(s, rid).map(function (member) { return member.id; });
      if (c && out.householdIds.indexOf(c.id) < 0) out.householdIds.unshift(c.id);
      Object.assign(out, courtTerms(s, rid, out.from, target, FB.realmHeldCounties(s, rid)));
    }
    out.funds = rid === 'player' ? { piety:s.player.piety, prestige:s.player.prestige } : { gold:FB.treasuryAvailable(s, rid) };
    if (!out.reason && rid === 'player' && out.funds.piety < out.pietyCost)
      out.reason = FB.T('Requires {needed} piety; currently {current}.', { needed:out.pietyCost, current:Math.floor(out.funds.piety) });
    if (!out.reason && rid === 'player' && out.funds.prestige < out.prestigeCost)
      out.reason = FB.T('Requires {needed} prestige; currently {current}.', { needed:out.prestigeCost, current:Math.floor(out.funds.prestige) });
    if (!out.reason && rid !== 'player' && out.funds.gold < out.goldCost)
      out.reason = FB.T('Requires {money:cost}.', { cost:out.goldCost });
    out.ok = !out.reason;
    out.stamp = JSON.stringify(out);
    return out;
  };
  FB.applyRulerFaithConversion = function (s, rid, target, reviewed) {
    const q = FB.rulerFaithConversionStatus(s, rid, target);
    if (!q.ok || reviewed && reviewed.stamp !== q.stamp) return false;
    if (rid === 'player') {
      s.player.piety -= q.pietyCost; s.player.prestige -= q.prestigeCost;
      s.player.cooldowns = s.player.cooldowns || {};
      s.player.cooldowns.convert_faith = s.turn;
      s.player.cooldowns['convert_faith:realm'] = s.turn;
      s.player.realmFaithConversion = { charId:q.charId, turn:s.turn, from:q.from, to:target };
    } else if (!FB.treasurySpend(s, rid, q.goldCost)) return false;
    /* Snapshot social regard before rebasing faith. Both the incoming and
       outgoing court retain the graph's ordinary directional prior. */
    const regards = q.oldFoldRealmIds.map(function (id) { return { id:id, value:FB.rulerRegard(s, id, rid) }; });
    q.householdIds.forEach(function (id) { s.chars[id].religion = target; });
    s.realms[rid].religion = target;
    const government = s.authority && s.authority.governments && s.authority.governments[rid];
    if (government && (!q.dated || government.eliteFaithId !== undefined)) government.eliteFaithId = target;
    settleCounties(s, rid, q);
    regards.forEach(function (row) {
      if (rid === 'player') {
        FB.adjustRulerRegard(s, row.id, rid, q.foldStanding, 'religion:public_conversion');
        return;
      }
      const delta = q.foldStanding + (FB.faithRelationBaseline(s, FB.realmReligionId(s, row.id), target) -
        FB.faithRelationBaseline(s, FB.realmReligionId(s, row.id), q.from));
      FB.adjustRulerRegard(s, row.id, rid, row.value + delta - FB.rulerRegard(s, row.id, rid), 'religion:public_conversion');
    });
    q.vassalIds.forEach(function (id) { FB.adjustRulerRegard(s, id, rid, q.vassalStanding, 'religion:public_conversion'); });
    recordConversion(s, rid, q.charId, q.generation, q.from, target, q.from);
    FB.refreshLiveRules(s);
    const told = { name:FB.fullName(s.chars[q.charId]), faith:{ $data:'religion', id:target }, realm:FB.realmNameParam(s, rid) };
    FB.news(s, q.dated ? FB.msg('news.religion.dated_ruler_conversion',
      '{name} accepts {faith} as the official faith of {realm}. The people keep their own worship, and many at court hold to the old ways.', told) :
      FB.msg('news.religion.ruler_conversion',
        '☧ {name} professes {faith} as the official faith of {realm}. Congregations keep their worship, while the old court’s faithful resist.', told));
    return true;
  };

  /* Event condition over a recorded change of official faith. It stays recent
     while it still delays the next one, and only while the same ruler keeps the
     new faith. A change inside one communion does not count. */
  function recentFaithChange(s, record, rid) {
    const r = s.realms[rid];
    return !!(record && r && r.alive && r.religion === record.to &&
      s.turn - record.turn < balance('faithConversionHouseholdCooldown', 1460) &&
      !FB.faithInFold(s, record.from, record.to));
  }
  function ownFaithChange(s) {
    const record = s.player.realmFaithConversion;
    return FB.station.rulesRealm(s.player, s) && record && record.charId === s.player.charId &&
      recentFaithChange(s, record, 'player') ? record : null;
  }
  /* The nearest court above the player's household that has changed faith. */
  function overlordFaithChange(s) {
    const p = s.player, records = s.rulerFaithDecisions && s.rulerFaithDecisions.conversions;
    if (!records || !p.liege && FB.station.rulesRealm(p, s)) return null;
    const chain = FB.liegeChain(s, p.liege || s.holder[p.provinceId] || s.owner[p.provinceId]);
    for (const rid of chain) {
      const record = rid !== 'player' && records[rid];
      if (record && record.generation === FB.realmRulerGeneration(s, rid) &&
          recentFaithChange(s, record, rid)) return record;
    }
    return null;
  }
  /* ruler picks whose conversion is read. shared compares the player's own
     faith with the new official faith; omit it to accept either. */
  FB.eventStateReaders.register({id:'recent_ruler_conversion', system:'religion', systemId:'ruler_conversion',
    args:{type:'object',fields:{ruler:{type:'string',enum:['player','overlord']},
      shared:{type:'boolean',optional:'absent'}}},
    read:function (s,a) {
      const record = a.ruler === 'player' ? ownFaithChange(s) : overlordFaithChange(s);
      return !!record && (a.shared === undefined ||
        FB.faithInFold(s, s.chars[s.player.charId].religion, record.to) === a.shared);
    }});

  FB.rulerFaithConversionEvaluation = function (s, rid, target) {
    const q = FB.rulerFaithConversionStatus(s, rid, target), c = s.realms[rid] && ruler(s, rid);
    let total = 0, next = 0, old = 0;
    q.counties.forEach(function (row) {
      const n = FB.countyCommunities(s, row.provinceId).reduce(function (sum, cohort) { return sum + cohort.count; }, 0);
      total += n; next += n * row.targetShare; old += n * row.oldShare;
    });
    const targetShare = total ? next / total : 0;
    const spouse = c && spouseFollows(s, c, target);
    const score = professionScore(s, rid, c, targetShare - (total ? old/total : 0), q.bishops.length, spouse);
    return { allowed:q.ok && q.relation !== 'in_fold' && (targetShare >= FB.balanceFor(s,rid,'rulerConversionAIMinShare') || spouse) &&
      score >= FB.balanceFor(s,rid,'rulerConversionAIThreshold'), score:score, targetShare:targetShare, quote:q };
  };
  function spouseFollows(s, c, target) {
    return FB.spousesSnapshot(s, c).some(function (person) { return FB.faithInFold(s, person.religion, target); });
  }
  function professionScore(s, rid, c, gain, bishop, spouse) {
    const policy = FB.aiDecisions.parameters(s,rid,'religion');
    return Math.round(policy.conversionShareWeight*gain)+
      (bishop ? policy.conversionBishopWeight : 0)+(spouse ? policy.conversionSpouseWeight : 0)-FB.traitMechanic(c,'conversionResistance',true);
  }
  /* The listed faiths an evaluation would allow one AI court, without its
     quote. The caller has asked rulerReason. Every gate of the quote and of
     the evaluation is asked here too, the cheapest first, and the shares are
     summed in the same order, so both always agree. */
  function willingTargets(s, rid, targets) {
    const c = ruler(s, rid), from = s.realms[rid].religion || c.religion;
    if (!from) return targets.filter(function (target) { return FB.rulerFaithConversionEvaluation(s, rid, target).allowed; });
    if (alreadyLed(s, rid, c.id, FB.realmRulerGeneration(s, rid) || 0)) return [];
    const funds = FB.treasuryAvailable(s, rid), memo = pass(s);
    const open = targets.filter(function (target) {
      if (target === from) return false;
      const relation = FB.faithRelation(s, from, target);
      if (relation === 'in_fold' || funds < courtGold(relationPrice(relation))) return false;
      if (!own(memo.available, target)) memo.available[target] = targetAvailable(s, target);
      return memo.available[target];
    });
    if (!open.length) return open;
    let total = 0;
    const counties = FB.realmHeldCounties(s, rid).map(function (pid) {
      const communities = FB.countyCommunities(s, pid);
      const count = communities.reduce(function (sum, cohort) { return sum + cohort.count; }, 0);
      total += count;
      return { communities:communities, count:count };
    });
    function following(faith, excluded) {
      const people = counties.reduce(function (sum, row) {
        return sum + row.count * shareOf(s, row.communities, faith, excluded);
      }, 0);
      return total ? people / total : 0;
    }
    const least = FB.balanceFor(s,rid,'rulerConversionAIMinShare'), threshold = FB.balanceFor(s,rid,'rulerConversionAIThreshold');
    return open.filter(function (target) {
      const next = following(target), spouse = spouseFollows(s, c, target);
      return (next >= least || spouse) &&
        professionScore(s, rid, c, next - following(from, target), bishops(s, target).length, spouse) >= threshold;
    });
  }
  function freshPass(s) {
    passMemo = { state:s, bishops:Object.create(null), offices:null, rows:null,
      faiths:Object.create(null), strength:Object.create(null), available:Object.create(null) };
  }
  /* One court's yearly decision among its dated faiths. The campaign's seed,
     the year and the ruler fix the draw, and the shared stream never moves. */
  function datedCourtYear(s, rid, rows, bm, tally) {
    const willing = weighCourt(s, rid, rows).filter(function (option) { return option.willing; });
    if (!willing.length || courtReason(s, rid)) return;
    tally.willing++;
    FB.withSeed(['dated-conversion', s.seed, bm.id, s.date.year, rid, FB.realmRulerGeneration(s, rid)].join('|'), function () {
      const draw = FB.rng(), options = willing.filter(function (option) {
        if (draw >= option.chance) return false;
        option.quote = FB.rulerFaithConversionStatus(s, rid, option.targetId);
        tally.quotes++;
        return option.quote.ok;
      });
      if (!options.length) return;
      const selected = chooseFaith(s, rid, options);
      if (!selected || !FB.applyRulerFaithConversion(s, rid, selected.targetId, selected)) return;
      s.rulerFaithDecisions.lastAIYear = s.date.year;
      freshPass(s);
    });
  }
  function chooseFaith(s, rid, options) {
    const selected = FB.aiDecisions.resolve(s,rid,'religion').definition.mode === 'first' ? options[0].quote.targetId :
      FB.aiDecisions.choose(s,rid,'religion',options.map(function (q) {
        return {id:q.quote.targetId,eligible:true,facts:{score:q.score,strengthRatio:0,
          importance:q.targetShare,distance:0,zeal:0}};
      }));
    return selected ? options.filter(function (q) { return q.quote.targetId === selected; })[0].quote : null;
  }
  /* The courts a dated campaign opens with stand until its first new year. */
  FB.religionYear = function (s) {
    if (s.rulerFaithDecisions && s.rulerFaithDecisions.lastAIYear === s.date.year) return;
    const listed = FB.systemAvailable(s, CONVERSION_SYSTEM), bm = datedBookmark(s), dated = !!bm && s.date.year > bm.date.year;
    if (!listed && !dated) return;
    if (listed) {
      if (!s.rulerFaithDecisions) s.rulerFaithDecisions = { conversions:{} };
      s.rulerFaithDecisions.lastAIYear = s.date.year;
    }
    freshPass(s);
    try {
      if (listed) listedYear(s);
      if (dated) {
        const tally = { courts:0, willing:0, quotes:0 }, timing = FB.game && FB.game._fastForwardTiming;
        Object.keys(s.realms).sort().forEach(function (rid) {
          const rows = courtRows(s, rid);
          if (!rows.length) return;
          tally.courts++;
          datedCourtYear(s, rid, rows, bm, tally);
        });
        if (timing) {
          timing.count('World annual: dated conversion courts weighed', tally.courts);
          timing.count('World annual: dated conversion courts willing', tally.willing);
          timing.count('World annual: dated conversion quotes', tally.quotes);
        }
      }
    } finally { passMemo = null; }
  };
  /* The world's year runs this pass only where the institution is available,
     and the year's stamp then makes the call below do nothing. Every other
     campaign weighs its dated courts once the year has settled its realms. */
  FB.worldYearParts.push(function (s) { FB.religionYear(s); });
  function listedYear(s) {
    Object.keys(s.realms).sort().forEach(function (rid) {
      if (rid === 'player' || rulerReason(s, rid, 'ruler_conversion')) return;
      const targets = willingTargets(s, rid, FBDATA.rulerFaithTargets || []);
      // A quote is only drawn up for a court whose yearly draw succeeds.
      if (targets.length && FB.rng() < FB.balanceFor(s,rid,'rulerConversionAIChance')) {
        const options = targets.map(function (target) {
          return FB.rulerFaithConversionEvaluation(s, rid, target);
        }).sort(function (a, b) {
          return b.score - a.score || (a.quote.targetId < b.quote.targetId ? -1 : 1);
        });
        const best = chooseFaith(s, rid, options);
        if (!best) return;
        FB.applyRulerFaithConversion(s, rid, best.targetId, best);
        freshPass(s);
      }
    });
  }

  FB.validateReligionInstitutionState = function (s) {
    const counties = {};
    ((FB.campaignBookmark(s) || {}).provinces || []).forEach(function (p) { counties[p.id] = true; });
    function plain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function fail(path) { throw new Error(FB.T('Invalid v4 save field at {path}.', { path:path })); }
    // A conversion stays on record after its realm has left the world.
    function decision(r) {
      return plain(r) && typeof r.charId === 'string' && !!r.charId &&
        Number.isInteger(r.generation) && r.generation >= 0 && Number.isInteger(r.turn) && r.turn >= 0 && r.turn <= s.turn;
    }
    function record(r, rid) { return own(s.realms, rid) && decision(r); }
    if (s.rulerFaithDecisions !== undefined) {
      const v = s.rulerFaithDecisions;
      if (!plain(v) || !plain(v.conversions) || v.lastAIYear !== undefined &&
          (!Number.isInteger(v.lastAIYear) || v.lastAIYear > s.date.year)) fail('state.rulerFaithDecisions');
      for (const rid in v.conversions) if (own(v.conversions, rid)) {
        const r = v.conversions[rid];
        if (!decision(r) || !FB.faithAssignable(r.from, s) ||!FB.faithAssignable(r.to, s) || r.from === r.to)
          fail('state.rulerFaithDecisions.conversions.' + rid);
      }
    }
    if (s.churchCouncils !== undefined) {
      if (!plain(s.churchCouncils)) fail('state.churchCouncils');
      for (const rid in s.churchCouncils) if (own(s.churchCouncils, rid)) {
        const r = s.churchCouncils[rid];
        if (!record(r, rid) || r.realmId !== rid || !FB.faithAssignable(r.faithId, s) ||
            !Number.isFinite(r.goldCost) || r.goldCost < 0 || !Array.isArray(r.counties) || !r.counties.length ||
            r.counties.some(function (id, i) { return typeof id !== 'string' || !counties[id] || r.counties.indexOf(id) !== i; }) ||
            !Array.isArray(r.bishops) || r.bishops.length < 2 || r.bishops.some(function (b) {
              const def = plain(b) && FB.localInstitutionDefinitions(s)[b.institutionId];
              return !plain(b) || !def || def.officeId !== b.officeId || def.provinceId !== b.provinceId ||
                r.counties.indexOf(b.provinceId) < 0 || typeof b.charId !== 'string' || !b.charId;
            }) || !Array.isArray(r.recognitionIds) || r.recognitionIds.length !== r.bishops.length ||
            r.recognitionIds.some(function (id) { return typeof id !== 'string' || !id; }))
          fail('state.churchCouncils.' + rid);
      }
    }
    const changing = FB.courtChanges.stateFault(s);
    if (changing) fail(changing);
    return true;
  };
  FB.validateReligionInstitutionsData = function () {
    const targets = FBDATA.rulerFaithTargets, errors = [];
    if (!Array.isArray(targets) || !targets.length || targets.length > 128) return [FB.T('Public ruler faith targets must be a nonempty list.')];
    targets.forEach(function (id, i) {
      if (typeof id !== 'string' || !FB.faithAssignable(id, null) || targets.indexOf(id) !== i)
        errors.push(FB.T('Invalid public ruler faith target {id}.', { id:String(id) }));
    });
    return errors.concat(FB.rulerConversionTargetFaults(), FB.courtChanges.faults());
  };
})();
