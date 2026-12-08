/* Fallowborn: ways out of bondage (FBDATA.freedomRoutes, data/economy.js).
   A rise path (js/rise_paths.js) may list the routes its people use, with its
   own names, terms and text. A household without such a list keeps the routes
   that carry no terms. The release itself is FB.resolveSerfFreedom
   (js/events.js); this file owns the agreements that lead to it and the tie to
   a former master as patron.

   Saved, each only while it exists:
   player.freedomAgreements { version, active:[record], askUntil }
   player.patronTie         { version, patronId, route, turn, provinceId,
                              patronProvinceId, serial, nextDutyTurn,
                              nextHelpTurn, terms }
   Both keep the terms they were made under. A later change of culture, faith,
   ruler, home or year does not alter a running agreement. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var F = FB.riseFreedom = {};
  FB.fns = FB.fns || {};
  /* Days before a household that missed its payments may make a new agreement. */
  var LAPSE_WAIT = 360;
  var ID = '^[a-z][a-z0-9_]{0,79}$';

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function whole(v) { return Number.isInteger(v) && v >= 0; }
  function text(v) { return typeof v === 'string' && !!v; }
  function now(state) { return state.turn || 0; }

  /* ---------- the route table ---------- */

  /* The six older routes keep their own transactions, so their rows are fixed. */
  var STANDARD = {
    purchase:'outright', manumission:'petition', old_custom:'custom_judgment',
    flight:'escape', military_service:'released_career', ordination:'released_career'
  };
  var MANY = { type:'integer', min:1, max:7200 };
  var STANDING = { type:'integer', min:-100, max:100 };
  var MONEY = { type:'integer', min:0, max:100000 };
  var PRICE = { type:'number', exclusiveMin:0, max:10 };
  function patronSpec() {
    return { type:'object', optional:'absent', fields:{
      dutyDays:{ type:'integer', min:30, max:7200 }, gift:MONEY, helpDays:MANY, help:MONEY,
      helpStanding:STANDING, helpCost:{ type:'integer', min:0, max:100 }, endStanding:STANDING,
      eventId:{ type:'string', pattern:ID, test:function (id, c) {
        return (c.data.events || []).some(function (ev) {
          return ev.id === id && !!ev.trigger && ev.trigger.never === true &&
            ev.contextValidator === 'freedom_patron_valid';
        });
      } }
    } };
  }
  /* Terms of the kinds a path can add. ask:false means only an event or a
     remembered act opens it. */
  var KINDS = {
    installments:{ terms:function () { return { minStanding:STANDING, priceFactor:PRICE,
      parts:{ type:'integer', min:2, max:24 }, partDays:{ type:'integer', min:30, max:720 },
      graceDays:{ type:'integer', min:0, max:360 }, patron:patronSpec() }; } },
    served_term:{ terms:function () { return { minStanding:STANDING,
      serviceDays:{ type:'integer', min:30, max:7200 }, patron:patronSpec() }; } },
    brave_deed:{ ask:false, terms:function () { return { minStanding:STANDING,
      flag:{ type:'string', pattern:ID }, patron:patronSpec() }; } },
    free_gift:{ terms:function () { return { minStanding:STANDING, patron:patronSpec() }; } },
    by_will:{ terms:function () { return { minStanding:STANDING }; } },
    client_tie:{ terms:function () {
      var patron = patronSpec();
      delete patron.optional;
      return { minStanding:STANDING, priceFactor:{ type:'number', min:0, max:10 }, patron:patron };
    } }
  };
  function termsSpec(kind, partial) {
    var fields = KINDS[kind].terms();
    if (partial) Object.keys(fields).forEach(function (key) {
      fields[key] = Object.assign({}, fields[key], { optional:'absent' });
    });
    return { type:'object', fields:fields };
  }
  function shortText(max) { return { type:'string', nonblank:true, maxLength:max, optional:'absent' }; }

  F.route = function (id, data) {
    var rows = (data || FBDATA).freedomRoutes || [];
    for (var i = 0; i < rows.length; i++) if (rows[i] && rows[i].route === id) return rows[i];
    return null;
  };

  /* Data faults of the whole table. Every row's route is a permanent saved id. */
  F.routeFaults = function (data) {
    var reward = { type:'integer', min:0, max:100, optional:'absent' };
    var faults = FB.schema.faults(data.freedomRoutes, { type:'array', minItems:1, maxItems:64, uniqueBy:['route'],
      items:{ type:'object', fields:{
        route:{ type:'string', pattern:ID }, kind:{ type:'string' }, lawful:{ type:'boolean' },
        event:{ type:'boolean', optional:'absent' }, name:shortText(80), text:shortText(600),
        terms:{ type:'object', optional:'absent' },
        reward:{ type:'object', optional:'absent', fields:{ prestige:reward, piety:reward, familyStanding:reward } }
      }, test:function (row, c) {
        if (own(STANDARD, row.route)) {
          return row.kind === STANDARD[row.route] && row.lawful === (row.kind !== 'escape') &&
            !!row.event === (row.kind === 'escape' || row.kind === 'custom_judgment') &&
            !row.terms && !row.reward;
        }
        return own(KINDS, row.kind) && row.lawful && plain(row.terms) &&
          !(row.event && (row.kind === 'installments' || row.kind === 'served_term' || row.kind === 'by_will')) &&
          FB.schema.valid(row.terms, termsSpec(row.kind), { data:c.data });
      } } }, 'freedomRoutes', { data:data });
    if (!faults.length) Object.keys(STANDARD).forEach(function (id) {
      if (!F.route(id, data)) faults.push(FB.T('Invalid data at {path}.', { path:'freedomRoutes.' + id }));
    });
    return faults;
  };
  /* A mod replaces or adds whole rows by route id. */
  F.combineRoutes = function (base, additions) {
    var out = (base || []).slice();
    (Array.isArray(additions) ? additions : []).forEach(function (row) {
      var at = -1;
      out.forEach(function (old, i) { if (plain(row) && old.route === row.route) at = i; });
      if (at >= 0) out[at] = row; else out.push(row);
    });
    return out;
  };

  function mergedTerms(row, offer) { return Object.assign({}, row.terms, offer && offer.terms); }

  /* The optional freedom field of a rise path. Its list replaces the standard
     routes, so it must hold at least one route the household can ask for. */
  F.pathSpec = function () {
    return { type:'object', optional:'absent', fields:{ routes:{ type:'object', minProperties:1, maxProperties:32,
      values:{ type:'object', fields:{
        name:shortText(80), text:shortText(600), escaped:shortText(600),
        town:{ type:'boolean', optional:'absent' }, terms:{ type:'object', optional:'absent' }
      }, test:function (offer, c) {
        var row = F.route(c.key, c.data);
        if (!row) return false;
        if (row.kind !== 'escape' && (own(offer, 'escaped') || own(offer, 'town')) ||
            offer.town && (own(offer, 'text') || own(offer, 'escaped'))) return false;
        if (!own(offer, 'terms')) return true;
        return !!row.terms && own(KINDS, row.kind) &&
          FB.schema.valid(offer.terms, termsSpec(row.kind, true), { data:c.data }) &&
          FB.schema.valid(mergedTerms(row, offer), termsSpec(row.kind), { data:c.data });
      } },
      test:function (routes, c) {
        return Object.keys(routes).some(function (id) {
          var row = F.route(id, c.data);
          return !!row && (row.terms ? KINDS[row.kind].ask !== false
            : row.kind === 'outright' || row.kind === 'petition');
        });
      } } } };
  };

  /* ---------- what a household's path offers ---------- */

  function pathOffers(state, person) {
    var id = FB.risePaths.idFor(state, person || state.chars[state.player.charId]);
    var freedom = id && FBDATA.risePaths[id].freedom;
    return freedom ? { id:id, routes:freedom.routes } : null;
  }
  F.listed = function (state) { return !!(state && state.player && state.chars && pathOffers(state)); };
  F.offered = function (state, id) {
    if (!state || !state.player || !state.chars) return false;
    var row = F.route(id), offers = pathOffers(state);
    return !!row && (offers ? own(offers.routes, id) : !row.terms);
  };
  /* The event trigger. A lord makes no new offer while a contract is running. */
  F.open = function (state, id) {
    return F.offered(state, id) && !(F.route(id).kind === 'petition' && F.contract(state));
  };
  F.refusal = function () { return FB.T('Your people do not use this way to freedom.'); };

  var NAMES = {
    outright:function () { return FB.T('Buy freedom outright'); },
    petition:function () { return FB.T('Ask for terms'); },
    custom_judgment:function () { return FB.T('Win a judgment on old custom'); },
    escape:function () { return FB.T('Run away'); },
    released_career:function () { return FB.T('Leave for another calling'); },
    installments:function () { return FB.T('Pay for freedom in parts'); },
    served_term:function () { return FB.T('Serve for a set time'); },
    brave_deed:function () { return FB.T('Earn freedom by a brave act'); },
    free_gift:function () { return FB.T('Ask for freedom as a gift'); },
    by_will:function () { return FB.T('Ask for freedom by will'); },
    client_tie:function () { return FB.T('Go free and keep a patron'); }
  };
  var TEXTS = {
    installments:function () { return FB.T('Agree a price and pay it in parts. The household is free when the last part is paid.'); },
    served_term:function () { return FB.T('Serve for an agreed time. The household is free when the time is done.'); },
    brave_deed:function () { return FB.T('A master may free a household that did something brave for them.'); },
    free_gift:function () { return FB.T('A master who thinks well of you may free the household and ask nothing for it.'); },
    by_will:function () { return FB.T('Your master promises that the household will be free when they die.'); },
    client_tie:function () { return FB.T('The household goes free now. Your former master becomes your patron.'); }
  };
  function offerText(state, id, field) {
    var offers = pathOffers(state), offer = offers && own(offers.routes, id) ? offers.routes[id] : null;
    if (offer && offer[field]) return FB.dataText(state, state.player.charId, 'risePath', offers.id,
      FBDATA.risePaths[offers.id], 'freedom.routes.' + id + '.' + field, {});
    var row = F.route(id);
    if (row && row[field]) return FB.L(row[field]);
    return '';
  }
  F.name = function (state, id) {
    var row = F.route(id);
    return row ? offerText(state, id, 'name') || NAMES[row.kind]() : '';
  };
  F.text = function (state, id) {
    var row = F.route(id);
    return row ? offerText(state, id, 'text') || (own(TEXTS, row.kind) ? TEXTS[row.kind]() : '') : '';
  };

  /* Which flight story the household hears. undefined keeps the town story. */
  function flightOffer(state, person) {
    var offers = pathOffers(state, person);
    if (!offers) return null;
    for (var id in offers.routes) if (own(offers.routes, id)) {
      var row = F.route(id);
      if (row && row.kind === 'escape') return { path:offers.id, route:id, offer:offers.routes[id] };
    }
    return { path:offers.id, route:null, offer:{} };
  }
  F.flightStory = function (state, person, field) {
    var found = flightOffer(state, person);
    if (!found || found.offer.town) return undefined;
    return found.offer[field] ? 'path' : 'road';
  };
  function flightKey(pathId, routeId, field) { return 'fx.rise_path.' + pathId + '.' + routeId + '.' + field; }
  /* Runs with the event messages after mods apply, so a receipt restored from
     a save can still show its path's text. */
  F.registerMessages = function () {
    Object.keys(FBDATA.risePaths || {}).forEach(function (pathId) {
      var routes = FBDATA.risePaths[pathId].freedom ? FBDATA.risePaths[pathId].freedom.routes : {};
      Object.keys(routes).forEach(function (routeId) {
        var row = F.route(routeId);
        if (row && row.kind === 'escape') ['text', 'escaped'].forEach(function (field) {
          if (routes[routeId][field]) FB.registerMessage(flightKey(pathId, routeId, field), { text:routes[routeId][field] });
        });
      });
    });
  };
  /* saved asks for a message descriptor, so a receipt never holds rendered text. */
  F.flightText = function (state, person, field, saved) {
    var found = flightOffer(state, person);
    if (!found || !found.offer[field]) return undefined;
    var message = FB.message(flightKey(found.path, found.route, field));
    return saved ? FB.messageParam(message) : FB.renderMessage(message, { state:state, viewer:person.id });
  };

  /* ---------- running agreements ---------- */

  function validAgreement(rec) {
    var row = plain(rec) && F.route(rec.route);
    if (!row || !row.terms || row.kind !== rec.kind || !text(rec.protagonistId) || !text(rec.lordId) ||
        !whole(rec.turn) || !Array.isArray(rec.memberIds) || !rec.memberIds.length ||
        !rec.memberIds.every(text)) return false;
    if (rec.patron !== undefined && !validTerms(rec.patron)) return false;
    if (rec.kind === 'served_term') return whole(rec.endTurn) && whole(rec.serviceDays);
    if (rec.kind === 'installments') return whole(rec.price) && whole(rec.paid) && rec.paid <= rec.price &&
      whole(rec.part) && rec.part > 0 && whole(rec.partDays) && whole(rec.graceDays) && whole(rec.dueTurn);
    return rec.kind === 'by_will';
  }
  function bound(state) {
    return !!state && !!state.player && !!state.chars && FB.station.isSerf(state.player, state);
  }
  F.agreements = function (state) {
    var saved = bound(state) && state.player.freedomAgreements;
    return plain(saved) && Array.isArray(saved.active) ? saved.active.filter(validAgreement) : [];
  };
  function active(state, kind) {
    return F.agreements(state).filter(function (rec) { return rec.kind === kind; })[0] || null;
  }
  F.contract = function (state) { return active(state, 'installments'); };
  F.contractReason = function (state) {
    return F.contract(state) ? FB.T('Finish paying the freedom contract first.') : '';
  };
  function ledger(state) {
    var p = state.player;
    if (!plain(p.freedomAgreements) || !Array.isArray(p.freedomAgreements.active))
      p.freedomAgreements = { version:1, active:[] };
    return p.freedomAgreements;
  }
  function remove(state, rec) {
    var saved = ledger(state);
    saved.active = saved.active.filter(function (other) { return other !== rec; });
    if (!saved.active.length && !(saved.askUntil > now(state))) delete state.player.freedomAgreements;
  }
  /* Days until the next part or the end of the service; below 0 when late. */
  F.daysLeft = function (state, rec) {
    return rec.kind === 'by_will' ? 0 : (rec.dueTurn || rec.endTurn) - now(state);
  };
  F.partDue = function (rec) { return Math.min(rec.part, rec.price - rec.paid); };

  /* Everyone freed: the people named in the agreement who still live, and the
     head's present spouses and descendants. */
  function members(state, rec) {
    var ids = FB.freedomCoveredCharacterIds(state, []);
    (rec ? rec.memberIds : []).forEach(function (id) {
      var c = state.chars[id];
      if (c && !c.dead && ids.indexOf(id) < 0) ids.push(id);
    });
    return ids;
  }

  /* Why a household cannot ask now, with the terms it would get. Pure. */
  F.status = function (state, id, additionalIds) {
    var row = F.route(id);
    var out = { ready:false, reason:'', route:id, kind:row ? row.kind : null, terms:null, lord:null,
      standing:0, price:0, part:0, quote:null };
    if (!row || !row.terms || !state || !state.player || !state.chars) { out.reason = F.refusal(); return out; }
    var offers = pathOffers(state), offer = offers && own(offers.routes, id) ? offers.routes[id] : null;
    var p = state.player, me = state.chars[p.charId], terms = out.terms = mergedTerms(row, offer);
    var lord = out.lord = FB.freedomCurrentLord(state);
    var saved = p.freedomAgreements, tenure = FB.activeSerfTenure(state);
    if (lord) out.standing = FB.standingOf(state, { kind:'character', id:lord.id });
    if (terms.priceFactor) {
      out.price = Math.ceil(FB.freedomPurchaseQuote(state, additionalIds).price * terms.priceFactor);
      out.part = terms.parts ? Math.ceil(out.price / terms.parts) : out.price;
    }
    function reason() {
      if (!bound(state)) return FB.T('Your household is already free.');
      if (!offer) return F.refusal();
      if (!me || me.dead || FB.ageOf(me, state.date.year) < 16) return FB.T('You can do this when you come of age at 16.');
      if (p.travel) return FB.T('Return home before asking for freedom.');
      if (p.flags && p.flags.in_prison || FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, p.charId))
        return FB.T('You are imprisoned.');
      if (!tenure || tenure.provinceId !== p.provinceId) return FB.T('No active customary tenure binds this household.');
      if (active(state, row.kind)) return FB.T('This agreement is already running.');
      // A contract shuts out other prices and service, not a gift, a deed or a will.
      if (F.contract(state) && (terms.priceFactor !== undefined || row.kind === 'served_term')) return F.contractReason(state);
      if (row.kind === 'installments' || row.kind === 'served_term') {
        if (active(state, 'served_term')) return FB.T('Finish the agreed service first.');
        if (FB.freedomServiceActive(state)) return FB.T('Final service is already underway.');
        if (plain(saved) && saved.askUntil > now(state)) return FB.T('You can ask again in {days} days.', {
          days:saved.askUntil - now(state) });
      }
      if (!lord) return FB.T('No current lord can free the household.');
      if (out.standing < terms.minStanding) return FB.T('Requires {standing} Standing with {lord}; you have {current}.', {
        standing:terms.minStanding, lord:FB.fullName(lord), current:Math.floor(out.standing) });
      if (terms.flag && !(p.flags && p.flags[terms.flag])) return FB.T('You have not yet done anything brave that your lord remembers.');
      if (terms.priceFactor && !out.price) return FB.T('The purchase price is unavailable.');
      if (p.gold < out.part) return FB.T('Requires {money:price}; you have {money:gold}.', {
        price:out.part, gold:Math.floor(p.gold) });
      return '';
    }
    out.reason = reason();
    out.ready = !out.reason;
    if (out.ready) out.quote = JSON.stringify([id, offers.id, p.charId, lord.id, terms, out.price,
      FB.freedomCoveredCharacterIds(state, additionalIds)]);
    return out;
  };

  /* The release check FB.serfFreedomStatus asks for: an agreement that has
     come due, an event's grant, or a request that is met at once. Pure. */
  F.grant = function (state, row, spec, ctx) {
    var out = { ready:false, reason:'route_not_ready', price:0, totalPrice:0, serviceDays:0,
      lordId:null, memberIds:null, patron:null };
    var lord = FB.freedomCurrentLord(state), rec = null, terms = null;
    if (spec.agreement) {
      rec = active(state, row.kind);
      if (!rec || rec.route !== row.route) return out;
      if (rec.kind === 'installments') {
        out.price = rec.price - rec.paid;
        if (out.price > rec.part || state.player.gold < out.price) return out;
      } else if (rec.kind === 'served_term') {
        if (now(state) < rec.endTurn) return out;
        out.serviceDays = rec.serviceDays;
      } else {
        var master = state.chars[rec.lordId];
        if (master && !master.dead) return out;
      }
      out.totalPrice = rec.price || 0;
      // A successor who now holds the household completes what was agreed.
      out.lordId = rec.kind !== 'by_will' && lord ? lord.id : rec.lordId;
      out.patron = rec.patron || null;
    } else if (ctx && ctx.event) {
      if (!row.event || !F.offered(state, row.route) || !lord) return out;
      terms = mergedTerms(row, pathOffers(state).routes[row.route]);
    } else {
      var status = F.status(state, row.route);
      if (!status.ready || spec.quote !== status.quote || row.kind === 'installments' ||
          row.kind === 'served_term' || row.kind === 'by_will') return out;
      terms = status.terms;
      out.price = out.totalPrice = status.price;
    }
    if (!out.lordId && lord) out.lordId = lord.id;
    if (terms) out.patron = terms.patron || null;
    out.memberIds = members(state, rec);
    out.ready = true;
    return out;
  };

  /* Ask for a route the household's path offers. The quote is the one shown. */
  F.ask = function (state, id, options) {
    options = options || {};
    var row = F.route(id), status = F.status(state, id, options.additionalIds);
    if (!status.ready || options.quote !== status.quote) return false;
    if (row.kind !== 'installments' && row.kind !== 'served_term' && row.kind !== 'by_will')
      return FB.resolveSerfFreedom(state, { route:id, quote:status.quote }, {});
    var p = state.player, terms = status.terms;
    var rec = { route:id, kind:row.kind, protagonistId:p.charId, lordId:status.lord.id, turn:now(state),
      memberIds:FB.freedomCoveredCharacterIds(state, options.additionalIds) };
    if (terms.patron) rec.patron = JSON.parse(JSON.stringify(terms.patron));
    if (row.kind === 'installments') {
      rec.price = status.price; rec.part = status.part; rec.paid = status.part;
      rec.partDays = terms.partDays; rec.graceDays = terms.graceDays;
      rec.dueTurn = rec.turn + terms.partDays;
      FB.supersedeFreedomOffer(state);
      p.gold -= rec.part;
      FB.news(state, FB.msg('news.freedom_agreement.contract',
        '📜 {lord} agrees to free the household for {money:price}, paid in parts. The first {money:part} is paid.', {
          lord:FB.fullName(status.lord), price:rec.price, part:rec.part }));
    } else if (row.kind === 'served_term') {
      rec.serviceDays = terms.serviceDays;
      rec.endTurn = rec.turn + terms.serviceDays;
      FB.news(state, FB.msg('news.freedom_agreement.service',
        '📜 {lord} agrees to free the household after {days} days of service.', {
          lord:FB.fullName(status.lord), days:rec.serviceDays }));
    } else {
      FB.news(state, FB.msg('news.freedom_agreement.will',
        '📜 {lord} promises that the household will be free when {lord} dies.', { lord:FB.fullName(status.lord) }));
    }
    ledger(state).active.push(rec);
    return rec;
  };

  F.payStatus = function (state) {
    var rec = F.contract(state), out = { ready:false, reason:'', record:rec, amount:rec ? F.partDue(rec) : 0 };
    if (!rec) out.reason = FB.T('No freedom contract is running.');
    else if (state.player.travel) out.reason = FB.T('Return home before paying.');
    else if (!FB.activeSerfTenure(state)) out.reason = FB.T('No active customary tenure binds this household.');
    else if (state.player.gold < out.amount) out.reason = FB.T('Requires {money:price}; you have {money:gold}.', {
      price:out.amount, gold:Math.floor(state.player.gold) });
    out.ready = !out.reason;
    return out;
  };
  F.payPart = function (state) {
    var status = F.payStatus(state), rec = status.record;
    if (!status.ready) return false;
    if (rec.paid + status.amount >= rec.price)
      return FB.resolveSerfFreedom(state, { route:rec.route, agreement:true }, {});
    state.player.gold -= status.amount;
    rec.paid += status.amount;
    rec.dueTurn += rec.partDays;
    delete rec.noticed;
    FB.news(state, FB.msg('news.freedom_agreement.part_paid',
      '🪙 You pay {money:part} toward freedom. {money:left} is left.', {
        part:status.amount, left:rec.price - rec.paid }));
    return rec;
  };

  /* ---------- the household is freed ---------- */

  F.freed = function (state, frozen, patron) {
    var p = state.player, row = F.route(frozen.route), offers = pathOffers(state);
    delete p.freedomAgreements;
    if (!row || !row.terms) return;
    var terms = mergedTerms(row, offers && own(offers.routes, frozen.route) ? offers.routes[frozen.route] : null);
    if (terms.flag && p.flags) delete p.flags[terms.flag];
    if (patron) startTie(state, frozen, patron);
  };
  F.freedMessage = function (frozen, params) {
    var kind = F.route(frozen.route).kind;
    if (kind === 'installments') return FB.msg('news.freedom.contract',
      '📜 {protagonist} paid the last part of {money:price} and received freedom from {lord} at {home}.', params);
    if (kind === 'served_term') return FB.msg('news.freedom.served',
      '📜 {protagonist} completed {days} days of service and received freedom from {lord} at {home}.', params);
    if (kind === 'brave_deed') return FB.msg('news.freedom.brave_act',
      '📜 {lord} freed {protagonist} at {home} for a brave act.', params);
    if (kind === 'free_gift') return FB.msg('news.freedom.gift',
      '📜 {lord} freed {protagonist} at {home} as a gift.', params);
    if (kind === 'by_will') return FB.msg('news.freedom.will',
      '📜 {lord} has died. By the promise {lord} made, {protagonist} is free at {home}.', params);
    return FB.msg('news.freedom.client',
      '📜 {lord} freed {protagonist} at {home} and is now the household’s patron.', params);
  };
  F.historyLine = function (entry, params) {
    var kind = F.route(entry.route).kind;
    if (kind === 'installments') return FB.T(
      '{protagonist} bought freedom in parts from {lord} at {home} for {money:price}, and was free in {year}.', params);
    if (kind === 'served_term') return FB.T(
      '{protagonist} received freedom from {lord} at {home} after {days} days of service in {year}.', params);
    if (kind === 'brave_deed') return FB.T('{lord} freed {protagonist} at {home} for a brave act in {year}.', params);
    if (kind === 'free_gift') return FB.T('{lord} freed {protagonist} at {home} as a gift in {year}.', params);
    if (kind === 'by_will') return FB.T('{protagonist} became free at {home} by the will of {lord} in {year}.', params);
    return FB.T('{lord} freed {protagonist} at {home} and became the household’s patron in {year}.', params);
  };

  /* ---------- the patron ---------- */

  function validTerms(terms) {
    return plain(terms) && text(terms.eventId) && whole(terms.dutyDays) && terms.dutyDays > 0 && whole(terms.gift) &&
      whole(terms.helpDays) && whole(terms.help) && whole(terms.helpCost) &&
      Number.isInteger(terms.helpStanding) && Number.isInteger(terms.endStanding);
  }
  F.tie = function (state) {
    var tie = state && state.player && state.player.patronTie;
    return plain(tie) && text(tie.patronId) && text(tie.provinceId) && whole(tie.serial) &&
      whole(tie.nextDutyTurn) && whole(tie.nextHelpTurn) && validTerms(tie.terms) ? tie : null;
  };
  function startTie(state, frozen, terms) {
    var patron = state.chars[frozen.lordId], p = state.player;
    if (!patron || patron.dead || patron.id === p.charId) return;
    p.patronTie = { version:1, patronId:patron.id, route:frozen.route, turn:now(state),
      provinceId:p.provinceId, patronProvinceId:FB.characterResidence(state, patron), serial:0,
      nextDutyTurn:now(state) + terms.dutyDays, nextHelpTurn:now(state) + terms.helpDays,
      terms:JSON.parse(JSON.stringify(terms)) };
  }
  /* A reigning patron's court may move while the county stays theirs, so only
     a patron who no longer holds it can leave the household behind. */
  function patronLeft(state, tie, patron) {
    var home = FB.characterResidence(state, patron);
    return FB.homeCountyAuthority(state).characterId !== patron.id &&
      home !== tie.patronProvinceId && home !== tie.provinceId;
  }
  function endTie(state) {
    delete state.player.patronTie;
    state.eventQueue = (state.eventQueue || []).filter(function (item) {
      return !(item.ctx && item.ctx.patronSerial !== undefined);
    });
  }
  function tieDay(state) {
    var p = state.player, tie = F.tie(state);
    if (!tie) { delete p.patronTie; return; }
    var patron = state.chars[tie.patronId];
    var name = patron ? FB.fullName(patron) : FB.T('Your patron');
    if (bound(state) || tie.patronId === p.charId) { endTie(state); return; }
    if (!patron || patron.dead) {
      endTie(state);
      FB.news(state, FB.msg('news.patron.died', '🤝 {patron} has died. Your household no longer has a patron.', { patron:name }));
      return;
    }
    if (p.provinceId !== tie.provinceId || patronLeft(state, tie, patron)) {
      endTie(state);
      FB.news(state, FB.msg('news.patron.moved',
        '🤝 You and {patron} no longer live near each other. The tie of patron and household ends.', { patron:name }));
      return;
    }
    var me = state.chars[p.charId];
    if (now(state) < tie.nextDutyTurn || p.travel || p.dead || p.flags && p.flags.in_prison ||
        !me || FB.ageOf(me, state.date.year) < 16) return;
    tie.serial++;
    tie.nextDutyTurn = now(state) + tie.terms.dutyDays;
    FB.queueEvent(state, tie.terms.eventId, { participants:{ patron:patron.id }, protagonistId:p.charId,
      patronGift:tie.terms.gift, patronSerial:tie.serial });
  }
  function helpReason(state, tie, patron, standing) {
    if (state.player.travel) return FB.T('Return home before visiting your patron.');
    if (!patron || patron.dead) return FB.T('Your patron has died.');
    if (now(state) < tie.nextHelpTurn) return FB.T('You can ask again in {days} days.', { days:tie.nextHelpTurn - now(state) });
    return standing < tie.terms.helpStanding ? FB.T('Requires {standing} Standing with your patron.', {
      standing:tie.terms.helpStanding }) : '';
  }
  /* The tie as the player sees it, with why help or an ending is refused. */
  F.tieView = function (state) {
    var tie = F.tie(state);
    if (!tie || bound(state)) return null;
    var patron = state.chars[tie.patronId];
    var standing = patron ? FB.standingOf(state, { kind:'character', id:patron.id }) : 0;
    return { tie:tie, patron:patron || null, standing:standing,
      dutyDays:Math.max(0, tie.nextDutyTurn - now(state)), helpReason:helpReason(state, tie, patron, standing),
      endReason:state.player.travel ? FB.T('Return home before visiting your patron.')
        : standing < tie.terms.endStanding ? FB.T('Requires {standing} Standing with your patron.', {
          standing:tie.terms.endStanding }) : '' };
  };
  F.askHelp = function (state) {
    var view = F.tieView(state);
    if (!view || view.helpReason) return false;
    state.player.gold += view.tie.terms.help;
    view.tie.nextHelpTurn = now(state) + view.tie.terms.helpDays;
    FB.adjustStanding(state, { kind:'character', id:view.patron.id }, -view.tie.terms.helpCost, 'patron:help');
    FB.news(state, FB.msg('news.patron.help', '🤝 {patron} helps your household with {money:gold}.', {
      patron:FB.fullName(view.patron), gold:view.tie.terms.help }));
    return true;
  };
  F.endByAgreement = function (state) {
    var view = F.tieView(state);
    if (!view || view.endReason || !view.patron || view.patron.dead) return false;
    endTie(state);
    FB.news(state, FB.msg('news.patron.agreed',
      '🤝 You and {patron} agree that your household owes nothing more.', { patron:FB.fullName(view.patron) }));
    return true;
  };

  FB.fns.freedom_patron_valid = function (state, ctx) {
    var tie = F.tie(state);
    return !!(tie && ctx && ctx.participants && ctx.participants.patron === tie.patronId &&
      ctx.patronSerial === tie.serial);
  };
  FB.fns.freedom_patron_gift_ready = function (state, ctx) {
    return FB.fns.freedom_patron_valid(state, ctx) && state.player.gold >= F.tie(state).terms.gift;
  };
  FB.fns.freedom_patron_gift = function (state, ctx) {
    if (!FB.fns.freedom_patron_gift_ready(state, ctx)) return false;
    state.player.gold -= F.tie(state).terms.gift;
    return true;
  };

  /* ---------- the passing of time and of people ---------- */

  function agreementDay(state, rec) {
    if (rec.kind === 'served_term') {
      if (now(state) >= rec.endTurn) FB.resolveSerfFreedom(state, { route:rec.route, agreement:true }, {});
      return;
    }
    if (rec.kind === 'by_will') {
      var master = state.chars[rec.lordId];
      if (!master || master.dead) FB.resolveSerfFreedom(state, { route:rec.route, agreement:true }, {});
      return;
    }
    if (now(state) < rec.dueTurn || !FB.activeSerfTenure(state)) return;
    if (now(state) > rec.dueTurn + rec.graceDays) {
      ledger(state).askUntil = now(state) + LAPSE_WAIT;
      remove(state, rec);
      FB.news(state, FB.msg('news.freedom_agreement.lapsed',
        '📜 The freedom contract has ended because a part was not paid. The {money:paid} already paid is lost.', { paid:rec.paid }));
    } else if (!rec.noticed) {
      rec.noticed = true;
      FB.news(state, FB.msg('news.freedom_agreement.part_due',
        '🪙 A part of your freedom price is due: {money:part}. Pay it within {days} days in Station & home.', {
          part:F.partDue(rec), days:rec.graceDays }));
    }
  }
  F.day = function (state) {
    var p = state.player;
    if (p.freedomAgreements !== undefined) {
      var list = F.agreements(state), saved = p.freedomAgreements;
      if (!bound(state) || !list.length && !(plain(saved) && saved.askUntil > now(state))) delete p.freedomAgreements;
      else {
        ledger(state).active = list;
        for (var i = 0; i < list.length && bound(state); i++) agreementDay(state, list[i]);
      }
    }
    if (p.patronTie !== undefined) tieDay(state);
  };

  function descends(state, id, ancestorId) {
    var queue = [ancestorId], seen = {};
    for (var i = 0; i < queue.length; i++) {
      if (seen[queue[i]]) continue;
      seen[queue[i]] = true;
      var children = state.chars[queue[i]] ? FB.childrenOf(state, state.chars[queue[i]]) : [];
      for (var j = 0; j < children.length; j++) {
        if (children[j].id === id) return true;
        queue.push(children[j].id);
      }
    }
    return false;
  }
  /* The new head keeps an agreement that already covered them, or that covers
     them as a child born since. The patron tie belongs to the household. */
  F.succession = function (state) {
    var p = state.player;
    if (p.freedomAgreements === undefined) return;
    F.agreements(state).forEach(function (rec) {
      if (rec.memberIds.indexOf(p.charId) < 0 && !(state.chars[rec.protagonistId] &&
          descends(state, p.charId, rec.protagonistId))) { remove(state, rec); return; }
      if (rec.memberIds.indexOf(p.charId) < 0) rec.memberIds.push(p.charId);
      rec.protagonistId = p.charId;
    });
  };
  /* Keeps a dead lord's record long enough to name them. */
  F.referencesCharacter = function (state, id) {
    var p = state && state.player;
    if (!p || !id || p.patronTie === undefined && p.freedomAgreements === undefined) return false;
    var tie = F.tie(state);
    return !!(tie && tie.patronId === id) || F.agreements(state).some(function (rec) { return rec.lordId === id; });
  };

  /* Every route the household's path lists, with the first thing missing.
     null means the standard sheet applies. */
  function standardStatus(state, row) {
    if (row.kind === 'outright') return FB.freedomPurchaseStatus(state);
    if (row.kind === 'petition') return FB.freedomPetitionStatus(state);
    if (row.kind === 'released_career' || FB.colonateTenure(state)) return FB.colonateReleaseStatus(state, row.route);
    return { ready:false, reason:row.kind === 'escape'
      ? FB.T('A chance may come when your lord thinks badly of you.')
      : FB.T('A chance may come when your lord takes common land.') };
  }
  F.menu = function (state) {
    var offers = bound(state) ? pathOffers(state) : null;
    if (!offers) return null;
    return Object.keys(offers.routes).map(function (id) {
      var row = F.route(id), status = row.terms ? F.status(state, id) : standardStatus(state, row);
      return { route:id, kind:row.kind, agreed:!!row.terms, name:F.name(state, id), text:F.text(state, id),
        ready:status.ready, reason:status.ready ? '' : status.reason };
    });
  };
  F.signature = function (state) {
    return F.agreements(state).map(function (rec) {
      return [rec.route, rec.paid || 0, F.daysLeft(state, rec)].join(':');
    }).concat((F.menu(state) || []).map(function (row) { return row.route + ':' + row.reason; })).join(',');
  };
})();
